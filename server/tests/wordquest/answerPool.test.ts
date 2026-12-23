import { getAnswerPool, getCustomAnswerData, saveCustomAnswers } from "../../wordquest/utils/answerPool.js";
import { DEFAULT_ANSWER_LIST } from "../../wordquest/utils/words.js";

jest.mock("@utils/index.js", () => ({ getDroppedAsset: jest.fn() }));

const { getDroppedAsset: mockGetDroppedAsset } = jest.mocked(require("@utils/index.js"));

const credentials = { assetId: "a", urlSlug: "w" } as any;

const mockAsset = (dataObject: object) => {
  const asset = { dataObject, updateDataObject: jest.fn().mockResolvedValue({}) };
  mockGetDroppedAsset.mockResolvedValue(asset);
  return asset;
};

describe("wordquest custom answer list", () => {
  test("is read from settings.wordquest, keeping only words still in the bank", async () => {
    mockAsset({ settings: { wordquest: { customAnswers: ["CRANE", "ZZZZZ"], customAnswersFileName: "list.csv" } } });
    expect(await getCustomAnswerData(credentials)).toEqual({ list: ["CRANE"], fileName: "list.csv" });
  });

  test("falls back to the default list when none is saved", async () => {
    mockAsset({ settings: { wordquest: {} } });
    expect(await getAnswerPool(credentials)).toBe(DEFAULT_ANSWER_LIST);
  });

  test("is saved to settings.wordquest, and clearing it drops the file name", async () => {
    const asset = mockAsset({ settings: { wordquest: {} } });
    await saveCustomAnswers(credentials, ["CRANE"], "list.csv");
    await saveCustomAnswers(credentials, []);

    expect(asset.updateDataObject).toHaveBeenNthCalledWith(
      1,
      { "settings.wordquest": { customAnswers: ["CRANE"], customAnswersFileName: "list.csv" } },
      {},
    );
    expect(asset.updateDataObject).toHaveBeenNthCalledWith(
      2,
      { "settings.wordquest": { customAnswers: [], customAnswersFileName: null } },
      {},
    );
  });
});
