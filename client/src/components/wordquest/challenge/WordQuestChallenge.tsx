import { useCallback, useEffect, useRef, useState } from "react";
import { ErrorType } from "@/context/types";
import { backendAPI, getErrorMessage } from "@/utils";
import type {
  BadgeData,
  ChallengeGameState,
  ChallengeMode,
  WordQuestGameState,
} from "@shared/wordquest/WordQuestTypes";
import { SavedChallenge, toSavedChallenge } from "@/utils/wordquest/challengeState";
import { WordQuestBoard } from "../WordQuestBoard";
import { WordQuestChallengeLeaderboardModal } from "./WordQuestChallengeLeaderboardModal";
import { WordQuestBackButton } from "../WordQuestBackButton";

const TITLES: Record<ChallengeMode, string> = { timed: "Timed", oneshot: "One Shot" };
const WARNING_SECONDS = [60, 30, 10];

const formatTime = (ms: number) => {
  const total = Math.ceil(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

interface Props {
  mode: ChallengeMode;
  // This mode's state, loaded with the page (or saved by this screen last time it was open)
  saved: SavedChallenge;
  // Called with every new state from the server, so the page keeps it for the results popup and the next visit
  onChange: (saved: SavedChallenge) => void;
  // Called with the player's latest badges if a run ended while this screen was open
  onBack: (badgeData?: BadgeData) => void;
}

export const WordQuestChallenge = ({ mode, saved, onChange, onBack }: Props) => {
  const [state, setState] = useState<ChallengeGameState>(saved.state);
  const [currentGuess, setCurrentGuess] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [clockOffset, setClockOffset] = useState(saved.clockOffset);
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const announced = useRef<Set<number>>(new Set());
  const prevStatus = useRef<string | null>(null);
  const busy = useRef(false);
  // The server sends badges in the response that ends a run; kept so the modes screen can show them on the way back
  const latestBadges = useRef<BadgeData | undefined>(undefined);
  // Latest callback, so applyState (and the timer that uses it) doesn't restart on every parent render
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const applyState = useCallback((next: ChallengeGameState) => {
    const nextSaved = toSavedChallenge(next);
    setState(next);
    setClockOffset(nextSaved.clockOffset);
    if (next.badges && next.visitorInventory) {
      latestBadges.current = { badges: next.badges, visitorInventory: next.visitorInventory };
    }
    onChangeRef.current(nextSaved);
  }, []);

  // Only needed when a timed run's clock reaches zero: the server decides whether the run is over.
  const checkTimeout = useCallback(async () => {
    try {
      const response = await backendAPI.get("/game-state", { params: { game: "wordquest", mode } });
      applyState(response.data.data);
    } catch (err) {
      setError(getErrorMessage(err as ErrorType, "Failed to load."));
    }
  }, [mode, applyState]);

  // Open the popup when a run has just ended (not when loading one that already ended)
  useEffect(() => {
    const status = state?.status ?? null;
    if (prevStatus.current === "playing" && status && status !== "playing" && status !== "notStarted") {
      setShowLeaderboard(true);
    }
    prevStatus.current = status;
  }, [state?.status]);

  const handleStart = async () => {
    if (busy.current) return;
    busy.current = true;
    setIsBusy(true);
    try {
      const response = await backendAPI.post("/wordquest/challenge/start", { mode });
      applyState(response.data.data);
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err as ErrorType, "Could not start."));
    } finally {
      busy.current = false;
      setIsBusy(false);
    }
  };

  const handleSubmitGuess = useCallback(async () => {
    if (!state || busy.current) return;
    busy.current = true;
    setIsBusy(true);
    try {
      const response = await backendAPI.post("/wordquest/challenge/guess", { mode, guess: currentGuess });
      applyState(response.data.data);
      setCurrentGuess("");
      setError(null);
    } catch (err) {
      setError(getErrorMessage(err as ErrorType, "Something went wrong."));
    } finally {
      busy.current = false;
      setIsBusy(false);
    }
  }, [state, mode, currentGuess, applyState]);

  // Error messages fade out on their own
  useEffect(() => {
    if (!error || !state) return;
    const timer = setTimeout(() => setError(null), 2500);
    return () => clearTimeout(timer);
  }, [error, state]);

  // Leaving mid-run forfeits it, so ask first. Before Start or after the end, just go back.
  const handleBack = () => {
    if (state?.status === "playing") setConfirmLeave(true);
    else onBack(latestBadges.current);
  };

  const handleForfeit = async () => {
    if (busy.current) return;
    busy.current = true;
    setIsBusy(true);
    try {
      const response = await backendAPI.post("/wordquest/challenge/forfeit", { mode });
      applyState(response.data.data);
      onBack(latestBadges.current);
    } catch (err) {
      setConfirmLeave(false);
      setError(getErrorMessage(err as ErrorType, "Could not leave."));
    } finally {
      busy.current = false;
      setIsBusy(false);
    }
  };

  // Countdown for timed mode. When it reaches zero, ask the server, which decides.
  useEffect(() => {
    if (!state || state.status !== "playing" || state.endsAt === null) {
      setRemainingMs(null);
      return;
    }
    const endsAt = state.endsAt;
    const tick = () => {
      const left = endsAt - (Date.now() + clockOffset);
      setRemainingMs(Math.max(0, left));

      // Announce each warning once; if we load past several, announce only the smallest
      const crossed = WARNING_SECONDS.filter((s) => left <= s * 1000 && !announced.current.has(s));
      if (crossed.length) {
        crossed.forEach((s) => announced.current.add(s));
        setAnnouncement(`${Math.min(...crossed)} seconds left`);
      }

      if (left < -300) {
        clearInterval(id);
        checkTimeout();
      }
    };
    const id = setInterval(tick, 250);
    tick();
    return () => clearInterval(id);
  }, [state, clockOffset, checkTimeout]);

  // Type on the physical keyboard (paused while a popup is open)
  useEffect(() => {
    if (!state || state.status !== "playing" || showLeaderboard || confirmLeave) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === "Enter") {
        if ((e.target as HTMLElement)?.tagName === "BUTTON") return;
        if (currentGuess.length === state.wordLength) handleSubmitGuess();
      } else if (e.key === "Backspace") {
        setCurrentGuess((g) => g.slice(0, -1));
      } else if (/^[a-zA-Z]$/.test(e.key)) {
        setCurrentGuess((g) => (g.length < state.wordLength ? g + e.key.toUpperCase() : g));
      } else {
        return;
      }
      if (error) setError(null);
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [state, currentGuess, error, showLeaderboard, confirmLeave, handleSubmitGuess]);

  const title = TITLES[mode];
  const isOver = !!state && state.status !== "playing" && state.status !== "notStarted";

  const resultHeading = () => {
    if (!state) return "";
    if (state.status === "timeout") return "Time's up";
    if (state.status === "failed") return "Run over";
    return state.score?.wordsSolved === state.wordCount ? "All words solved!" : "Run complete";
  };

  const wordLabel = (i: number) => {
    if (!state) return "";
    if (state.solved[i]) return "Solved";
    if (i > state.wordIndex) return "Not reached";
    if (i === state.wordIndex && state.status === "timeout") return "Out of time";
    return "Missed";
  };

  return (
    <div className="flex flex-col items-center gap-4 w-full">
      <div className="wq-challenge-header">
        <h2 className="h4">{title}</h2>
      </div>

      {state?.status === "notStarted" && (
        <div className="wq-intro-card">
          <p className="p2 wq-intro-lead">
            {mode === "timed"
              ? `Solve ${state.wordCount} words in 3 minutes. The clock starts when you press Start.`
              : `Solve ${state.wordCount} words in a row. Miss one and the run is over. Fewer guesses is a better score.`}
          </p>
          <p className="p3 wq-intro-note">You get one attempt per day.</p>
          <p className="p3 wq-intro-note">Leaving with the Back button ends your run.</p>
          {error && <p className="p3 wq-error-chip">{error}</p>}
          <button type="button" className="btn wq-guess-btn" onClick={handleStart} disabled={isBusy}>
            Start
          </button>
        </div>
      )}

      {state && state.status !== "notStarted" && (
        <>
          <div className="wq-progress">
            <p className="p3 sr-only" aria-live="polite">
              {state.status === "playing" ? `Word ${state.wordIndex + 1} of ${state.wordCount}` : resultHeading()}
            </p>
            <ol className="wq-progress-list" aria-label="Progress">
              {Array.from({ length: state.wordCount }, (_, i) => (
                <li
                  key={i}
                  className={
                    state.solved[i]
                      ? "wq-progress-item is-solved"
                      : i === state.wordIndex && state.status === "playing"
                        ? "wq-progress-item is-current"
                        : "wq-progress-item"
                  }
                >
                  <span className="sr-only">{`Word ${i + 1}: ${
                    state.status === "playing" && i === state.wordIndex ? "current" : wordLabel(i)
                  }`}</span>
                  <span aria-hidden="true">{i + 1}</span>
                </li>
              ))}
            </ol>

            {remainingMs !== null && (
              <>
                <p className="wq-timer" role="timer" aria-live="off">
                  <span className="sr-only">Time left: </span>
                  {formatTime(remainingMs)}
                </p>
                <p className="sr-only" aria-live="polite">
                  {announcement}
                </p>
              </>
            )}
          </div>

          <div className="wq-board-wrap">
            <WordQuestBoard
              gameState={
                {
                  guesses: state.guesses,
                  status: "playing",
                  maxGuesses: state.maxGuesses,
                  wordLength: state.wordLength,
                } as WordQuestGameState
              }
              currentGuess={state.status === "playing" ? currentGuess : ""}
            />
            <div className="wq-message" role="alert">
              {error && <p className="p3 wq-error-chip">{error}</p>}
            </div>
          </div>

          {state.status === "playing" && (
            <div className="flex flex-col items-center gap-2">
              <p className="p3 sr-only" aria-live="polite">
                Current guess: {currentGuess || "empty"}
              </p>
              <p className="p3">Type your guess, then press Enter.</p>
              <button
                type="button"
                className="btn wq-guess-btn"
                disabled={currentGuess.length !== state.wordLength || isBusy}
                onClick={handleSubmitGuess}
              >
                Guess
              </button>
            </div>
          )}
        </>
      )}

      <button type="button" className="btn wq-stats-btn" onClick={() => setShowLeaderboard(true)}>
        <svg className="wq-stats-icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          <rect x="3" y="12" width="4" height="9" rx="1" fill="currentColor" />
          <rect x="10" y="4" width="4" height="17" rx="1" fill="currentColor" />
          <rect x="17" y="9" width="4" height="12" rx="1" fill="currentColor" />
        </svg>
        {isOver ? "Results" : "Leaderboard"}
      </button>

      <div style={{ display: "flex", justifyContent: "center", width: "100%" }}>
        <WordQuestBackButton onClick={handleBack} />
      </div>

      {confirmLeave && (
        <div className="wq-confirm-overlay" role="alertdialog" aria-modal="true" aria-labelledby="wq-leave-title">
          <div className="wq-confirm-card">
            <h3 id="wq-leave-title" className="h4">
              Leave this run?
            </h3>
            <p className="p3">
              Your run will end now and you can't start it again today.
              {mode === "timed" ? " Your time is still counting down while you decide." : ""}
            </p>
            <div className="wq-confirm-actions">
              <button
                type="button"
                className="btn wq-guess-btn"
                onClick={() => setConfirmLeave(false)}
                disabled={isBusy}
              >
                Keep playing
              </button>
              <button type="button" className="btn btn-outline" onClick={handleForfeit} disabled={isBusy}>
                Leave and end run
              </button>
            </div>
          </div>
        </div>
      )}

      {showLeaderboard && (
        <WordQuestChallengeLeaderboardModal
          mode={mode}
          refreshKey={state?.status ?? "none"}
          state={state}
          resultHeading={resultHeading()}
          wordLabel={wordLabel}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
    </div>
  );
};
