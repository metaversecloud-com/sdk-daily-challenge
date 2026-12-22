/**
 * Stand-in for the Word Hunt BADGE items in the Topia ecosystem inventory, for the local mock server and tests,
 * which have no Topia inventory. Real deployments read these from the inventory ZIP; keep this in step with it.
 */
const item = (
  name: string,
  slug: string,
  description: string,
  category: string,
  sortOrder: number,
  target?: number,
) => ({
  name,
  description,
  image_path: "",
  metadata: {
    game: "wordhunt",
    slug,
    category,
    sortOrder,
    displayName: name,
    mode: category === "golden" ? "golden" : "classic",
    ...(target !== undefined && { target }),
  },
});

export const MOCK_WORD_HUNT_BADGE_ITEMS = [
  item("4-Week Streak", "streak-4-week", "Play Word Hunt at least once a week, 4 weeks in a row.", "play", 27, 4),
  item("Rookie Sleuth", "rookie-sleuth", "Play Word Hunt for the first time.", "play", 28, 1),
  item("Junior Sleuth", "junior-sleuth", "Play 5 Word Hunt games.", "play", 29, 5),
  item("Seasoned Sleuth", "seasoned-sleuth", "Play 20 Word Hunt games.", "play", 30, 20),
  item("5K Scorer", "score-5k", "Earn 5,000 points in one game.", "score", 31, 5000),
  item("10K Scorer", "score-10k", "Earn 10,000 points in one game.", "score", 32, 10000),
  item("15K Scorer", "score-15k", "Earn 15,000 points in one game.", "score", 33, 15000),
  item("20K Scorer", "score-20k", "Earn 20,000 points in one game.", "score", 34, 20000),
  item("100K Hoarder", "score-100k-total", "Earn 100,000 points across all your games.", "score", 35, 100000),
  item("Treasure Finder", "treasure-finder", "Find the word of the day during your game.", "special", 36),
  item("Big Word Catcher", "big-word-catcher", "Find a word with 7 or more letters.", "special", 37),
  item("CROWN!", "crown", "Finish a game at the top of the daily leaderboard.", "special", 38),
  item(
    "Gold Rush!",
    "gold-rush",
    "Find 5 words with the golden letter in a row in a Golden Letter game.",
    "golden",
    39,
    5,
  ),
  item(
    "Midas Touch",
    "midas-touch",
    "Find 10 words with the golden letter in one Golden Letter game.",
    "golden",
    40,
    10,
  ),
];
