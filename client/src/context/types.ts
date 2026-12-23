import { DroppedAssetInterface } from "@rtsdk/topia";
import { VisitorDataObjectType } from "@shared/types/VisitorData";

export const SET_HAS_INTERACTIVE_PARAMS = "SET_HAS_INTERACTIVE_PARAMS";
export const SET_GAME_STATE = "SET_GAME_STATE";
export const SET_ERROR = "SET_ERROR";

export type InteractiveParams = {
  assetId: string;
  displayName: string;
  identityId: string;
  interactiveNonce: string;
  interactivePublicKey: string;
  profileId: string;
  sceneDropId: string;
  uniqueName: string;
  urlSlug: string;
  username: string;
  visitorId: string;
};

export interface InitialState {
  isAdmin?: boolean;
  error?: string;
  hasInteractiveParams?: boolean;
  visitorData?: VisitorDataObjectType;
  droppedAsset?: DroppedAssetInterface;
}

export type ActionType = {
  type: string;
  payload: Partial<InitialState>;
};

export type ErrorType = {
  message?: string;
  response?: {
    data?: {
      /** A validation message, or the error object sent by the server's errorHandler. */
      error?: string | { message?: string };
      message?: string;
      rejected?: {
        word: string;
        reason: string;
      }[];
    };
  };
};
