// components
import { Badges, BadgeSection } from "@/components/Badges";

// types
import type { BadgeType } from "@shared/wordquest/WordQuestTypes";

// Badge names, grouped for display. Must match the ecosystem item names.
const GROUPS: { id: string; title: string; note: string; names: string[] }[] = [
  {
    id: "daily",
    title: "Daily word badges",
    note: "Earned by playing the Daily word.",
    names: [
      "First Win",
      "Hot Streak",
      "Week Warrior",
      "Month Master",
      "Hole in One",
      "Quick Draw",
      "Close Call",
      "Regular",
      "Century",
    ],
  },
  {
    id: "timed",
    title: "Timed badges",
    note: "Earned by playing Timed runs.",
    names: [
      "First Tick",
      "Beat the Clock",
      "Speed Demon",
      "Photo Finish",
      "Efficient",
      "Podium (Timed)",
      "Time Keeper",
    ],
  },
  {
    id: "oneshot",
    title: "One Shot badges",
    note: "Earned by playing One Shot runs.",
    names: [
      "Opening Shot",
      "Survivor",
      "Sharpshooter",
      "Lucky Strike",
      "Nerves of Steel",
      "Podium (One Shot)",
      "Iron Will",
    ],
  },
  {
    id: "all",
    title: "Across modes",
    note: "Earned by playing every mode.",
    names: ["All-Rounder", "Triple Threat", "Daily Devotion"],
  },
];

interface Props {
  badges?: Record<string, BadgeType>;
  owned?: Record<string, unknown>; // visitorInventory.badges
}

export const WordQuestBadges = ({ badges, owned }: Props) => {
  const all = badges ?? {};

  // Anything in the ecosystem that isn't in a group still shows up, under "Other"
  const grouped = new Set(GROUPS.flatMap((g) => g.names));
  const other = Object.keys(all).filter((name) => !grouped.has(name));
  const groups = [...GROUPS, ...(other.length ? [{ id: "other", title: "Other", note: "", names: other }] : [])];

  const sections: BadgeSection[] = groups.map(({ id, title, note, names }) => ({
    id,
    title,
    note: note || undefined,
    groups: [
      {
        id,
        badges: names
          .map((name) => all[name])
          .filter(Boolean)
          .map((badge) => ({
            id: `${id}-${badge.id}`,
            name: badge.name,
            description: badge.description,
            image: badge.icon,
            earned: !!owned?.[badge.name],
          })),
      },
    ],
  }));

  return <Badges sections={sections} />;
};
