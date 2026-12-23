import { VisitorInterface } from "@rtsdk/topia";
import { WordHuntStats } from "@shared/wordhunt/WordHuntTypes.js";
import { getGameBadgeItems } from "@utils/index.js";
import { Credentials } from "../../types/index.js";
import { getEarnedNames, toBadgeCatalog, WordHuntBadgeItem } from "./badges.js";
import { grantBadges } from "./grantBadges.js";

/**
 * The Word Hunt badges (metadata.game "wordhunt") in the ecosystem inventory, cached on the server, so this makes no
 * request unless forceRefresh is set. Never throws: if the inventory can't be read there are no badges.
 */
export const getWordHuntBadgeCatalog = async (
  credentials: Credentials,
  forceRefresh = false,
): Promise<WordHuntBadgeItem[]> => {
  try {
    return toBadgeCatalog(await getGameBadgeItems(credentials, "wordhunt", forceRefresh));
  } catch (error) {
    console.error("Failed to load the Word Hunt badges from the ecosystem inventory", error);
    return [];
  }
};

/**
 * Self-heal: grants badges the player earned (by `stats`) that never made it into their inventory, for example
 * because the badge items hadn't been uploaded to the ecosystem yet.
 */
export const grantMissingBadges = async ({
  credentials,
  visitor,
  stats,
  ownedNames,
  catalog,
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  stats: WordHuntStats | undefined;
  ownedNames: string[];
  catalog: WordHuntBadgeItem[];
}) => {
  const missing = getEarnedNames(stats, catalog).filter((name) => !ownedNames.includes(name));
  if (missing.length > 0) await grantBadges({ credentials, visitor, names: missing, announce: false });
};
