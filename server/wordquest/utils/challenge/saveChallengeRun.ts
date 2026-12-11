import { AnalyticType, VisitorInterface } from "@rtsdk/topia";
import type { ChallengeMode, ChallengeRun } from "@shared/types/WordQuestTypes.js";
import { Credentials } from "../../../types/index.js";
import { getChallengeKey } from "../../controllers/getWordQuestVisitorData.js";

/** Saves a challenge run (one write), with any analytics events attached to that same write. */
export const saveChallengeRun = async (
  visitor: VisitorInterface,
  credentials: Credentials,
  mode: ChallengeMode,
  run: ChallengeRun,
  analytics: AnalyticType[] = [],
) => {
  await visitor.updateDataObject(
    { [getChallengeKey(credentials, mode)]: JSON.stringify(run) },
    analytics.length ? { analytics } : {},
  );
};
