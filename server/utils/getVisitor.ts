import { VisitorInterface } from "@rtsdk/topia";
import { Visitor } from "./topiaInit.js";
import { Credentials } from "../types/index.js";
import { standardizeError } from "./standardizeError.js";
import { getVisitorBadges, VisitorBadgeRecord } from "./getVisitorBadges.js";

/**
 * Loads the visitor and their data object, and makes sure the per-world key `${urlSlug}-${sceneDropId}` exists
 * (every game writes under it with dot-paths). Returns the data object as it is after that, so callers never need
 * to fetch it again.
 * - shouldGetVisitorDetails: Visitor.get (one extra request) for details such as isAdmin; otherwise Visitor.create,
 *   which makes no request.
 * - includeInventory: also fetch the visitor's inventory and return the badges they own.
 */
export const getVisitor = async (
  credentials: Credentials,
  shouldGetVisitorDetails = false,
  options: { includeInventory?: boolean } = {},
) => {
  const { includeInventory = false } = options;
  try {
    const { sceneDropId, urlSlug, visitorId } = credentials;
    const key = `${urlSlug}-${sceneDropId}`;

    let visitor: VisitorInterface;
    if (shouldGetVisitorDetails) visitor = await Visitor.get(visitorId, urlSlug, { credentials });
    else visitor = await Visitor.create(visitorId, urlSlug, { credentials });

    if (!visitor) throw "Not in world";

    let dataObject = ((await visitor.fetchDataObject()) || {}) as Record<string, any>;

    if (!dataObject[key]) {
      const lockId = `${sceneDropId}-${new Date(Math.round(new Date().getTime() / 60000) * 60000)}`;
      const initial = { dateStarted: new Date().getTime() };
      if (Object.keys(dataObject).length === 0) {
        await visitor.setDataObject({ [key]: initial }, { lock: { lockId, releaseLock: true } });
      } else {
        await visitor.updateDataObject({ [key]: initial }, { lock: { lockId, releaseLock: true } });
      }
      dataObject = { ...dataObject, [key]: initial };
    }

    let visitorInventory: VisitorBadgeRecord = {};
    if (includeInventory) {
      await visitor.fetchInventoryItems();
      visitorInventory = getVisitorBadges(visitor.inventoryItems).badges;
    }

    return { visitor, dataObject, visitorInventory };
  } catch (error) {
    throw standardizeError(error);
  }
};
