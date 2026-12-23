import { initializeDroppedAssetDataObject } from "../utils/droppedAssets/initializeDroppedAssetDataObject.js";

const makeAsset = (data: object | null) => ({
  id: "asset-1",
  dataObject: undefined as unknown,
  fetchDataObject: jest.fn(async function (this: any) {
    this.dataObject = data;
    return data;
  }),
  setDataObject: jest.fn().mockResolvedValue({}),
  updateDataObject: jest.fn().mockResolvedValue({}),
});

const DEFAULTS = {
  wordhunt: { date: "", classic: {}, golden: {} },
  wordquest: { daily: {}, timed: {}, oneshot: {} },
  settings: { wordquest: {} },
};

describe("initializeDroppedAssetDataObject", () => {
  test("adds only the missing entries with an update, keeping everything already stored", async () => {
    const stored = {
      wordhunt: { date: "2026-01-01", classic: { p1: "Ann|400" }, golden: {} },
      settings: { wordquest: { customAnswers: ["CRANE"] } },
    };
    const asset = makeAsset(stored);
    await initializeDroppedAssetDataObject(asset as any);

    expect(asset.setDataObject).not.toHaveBeenCalled();
    expect(asset.updateDataObject).toHaveBeenCalledWith({ wordquest: DEFAULTS.wordquest }, expect.anything());
    expect(asset.dataObject).toEqual({ ...stored, wordquest: DEFAULTS.wordquest });
    expect(asset.fetchDataObject).toHaveBeenCalledTimes(1);
  });

  test("sets the defaults on an empty data object", async () => {
    const asset = makeAsset(null);
    await initializeDroppedAssetDataObject(asset as any);
    expect(asset.setDataObject).toHaveBeenCalledWith(DEFAULTS, expect.anything());
  });

  test("makes no write when every entry exists", async () => {
    const asset = makeAsset(DEFAULTS);
    await initializeDroppedAssetDataObject(asset as any);
    expect(asset.setDataObject).not.toHaveBeenCalled();
    expect(asset.updateDataObject).not.toHaveBeenCalled();
  });
});
