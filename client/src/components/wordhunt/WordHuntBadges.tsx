// components
import { Badges, BadgeSection } from "@/components/Badges";

// types
import { WordHuntBadge, WordHuntMode } from "@shared/wordhunt/WordHuntTypes";

/**
 * Badges are grouped by the game mode that earns them, then by category, both from the badge's inventory metadata.
 * Categories show in the order their first badge appears (badges arrive in inventory sortOrder).
 */
const MODE_SECTIONS: { mode: WordHuntMode; title: string; note: string }[] = [
  { mode: "classic", title: "Classic badges", note: "Earned by playing Classic games." },
  { mode: "golden", title: "Golden Letter badges", note: "Earned by playing Golden Letter games." },
];

const CATEGORY_LABELS: Record<string, string> = {
  play: "Play",
  score: "Score",
  special: "Special",
  golden: "Golden Letter",
};

const getCategoryLabel = (category: string) =>
  CATEGORY_LABELS[category] ?? (category ? category.charAt(0).toUpperCase() + category.slice(1) : "Other");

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
    MODE_SECTIONS.map(({ mode, title, note }) => ({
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
      groups: [...new Set(badges.filter((badge) => badge.mode === mode).map((badge) => badge.category))].map((id) => ({
        id: id || "other",
        label: getCategoryLabel(id),
        badges: badges
          .filter((badge) => badge.mode === mode && badge.category === id)
          .map((badge) => ({
            id: badge.slug,
            name: badge.displayName || badge.name,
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
