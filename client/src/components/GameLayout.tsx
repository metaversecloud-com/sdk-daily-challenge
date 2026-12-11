import { ReactNode } from "react";

interface GameLayoutProps {
  /** Game-specific class for the screen wrapper (e.g. "wq-screen"). */
  className?: string;
  children: ReactNode;
}

/** Wraps each game's route in its themed screen. The "All games" button lives in PageContainer's header. */
export const GameLayout = ({ className = "", children }: GameLayoutProps) => {
  return <div className={`dc-screen ${className}`.trim()}>{children}</div>;
};

export default GameLayout;
