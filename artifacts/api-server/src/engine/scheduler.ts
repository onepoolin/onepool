/**
 * Scheduler — drives the pool engine on a tick-based loop.
 *
 * Every TICK_MS (30 seconds):
 *   In "daily" mode:
 *     1. If no active pool exists for today (IST) → run daily cycle
 *     2. If an active pool's drawAt has passed      → run draw
 *   In "paused" mode:
 *     Ticks continue (timestamps updated) but no auto-cycle or auto-draw fires.
 *     Manual triggers (run-cycle, run-draw) still work via the API routes.
 */

import { runDailyCycle, checkAndRunDraw, checkAndOpenScheduledPools, todayIST } from "./pool-engine";
import { db } from "@workspace/db";
import { poolsTable, settingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { logger } from "../lib/logger";

const TICK_MS = 30_000; // 30 seconds

export type EngineMode = "paused" | "daily";

export interface SchedulerState {
  running: boolean;
  mode: EngineMode;
  startedAt: string | null;
  lastTickAt: string | null;
  lastCycleAt: string | null;
  lastCycleResult: { poolId: number; distributed: number; istDate: string } | null;
  lastDrawAt: string | null;
  lastDrawResult: { drawId: number; winnerCount: number } | null;
  nextTickAt: string | null;
  errors: { at: string; message: string }[];
}

const state: SchedulerState = {
  running: false,
  mode: "paused",
  startedAt: null,
  lastTickAt: null,
  lastCycleAt: null,
  lastCycleResult: null,
  lastDrawAt: null,
  lastDrawResult: null,
  nextTickAt: null,
  errors: [],
};

function recordError(err: unknown) {
  const message = err instanceof Error ? err.message : String(err);
  state.errors = [{ at: new Date().toISOString(), message }, ...state.errors.slice(0, 9)];
}

let intervalHandle: ReturnType<typeof setInterval> | null = null;

async function tick() {
  state.lastTickAt = new Date().toISOString();
  state.nextTickAt = new Date(Date.now() + TICK_MS).toISOString();

  // In paused mode: keep ticking (so timestamps stay fresh) but skip automation
  if (state.mode === "paused") return;

  try {
    // 1. Ensure today's pool exists and has a correct pot
    const istDate = todayIST();
    const activePools = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);

    if (activePools.length === 0) {
      logger.info("scheduler: no active pool found — running daily cycle");
      try {
        const result = await runDailyCycle();
        state.lastCycleAt = new Date().toISOString();
        state.lastCycleResult = { poolId: result.poolId, distributed: result.distributed, istDate };
        logger.info(result, "scheduler: daily cycle complete");
      } catch (err) {
        logger.error({ err }, "scheduler: daily cycle failed");
        recordError(err);
      }
    } else {
      // Pool exists — distribute any new subscribers' tickets and refresh pot if stale
      try {
        const result = await runDailyCycle();
        if (result.distributed > 0) {
          logger.info({ distributed: result.distributed, poolId: result.poolId }, "scheduler: distributed new subscriber tickets");
        }
      } catch (err) {
        logger.error({ err }, "scheduler: ticket distribution check failed");
        recordError(err);
      }
    }

    // 2. Open any scheduled pools whose openAt has passed
    try {
      const opened = await checkAndOpenScheduledPools();
      if (opened.opened > 0) {
        logger.info({ opened: opened.opened }, "scheduler: opened scheduled pools");
      }
    } catch (err) {
      logger.error({ err }, "scheduler: failed to open scheduled pools");
      recordError(err);
    }

    // 3. Check if any overdue draw needs to run
    const drawResult = await checkAndRunDraw();
    if (drawResult.ran) {
      state.lastDrawAt = new Date().toISOString();
      state.lastDrawResult = { drawId: drawResult.drawId ?? -1, winnerCount: drawResult.winnerCount ?? 0 };
      // After draw, immediately kick off the next day's cycle
      try {
        const cycleResult = await runDailyCycle();
        state.lastCycleAt = new Date().toISOString();
        state.lastCycleResult = { poolId: cycleResult.poolId, distributed: cycleResult.distributed, istDate: todayIST() };
        logger.info(cycleResult, "scheduler: post-draw cycle complete");
      } catch (err) {
        logger.error({ err }, "scheduler: post-draw cycle failed");
        recordError(err);
      }
    }
  } catch (err) {
    logger.error({ err }, "scheduler: tick error");
    recordError(err);
  }
}

export function startScheduler(mode?: EngineMode) {
  if (mode !== undefined) state.mode = mode;
  if (state.running) return;
  state.running = true;
  state.startedAt = new Date().toISOString();

  logger.info({ mode: state.mode }, "scheduler: starting — will tick every 30s");

  // Kick off immediately so the first tick doesn't wait 30s
  tick().catch((err) => logger.error({ err }, "scheduler: initial tick failed"));

  intervalHandle = setInterval(() => {
    tick().catch((err) => logger.error({ err }, "scheduler: tick error"));
  }, TICK_MS);
}

export function stopScheduler() {
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
  state.running = false;
  logger.info("scheduler: stopped");
}

export function setSchedulerMode(mode: EngineMode) {
  state.mode = mode;
  logger.info({ mode }, "scheduler: mode changed");
}

export function getSchedulerState(): SchedulerState {
  return { ...state };
}

/** Reads engine_mode from the settings table; returns "paused" if not set. */
export async function loadEngineMode(): Promise<EngineMode> {
  try {
    const [row] = await db
      .select()
      .from(settingsTable)
      .where(eq(settingsTable.key, "engine_mode"));
    const val = row?.value;
    if (val === "daily" || val === "paused") return val;
  } catch (err) {
    logger.warn({ err }, "scheduler: failed to load engine_mode from settings — defaulting to paused");
  }
  return "paused";
}

/** Persists engine_mode to the settings table. */
export async function saveEngineMode(mode: EngineMode): Promise<void> {
  await db
    .insert(settingsTable)
    .values({ key: "engine_mode", value: mode })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value: mode, updatedAt: new Date() } });
}
