import { ErrorType } from "@/context/types";

/**
 * Turns a failed request into text that's safe to render. Validation errors come back as `{ error: "message" }`;
 * errors from the server's errorHandler come back as `{ error: { message }, message: "..." }`.
 */
export const getErrorMessage = (error: ErrorType, fallback: string): string => {
  const data = error?.response?.data;
  if (typeof data?.error === "string") return data.error;
  return data?.error?.message || data?.message || fallback;
};
