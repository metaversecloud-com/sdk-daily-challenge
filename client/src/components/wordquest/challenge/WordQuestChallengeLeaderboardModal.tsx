import { useEffect, useRef, useState } from "react";
import type { ChallengeGameState, ChallengeMode } from "@shared/wordquest/WordQuestTypes";
import { ModalCloseButton } from "@/components/ModalCloseButton";
import { WordQuestChallengeLeaderboard } from "./WordQuestChallengeLeaderboard";

interface Props {
  mode: ChallengeMode;
  refreshKey: string;
  state: ChallengeGameState | null;
  resultHeading: string;
  wordLabel: (i: number) => string;
  onClose: () => void;
}

export const WordQuestChallengeLeaderboardModal = ({
  mode,
  refreshKey,
  state,
  resultHeading,
  wordLabel,
  onClose,
}: Props) => {
  const hasResult = !!state?.words && !!state.score;
  const [tab, setTab] = useState<"results" | "leaderboard">(hasResult ? "results" : "leaderboard");
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const previouslyFocused = useRef<HTMLElement | null>(null);

  // Move focus into the dialog, and give it back when it closes
  useEffect(() => {
    previouslyFocused.current = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    return () => previouslyFocused.current?.focus();
  }, []);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab") return;

    const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable?.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  return (
    <div className="wq-lbmodal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="wq-lbmodal dc-modal-closable"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wq-lbmodal-title"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={onKeyDown}
      >
        <ModalCloseButton ref={closeRef} onClick={onClose} />

        {hasResult ? (
          <div className="dc-tabs" role="tablist">
            {(["results", "leaderboard"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={tab === t}
                className={tab === t ? "dc-tab dc-tab--active" : "dc-tab"}
                onClick={() => setTab(t)}
              >
                {t === "results" ? "Results" : "Leaderboard · All time"}
              </button>
            ))}
          </div>
        ) : (
          <h2 className="h4" id="wq-lbmodal-title">
            Leaderboard · All time
          </h2>
        )}

        {hasResult && tab === "results" && state?.words && state.score ? (
          <div role="tabpanel">
            <h2 className="h4" id="wq-lbmodal-title">
              {resultHeading}
            </h2>
            <p className="p3">
              {state.score.wordsSolved} of {state.wordCount} solved in {state.score.totalGuesses}{" "}
              {state.score.totalGuesses === 1 ? "guess" : "guesses"}
            </p>
            <ul className="dc-word-list">
              {state.words.map((word, i) => (
                <li key={word}>
                  <strong>{word}</strong>
                  <span>{wordLabel(i)}</span>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <WordQuestChallengeLeaderboard mode={mode} refreshKey={refreshKey} showHeading={false} />
        )}
      </div>
    </div>
  );
};
