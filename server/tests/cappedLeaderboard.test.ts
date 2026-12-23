import {
  MAX_LEADERBOARD_ENTRIES,
  writeCappedLeaderboardEntry,
} from "../utils/droppedAssets/cappedLeaderboard.js";

// Values are plain numbers as strings; higher is better.
const compare = (a: string, b: string) => Number(b) - Number(a);

// A board of `size` players p0..p(size-1), scored size..1 (p0 is best).
const makeBoard = (size: number) =>
  Object.fromEntries(Array.from({ length: size }, (_, i) => [`p${i}`, String(size - i)]));

const write = (board: Record<string, string> | undefined, profileId: string, value: string) => {
  const droppedAsset = { updateDataObject: jest.fn().mockResolvedValue({}) } as any;
  const result = writeCappedLeaderboardEntry({ droppedAsset, path: "board", board, profileId, value, compare });
  return { droppedAsset, result };
};

describe("writeCappedLeaderboardEntry", () => {
  test("writes only the player's entry while the board has room", async () => {
    const { droppedAsset, result } = write(makeBoard(3), "new", "2");
    expect(await result).toEqual({ ...makeBoard(3), new: "2" });
    expect(droppedAsset.updateDataObject).toHaveBeenCalledWith({ "board.new": "2" }, {});
  });

  test("updates a player already on a full board with a dot-path", async () => {
    const { droppedAsset } = write(makeBoard(MAX_LEADERBOARD_ENTRIES), "p99", "500");
    expect(droppedAsset.updateDataObject).toHaveBeenCalledWith({ "board.p99": "500" }, {});
  });

  test("on a full board, a new top-100 entry replaces the board and drops the lowest", async () => {
    const { droppedAsset, result } = write(makeBoard(MAX_LEADERBOARD_ENTRIES), "new", "50.5");
    const kept = await result;

    expect(Object.keys(kept)).toHaveLength(MAX_LEADERBOARD_ENTRIES);
    expect(kept.new).toBe("50.5");
    expect(kept.p99).toBeUndefined(); // the lowest score (1)
    expect(droppedAsset.updateDataObject).toHaveBeenCalledWith({ board: kept }, {});
  });

  test("on a full board, an entry outside the top 100 isn't written", async () => {
    const board = makeBoard(MAX_LEADERBOARD_ENTRIES);
    const { droppedAsset, result } = write(board, "new", "0");
    expect(await result).toBe(board);
    expect(droppedAsset.updateDataObject).not.toHaveBeenCalled();
  });

  test("trims a board stored over the limit on its next write", async () => {
    const { droppedAsset, result } = write(makeBoard(150), "new", "0");
    const kept = await result;

    expect(Object.keys(kept)).toHaveLength(MAX_LEADERBOARD_ENTRIES);
    expect(kept.new).toBeUndefined();
    expect(droppedAsset.updateDataObject).toHaveBeenCalledWith({ board: kept }, {});
  });
});
