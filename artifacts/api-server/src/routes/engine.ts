import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  runDailyCycle,
  checkAndRunDraw,
  calculateDailyPot,
  getEngineConfig,
  saveEngineConfig,
  ENGINE_CONFIG_DEFAULTS,
} from "../engine/pool-engine";
import {
  getSchedulerState,
  startScheduler,
  stopScheduler,
  setSchedulerMode,
  saveEngineMode,
  type EngineMode,
} from "../engine/scheduler";
import { logger } from "../lib/logger";

const router = Router();

async function checkAdmin(req: any, res: any): Promise<boolean> {
  const auth = getAuth(req);
  if (!auth.userId) {
    logger.warn({ path: req.path }, "admin auth failed: no userId");
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
  if (!user || !user.isAdmin) {
    logger.warn({ clerkId: auth.userId, path: req.path }, "admin auth failed: not admin");
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

/** GET /admin/engine/status — engine + scheduler state + live pot breakdown */
router.get("/admin/engine/status", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const scheduler = getSchedulerState();
    const pot = await calculateDailyPot();
    res.json({ scheduler, pot });
  } catch (err) {
    logger.error({ err }, "engine status error");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /admin/engine/start — start (or resume) the scheduler */
router.post("/admin/engine/start", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    startScheduler();
    res.json({ ok: true, scheduler: getSchedulerState() });
  } catch (err) {
    logger.error({ err }, "engine start error");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /admin/engine/stop — stop the scheduler */
router.post("/admin/engine/stop", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    stopScheduler();
    res.json({ ok: true, scheduler: getSchedulerState() });
  } catch (err) {
    logger.error({ err }, "engine stop error");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /admin/engine/set-mode — set engine mode (paused | daily) */
router.post("/admin/engine/set-mode", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { mode } = req.body as { mode: EngineMode };
    if (mode !== "paused" && mode !== "daily") {
      res.status(400).json({ error: "mode must be 'paused' or 'daily'" });
      return;
    }
    setSchedulerMode(mode);
    await saveEngineMode(mode);
    // Auto-start scheduler if it was stopped when switching to daily mode
    if (mode === "daily") {
      startScheduler();
    }
    res.json({ ok: true, mode, scheduler: getSchedulerState() });
  } catch (err) {
    logger.error({ err }, "engine set-mode error");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** GET /admin/engine/config — get engine calculation config */
router.get("/admin/engine/config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const config = await getEngineConfig();
    res.json({ config, defaults: ENGINE_CONFIG_DEFAULTS });
  } catch (err) {
    logger.error({ err }, "engine config get error");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /admin/engine/config — update engine calculation config */
router.post("/admin/engine/config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const patch = req.body as Partial<import("../engine/pool-engine").EngineConfig>;
    const config = await saveEngineConfig(patch);
    res.json({ config, defaults: ENGINE_CONFIG_DEFAULTS });
  } catch (err) {
    logger.error({ err }, "engine config set error");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /admin/engine/run-cycle — manually trigger the daily cycle */
router.post("/admin/engine/run-cycle", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const result = await runDailyCycle();
    res.json(result);
  } catch (err) {
    logger.error({ err }, "engine run-cycle error");
    const msg = err instanceof Error ? err.message : "Internal server error";
    res.status(500).json({ error: msg });
  }
});

/** POST /admin/engine/run-draw — manually check and fire the draw */
router.post("/admin/engine/run-draw", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const result = await checkAndRunDraw();
    if (!result.ran) {
      res.status(400).json({ error: "No active pool with a passed draw time. Use Pools tab to run draw manually." });
      return;
    }
    res.json(result);
  } catch (err) {
    logger.error({ err }, "engine run-draw error");
    const msg = err instanceof Error ? err.message : "Internal server error";
    res.status(500).json({ error: msg });
  }
});

export default router;
