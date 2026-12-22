# Word Hunt

Single-player, 2-minute word game. Every player gets the same 5x5 board each day; drag across touching letters (including diagonals) to make words of 3+ letters.

## Scoring

| Letters | Points |
| ------- | ------ |
| 3       | 200    |
| 4       | 400    |
| 5       | 800    |
| 6       | 1,000  |
| 7       | 1,200  |
| 8+      | 1,400  |

A "Qu" tile counts as two letters.

## Game modes

Picked on the start screen. Each mode has its own daily board (its own seed), one game per player per day, its own daily leaderboard, and its own analytics. Every route takes `?mode=classic|golden` (missing means classic; unknown is a 400).

- **Classic**: the original game. Its board, saved data, leaderboard (`dailyLeaderboard`), and analytics are unchanged.
- **Golden Letter** (`golden`):
  - **Golden letter**: each day's golden board has a golden letter (`utils/board.ts` → `pickGoldenLetter`): a single-letter tile found in 15–35% of that board's words, preferring consonants and letters on fewer tiles (a random letter would range from 0% to 70%+). Golden tiles have a dark-gold ring and a ★.
  - **Scoring** (`shared/wordhunt/golden.ts`, used by both server and client so instant feedback always matches): a word with the golden letter scores ×2 (once per word). Each golden word in a row adds 0.5×: ×2, ×2.5, ×3, ×3.5, up to ×4. A non-golden word resets the streak; invalid attempts don't. The streak is saved with each word (`game.goldenStreak`).
  - **Goals**: bronze/silver/gold are the points from the board's 8/15/25 easiest words (shortest, then most common), with golden words doubled, rounded to 100 (`getGoals`). Shown on the start screen, during play, and as a medal on the results screen.
  - **Look**: the same colors as Classic on every screen (including Badges); only golden tiles and golden badges get gold accents (`--wh-golden-ring` in `client/src/styles/tokens.css`).
  - **Golden badges** (in the same Badges tab, under "Golden Letter"): **Gold Rush!** (5 golden words in a row in one game) and **Midas Touch** (10 golden words in one game). Golden games only update two golden bests on the player's stats (`goldenBestStreak`, `goldenMostWords`), so they never count toward the classic badges, games played, scores, or streaks. Like the other badges, they're defined by their ecosystem inventory items (slugs `gold-rush` and `midas-touch`, `mode: "golden"`).
  - **Kept separate from classic**: saved under `<urlSlug>-<sceneDropId>.wordhunt.golden`, ranked on `goldenDailyLeaderboard`, and counted in `wordHuntGoldenAnalytics`.

**Analytics count both modes.** Every game records the shared Topia events (`starts`, `completions`, …), so dashboard totals include both modes; golden games also record prefixed copies (`goldenStarts`, `goldenCompletions`, …) plus golden-only ones (`goldenLetterWordsFound`, `golden<Medal>Goals`), so golden can be viewed on its own (classic alone = shared total minus golden). The admin stats view and `GET /admin/analytics` add both modes together by default (`?mode=all`), or show one mode (`?mode=classic|golden`).

Opening Word Hunt resumes a game in progress in either mode, shows the results once both modes are played today, and otherwise shows the start screen. Admin **Reset my play** resets both modes, **Clear leaderboard** clears both, and the stats view has a mode filter.

## How it works

- **Daily board** (`utils/board.ts`): rolled from the Big Boggle letter dice using a PRNG seeded by the date, so every player and server instance gets the same board. The board rolls over at midnight in `WORDHUNT_TIMEZONE` (default `America/Los_Angeles`). A board is re-rolled (deterministically) until it has at least 150 findable words.
- **Dictionary** (`data/enable1.txt` + `data/blockedWords.ts`): the ENABLE word list, minus profanity, slurs, sexual, and drug-related words so it's appropriate for elementary school players. Add words to `blockedWords.ts` to block more.
- **Validation is server-side, feedback is instant**: when a game starts, the server sends today's words and their points (`validWords`), so the client shows ✓/✗ and updates the score immediately; words that aren't on the board never reach the server. Valid words are then sent in parallel as tile paths (`[row * 5 + col, ...]`), and the server checks adjacency, builds the word from its own copy of the board, and checks the dictionary. If the server disagrees, the client takes the word back. The board itself is public, so sending the word list reveals nothing a solver couldn't find.
- **One Topia request per word**: the server keeps each in-progress game in memory (`gameState.ts`), so submitting a word doesn't reload the visitor's data object; only the new word is saved (`game.found.<word>`). Found words are stored as a map so parallel saves never overwrite each other. Games saved in the older `foundWords` list format still load. Set `WORDHUNT_MOCK_LATENCY_MS` on the dev mock server to simulate a slow Topia API.
- **Timer**: the server stores `endsAt` and rejects words more than 3s after it. Games abandoned mid-play are marked finished the next time the player loads the game.
- **Word of the Day** (`utils/wordOfTheDay.ts`): the longest word on the day's board that has a definition (longer words WordNet can't define are skipped), shown with its definition on the results screen. Ties go to the more common word, then alphabetical order. It is only sent to the client once the player's game has ended, so it can't be read from the network mid-game.
- **Definitions** (`data/definitions.tsv`, read by `utils/definitions.ts`): generated from [WordNet 3.1](https://wordnet.princeton.edu/) for the ENABLE words it covers (about 104k of 173k), with inflected forms mapped to their base word ("rematches" → "rematch"). To regenerate after changing `enable1.txt`, run `npm run build:definitions` from `server/` (uses the `wordnet-db` dev dependency; the server itself never loads WordNet). WordNet's license is in `data/WORDNET_LICENSE.txt`.

## Data object

Stored on the visitor data object under the per-world key from `getVisitor`:

```
"${urlSlug}-${sceneDropId}": {
  wordhunt: {
    game: WordHuntGame | null,        // today's classic game; see shared/wordhunt/WordHuntTypes.ts
    stats: WordHuntStats,             // lifetime classic stats (badges)
    golden: { game: WordHuntGame | null },
  },
  activity: { week: number, days: number[] },  // days this week with a finished game in any mode (Daily Devotion)
}
```

Only today's game is kept for each mode. A finished game from an earlier day is cleared (its result already lives on in `stats`) the next time Word Hunt is opened or the game is closed out, so old boards and found words never pile up. `activity` only holds the current week (see `shared/weeks.ts`).

**Leaving early before finding a word** doesn't use up the day's game: `POST /end` deletes it (no stats, badges, activity or leaderboard entry) and returns `game: null` with the mode `not_started`, so the player can start again. Quitting after finding a word, or the timer running out, finishes the game as usual.

### Daily leaderboard

Stored on the dropped asset's data object (same pattern as the Escape Room leaderboard, `"name|score"` strings keyed by `profileId`):

```
dailyLeaderboard: { date: "YYYY-MM-DD", scores: { [profileId]: "displayName|score" } }
```

Each player keeps their best score of the day. A game is recorded when it ends (quit, timeout, or expired on the next load); the stored scores reset when the board date rolls over.

## API (`/api/wordhunt`)

Opening Word Hunt makes one request, the shared `GET /api/game-state?game=wordhunt`, which returns every mode from a single visitor read: `{ serverTime, isAdmin, modes, byMode: { classic, golden } }`. Each `byMode` entry has the same shape as the start/end responses (`{ board, game, wordOfTheDay?, validWords?, mode }`), and any game whose timer ran out is finished first. The client keeps each mode's latest state, so switching modes on the start screen makes no request. **Reset my play** returns the same page state.

| Method | Path                       | Body               | Returns                                                                                                      |
| ------ | -------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------ |
| POST   | `/start`                   | –                  | New game (or resumes today's game if one is still running)                                                   |
| POST   | `/submit-word`             | `{ gameId, path }` | `{ result, word, points, game, serverTime }`                                                                 |
| POST   | `/end`                     | `{ gameId }`       | Finished game (`endReason: "quit" \| "timeout"`)                                                             |
| GET    | `/leaderboard`             | –                  | `{ date, entries, me }` — today's top 10 scores and the caller's own rank                                    |
| POST   | `/admin/clear-leaderboard` | –                  | Today's (now empty) leaderboard. World admins only (403 otherwise)                                           |
| POST   | `/admin/reset-play`        | –                  | `{ board, game: null }` — deletes the admin's own game for today so they can play again. World admins only   |
| GET    | `/admin/analytics?days=7`  | –                  | Daily stats for the last `days` board days (default 7, max 90), newest first, plus totals. World admins only |

All responses are `{ success: true, data }`.

## Analytics

Recorded two ways, both without slowing down or failing a player's request:

- **Topia analytics events** (Topia dashboard), attached to saves the game already makes, so they cost no extra requests. Each is counted once per game (`uniqueKey: <profileId>-<gameId>`): `starts`, `completions`, `quits` / `timeouts`, `wordsFound` / `pointsScored` / `longWordsFound` (with `incrementBy`), `wordOfTheDayFound`, plus `badgesAwarded` once per player per badge.
- **Per-day counters** on the dropped asset under `wordHuntAnalytics.<board date>` (`utils/analytics.ts`), added with atomic `incrementDataObjectValue` calls in the background: `gamesStarted`, `gamesCompleted`, `gamesQuit`, `gamesTimedOut`, `gamesWithNoWords`, `wordsFound`, `pointsScored`, `secondsPlayed`, `longWordsFound`, `wordOfTheDayFound`.

`GET /admin/analytics` reads the counters and adds `completionRate`, `quitRate`, `averageWordsFound`, `averageScore`, `averageSecondsPlayed`, and `wordOfTheDayFindRate` (averages are per finished game; rates are `null` on days with no games). Games are counted on their board's date. Admin replays (an admin's games after "Reset my play", marked `isReplay`) are left out of both the Topia events and the counters; they still count on the leaderboard and toward the admin's own stats and badges. Admins can see the stats in the admin popup (**View stats**: totals plus a row per day for the last 7, 30, or 90 days). Counters are kept indefinitely (about a dozen numbers per day).

## Admin tools

World admins see the standard admin gear in the page header. It opens the admin view, where they can **view stats**, **clear today's leaderboard**, or **reset their own play for today** (disabled while a game is in progress), so they can test the board repeatedly. `GET /game-state` returns `isAdmin`, which only controls whether the button is shown; each admin route checks admin status with Topia (`Visitor.get`) itself. Resetting keeps the admin's lifetime stats and badges, so repeated test games still count toward them. On the dev mock server everyone is an admin unless `WORDHUNT_MOCK_ADMIN=false`.

## Not yet implemented (quality-of-life features)

Board difficulty rating.

## Badges

14 badges (12 classic + 2 Golden Letter), stored as Topia ecosystem inventory BADGE items with `metadata.game: "wordhunt"` (uploaded in the inventory ZIP). The inventory defines each badge; the code only holds the award rules.

| Item field / metadata  | Used for                                                                                     |
| ---------------------- | -------------------------------------------------------------------------------------------- |
| `name`                 | What's granted and what the player's inventory holds                                         |
| `description`, picture | Badges tab                                                                                   |
| `metadata.slug`        | Which award rule in `BADGE_RULES` (`utils/badges.ts`) the badge uses                         |
| `metadata.target`      | How much a counting badge needs (games played, best score, total score, weeks, golden bests) |
| `metadata.mode`        | `classic` or `golden`: which Badges tab section it's in                                      |
| `metadata.category`    | Group within the section (`play`, `score`, `special`, `golden`)                              |
| `metadata.sortOrder`   | Order on the Badges tab                                                                      |
| `metadata.displayName` | Name shown on the Badges tab (falls back to `name`)                                          |

An item whose `slug` has no rule, or a counting badge without a numeric `target`, is skipped with a warning. Only Word Hunt items are listed or granted, so other games' badges in the same ecosystem never show up here. Slugs: `streak-4-week`, `rookie-sleuth`, `junior-sleuth`, `seasoned-sleuth`, `score-5k`, `score-10k`, `score-15k`, `score-20k`, `score-100k-total`, `treasure-finder`, `big-word-catcher`, `crown`, `gold-rush`, `midas-touch`. The dev mock server uses a copy of the items in `dev/mockBadgeItems.ts`.

- Lifetime stats are saved with each finished game at `wordhunt.stats` on the visitor data object (games played, total/best score, week streak, found the word of the day, found a 7+ letter word). Stats saved with the older day-in-a-row `streak` and `foundTopia` fields are converted when loaded: the day streak becomes a one-week streak in the week it was last played. Earned badges are derived from them and the inventory items (`utils/badges.ts`), granted by item name (`utils/grantBadges.ts`), and announced with a toast.
- The badge list (each badge with `earned` and `progress`) comes with the page state (`GET /api/game-state?game=wordhunt` → `badges`), so opening the Badges tab makes no request. Loading it also grants any earned badge missing from the player's inventory. `POST /end` sends the list again with the finished game counted (`utils/getWordHuntBadges.ts`).
- **4-Week Streak** (`streak-4-week`, `target: 4`) counts weeks in a row with at least one finished classic game. Weeks run Monday–Sunday by the board date (`week = floor((daysSince1970 + 3) / 7)`), so worlds that close on weekends or classes that meet a few days a week can keep a streak. Another game in the same week changes nothing, the next week adds one, and missing a whole week starts over at 1 (`stats.weekStreak: { current, best, lastWeek }`).
- **Treasure Finder** (`treasure-finder`) is earned by finding that board's word of the day (`stats.foundWordOfTheDay`).
- Finishing a game in either mode also counts toward the WordQuest **Daily Devotion** badge (3 different days in one week with a finished game in any mode). It's checked only when a game adds a new day to `activity`.
- **CROWN!** is awarded when a finished **classic** game's score is at the top of today's classic leaderboard (a tie for first counts). `finishGame` records the score first, then checks the leaderboard (`tryIsDailyLeader`) and sets `stats.wonCrown`, so it is kept once earned even if someone later beats the score. Golden games can't earn it.
