# WordQuest

A daily five-letter word game for Topia worlds. Every player gets the same Daily puzzle each day (six guesses, color feedback on each letter), plus two Daily Challenge modes, **Timed** and **One Shot**. Players keep streaks and stats, earn permanent badges, and compare results on leaderboards. WordQuest lives alongside Word Hunt in the Word Games app and is reached from the games menu.

## Key Features

### Modes

- **Daily:** The main puzzle. Six guesses to find the hidden word. The answer is chosen on the server and is never sent to the browser while the game is in progress.
- **Timed:** Three words solved against the clock. One run per day.
- **One Shot:** Three different words, one attempt each. One run per day.

Timed and One Shot never share words. Words are chosen per player per day. Leaving a run (after a confirmation screen) or closing the app counts as a forfeit.

### Drawer content

- Mode picker (Daily, Timed, One Shot) with results buttons
- Stats (games played, win rate, streaks, guess distribution)
- Badges tab (progress bar, hover/tap a badge to see how to earn it)
- Challenge leaderboards

### Admin features

- **Access:** Admins see the gear button in the page header.
- **Answer list:** Manage the pool of daily answers (`WordQuestAnswerAdmin`).
- **Reset (dev):** Resets the Daily puzzle. Remove before shipping.

## Badges

26 badges are stored as Topia ecosystem inventory BADGE items with `metadata.game: "wordquest"` (uploaded in the inventory ZIP). The inventory is the source of everything the Badges tab shows: each item's display name (`metadata.displayName`), description, picture, group (`metadata.category`: `daily`, `timed`, `oneshot`, `across`), and order (`metadata.sortOrder`). Only WordQuest items are listed or granted, so other games' badges in the same ecosystem never show up here.

The award rules live in `server/wordquest/utils/badges/evaluateBadges.ts`, which refers to badges by inventory item name through `badgeCatalog.ts`; those names must match the items exactly. `grantBadges` grants them when a game or challenge ends. Seven are planned and not yet awarded.

Inventory item names must be unique, so the two Podium badges are named `Timed Podium` and `One Shot Podium`; both show as "Podium" (their `displayName`).

### Daily word (9)

| Badge        | How to earn it                             | Status      |
| ------------ | ------------------------------------------ | ----------- |
| First Win    | Win your first daily word                  | Implemented |
| Hot Streak   | Win on 3 different days in the same week   | Implemented |
| Week Warrior | Win at least once a week, 4 weeks in a row | Implemented |
| Month Master | Win at least once a week, 8 weeks in a row | Implemented |
| Hole in One  | Solve the daily word in 1 guess.           | Implemented |
| Quick Draw   | Solve the daily word in 3 guesses or fewer | Implemented |
| Close Call   | Win on your 6th and final guess            | Implemented |
| Regular      | Play 10 daily words                        | Implemented |
| Century      | Win 100 daily words                        | Implemented |

### Timed (7)

| Badge          | How to earn it                                  | Status      |
| -------------- | ----------------------------------------------- | ----------- |
| First Tick     | Solve at least 1 word in a Timed run            | Implemented |
| Beat the Clock | Solve all 3 words before time runs out          | Implemented |
| Speed Demon    | Finish all 3 words with 90 seconds or more left | Implemented |
| Photo Finish   | Finish all 3 words with under 10 seconds left   | Implemented |
| Efficient      | Solve all 3 words in 9 guesses or fewer         | Implemented |
| Timed Podium   | Reach the top 3 on the Timed leaderboard        | Implemented |
| Time Keeper    | Complete Timed runs on 5 different days         | Implemented |

### One Shot (7)

| Badge           | How to earn it                                        | Status      |
| --------------- | ----------------------------------------------------- | ----------- |
| Opening Shot    | Solve at least 1 word in a One Shot run               | Implemented |
| Survivor        | Solve all 3 words in a One Shot run                   | Implemented |
| Sharpshooter    | Solve all 3 words in 10 guesses or fewer              | Implemented |
| Lucky Strike    | Solve a word on the first guess during a One Shot run | Implemented |
| Nerves of Steel | Solve the last word on your 6th guess                 | Implemented |
| One Shot Podium | Reach the top 3 on the One Shot leaderboard           | Implemented |
| Iron Will       | Complete Timed runs on 5 different days               | Implemented |

### Across modes (3)

| Badge          | How to earn it                                                                 | Status      |
| -------------- | ------------------------------------------------------------------------------ | ----------- |
| All-Rounder    | Win a game in each of the three modes                                          | Implemented |
| Triple Threat  | Play all three modes on the same day                                           | Implemented |
| Daily Devotion | Play any mode on 3 different days in the same week (Word Hunt games count too) | Implemented |

## Future Versions

Planned improvements:

- **Spanish word bank:** a Spanish version of the game for ESL students, kids expanding their vocabulary, and Spanish teachers (details below).
- **Dev reset buttons for every mode:** admin-only buttons to clear today's Timed and One Shot runs (and any future alternative modes), so developers can test each mode repeatedly without waiting for the next day. Stats, badges, and leaderboard entries would not be touched.

### Spanish Word Bank

WordQuest is English-only today. A Spanish version is planned for two groups of players:

- **ESL students and kids expanding their vocabulary:** play in Spanish, or in English with a Spanish hint, to build vocabulary in a low-pressure daily routine.
- **Spanish teachers:** use WordQuest as a daily warm-up so students practice Spanish spelling and vocabulary.

Planned approach:

- **Language setting:** a world admin picks English or Spanish in the Admin panel. The setting applies to that instance of the app.
- **Spanish word bank:** a separate list of valid five-letter Spanish guesses, plus a separate answer pool, next to `words.ts` and `answerPool.ts`. Answers should be everyday, classroom-friendly words.
- **Accents and letters:** guesses are compared without accent marks (so `CANCIÓN` style words still match), and the keyboard supports `Ñ`.
- **Separate progress:** Spanish stats, streaks, and leaderboards are kept apart from English so players are not mixed across languages.
- **Teacher control:** admins can edit the Spanish answer list in the existing answer admin panel, for example to match a vocabulary unit.

## Project Structure

Paths are relative to the app root. Anything named `wordquest` is WordQuest-only; shared code lives outside those folders (see the root README).

```
server/wordquest/
  routes.ts                         WordQuest routes, mounted at /api/wordquest
  controllers/                      handleSubmitGuess, handleChallenge, handleLeaderboard, handleAnswerList, handleResetGame
  data/
    wordlist.txt                    Word bank (valid guesses)
    answerlist.txt                  Default pool of daily answers
  utils/
    getWordQuestGameState.ts        Page state for GET /game-state?game=wordquest (daily puzzle + both challenge runs)
    getWordQuestVisitorData.ts      Loads the visitor and their WordQuest data in one read
    evaluateGuess.ts                Marks letters correct / present / absent
    pickDailyWord.ts                Same word for the same date
    words.ts                        Loads the word lists from data/
    answerPool.ts                   Pool of possible daily answers (custom list or default)
    analytics.ts                    Analytics events
    badges/
      badgeCatalog.ts               Badge names, descriptions, and award rules
      evaluateBadges.ts             Which badges a game or run earns
      grantBadges.ts                Grants badges and fires badge analytics
    challenge/
      challenge.ts                  Challenge runs, word picking per mode, views
      finishRun.ts                  Ends expired / abandoned runs, records results, awards badges
server/tests/wordquest/
  wordquest.test.ts                 Route and utility tests

shared/wordquest/
  WordQuestTypes.ts                 WordQuestGameState, ChallengeRun, ChallengeStatus

client/src/
  pages/wordquest/
    WordQuest.tsx                   Game screen at /wordquest (mode picker, daily board, challenges, stats)
  components/wordquest/
    WordQuestBoard.tsx              Guess grid
    WordQuestModes.tsx              Mode picker
    WordQuestBadges.tsx             Badges tab
    WordQuestBackButton.tsx         Go back button inside WordQuest
    WordQuestAnswerAdmin.tsx        Admin answer list
    challenge/
      WordQuestChallenge.tsx        Timed and One Shot runs (intro card, board, confirm dialog)
      WordQuestModeResults.tsx      Challenge results and leaderboards
    stats/
      WordQuestStatsModal.tsx       Stats modal
  utils/wordquest/
    answerListCache.ts              Client cache for the admin answer list
    challengeState.ts               A challenge's saved state and clock offset
  styles/wordquest/
    wordquest.css                   WordQuest styles (wq- classes)
```

## API Endpoints

| Method | Route                                   | Description                                                                                                                                                                               |
| ------ | --------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/game-state?game=wordquest`            | Today's Daily state, stats, badges, admin flag, and both challenge runs (`challenges.timed`, `challenges.oneshot`), from one visitor read. Opening a mode or its results makes no request |
| `GET`  | `/game-state?game=wordquest&mode=timed` | One challenge's state. Only called when a timed run's clock reaches zero, so the server can end it                                                                                        |
| `POST` | `/wordquest/guess`                      | Submit a Daily guess                                                                                                                                                                      |
| `POST` | `/wordquest/reset`                      | Reset the Daily puzzle (dev/admin)                                                                                                                                                        |
| `GET`  | `/wordquest/answers`                    | Admin answer list                                                                                                                                                                         |
| `GET`  | `/wordquest/leaderboard`                | Daily leaderboard                                                                                                                                                                         |
| `POST` | `/wordquest/challenge/start`            | Start a Timed or One Shot run                                                                                                                                                             |
| `POST` | `/wordquest/challenge/guess`            | Submit a guess in a challenge                                                                                                                                                             |
| `GET`  | `/wordquest/challenge/leaderboard`      | Challenge leaderboard                                                                                                                                                                     |
| `POST` | `/wordquest/challenge/forfeit`          | Forfeit a run (leaving or closing the app)                                                                                                                                                |

## Analytics

Events fire for each mode (Daily, Timed, One Shot). Each start and completion is counted once per player, mode, and day.

| Event           | Fired when                                       | Where                                       |
| --------------- | ------------------------------------------------ | ------------------------------------------- |
| `starts`        | A player makes their first guess or starts a run | `handleSubmitGuess`, `handleStartChallenge` |
| `completions`   | A game or run finishes                           | `handleSubmitGuess`, `settleRun`            |
| `wins`          | The player solved it                             | `handleSubmitGuess`, `settleRun`            |
| `losses`        | The player did not solve it (including forfeits) | `handleSubmitGuess`, `settleRun`            |
| `badgesAwarded` | One or more badges are granted                   | `awardBadges`                               |

## Data Objects

Visitor data is stored under the per-world key `${urlSlug}-${sceneDropId}`. WordQuest writes to the `wordquest` entry and carries other games' data (such as Word Hunt) over unchanged.

```ts
{
  [`${urlSlug}-${sceneDropId}`]: {
    wordquest: {
      date: string,
      targetWord: string,
      guesses: string[],
      status: "playing" | "won" | "lost",
      stats: {
        gamesPlayed: number,
        gamesWon: number,
        lastWonDate: string | null,
        guessDistribution: number[],
        weekStreak: { current: number, best: number, lastWeek: number | null }, // weeks in a row with a daily win
        winDays: { week: number, days: number[] } | null,                       // this week's days with a daily win
      },
    },
    activity: { week: number, days: number[] }, // days this week with a finished game in any mode (shared with Word Hunt)
    wordhunt: { /* owned by Word Hunt, never modified by WordQuest */ },
  }
}
```

Weeks run Monday–Sunday by the puzzle's UTC date (`week = floor((daysSince1970 + 3) / 7)`, see `shared/weeks.ts`), because worlds close on weekends and some classes meet only a few days a week. A win in the same week changes nothing, a win the next week adds one, and a whole week without a win starts over (the stats modal shows 0 once that happens). Losses don't break the streak. Stats saved with the older day-in-a-row `currentStreak`/`maxStreak` are converted when loaded: the last win's week becomes a one-week streak. Badges already earned stay in the player's inventory.

Only today's puzzle and today's challenge runs are kept: a new day's puzzle replaces the old one (guesses included), and runs from earlier days are cleared in the same write, so nothing grows from day to day.

Challenge runs have a status of `"playing" | "complete" | "failed" | "timeout"`.

### Key asset

The key asset's data object (shared with Word Hunt, see `KeyAssetData` in `server/types/DroppedAssetTypes.ts`) is laid out `{ [game]: { [mode]: { [profileId]: "stat|string" } } }`, with app settings kept apart from the boards. Each board keeps only its top 100 players (`server/utils/droppedAssets/cappedLeaderboard.ts`).

```ts
{
  wordquest: {
    daily:   { [profileId]: "displayName|wordsCorrect|totalGuesses" },                // all-time daily puzzle totals
    timed:   { [profileId]: "displayName|wordsSolved|totalGuesses|timeLeftMs|runs" }, // best run + attempts
    oneshot: { [profileId]: "displayName|wordsSolved|totalGuesses||runs" },
  },
  wordhunt: { /* owned by Word Hunt */ },
  settings: {
    wordquest: { customAnswers: string[], customAnswersFileName: string | null }, // admin's uploaded answer list
  },
}
```

A player missing from `daily` (new, or dropped from the top 100) has their totals rebuilt from their visitor stats on their next game.
