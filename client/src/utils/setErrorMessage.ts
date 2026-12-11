import { ActionType, ErrorType, SET_ERROR } from "@/context/types";
import { Dispatch } from "react";

export const setErrorMessage = (dispatch: Dispatch<ActionType> | null, error: string | ErrorType) => {
  console.error(error);

  if (!dispatch) return;

  let message = error;

  if (typeof error !== "string") {
    const data = error.response?.data;
    const serverMessage = typeof data?.error === "string" ? data.error : data?.error?.message;
    message = serverMessage || data?.message || error.message || error;
  }

  dispatch({
    type: SET_ERROR,
    payload: { error: error === "" ? error : `Error: ${JSON.stringify(message)}` },
  });
};
