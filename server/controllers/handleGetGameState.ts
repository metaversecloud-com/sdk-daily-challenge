import { Request, Response } from "express";
import { errorHandler, getCredentials } from "@utils/index.js";
import { getWordHuntGameState } from "../wordhunt/utils/getWordHuntGameState.js";
import { getWordQuestGameState } from "../wordquest/utils/getWordQuestGameState.js";

type Credentials = ReturnType<typeof getCredentials>;

// One utility per challenge. Each loads only what that challenge needs and returns its state (including isAdmin).
const challengeUtilities: Record<string, (credentials: Credentials, query: Request["query"]) => Promise<object>> = {
  wordhunt: getWordHuntGameState,
  wordquest: getWordQuestGameState,
};

/**
 * GET /game-state?game=wordhunt|wordquest: the state a game needs when its page opens.
 * Defaults to wordhunt so the existing Word Hunt client keeps working unchanged.
 */
export const handleGetGameState = async (req: Request, res: Response) => {
  try {
    const credentials = getCredentials(req.query);

    const game = typeof req.query.game === "string" ? req.query.game : "wordhunt";
    if (!Object.hasOwn(challengeUtilities, game)) {
      return res.status(400).json({ success: false, error: "Unknown game." });
    }

    const data = await challengeUtilities[game](credentials, req.query);
    return res.json({ success: true, data });
  } catch (error) {
    return errorHandler({
      error,
      functionName: "handleGetGameState",
      message: "Error getting game state",
      req,
      res,
    });
  }
};
