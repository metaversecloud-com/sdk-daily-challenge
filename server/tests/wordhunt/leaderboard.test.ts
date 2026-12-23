import express from "express";
import request from "supertest";

import router from "../../wordhunt/routes.js";
import { getBoardDate } from "../../wordhunt/utils/board.js";
import {
  isDailyLeader,
  parseLeaderboard,
  recordDailyScore,
  tryRecordDailyScore,
} from "../../wordhunt/utils/leaderboard.js";

jest.mock("@utils/index.js", () => ({
  errorHandler: jest.fn(({ error, res }: any) => res?.status(500).json({ success: false, error: String(error) })),
  getCredentials: jest.fn((query: any) => ({ ...query, visitorId: Number(query.visitorId) })),
}));
jest.mock("@utils/errorHandler.js", () => ({ errorHandler: jest.fn() }));
jest.mock("@utils/droppedAssets/getDroppedAsset.js", () => ({ getDroppedAsset: jest.fn() }));

const { getDroppedAsset: mockGetDroppedAsset } = jest.mocked(require("@utils/droppedAssets/getDroppedAsset.js"));

const today = getBoardDate();
const credentials = {
  assetId: "a",
  profileId: "p1",
  displayName: "Ann",
  urlSlug: "w",
  sceneDropId: "s",
  visitorId: 1,
} as any;
const makeGame = (score: number, date = today) => ({ score, board: { date } }) as any;

const mockAsset = (wordhunt?: object) => {
  const asset = { dataObject: { wordhunt }, updateDataObject: jest.fn().mockResolvedValue({}) };
  mockGetDroppedAsset.mockResolvedValue(asset);
  return asset;
};

describe("parseLeaderboard", () => {
  test("ranks by score descending, ties alphabetically", () => {
    const ranked = parseLeaderboard({ a: "Zed|400", b: "Amy|800", c: "Bob|400" });
    expect(ranked.map((e) => [e.rank, e.name, e.score])).toEqual([
      [1, "Amy", 800],
      [2, "Bob", 400],
      [3, "Zed", 400],
    ]);
  });

  test("handles missing data", () => {
    expect(parseLeaderboard(undefined)).toEqual([]);
  });
});

describe("isDailyLeader", () => {
  test("is true for the top score on today's board, including a tie for first", () => {
    expect(isDailyLeader(makeGame(900), { p1: "Ann|900", p2: "Bob|600" })).toBe(true);
    expect(isDailyLeader(makeGame(900), { p1: "Ann|900", p2: "Bob|900" })).toBe(true);
  });

  test("is false below the top score, for an earlier day, for a zero score, or without scores", () => {
    const scores = { p1: "Ann|600", p2: "Bob|900" };
    expect(isDailyLeader(makeGame(600), scores)).toBe(false);
    expect(isDailyLeader(makeGame(1200, "2020-01-01"), scores)).toBe(false);
    expect(isDailyLeader(makeGame(0), scores)).toBe(false);
    expect(isDailyLeader(makeGame(900), null)).toBe(false);
  });
});

describe("recordDailyScore", () => {
  test("starts a new day's leaderboards (every mode) when the stored date is old", async () => {
    const asset = mockAsset({ date: "2020-01-01", classic: { old: "Old|9999" }, golden: { old: "Old|9999" } });
    await recordDailyScore({ credentials, game: makeGame(400) });
    expect(asset.updateDataObject).toHaveBeenCalledWith(
      { wordhunt: { date: today, classic: { p1: "Ann|400" }, golden: {} } },
      {},
    );
  });

  test("only raises a player's own entry", async () => {
    const asset = mockAsset({ date: today, classic: { p1: "Ann|800" } });
    await recordDailyScore({ credentials, game: makeGame(400) });
    expect(asset.updateDataObject).not.toHaveBeenCalled();

    await recordDailyScore({ credentials, game: makeGame(1200) });
    expect(asset.updateDataObject).toHaveBeenCalledWith({ "wordhunt.classic.p1": "Ann|1200" }, {});
  });

  test("returns today's scores after recording, so the leader check needs no second read", async () => {
    mockAsset({ date: today, classic: { p2: "Bob|600" } });
    mockGetDroppedAsset.mockClear();
    expect(await recordDailyScore({ credentials, game: makeGame(900) })).toEqual({ p2: "Bob|600", p1: "Ann|900" });
    expect(mockGetDroppedAsset).toHaveBeenCalledTimes(1);
  });

  test("tryRecordDailyScore returns null instead of throwing when the leaderboard can't be read", async () => {
    mockGetDroppedAsset.mockRejectedValue(new Error("SDK down"));
    expect(await tryRecordDailyScore({ credentials, game: makeGame(900) })).toBeNull();
  });

  test("ignores zero scores and games from another day's board", async () => {
    const asset = mockAsset();
    await recordDailyScore({ credentials, game: makeGame(0) });
    await recordDailyScore({ credentials, game: makeGame(400, "2020-01-01") });
    expect(asset.updateDataObject).not.toHaveBeenCalled();
  });

  test("strips the field separator from display names", async () => {
    const asset = mockAsset();
    await recordDailyScore({ credentials: { ...credentials, displayName: "A|B" }, game: makeGame(200) });
    expect(asset.updateDataObject).toHaveBeenCalledWith(
      { wordhunt: { date: today, classic: { p1: "AB|200" }, golden: {} } },
      {},
    );
  });
});

describe("GET /wordhunt/leaderboard", () => {
  const app = express().use(express.json()).use("/api/wordhunt", router);

  test("returns today's top scores plus the player's own rank", async () => {
    const scores: Record<string, string> = {};
    for (let i = 0; i < 12; i++) scores[`x${i}`] = `P${i}|${1000 - i * 10}`;
    scores.p1 = "Ann|5";
    mockAsset({ date: today, classic: scores });

    const res = await request(app).get("/api/wordhunt/leaderboard").query(credentials);
    expect(res.body.data.entries).toHaveLength(10);
    expect(res.body.data.entries[0]).toMatchObject({ name: "P0", rank: 1 });
    expect(res.body.data.me).toMatchObject({ name: "Ann", rank: 13, score: 5 });
  });

  test("ignores stale scores", async () => {
    mockAsset({ date: "2020-01-01", classic: { p1: "Ann|500" } });
    const res = await request(app).get("/api/wordhunt/leaderboard").query(credentials);
    expect(res.body.data).toMatchObject({ date: today, entries: [], me: null });
  });
});
