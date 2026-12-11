import express from "express";
import request from "supertest";

import router from "../../routes.js";
import { evaluateGuess } from "../../wordquest/utils/evaluateGuess.js";
import { pickDailyWord, getTodayDateString } from "../../wordquest/utils/pickDailyWord.js";
import { WORD_BANK_SET } from "../../wordquest/utils/words.js";

jest.mock("@utils/index.js", () => ({
  errorHandler: jest.fn(({ error, res }: any) => res?.status(500).json({ success: false, error: String(error) })),
  getCredentials: jest.fn((query: any) => ({ ...query, visitorId: Number(query.visitorId) })),
  getVisitor: jest.fn(),
  getDroppedAsset: jest.fn(),
  getBadges: jest.fn().mockResolvedValue({
    "First Win": {
      id: "b1",
      name: "First Win",
      displayName: "First Win",
      category: "daily",
      icon: "",
      description: "",
    },
  }),
  getGameBadgeItems: jest
    .fn()
    .mockResolvedValue([
      {
        id: "b1",
        name: "First Win",
        type: "BADGE",
        image_path: "",
        metadata: { game: "wordquest", category: "daily" },
      },
    ]),
  getVisitorBadges: jest.requireActual("../../utils/getVisitorBadges.js").getVisitorBadges,
}));

jest.mock("../../wordquest/utils/answerPool.js", () => ({
  getAnswerPool: jest.fn().mockResolvedValue(["CRANE", "SLATE", "TRACE", "BRINE", "PLANT", "GHOST"]),
}));

const { getVisitor: mockGetVisitor, getDroppedAsset: mockGetDroppedAsset } = jest.mocked(require("@utils/index.js"));

const baseCreds = {
  assetId: "asset-123",
  interactivePublicKey: "public-key",
  interactiveNonce: "nonce-xyz",
  profileId: "p1",
  displayName: "Ann",
  sceneDropId: "scene-1",
  visitorId: 1,
  urlSlug: "my-world",
};
const DATA_KEY = "my-world-scene-1";
const WORDQUEST_PATH = `${DATA_KEY}.wordquest`;

const makeStats = () => ({
  gamesPlayed: 0,
  gamesWon: 0,
  currentStreak: 0,
  maxStreak: 0,
  lastWonDate: null,
  guessDistribution: [0, 0, 0, 0, 0, 0],
});

// getVisitor returns the data object it read, so nothing should fetch it again
const mockVisitor = (worldData: object, extra: object = {}) => {
  const visitor = {
    isAdmin: false,
    fetchDataObject: jest.fn(),
    setDataObject: jest.fn().mockResolvedValue({}),
    updateDataObject: jest.fn().mockResolvedValue({}),
    fetchInventoryItems: jest.fn().mockResolvedValue(undefined),
    inventoryItems: [],
    grantInventoryItem: jest.fn().mockResolvedValue({}),
    fireToast: jest.fn().mockResolvedValue({}),
  };
  mockGetVisitor.mockResolvedValue({ visitor, dataObject: { [DATA_KEY]: worldData, ...extra }, visitorInventory: {} });
  return visitor;
};

const mockAsset = (dataObject: object = { leaderboard: {}, timedLeaderboard: {}, oneshotLeaderboard: {} }) => {
  const asset = { dataObject, fetchDataObject: jest.fn(), updateDataObject: jest.fn().mockResolvedValue({}) };
  mockGetDroppedAsset.mockResolvedValue(asset);
  return asset;
};

const makeApp = () => {
  const app = express();
  app.use(express.json());
  app.use("/api", router);
  return app;
};

describe("wordquest utils", () => {
  test("marks correct, present, and absent letters", () => {
    expect(evaluateGuess("CRANE", "CRANE")).toEqual(["correct", "correct", "correct", "correct", "correct"]);
    expect(evaluateGuess("NACRE", "CRANE")).toEqual(["present", "present", "present", "present", "correct"]);
  });

  test("only marks a repeated letter as many times as it appears in the answer", () => {
    // SPEED has two Es but ABIDE has one, so only the first E is marked present.
    expect(evaluateGuess("SPEED", "ABIDE")).toEqual(["absent", "absent", "present", "absent", "present"]);
    // An E in the right spot claims the answer's only E before any misplaced E can.
    expect(evaluateGuess("EERIE", "CRANE")).toEqual(["absent", "absent", "present", "absent", "correct"]);
  });

  test("picks the same word for the same date", () => {
    const pool = ["CRANE", "SLATE", "TRACE"];
    expect(pickDailyWord("2026-10-19", pool)).toBe(pickDailyWord("2026-10-19", pool));
    expect(() => pickDailyWord("2026-10-19", [])).toThrow();
  });

  test("loads the word bank from disk", () => {
    expect(WORD_BANK_SET.has("CRANE")).toBe(true);
  });
});

describe("wordquest routes", () => {
  beforeEach(() => jest.clearAllMocks());

  test("GET /game-state?game=wordquest saves a new day's puzzle under its own dot-path only", async () => {
    const wordhunt = { game: { gameId: "wh-1" }, stats: { gamesPlayed: 3 } };
    const visitor = mockVisitor({ dateStarted: 1, wordhunt });

    const res = await request(makeApp())
      .get("/api/game-state")
      .query({ ...baseCreds, game: "wordquest" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      guesses: [],
      status: "playing",
      maxGuesses: 6,
      wordLength: 5,
      isAdmin: false,
    });
    expect(res.body.data.badges).toHaveProperty("First Win");
    // The answer is never sent while the game is in progress.
    expect(res.body.data).not.toHaveProperty("targetWord");
    // No shared asset fetch or extra visitor load: one getVisitor (with details for isAdmin, plus badges)
    expect(mockGetVisitor).toHaveBeenCalledTimes(1);
    expect(mockGetVisitor).toHaveBeenCalledWith(expect.anything(), true, { includeInventory: true });
    expect(mockGetDroppedAsset).not.toHaveBeenCalled();
    expect(visitor.fetchDataObject).not.toHaveBeenCalled();

    // Only the wordquest path is written, so Word Hunt's data can't be overwritten
    expect(visitor.updateDataObject).toHaveBeenCalledTimes(1);
    const [update] = visitor.updateDataObject.mock.calls[0];
    expect(Object.keys(update)).toEqual([WORDQUEST_PATH]);
    expect(update[WORDQUEST_PATH]).toMatchObject({ date: getTodayDateString(), status: "playing" });
  });

  test("GET /game-state?game=wordquest returns a game already started today without saving", async () => {
    const visitor = mockVisitor({
      wordquest: {
        date: getTodayDateString(),
        targetWord: "CRANE",
        guesses: [],
        status: "playing",
        stats: makeStats(),
      },
    });

    const res = await request(makeApp())
      .get("/api/game-state")
      .query({ ...baseCreds, game: "wordquest" });

    expect(res.status).toBe(200);
    expect(visitor.updateDataObject).not.toHaveBeenCalled();
  });

  test("POST /wordquest/guess saves a normal guess with one write and no extra reads", async () => {
    const visitor = mockVisitor({
      wordquest: {
        date: getTodayDateString(),
        targetWord: "CRANE",
        guesses: [],
        status: "playing",
        stats: makeStats(),
      },
    });

    const res = await request(makeApp()).post("/api/wordquest/guess").query(baseCreds).send({ guess: "slate" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "playing" });
    expect(res.body.data).not.toHaveProperty("targetWord");
    // Visitor.create (no details) for a guess, and the data object from getVisitor
    expect(mockGetVisitor).toHaveBeenCalledWith(expect.anything(), false, { includeInventory: false });
    expect(visitor.fetchDataObject).not.toHaveBeenCalled();
    expect(visitor.updateDataObject).toHaveBeenCalledTimes(1);
    const [update, options] = visitor.updateDataObject.mock.calls[0];
    expect(Object.keys(update)).toEqual([WORDQUEST_PATH]);
    // The first guess's "starts" analytics ride on the same write
    expect(options.analytics.map((a: any) => a.analyticName)).toEqual(["starts", "dailyStarts"]);
    expect(mockGetDroppedAsset).not.toHaveBeenCalled();
  });

  test("POST /wordquest/guess that wins grants badges, saves once with all analytics, and returns the badges", async () => {
    const visitor = mockVisitor({
      wordhunt: { game: { gameId: "wh-1" } },
      wordquest: {
        date: getTodayDateString(),
        targetWord: "CRANE",
        guesses: [],
        status: "playing",
        stats: makeStats(),
      },
    });
    const asset = mockAsset();

    const res = await request(makeApp()).post("/api/wordquest/guess").query(baseCreds).send({ guess: "crane" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "won", targetWord: "CRANE" });
    expect(res.body.data.stats).toMatchObject({ gamesPlayed: 1, gamesWon: 1, currentStreak: 1 });
    expect(res.body.data.visitorInventory.badges).toHaveProperty("First Win");
    expect(visitor.grantInventoryItem).toHaveBeenCalledTimes(1);

    expect(visitor.updateDataObject).toHaveBeenCalledTimes(1);
    const [update, options] = visitor.updateDataObject.mock.calls[0];
    expect(Object.keys(update)).toEqual([WORDQUEST_PATH]);
    expect(update[WORDQUEST_PATH]).toMatchObject({ status: "won" });
    expect(options.analytics.map((a: any) => a.analyticName)).toEqual([
      "starts",
      "dailyStarts",
      "completions",
      "dailyCompletions",
      "wins",
      "dailyWins",
      "badgesAwarded",
    ]);

    // Leaderboard: this player's entry only, using the data object getDroppedAsset already loaded
    expect(asset.fetchDataObject).not.toHaveBeenCalled();
    expect(asset.updateDataObject).toHaveBeenCalledWith({ "leaderboard.p1": "Ann|1|1" }, {});
  });

  test("POST /wordquest/guess rejects words that aren't in the word bank", async () => {
    const visitor = mockVisitor({
      wordquest: {
        date: getTodayDateString(),
        targetWord: "CRANE",
        guesses: [],
        status: "playing",
        stats: makeStats(),
      },
    });

    const res = await request(makeApp()).post("/api/wordquest/guess").query(baseCreds).send({ guess: "QQQQQ" });

    expect(res.status).toBe(400);
    expect(res.body).toEqual({ success: false, error: "Not a valid word." });
    expect(visitor.updateDataObject).not.toHaveBeenCalled();
  });

  test("POST /wordquest/challenge/guess that ends a run saves it once and records the board without reading it back", async () => {
    const run = {
      mode: "oneshot",
      date: getTodayDateString(),
      words: ["CRANE", "SLATE", "TRACE"],
      wordIndex: 2,
      guesses: [[{ guess: "CRANE", feedback: [] }], [{ guess: "SLATE", feedback: [] }], []],
      solved: [true, true, false],
      status: "playing",
      startedAt: Date.now() - 1000,
      endsAt: null,
      finishedAt: null,
    };
    const visitor = mockVisitor({}, { [`${DATA_KEY}-challenge-oneshot`]: JSON.stringify(run) });
    const asset = mockAsset();

    const res = await request(makeApp())
      .post("/api/wordquest/challenge/guess")
      .query(baseCreds)
      .send({ mode: "oneshot", guess: "trace" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "complete", words: ["CRANE", "SLATE", "TRACE"] });
    expect(res.body.data).toHaveProperty("visitorInventory");

    expect(visitor.updateDataObject).toHaveBeenCalledTimes(1);
    const [update, options] = visitor.updateDataObject.mock.calls[0];
    expect(JSON.parse(update[`${DATA_KEY}-challenge-oneshot`]).status).toBe("complete");
    expect(options.analytics.map((a: any) => a.analyticName)).toEqual(
      expect.arrayContaining(["completions", "oneshotCompletions", "wins", "oneshotWins"]),
    );

    expect(asset.updateDataObject).toHaveBeenCalledTimes(1);
    expect(asset.updateDataObject).toHaveBeenCalledWith({ "oneshotLeaderboard.p1": "Ann|3|3||1" }, {});
    expect(asset.fetchDataObject).not.toHaveBeenCalled();
  });

  test("GET /game-state?game=wordquest&mode=timed finishes a run whose clock ran out and records it", async () => {
    const run = {
      mode: "timed",
      date: getTodayDateString(),
      words: ["CRANE", "SLATE", "TRACE"],
      wordIndex: 1,
      guesses: [[{ guess: "CRANE", feedback: [] }], [], []],
      solved: [true, false, false],
      status: "playing",
      startedAt: Date.now() - 200_000,
      endsAt: Date.now() - 10_000,
      finishedAt: null,
    };
    const visitor = mockVisitor({}, { [`${DATA_KEY}-challenge-timed`]: JSON.stringify(run) });
    const asset = mockAsset();

    const res = await request(makeApp())
      .get("/api/game-state")
      .query({ ...baseCreds, game: "wordquest", mode: "timed" });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: "timeout" });
    expect(visitor.updateDataObject).toHaveBeenCalledTimes(1);
    expect(asset.updateDataObject).toHaveBeenCalledWith({ "timedLeaderboard.p1": "Ann|1|1|0|1" }, {});
  });

  test("GET /game-state?game=wordquest includes both challenge runs and finishes one whose clock ran out", async () => {
    const run = {
      mode: "timed",
      date: getTodayDateString(),
      words: ["CRANE", "SLATE", "TRACE"],
      wordIndex: 1,
      guesses: [[{ guess: "CRANE", feedback: [] }], [], []],
      solved: [true, false, false],
      status: "playing",
      startedAt: Date.now() - 200_000,
      endsAt: Date.now() - 10_000,
      finishedAt: null,
    };
    mockVisitor(
      { wordquest: { date: getTodayDateString(), targetWord: "CRANE", guesses: [], status: "playing" } },
      { [`${DATA_KEY}-challenge-timed`]: JSON.stringify(run) },
    );
    const asset = mockAsset();

    const res = await request(makeApp())
      .get("/api/game-state")
      .query({ ...baseCreds, game: "wordquest" });

    expect(res.status).toBe(200);
    expect(res.body.data.challenges.timed).toMatchObject({ mode: "timed", status: "timeout" });
    expect(res.body.data.challenges.oneshot).toMatchObject({ mode: "oneshot", status: "notStarted" });
    expect(asset.updateDataObject).toHaveBeenCalledWith({ "timedLeaderboard.p1": "Ann|1|1|0|1" }, {});
    // Opening a mode or its results needs no request, so one read covers the whole page.
    expect(mockGetVisitor).toHaveBeenCalledTimes(1);
  });
});
