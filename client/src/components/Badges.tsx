import { ReactNode, useState } from "react";

export interface BadgeDisplay {
  /** Unique across all sections; used for keys and tooltip ids. */
  id: string;
  name: string;
  description?: string;
  /** Image URL; a placeholder circle shows when empty. */
  image?: string;
  earned: boolean;
  /** Tooltip status line. Defaults to "Earned" / "Locked". */
  status?: string;
}

export interface BadgeSectionGroup {
  id: string;
  /** Sub-heading; only shown when a section has more than one group. */
  label?: string;
  badges: BadgeDisplay[];
}

export interface BadgeSection {
  id: string;
  title: ReactNode;
  /** Shown above the section's earned count, e.g. "Earned by playing Classic games." */
  note?: string;
  /** Extra class for the section panel (e.g. a game-specific accent). */
  className?: string;
  groups: BadgeSectionGroup[];
}

interface BadgesProps {
  /** null while loading. */
  sections: BadgeSection[] | null;
}

export const Badges = ({ sections }: BadgesProps) => {
  // Tooltip the player closed with Escape; it stays hidden until they move to another badge.
  const [dismissedTipId, setDismissedTipId] = useState<string | null>(null);

  if (!sections)
    return (
      <p className="p2 text-center" role="status">
        Loading badges…
      </p>
    );

  const visibleSections = sections
    .map((section) => ({ ...section, groups: section.groups.filter((group) => group.badges.length > 0) }))
    .filter((section) => section.groups.length > 0);

  if (visibleSections.length === 0) return <p className="p2 text-center">No badges available yet.</p>;

  const allBadges = visibleSections.flatMap((section) => section.groups.flatMap((group) => group.badges));
  const earnedCount = allBadges.filter((badge) => badge.earned).length;

  return (
    <div className="dc-badges flex flex-col gap-5">
      <div className="dc-panel text-center">
        <h1 className="h4">Badges</h1>
        <p className="p2" aria-live="polite">
          {earnedCount} of {allBadges.length} earned
        </p>
      </div>

      {visibleSections.map(({ id: sectionId, title, note, className, groups }) => {
        const sectionBadges = groups.flatMap((group) => group.badges);
        // A section with a single group doesn't need a separate group heading.
        const showGroupHeadings = groups.length > 1;
        const headingId = `dc-badges-section-${sectionId}`;
        return (
          <section
            key={sectionId}
            className={`dc-panel dc-badge-section ${className ?? ""}`}
            aria-labelledby={headingId}
          >
            <div className="dc-badge-section-header">
              <h2 id={headingId} className="h4">
                {title}
              </h2>
              <p className="p3">
                {note && `${note} `}
                {sectionBadges.filter((badge) => badge.earned).length} of {sectionBadges.length} earned.
              </p>
            </div>
            {groups.map(({ id: groupId, label, badges }) => {
              const groupHeadingId = `${headingId}-${groupId}`;
              return (
                <div
                  key={groupId}
                  {...(showGroupHeadings && { "role": "group", "aria-labelledby": groupHeadingId })}
                >
                  {showGroupHeadings && label && (
                    <h3 id={groupHeadingId} className="p2 dc-badge-heading">
                      {label}
                    </h3>
                  )}
                  <ul className="dc-badge-grid">
                    {badges.map((badge) => {
                      const tipId = `dc-badge-tip-${badge.id}`;
                      return (
                        <li
                          key={badge.id}
                          className={`dc-badge ${badge.earned ? "" : "dc-badge--locked"} ${
                            badge.id === dismissedTipId ? "dc-badge--tip-dismissed" : ""
                          }`}
                          // Focusable so keyboard users can open the requirements tooltip.
                          tabIndex={0}
                          aria-describedby={tipId}
                          onMouseLeave={() => setDismissedTipId(null)}
                          onBlur={() => setDismissedTipId(null)}
                          onKeyDown={(event) => event.key === "Escape" && setDismissedTipId(badge.id)}
                        >
                          {badge.image ? (
                            <img src={badge.image} alt="" width={88} height={88} loading="lazy" />
                          ) : (
                            <span className="dc-badge-placeholder" aria-hidden="true" />
                          )}
                          <span className="dc-badge-name">{badge.name}</span>
                          <span id={tipId} role="tooltip" className="dc-badge-tip p3">
                            {badge.description}
                            <span className="dc-badge-tip-status">
                              {badge.status ?? (badge.earned ? "Earned" : "Locked")}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
};

export default Badges;
