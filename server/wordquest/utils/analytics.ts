import { AnalyticType } from "@rtsdk/topia";
import { Credentials } from "../../types/index.js";

export type AnalyticsMode = "daily" | "timed" | "oneshot";
type Kind = "starts" | "completions" | "wins" | "losses";

const today = () => new Date().toISOString().slice(0, 10);
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/*
 * WordQuest analytics are never sent on their own: callers attach them to the data-object write they are already
 * making (the `analytics` option of updateDataObject), so they cost no extra request.
 */

// Each event is recorded twice: once as a standard name (totals across modes) and once per mode (e.g. "timedWins"),
// so the dashboard can show both views.
export const modeEvents = ({ profileId, urlSlug }: Credentials, mode: AnalyticsMode, kinds: Kind[]): AnalyticType[] =>
  kinds.flatMap((kind) => {
    const uniqueKey = `${profileId}-${mode}-${today()}`; // one per player, per mode, per day
    return [
      { analyticName: kind, profileId, urlSlug, uniqueKey },
      { analyticName: `${mode}${cap(kind)}`, profileId, urlSlug, uniqueKey },
    ];
  });

export const badgeEvents = ({ profileId, urlSlug }: Credentials, names: string[]): AnalyticType[] =>
  names.map((name) => ({
    analyticName: "badgesAwarded",
    profileId,
    urlSlug,
    uniqueKey: `${profileId}-${name}`, // each badge counts once per player
  }));
