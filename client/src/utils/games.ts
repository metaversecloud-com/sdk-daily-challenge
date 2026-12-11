export type GameId = "wordhunt" | "wordquest";

export interface GameInfo {
  id: GameId;
  name: string;
  description: string;
  /** App route for the game. A world asset can link straight to it (e.g. `{appUrl}/wordhunt`). */
  path: string;
  /** Logo shown as the game's header (served from client/public). */
  logo: string;
}

export const GAMES: Record<GameId, GameInfo> = {
  wordhunt: {
    id: "wordhunt",
    name: "Word Hunt",
    description: "Connect touching letters to find as many words as you can before time runs out.",
    path: "/wordhunt",
    logo: "/wordhunt.png",
  },
  wordquest: {
    id: "wordquest",
    name: "Word Quest",
    description: "Guess the secret five-letter word in six tries. There's a new word every day.",
    path: "/wordquest",
    logo: "/wordquest.png",
  },
};

/** Router state passed between the menu and a game, so focus can follow the player. */
export interface GameNavState {
  /** Set when a game was opened from the menu. */
  fromMenu?: boolean;
  /** Set when returning to the menu from a game. */
  fromGame?: GameId;
}
