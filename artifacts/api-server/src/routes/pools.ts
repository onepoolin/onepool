import { Router } from "express";
import { db } from "@workspace/db";
import { poolsTable, ticketsTable, usersTable } from "@workspace/db";
import { eq, and, count } from "drizzle-orm";
import { getAuth } from "@clerk/express";
import { logger } from "../lib/logger";

const router = Router();

router.get("/pools/active", async (_req, res) => {
  try {
    const [pool] = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .orderBy(poolsTable.drawAt)
      .limit(1);

    if (!pool) {
      res.status(404).json({ error: "No active pool" });
      return;
    }
    res.json(pool);
  } catch (err) {
    logger.error({ err }, "Error fetching active pool");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/pools/stats", async (_req, res) => {
  try {
    const [pool] = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .orderBy(poolsTable.drawAt)
      .limit(1);

    if (!pool) {
      res.json({
        totalPot: 0,
        ticketCount: 0,
        participantCount: 0,
        drawAt: new Date().toISOString(),
        secondsRemaining: 0,
        grandPrize: 0,
        runnerUpPrize: 0,
        microPrize: 0,
      });
      return;
    }

    const participantsResult = await db
      .select({ count: count() })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, pool.id));

    const participantCount = Number(participantsResult[0]?.count ?? 0);

    const now = new Date();
    const drawAt = pool.drawAt ? new Date(pool.drawAt) : null;
    const secondsRemaining = drawAt ? Math.max(0, Math.floor((drawAt.getTime() - now.getTime()) / 1000)) : 0;

    const totalPot = pool.totalPot;
    const grandPrize = Math.floor(totalPot * 0.20);
    const runnerUpPrize = Math.floor((totalPot * 0.20) / 5);
    const microPrize = Math.floor((totalPot * 0.20) / 50);

    res.json({
      totalPot,
      ticketCount: pool.ticketCount,
      participantCount,
      drawAt: pool.drawAt?.toISOString() ?? null,
      secondsRemaining,
      grandPrize,
      runnerUpPrize,
      microPrize,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching pool stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/pools/:poolId", async (req, res) => {
  try {
    const poolId = parseInt(req.params.poolId);
    if (isNaN(poolId)) {
      res.status(400).json({ error: "Invalid pool ID" });
      return;
    }

    const [pool] = await db.select().from(poolsTable).where(eq(poolsTable.id, poolId));
    if (!pool) {
      res.status(404).json({ error: "Pool not found" });
      return;
    }

    res.json(pool);
  } catch (err) {
    logger.error({ err }, "Error fetching pool");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/tickets/my", async (req, res) => {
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

    const [activePool] = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);

    if (!activePool) {
      res.json([]);
      return;
    }

    const tickets = await db
      .select()
      .from(ticketsTable)
      .where(and(eq(ticketsTable.userId, user.id), eq(ticketsTable.poolId, activePool.id)));

    res.json(tickets);
  } catch (err) {
    logger.error({ err }, "Error fetching tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
