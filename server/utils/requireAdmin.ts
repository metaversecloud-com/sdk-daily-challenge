import { Response } from "express";
import { VisitorInterface } from "@rtsdk/topia";
import { Credentials } from "../types/index.js";
import { Visitor } from "./topiaInit.js";

/**
 * Responds 403 and returns false unless the player is an admin of this world. Admin status comes from Topia
 * (Visitor.get, one request), never from the client.
 */
export const requireAdmin = async (credentials: Credentials, res: Response) => {
  const visitor: VisitorInterface = await Visitor.get(credentials.visitorId, credentials.urlSlug, { credentials });
  if (visitor?.isAdmin) return true;
  res.status(403).json({ success: false, error: "Only world admins can do that." });
  return false;
};
