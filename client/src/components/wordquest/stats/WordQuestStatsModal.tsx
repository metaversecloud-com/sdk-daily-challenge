import { useEffect, useRef } from "react";

import { ModalCloseButton } from "@/components/ModalCloseButton";
import { WordQuestStatsData } from "@shared/wordquest/WordQuestTypes";
import { WordQuestStats } from "./WordQuestStats";
import { WordQuestLeaderboard } from "../WordQuestLeaderboard";

interface Props {
  stats: WordQuestStatsData;
  status: "playing" | "won" | "lost";
  targetWord?: string;
  onClose: () => void;
}

export const WordQuestStatsModal = ({ stats, status, targetWord, onClose }: Props) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    // Remember what had focus so we can give it back on close
    const previouslyFocused = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
        return;
      }
      // Keep Tab inside the dialog
      if (e.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          "button, [href], input, [tabindex]:not([tabindex='-1'])",
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, [onClose]);

  return (
    <div className="wq-modal-overlay" onClick={onClose}>
      <div
        ref={panelRef}
        className="wq-modal dc-modal-closable"
        role="dialog"
        aria-modal="true"
        aria-labelledby="stats-heading"
        onClick={(e) => e.stopPropagation()}
      >
        <ModalCloseButton ref={closeRef} onClick={onClose} />
        {status === "lost" && targetWord && (
          <p className="p2 wq-result" role="status">
            Out of guesses! The word was <strong>{targetWord}</strong>.
          </p>
        )}
        {status === "won" && (
          <p className="p2 wq-result" role="status">
            You solved it! 🎉
          </p>
        )}
        <WordQuestStats stats={stats} />
        <WordQuestLeaderboard />
      </div>
    </div>
  );
};
