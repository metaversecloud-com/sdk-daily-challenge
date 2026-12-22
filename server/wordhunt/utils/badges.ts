import { WordHuntBadge, WordHuntGame, WordHuntMode, WordHuntStats } from "@shared/wordhunt/WordHuntTypes.js";
import { isGoldenWord } from "@shared/wordhunt/golden.js";
import { emptyWeekStreak, getWeekNumber, recordWeek } from "@shared/weeks.js";

/**
 * How a badge is earned, keyed by the badge item's `metadata.slug`. A counting rule is earned once the count reaches
 * the item's `metadata.target`; the other rules are earned when a stat flag is set. Everything else about a badge
 * (name, description, group, mode, order, picture) comes from its ecosystem inventory item.
 */
type BadgeRule = { count: (stats: WordHuntStats) => number } | { isEarned: (stats: WordHuntStats) => boolean };

export const BADGE_RULES: Record<string, BadgeRule> = {
  // Weeks in a row with at least one game (metadata.target is the number of weeks).
  "streak-4-week": { count: (s) => s.weekStreak.best },
  "rookie-sleuth": { count: (s) => s.gamesPlayed },
  "junior-sleuth": { count: (s) => s.gamesPlayed },
  "seasoned-sleuth": { count: (s) => s.gamesPlayed },
  "score-5k": { count: (s) => s.bestScore },
  "score-10k": { count: (s) => s.bestScore },
  "score-15k": { count: (s) => s.bestScore },
  "score-20k": { count: (s) => s.bestScore },
  "score-100k-total": { count: (s) => s.totalScore },
  "treasure-finder": { isEarned: (s) => s.foundWordOfTheDay },
  "big-word-catcher": { isEarned: (s) => s.foundLongWord },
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

export const emptyStats = (): WordHuntStats => ({
  gamesPlayed: 0,
  totalScore: 0,
  bestScore: 0,
  weekStreak: emptyWeekStreak(),
  foundWordOfTheDay: false,
  foundLongWord: false,
  wonCrown: false,
  goldenBestStreak: 0,
  goldenMostWords: 0,
});

/** Stats as saved before weekly streaks: a day-in-a-row streak and a "Topia" flag, both since replaced. */
type LegacyStats = Partial<WordHuntStats> & { streak?: { lastDate?: string | null }; foundTopia?: boolean };

/**
 * Fills in missing fields and converts older saved stats. A day-in-a-row streak becomes a one-week streak in the week
 * it was last played (so playing next week continues it); the old fields are dropped. Badges already earned are
 * owned in the player's inventory, so they stay earned.
 */
export const normalizeStats = (stats: WordHuntStats | undefined): WordHuntStats => {
  const { streak: legacyStreak, foundTopia: _foundTopia, ...rest } = (stats ?? {}) as LegacyStats;
  const lastDate = legacyStreak?.lastDate;
  const migratedStreak = lastDate ? { current: 1, best: 1, lastWeek: getWeekNumber(lastDate) } : undefined;
  return {
    ...emptyStats(),
    ...rest,
    weekStreak: { ...emptyWeekStreak(), ...(rest.weekStreak ?? migratedStreak) },
  };
};

/**
 * Returns new stats that include a classic game that just finished. Pure: does not change `stats`.
 * `wordOfTheDay` is the word of the day for the game's board (finding it earns Treasure Finder).
 */
export const recordFinishedGame = (
  stats: WordHuntStats | undefined,
  game: WordHuntGame,
  wordOfTheDay?: string | null,
): WordHuntStats => {
  const previous = normalizeStats(stats);
  return {
    ...previous,
    gamesPlayed: previous.gamesPlayed + 1,
    totalScore: previous.totalScore + game.score,
    bestScore: Math.max(previous.bestScore, game.score),
    weekStreak: recordWeek(previous.weekStreak, game.board.date),
    foundWordOfTheDay:
      previous.foundWordOfTheDay || (!!wordOfTheDay && game.foundWords.some(({ word }) => word === wordOfTheDay)),
    foundLongWord: previous.foundLongWord || game.foundWords.some(({ word }) => word.length >= LONG_WORD_LENGTH),
    // Leaderboard placement isn't part of the game itself, so finishGame sets wonCrown after recording the score.
    // Golden bests carry over unchanged; only golden games update them (recordFinishedGoldenGame).
  };
};

/**
 * Returns new stats that include a golden game that just finished. Only the golden bests change: golden games
 * don't count toward games played, scores, or streaks. Pure: does not change `stats`.
 */
export const recordFinishedGoldenGame = (stats: WordHuntStats | undefined, game: WordHuntGame): WordHuntStats => {
  const previous = normalizeStats(stats);
  const goldenWords = game.foundWords.filter(({ word }) => isGoldenWord(word, game.board.goldenLetter)).length;
  return {
    ...previous,
    goldenBestStreak: Math.max(previous.goldenBestStreak ?? 0, game.goldenBestStreak ?? 0),
    goldenMostWords: Math.max(previous.goldenMostWords ?? 0, goldenWords),
  };
};

/** Names of the catalog badges the stats earn. */
export const getEarnedNames = (stats: WordHuntStats | undefined, catalog: WordHuntBadgeItem[]) => {
  const full = normalizeStats(stats);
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
  const full = normalizeStats(stats);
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
