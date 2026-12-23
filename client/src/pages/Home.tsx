import { useContext, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// context
import { GlobalDispatchContext } from "@/context/GlobalContext";
import { SET_ERROR } from "@/context/types";

// utils
import { GameId, GameInfo, GameNavState, GAMES } from "@/utils/games";

/** The game menu. Each game has its own route (see App.tsx). */
export const Home = () => {
  const dispatch = useContext(GlobalDispatchContext);
  const navigate = useNavigate();
  const location = useLocation();
  const navState = location.state as GameNavState | null;

  const playButtonRefs = useRef<Partial<Record<GameId, HTMLButtonElement | null>>>({});

  // Back from a game: return focus to that game's Play button.
  useEffect(() => {
    if (navState?.fromGame) playButtonRefs.current[navState.fromGame]?.focus();
  }, [navState]);

  const openGame = (game: GameInfo) => {
    // Errors are shared app-wide, so clear them so the menu's error doesn't show up in the game.
    dispatch?.({ type: SET_ERROR, payload: { error: "" } });
    const state: GameNavState = { fromMenu: true };
    navigate({ pathname: game.path, search: location.search }, { state });
  };

  return (
    <main className="dc-app dc-menu">
      <h1 className="dc-logo">
        <img src="/dailychallenges.png" alt="Daily Challenges Logo" />
      </h1>
      <p className="pt-2 p2 dc-subtitle">Pick a game to play.</p>
      <ul className="dc-list">
        {Object.values(GAMES).map((game) => (
          <li key={game.id} className="dc-panel dc-card">
            <img src={game.logo} alt={game.name} className="max-w-[200px] mx-auto" />
            <p className="p2">{game.description}</p>
            <button
              ref={(el) => (playButtonRefs.current[game.id] = el)}
              type="button"
              className="btn dc-btn"
              onClick={() => openGame(game)}
            >
              Play {game.name}
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
};

export default Home;
