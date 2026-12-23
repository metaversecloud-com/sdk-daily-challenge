import { AnalyticType } from "@rtsdk/topia";
import { WordHuntGame, WordHuntMode } from "@shared/wordhunt/WordHuntTypes.js";
import { getMedal, isGoldenWord } from "@shared/wordhunt/golden.js";
import { Credentials } from "../../types/index.js";
import { LONG_WORD_LENGTH } from "./badges.js";
import { getGameMode } from "./mode.js";
import { getWordOfTheDay } from "./wordOfTheDay.js";

/*
 * Word Hunt analytics are Topia analytics events only (see .ai/examples/analyticsTracking.md), attached to saves
 * the game already makes, so they cost no extra requests. They show up in the Topia dashboard. Nothing is stored on
 * the key asset's data object, so it doesn't grow with every game played.
 */

/** Classic events keep their original names ("starts"); golden ones are prefixed ("goldenStarts"). */
const getEventName = (mode: WordHuntMode, name: string) =>
  mode === "classic" ? name : `${mode}${name[0].toUpperCase()}${name.slice(1)}`;

const getLongWordCount = (game: WordHuntGame) =>
  game.foundWords.filter(({ word }) => word.length >= LONG_WORD_LENGTH).length;

const getGoldenLetterWordCount = (game: WordHuntGame) =>
  game.foundWords.filter(({ word }) => isGoldenWord(word, game.board.goldenLetter)).length;

const foundWordOfTheDay = (game: WordHuntGame) => {
  const wordOfTheDay = getWordOfTheDay(game.board.date, getGameMode(game))?.word;
  return !!wordOfTheDay && game.foundWords.some(({ word }) => word === wordOfTheDay);
};

/**
 * Topia event names for a game event. Every game records the shared name ("starts"), so the dashboard counts both
 * modes together; golden games also record a prefixed copy ("goldenStarts"), so golden can be viewed on its own.
 */
const getEventNames = (mode: WordHuntMode, name: string) =>
  mode === "classic" ? [name] : [name, getEventName(mode, name)];

/** Topia analytics events for a new game. One "starts" per game; none for an admin's replay. */
export const getGameStartedAnalytics = ({ profileId, urlSlug }: Credentials, game: WordHuntGame): AnalyticType[] =>
  game.isReplay
    ? []
    : getEventNames(getGameMode(game), "starts").map((analyticName) => ({
        analyticName,
        profileId,
        urlSlug,
        uniqueKey: `${profileId}-${game.gameId}`,
      }));

/** Topia analytics events for a game that just ended (each counted once per game; none for an admin's replay). */
export const getGameFinishedAnalytics = (
  { profileId, urlSlug }: Credentials,
  game: WordHuntGame,
  newBadges: string[],
): AnalyticType[] => {
  if (game.isReplay) return [];
  const mode = getGameMode(game);
  const event = (analyticName: string, incrementBy?: number): AnalyticType => ({
    analyticName,
    profileId,
    urlSlug,
    uniqueKey: `${profileId}-${game.gameId}`,
    ...(incrementBy !== undefined && { incrementBy }),
  });
  // Shared across modes (plus a golden copy for golden games).
  const perGame = (name: string, incrementBy?: number) => getEventNames(mode, name).map((n) => event(n, incrementBy));
  // Golden-only events.
  const goldenOnly = (name: string, incrementBy?: number) => [event(getEventName("golden", name), incrementBy)];

  const longWords = getLongWordCount(game);
  const goldenWords = getGoldenLetterWordCount(game);
  const medal = mode === "golden" ? getMedal(game.score, game.board.goals) : null;
  return [
    ...perGame("completions"),
    ...perGame(game.endReason === "quit" ? "quits" : "timeouts"),
    ...(game.foundWords.length > 0 ? perGame("wordsFound", game.foundWords.length) : []),
    ...(game.score > 0 ? perGame("pointsScored", game.score) : []),
    ...(longWords > 0 ? perGame("longWordsFound", longWords) : []),
    ...(foundWordOfTheDay(game) ? perGame("wordOfTheDayFound") : []),
    ...(mode === "golden" && goldenWords > 0 ? goldenOnly("letterWordsFound", goldenWords) : []),
    ...(medal ? goldenOnly(`${medal}Goals`) : []),
    ...newBadges.map(
      (badge): AnalyticType => ({
        analyticName: "badgesAwarded",
        profileId,
        urlSlug,
        uniqueKey: `${profileId}-${badge}`,
      }),
    ),
  ];
};
