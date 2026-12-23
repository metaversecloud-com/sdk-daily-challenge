import { Request, Response } from "express";
import { AnalyticType } from "@rtsdk/topia";
import { errorHandler, getCredentials } from "@utils/index.js";
import { getActivityPath, recordPlayedDay } from "@utils/weeklyActivity.js";
import { getTodaysPuzzle, getWordQuestPath, getWordQuestVisitorData } from "../utils/getWordQuestVisitorData.js";
import { evaluateGuess } from "../utils/evaluateGuess.js";
import { WORD_BANK_SET, WORD_LENGTH, MAX_GUESSES } from "../utils/words.js";
import { WordQuestGameState } from "@shared/wordquest/WordQuestTypes.js";
import { recordGameResult, toStatsView } from "../utils/stats.js";
import { recordLeaderboardResult } from "../utils/leaderboard.js";
import { evaluateDailyBadges } from "../utils/badges/evaluateBadges.js";
import { BADGES } from "../utils/badges/badgeCatalog.js";
import { buildBadgeData, grantEarnedBadges } from "../utils/badges/grantBadges.js";
import { badgeEvents, modeEvents } from "../utils/analytics.js";

/**
 * Checks one guess at today's daily word and saves it with a single write (analytics attached to it). When the guess
 * ends the game it also grants any badges the new stats earned, records the leaderboard result, and returns the
 * player's badges so the client doesn't have to reload anything.
 */
export const handleSubmitGuess = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const guess: string = (req.body.guess || "").toUpperCase();

    const { visitor, stored, activity } = await getWordQuestVisitorData(credentials);
    const { puzzle } = await getTodaysPuzzle(credentials, stored);

    if (puzzle.status !== "playing") {
      return res.status(400).json({ success: false, error: "Today's puzzle is already complete." });
    }
    if (guess.length !== WORD_LENGTH) {
      return res.status(400).json({ success: false, error: `Guess must be ${WORD_LENGTH} letters.` });
    }
    if (!WORD_BANK_SET.has(guess)) {
      return res.status(400).json({ success: false, error: "Not a valid word." });
    }

    const guesses = [...puzzle.guesses, { guess, feedback: evaluateGuess(guess, puzzle.targetWord) }];

    let status: WordQuestGameState["status"] = "playing";
    if (guess === puzzle.targetWord) status = "won";
    else if (guesses.length >= MAX_GUESSES) status = "lost";
    const isOver = status !== "playing";

    // Stats only change when the game ends
    const stats = isOver ? recordGameResult(puzzle.stats, status === "won", guesses.length, puzzle.date) : puzzle.stats;

    const analytics: AnalyticType[] = [];
    if (guesses.length === 1) analytics.push(...modeEvents(credentials, "daily", ["starts"]));

    // Badges are granted before the save so their analytics can ride on the same write. A finished game also counts
    // as a day played this week (for Daily Devotion), saved in that same write.
    let owned;
    const played = isOver ? recordPlayedDay(activity, puzzle.date) : null;
    if (isOver) {
      analytics.push(
        ...modeEvents(credentials, "daily", status === "won" ? ["completions", "wins"] : ["completions", "losses"]),
      );
      const earned = [...evaluateDailyBadges(stats), ...(played?.earnsDailyDevotion ? [BADGES.dailyDevotion] : [])];
      const result = await grantEarnedBadges({ credentials, visitor, earned });
      analytics.push(...badgeEvents(credentials, result.granted));
      owned = result.owned;
    }

    await visitor.updateDataObject(
      {
        [getWordQuestPath(credentials)]: { ...puzzle, guesses, status, stats },
        ...(played?.isNewDay && { [getActivityPath(credentials)]: played.activity }),
      },
      analytics.length ? { analytics } : {},
    );

    if (isOver) {
      try {
        await recordLeaderboardResult(credentials, status === "won", guesses.length, stats);
      } catch (error) {
        // The game is already saved, so a leaderboard failure shouldn't fail the guess
        errorHandler({ error, functionName: "handleSubmitGuess", message: "Error recording leaderboard result" });
      }
    }

    // The answer is only revealed once the game is over
    const data: WordQuestGameState = {
      guesses,
      status,
      maxGuesses: MAX_GUESSES,
      wordLength: WORD_LENGTH,
      stats: toStatsView(stats, puzzle.date),
      ...(isOver && { targetWord: puzzle.targetWord, ...(await buildBadgeData(credentials, owned ?? {})) }),
    };

    return res.json({ success: true, data });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleSubmitGuess",
      message: "Error submitting WordQuest guess",
      req,
      res,
    });
  }
};
