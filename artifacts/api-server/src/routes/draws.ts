import { Router } from "express";
import { db } from "@workspace/db";
import { drawResultsTable, winEntriesTable } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

router.get("/draws/history", async (_req, res) => {
  try {
    const draws = await db
      .select()
      .from(drawResultsTable)
      .orderBy(desc(drawResultsTable.drawnAt))
      .limit(20);

    const results = await Promise.all(
      draws.map(async (draw) => {
        const winners = await db
          .select()
          .from(winEntriesTable)
          .where(eq(winEntriesTable.drawId, draw.id));

        const grandWinner = winners.find((w) => w.prizeType === "grand") ?? null;
        const runners = winners.filter((w) => w.prizeType === "runner_up");
        const microWinners = winners.filter((w) => w.prizeType === "micro");

        return {
          ...draw,
          drawnAt: draw.drawnAt.toISOString(),
          grandWinner,
          runners,
          microWinners,
        };
      })
    );

    res.json(results);
  } catch (err) {
    logger.error({ err }, "Error fetching draw history");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/draws/latest", async (_req, res) => {
  try {
    const [draw] = await db
      .select()
      .from(drawResultsTable)
      .orderBy(desc(drawResultsTable.drawnAt))
      .limit(1);

    if (!draw) {
      res.json(null);
      return;
    }

    const winners = await db
      .select()
      .from(winEntriesTable)
      .where(eq(winEntriesTable.drawId, draw.id));

    const grandWinner = winners.find((w) => w.prizeType === "grand") ?? null;
    const runners = winners.filter((w) => w.prizeType === "runner_up");
    const microWinners = winners.filter((w) => w.prizeType === "micro");

    res.json({
      ...draw,
      drawnAt: draw.drawnAt.toISOString(),
      grandWinner,
      runners,
      microWinners,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching latest draw");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/draws/:drawId/winners", async (req, res) => {
  try {
    const drawId = parseInt(req.params.drawId);
    if (isNaN(drawId)) {
      res.status(400).json({ error: "Invalid draw ID" });
      return;
    }

    const winners = await db
      .select()
      .from(winEntriesTable)
      .where(eq(winEntriesTable.drawId, drawId));

    res.json(winners);
  } catch (err) {
    logger.error({ err }, "Error fetching draw winners");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
