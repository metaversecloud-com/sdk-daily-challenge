import { Request, Response } from "express";
import { WordHuntGameStateResponse } from "@shared/wordhunt/WordHuntTypes.js";
import { errorHandler, getCredentials } from "@utils/index.js";
import { getDailyBoard } from "../utils/board.js";
import { discardGame, finishGame, getWordHuntVisitor } from "../utils/gameState.js";
import { getRevealedWordOfTheDay } from "../utils/wordOfTheDay.js";
import { parseMode, UNKNOWN_MODE_ERROR } from "../utils/mode.js";
import { buildBadgeList } from "../utils/badges.js";
import { getWordHuntBadgeCatalog } from "../utils/getWordHuntBadges.js";

// Ending within this window of the timer running out counts as a timeout rather than quitting early.
const TIMEOUT_TOLERANCE_MS = 2000;

export const handleEndWordHunt = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const mode = parseMode(req.query.mode);
    if (!mode) return res.status(400).json(UNKNOWN_MODE_ERROR);
    const { gameId } = req.body || {};

    const { visitor, game, stats, modes, activity } = await getWordHuntVisitor(credentials, { mode });
    if (!game || game.gameId !== gameId) {
      return res.status(400).json({ success: false, error: "No Word Hunt game in progress" });
    }

    let newBadges: string[] = [];
    let latestStats = stats;
    if (!game.endedAt) {
      const now = Date.now();
      const isQuit = now < game.endsAt - TIMEOUT_TOLERANCE_MS;

      // Leaving early before finding a word doesn't use up today's game: it's deleted so the player can start again.
      if (isQuit && game.foundWords.length === 0) {
        await discardGame(credentials, visitor, mode);
        const data: WordHuntGameStateResponse = {
          board: getDailyBoard(undefined, mode),
          game: null,
          serverTime: Date.now(),
          mode,
          modes: { ...modes, [mode]: "not_started" },
        };
        return res.json({ success: true, data });
      }

      game.endedAt = Math.min(now, game.endsAt);
      game.endReason = isQuit ? "quit" : "timeout";
      ({ newBadges, stats: latestStats } = await finishGame({ credentials, visitor, game, stats, activity }));
    }

    const data: WordHuntGameStateResponse = {
      board: getDailyBoard(undefined, mode),
      game,
      serverTime: Date.now(),
      newBadges,
      // The Badges tab's list with this game counted, so the client doesn't need to reload it
      badges: buildBadgeList(latestStats, await getWordHuntBadgeCatalog(credentials)),
      wordOfTheDay: getRevealedWordOfTheDay(game),
      mode,
      modes: { ...modes, [mode]: "finished" },
    };
    return res.json({ success: true, data });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleEndWordHunt",
      message: "Error ending Word Hunt game",
      req,
      res,
    });
  }
};
