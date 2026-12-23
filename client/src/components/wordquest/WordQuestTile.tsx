import { LetterState } from "@shared/wordquest/WordQuestTypes";

interface Props {
  letter: string;
  state?: LetterState;
}

const stateClass: Record<string, string> = {
  correct: "wq-tile-correct",
  present: "wq-tile-present",
  absent: "wq-tile-absent",
};

export const WordQuestTile = ({ letter, state }: Props) => (
  <div className={`wq-tile ${state ? stateClass[state] : ""}`} aria-label={state ? `${letter}: ${state}` : letter}>
    {letter}
  </div>
);
