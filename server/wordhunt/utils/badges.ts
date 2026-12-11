import { WordHuntBadge, WordHuntGame, WordHuntMode, WordHuntStats } from "@shared/wordhunt/WordHuntTypes.js";
import { isGoldenWord } from "@shared/wordhunt/golden.js";

/**
 * How a badge is earned, keyed by the badge item's `metadata.slug`. A counting rule is earned once the count reaches
 * the item's `metadata.target`; the other rules are earned when a stat flag is set. Everything else about a badge
 * (name, description, group, mode, order, picture) comes from its ecosystem inventory item.
 */
type BadgeRule = { count: (stats: WordHuntStats) => number } | { isEarned: (stats: WordHuntStats) => boolean };

export const BADGE_RULES: Record<string, BadgeRule> = {
  "streak-7-day": { count: (s) => s.streak.best },
  "amateur-hunter": { count: (s) => s.gamesPlayed },
  "novice-hunter": { count: (s) => s.gamesPlayed },
  "seasoned-hunter": { count: (s) => s.gamesPlayed },
  "score-5k": { count: (s) => s.bestScore },
  "score-10k": { count: (s) => s.bestScore },
  "score-15k": { count: (s) => s.bestScore },
  "score-20k": { count: (s) => s.bestScore },
  "score-100k-total": { count: (s) => s.totalScore },
  "found-topia": { isEarned: (s) => s.foundTopia },
  "long-word": { isEarned: (s) => s.foundLongWord },
  // Set by finishGame when the player's score is the highest on today's leaderboard (ties count).
  "crown": { isEarned: (s) => s.wonCrown },
  "gold-rush": { count: (s) => s.goldenBestStreak ?? 0 },
  "midas-touch": { count: (s) => s.goldenMostWords ?? 0 },
};

/** A Word Hunt badge item from the ecosystem inventory, with the metadata the game uses. */
export interface WordHuntBadgeItem {
  /** Inventory item name: what's granted and what the player's inventory holds. */
  name: string;
  displayName: string;
  slug: string;
  description: string;
  category: string;
  mode: WordHuntMode;
  /** How much a counting badge needs; null for the other badges. */
  target: number | null;
  image: string;
}

/** The inventory item fields read here (a subset of the SDK's InventoryItemInterface). */
type InventoryBadgeItem = {
  name?: string | null;
  description?: string | null;
  image_path?: string | null;
  metadata?: object | null;
};

/**
 * Turns Word Hunt badge items (already in sortOrder) into the badge catalog. An item without a known `metadata.slug`,
 * or a counting badge without a numeric `metadata.target`, can't be awarded, so it's left out with a warning.
 */
export const toBadgeCatalog = (items: InventoryBadgeItem[]): WordHuntBadgeItem[] =>
  items.flatMap((item) => {
    const metadata = (item.metadata ?? {}) as Record<string, unknown>;
    const slug = typeof metadata.slug === "string" ? metadata.slug : "";
    const rule = BADGE_RULES[slug];
    const target = typeof metadata.target === "number" ? metadata.target : null;
    if (!item.name || !rule || ("count" in rule && target === null)) {
      console.warn(`Word Hunt badge "${item.name}" has no award rule (metadata.slug "${slug}", target ${target})`);
      return [];
    }
    return [
      {
        name: item.name,
        displayName:
          typeof metadata.displayName === "string" && metadata.displayName ? metadata.displayName : item.name,
        slug,
        description: item.description || "",
        category: typeof metadata.category === "string" ? metadata.category : "",
        mode: metadata.mode === "golden" ? "golden" : "classic",
        target: "count" in rule ? target : null,
        image: item.image_path || "",
      },
    ];
  });

const isEarned = (badge: WordHuntBadgeItem, stats: WordHuntStats) => {
  const rule = BADGE_RULES[badge.slug];
  if (!rule) return false;
  if ("count" in rule) return badge.target !== null && rule.count(stats) >= badge.target;
  return rule.isEarned(stats);
};

export const LONG_WORD_LENGTH = 7;
export const TOPIA_WORD = "topia";

export const emptyStats = (): WordHuntStats => ({
  gamesPlayed: 0,
  totalScore: 0,
  bestScore: 0,
  streak: { current: 0, best: 0, lastDate: null },
  foundTopia: false,
  foundLongWord: false,
  wonCrown: false,
  goldenBestStreak: 0,
  goldenMostWords: 0,
});

/** Whole days since 1970-01-01 for a YYYY-MM-DD board date. */
const dayNumber = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
};

/** Returns new stats that include a game that just finished. Pure: does not change `stats`. */
export const recordFinishedGame = (stats: WordHuntStats | undefined, game: WordHuntGame): WordHuntStats => {
  const previous = { ...emptyStats(), ...stats, streak: { ...emptyStats().streak, ...stats?.streak } };
  const date = game.board.date;

  let { current, best, lastDate } = previous.streak;
  if (lastDate === null || dayNumber(date) > dayNumber(lastDate)) {
    current = lastDate !== null && dayNumber(date) - dayNumber(lastDate) === 1 ? current + 1 : 1;
    lastDate = date;
  }
  best = Math.max(best, current);

  return {
    gamesPlayed: previous.gamesPlayed + 1,
    totalScore: previous.totalScore + game.score,
    bestScore: Math.max(previous.bestScore, game.score),
    streak: { current, best, lastDate },
    foundTopia: previous.foundTopia || game.foundWords.some(({ word }) => word === TOPIA_WORD),
    foundLongWord: previous.foundLongWord || game.foundWords.some(({ word }) => word.length >= LONG_WORD_LENGTH),
    // Leaderboard placement isn't part of the game itself, so finishGame sets this after recording the score.
    wonCrown: previous.wonCrown,
    // Golden bests carry over unchanged; only golden games update them (recordFinishedGoldenGame).
    goldenBestStreak: previous.goldenBestStreak,
    goldenMostWords: previous.goldenMostWords,
  };
};

/**
 * Returns new stats that include a golden game that just finished. Only the golden bests change: golden games
 * don't count toward games played, scores, or streaks. Pure: does not change `stats`.
 */
export const recordFinishedGoldenGame = (stats: WordHuntStats | undefined, game: WordHuntGame): WordHuntStats => {
  const previous = { ...emptyStats(), ...stats };
  const goldenWords = game.foundWords.filter(({ word }) => isGoldenWord(word, game.board.goldenLetter)).length;
  return {
    ...previous,
    goldenBestStreak: Math.max(previous.goldenBestStreak ?? 0, game.goldenBestStreak ?? 0),
    goldenMostWords: Math.max(previous.goldenMostWords ?? 0, goldenWords),
  };
};

/** Names of the catalog badges the stats earn. */
export const getEarnedNames = (stats: WordHuntStats | undefined, catalog: WordHuntBadgeItem[]) => {
  const full = { ...emptyStats(), ...stats };
  return catalog.filter((badge) => isEarned(badge, full)).map((badge) => badge.name);
};

export const getNewBadgeNames = (
  before: WordHuntStats | undefined,
  after: WordHuntStats,
  catalog: WordHuntBadgeItem[],
) => {
  const had = new Set(getEarnedNames(before, catalog));
  return getEarnedNames(after, catalog).filter((name) => !had.has(name));
};

/**
 * The badge list for the Badges tab, in catalog (inventory sortOrder) order. A badge counts as earned if the stats
 * say so or it is in the player's inventory.
 */
export const buildBadgeList = (
  stats: WordHuntStats | undefined,
  catalog: WordHuntBadgeItem[],
  inventoryNames: Iterable<string> = [],
): WordHuntBadge[] => {
  const full = { ...emptyStats(), ...stats };
  const owned = new Set(inventoryNames);
  return catalog.map((badge) => {
    const rule = BADGE_RULES[badge.slug];
    const progress =
      rule && "count" in rule && badge.target !== null
        ? { current: Math.min(rule.count(full), badge.target), target: badge.target }
        : null;
    return {
      slug: badge.slug,
      image: badge.image,
      name: badge.name,
      displayName: badge.displayName,
      description: badge.description,
      category: badge.category,
      mode: badge.mode,
      earned: isEarned(badge, full) || owned.has(badge.name),
      progress,
    };
  });
};
