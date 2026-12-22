import { Request, Response } from "express";
import { errorHandler, getCredentials } from "@utils/index.js";
import { getWordQuestVisitorData } from "../utils/getWordQuestVisitorData.js";
import { evaluateGuess } from "../utils/evaluateGuess.js";
import { WORD_BANK_SET, WORD_LENGTH } from "../utils/words.js";
import { getAnswerPool } from "../utils/answerPool.js";
import { getTodayDateString } from "../utils/pickDailyWord.js";
import { saveChallengeRun } from "../utils/challenge/saveChallengeRun.js";
import { finishRun } from "../utils/challenge/finishRun.js";
import { getChallengeLeaderboard } from "../utils/challenge/challengeLeaderboard.js";
import { modeEvents } from "../utils/analytics.js";
import {
  CHALLENGE_WORD_COUNT,
  advanceChallenge,
  createChallengeRun,
  finalizeIfExpired,
  getTodaysRun,
  parseChallengeMode,
  pickChallengeWords,
  toChallengeView,
} from "../utils/challenge/challenge.js";

export const handleStartChallenge = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const mode = parseChallengeMode(req.body.mode);
    if (!mode) return res.status(400).json({ success: false, error: "Unknown mode." });

    const { visitor, challenge, activity } = await getWordQuestVisitorData(credentials);
    const today = getTodayDateString();

    // One attempt per mode per day: starting again just returns the existing run
    const existing = getTodaysRun(challenge, mode, today);
    if (existing) {
      const badgeData = finalizeIfExpired(existing)
        ? await finishRun({ credentials, visitor, run: existing, activity })
        : {};
      return res.json({ success: true, data: { ...toChallengeView(mode, existing), ...badgeData } });
    }

    const pool = await getAnswerPool(credentials);
    const words = pickChallengeWords(today, credentials.profileId, pool, mode);
    if (words.length < CHALLENGE_WORD_COUNT) {
      return res
        .status(400)
        .json({ success: false, error: `The answer list needs at least ${CHALLENGE_WORD_COUNT} words.` });
    }

    const run = createChallengeRun(mode, today, words);
    await saveChallengeRun(visitor, credentials, mode, run, modeEvents(credentials, mode, ["starts"]));

    return res.json({ success: true, data: toChallengeView(mode, run) });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleStartChallenge",
      message: "Error starting WordQuest challenge",
      req,
      res,
    });
  }
};

export const handleForfeitChallenge = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const mode = parseChallengeMode(req.body.mode);
    if (!mode) return res.status(400).json({ success: false, error: "Unknown mode." });

    const { visitor, challenge, activity } = await getWordQuestVisitorData(credentials);
    const run = getTodaysRun(challenge, mode, getTodayDateString());
    if (!run) return res.status(400).json({ success: false, error: "Nothing to leave." });

    // Already over (finished, timed out, or forfeited): nothing to record twice
    if (run.status !== "playing") return res.json({ success: true, data: toChallengeView(mode, run) });

    // If the clock already ran out, that outcome wins; otherwise end the run as failed
    if (!finalizeIfExpired(run)) {
      run.status = "failed";
      run.finishedAt = Date.now();
    }

    const badgeData = await finishRun({ credentials, visitor, run, activity });
    return res.json({ success: true, data: { ...toChallengeView(mode, run), ...badgeData } });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleForfeitChallenge",
      message: "Error leaving WordQuest challenge",
      req,
      res,
    });
  }
};

export const handleGetChallengeLeaderboard = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const mode = parseChallengeMode(req.query.mode);
    if (!mode) return res.status(400).json({ success: false, error: "Unknown mode." });

    const data = await getChallengeLeaderboard(credentials, mode);
    return res.json({ success: true, data });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleGetChallengeLeaderboard",
      message: "Error getting challenge leaderboard",
      req,
      res,
    });
  }
};

export const handleSubmitChallengeGuess = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);
    const mode = parseChallengeMode(req.body.mode);
    if (!mode) return res.status(400).json({ success: false, error: "Unknown mode." });

    const guess: string = (req.body.guess || "").toUpperCase();

    const { visitor, challenge, activity } = await getWordQuestVisitorData(credentials);
    const run = getTodaysRun(challenge, mode, getTodayDateString());
    if (!run) return res.status(400).json({ success: false, error: "Start this mode first." });

    // The clock is checked before anything else, so a late guess never counts
    if (finalizeIfExpired(run)) {
      const badgeData = await finishRun({ credentials, visitor, run, activity });
      return res.json({ success: true, data: { ...toChallengeView(mode, run), ...badgeData } });
    }

    if (run.status !== "playing") {
      return res.status(400).json({ success: false, error: "This run is already over." });
    }
    if (guess.length !== WORD_LENGTH) {
      return res.status(400).json({ success: false, error: `Guess must be ${WORD_LENGTH} letters.` });
    }
    if (!WORD_BANK_SET.has(guess)) {
      return res.status(400).json({ success: false, error: "Not a valid word." });
    }

    const target = run.words[run.wordIndex];
    run.guesses[run.wordIndex].push({ guess, feedback: evaluateGuess(guess, target) });
    advanceChallenge(run, guess === target);

    // A guess that ends the run is saved by finishRun (with its analytics); otherwise just save the run
    if (run.status !== "playing") {
      const badgeData = await finishRun({ credentials, visitor, run, activity });
      return res.json({ success: true, data: { ...toChallengeView(mode, run), ...badgeData } });
    }
    await saveChallengeRun(visitor, credentials, mode, run);

    return res.json({ success: true, data: toChallengeView(mode, run) });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleSubmitChallengeGuess",
      message: "Error submitting challenge guess",
      req,
      res,
    });
  }
};
