/**
 * Daily check-in system.
 * Users check in once per calendar day (IST) to earn bonus tickets + grow their streak.
 *
 * Bonus tickets per check-in:
 *   streak 1–6   → +1 ticket
 *   streak 7–29  → +2 tickets
 *   streak 30+   → +5 tickets
 */

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, ticketsTable, poolsTable } from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

function todayIST(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

function isAlreadyCheckedIn(lastCheckinAt: Date | null): boolean {
  if (!lastCheckinAt) return false;
  const lastIST = new Date(lastCheckinAt.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
  return lastIST === todayIST();
}

function bonusTickets(streak: number): number {
  if (streak >= 30) return 5;
  if (streak >= 7) return 2;
  return 1;
}

function isConsecutiveDay(lastCheckinAt: Date | null): boolean {
  if (!lastCheckinAt) return false;
  const yesterday = new Date(Date.now() + 330 * 60 * 1000);
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  const yesterdayIST = yesterday.toISOString().slice(0, 10);
  const lastIST = new Date(lastCheckinAt.getTime() + 330 * 60 * 1000).toISOString().slice(0, 10);
  return lastIST === yesterdayIST;
}

/** GET /checkin/status */
router.get("/checkin/status", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const checkedInToday = isAlreadyCheckedIn(user.lastCheckinAt ?? null);
    const streak = user.checkinStreak ?? 0;
    const bonus = bonusTickets(checkedInToday ? streak : streak + 1);

    res.json({ checkedInToday, streak, nextBonus: bonus });
  } catch (err) {
    logger.error({ err }, "Error fetching checkin status");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /checkin */
router.post("/checkin", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    if (isAlreadyCheckedIn(user.lastCheckinAt ?? null)) {
      res.status(409).json({
        error: "Already checked in today",
        streak: user.checkinStreak ?? 0,
        checkedInToday: true,
      });
      return;
    }

    const newStreak = isConsecutiveDay(user.lastCheckinAt ?? null) ? (user.checkinStreak ?? 0) + 1 : 1;
    const bonus = bonusTickets(newStreak);

    await db
      .update(usersTable)
      .set({ lastCheckinAt: new Date(), checkinStreak: newStreak })
      .where(eq(usersTable.id, user.id));

    // Add bonus tickets to the active pool
    const [activePool] = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);

    let ticketsAdded = 0;
    if (activePool) {
      const ts = Date.now();
      const bonusEntries = Array.from({ length: bonus }, (_, i) => ({
        poolId: activePool.id,
        userId: user.id,
        ticketNumber: `BONUS-CHECKIN-${user.id}-${ts}-${i + 1}`,
      }));
      await db.insert(ticketsTable).values(bonusEntries);
      await db
        .update(poolsTable)
        .set({ ticketCount: sql`ticket_count + ${bonus}` })
        .where(eq(poolsTable.id, activePool.id));
      ticketsAdded = bonus;
    }

    logger.info({ userId: user.id, newStreak, bonus, ticketsAdded }, "checkin: daily check-in complete");
    res.json({ streak: newStreak, bonusTickets: bonus, ticketsAdded, checkedInToday: true });
  } catch (err) {
    logger.error({ err }, "Error processing checkin");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
