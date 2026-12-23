import { IDroppedAsset } from "../../types/DroppedAssetTypes.js";

/** Most entries any leaderboard map on the key asset keeps, so the data object can't grow with every player. */
export const MAX_LEADERBOARD_ENTRIES = 100;

/**
 * Writes one player's entry to a `{ [profileId]: value }` leaderboard map on the key asset, keeping only the best
 * MAX_LEADERBOARD_ENTRIES entries.
 *
 * - While the map has room, only this player's entry is written (a dot-path), as before.
 * - Once it's full, an entry that doesn't make the top 100 is not written at all; one that does is written by
 *   replacing the map with the new top 100, which drops the lowest entry. A map stored over the limit (from before
 *   the cap) is trimmed the same way on its next write.
 *
 * `compare` orders two stored values best first (negative when `a` ranks above `b`), like Array.prototype.sort.
 * Returns the map as it is after the call.
 */
export const writeCappedLeaderboardEntry = async ({
  droppedAsset,
  path,
  board,
  profileId,
  value,
  compare,
}: {
  droppedAsset: IDroppedAsset;
  /** Dot-path of the map on the data object, e.g. "leaderboard" or "dailyLeaderboard.scores". */
  path: string;
  /** The map as currently stored. */
  board: Record<string, string> | undefined;
  profileId: string;
  value: string;
  compare: (a: string, b: string) => number;
}): Promise<Record<string, string>> => {
  const current = board ?? {};
  const next = { ...current, [profileId]: value };
  const size = Object.keys(next).length;

  if (size <= MAX_LEADERBOARD_ENTRIES) {
    await droppedAsset.updateDataObject({ [`${path}.${profileId}`]: value }, {});
    return next;
  }

  const kept = Object.fromEntries(
    Object.entries(next)
      .sort(([, a], [, b]) => compare(a, b))
      .slice(0, MAX_LEADERBOARD_ENTRIES),
  );
  const madeTheCut = profileId in kept;
  // Not in the top 100 and nothing stored to trim: leave the board as it is.
  if (!madeTheCut && Object.keys(current).length <= MAX_LEADERBOARD_ENTRIES) return current;

  await droppedAsset.updateDataObject({ [path]: kept }, {});
  return kept;
};
