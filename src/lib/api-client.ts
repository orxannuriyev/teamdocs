/** Fetch wrapper for our own API: returns parsed JSON, or throws ApiRequestError with a readable message. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly body: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...rest } = init;
  let response: Response;
  try {
    response = await fetch(path, {
      ...rest,
      headers: json === undefined ? rest.headers : { "Content-Type": "application/json", ...rest.headers },
      body: json === undefined ? rest.body : JSON.stringify(json),
    });
  } catch {
    throw new ApiRequestError(0, "network", "Can't reach the server. Check your connection.");
  }

  const body = await response.json().catch(() => null);
  if (!response.ok) {
    const error = body?.error ?? {};
    throw new ApiRequestError(
      response.status,
      error.code ?? "unknown",
      error.message ?? (response.status === 413 ? "That's too large to send." : `Request failed (${response.status}).`),
      error,
    );
  }
  return body as T;
}
