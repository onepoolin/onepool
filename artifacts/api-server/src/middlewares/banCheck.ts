import { type Request, type Response, type NextFunction } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

export async function banCheckMiddleware(req: Request, res: Response, next: NextFunction) {
  const auth = getAuth(req);
  if (!auth.userId) { next(); return; }
  try {
    const [user] = await db.select({
      bannedAt: usersTable.bannedAt,
      bannedReason: usersTable.bannedReason,
      banExpiresAt: usersTable.banExpiresAt,
    }).from(usersTable).where(eq(usersTable.clerkId, auth.userId));

    if (user?.bannedAt) {
      const now = new Date();
      const expired = user.banExpiresAt && user.banExpiresAt < now;
      if (!expired) {
        res.status(403).json({
          banned: true,
          reason: user.bannedReason ?? "Your account has been suspended.",
          expiresAt: user.banExpiresAt?.toISOString() ?? null,
        });
        return;
      }
    }
    next();
  } catch (err) {
    logger.error({ err }, "banCheck: DB error during ban status check — denying request");
    res.status(503).json({ error: "Service temporarily unavailable. Please try again." });
  }
}
