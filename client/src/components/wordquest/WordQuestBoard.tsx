import { LetterState, WordQuestGameState } from "@shared/wordquest/WordQuestTypes";
import { WordQuestTile } from "./WordQuestTile";

interface Props {
  gameState: WordQuestGameState;
  currentGuess: string;
}

export const WordQuestBoard = ({ gameState, currentGuess }: Props) => {
  const rows = [];
  for (let i = 0; i < gameState.maxGuesses; i++) {
    const guessRow = gameState.guesses[i];
    const isCurrentRow = i === gameState.guesses.length && gameState.status === "playing";

    let letters: string[];
    let states: (LetterState | undefined)[];

    if (guessRow) {
      letters = guessRow.guess.split("");
      states = guessRow.feedback;
    } else if (isCurrentRow) {
      letters = currentGuess.padEnd(gameState.wordLength).split("");
      states = new Array(gameState.wordLength).fill(undefined);
    } else {
      letters = new Array(gameState.wordLength).fill("");
      states = new Array(gameState.wordLength).fill(undefined);
    }

    rows.push(
      <div className="wq-row" key={i}>
        {letters.map((letter, j) => (
          <WordQuestTile key={j} letter={letter.trim()} state={states[j]} />
        ))}
      </div>,
    );
  }

  return <div className="wq-card">{rows}</div>;
};
