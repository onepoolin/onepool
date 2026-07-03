/**
 * Daily Math Challenge.
 *
 * A new arithmetic problem is generated deterministically from today's IST date,
 * so every user sees the same question but the problem changes every day.
 *
 * Reward: 2 bonus tickets for a correct answer; 0 for wrong.
 * Limit:  one attempt per calendar day (IST). Wrong answers are still consumed.
 */

import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, ticketsTable, poolsTable } from "@workspace/db";
import { eq, like, sql } from "drizzle-orm";
import { validateBody, mathBodySchema } from "../middlewares/validateBody";
import { gameLimiter } from "../middlewares/rateLimiter";
import { logger } from "../lib/logger";

const router = Router();

function todayIST(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

/** Deterministic RNG seeded from a string (xmur3 + mulberry32) */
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

type Op = "+" | "-" | "×";

function todaysProblem(): { num1: number; operation: Op; num2: number; answer: number } {
  const rand = seededRand(`math-${todayIST()}`);
  const ops: Op[] = ["+", "-", "×"];
  const operation = ops[Math.floor(rand() * ops.length)]!;

  let num1: number, num2: number, answer: number;
  if (operation === "+") {
    num1 = Math.floor(rand() * 90) + 10;   // 10–99
    num2 = Math.floor(rand() * 90) + 10;
    answer = num1 + num2;
  } else if (operation === "-") {
    num1 = Math.floor(rand() * 80) + 20;   // 20–99
    num2 = Math.floor(rand() * (num1 - 1)) + 1;
    answer = num1 - num2;
  } else {
    num1 = Math.floor(rand() * 12) + 2;    // 2–13
    num2 = Math.floor(rand() * 12) + 2;
    answer = num1 * num2;
  }

  return { num1, operation, num2, answer };
}

async function hasPlayedToday(userId: number): Promise<boolean> {
  const prefix = `BONUS-MATH-${userId}-${todayIST()}`;
  const rows = await db
    .select({ id: ticketsTable.id })
    .from(ticketsTable)
    .where(like(ticketsTable.ticketNumber, `${prefix}%`))
    .limit(1);
  return rows.length > 0;
}

/** GET /games/math */
router.get("/games/math", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const [activePool] = await db
      .select({ id: poolsTable.id })
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);

    const playedToday = await hasPlayedToday(user.id);
    const canPlay = !playedToday && !!activePool;
    const { num1, operation, num2 } = todaysProblem();

    const nextPlayAt = playedToday
      ? (() => {
          const tomorrow = new Date(Date.now() + 330 * 60 * 1000);
          tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
          tomorrow.setUTCHours(0, 0, 0, 0);
          return new Date(tomorrow.getTime() - 330 * 60 * 1000).toISOString();
        })()
      : null;

    res.json({ canPlay, playedToday, num1, operation, num2, nextPlayAt });
  } catch (err) {
    logger.error({ err }, "Error fetching math status");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /games/math */
router.post("/games/math", gameLimiter, validateBody(mathBodySchema), async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    if (await hasPlayedToday(user.id)) {
      res.status(409).json({ error: "Already played today" });
      return;
    }

    const { num1, operation, num2, answer: correctAnswer } = todaysProblem();
    const userAnswer: number = req.body.answer;
    const correct = userAnswer === correctAnswer;
    const ticketsEarned = correct ? 2 : 0;

    // Record attempt regardless of correctness so they can't retry
    const [activePool] = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);

    if (!activePool) {
      res.status(409).json({ error: "No active pool — try again when a pool is open." });
      return;
    }

    const ts = Date.now();
    if (correct) {
      const entries = Array.from({ length: ticketsEarned }, (_, i) => ({
        poolId: activePool.id,
        userId: user.id,
        ticketNumber: `BONUS-MATH-${user.id}-${todayIST()}-${ts}-${i + 1}`,
      }));
      await db.insert(ticketsTable).values(entries);
      await db
        .update(poolsTable)
        .set({ ticketCount: sql`ticket_count + ${ticketsEarned}` })
        .where(eq(poolsTable.id, activePool.id));
    } else {
      // Insert a zero-value marker so hasPlayedToday() returns true (no retry today)
      await db.insert(ticketsTable).values({
        poolId: activePool.id,
        userId: user.id,
        ticketNumber: `BONUS-MATH-${user.id}-${todayIST()}-${ts}-wrong`,
      });
    }

    logger.info({ userId: user.id, correct, userAnswer, correctAnswer, ticketsEarned }, "math: game played");

    const message = correct
      ? `Correct! ${num1} ${operation} ${num2} = ${correctAnswer}. You earned 2 bonus tickets! 🎉`
      : `Not quite! The answer was ${correctAnswer}. Try again tomorrow!`;

    res.json({ correct, correctAnswer, ticketsEarned, message });
  } catch (err) {
    logger.error({ err }, "Error processing math challenge");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
