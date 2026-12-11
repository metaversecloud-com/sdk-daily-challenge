import { Request, Response } from "express";
import { errorHandler, getCredentials } from "@utils/index.js";
import { getAnswerPool } from "../utils/answerPool.js";
import { pickDailyWord, getTodayDateString } from "../utils/pickDailyWord.js";
import { MAX_GUESSES, WORD_LENGTH } from "../utils/words.js";
import { WordQuestVisitorData, WordQuestGameState } from "@shared/types/WordQuestTypes.js";
import { createDefaultStats } from "../utils/stats.js";
import { getChallengeKey, getWordQuestPath, getWordQuestVisitorData } from "./getWordQuestVisitorData.js";

/**
 * Admin tool: "Reset my play". Gives the admin a fresh daily puzzle (a new word) and clears today's Timed and One Shot
 * runs, so they can play and test again. Lifetime stats are kept. One write.
 */
export const handleResetGame = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);

    // Visitor.get gives isAdmin, and the same read gives the stats to keep
    const { visitor, stored, isAdmin } = await getWordQuestVisitorData(credentials, { withDetails: true });
    if (!isAdmin) return res.status(403).json({ success: false, error: "Only world admins can do that." });

    const today = getTodayDateString();
    const pool = await getAnswerPool(credentials);
    const puzzle: WordQuestVisitorData = {
      date: today,
      targetWord: pickDailyWord(today + Date.now(), pool),
      guesses: [],
      status: "playing",
      stats: stored?.stats ?? createDefaultStats(),
    };

    await visitor.updateDataObject(
      {
        [getWordQuestPath(credentials)]: puzzle,
        [getChallengeKey(credentials, "timed")]: "",
        [getChallengeKey(credentials, "oneshot")]: "",
      },
      {},
    );

    const data: WordQuestGameState = {
      guesses: [],
      status: "playing",
      maxGuesses: MAX_GUESSES,
      wordLength: WORD_LENGTH,
      stats: puzzle.stats,
    };

    return res.json({ success: true, data });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleResetGame",
      message: "Error resetting WordQuest game state",
      req,
      res,
    });
  }
};
