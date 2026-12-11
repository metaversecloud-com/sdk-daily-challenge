// components
import { Badges, BadgeSection } from "@/components/Badges";

// types
import type { BadgeType } from "@shared/wordquest/WordQuestTypes";

// Section headings for each badge category (the inventory item's metadata.category), in display order.
const CATEGORY_SECTIONS: { id: string; title: string; note: string }[] = [
  { id: "daily", title: "Daily word badges", note: "Earned by playing the Daily word." },
  { id: "timed", title: "Timed badges", note: "Earned by playing Timed runs." },
  { id: "oneshot", title: "One Shot badges", note: "Earned by playing One Shot runs." },
  { id: "across", title: "Across modes", note: "Earned by playing every mode." },
];

interface Props {
  /** WordQuest badges from the ecosystem inventory, already in sortOrder. */
  badges?: Record<string, BadgeType>;
  owned?: Record<string, unknown>; // visitorInventory.badges
}

export const WordQuestBadges = ({ badges, owned }: Props) => {
  const all = Object.values(badges ?? {});

  // A badge whose category has no section still shows up, under "Other"
  const knownCategories = new Set(CATEGORY_SECTIONS.map(({ id }) => id));
  const sectionsWithOther = [...CATEGORY_SECTIONS, { id: "other", title: "Other", note: "" }];
  const sectionOf = (badge: BadgeType) => (knownCategories.has(badge.category) ? badge.category : "other");

  const sections: BadgeSection[] = sectionsWithOther.map(({ id, title, note }) => ({
    id,
    title,
    note: note || undefined,
    groups: [
      {
        id,
        badges: all
          .filter((badge) => sectionOf(badge) === id)
          .map((badge) => ({
            id: `${id}-${badge.id}`,
            name: badge.displayName || badge.name,
            description: badge.description,
            image: badge.icon,
            earned: !!owned?.[badge.name],
          })),
      },
    ],
  }));

  return <Badges sections={sections} />;
};
