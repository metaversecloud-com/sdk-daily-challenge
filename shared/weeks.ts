/*
 * Weekly streaks and "days this week" records, shared by Word Hunt and WordQuest.
 *
 * Worlds close on weekends and some classes only meet a few days a week, so streaks count weeks rather than days in
 * a row. A week runs Monday–Sunday and is worked out from a game's board date (YYYY-MM-DD) with UTC date math:
 * 1970-01-01 was a Thursday, so week = floor((daysSince1970 + 3) / 7) starts each week on a Monday.
 */

/** A streak of consecutive weeks with at least one qualifying game. */
export interface WeekStreak {
  current: number;
  best: number;
  /** Week number of the most recent qualifying game, or null if there hasn't been one. */
  lastWeek: number | null;
}

/** The days of a single week that had a qualifying game. Only the current week is kept, so it never grows. */
export interface WeekDays {
  week: number;
  /** Weekdays with a qualifying game, 0 = Monday … 6 = Sunday. */
  days: number[];
}

/** Whole days since 1970-01-01 for a YYYY-MM-DD date. */
export const getDayNumber = (date: string) => {
  const [year, month, day] = date.split("-").map(Number);
  return Math.floor(Date.UTC(year, month - 1, day) / 86_400_000);
};

export const getWeekNumber = (date: string) => Math.floor((getDayNumber(date) + 3) / 7);

/** 0 = Monday … 6 = Sunday. */
export const getWeekday = (date: string) => (getDayNumber(date) + 3) % 7;

export const emptyWeekStreak = (): WeekStreak => ({ current: 0, best: 0, lastWeek: null });

/**
 * Returns the streak after a qualifying game on `date`. Pure. Another game in the same week changes nothing, a game
 * the following week adds one, and a gap of a week or more starts over at 1. A game dated before the last counted
 * week (e.g. an old unfinished game being closed out late) is ignored.
 */
export const recordWeek = (streak: WeekStreak | undefined, date: string): WeekStreak => {
  const { current, best, lastWeek } = { ...emptyWeekStreak(), ...streak };
  const week = getWeekNumber(date);
  if (lastWeek !== null && week <= lastWeek) return { current, best, lastWeek };
  const next = lastWeek !== null && week - lastWeek === 1 ? current + 1 : 1;
  return { current: next, best: Math.max(best, next), lastWeek: week };
};

/**
 * The streak as it stands in the week of `today`: still alive if the last qualifying game was this week or last
 * week, otherwise 0 (a whole week has been missed).
 */
export const getLiveWeekStreak = (streak: WeekStreak | undefined, today: string): WeekStreak => {
  const full = { ...emptyWeekStreak(), ...streak };
  const isAlive = full.lastWeek !== null && getWeekNumber(today) - full.lastWeek <= 1;
  return isAlive ? full : { ...full, current: 0 };
};

/**
 * Adds `date` to the week's days. Starts a fresh record when `date` is in a later week than the record. Pure.
 * `isNewDay` is false when the day was already counted (or `date` is from an earlier week, which isn't kept).
 */
export const addWeekDay = (record: WeekDays | null | undefined, date: string) => {
  const week = getWeekNumber(date);
  const day = getWeekday(date);
  if (record && week < record.week) return { record, isNewDay: false };
  const days = record && record.week === week ? record.days : [];
  if (days.includes(day)) return { record: { week, days }, isNewDay: false };
  return { record: { week, days: [...days, day].sort((a, b) => a - b) }, isNewDay: true };
};

/** How many days of `today`'s week are in the record (0 if the record is from another week). */
export const countDaysThisWeek = (record: WeekDays | null | undefined, today: string) =>
  record && record.week === getWeekNumber(today) ? record.days.length : 0;
