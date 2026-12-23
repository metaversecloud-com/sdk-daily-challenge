import { IDroppedAsset, KeyAssetData } from "../../types/DroppedAssetTypes.js";
import { standardizeError } from "../standardizeError.js";

// The key asset's shape (see KeyAssetData): one entry per game with an empty map per mode, which the games write
// into with dot-paths (one entry per player), plus settings.
const DEFAULT_DATA: Required<KeyAssetData> = {
  wordhunt: { date: "", classic: {}, golden: {} },
  wordquest: { daily: {}, timed: {}, oneshot: {} },
  settings: { wordquest: {} },
};

/**
 * Fetches the key asset's data object (assigned to droppedAsset.dataObject) and adds any missing top-level entry.
 * Missing entries are added with updateDataObject so nothing already stored (another game's boards, settings) is
 * replaced; setDataObject is only used when the data object is empty.
 * The lock id is rounded to the minute, so two requests setting it up at once can't both write.
 */
export const initializeDroppedAssetDataObject = async (droppedAsset: IDroppedAsset) => {
  try {
    const data = ((await droppedAsset.fetchDataObject()) || {}) as Record<string, unknown>;

    const missing = Object.fromEntries(Object.entries(DEFAULT_DATA).filter(([name]) => !data[name]));
    if (Object.keys(missing).length === 0) return;

    const lockId = `${droppedAsset.id}-${new Date(Math.round(new Date().getTime() / 60000) * 60000)}`;
    const isEmpty = Object.keys(data).length === 0;
    try {
      if (isEmpty) await droppedAsset.setDataObject(missing, { lock: { lockId, releaseLock: true } });
      else await droppedAsset.updateDataObject(missing, { lock: { lockId, releaseLock: true } });
      droppedAsset.dataObject = { ...data, ...missing } as IDroppedAsset["dataObject"];
    } catch {
      // Another request is setting it up right now: read what it wrote
      console.warn("Unable to acquire lock, another process may be updating the data object");
      await droppedAsset.fetchDataObject();
    }
  } catch (error: any) {
    throw standardizeError(error);
  }
};
