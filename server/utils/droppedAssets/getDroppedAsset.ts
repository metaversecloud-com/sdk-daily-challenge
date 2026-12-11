import { Credentials, IDroppedAsset } from "../../types/index.js";
import { DroppedAsset, initializeDroppedAssetDataObject, standardizeError } from "../index.js";

/**
 * The key asset with its app data object loaded (droppedAsset.dataObject) and default maps in place.
 * Pass includeDetails when you need the asset itself (position, images): that adds a DroppedAsset.get request.
 * Without it the asset is only DroppedAsset.create'd, so the data object fetch is the only request.
 */
export const getDroppedAsset = async (
  credentials: Credentials,
  { includeDetails = false }: { includeDetails?: boolean } = {},
): Promise<IDroppedAsset> => {
  try {
    const { assetId, urlSlug } = credentials;

    const droppedAsset = (
      includeDetails
        ? await DroppedAsset.get(assetId, urlSlug, { credentials })
        : DroppedAsset.create(assetId, urlSlug, { credentials })
    ) as IDroppedAsset;

    if (!droppedAsset) throw "Dropped asset not found";

    await initializeDroppedAssetDataObject(droppedAsset);

    return droppedAsset;
  } catch (error) {
    throw standardizeError(error);
  }
};
