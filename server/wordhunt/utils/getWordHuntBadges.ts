import { VisitorInterface } from "@rtsdk/topia";
import { WordHuntBadge, WordHuntStats } from "@shared/wordhunt/WordHuntTypes.js";
import { getBadges } from "@utils/index.js";
import { Credentials } from "../../types/index.js";
import { buildBadgeList, getEarnedNames } from "./badges.js";
import { grantBadges } from "./grantBadges.js";

/**
 * The Badges tab's list, with each badge's picture from the ecosystem inventory (cached on the server, so this makes
 * no visitor request). `ownedNames` are the badges in the player's inventory, when they were loaded.
 */
export const getWordHuntBadgeList = async ({
  credentials,
  stats,
  ownedNames = [],
  forceRefreshInventory = false,
}: {
  credentials: Credentials;
  stats: WordHuntStats | undefined;
  ownedNames?: string[];
  forceRefreshInventory?: boolean;
}): Promise<WordHuntBadge[]> => {
  const ecosystemBadges = await getBadges(credentials, forceRefreshInventory);
  const icons = Object.fromEntries(Object.values(ecosystemBadges).map(({ name, icon }) => [name, icon]));
  return buildBadgeList(stats, ownedNames, icons);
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
}: {
  credentials: Credentials;
  visitor: VisitorInterface;
  stats: WordHuntStats | undefined;
  ownedNames: string[];
}) => {
  const missing = getEarnedNames(stats).filter((name) => !ownedNames.includes(name));
  if (missing.length > 0) await grantBadges({ credentials, visitor, names: missing, announce: false });
};
