import { errorHandler, getDroppedAsset } from "@utils/index.js";
import { writeCappedLeaderboardEntry } from "@utils/droppedAssets/cappedLeaderboard.js";
import type { ChallengeLeaderboardRow, ChallengeMode, ChallengeRun } from "@shared/wordquest/WordQuestTypes.js";
import { Credentials } from "../../../types/index.js";
import { getChallengeScore } from "./challenge.js";
import { boardKey, isBetter, LeaderboardEntry, parseEntry, serializeEntry, sortEntries } from "./challengeRanking.js";

// Orders two stored entries best first; unreadable entries go last
const compareStored = (mode: ChallengeMode) => (a: string, b: string) => {
  const entryA = parseEntry(a);
  const entryB = parseEntry(b);
  if (!entryA || !entryB) return entryA ? -1 : entryB ? 1 : 0;
  return isBetter(mode, entryA, entryB) ? -1 : isBetter(mode, entryB, entryA) ? 1 : 0;
};

/**
 * Keeps the player's best run on the mode's board and counts every attempt. getDroppedAsset makes sure the board map
 * exists, so writing only this player's entry (a dot-path) is enough until the board holds 100 players; after that
 * only the top 100 are kept (see writeCappedLeaderboardEntry).
 */
export const recordChallengeResult = async (credentials: Credentials, run: ChallengeRun) => {
  const { profileId, displayName } = credentials;
  const key = boardKey(run.mode);
  const droppedAsset = await getDroppedAsset(credentials);
  const data = droppedAsset.dataObject as Record<string, any> | undefined;

  const score = getChallengeScore(run);
  const result: LeaderboardEntry = {
    displayName,
    wordsSolved: score.wordsSolved,
    totalGuesses: score.totalGuesses,
    timeLeftMs: score.timeLeftMs,
    runs: 1,
  };

  const existing = parseEntry(data?.[key]?.[profileId]);
  const best = existing && !isBetter(run.mode, result, existing) ? existing : result;
  const value = serializeEntry({ ...best, displayName, runs: (existing?.runs ?? 0) + 1 });

  await writeCappedLeaderboardEntry({
    droppedAsset,
    path: key,
    board: data?.[key],
    profileId,
    value,
    compare: compareStored(run.mode),
  });
};

// Never lets a leaderboard problem break the game
export const tryRecordChallengeResult = async (credentials: Credentials, run: ChallengeRun) => {
  try {
    await recordChallengeResult(credentials, run);
  } catch (error) {
    errorHandler({
      error,
      functionName: "tryRecordChallengeResult",
      message: "Error recording challenge leaderboard result",
    });
  }
};

export const getChallengeLeaderboard = async (
  credentials: Credentials,
  mode: ChallengeMode,
  limit = 10,
): Promise<ChallengeLeaderboardRow[]> => {
  const droppedAsset = await getDroppedAsset(credentials);
  const board = (droppedAsset.dataObject as Record<string, any> | undefined)?.[boardKey(mode)] ?? {};

  const entries = Object.values(board)
    .map(parseEntry)
    .filter((e): e is LeaderboardEntry => e !== null);

  return sortEntries(mode, entries).slice(0, limit);
};
