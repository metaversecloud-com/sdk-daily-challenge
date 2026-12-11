import { useCallback, useContext, useEffect, useRef, useState } from "react";

import { PageContainer } from "@/components";
import { GlobalDispatchContext, GlobalStateContext } from "@/context/GlobalContext";
import { backendAPI, getErrorMessage, setGameState } from "@/utils";
import { ErrorType } from "@/context/types";
import { BadgeData, ChallengeMode, WordQuestGameState, WordQuestPageState } from "@shared/wordquest/WordQuestTypes";
import { WordQuestAnswerAdmin } from "@/components/wordquest/WordQuestAnswerAdmin";
import { WordQuestBoard } from "@/components/wordquest/WordQuestBoard";
import { WordQuestStatsModal } from "@/components/wordquest/stats/WordQuestStatsModal";
import { WordQuestModes, WordQuestMode } from "@/components/wordquest/WordQuestModes";
import { WordQuestChallenge } from "@/components/wordquest/challenge/WordQuestChallenge";
import { SavedChallenge, toSavedChallenge } from "@/utils/wordquest/challengeState";
import { WordQuestModeResults } from "@/components/wordquest/challenge/WordQuestModeResults";
import { WordQuestBackButton } from "@/components/wordquest/WordQuestBackButton";
import { loadAnswerList } from "@/utils/wordquest/answerListCache";
import { GAMES } from "@/utils/games";

const toSavedChallenges = (states: WordQuestPageState["challenges"]) =>
  Object.fromEntries(
    Object.entries(states).map(([challengeMode, state]) => [challengeMode, toSavedChallenge(state)]),
  ) as Record<ChallengeMode, SavedChallenge>;

export const WordQuest = () => {
  const dispatch = useContext(GlobalDispatchContext);
  const { hasInteractiveParams } = useContext(GlobalStateContext);

  const [gameState, setGameStateLocal] = useState<WordQuestGameState | null>(null);
  // Each challenge's latest state (loaded with the page), so opening a mode or its results needs no request
  const [challenges, setChallenges] = useState<Partial<Record<ChallengeMode, SavedChallenge>>>({});
  const [currentGuess, setCurrentGuess] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showStats, setShowStats] = useState(false);
  const [mode, setMode] = useState<WordQuestMode | null>(null);
  const [resultsMode, setResultsMode] = useState<"timed" | "oneshot" | null>(null);
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (hasInteractiveParams) {
      backendAPI
        .get("/game-state", { params: { game: "wordquest" } })
        .then((response) => {
          const { challenges: loadedChallenges, ...daily } = response.data.data as WordQuestPageState;
          setGameStateLocal(daily);
          setChallenges(toSavedChallenges(loadedChallenges));
          // Makes PageContainer show the admin gear button
          setGameState(dispatch, { isAdmin: !!daily.isAdmin });
          // Warm the cache so the admin panel opens instantly
          if (daily.isAdmin) loadAnswerList().catch(() => {});
        })
        .catch((err) => setError(getErrorMessage(err as ErrorType, "Failed to load.")))
        .finally(() => setIsLoading(false));
    }
  }, [dispatch, hasInteractiveParams]);

  const handleSubmitGuess = useCallback(async () => {
    if (!gameState || submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    try {
      const response = await backendAPI.post("/wordquest/guess", { guess: currentGuess });
      const next: WordQuestGameState = response.data.data;
      // Merged so isAdmin and the badges list are kept (the guess that ends the game also sends the new badges)
      setGameStateLocal((g) => (g ? { ...g, ...next } : next));
      setCurrentGuess("");
      setError(null);
      // Open stats automatically when the game just ended
      if (next.status !== "playing") setShowStats(true);
    } catch (err) {
      setError(getErrorMessage(err as ErrorType, "Something went wrong."));
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  }, [gameState, currentGuess]);

  // Type on the physical keyboard; the letters show on the board (daily game only)
  useEffect(() => {
    if (mode !== "classic" || !gameState || gameState.status !== "playing" || showStats) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Enter") {
        // If a button has focus, let its own click handle Enter so it doesn't submit twice
        if ((e.target as HTMLElement)?.tagName === "BUTTON") return;
        if (currentGuess.length === gameState.wordLength) handleSubmitGuess();
      } else if (e.key === "Backspace") {
        setCurrentGuess((g) => g.slice(0, -1));
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        setCurrentGuess((g) => (g.length < gameState.wordLength ? g + e.key.toUpperCase() : g));
      } else {
        return;
      }
      if (error) setError(null);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [mode, gameState, currentGuess, showStats, error, handleSubmitGuess]);

  // Errors fade out on their own after a moment
  useEffect(() => {
    if (!error || !gameState) return;
    const timer = setTimeout(() => setError(null), 2500);
    return () => clearTimeout(timer);
  }, [error, gameState]);

  // Shows badges the server sent back after a game or run ended
  const applyBadges = (badgeData?: BadgeData) => {
    if (!badgeData) return;
    setGameStateLocal((g) => (g ? { ...g, ...badgeData } : g));
  };

  const handleReset = async () => {
    try {
      const response = await backendAPI.post("/wordquest/reset");
      const { challenges: clearedChallenges, ...daily } = response.data.data as WordQuestPageState;
      // targetWord is dropped: the fresh puzzle hasn't been played yet
      setGameStateLocal((g) => (g ? { ...g, targetWord: undefined, ...daily } : daily));
      // Today's runs were cleared too
      setChallenges(toSavedChallenges(clearedChallenges));
      setCurrentGuess("");
      setError(null);
      setShowStats(false);
    } catch (err) {
      setError(getErrorMessage(err as ErrorType, "Reset failed."));
    }
  };

  const handleResults = (m: WordQuestMode) => {
    if (m === "classic") setShowStats(true);
    else setResultsMode(m);
  };

  const backToModes = (badgeData?: BadgeData) => {
    setCurrentGuess("");
    setError(null);
    setShowStats(false);
    setMode(null);
    applyBadges(badgeData);
  };

  return (
    <PageContainer
      game="wordquest"
      isLoading={isLoading}
      headerText={GAMES.wordquest.name}
      headerImage={GAMES.wordquest.logo}
      adminContent={<WordQuestAnswerAdmin />}
    >
      {error && !gameState && (
        <p className="p3 wq-error" role="alert">
          {error}
        </p>
      )}

      {gameState && mode === null && (
        <WordQuestModes
          onSelect={setMode}
          onResults={handleResults}
          badges={gameState.badges}
          ownedBadges={gameState.visitorInventory?.badges}
        />
      )}

      {(mode === "timed" || mode === "oneshot") && challenges[mode] && (
        <WordQuestChallenge
          key={mode}
          mode={mode}
          saved={challenges[mode]}
          onChange={(saved) => setChallenges((current) => ({ ...current, [mode]: saved }))}
          onBack={backToModes}
        />
      )}

      {gameState && mode === "classic" && (
        <div className="flex flex-col items-center gap-4 w-full">
          <div className="wq-board-wrap">
            <WordQuestBoard gameState={gameState} currentGuess={currentGuess} />
            <div className="wq-message" role="alert">
              {error && <p className="p3 wq-error-chip">{error}</p>}
            </div>
          </div>

          {gameState.status === "playing" && (
            <div className="flex flex-col items-center gap-2">
              <p className="p3 sr-only" aria-live="polite">
                Current guess: {currentGuess || "empty"}
              </p>
              <p className="p3">Type your guess, then press Enter.</p>
              <button
                type="button"
                className="btn wq-guess-btn"
                disabled={currentGuess.length !== gameState.wordLength || isSubmitting}
                onClick={handleSubmitGuess}
              >
                Guess
              </button>
            </div>
          )}

          <button type="button" className="btn wq-stats-btn" onClick={() => setShowStats(true)}>
            <svg
              className="wq-stats-icon"
              viewBox="0 0 24 24"
              width="18"
              height="18"
              aria-hidden="true"
              focusable="false"
            >
              <rect x="3" y="12" width="4" height="9" rx="1" fill="currentColor" />
              <rect x="10" y="4" width="4" height="17" rx="1" fill="currentColor" />
              <rect x="17" y="9" width="4" height="12" rx="1" fill="currentColor" />
            </svg>
            Stats
          </button>
          <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
            <WordQuestBackButton onClick={() => backToModes()} />
          </div>

          {/* Admin tool: a fresh puzzle and today's challenge runs cleared, for testing */}
          {gameState.isAdmin && (
            <button type="button" className="btn btn-outline" onClick={handleReset}>
              Reset my play
            </button>
          )}
        </div>
      )}

      {showStats && gameState && (
        <WordQuestStatsModal
          stats={gameState.stats}
          status={gameState.status}
          targetWord={gameState.targetWord}
          onClose={() => setShowStats(false)}
        />
      )}

      {resultsMode && (
        <WordQuestModeResults
          mode={resultsMode}
          state={challenges[resultsMode]?.state ?? null}
          onClose={() => setResultsMode(null)}
        />
      )}
    </PageContainer>
  );
};

export default WordQuest;
