import { AnalyticType, VisitorInterface } from "@rtsdk/topia";
import type { ChallengeMode, ChallengeRun } from "@shared/wordquest/WordQuestTypes.js";
import type { WeekDays } from "@shared/weeks.js";
import { getActivityPath } from "@utils/weeklyActivity.js";
import { Credentials } from "../../../types/index.js";
import { getChallengeKey } from "../getWordQuestVisitorData.js";

/**
 * Saves a challenge run (one write), with any analytics events attached to that same write. `activity` (the days this
 * week with a finished game) is saved in the same write when given.
 */
export const saveChallengeRun = async (
  visitor: VisitorInterface,
  credentials: Credentials,
  mode: ChallengeMode,
  run: ChallengeRun,
  analytics: AnalyticType[] = [],
  activity?: WeekDays,
) => {
  await visitor.updateDataObject(
    {
      [getChallengeKey(credentials, mode)]: JSON.stringify(run),
      ...(activity && { [getActivityPath(credentials)]: activity }),
    },
    analytics.length ? { analytics } : {},
  );
};
