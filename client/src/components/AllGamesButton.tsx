import { useContext, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// context
import { GlobalDispatchContext } from "@/context/GlobalContext";
import { SET_ERROR } from "@/context/types";

// utils
import { GameId, GameNavState } from "@/utils/games";

/** Returns from a game to the games menu. */
export const AllGamesButton = ({ game }: { game: GameId }) => {
  const dispatch = useContext(GlobalDispatchContext);
  const navigate = useNavigate();
  const location = useLocation();
  const navState = location.state as GameNavState | null;

  const buttonRef = useRef<HTMLButtonElement>(null);

  // Opened from the menu: move focus into the new screen so keyboard and screen reader users aren't left on a
  // button that no longer exists. Opened straight from a world asset: leave focus alone.
  useEffect(() => {
    if (navState?.fromMenu) buttonRef.current?.focus();
  }, [navState]);

  const backToMenu = () => {
    // Errors are shared app-wide, so clear them so one game's error doesn't show up on the menu or in the other game.
    dispatch?.({ type: SET_ERROR, payload: { error: "" } });
    const state: GameNavState = { fromGame: game };
    navigate({ pathname: "/", search: location.search }, { state });
  };

  return (
    <button ref={buttonRef} type="button" className="btn dc-btn dc-btn--outline dc-btn--small" onClick={backToMenu}>
      <span aria-hidden="true" className="pr-1">
        ←
      </span>
      All games
    </button>
  );
};

export default AllGamesButton;
