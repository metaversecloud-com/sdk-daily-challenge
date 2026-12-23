import { getDroppedAsset } from "@utils/index.js";
import { writeCappedLeaderboardEntry } from "@utils/droppedAssets/cappedLeaderboard.js";
import type { LeaderboardRow, WordQuestStatsData } from "@shared/wordquest/WordQuestTypes.js";
import { Credentials } from "../../types/index.js";

// Stored per player as "displayName|wordsCorrect|totalGuesses"
// totalGuesses counts guesses used on solved words only.

// A pipe in a display name would break the parsing, so strip it
const cleanName = (name: string) => (name || "").replace(/\|/g, "").trim() || "Player";

const parseRow = (value: string): LeaderboardRow => {
  const [name, words, guesses] = value.split("|");
  const wordsCorrect = parseInt(words) || 0;
  const totalGuesses = parseInt(guesses) || 0;
  return {
    displayName: name || "Player",
    wordsCorrect,
    totalGuesses,
    averageGuesses: wordsCorrect > 0 ? totalGuesses / wordsCorrect : null,
  };
};

// Most words first; ties go to the lower average; unsolved players last
const compareRows = (a: LeaderboardRow, b: LeaderboardRow) => {
  if (b.wordsCorrect !== a.wordsCorrect) return b.wordsCorrect - a.wordsCorrect;
  if (a.averageGuesses === null && b.averageGuesses === null) return a.displayName.localeCompare(b.displayName);
  if (a.averageGuesses === null) return 1;
  if (b.averageGuesses === null) return -1;
  return a.averageGuesses - b.averageGuesses;
};

// Words solved and guesses spent on them, from the player's own stats (already including this game)
const totalsFromStats = (stats: WordQuestStatsData) => ({
  wordsCorrect: stats.gamesWon,
  totalGuesses: stats.guessDistribution.reduce((sum, count, index) => sum + count * (index + 1), 0),
});

// Called once when a game ends, with the player's stats after it. Only the top 100 players are kept (see
// writeCappedLeaderboardEntry); a player who isn't on the board (new, or dropped from it) has their totals rebuilt
// from their stats, so falling off the board never resets them.
export const recordLeaderboardResult = async (
  credentials: Credentials,
  won: boolean,
  guessesUsed: number,
  stats: WordQuestStatsData,
) => {
  const { profileId } = credentials;
  const displayName = cleanName(credentials.displayName);

  const droppedAsset = await getDroppedAsset(credentials);
  const board: Record<string, string> | undefined = droppedAsset.dataObject?.leaderboard;
  const previous = board?.[profileId];

  let wordsCorrect: number;
  let totalGuesses: number;
  if (previous) {
    const [, prevWords = "0", prevGuesses = "0"] = previous.split("|");
    wordsCorrect = (parseInt(prevWords) || 0) + (won ? 1 : 0);
    totalGuesses = (parseInt(prevGuesses) || 0) + (won ? guessesUsed : 0);
  } else {
    ({ wordsCorrect, totalGuesses } = totalsFromStats(stats));
  }

  await writeCappedLeaderboardEntry({
    droppedAsset,
    path: "leaderboard",
    board,
    profileId,
    value: `${displayName}|${wordsCorrect}|${totalGuesses}`,
    compare: (a, b) => compareRows(parseRow(a), parseRow(b)),
  });
};

export const getLeaderboard = async (credentials: Credentials, limit = 20): Promise<LeaderboardRow[]> => {
  const droppedAsset = await getDroppedAsset(credentials);
  const board: Record<string, unknown> = droppedAsset.dataObject?.leaderboard ?? {};

  const rows: LeaderboardRow[] = Object.values(board)
    .filter((v): v is string => typeof v === "string")
    .map(parseRow);

  rows.sort(compareRows);

  return rows.slice(0, limit);
};
