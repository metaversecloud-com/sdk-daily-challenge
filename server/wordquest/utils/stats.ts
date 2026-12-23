import { WordQuestStatsData } from "@shared/wordquest/WordQuestTypes.js";
import { addWeekDay, emptyWeekStreak, getLiveWeekStreak, getWeekNumber, recordWeek } from "@shared/weeks.js";
import { MAX_GUESSES } from "./words.js";

export const createDefaultStats = (): WordQuestStatsData => ({
  gamesPlayed: 0,
  gamesWon: 0,
  lastWonDate: null,
  guessDistribution: new Array(MAX_GUESSES).fill(0),
  weekStreak: emptyWeekStreak(),
  winDays: null,
});

/** Stats as saved before weekly streaks, with a day-in-a-row streak. */
type LegacyStats = Partial<WordQuestStatsData> & { currentStreak?: number; maxStreak?: number };

/**
 * Fills in missing fields and converts older saved stats (a new copy, so the stored object is never changed). A
 * day-in-a-row streak becomes a one-week streak in the week of the last win, so winning next week continues it; the
 * old fields are dropped. Badges already earned are owned in the player's inventory, so they stay earned.
 */
export const normalizeStats = (stats: WordQuestStatsData | undefined): WordQuestStatsData => {
  const { currentStreak: _current, maxStreak: _max, ...rest } = (stats ?? {}) as LegacyStats;
  const defaults = createDefaultStats();
  const migratedStreak = rest.lastWonDate
    ? { current: 1, best: 1, lastWeek: getWeekNumber(rest.lastWonDate) }
    : undefined;
  return {
    ...defaults,
    ...rest,
    guessDistribution: [...(rest.guessDistribution ?? defaults.guessDistribution)],
    weekStreak: { ...emptyWeekStreak(), ...(rest.weekStreak ?? migratedStreak) },
    winDays: rest.winDays ?? null,
  };
};

/** Stats as sent to the client: the week streak shows 0 once a whole week has gone by without a win. */
export const toStatsView = (stats: WordQuestStatsData | undefined, today: string): WordQuestStatsData => {
  const full = normalizeStats(stats);
  return { ...full, weekStreak: getLiveWeekStreak(full.weekStreak, today) };
};

// Call when a game ends. Returns a new stats object. Only wins count toward the week streak; a loss doesn't break it.
export const recordGameResult = (
  stats: WordQuestStatsData | undefined,
  won: boolean,
  guessesUsed: number,
  today: string,
): WordQuestStatsData => {
  const next = normalizeStats(stats);
  next.gamesPlayed += 1;

  if (won) {
    next.gamesWon += 1;
    next.guessDistribution[guessesUsed - 1] += 1;
    next.weekStreak = recordWeek(next.weekStreak, today);
    next.winDays = addWeekDay(next.winDays, today).record;
    next.lastWonDate = today;
  }
  return next;
};
