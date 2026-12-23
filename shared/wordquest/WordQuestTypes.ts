import type { WeekDays, WeekStreak } from "../weeks.js";

export type LetterState = "correct" | "present" | "absent" | "unused";

export interface GuessResult {
  guess: string;
  feedback: LetterState[];
}

export interface WordQuestStatsData {
  gamesPlayed: number;
  gamesWon: number;
  lastWonDate: string | null;
  guessDistribution: number[]; // index 0 = solved in 1 guess, index 5 = solved in 6
  // Consecutive weeks (Monday–Sunday) with at least one daily win. Sent to the client with `current` already 0 when a
  // whole week has been missed.
  weekStreak: WeekStreak;
  // The days of the current week with a daily win (for Hot Streak)
  winDays: WeekDays | null;
}

// What the client receives
export interface WordQuestGameState {
  guesses: GuessResult[];
  status: "playing" | "won" | "lost";
  maxGuesses: number;
  wordLength: number;
  targetWord?: string; // only present once status !== "playing"
  stats: WordQuestStatsData;
  isAdmin?: boolean;
  badges?: BadgeData["badges"];
  visitorInventory?: BadgeData["visitorInventory"];
}

// Every WordQuest badge in the ecosystem (inventory sortOrder) plus the ones the player owns. Sent on page load and whenever a game
// or run ends, so the badges tab never needs a separate request.
export interface BadgeData {
  badges: Record<string, BadgeType>;
  visitorInventory: { badges: Record<string, { id: string; name: string; icon: string }> };
}

// Server-only: what's saved on the visitor's data object
export interface WordQuestVisitorData {
  date: string; // "YYYY-MM-DD"
  targetWord: string;
  guesses: GuessResult[];
  status: "playing" | "won" | "lost";
  stats: WordQuestStatsData;
  challenge?: Partial<Record<ChallengeMode, ChallengeRun>>; // today's timed / one shot runs
}

// One row of the WordQuest leaderboard (built by server/utils/wordquest/leaderboard.ts)
export interface LeaderboardRow {
  displayName: string;
  wordsCorrect: number;
  totalGuesses: number; // guesses used across solved words
  averageGuesses: number | null; // null until the player has solved a word
}

// challenge
export type ChallengeMode = "timed" | "oneshot";
export type ChallengeStatus = "playing" | "complete" | "failed" | "timeout";

export interface ChallengeRun {
  mode: ChallengeMode;
  date: string;
  words: string[];
  wordIndex: number;
  guesses: GuessResult[][];
  solved: boolean[];
  status: ChallengeStatus;
  startedAt: number;
  endsAt: number | null;
  finishedAt: number | null;
}

export interface ChallengeGameState {
  mode: ChallengeMode;
  status: ChallengeStatus | "notStarted";
  wordIndex: number;
  wordCount: number;
  guesses: GuessResult[]; // current word only
  solved: boolean[];
  maxGuesses: number;
  wordLength: number;
  endsAt: number | null;
  serverTime: number;
  words?: string[]; // only once the run is over
  score?: { wordsSolved: number; totalGuesses: number; timeLeftMs: number | null };
  // Only in the response that ends a run: the player's badges after any new ones were granted
  badges?: BadgeData["badges"];
  visitorInventory?: BadgeData["visitorInventory"];
}

/**
 * Everything WordQuest needs when it opens (GET /game-state?game=wordquest): the daily puzzle plus both challenge
 * runs, so opening a mode or its results needs no request.
 */
export interface WordQuestPageState extends WordQuestGameState {
  challenges: Record<ChallengeMode, ChallengeGameState>;
}

export interface ChallengeLeaderboardRow {
  displayName: string;
  wordsSolved: number;
  totalGuesses: number;
  timeLeftMs: number | null; // timed mode only
  runs: number;
}

/** A badge item from the ecosystem inventory. */
export interface BadgeType {
  id: string;
  /** Inventory item name: what's granted and what the player's inventory holds. */
  name: string;
  /** Shown on the Badges tab (`metadata.displayName`, or the name). */
  displayName: string;
  /** Badges tab group (`metadata.category`). */
  category: string;
  icon: string;
  description?: string;
}
