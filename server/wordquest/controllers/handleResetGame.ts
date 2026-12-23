import { Request, Response } from "express";
import { errorHandler, getCredentials } from "@utils/index.js";
import { getAnswerPool } from "../utils/answerPool.js";
import { pickDailyWord, getTodayDateString } from "../utils/pickDailyWord.js";
import { MAX_GUESSES, WORD_LENGTH } from "../utils/words.js";
import { WordQuestVisitorData, WordQuestGameState, WordQuestPageState } from "@shared/wordquest/WordQuestTypes.js";
import { normalizeStats, toStatsView } from "../utils/stats.js";
import {
  CHALLENGE_MODES,
  getChallengeKey,
  getWordQuestPath,
  getWordQuestVisitorData,
} from "../utils/getWordQuestVisitorData.js";
import { toChallengeView } from "../utils/challenge/challenge.js";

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
      stats: normalizeStats(stored?.stats),
    };

    await visitor.updateDataObject(
      {
        [getWordQuestPath(credentials)]: puzzle,
        [getChallengeKey(credentials, "timed")]: "",
        [getChallengeKey(credentials, "oneshot")]: "",
      },
      {},
    );

    // Both runs were cleared, so they're sent back as not started (the client keeps every mode's state).
    const serverTime = Date.now();
    const data: WordQuestGameState & Pick<WordQuestPageState, "challenges"> = {
      guesses: [],
      status: "playing",
      maxGuesses: MAX_GUESSES,
      wordLength: WORD_LENGTH,
      stats: toStatsView(puzzle.stats, today),
      challenges: Object.fromEntries(
        CHALLENGE_MODES.map((mode) => [mode, toChallengeView(mode, null, serverTime)]),
      ) as WordQuestPageState["challenges"],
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
