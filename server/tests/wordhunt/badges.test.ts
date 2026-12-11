import {
  buildBadgeList as buildBadgeListFrom,
  getNewBadgeNames as getNewBadgeNamesFrom,
  recordFinishedGame,
  recordFinishedGoldenGame,
  toBadgeCatalog,
} from "../../wordhunt/utils/badges.js";
import { isValidWord } from "../../wordhunt/utils/dictionary.js";
import { MOCK_WORD_HUNT_BADGE_ITEMS } from "../../wordhunt/dev/mockBadgeItems.js";
import { WordHuntStats } from "@shared/wordhunt/WordHuntTypes.js";

// The badges as read from the ecosystem inventory.
const catalog = toBadgeCatalog(MOCK_WORD_HUNT_BADGE_ITEMS);
const buildBadgeList = (stats: WordHuntStats | undefined, owned: string[] = []) =>
  buildBadgeListFrom(stats, catalog, owned);
const getNewBadgeNames = (before: WordHuntStats | undefined, after: WordHuntStats) =>
  getNewBadgeNamesFrom(before, after, catalog);

const makeGame = (date: string, score = 0, words: string[] = []): any => ({
  gameId: `g-${date}`,
  board: { date, size: 5, tiles: [] },
  startedAt: 0,
  endsAt: 0,
  endedAt: 1,
  endReason: "timeout",
  score,
  foundWords: words.map((word) => ({ word, points: 0 })),
});

describe("wordhunt badges", () => {
  test("first game earns Amateur Hunter only", () => {
    const stats = recordFinishedGame(undefined, makeGame("2026-01-01", 100));
    expect(getNewBadgeNames(undefined, stats)).toEqual(["Amateur Hunter"]);
  });

  test("score badges use the best single game; the total badge uses lifetime points", () => {
    let stats = recordFinishedGame(undefined, makeGame("2026-01-01", 10_000));
    expect(getNewBadgeNames(undefined, stats)).toEqual(["Amateur Hunter", "5K Scorer", "10K Scorer"]);
    for (let i = 0; i < 9; i++) stats = recordFinishedGame(stats, makeGame("2026-01-01", 10_000));
    expect(buildBadgeList(stats).find((b) => b.slug === "score-100k-total")?.earned).toBe(true);
    expect(buildBadgeList(stats).find((b) => b.slug === "score-15k")?.earned).toBe(false);
  });

  test("streak counts consecutive board days, ignores repeats, and resets after a gap", () => {
    let stats = recordFinishedGame(undefined, makeGame("2026-02-27"));
    stats = recordFinishedGame(stats, makeGame("2026-02-27"));
    expect(stats.streak.current).toBe(1);
    for (const day of ["2026-02-28", "2026-03-01", "2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"]) {
      stats = recordFinishedGame(stats, makeGame(day));
    }
    expect(stats.streak).toMatchObject({ current: 7, best: 7 });
    expect(buildBadgeList(stats).find((b) => b.slug === "streak-7-day")?.earned).toBe(true);
    stats = recordFinishedGame(stats, makeGame("2026-03-08"));
    expect(stats.streak).toMatchObject({ current: 1, best: 7 });
  });

  test("Topia and long-word badges come from found words, and Topia is a valid word", () => {
    const stats = recordFinishedGame(undefined, makeGame("2026-01-01", 0, ["topia", "cats", "planets"]));
    expect(stats).toMatchObject({ foundTopia: true, foundLongWord: true });
    expect(isValidWord("Topia")).toBe(true);
  });

  test("CROWN! comes from the wonCrown stat and stays earned after later games", () => {
    const crowned = { ...recordFinishedGame(undefined, makeGame("2026-01-01", 800)), wonCrown: true };
    expect(getNewBadgeNames(undefined, crowned)).toContain("CROWN!");
    const later = recordFinishedGame(crowned, makeGame("2026-01-02", 200));
    expect(later.wonCrown).toBe(true);
    expect(getNewBadgeNames(crowned, later)).not.toContain("CROWN!");
  });

  test("a badge already in the inventory shows as earned", () => {
    const badges = buildBadgeList(undefined, ["CROWN!"]);
    expect(badges.find((b) => b.slug === "crown")?.earned).toBe(true);
    expect(badges).toHaveLength(14);
  });

  const goldenGame = (foundWords: string[], goldenBestStreak: number): any => ({
    ...makeGame("2026-01-01", 0, foundWords),
    mode: "golden",
    goldenBestStreak,
    board: { date: "2026-01-01", size: 5, tiles: [], goldenLetter: "t" },
  });

  test("Gold Rush! needs 5 golden words in a row; Midas Touch needs 10 golden words in one game", () => {
    const tenGolden = ["cat", "tab", "bat", "rat", "mat", "hat", "sat", "pat", "fat", "vat", "dog"];
    let stats = recordFinishedGoldenGame(undefined, goldenGame(tenGolden.slice(0, 4), 4));
    expect(getNewBadgeNames(undefined, stats)).toEqual([]);
    expect(buildBadgeList(stats).find((b) => b.slug === "gold-rush")?.progress).toEqual({ current: 4, target: 5 });

    const next = recordFinishedGoldenGame(stats, goldenGame(tenGolden, 5));
    expect(getNewBadgeNames(stats, next)).toEqual(["Gold Rush!", "Midas Touch"]);
    stats = next;
    // Bests never go down.
    expect(recordFinishedGoldenGame(stats, goldenGame(["cat"], 1))).toMatchObject({
      goldenBestStreak: 5,
      goldenMostWords: 10,
    });
  });

  test("golden games only change the golden bests, never the classic stats", () => {
    const classic = recordFinishedGame(undefined, makeGame("2026-01-01", 5000, ["planets"]));
    const after = recordFinishedGoldenGame(classic, goldenGame(["cat", "tab"], 2));
    expect(after).toEqual({ ...classic, goldenBestStreak: 2, goldenMostWords: 2 });
    // ...and classic games keep the golden bests.
    expect(recordFinishedGame(after, makeGame("2026-01-02", 100))).toMatchObject({
      goldenBestStreak: 2,
      goldenMostWords: 2,
    });
  });

  test("each badge says which game mode earns it", () => {
    const badges = buildBadgeList(undefined);
    expect(badges.filter((b) => b.mode === "golden").map((b) => b.name)).toEqual(["Gold Rush!", "Midas Touch"]);
    expect(badges.filter((b) => b.mode === "classic")).toHaveLength(12);
  });

  test("the golden badges are in their own group", () => {
    const golden = buildBadgeList(undefined).filter((b) => b.category === "golden");
    expect(golden.map((b) => b.name)).toEqual(["Gold Rush!", "Midas Touch"]);
  });

  test("name, display name, description, group, mode, and picture come from the inventory item", () => {
    const [badge] = buildBadgeListFrom(
      undefined,
      toBadgeCatalog([
        {
          name: "Crown",
          description: "Top the board.",
          image_path: "https://cdn.example/crown.png",
          metadata: { game: "wordhunt", slug: "crown", category: "special", displayName: "Champion", mode: "classic" },
        },
      ]),
    );
    expect(badge).toMatchObject({
      slug: "crown",
      name: "Crown",
      displayName: "Champion",
      description: "Top the board.",
      category: "special",
      mode: "classic",
      image: "https://cdn.example/crown.png",
    });
  });

  test("a counting badge's target comes from the inventory item", () => {
    const items = [{ name: "Regular", metadata: { slug: "novice-hunter", category: "play", target: 2 } }];
    let stats = recordFinishedGame(undefined, makeGame("2026-01-01"));
    expect(getNewBadgeNamesFrom(undefined, stats, toBadgeCatalog(items))).toEqual([]);
    stats = recordFinishedGame(stats, makeGame("2026-01-02"));
    expect(getNewBadgeNamesFrom(undefined, stats, toBadgeCatalog(items))).toEqual(["Regular"]);
    expect(buildBadgeListFrom(stats, toBadgeCatalog(items))[0].progress).toEqual({ current: 2, target: 2 });
  });

  test("items without a known slug, or counting badges without a target, are left out", () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const catalogFromItems = toBadgeCatalog([
      { name: "Mystery", metadata: { slug: "not-a-rule" } },
      { name: "No Target", metadata: { slug: "score-5k" } },
      { name: "Topia Finder", metadata: { slug: "found-topia" } },
    ]);
    expect(catalogFromItems.map((b) => b.name)).toEqual(["Topia Finder"]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  test("with no badge items in the inventory there are no badges", () => {
    const stats = recordFinishedGame(undefined, makeGame("2026-01-01", 100));
    expect(buildBadgeListFrom(stats, [])).toEqual([]);
    expect(getNewBadgeNamesFrom(undefined, stats, [])).toEqual([]);
  });
});
