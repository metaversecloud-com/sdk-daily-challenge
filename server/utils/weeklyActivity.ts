import { addWeekDay, WeekDays } from "@shared/weeks.js";
import { Credentials } from "../types/index.js";

/*
 * The days this week a player finished any game in the app (Word Hunt classic or golden, WordQuest daily, Timed or
 * One Shot), for the Daily Devotion badge. Saved on the visitor under the per-world key as `activity`, and only the
 * current week is kept, so it never grows.
 */

/** Different days in one week a player must finish a game to earn Daily Devotion. */
export const DAILY_DEVOTION_DAYS = 3;

/** Dot-path for the record. Written alongside each game's own save, so it costs no extra request. */
export const getActivityPath = ({ urlSlug, sceneDropId }: Pick<Credentials, "urlSlug" | "sceneDropId">) =>
  `${urlSlug}-${sceneDropId}.activity`;

/** The record from a visitor data object, or null if there isn't one yet. */
export const readActivity = (
  dataObject: Record<string, any> | undefined,
  { urlSlug, sceneDropId }: Pick<Credentials, "urlSlug" | "sceneDropId">,
): WeekDays | null => {
  const activity = dataObject?.[`${urlSlug}-${sceneDropId}`]?.activity;
  return activity && typeof activity.week === "number" && Array.isArray(activity.days) ? activity : null;
};

/**
 * Adds a finished game on `date` (the game's own board date) to the record. Pure.
 * - `isNewDay`: the day wasn't counted yet, so the record needs saving.
 * - `earnsDailyDevotion`: the week now has enough days.
 */
export const recordPlayedDay = (activity: WeekDays | null | undefined, date: string) => {
  const { record, isNewDay } = addWeekDay(activity, date);
  return { activity: record, isNewDay, earnsDailyDevotion: record.days.length >= DAILY_DEVOTION_DAYS };
};
