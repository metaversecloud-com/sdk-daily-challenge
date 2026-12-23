import express from "express";
import {
  handleClearAnswerList,
  handleForfeitChallenge,
  handleGetAnswerList,
  handleGetChallengeLeaderboard,
  handleGetLeaderboard,
  handleResetGame,
  handleSetAnswerList,
  handleStartChallenge,
  handleSubmitChallengeGuess,
  handleSubmitGuess,
} from "./controllers/index.js";

const wordQuestRouter = express.Router();

wordQuestRouter.post("/guess", handleSubmitGuess);
wordQuestRouter.get("/leaderboard", handleGetLeaderboard);

// Timed and one-shot challenge modes
wordQuestRouter.post("/challenge/start", handleStartChallenge);
wordQuestRouter.post("/challenge/guess", handleSubmitChallengeGuess);
wordQuestRouter.post("/challenge/forfeit", handleForfeitChallenge);
wordQuestRouter.get("/challenge/leaderboard", handleGetChallengeLeaderboard);

// Admin tools (each checks that the player is a world admin)
wordQuestRouter.post("/reset", handleResetGame); // "Reset my play"
wordQuestRouter.get("/answers", handleGetAnswerList);
wordQuestRouter.post("/answers", handleSetAnswerList);
wordQuestRouter.delete("/answers", handleClearAnswerList);

export default wordQuestRouter;
