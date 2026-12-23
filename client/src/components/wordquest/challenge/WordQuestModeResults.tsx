import type { ChallengeGameState, ChallengeMode } from "@shared/wordquest/WordQuestTypes";
import { WordQuestChallengeLeaderboardModal } from "./WordQuestChallengeLeaderboardModal";
import { getResultHeading, getWordLabel } from "./challengeLabels.ts";

interface Props {
  mode: ChallengeMode;
  // Today's run for this mode, loaded with the page
  state: ChallengeGameState | null;
  onClose: () => void;
}

/** Results popup opened from the landing page: today's run (if any) plus the leaderboard. */
export const WordQuestModeResults = ({ mode, state, onClose }: Props) => {
  return (
    <WordQuestChallengeLeaderboardModal
      mode={mode}
      refreshKey={state?.status ?? "none"}
      state={state}
      resultHeading={getResultHeading(state)}
      wordLabel={(i) => getWordLabel(state, i)}
      onClose={onClose}
    />
  );
};
