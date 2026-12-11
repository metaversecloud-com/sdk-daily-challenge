import express from "express";
import {
  handleEndWordHunt,
  handleGetWordHuntLeaderboard,
  handleStartWordHunt,
  handleSubmitWord,
  handleClearWordHuntLeaderboard,
  handleResetWordHuntPlay,
  handleGetWordHuntAnalytics,
} from "./controllers/index.js";

const wordHuntRouter = express.Router();

wordHuntRouter.get("/leaderboard", handleGetWordHuntLeaderboard);
wordHuntRouter.post("/start", handleStartWordHunt);
wordHuntRouter.post("/submit-word", handleSubmitWord);
wordHuntRouter.post("/end", handleEndWordHunt);

// Admin tools (each checks that the player is a world admin)
wordHuntRouter.post("/admin/clear-leaderboard", handleClearWordHuntLeaderboard);
wordHuntRouter.post("/admin/reset-play", handleResetWordHuntPlay);
wordHuntRouter.get("/admin/analytics", handleGetWordHuntAnalytics);

export default wordHuntRouter;
