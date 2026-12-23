import { AnalyticType, VisitorInterface } from "@rtsdk/topia";
import type { BadgeData, ChallengeRun } from "@shared/wordquest/WordQuestTypes.js";
import type { WeekDays } from "@shared/weeks.js";
import { recordPlayedDay } from "@utils/weeklyActivity.js";
import { Credentials } from "../../../types/index.js";
import { badgeEvents, modeEvents } from "../analytics.js";
import { evaluateChallengeBadges } from "../badges/evaluateBadges.js";
import { BADGES } from "../badges/badgeCatalog.js";
import { buildBadgeData, grantEarnedBadges } from "../badges/grantBadges.js";
import { tryRecordChallengeResult } from "./challengeLeaderboard.js";
import { saveChallengeRun } from "./saveChallengeRun.js";

/**
 * Everything that happens once when a run ends (finished, failed, timed out or forfeited), whichever request notices
 * it: grants the badges it earned, saves the run with the completion and badge analytics in that one write, then
 * records it on the mode's leaderboard. The run also counts as a day played this week (Daily Devotion), saved in the
 * same write. Returns the player's badges for the response.
 */
export const finishRun = async ({
  credentials,
  visitor,
  run,
  activity,
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  run: ChallengeRun;
  /** The days this week the player finished a game in the app (from getWordQuestVisitorData). */
  activity: WeekDays | null;
}): Promise<BadgeData> => {
  const won = run.solved.length > 0 && run.solved.every(Boolean);
  const played = recordPlayedDay(activity, run.date);
  const earned = [...evaluateChallengeBadges(run), ...(played.earnsDailyDevotion ? [BADGES.dailyDevotion] : [])];
  const { granted, owned } = await grantEarnedBadges({ credentials, visitor, earned });

  const analytics: AnalyticType[] = [
    ...modeEvents(credentials, run.mode, won ? ["completions", "wins"] : ["completions", "losses"]),
    ...badgeEvents(credentials, granted),
  ];
  await saveChallengeRun(visitor, credentials, run.mode, run, analytics, played.isNewDay ? played.activity : undefined);
  await tryRecordChallengeResult(credentials, run);

  return buildBadgeData(credentials, owned);
};
