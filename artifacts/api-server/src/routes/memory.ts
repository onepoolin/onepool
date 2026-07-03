/**
 * Daily Memory Card Match game.
 *
 * A 4×4 grid of 8 emoji pairs played entirely client-side.
 * The backend records completion and awards 2 bonus tickets if the user
 * matched all pairs within the time limit.
 *
 * Zero-reward plays write to game_plays only — never to ticketsTable.
 */

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, ticketsTable, poolsTable, gamePlaysTable } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { validateBody, memoryBodySchema } from "../middlewares/validateBody";
import { gameLimiter } from "../middlewares/rateLimiter";
import { logger } from "../lib/logger";

const router = Router();

function todayIST(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

async function hasPlayedToday(userId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: gamePlaysTable.id })
    .from(gamePlaysTable)
    .where(and(
      eq(gamePlaysTable.userId, userId),
      eq(gamePlaysTable.gameType, "memory"),
      eq(gamePlaysTable.dateIst, todayIST())
    ))
    .limit(1);
  return !!row;
}

/** GET /games/memory */
router.get("/games/memory", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const playedToday = await hasPlayedToday(user.id);
    const [activePool] = await db
      .select({ id: poolsTable.id })
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);
    const canPlay = !playedToday && !!activePool;

    res.json({ canPlay, playedToday });
  } catch (err) {
    logger.error({ err }, "Error fetching memory status");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /games/memory */
router.post("/games/memory", gameLimiter, validateBody(memoryBodySchema), async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    if (await hasPlayedToday(user.id)) {
      res.status(409).json({ error: "Already played today" });
      return;
    }

    const { completed } = req.body as { completed: boolean };
    const ticketsEarned = completed ? 2 : 0;

    // Always record play in game_plays first (prevents double-play regardless of pool state)
    await db.insert(gamePlaysTable).values({
      userId: user.id,
      gameType: "memory",
      dateIst: todayIST(),
      gameData: { completed, ticketsEarned } as unknown as Record<string, unknown>,
    });

    if (ticketsEarned > 0) {
      const [activePool] = await db
        .select()
        .from(poolsTable)
        .where(eq(poolsTable.status, "active"))
        .limit(1);

      if (!activePool) {
        logger.warn({ userId: user.id }, "memory: no active pool for ticket award");
        res.json({ completed, ticketsEarned: 0, message: "No active pool — tickets not awarded this time." });
        return;
      }

      const ts = Date.now();
      const tickets = Array.from({ length: ticketsEarned }, (_, i) => ({
        poolId: activePool.id,
        userId: user.id,
        ticketNumber: `BONUS-MEMORY-${user.id}-${todayIST()}-${ts}-${i + 1}`,
      }));
      await db.insert(ticketsTable).values(tickets);
      await db
        .update(poolsTable)
        .set({ ticketCount: sql`ticket_count + ${ticketsEarned}` })
        .where(eq(poolsTable.id, activePool.id));
    }

    const message = completed
      ? "🎉 Amazing memory! All pairs matched! You earned 2 bonus tickets!"
      : "Time's up! Keep practising — the cards reset tomorrow.";

    logger.info({ userId: user.id, completed, ticketsEarned }, "memory: game played");
    res.json({ completed, ticketsEarned, message });
  } catch (err) {
    logger.error({ err }, "Error processing memory game");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
