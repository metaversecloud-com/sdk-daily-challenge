import { DroppedAssetInterface } from "@rtsdk/topia";
import type { WordHuntMode } from "@shared/wordhunt/WordHuntTypes.js";
import type { ChallengeMode } from "@shared/wordquest/WordQuestTypes.js";

/** One leaderboard: `{ [profileId]: "displayName|stat|stat|…" }`, at most the top 100 players. */
export type LeaderboardMap = Record<string, string>;

/** Word Quest boards: the daily puzzle (all-time totals) and each challenge mode. */
export type WordQuestBoardMode = "daily" | ChallengeMode;

/**
 * The key asset's data object: `{ [game]: { [mode]: leaderboard } }`, plus app settings kept apart from the boards.
 *
 *   wordhunt:  { date: "YYYY-MM-DD", classic: { [profileId]: "name|score" }, golden: { … } }
 *   wordquest: { daily: { [profileId]: "name|words|guesses" }, timed: { [profileId]: "name|words|guesses|timeLeftMs|runs" }, oneshot: { … } }
 *   settings:  { wordquest: { customAnswers, customAnswersFileName } }
 */
export interface KeyAssetData {
  /** Word Hunt's boards are today-only: `date` is the board date both modes' scores belong to. */
  wordhunt?: { date: string } & Partial<Record<WordHuntMode, LeaderboardMap>>;
  wordquest?: Partial<Record<WordQuestBoardMode, LeaderboardMap>>;
  settings?: {
    /** The admin's uploaded Word Quest answer list and its file name. */
    wordquest?: { customAnswers?: string[]; customAnswersFileName?: string | null };
  };
}

export interface IDroppedAsset extends DroppedAssetInterface {
  dataObject: KeyAssetData;
}
