// components
import { Badges, BadgeSection } from "@/components/Badges";

// types
import { WordHuntBadge, WordHuntBadgeCategory, WordHuntMode } from "@shared/wordhunt/WordHuntTypes";

/** Badges are grouped by the game mode that earns them, then by category. */
const MODE_SECTIONS: {
  mode: WordHuntMode;
  title: string;
  note: string;
  categories: { id: WordHuntBadgeCategory; label: string }[];
}[] = [
  {
    mode: "classic",
    title: "Classic badges",
    note: "Earned by playing Classic games.",
    categories: [
      { id: "play", label: "Play" },
      { id: "score", label: "Score" },
      { id: "special", label: "Special" },
    ],
  },
  {
    mode: "golden",
    title: "Golden Letter badges",
    note: "Earned by playing Golden Letter games.",
    categories: [{ id: "golden", label: "Golden Letter" }],
  },
];

const getBadgeStatus = (badge: WordHuntBadge) => {
  if (badge.earned) return "Earned";
  if (badge.progress) {
    return `Locked: ${badge.progress.current.toLocaleString()} / ${badge.progress.target.toLocaleString()}`;
  }
  return "Locked";
};

interface WordHuntBadgesProps {
  /** Loaded with the page and updated when a game ends, so opening this tab makes no request. */
  badges: WordHuntBadge[] | null;
}

export const WordHuntBadges = ({ badges }: WordHuntBadgesProps) => {
  const sections: BadgeSection[] | null =
    badges &&
    MODE_SECTIONS.map(({ mode, title, note, categories }) => ({
      id: mode,
      // Golden Letter badges get a gold edge; the "★" means this doesn't rely on color alone.
      title: (
        <>
          {mode === "golden" && <span aria-hidden="true">★ </span>}
          {title}
        </>
      ),
      note,
      className: `wh-badge-section--${mode}`,
      groups: categories.map(({ id, label }) => ({
        id,
        label,
        badges: badges
          .filter((badge) => badge.mode === mode && badge.category === id)
          .map((badge) => ({
            id: badge.slug,
            name: badge.name,
            description: badge.description,
            image: badge.image,
            earned: badge.earned,
            status: getBadgeStatus(badge),
          })),
      })),
    }));

  return <Badges sections={sections} />;
};

export default WordHuntBadges;
