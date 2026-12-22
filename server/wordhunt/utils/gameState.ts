import { randomUUID } from "crypto";
import { AnalyticType, VisitorInterface } from "@rtsdk/topia";
import {
  WORD_HUNT_MODES,
  WordHuntBoard,
  WordHuntGame,
  WordHuntMode,
  WordHuntModeStatus,
  WordHuntStats,
  WordHuntStoredGame,
  WordHuntVisitorData,
} from "@shared/wordhunt/WordHuntTypes.js";
import { WeekDays } from "@shared/weeks.js";
import { getVisitor } from "@utils/getVisitor.js";
import { standardizeError } from "@utils/standardizeError.js";
import { Visitor } from "@utils/topiaInit.js";
import { getActivityPath, readActivity, recordPlayedDay } from "@utils/weeklyActivity.js";
import { Credentials } from "../../types/index.js";
import { getGameFinishedAnalytics, recordGameFinished } from "./analytics.js";
import { getNewBadgeNames, recordFinishedGame, recordFinishedGoldenGame } from "./badges.js";
import { getWordHuntBadgeCatalog } from "./getWordHuntBadges.js";
import { grantBadges } from "./grantBadges.js";
import { getBoardDate, getDailyWordPoints } from "./board.js";
import { isDailyLeader, tryRecordDailyScore } from "./leaderboard.js";
import { getGameMode } from "./mode.js";
import { GAME_DURATION_MS, SUBMISSION_GRACE_MS } from "./constants.js";
import { getWordOfTheDay } from "./wordOfTheDay.js";
import { BADGES } from "../../wordquest/utils/badges/badgeCatalog.js";
import { grantEarnedBadges } from "../../wordquest/utils/badges/grantBadges.js";

type WorldScopedData = { [key: string]: any; wordhunt?: WordHuntVisitorData & { golden?: WordHuntVisitorData } };

const getDataKey = ({ urlSlug, sceneDropId }: Credentials) => `${urlSlug}-${sceneDropId}`;
/**
 * Where a mode's data lives on the visitor data object. Classic keeps its original location (so existing games and
 * stats carry over); golden games live under `.wordhunt.golden`.
 */
const getModePath = (credentials: Credentials, mode: WordHuntMode) =>
  `${getDataKey(credentials)}.wordhunt${mode === "classic" ? "" : `.${mode}`}`;
const getGamePath = (credentials: Credentials, mode: WordHuntMode) => `${getModePath(credentials, mode)}.game`;

/** Converts a saved game to the API shape. Words from both the current map and the older list format are kept. */
export const fromStoredGame = (stored: WordHuntStoredGame): WordHuntGame => {
  const { found, foundWords: legacyFoundWords, score: _legacyScore, ...rest } = stored;
  const points = new Map<string, number>();
  for (const { word, points: value } of legacyFoundWords ?? []) points.set(word, value);
  for (const [word, value] of Object.entries(found ?? {})) points.set(word, value);

  const foundWords = [...points].map(([word, value]) => ({ word, points: value }));
  return { ...rest, foundWords, score: foundWords.reduce((total, { points: value }) => total + value, 0) };
};

/** Converts a game to the saved shape (found words as a map, score derived from it). */
export const toStoredGame = ({ foundWords, score: _score, ...rest }: WordHuntGame): WordHuntStoredGame => ({
  ...rest,
  found: Object.fromEntries(foundWords.map(({ word, points }) => [word, points])),
});

/*
 * In-memory copy of each player's current game, so submitting a word doesn't have to load the visitor's data
 * object first. A game's board and timer never change after it starts, and found words are added through
 * addFoundWord, so the copy stays accurate. If a request lands on another server instance, it just loads the
 * game from Topia once. Entries are dropped once their game can no longer accept words.
 */
const gameCache = new Map<string, WordHuntGame>();
const MAX_CACHED_GAMES = 5000;

const getCacheKey = ({ urlSlug, sceneDropId, visitorId }: Credentials, mode: WordHuntMode) =>
  `${urlSlug}-${sceneDropId}-${visitorId}-${mode}`;

const cacheGame = (credentials: Credentials, mode: WordHuntMode, game: WordHuntGame | null) => {
  const key = getCacheKey(credentials, mode);
  if (!game || !isGameActive(game)) {
    gameCache.delete(key);
    return;
  }
  if (gameCache.size >= MAX_CACHED_GAMES) {
    for (const [cachedKey, cachedGame] of gameCache) if (!isGameActive(cachedGame)) gameCache.delete(cachedKey);
    if (gameCache.size >= MAX_CACHED_GAMES) gameCache.delete(gameCache.keys().next().value!);
  }
  gameCache.set(key, game);
};

/** The cached in-progress game with this id, or null if it isn't cached (or has ended). */
export const getCachedGame = (credentials: Credentials, mode: WordHuntMode, gameId: unknown) => {
  const game = gameCache.get(getCacheKey(credentials, mode));
  return game && game.gameId === gameId && isGameActive(game) ? game : null;
};

/** For tests. */
export const clearGameCache = () => gameCache.clear();

/** Whether the player hasn't started today's board in a mode, is playing it, or has finished it. */
const getModeStatus = (game: WordHuntGame | null, today: string): WordHuntModeStatus => {
  if (!game || game.board.date !== today) return "not_started";
  return isGameActive(game) ? "in_progress" : "finished";
};

/**
 * Loads the visitor and their Word Hunt data for `mode`, which lives on the visitor data object under the
 * per-world key `${urlSlug}-${sceneDropId}` (initialized by getVisitor). Also returns every mode's game (`games`)
 * and each mode's status for today, all from the same read.
 * Lifetime `stats` are classic only (golden games don't count toward stats or badges). `activity` is the days this
 * week the player finished any game in the app (for Daily Devotion).
 */
export const getWordHuntVisitor = async (
  credentials: Credentials,
  options: { includeInventory?: boolean; shouldGetVisitorDetails?: boolean; mode?: WordHuntMode } = {},
) => {
  try {
    // shouldGetVisitorDetails loads the visitor's details (including isAdmin) with Visitor.get.
    const { includeInventory = false, shouldGetVisitorDetails = false, mode = "classic" } = options;
    const { visitor, dataObject, visitorInventory } = await getVisitor(credentials, shouldGetVisitorDetails, {
      includeInventory,
    });
    const wordhunt = (dataObject as { [key: string]: WorldScopedData })[getDataKey(credentials)]?.wordhunt;
    const modeData = (forMode: WordHuntMode): WordHuntVisitorData | undefined =>
      forMode === "classic" ? wordhunt : wordhunt?.[forMode];
    const loadGame = (forMode: WordHuntMode) => {
      const stored = modeData(forMode)?.game;
      return stored ? fromStoredGame(stored) : null;
    };

    const today = getBoardDate();
    const games = Object.fromEntries(WORD_HUNT_MODES.map((forMode) => [forMode, loadGame(forMode)])) as Record<
      WordHuntMode,
      WordHuntGame | null
    >;
    const modes = Object.fromEntries(
      WORD_HUNT_MODES.map((forMode) => [forMode, getModeStatus(games[forMode], today)]),
    ) as Record<WordHuntMode, WordHuntModeStatus>;

    const game = games[mode];
    const stats = wordhunt?.stats as WordHuntStats | undefined;
    const replayDate = modeData(mode)?.replayDate;
    for (const forMode of WORD_HUNT_MODES) cacheGame(credentials, forMode, games[forMode]);

    const activity = readActivity(dataObject, credentials);

    return { visitor, game, games, stats, replayDate, modes, visitorInventory, activity };
  } catch (error) {
    throw standardizeError(error);
  }
};

/**
 * A visitor instance for saving to an existing game. Unlike getVisitor it makes no request to Topia, which is
 * safe here because the per-world key was already initialized when the game started.
 */
export const getVisitorForSave = (credentials: Credentials): VisitorInterface =>
  Visitor.create(credentials.visitorId, credentials.urlSlug, { credentials });

export const saveGame = async ({
  credentials,
  visitor,
  game,
  stats,
  activity,
  analytics,
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  game: WordHuntGame;
  stats?: WordHuntStats;
  /** The days this week with a finished game, when this save adds one. */
  activity?: WeekDays;
  /** Topia analytics events to record with this save (no extra request). */
  analytics?: AnalyticType[];
}) => {
  try {
    // Dot-path keys so only this mode's game (and the classic stats) are replaced, leaving other fields untouched.
    // A finished game from an earlier day is never shown again, so it's cleared instead of saved: its result already
    // lives on in the stats, and the data object doesn't keep old boards and found words.
    const mode = getGameMode(game);
    await visitor.updateDataObject(
      {
        [getGamePath(credentials, mode)]: isStaleGame(game) ? null : toStoredGame(game),
        ...(stats && { [`${getModePath(credentials, "classic")}.stats`]: stats }),
        ...(activity && { [getActivityPath(credentials)]: activity }),
      },
      analytics?.length ? { analytics } : {},
    );
    cacheGame(credentials, mode, game);
  } catch (error) {
    throw standardizeError(error);
  }
};

/**
 * Saves one newly found word. Only that word's entry is written (plus the golden streak in golden mode), so words
 * submitted at the same time can't overwrite each other. The word is added to `game` before saving (so a duplicate
 * submitted meanwhile is rejected) and removed again if the save fails.
 */
export const addFoundWord = async ({
  credentials,
  visitor,
  game,
  word,
  points,
  goldenStreak,
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  game: WordHuntGame;
  word: string;
  points: number;
  /** Golden mode: the streak after this word. */
  goldenStreak?: number;
}) => {
  const previousStreak = game.goldenStreak;
  const previousBestStreak = game.goldenBestStreak;
  game.foundWords.push({ word, points });
  game.score += points;
  if (goldenStreak !== undefined) {
    game.goldenStreak = goldenStreak;
    game.goldenBestStreak = Math.max(game.goldenBestStreak ?? 0, goldenStreak);
  }
  try {
    const gamePath = getGamePath(credentials, getGameMode(game));
    await visitor.updateDataObject(
      {
        [`${gamePath}.found.${word}`]: points,
        ...(goldenStreak !== undefined && {
          [`${gamePath}.goldenStreak`]: goldenStreak,
          [`${gamePath}.goldenBestStreak`]: game.goldenBestStreak,
        }),
      },
      {},
    );
  } catch (error) {
    game.foundWords = game.foundWords.filter((found) => found.word !== word);
    game.score -= points;
    game.goldenStreak = previousStreak;
    game.goldenBestStreak = previousBestStreak;
    throw standardizeError(error);
  }
};

/**
 * Deletes a game the player left before finding any words, so it doesn't count and they can start that mode again
 * today. Nothing else about the game is recorded.
 */
export const discardGame = async (credentials: Credentials, visitor: VisitorInterface, mode: WordHuntMode) => {
  try {
    await visitor.updateDataObject({ [getGamePath(credentials, mode)]: null }, {});
    cacheGame(credentials, mode, null);
  } catch (error) {
    throw standardizeError(error);
  }
};

/** Whether a game is finished and from a board before today's (so it's never shown again and can be cleared). */
export const isStaleGame = (game: WordHuntGame | null, today = getBoardDate()): game is WordHuntGame =>
  !!game && !!game.endedAt && game.board.date < today;

/**
 * Clears finished games from earlier days (one write for every mode given). Their results are already in the stats,
 * so only today's game is ever kept on the data object.
 */
export const clearStaleGames = async (credentials: Credentials, visitor: VisitorInterface, modes: WordHuntMode[]) => {
  if (modes.length === 0) return;
  try {
    await visitor.updateDataObject(Object.fromEntries(modes.map((mode) => [getGamePath(credentials, mode), null])), {});
  } catch (error) {
    throw standardizeError(error);
  }
};

/**
 * Admin tool: deletes the player's games for `boardDate` in every mode so they can play them again (for testing).
 * Lifetime stats and badges are kept. Their later games on that day are marked as replays and left out of analytics.
 */
export const resetGame = async (credentials: Credentials, boardDate: string) => {
  try {
    const updates = Object.fromEntries(
      WORD_HUNT_MODES.flatMap((mode) => [
        [getGamePath(credentials, mode), null],
        [`${getModePath(credentials, mode)}.replayDate`, boardDate],
      ]),
    );
    await getVisitorForSave(credentials).updateDataObject(updates, {});
    for (const mode of WORD_HUNT_MODES) cacheGame(credentials, mode, null);
  } catch (error) {
    throw standardizeError(error);
  }
};

export const createGame = (
  board: WordHuntBoard,
  now = Date.now(),
  isReplay = false,
  mode: WordHuntMode = "classic",
): WordHuntGame => ({
  ...(isReplay && { isReplay }),
  ...(mode !== "classic" && { mode, goldenStreak: 0 }),
  gameId: randomUUID(),
  board,
  startedAt: now,
  endsAt: now + GAME_DURATION_MS,
  endedAt: null,
  endReason: null,
  score: 0,
  foundWords: [],
});

export const isGameActive = (game: WordHuntGame | null, now = Date.now()): game is WordHuntGame =>
  !!game && !game.endedAt && now <= game.endsAt + SUBMISSION_GRACE_MS;

/**
 * Marks a game whose timer ran out (but was never explicitly ended, e.g. the drawer was closed)
 * as finished. Returns true if the game was changed and needs to be saved.
 */
export const finalizeIfExpired = (game: WordHuntGame | null, now = Date.now()) => {
  if (!game || game.endedAt || now <= game.endsAt + SUBMISSION_GRACE_MS) return false;
  game.endedAt = game.endsAt;
  game.endReason = "timeout";
  return true;
};

/**
 * Today's words and their points while `game` is in progress on today's board (so the client can check words
 * instantly), otherwise undefined. The list is visible to the client by design; every submission is still checked
 * on the server (handleSubmitWord), which is what scores and saves a word.
 */
export const getValidWordsForGame = (game: WordHuntGame | null, today: string) =>
  isGameActive(game) && game.board.date === today ? getDailyWordPoints(today, getGameMode(game)) : undefined;

/**
 * Records a game that has just ended on today's leaderboard for its mode, saves it with the player's updated
 * lifetime stats, then grants any badges those stats unlocked (including CROWN! if a classic score tops today's
 * leaderboard). Golden games only update the golden bests, so they can earn the golden badges but nothing else.
 * Every finished game (either mode) also counts as a day played this week, for the WordQuest Daily Devotion badge.
 * Returns the names of the newly earned badges and the updated stats. Leaderboard and badge problems never fail the
 * request.
 */
export const finishGame = async ({
  credentials,
  visitor,
  game,
  stats,
  activity,
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  game: WordHuntGame;
  stats: WordHuntStats | undefined;
  /** The days this week the player finished a game in the app (from getWordHuntVisitor). */
  activity?: WeekDays | null;
}) => {
  const isGolden = getGameMode(game) === "golden";
  // Golden games only update the golden bests (for the golden badges), never the classic stats.
  const nextStats = isGolden
    ? recordFinishedGoldenGame(stats, game)
    : recordFinishedGame(stats, game, getWordOfTheDay(game.board.date, "classic")?.word);
  // Record today's score first (on the game's own mode's leaderboard), so the CROWN! check sees it and CROWN! is
  // included in the new badges below. CROWN! is a classic badge, so only classic games can earn it.
  // recordDailyScore returns today's scores after recording, so the leader check needs no second read.
  const todaysScores = await tryRecordDailyScore({ credentials, game });
  if (!isGolden && !nextStats.wonCrown && isDailyLeader(game, todaysScores)) nextStats.wonCrown = true;
  const newBadges = getNewBadgeNames(stats, nextStats, await getWordHuntBadgeCatalog(credentials));

  // Daily Devotion is a WordQuest badge that every game in the app counts toward. It's only checked when this game
  // adds a new day, so most games make no extra request, and it's granted before the save so its analytics ride on
  // that write.
  const played = recordPlayedDay(activity, game.board.date);
  const devotionBadges: string[] =
    played.isNewDay && played.earnsDailyDevotion
      ? (await grantEarnedBadges({ credentials, visitor, earned: [BADGES.dailyDevotion] })).granted
      : [];

  const analytics = getGameFinishedAnalytics(credentials, game, [...newBadges, ...devotionBadges]);
  await saveGame({
    credentials,
    visitor,
    game,
    stats: nextStats,
    activity: played.isNewDay ? played.activity : undefined,
    analytics,
  });
  // Recorded in the background; never fails or slows down the request.
  void recordGameFinished(credentials, game);
  await grantBadges({ credentials, visitor, names: newBadges });
  return { newBadges: [...newBadges, ...devotionBadges], stats: nextStats };
};
