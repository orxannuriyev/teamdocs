/** An expected failure that should reach the client with a specific status and message. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const unauthenticated = () =>
  new ApiError(401, "unauthenticated", "Your session has ended. Sign in again.");

/** Used both when a document doesn't exist and when the user may not know that it does. */
export const documentNotFound = () =>
  new ApiError(404, "not_found", "This document doesn't exist or hasn't been shared with you.");

export const forbidden = (message: string) => new ApiError(403, "forbidden", message);
