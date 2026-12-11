import { AnalyticType, VisitorInterface } from "@rtsdk/topia";
import type { BadgeData, ChallengeRun } from "@shared/wordquest/WordQuestTypes.js";
import { Credentials } from "../../../types/index.js";
import { badgeEvents, modeEvents } from "../analytics.js";
import { evaluateChallengeBadges } from "../badges/evaluateBadges.js";
import { buildBadgeData, grantEarnedBadges } from "../badges/grantBadges.js";
import { tryRecordChallengeResult } from "./challengeLeaderboard.js";
import { saveChallengeRun } from "./saveChallengeRun.js";

/**
 * Everything that happens once when a run ends (finished, failed, timed out or forfeited), whichever request notices
 * it: grants the badges it earned, saves the run with the completion and badge analytics in that one write, then
 * records it on the mode's leaderboard. Returns the player's badges for the response.
 */
export const finishRun = async ({
  credentials,
  visitor,
  run,
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  run: ChallengeRun;
}): Promise<BadgeData> => {
  const won = run.solved.length > 0 && run.solved.every(Boolean);
  const { granted, owned } = await grantEarnedBadges({ credentials, visitor, earned: evaluateChallengeBadges(run) });

  const analytics: AnalyticType[] = [
    ...modeEvents(credentials, run.mode, won ? ["completions", "wins"] : ["completions", "losses"]),
    ...badgeEvents(credentials, granted),
  ];
  await saveChallengeRun(visitor, credentials, run.mode, run, analytics);
  await tryRecordChallengeResult(credentials, run);

  return buildBadgeData(credentials, owned);
};
