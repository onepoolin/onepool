import { Router } from "express";
import { getAuth } from "@clerk/express";
import { validateBody, updateProfileBodySchema } from "../middlewares/validateBody";
import { db } from "@workspace/db";
import { usersTable, winEntriesTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

async function getOrCreateUser(clerkId: string, email: string, emailVerified: boolean, name?: string) {
  const [existing] = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId));
  if (existing) {
    // Sync emailVerified if it changed
    if (existing.emailVerified !== emailVerified) {
      const [updated] = await db.update(usersTable)
        .set({ emailVerified })
        .where(eq(usersTable.clerkId, clerkId))
        .returning();
      return updated;
    }
    return existing;
  }

  const [created] = await db.insert(usersTable).values({
    clerkId,
    email,
    name: name ?? null,
    tier: "free",
    ticketsPerDay: 0,
    isAdmin: false,
    emailVerified,
  }).returning();
  return created;
}

router.get("/users/me", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const claims = auth.sessionClaims as any;
    const user = await getOrCreateUser(
      auth.userId,
      claims?.email ?? "",
      claims?.email_verified === true,
      claims?.name ?? undefined
    );
    res.json(user);
  } catch (err) {
    logger.error({ err }, "Error fetching user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/users/me", validateBody(updateProfileBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const { name, phone, dateOfBirth, city, state, onboardingCompleted } = req.body as {
      name?: string;
      phone?: string;
      dateOfBirth?: string;
      city?: string;
      state?: string;
      onboardingCompleted?: boolean;
    };

    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates.name = name;
    if (phone !== undefined) updates.phone = phone;
    if (dateOfBirth !== undefined) updates.dateOfBirth = dateOfBirth;
    if (city !== undefined) updates.city = city;
    if (state !== undefined) updates.state = state;
    if (onboardingCompleted !== undefined) updates.onboardingCompleted = onboardingCompleted;

    if (Object.keys(updates).length === 0) {
      res.json(user);
      return;
    }

    const [updated] = await db
      .update(usersTable)
      .set(updates)
      .where(eq(usersTable.clerkId, auth.userId))
      .returning();

    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Error updating user profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/me/subscription", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const PLAN_INFO: Record<string, { name: string; priceInr: number }> = {
      basic:    { name: "Basic",    priceInr: 30  },
      standard: { name: "Standard", priceInr: 99  },
      premium:  { name: "Premium",  priceInr: 299 },
    };

    const now = new Date();
    let liveUser = user;

    // Lazy activation: if subscription has expired AND a pending plan is queued, activate it now
    if (
      user.pendingTier &&
      user.subscriptionExpiresAt &&
      user.subscriptionExpiresAt <= now
    ) {
      const newTier = user.pendingTier;
      const newTickets = ({ basic: 1, standard: 3, premium: 10 } as Record<string, number>)[newTier] ?? 0;
      const newExpiry = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
      const [updated] = await db
        .update(usersTable)
        .set({
          tier: newTier,
          ticketsPerDay: newTickets,
          subscriptionPlan: user.pendingSubscriptionPlan,
          subscriptionExpiresAt: newExpiry,
          pendingTier: null,
          pendingSubscriptionPlan: null,
        })
        .where(eq(usersTable.id, user.id))
        .returning();
      liveUser = updated;
      logger.info({ userId: user.id, newTier }, "users: lazy pending plan activated");
    }

    const expiresAt = liveUser.subscriptionExpiresAt;
    const daysLeft = expiresAt
      ? Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24))
      : null;

    const isActive = liveUser.tier !== "free" && expiresAt && expiresAt > now;
    const isExpired = liveUser.tier !== "free" && expiresAt && expiresAt <= now;

    res.json({
      tier: liveUser.tier,
      ticketsPerDay: liveUser.ticketsPerDay,
      planName: liveUser.tier !== "free" ? (PLAN_INFO[liveUser.tier]?.name ?? null) : null,
      priceInr: liveUser.tier !== "free" ? (PLAN_INFO[liveUser.tier]?.priceInr ?? null) : null,
      status: isActive ? "active" : isExpired ? "expired" : liveUser.tier !== "free" ? "active" : "none",
      expiresAt: expiresAt?.toISOString() ?? null,
      daysLeft,
      pendingTier: liveUser.pendingTier ?? null,
      pendingPlanName: liveUser.pendingTier ? (PLAN_INFO[liveUser.pendingTier]?.name ?? null) : null,
      pendingActivatesAt: (liveUser.pendingTier && expiresAt) ? expiresAt.toISOString() : null,
      currentPeriodEnd: expiresAt?.toISOString() ?? null,
      cancelAtPeriodEnd: false,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching subscription");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/users/me/winnings", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) {
      res.json([]);
      return;
    }

    const winnings = await db.select().from(winEntriesTable).where(eq(winEntriesTable.userId, user.id));
    res.json(winnings);
  } catch (err) {
    logger.error({ err }, "Error fetching winnings");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { getOrCreateUser };
export default router;
