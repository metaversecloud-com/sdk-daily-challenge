import { useEffect, useRef, useState } from "react";

// types
import { WordHuntPageState } from "@shared/wordhunt/WordHuntTypes";
import { ErrorType } from "@/context/types";

// utils
import { backendAPI, getErrorMessage } from "@/utils";

// components
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { WordHuntAdminStats } from "./WordHuntAdminStats";

type AdminAction = "clear-leaderboard" | "reset-play";

const ACTIONS: Record<AdminAction, { title: string; confirm: string; success: string; failure: string }> = {
  "clear-leaderboard": {
    title: "Clear leaderboard?",
    confirm: "Remove every score from today's leaderboard? This can't be undone.",
    success: "Today's leaderboard was cleared.",
    failure: "Couldn't clear the leaderboard. Please try again.",
  },
  "reset-play": {
    title: "Reset my play?",
    confirm:
      "Delete your games for today (both modes) so you can play the board again? Your stats and badges are kept.",
    success: "Your games for today were reset (both modes). Go back to start a new one.",
    failure: "Couldn't reset your game. Please try again.",
  },
};

interface WordHuntAdminProps {
  /** False while a game is being played, so an admin can't reset a game they're in the middle of. */
  canResetPlay: boolean;
  onLeaderboardCleared: () => void;
  onPlayReset: (page: Omit<WordHuntPageState, "badges">) => void;
}

/**
 * Admin tools for testing Word Hunt, shown in AdminView when the admin gear is open. Only world admins see the gear,
 * and the server checks again on every action.
 */
export const WordHuntAdmin = ({ canResetPlay, onLeaderboardCleared, onPlayReset }: WordHuntAdminProps) => {
  const statsButtonRef = useRef<HTMLButtonElement>(null);
  // Set when the stats view closes, so focus returns to the "View stats" button that opened it.
  const returnFocusToStatsRef = useRef(false);

  const [pendingAction, setPendingAction] = useState<AdminAction | null>(null);
  const [showStats, setShowStats] = useState(false);
  // The action whose request is in flight; both action buttons are disabled until it finishes.
  const [busyAction, setBusyAction] = useState<AdminAction | null>(null);
  const isBusy = busyAction !== null;
  const [status, setStatus] = useState<{ text: string; isError: boolean } | null>(null);

  // The "View stats" button disappears while the stats view is open, so put focus back on it when the view closes.
  // (The stats view focuses its own heading; the confirmation modal returns focus to its opener itself.)
  useEffect(() => {
    if (!showStats && returnFocusToStatsRef.current) {
      statsButtonRef.current?.focus();
      returnFocusToStatsRef.current = false;
    }
  }, [showStats]);

  const closeStats = () => {
    returnFocusToStatsRef.current = true;
    setShowStats(false);
  };

  const runAction = async (action: AdminAction) => {
    setBusyAction(action);
    setStatus(null);
    try {
      const response = await backendAPI.post(`/wordhunt/admin/${action}`);
      setStatus({ text: ACTIONS[action].success, isError: false });
      if (action === "clear-leaderboard") onLeaderboardCleared();
      else onPlayReset(response.data.data as Omit<WordHuntPageState, "badges">);
    } catch (error) {
      setStatus({
        text: getErrorMessage(error as ErrorType, ACTIONS[action].failure),
        isError: true,
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="wh-admin">
      {showStats ? (
        <WordHuntAdminStats onBack={closeStats} />
      ) : (
        <>
          <section className="wh-admin-section" aria-labelledby="wh-admin-stats">
            <h4 className="h4" id="wh-admin-stats">
              Stats
            </h4>
            <p className="p3">Games started, completion rate, and average words and score per day.</p>
            <button ref={statsButtonRef} type="button" className="btn dc-btn" onClick={() => setShowStats(true)}>
              View stats
            </button>
          </section>

          <div className="dc-divider" />

          <section className="wh-admin-section" aria-labelledby="wh-admin-leaderboard">
            <h4 className="h4" id="wh-admin-leaderboard">
              Today's leaderboard
            </h4>
            <p className="p3">Remove every score from today's leaderboard.</p>
            <button
              type="button"
              className="btn dc-btn dc-btn-danger"
              disabled={isBusy}
              onClick={() => setPendingAction("clear-leaderboard")}
            >
              {busyAction === "clear-leaderboard" ? "Working…" : "Clear leaderboard"}
            </button>
          </section>

          <div className="dc-divider" />
          <section className="wh-admin-section" aria-labelledby="wh-admin-play">
            <h4 className="h4" id="wh-admin-play">
              Your game today
            </h4>
            <p className="p3" id="wh-admin-play-description">
              {canResetPlay
                ? "Delete your games for today so you can test the board again."
                : "Finish or exit the game you're playing before resetting it."}
            </p>
            <button
              type="button"
              className="btn dc-btn"
              aria-describedby="wh-admin-play-description"
              disabled={!canResetPlay || isBusy}
              onClick={() => setPendingAction("reset-play")}
            >
              {busyAction === "reset-play" ? "Working…" : "Reset my play"}
            </button>
          </section>
        </>
      )}

      {pendingAction && (
        <ConfirmationModal
          title={ACTIONS[pendingAction].title}
          message={ACTIONS[pendingAction].confirm}
          handleOnConfirm={() => runAction(pendingAction)}
          handleToggleShowConfirmationModal={() => setPendingAction(null)}
        />
      )}

      <p className={`p3 pt-4 wh-admin-status ${status?.isError ? "wh-feedback--error" : ""}`} role="status">
        {status?.text}
      </p>
    </div>
  );
};

export default WordHuntAdmin;
