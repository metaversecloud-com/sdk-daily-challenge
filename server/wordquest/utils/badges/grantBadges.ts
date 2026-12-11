import { VisitorInterface } from "@rtsdk/topia";
import type { BadgeData } from "@shared/wordquest/WordQuestTypes.js";
import { Credentials } from "../../../types/index.js";
import { getBadges, getGameBadgeItems, getVisitorBadges, VisitorBadgeRecord } from "../../../utils/index.js";
import { type BadgeName } from "./badgeCatalog.js";

/**
 * Grants every badge in `earned` the visitor doesn't own yet, with a toast for each. Fetches the visitor's inventory
 * once and returns the badges they own afterwards, so the caller can send them back without another request.
 * Never throws: a badge problem must not break a guess or the end of a run.
 */
export const grantEarnedBadges = async ({
  credentials,
  visitor,
  earned,
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  earned: BadgeName[];
}): Promise<{ granted: BadgeName[]; owned: VisitorBadgeRecord }> => {
  const granted: BadgeName[] = [];
  let owned: VisitorBadgeRecord = {};

  try {
    await visitor.fetchInventoryItems();
    owned = getVisitorBadges(visitor.inventoryItems).badges;

    const missing = [...new Set(earned)].filter((name) => !owned[name]);
    if (!missing.length) return { granted, owned };

    const items = await getGameBadgeItems(credentials, "wordquest");
    for (const name of missing) {
      const item = items.find((i) => i.name === name);
      if (!item) {
        console.error(`WordQuest badge "${name}" isn't in the ecosystem inventory`);
        continue;
      }
      try {
        await visitor.grantInventoryItem(item, 1);
        granted.push(name);
        owned = { ...owned, [name]: { id: item.id ?? "", name, icon: item.image_path || "" } };
        visitor
          .fireToast({ groupId: "badges", title: `You unlocked the ${name} badge!`, text: "" })
          .catch(() => console.error(`Failed to fire toast for ${name}`));
      } catch (err) {
        console.error(`Failed to grant "${name}"`, err);
      }
    }
  } catch (err) {
    console.error("grantEarnedBadges failed", err);
  }
  return { granted, owned };
};

/**
 * Everything the client needs to draw the badges tab: every WordQuest badge in the ecosystem (in the inventory's
 * sortOrder) and the ones the player owns. The ecosystem list is cached, so this makes no request unless
 * forceRefresh is set. Never throws; if the ecosystem can't be read the badge list is just empty.
 */
export const buildBadgeData = async (
  credentials: Credentials,
  owned: VisitorBadgeRecord,
  forceRefresh = false,
): Promise<BadgeData> => {
  try {
    const badges = await getBadges(credentials, "wordquest", forceRefresh);
    return { badges, visitorInventory: { badges: owned } };
  } catch (error) {
    console.error("buildBadgeData failed", error);
    return { badges: {}, visitorInventory: { badges: owned } };
  }
};
