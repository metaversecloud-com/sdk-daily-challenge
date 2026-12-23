import { InventoryItemInterface } from "@rtsdk/topia";
import type { BadgeType } from "@shared/wordquest/WordQuestTypes.js";
import { Credentials } from "../types/index.js";
import { getCachedInventoryItems } from "./inventoryCache.js";

/** The game a badge belongs to: its inventory item's `metadata.game`. */
export type BadgeGame = "wordquest" | "wordhunt";

/** The custom fields on a badge item's `metadata`, set in the inventory ZIP. */
export interface BadgeMetadata {
  game?: BadgeGame;
  /** Badges tab group. */
  category?: string;
  /** Position in the Badges tab (lowest first). */
  sortOrder?: number;
  /** Shown on the Badges tab; the item name is used when it's missing. */
  displayName?: string;
  /** Word Hunt: which award rule in the code this badge uses. */
  slug?: string;
  /** Word Hunt: the game mode whose games earn this badge. */
  mode?: string;
  /** Word Hunt: how much of something the player needs, for badges that count. */
  target?: number;
}

export const getBadgeMetadata = (item: { metadata?: object | null }): BadgeMetadata =>
  (item.metadata ?? {}) as BadgeMetadata;

const sortOrderOf = (item: InventoryItemInterface) => getBadgeMetadata(item).sortOrder ?? Infinity;

/** One game's active badge items in the ecosystem inventory (cached), lowest `sortOrder` first. */
export const getGameBadgeItems = async (
  credentials: Credentials,
  game: BadgeGame,
  forceRefresh = false,
): Promise<InventoryItemInterface[]> => {
  const inventoryItems = await getCachedInventoryItems({ credentials, forceRefresh });
  return inventoryItems
    .filter(
      (item) => item.name && item.type === "BADGE" && item.status === "ACTIVE" && getBadgeMetadata(item).game === game,
    )
    .sort((a, b) => sortOrderOf(a) - sortOrderOf(b));
};

export type BadgeRecord = { [name: string]: BadgeType };

/** One game's badges keyed by item name, in `sortOrder`. */
export const getBadges = async (credentials: Credentials, game: BadgeGame, forceRefresh = false) => {
  const badges: BadgeRecord = {};
  for (const item of await getGameBadgeItems(credentials, game, forceRefresh)) {
    const { id, name, image_path, description } = item;
    if (!name) continue;
    const { displayName, category } = getBadgeMetadata(item);
    badges[name] = {
      id: id ?? "",
      name,
      displayName: displayName || name,
      category: category ?? "",
      icon: image_path || "",
      description: description || "",
    };
  }
  return badges;
};
