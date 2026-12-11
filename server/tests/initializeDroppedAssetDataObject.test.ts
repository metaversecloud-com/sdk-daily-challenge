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

describe("initializeDroppedAssetDataObject", () => {
  test("adds only the missing maps with an update, keeping everything already stored", async () => {
    const asset = makeAsset({ customAnswers: ["CRANE"], dailyLeaderboard: { date: "2026-01-01", scores: {} } });
    await initializeDroppedAssetDataObject(asset as any);

    expect(asset.setDataObject).not.toHaveBeenCalled();
    expect(asset.updateDataObject).toHaveBeenCalledWith(
      { leaderboard: {}, timedLeaderboard: {}, oneshotLeaderboard: {} },
      expect.anything(),
    );
    expect(asset.dataObject).toMatchObject({ customAnswers: ["CRANE"], timedLeaderboard: {} });
    expect(asset.fetchDataObject).toHaveBeenCalledTimes(1);
  });

  test("sets the defaults on an empty data object", async () => {
    const asset = makeAsset(null);
    await initializeDroppedAssetDataObject(asset as any);
    expect(asset.setDataObject).toHaveBeenCalledWith(
      { leaderboard: {}, timedLeaderboard: {}, oneshotLeaderboard: {} },
      expect.anything(),
    );
  });

  test("makes no write when every map exists", async () => {
    const asset = makeAsset({ leaderboard: {}, timedLeaderboard: {}, oneshotLeaderboard: {} });
    await initializeDroppedAssetDataObject(asset as any);
    expect(asset.setDataObject).not.toHaveBeenCalled();
    expect(asset.updateDataObject).not.toHaveBeenCalled();
  });
});
