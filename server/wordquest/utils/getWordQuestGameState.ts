import { Request } from "express";
import { getCredentials } from "@utils/index.js";
import { getTodaysPuzzle, getWordQuestPath, getWordQuestVisitorData } from "../controllers/getWordQuestVisitorData.js";
import { MAX_GUESSES, WORD_LENGTH } from "./words.js";
import { getTodayDateString } from "./pickDailyWord.js";
import { finalizeIfExpired, getTodaysRun, parseChallengeMode, toChallengeView } from "./challenge/challenge.js";
import { finishRun } from "./challenge/finishRun.js";
import { buildBadgeData } from "./badges/grantBadges.js";

/**
 * WordQuest's page state (GET /game-state?game=wordquest).
 * - ?mode=timed|oneshot: that challenge's state. A run whose clock ran out is finished here (leaderboard, badges).
 * - otherwise: today's daily puzzle (saved when it's a new day), stats, isAdmin, and the badges tab.
 */
export const getWordQuestGameState = async (
  credentials: ReturnType<typeof getCredentials>,
  query: Request["query"] = {},
) => {
  const mode = parseChallengeMode(query.mode);
  if (mode) {
    const { visitor, challenge } = await getWordQuestVisitorData(credentials);
    const run = getTodaysRun(challenge, mode, getTodayDateString());
    const badgeData = run && finalizeIfExpired(run) ? await finishRun({ credentials, visitor, run }) : {};
    return { ...toChallengeView(mode, run), ...badgeData };
  }

  const { visitor, stored, isAdmin, ownedBadges } = await getWordQuestVisitorData(credentials, {
    withDetails: true,
    includeInventory: true,
  });
  const { puzzle, isNew } = await getTodaysPuzzle(credentials, stored);
  // Saved right away so the word can't change if an admin uploads a new answer list later today
  if (isNew) await visitor.updateDataObject({ [getWordQuestPath(credentials)]: puzzle }, {});

  return {
    guesses: puzzle.guesses,
    status: puzzle.status,
    maxGuesses: MAX_GUESSES,
    wordLength: WORD_LENGTH,
    stats: puzzle.stats,
    isAdmin,
    ...(await buildBadgeData(credentials, ownedBadges, query.forceRefreshInventory === "true")),
    // Only reveal the answer once the game is over
    ...(puzzle.status !== "playing" && { targetWord: puzzle.targetWord }),
  };
};
