/**
 * Daily Higher or Lower Streak game.
 *
 * The number sequence is generated deterministically client-side using the same
 * seeded RNG algorithm. The GET endpoint returns only canPlay/playedToday status
 * so the full sequence is never exposed over the network.
 *
 * On POST, the server re-generates the same sequence from today's IST date seed
 * and validates the user's prediction sequence, awarding tickets based on streak.
 *
 * Rewards: streak ≥ 7 = 3 tickets, ≥ 5 = 2 tickets, ≥ 3 = 1 ticket, < 3 = 0.
 * Zero-reward plays write to game_plays only — never to ticketsTable.
 */

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, ticketsTable, poolsTable, gamePlaysTable } from "@workspace/db";
import { and, eq, sql } from "drizzle-orm";
import { validateBody, holBodySchema } from "../middlewares/validateBody";
import { gameLimiter } from "../middlewares/rateLimiter";
import { logger } from "../lib/logger";

const router = Router();

function todayIST(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

/** Deterministic RNG (xmur3 + mulberry32) — must match client-side implementation */
function seededRand(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let s = (h >>> 0) + 1;
  return () => {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function todaysNumbers(): number[] {
  const rand = seededRand(`hol-${todayIST()}`);
  return Array.from({ length: 10 }, () => Math.floor(rand() * 100) + 1);
}

async function hasPlayedToday(userId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: gamePlaysTable.id })
    .from(gamePlaysTable)
    .where(and(
      eq(gamePlaysTable.userId, userId),
      eq(gamePlaysTable.gameType, "hol"),
      eq(gamePlaysTable.dateIst, todayIST())
    ))
    .limit(1);
  return !!row;
}

/** GET /games/hol — status only; sequence is generated client-side */
router.get("/games/hol", async (req, res) => {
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
    logger.error({ err }, "Error fetching HOL status");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /games/hol */
router.post("/games/hol", gameLimiter, validateBody(holBodySchema), async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    if (await hasPlayedToday(user.id)) {
      res.status(409).json({ error: "Already played today" });
      return;
    }

    const { guesses } = req.body as { guesses: Array<"higher" | "lower"> };
    // Server re-generates the canonical sequence — client cannot fake a different one
    const numbers = todaysNumbers();

    let streak = 0;
    for (let i = 0; i < guesses.length && i < numbers.length - 1; i++) {
      const current = numbers[i]!;
      const next = numbers[i + 1]!;
      const expected = next > current ? "higher" : next < current ? "lower" : "same";
      if (guesses[i] === expected || expected === "same") {
        streak++;
      } else {
        break;
      }
    }

    let ticketsEarned = 0;
    if (streak >= 7) ticketsEarned = 3;
    else if (streak >= 5) ticketsEarned = 2;
    else if (streak >= 3) ticketsEarned = 1;

    // Always record play in game_plays first (prevents double-play regardless of pool state)
    await db.insert(gamePlaysTable).values({
      userId: user.id,
      gameType: "hol",
      dateIst: todayIST(),
      gameData: { streak, ticketsEarned } as unknown as Record<string, unknown>,
    });

    if (ticketsEarned > 0) {
      const [activePool] = await db
        .select()
        .from(poolsTable)
        .where(eq(poolsTable.status, "active"))
        .limit(1);

      if (!activePool) {
        // Play recorded; just return 0 tickets since no active pool
        logger.warn({ userId: user.id }, "hol: no active pool for ticket award");
        res.json({ streak, ticketsEarned: 0, message: "No active pool — tickets not awarded this time." });
        return;
      }

      const ts = Date.now();
      const tickets = Array.from({ length: ticketsEarned }, (_, i) => ({
        poolId: activePool.id,
        userId: user.id,
        ticketNumber: `BONUS-HOL-${user.id}-${todayIST()}-${ts}-${i + 1}`,
      }));
      await db.insert(ticketsTable).values(tickets);
      await db
        .update(poolsTable)
        .set({ ticketCount: sql`ticket_count + ${ticketsEarned}` })
        .where(eq(poolsTable.id, activePool.id));
    }

    let message = "";
    if (streak === 0) message = "Better luck tomorrow — even one correct prediction = progress!";
    else if (ticketsEarned === 0) message = `Streak of ${streak} — need 3+ to earn tickets. Try again tomorrow!`;
    else message = `🔥 Streak of ${streak}! You earned ${ticketsEarned} bonus ticket${ticketsEarned !== 1 ? "s" : ""}!`;

    logger.info({ userId: user.id, streak, ticketsEarned }, "hol: game played");
    res.json({ streak, ticketsEarned, message });
  } catch (err) {
    logger.error({ err }, "Error processing HOL game");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
