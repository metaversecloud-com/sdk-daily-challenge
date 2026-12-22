import { getVisitor } from "@utils/index.js";
import { readActivity } from "@utils/weeklyActivity.js";
import { Credentials } from "../../types/index.js";
import type { ChallengeRun, WordQuestVisitorData } from "@shared/wordquest/WordQuestTypes.js";
import { getAnswerPool } from "./answerPool.js";
import { pickDailyWord, getTodayDateString } from "./pickDailyWord.js";
import { normalizeStats } from "./stats.js";

type KeyParts = Pick<Credentials, "urlSlug" | "sceneDropId">;

// The per-world key on the visitor data object, shared with Word Hunt (getVisitor makes sure it exists)
export const getWordQuestKey = ({ urlSlug, sceneDropId }: KeyParts) => `${urlSlug}-${sceneDropId}`;
// Dot-path for the daily puzzle. Only ever write here, never to the shared key itself, so Word Hunt's data is untouched.
export const getWordQuestPath = (credentials: KeyParts) => `${getWordQuestKey(credentials)}.wordquest`;
export const CHALLENGE_MODES = ["timed", "oneshot"] as const;
// Challenge runs live under their own top-level keys as JSON strings: a run's guesses are a list of lists, which the
// data object store can't hold directly.
export const getChallengeKey = (credentials: KeyParts, mode: (typeof CHALLENGE_MODES)[number]) =>
  `${getWordQuestKey(credentials)}-challenge-${mode}`;

/**
 * Loads the visitor and their WordQuest data with a single data object read.
 * - withDetails: Visitor.get, for isAdmin (only the page load needs it); otherwise Visitor.create, which makes no request
 * - includeInventory: also fetch the badges the visitor owns
 */
export const getWordQuestVisitorData = async (
  credentials: Credentials,
  { withDetails = false, includeInventory = false }: { withDetails?: boolean; includeInventory?: boolean } = {},
) => {
  const { visitor, dataObject, visitorInventory } = await getVisitor(credentials, withDetails, { includeInventory });
  const stored: WordQuestVisitorData | undefined = dataObject[getWordQuestKey(credentials)]?.wordquest;

  const challenge: NonNullable<WordQuestVisitorData["challenge"]> = {};
  for (const mode of CHALLENGE_MODES) {
    const raw = dataObject[getChallengeKey(credentials, mode)];
    if (typeof raw === "string" && raw) {
      try {
        challenge[mode] = JSON.parse(raw) as ChallengeRun;
      } catch {
        // ignore a corrupt run
      }
    }
  }

  // The days this week the player finished any game in the app (for Daily Devotion)
  const activity = readActivity(dataObject, credentials);

  return { visitor, stored, challenge, activity, isAdmin: !!visitor.isAdmin, ownedBadges: visitorInventory };
};

/**
 * Today's daily puzzle: the stored one, or a new one if the stored puzzle is from an earlier day (isNew tells the
 * caller to save it). A new puzzle replaces the old one, so yesterday's guesses aren't kept; only the stats carry over.
 */
export const getTodaysPuzzle = async (
  credentials: Credentials,
  stored: WordQuestVisitorData | undefined,
): Promise<{ puzzle: WordQuestVisitorData; isNew: boolean }> => {
  const today = getTodayDateString();
  if (stored && stored.date === today) {
    // Data saved before stats existed has none yet
    const { challenge: _challenge, ...rest } = stored;
    return { puzzle: { ...rest, stats: normalizeStats(stored.stats) }, isNew: false };
  }

  // A copy, so the stored object is never mutated
  const stats = normalizeStats(stored?.stats);

  const pool = await getAnswerPool(credentials);
  return {
    puzzle: { date: today, targetWord: pickDailyWord(today, pool), guesses: [], status: "playing", stats },
    isNew: true,
  };
};
