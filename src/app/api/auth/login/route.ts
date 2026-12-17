import bcrypt from "bcryptjs";
import { z } from "zod";
import { parseBody, publicRoute } from "@/server/api";
import { db } from "@/server/db";
import { ApiError } from "@/server/errors";
import { startSession } from "@/server/session";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.")),
  password: z.string().min(1, "Enter your password.").max(200, "That password is too long."),
});

// Compared against when the email is unknown, so both failures take the same time.
const DUMMY_HASH = bcrypt.hashSync("no-such-user", 10);

export const POST = publicRoute(async (request) => {
  const { email, password } = await parseBody(request, loginSchema);

  const user = await db.user.findUnique({ where: { email } });
  const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !passwordMatches) {
    throw new ApiError(401, "invalid_credentials", "That email and password don't match.");
  }

  await startSession(user.id);
  return Response.json({ user: { id: user.id, name: user.name, email: user.email } });
});
