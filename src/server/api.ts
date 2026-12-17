import { z } from "zod";
import { ApiError, unauthenticated } from "./errors";
import { getCurrentUser, type SessionUser } from "./session";

type RouteContext<P> = { params: Promise<P> };

function errorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    return Response.json(
      { error: { code: error.code, message: error.message, ...error.details } },
      { status: error.status },
    );
  }
  if (error instanceof z.ZodError) {
    return Response.json(
      { error: { code: "invalid_request", message: error.issues[0].message, issues: error.issues } },
      { status: 400 },
    );
  }
  console.error(error);
  return Response.json(
    { error: { code: "internal", message: "Something went wrong on our side. Try again." } },
    { status: 500 },
  );
}

/** Wraps a route that anyone may call, turning thrown errors into JSON responses. */
export function publicRoute(handler: (request: Request) => Promise<Response>) {
  return async (request: Request) => {
    try {
      return await handler(request);
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Wraps a route that needs a signed-in user. The handler never runs without one. */
export function userRoute<P = Record<string, never>>(
  handler: (args: { request: Request; user: SessionUser; params: P }) => Promise<Response>,
) {
  return async (request: Request, context: RouteContext<P>) => {
    try {
      const user = await getCurrentUser();
      if (!user) throw unauthenticated();
      return await handler({ request, user, params: await context.params });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

export async function parseBody<T extends z.ZodType>(request: Request, schema: T) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new ApiError(400, "invalid_json", "The request body must be valid JSON.");
  }
  return schema.parse(body);
}
