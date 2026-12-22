import { Request } from "express";
import { getCredentials } from "@utils/index.js";
import {
  CHALLENGE_MODES,
  getChallengeKey,
  getTodaysPuzzle,
  getWordQuestPath,
  getWordQuestVisitorData,
} from "./getWordQuestVisitorData.js";
import { MAX_GUESSES, WORD_LENGTH } from "./words.js";
import { getTodayDateString } from "./pickDailyWord.js";
import { finalizeIfExpired, getTodaysRun, parseChallengeMode, toChallengeView } from "./challenge/challenge.js";
import { finishRun } from "./challenge/finishRun.js";
import { buildBadgeData } from "./badges/grantBadges.js";
import { toStatsView } from "./stats.js";
import type {
  BadgeData,
  ChallengeGameState,
  ChallengeMode,
  WordQuestPageState,
} from "@shared/wordquest/WordQuestTypes.js";

/**
 * WordQuest's page state (GET /game-state?game=wordquest): today's daily puzzle (saved when it's a new day), stats,
 * isAdmin, the badges tab, and both challenge runs, all from one visitor read, so opening a mode or its results needs
 * no request. A run whose clock ran out is finished here (leaderboard, badges).
 *
 * With ?mode=timed|oneshot it returns only that challenge's state. The client asks for this only when a timed run's
 * clock reaches zero, so the server can end the run.
 */
export const getWordQuestGameState = async (
  credentials: ReturnType<typeof getCredentials>,
  query: Request["query"] = {},
): Promise<WordQuestPageState | ChallengeGameState> => {
  const mode = parseChallengeMode(query.mode);
  if (mode) {
    const { visitor, challenge, activity } = await getWordQuestVisitorData(credentials);
    const run = getTodaysRun(challenge, mode, getTodayDateString());
    const badgeData = run && finalizeIfExpired(run) ? await finishRun({ credentials, visitor, run, activity }) : {};
    return { ...toChallengeView(mode, run), ...badgeData };
  }

  const { visitor, stored, challenge, activity, isAdmin, ownedBadges } = await getWordQuestVisitorData(credentials, {
    withDetails: true,
    includeInventory: true,
  });
  const today = getTodayDateString();
  const { puzzle, isNew } = await getTodaysPuzzle(credentials, stored);
  // Challenge runs from earlier days are never shown again, so they're cleared rather than kept (with all their
  // guesses) on the data object.
  const staleRuns = CHALLENGE_MODES.filter((challengeMode) => {
    const run = challenge[challengeMode];
    return run && run.date !== today;
  });
  // A new puzzle is saved right away so the word can't change if an admin uploads a new answer list later today. One
  // write, at most once a day.
  if (isNew || staleRuns.length) {
    await visitor.updateDataObject(
      {
        ...(isNew && { [getWordQuestPath(credentials)]: puzzle }),
        ...Object.fromEntries(staleRuns.map((challengeMode) => [getChallengeKey(credentials, challengeMode), ""])),
      },
      {},
    );
  }

  // Runs whose clock ran out are finished one at a time; the last one's badge data is the most up to date.
  let finishedBadgeData: BadgeData | undefined;
  const runs = {} as Record<ChallengeMode, ReturnType<typeof getTodaysRun>>;
  for (const challengeMode of CHALLENGE_MODES) {
    const run = getTodaysRun(challenge, challengeMode, today);
    if (run && finalizeIfExpired(run)) finishedBadgeData = await finishRun({ credentials, visitor, run, activity });
    runs[challengeMode] = run;
  }
  const serverTime = Date.now();
  const challenges = Object.fromEntries(
    CHALLENGE_MODES.map((challengeMode) => [
      challengeMode,
      toChallengeView(challengeMode, runs[challengeMode], serverTime),
    ]),
  ) as Record<ChallengeMode, ChallengeGameState>;

  return {
    guesses: puzzle.guesses,
    status: puzzle.status,
    maxGuesses: MAX_GUESSES,
    wordLength: WORD_LENGTH,
    stats: toStatsView(puzzle.stats, today),
    isAdmin,
    ...(finishedBadgeData ?? (await buildBadgeData(credentials, ownedBadges, query.forceRefreshInventory === "true"))),
    // Only reveal the answer once the game is over
    ...(puzzle.status !== "playing" && { targetWord: puzzle.targetWord }),
    challenges,
  };
};
