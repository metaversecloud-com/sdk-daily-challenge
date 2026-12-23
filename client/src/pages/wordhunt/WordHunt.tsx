import { useCallback, useContext, useEffect, useRef, useState } from "react";

// components
import { Confetti, PageContainer } from "@/components";
import {
  WordHuntAdmin,
  WordHuntBadges,
  WordHuntExitModal,
  WordHuntGoldenStatus,
  WordHuntGrid,
  WordHuntResults,
  WordHuntStart,
  WordHuntTab,
  WordHuntTabs,
} from "@/components/wordhunt";

// context
import { GlobalDispatchContext, GlobalStateContext } from "@/context/GlobalContext";
import { ErrorType } from "@/context/types";

// types
import {
  WordHuntBadge,
  WordHuntBoard,
  WordHuntGame,
  WordHuntGameStateResponse,
  WordHuntMode,
  WordHuntModeStatus,
  WordHuntPageState,
  WordHuntSubmitResult,
  WordHuntSubmitWordResponse,
  WordHuntWordOfTheDay,
} from "@shared/wordhunt/WordHuntTypes";
import { scoreGoldenWord } from "@shared/wordhunt/golden";

// utils
import { backendAPI, setErrorMessage, setGameState } from "@/utils";
import { GAMES } from "@/utils/games";

type Phase = "loading" | "start" | "playing" | "ending" | "results";
type Feedback = { type: "success" | "error"; text: string; id: number } | null;

const MIN_WORD_LENGTH = 3;
const TIME_ANNOUNCEMENTS_SECONDS = [60, 30, 10];

const FEEDBACK_MESSAGES: Record<Exclude<WordHuntSubmitResult, "valid">, string> = {
  not_a_word: "Sorry, that is not a valid word.",
  too_short: "Words need at least 3 letters.",
  already_found: "You already found that word.",
  invalid_path: "Letters must touch each other.",
  game_over: "Time's up!",
};

const isFinishedToday = ({ board, game }: WordHuntGameStateResponse) =>
  !!game && !!game.endedAt && game.board.date === board.date;

/**
 * The list sent when a game ends is built from the player's stats alone, so a badge that's only in their inventory
 * (earned some other way) stays earned from the list loaded with the page.
 */
const mergeBadges = (current: WordHuntBadge[] | null, next: WordHuntBadge[]) =>
  next.map((badge) => ({
    ...badge,
    earned: badge.earned || !!current?.find((existing) => existing.slug === badge.slug)?.earned,
  }));

// Remembers the last mode picked on this device (a convenience only; storage can be unavailable).
const MODE_STORAGE_KEY = "wordhunt-mode";
const loadSavedMode = (): WordHuntMode => {
  try {
    return window.localStorage.getItem(MODE_STORAGE_KEY) === "golden" ? "golden" : "classic";
  } catch {
    return "classic";
  }
};
const saveMode = (mode: WordHuntMode) => {
  try {
    window.localStorage.setItem(MODE_STORAGE_KEY, mode);
  } catch {
    // Ignore: the mode just won't be remembered.
  }
};

const formatTime = (ms: number) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(totalSeconds / 60)}:${String(totalSeconds % 60).padStart(2, "0")}`;
};

export const WordHunt = () => {
  const dispatch = useContext(GlobalDispatchContext);
  const { hasInteractiveParams } = useContext(GlobalStateContext);

  const [phase, setPhase] = useState<Phase>("loading");
  const [mode, setMode] = useState<WordHuntMode>(loadSavedMode);
  const [modes, setModes] = useState<Record<WordHuntMode, WordHuntModeStatus> | null>(null);
  const [board, setBoard] = useState<WordHuntBoard | null>(null);
  const [game, setGame] = useState<WordHuntGame | null>(null);
  const [wordOfTheDay, setWordOfTheDay] = useState<WordHuntWordOfTheDay | null>(null);
  const [currentWord, setCurrentWord] = useState("");
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [remainingMs, setRemainingMs] = useState(0);
  const [timeAnnouncement, setTimeAnnouncement] = useState("");
  const [isStarting, setIsStarting] = useState(false);
  const [showExitModal, setShowExitModal] = useState(false);
  const [tab, setTab] = useState<WordHuntTab>("play");
  const [newBadges, setNewBadges] = useState<string[]>([]);
  // The Badges tab's list: loaded with the page and updated when a game ends
  const [badges, setBadges] = useState<WordHuntBadge[] | null>(null);
  // Confetti plays when a game finishes on this screen, not every time a player reopens today's results.
  const [justFinished, setJustFinished] = useState(false);
  const [leaderboardVersion, setLeaderboardVersion] = useState(0);
  // Shown on the start screen after leaving a game before finding any words (that game didn't count).
  const [startNotice, setStartNotice] = useState("");

  // Difference between the server clock and this device's clock, so the timer matches the server.
  const clockOffsetRef = useRef(0);
  // Words still being saved. Words are sent in parallel; ending the game waits for these first.
  const pendingSubmitsRef = useRef(new Set<Promise<void>>());
  // Today's words and points, so results can be shown before the server answers (the server still checks every word).
  const validWordsRef = useRef<Record<string, number> | null>(null);
  const gameRef = useRef<WordHuntGame | null>(null);
  const isEndingRef = useRef(false);
  const announcedRef = useRef(new Set<number>());
  // Each mode's latest state from the server, so switching modes on the start screen needs no request.
  const modeStatesRef = useRef<Partial<Record<WordHuntMode, WordHuntGameStateResponse>>>({});

  /** Shows one mode's board and game. */
  const showModeState = useCallback((data: WordHuntGameStateResponse) => {
    gameRef.current = data.game;
    setGame(data.game);
    setBoard(data.board);
    validWordsRef.current = data.validWords ?? null;
    // The server only includes the word of the day once the game has ended.
    if (data.wordOfTheDay) setWordOfTheDay(data.wordOfTheDay);
    if (data.modes) setModes(data.modes);
    if (data.mode) setMode(data.mode);
  }, []);

  /** A mode's state just sent by the server: syncs the clock, remembers it for that mode, and shows it. */
  const applyGameState = useCallback(
    (data: WordHuntGameStateResponse) => {
      clockOffsetRef.current = data.serverTime - Date.now();
      if (data.mode) modeStatesRef.current[data.mode] = data;
      showModeState(data);
    },
    [showModeState],
  );

  /**
   * Every mode's state (page load, or an admin reset, which keeps the badges). Returns the state for `openMode`,
   * which is now showing.
   */
  const applyPageState = (page: WordHuntPageState | Omit<WordHuntPageState, "badges">, openMode: WordHuntMode) => {
    clockOffsetRef.current = page.serverTime - Date.now();
    modeStatesRef.current = { ...page.byMode };
    setModes(page.modes);
    if ("badges" in page) setBadges(page.badges);
    showModeState(page.byMode[openMode]);
    return page.byMode[openMode];
  };

  /**
   * Admin reset: today's games were deleted, so the start screen (shown when the admin leaves the admin view) is as
   * if the player hadn't played.
   */
  const handlePlayReset = (page: Omit<WordHuntPageState, "badges">) => {
    applyPageState(page, "classic");
    saveMode("classic");
    setWordOfTheDay(null);
    setNewBadges([]);
    setJustFinished(false);
    setFeedback(null);
    setStartNotice("");
    setTab("play");
    setPhase("start");
    setLeaderboardVersion((version) => version + 1);
  };

  /**
   * Adds, removes, or rescores a found word on this device's copy of the game (the score follows the found words).
   * In golden mode the streak can be updated at the same time.
   */
  const updateFoundWords = (
    change: (foundWords: WordHuntGame["foundWords"]) => WordHuntGame["foundWords"],
    goldenStreak?: number,
  ) => {
    const current = gameRef.current;
    if (!current) return;
    const foundWords = change(current.foundWords);
    const next = {
      ...current,
      foundWords,
      score: foundWords.reduce((total, { points }) => total + points, 0),
      ...(goldenStreak !== undefined && { goldenStreak }),
    };
    gameRef.current = next;
    setGame(next);
  };

  const showFeedback = (type: "success" | "error", text: string) => setFeedback({ type, text, id: Date.now() });

  useEffect(() => {
    if (!hasInteractiveParams) return;
    (async () => {
      try {
        // One request loads every mode, so switching modes later needs no request.
        // Topia adds ?forceRefreshInventory=true to the iframe URL after uploading new badge items.
        const forceRefreshInventory = new URLSearchParams(window.location.search).get("forceRefreshInventory");
        const response = await backendAPI.get("/game-state", {
          params: { game: "wordhunt", ...(forceRefreshInventory === "true" && { forceRefreshInventory }) },
        });
        const page = response.data.data as WordHuntPageState;
        // World admins get the admin gear (PageContainer) with testing tools. The server re-checks every action.
        setGameState(dispatch, { isAdmin: page.isAdmin });
        // A game in progress in either mode (e.g. the drawer was closed mid-game) is resumed first.
        const inProgress = (Object.keys(page.modes) as WordHuntMode[]).find((m) => page.modes[m] === "in_progress");
        const data = applyPageState(page, inProgress ?? mode);

        const isInProgress = data.game && !data.game.endedAt && data.game.endsAt > data.serverTime;
        // One game per mode per day: once both modes are played, go straight to the results; otherwise show the
        // start screen so the player can pick the mode they haven't played yet.
        const allPlayed = Object.values(page.modes).every((status) => status === "finished");
        setPhase(isInProgress ? "playing" : allPlayed && isFinishedToday(data) ? "results" : "start");
      } catch (error) {
        setErrorMessage(dispatch, error as ErrorType);
        setPhase("start");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasInteractiveParams]);

  /** Start screen: switch modes and show that mode's board and game (already loaded with the page). */
  const handleModeChange = (nextMode: WordHuntMode) => {
    if (nextMode === mode) return;
    setStartNotice("");
    setMode(nextMode);
    saveMode(nextMode);
    setWordOfTheDay(null);
    const saved = modeStatesRef.current[nextMode];
    if (saved) showModeState(saved);
  };

  const viewResults = () => {
    setJustFinished(false);
    setTab("play");
    setPhase("results");
  };

  const backToModes = () => {
    setJustFinished(false);
    setNewBadges([]);
    setTab("play");
    setPhase("start");
  };

  const startGame = async () => {
    setIsStarting(true);
    try {
      const response = await backendAPI.post("/wordhunt/start", undefined, { params: { mode } });
      const data = response.data.data as WordHuntGameStateResponse;
      applyGameState(data);
      setTab("play");
      // The server returns today's finished game instead of a new one if the player has already played.
      if (isFinishedToday(data)) {
        setPhase("results");
        return;
      }
      isEndingRef.current = false;
      announcedRef.current = new Set();
      setStartNotice("");
      setNewBadges([]);
      setFeedback(null);
      setCurrentWord("");
      setTimeAnnouncement("");
      setPhase("playing");
    } catch (error) {
      setErrorMessage(dispatch, error as ErrorType);
    } finally {
      setIsStarting(false);
    }
  };

  const endGame = useCallback(async () => {
    if (isEndingRef.current || !gameRef.current) return;
    isEndingRef.current = true;
    setShowExitModal(false);
    setPhase("ending");

    // Let any words still being saved finish before the game is closed out.
    await Promise.allSettled([...pendingSubmitsRef.current]);
    try {
      const response = await backendAPI.post(
        "/wordhunt/end",
        { gameId: gameRef.current.gameId },
        { params: { mode: gameRef.current.mode ?? "classic" } },
      );
      applyGameState(response.data.data);
      const ended = response.data.data as WordHuntGameStateResponse;
      // Leaving before finding any words deletes the game, so the player is back at the start and can play again.
      if (!ended.game) {
        isEndingRef.current = false;
        setTab("play");
        setStartNotice("No words found, so that game didn't count. You can start again whenever you're ready.");
        setPhase("start");
        return;
      }
      setNewBadges(ended.newBadges ?? []);
      if (ended.badges) setBadges((current) => mergeBadges(current, ended.badges!));
    } catch (error) {
      setErrorMessage(dispatch, error as ErrorType);
    }
    setTab("play");
    setJustFinished(true);
    setPhase("results");
  }, [dispatch, applyGameState]);

  // Countdown timer
  useEffect(() => {
    if (phase !== "playing" || !game) return;

    const tick = () => {
      const remaining = game.endsAt - (Date.now() + clockOffsetRef.current);
      setRemainingMs(remaining);

      const seconds = Math.ceil(remaining / 1000);
      const announcement = TIME_ANNOUNCEMENTS_SECONDS.find(
        (threshold) => seconds <= threshold && !announcedRef.current.has(threshold),
      );
      if (announcement && seconds > 0) {
        TIME_ANNOUNCEMENTS_SECONDS.filter((t) => t >= announcement).forEach((t) => announcedRef.current.add(t));
        setTimeAnnouncement(`${announcement} seconds left`);
      }

      if (remaining <= 0) endGame();
    };

    tick();
    const interval = setInterval(tick, 250);
    return () => clearInterval(interval);
  }, [phase, game?.gameId, game?.endsAt, endGame]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePathChange = useCallback(
    (path: number[]) => {
      if (!board) return;
      setCurrentWord(path.map((index) => board.tiles[index]).join(""));
    },
    [board],
  );

  const handleSubmitPath = (path: number[]) => {
    if (!board || !gameRef.current || isEndingRef.current) return;
    const word = path
      .map((index) => board.tiles[index])
      .join("")
      .toLowerCase();
    if (word.length < MIN_WORD_LENGTH) {
      showFeedback("error", FEEDBACK_MESSAGES.too_short);
      return;
    }
    if (gameRef.current.foundWords.some((found) => found.word === word)) {
      showFeedback("error", FEEDBACK_MESSAGES.already_found);
      return;
    }

    // With today's word list, the result is shown right away; otherwise it waits for the server.
    const validWords = validWordsRef.current;
    if (validWords && !(word in validWords)) {
      showFeedback("error", FEEDBACK_MESSAGES.not_a_word);
      return;
    }
    const currentGame = gameRef.current;
    const gameMode = currentGame.mode ?? "classic";
    const showSuccess = (points: number, multiplier = 1) =>
      showFeedback(
        "success",
        multiplier > 1
          ? `★ GOLDEN! ${word.toUpperCase()} ×${multiplier} +${points.toLocaleString()} points!`
          : `${word.toUpperCase()} +${points.toLocaleString()} points!`,
      );
    const isOptimistic = !!validWords;
    const previousStreak = currentGame.goldenStreak ?? 0;
    let optimisticPoints = 0;
    if (isOptimistic) {
      if (gameMode === "golden") {
        // Same shared rules the server uses, so this almost always matches its answer.
        const scored = scoreGoldenWord(word, validWords[word], currentGame.board.goldenLetter, previousStreak);
        optimisticPoints = scored.points;
        updateFoundWords((foundWords) => [...foundWords, { word, points: scored.points }], scored.streak);
        showSuccess(scored.points, scored.multiplier);
      } else {
        optimisticPoints = validWords[word];
        updateFoundWords((foundWords) => [...foundWords, { word, points: optimisticPoints }]);
        showSuccess(optimisticPoints);
      }
    }

    const gameId = currentGame.gameId;
    const undoWord = () =>
      updateFoundWords(
        (foundWords) => foundWords.filter((found) => found.word !== word),
        gameMode === "golden" ? previousStreak : undefined,
      );
    const submit = (async () => {
      try {
        const response = await backendAPI.post(
          "/wordhunt/submit-word",
          { gameId, path },
          { params: { mode: gameMode } },
        );
        const data = response.data.data as WordHuntSubmitWordResponse;
        clockOffsetRef.current = data.serverTime - Date.now();
        if (gameRef.current?.gameId !== gameId) return;

        if (data.result === "valid") {
          if (!isOptimistic) {
            updateFoundWords(
              (foundWords) => [...foundWords, { word: data.word, points: data.points }],
              data.goldenStreak,
            );
            showSuccess(data.points, data.multiplier);
          } else if (data.points !== optimisticPoints) {
            // Rare (e.g. words sent so fast the server saw them in a different order): use the server's points.
            updateFoundWords(
              (foundWords) =>
                foundWords.map((found) => (found.word === word ? { ...found, points: data.points } : found)),
              data.goldenStreak,
            );
          }
        } else if (data.result !== "already_found" || !isOptimistic) {
          // The server disagreed (rare): take the word back and say why.
          if (isOptimistic) undoWord();
          showFeedback("error", FEEDBACK_MESSAGES[data.result]);
          if (data.result === "game_over") endGame();
        }
      } catch (error) {
        if (isOptimistic) {
          undoWord();
          showFeedback("error", `Couldn't save ${word.toUpperCase()}. Try it again.`);
        }
        setErrorMessage(dispatch, error as ErrorType);
      }
    })();
    pendingSubmitsRef.current.add(submit);
    submit.finally(() => pendingSubmitsRef.current.delete(submit));
  };

  const isInGame = phase === "playing" || phase === "ending";
  // Golden mode gets its own warm gold look (see wordhunt.css).
  const appClass = `wh-app ${mode === "golden" ? "wh-app--golden" : ""}`;

  let content;
  if (phase === "loading") {
    content = null;
  } else if (phase === "start" || !board) {
    content = (
      <main className={appClass}>
        <WordHuntTabs active={tab} onChange={setTab} />
        <div id="wh-tabpanel" role="tabpanel" aria-labelledby={`wh-tab-${tab}`}>
          {tab === "play" ? (
            <WordHuntStart
              notice={startNotice}
              mode={mode}
              onModeChange={handleModeChange}
              board={board}
              modes={modes}
              isStarting={isStarting}
              onStart={startGame}
              onViewResults={viewResults}
              leaderboardRefreshKey={String(leaderboardVersion)}
            />
          ) : (
            <WordHuntBadges badges={badges} />
          )}
        </div>
      </main>
    );
  } else if (phase === "results" && game) {
    content = (
      <main className={`${appClass} relative`}>
        {justFinished && <Confetti />}
        <WordHuntTabs active={tab} onChange={setTab} playLabel="Results" />
        <div id="wh-tabpanel" role="tabpanel" aria-labelledby={`wh-tab-${tab}`}>
          {tab === "play" ? (
            <>
              {newBadges.length > 0 && (
                <div className="dc-panel mb-4" role="status">
                  <h2 className="h4">
                    {newBadges.length === 1 ? "New badge earned!" : `${newBadges.length} new badges earned!`}
                  </h2>
                  <ul className="wh-new-badges p2">
                    {newBadges.map((name) => (
                      <li key={name}>{name}</li>
                    ))}
                  </ul>
                  <button type="button" className="btn dc-btn dc-btn--outline mt-2" onClick={() => setTab("badges")}>
                    See my badges
                  </button>
                </div>
              )}
              <WordHuntResults
                game={game}
                wordOfTheDay={wordOfTheDay}
                leaderboardRefreshKey={String(leaderboardVersion)}
                onBackToModes={backToModes}
              />
            </>
          ) : (
            <WordHuntBadges badges={badges} />
          )}
        </div>
      </main>
    );
  } else {
    const isLowTime = remainingMs <= 10_000;
    content = (
      <main className={appClass}>
        <h1 className="sr-only">{game?.mode === "golden" ? "Word Hunt: Golden Letter" : "Word Hunt"}</h1>
        <div className="wh-header">
          <button
            type="button"
            className="btn dc-btn dc-btn--outline dc-btn--small"
            onClick={() => setShowExitModal(true)}
            disabled={phase !== "playing"}
          >
            Exit
          </button>
          <p className={`wh-timer ${isLowTime ? "wh-timer--low" : ""}`} role="timer" aria-label="Time remaining">
            {formatTime(remainingMs)}
          </p>
        </div>
        <p className="sr-only" role="status">
          {timeAnnouncement}
        </p>

        <div className="dc-panel wh-score">
          <span>Total Points:</span>
          <span className="wh-score-value">{String(game?.score ?? 0).padStart(4, "0")}</span>
        </div>

        {game?.mode === "golden" && <WordHuntGoldenStatus game={game} />}

        <WordHuntGrid
          tiles={game?.board.tiles ?? board.tiles}
          size={game?.board.size ?? board.size}
          goldenLetter={game?.board.goldenLetter}
          disabled={phase !== "playing"}
          onPathChange={handlePathChange}
          onSubmitPath={handleSubmitPath}
          onHint={(message) => showFeedback("error", message)}
        />

        <div className="dc-panel wh-word" aria-live="off">
          {currentWord ? (
            <p className="wh-word-text">{currentWord.toUpperCase()}</p>
          ) : (
            <p className="wh-word-hint">
              {phase === "ending" ? "Adding up your points…" : "Connect letters to make a word"}
            </p>
          )}
        </div>

        <p className={`wh-feedback ${feedback ? `wh-feedback--${feedback.type}` : ""}`} role="status">
          {feedback && (
            <span key={feedback.id} className={`inline-block ${feedback.type === "success" ? "wh-pop" : ""}`}>
              <span aria-hidden="true">{feedback.type === "success" ? "✓ " : "✗ "}</span>
              {feedback.text}
            </span>
          )}
        </p>

        {showExitModal && (
          <WordHuntExitModal
            hasWords={(game?.foundWords.length ?? 0) > 0}
            onConfirm={endGame}
            onClose={() => setShowExitModal(false)}
          />
        )}
      </main>
    );
  }

  return (
    <PageContainer
      game="wordhunt"
      isLoading={phase === "loading"}
      headerText={GAMES.wordhunt.name}
      // The logo is left off during a game so the board has room; the game has its own screen reader heading.
      headerImage={isInGame ? undefined : GAMES.wordhunt.logo}
      adminContent={
        <WordHuntAdmin
          canResetPlay={!isInGame}
          onLeaderboardCleared={() => setLeaderboardVersion((version) => version + 1)}
          onPlayReset={handlePlayReset}
        />
      }
    >
      {content}
    </PageContainer>
  );
};

export default WordHunt;
