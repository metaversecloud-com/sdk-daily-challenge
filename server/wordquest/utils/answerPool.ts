import { getDroppedAsset } from "@utils/index.js";
import { Credentials } from "../../types/index.js";
import type { KeyAssetData } from "../../types/DroppedAssetTypes.js";
import { DEFAULT_ANSWER_LIST, WORD_BANK_SET } from "./words.js";

// The admin's uploaded answer list (words still in the bank only) and its file name, from the key asset's
// settings.wordquest
const readCustomAnswers = (data: KeyAssetData | undefined) => {
  const settings = data?.settings?.wordquest;
  const list: string[] = Array.isArray(settings?.customAnswers)
    ? settings.customAnswers.filter((w: string) => WORD_BANK_SET.has(w))
    : [];
  const fileName =
    list.length && typeof settings?.customAnswersFileName === "string" ? settings.customAnswersFileName : null;
  return { list, fileName };
};

export const getCustomAnswerData = async (credentials: Credentials) => {
  const droppedAsset = await getDroppedAsset(credentials);
  return readCustomAnswers(droppedAsset.dataObject);
};

// Custom list if it exists and has words, otherwise the default in code
export const getAnswerPool = async (credentials: Credentials): Promise<string[]> => {
  const { list } = await getCustomAnswerData(credentials);
  return list.length > 0 ? list : DEFAULT_ANSWER_LIST;
};

export const saveCustomAnswers = async (credentials: Credentials, list: string[], fileName: string | null = null) => {
  // getDroppedAsset makes sure the data object exists, so a partial update is always safe here
  const droppedAsset = await getDroppedAsset(credentials);
  await droppedAsset.updateDataObject(
    { "settings.wordquest": { customAnswers: list, customAnswersFileName: list.length ? fileName : null } },
    {},
  );
};
