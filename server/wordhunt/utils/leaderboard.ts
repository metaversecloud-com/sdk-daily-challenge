import {
  WORD_HUNT_MODES,
  WordHuntGame,
  WordHuntMode,
  WordHuntLeaderboardEntry,
  WordHuntLeaderboardResponse,
} from "@shared/wordhunt/WordHuntTypes.js";
import { errorHandler } from "@utils/errorHandler.js";
import { writeCappedLeaderboardEntry } from "@utils/droppedAssets/cappedLeaderboard.js";
import { getDroppedAsset } from "@utils/droppedAssets/getDroppedAsset.js";
import { standardizeError } from "@utils/standardizeError.js";
import { Credentials } from "../../types/index.js";
import { getBoardDate } from "./board.js";
import { LEADERBOARD_SIZE } from "./constants.js";

/** Splits a stored `"displayName|score"` value. */
const parseScore = (value: string) => {
  const [name = "", scoreText = "0"] = (value || "").split("|");
  return { name, score: parseInt(scoreText, 10) || 0 };
};

/** Orders by score (highest first), with ties broken alphabetically by name so the order is stable. */
const compareScores = (a: { name: string; score: number }, b: { name: string; score: number }) =>
  b.score - a.score || a.name.localeCompare(b.name);

/** Parses `{ [profileId]: "displayName|score" }` into entries ranked by score (highest first). */
export const parseLeaderboard = (scores?: Record<string, string>): WordHuntLeaderboardEntry[] => {
  if (!scores) return [];

  return Object.entries(scores)
    .map(([profileId, value]) => ({ profileId, ...parseScore(value) }))
    .sort(compareScores)
    .map((entry, index) => ({ ...entry, rank: index + 1 }));
};

/** Each mode has its own daily leaderboard on the dropped asset (classic keeps its original key). */
const getLeaderboardKey = (mode: WordHuntMode) =>
  mode === "classic" ? ("dailyLeaderboard" as const) : ("goldenDailyLeaderboard" as const);

/** Today's leaderboard for a mode. Scores stored for an earlier date are ignored. */
export const getDailyLeaderboard = async (
  credentials: Credentials,
  mode: WordHuntMode = "classic",
): Promise<WordHuntLeaderboardResponse> => {
  try {
    const date = getBoardDate();
    const droppedAsset = await getDroppedAsset(credentials);
    const stored = droppedAsset.dataObject?.[getLeaderboardKey(mode)];

    const ranked = stored?.date === date ? parseLeaderboard(stored.scores) : [];
    const me = ranked.find((entry) => entry.profileId === credentials.profileId) || null;

    return { date, entries: ranked.slice(0, LEADERBOARD_SIZE), me };
  } catch (error) {
    throw standardizeError(error);
  }
};

/**
 * Records a finished game on today's leaderboard for its mode, keeping each player's best score of the day.
 * The leaderboard lives on the dropped asset's data object (`goldenDailyLeaderboard` for golden games):
 *
 *   dailyLeaderboard: { date: "YYYY-MM-DD", scores: { [profileId]: "displayName|score" } }
 *
 * When the stored date is not today's, the previous day's scores are discarded. Only the top 100 scores are kept
 * (see writeCappedLeaderboardEntry). Returns today's scores as they are
 * after recording (null when the game doesn't count for today's board), so callers can check the leader without
 * reading the asset again.
 */
export const recordDailyScore = async ({
  credentials,
  game,
}: {
  credentials: Credentials;
  game: WordHuntGame;
}): Promise<Record<string, string> | null> => {
  try {
    const { displayName, profileId } = credentials;
    const date = getBoardDate();
    // Only today's board counts, and an empty game isn't worth a leaderboard spot.
    if (game.board.date !== date || game.score <= 0) return null;

    const droppedAsset = await getDroppedAsset(credentials);
    const key = getLeaderboardKey(game.mode ?? "classic");
    const stored = droppedAsset.dataObject?.[key];
    // "|" is the field separator in the stored string.
    const entry = `${(displayName || "Player").replace(/\|/g, "")}|${game.score}`;

    if (stored?.date === date) {
      const scores = stored.scores ?? {};
      const previousScore = parseInt((scores[profileId] || "").split("|")[1], 10) || 0;
      if (previousScore >= game.score) return scores;
      return await writeCappedLeaderboardEntry({
        droppedAsset,
        path: `${key}.scores`,
        board: scores,
        profileId,
        value: entry,
        compare: (a, b) => compareScores(parseScore(a), parseScore(b)),
      });
    }

    const scores = { [profileId]: entry };
    await droppedAsset.updateDataObject({ [key]: { date, scores } }, {});
    return scores;
  } catch (error) {
    throw standardizeError(error);
  }
};

/** Whether a finished game has the top score in today's scores for its mode (a tie for first counts). */
export const isDailyLeader = (game: WordHuntGame, scores: Record<string, string> | null) => {
  if (!scores || game.board.date !== getBoardDate() || game.score <= 0) return false;
  const [top] = parseLeaderboard(scores);
  return !!top && game.score >= top.score;
};

/** Admin tool: removes every score from today's leaderboards (every mode). */
export const clearDailyLeaderboard = async (credentials: Credentials) => {
  try {
    const droppedAsset = await getDroppedAsset(credentials);
    const empty = { date: getBoardDate(), scores: {} };
    await droppedAsset.updateDataObject(
      Object.fromEntries(WORD_HUNT_MODES.map((mode) => [getLeaderboardKey(mode), empty])),
      {},
    );
  } catch (error) {
    throw standardizeError(error);
  }
};

/** Records a finished game without ever failing the request that ended it. Returns today's scores, or null. */
export const tryRecordDailyScore = async (args: { credentials: Credentials; game: WordHuntGame }) => {
  try {
    return await recordDailyScore(args);
  } catch (error) {
    errorHandler({ error, functionName: "tryRecordDailyScore", message: "Error recording Word Hunt daily score" });
    return null;
  }
};
