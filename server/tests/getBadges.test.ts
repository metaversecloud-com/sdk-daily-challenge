import { getBadges, getGameBadgeItems } from "../utils/getBadges.js";

jest.mock("../utils/inventoryCache.js", () => ({
  getCachedInventoryItems: jest.fn(async () => [
    { id: "h1", name: "CROWN!", type: "BADGE", status: "ACTIVE", metadata: { game: "wordhunt", sortOrder: 38 } },
    {
      id: "q2",
      name: "Timed Podium",
      type: "BADGE",
      status: "ACTIVE",
      description: "Reach the top 3 on the Timed leaderboard",
      image_path: "podium.png",
      metadata: { game: "wordquest", category: "timed", sortOrder: 15, displayName: "Podium" },
    },
    { id: "q1", name: "First Win", type: "BADGE", status: "ACTIVE", metadata: { game: "wordquest", sortOrder: 1 } },
    { id: "q3", name: "Retired", type: "BADGE", status: "ARCHIVED", metadata: { game: "wordquest", sortOrder: 2 } },
    { id: "x1", name: "Untagged", type: "BADGE", status: "ACTIVE", metadata: {} },
    { id: "c1", name: "Coins", type: "CURRENCY", status: "ACTIVE", metadata: { game: "wordquest" } },
  ]),
}));

const credentials = {} as any;

describe("getGameBadgeItems", () => {
  test("returns only that game's active badge items, in sortOrder", async () => {
    expect((await getGameBadgeItems(credentials, "wordquest")).map((i) => i.name)).toEqual([
      "First Win",
      "Timed Podium",
    ]);
    expect((await getGameBadgeItems(credentials, "wordhunt")).map((i) => i.name)).toEqual(["CROWN!"]);
  });
});

describe("getBadges", () => {
  test("keys badges by item name with display name, group, picture, and description from the item", async () => {
    const badges = await getBadges(credentials, "wordquest");
    expect(Object.keys(badges)).toEqual(["First Win", "Timed Podium"]);
    expect(badges["Timed Podium"]).toEqual({
      id: "q2",
      name: "Timed Podium",
      displayName: "Podium",
      category: "timed",
      icon: "podium.png",
      description: "Reach the top 3 on the Timed leaderboard",
    });
    // The item name is shown when there's no displayName.
    expect(badges["First Win"].displayName).toBe("First Win");
  });
});
