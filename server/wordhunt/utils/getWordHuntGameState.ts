import {
  WORD_HUNT_MODES,
  WordHuntGame,
  WordHuntGameStateResponse,
  WordHuntMode,
  WordHuntPageState,
} from "@shared/wordhunt/WordHuntTypes.js";
import { Request } from "express";
import { getCredentials } from "@utils/index.js";
import { getBoardDate, getDailyBoard } from "./board.js";
import {
  clearStaleGames,
  finalizeIfExpired,
  finishGame,
  getValidWordsForGame,
  getWordHuntVisitor,
  isStaleGame,
} from "./gameState.js";
import { getRevealedWordOfTheDay } from "./wordOfTheDay.js";
import { buildBadgeList } from "./badges.js";
import { getWordHuntBadgeCatalog, grantMissingBadges } from "./getWordHuntBadges.js";

type Credentials = ReturnType<typeof getCredentials>;

/** One mode's board and game, in the same shape that mode's actions (start, end) return. */
export const getWordHuntModeState = (
  mode: WordHuntMode,
  game: WordHuntGame | null,
  serverTime = Date.now(),
): WordHuntGameStateResponse => {
  const board = getDailyBoard(undefined, mode);
  return {
    board,
    game,
    serverTime,
    wordOfTheDay: getRevealedWordOfTheDay(game),
    validWords: getValidWordsForGame(game, board.date),
    mode,
  };
};

/**
 * Word Hunt's page state (GET /game-state?game=wordhunt): today's board and game for every mode plus the Badges tab,
 * from one visitor read, so the client can switch modes or open Badges without another request. A game whose timer
 * ran out is finished (and scored) here.
 */
export const getWordHuntGameState = async (
  credentials: Credentials,
  query: Request["query"] = {},
): Promise<WordHuntPageState> => {
  // Visitor details say whether the player is a world admin (shows the admin tools); the inventory says which badges
  // they own.
  const { visitor, games, stats, modes, visitorInventory, activity } = await getWordHuntVisitor(credentials, {
    shouldGetVisitorDetails: true,
    includeInventory: true,
  });
  const ownedNames = Object.keys(visitorInventory || {});
  // The badges come from the ecosystem inventory. Topia adds ?forceRefreshInventory=true to the iframe URL after new
  // badge items are uploaded; refreshing here also refreshes the cache finishGame reads below.
  const catalog = await getWordHuntBadgeCatalog(credentials, query.forceRefreshInventory === "true");
  // Checked against the stats as loaded: badges earned by finishing an expired game below are granted by finishGame.
  await grantMissingBadges({ credentials, visitor, stats, ownedNames, catalog });

  // One at a time, so each finished game's stats build on the last. finishGame also records the score on today's
  // leaderboard.
  // A game from an earlier day is cleared once it's finished (finishGame does that itself when it saves one), so the
  // data object only ever holds today's games.
  let latestStats = stats;
  const staleModes: WordHuntMode[] = [];
  for (const mode of WORD_HUNT_MODES) {
    const game = games[mode];
    if (game && finalizeIfExpired(game)) {
      ({ stats: latestStats } = await finishGame({ credentials, visitor, game, stats: latestStats, activity }));
      // Only today's game decides today's status; an old unfinished game being closed out doesn't.
      if (game.board.date === getBoardDate()) modes[mode] = "finished";
    } else if (isStaleGame(game)) {
      staleModes.push(mode);
    }
    if (isStaleGame(game)) games[mode] = null;
  }
  await clearStaleGames(credentials, visitor, staleModes);

  const serverTime = Date.now();
  const byMode = Object.fromEntries(
    WORD_HUNT_MODES.map((mode) => [mode, getWordHuntModeState(mode, games[mode], serverTime)]),
  ) as Record<WordHuntMode, WordHuntGameStateResponse>;

  const badges = buildBadgeList(latestStats, catalog, ownedNames);

  return { serverTime: Date.now(), isAdmin: !!visitor.isAdmin, modes, byMode, badges };
};
