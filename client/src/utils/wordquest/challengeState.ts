import type { ChallengeGameState } from "@shared/wordquest/WordQuestTypes";

/** A challenge's latest state from the server, with the clock offset measured when it arrived. */
export interface SavedChallenge {
  state: ChallengeGameState;
  clockOffset: number; // server time minus browser time
}

/** Call as soon as a response arrives, so the clock offset is measured against the server's time. */
export const toSavedChallenge = (state: ChallengeGameState): SavedChallenge => ({
  state,
  clockOffset: state.serverTime - Date.now(),
});
