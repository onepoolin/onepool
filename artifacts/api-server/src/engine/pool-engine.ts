/**
 * Pool Engine — core business logic for automated pool lifecycle management.
 *
 * All calculation constants are configurable via getEngineConfig() which reads
 * from the settings table. Defaults match the original hardcoded values.
 *
 * Pot formula (daily contribution per subscriber):
 *   daily = price × (prizePct/100) ÷ daysPerMonth
 *   e.g. Basic ₹30 × 60% ÷ 30 = ₹0.60/day
 *
 * Lifecycle per calendar day (IST):
 *   drawHourIST → executeDraw()
 *   Next minute  → createDailyPool() + distributeDailyTickets()
 */

import { db } from "@workspace/db";
import {
  poolsTable,
  ticketsTable,
  usersTable,
  drawResultsTable,
  winEntriesTable,
  walletsTable,
  walletTransactionsTable,
  pushSubscriptionsTable,
  settingsTable,
} from "@workspace/db";
import { eq, lte, and, inArray, sql, isNotNull } from "drizzle-orm";
import { logger } from "../lib/logger";
import { sendPushNotification } from "../lib/push-service";

// ── Engine config ─────────────────────────────────────────────────────────────

export interface EngineConfig {
  prizePct: number;        // % of monthly revenue allocated to prize pool (default 60)
  daysPerMonth: number;    // divisor for monthly subscription to get daily pot (default 30)
  minPot: number;          // minimum pot in ₹ (default 10)
  priceBasic: number;      // ₹/month for Basic tier (default 30)
  priceStandard: number;   // ₹/month for Standard tier (default 99)
  pricePremium: number;    // ₹/month for Premium tier (default 299)
  grandPct: number;        // % of pot to the grand prize winner (default 20)
  runnerPct: number;       // % of pot shared among runner-up winners (default 20)
  runnerCount: number;     // number of runner-up winners (default 5)
  microPct: number;        // % of pot shared among micro winners (default 20)
  microCount: number;      // number of micro winners (default 50)
  drawHourIST: number;     // hour of day (IST, 0-23) when draw fires (default 20 = 8 PM)
}

export const ENGINE_CONFIG_DEFAULTS: EngineConfig = {
  prizePct: 60,
  daysPerMonth: 30,
  minPot: 10,
  priceBasic: 30,
  priceStandard: 99,
  pricePremium: 299,
  grandPct: 20,
  runnerPct: 20,
  runnerCount: 5,
  microPct: 20,
  microCount: 50,
  drawHourIST: 20,
};

const CONFIG_KEY_MAP: Record<keyof EngineConfig, string> = {
  prizePct: "engine_prize_pct",
  daysPerMonth: "engine_days_per_month",
  minPot: "engine_min_pot",
  priceBasic: "engine_price_basic",
  priceStandard: "engine_price_standard",
  pricePremium: "engine_price_premium",
  grandPct: "engine_grand_pct",
  runnerPct: "engine_runner_pct",
  runnerCount: "engine_runner_count",
  microPct: "engine_micro_pct",
  microCount: "engine_micro_count",
  drawHourIST: "engine_draw_hour_ist",
};

export async function getEngineConfig(): Promise<EngineConfig> {
  try {
    const rows = await db.select().from(settingsTable);
    const s = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return {
      prizePct:     parseFloat(s["engine_prize_pct"]     ?? String(ENGINE_CONFIG_DEFAULTS.prizePct)),
      daysPerMonth: parseInt(s["engine_days_per_month"]   ?? String(ENGINE_CONFIG_DEFAULTS.daysPerMonth), 10),
      minPot:       parseInt(s["engine_min_pot"]          ?? String(ENGINE_CONFIG_DEFAULTS.minPot), 10),
      priceBasic:   parseFloat(s["engine_price_basic"]    ?? String(ENGINE_CONFIG_DEFAULTS.priceBasic)),
      priceStandard:parseFloat(s["engine_price_standard"] ?? String(ENGINE_CONFIG_DEFAULTS.priceStandard)),
      pricePremium: parseFloat(s["engine_price_premium"]  ?? String(ENGINE_CONFIG_DEFAULTS.pricePremium)),
      grandPct:     parseFloat(s["engine_grand_pct"]      ?? String(ENGINE_CONFIG_DEFAULTS.grandPct)),
      runnerPct:    parseFloat(s["engine_runner_pct"]     ?? String(ENGINE_CONFIG_DEFAULTS.runnerPct)),
      runnerCount:  parseInt(s["engine_runner_count"]     ?? String(ENGINE_CONFIG_DEFAULTS.runnerCount), 10),
      microPct:     parseFloat(s["engine_micro_pct"]      ?? String(ENGINE_CONFIG_DEFAULTS.microPct)),
      microCount:   parseInt(s["engine_micro_count"]      ?? String(ENGINE_CONFIG_DEFAULTS.microCount), 10),
      drawHourIST:  parseInt(s["engine_draw_hour_ist"]    ?? String(ENGINE_CONFIG_DEFAULTS.drawHourIST), 10),
    };
  } catch (err) {
    logger.warn({ err }, "engine: failed to load config from settings — using defaults");
    return { ...ENGINE_CONFIG_DEFAULTS };
  }
}

export async function saveEngineConfig(patch: Partial<EngineConfig>): Promise<EngineConfig> {
  const entries = Object.entries(patch) as [keyof EngineConfig, number][];
  for (const [field, value] of entries) {
    const key = CONFIG_KEY_MAP[field];
    if (!key) continue;
    await db
      .insert(settingsTable)
      .values({ key, value: String(value) })
      .onConflictDoUpdate({ target: settingsTable.key, set: { value: String(value), updatedAt: new Date() } });
  }
  return getEngineConfig();
}

// ── IST helpers ──────────────────────────────────────────────────────────────

/** Returns current time shifted to IST (UTC+5:30). */
export function nowIST(): Date {
  return new Date(Date.now() + 330 * 60 * 1000);
}

/** Returns today's YYYY-MM-DD string in IST. */
export function todayIST(): string {
  return nowIST().toISOString().slice(0, 10);
}

/**
 * Returns the next upcoming draw time in UTC given a draw hour in IST.
 * If today's draw hour (IST) has already passed, returns tomorrow's.
 */
export function nextDrawAt(drawHourIST = 20): Date {
  // drawHourIST in IST = (drawHourIST - 5.5) hours in UTC
  const drawUTCHour = drawHourIST - 5;
  const drawUTCMinute = 30; // IST is UTC+5:30, so subtract 30 min from hour boundary

  const now = new Date();
  const todayDraw = new Date(Date.UTC(
    now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(),
    drawUTCHour < 0 ? drawUTCHour + 24 : drawUTCHour,
    drawUTCMinute, 0, 0
  ));
  if (now >= todayDraw) {
    return new Date(todayDraw.getTime() + 24 * 60 * 60 * 1000);
  }
  return todayDraw;
}

/** Returns a human-readable IST date label for a UTC timestamp. */
export function drawDateLabel(drawAt: Date): string {
  const ist = new Date(drawAt.getTime() + 330 * 60 * 1000);
  return ist.toLocaleDateString("en-IN", {
    day: "numeric", month: "long", timeZone: "UTC",
  });
}

// ── Pot calculation ──────────────────────────────────────────────────────────

export interface PotBreakdown {
  basicCount: number;
  standardCount: number;
  premiumCount: number;
  totalSubscribers: number;
  dailyPot: number;
  platformRetained: number;
  config: EngineConfig;
  breakdown: { tier: string; count: number; contribution: number; subtotal: number }[];
}

/** Daily pot contribution per paying subscriber by tier (in ₹). */
export function dailyContributionFromConfig(tier: string, cfg: EngineConfig): number {
  const priceMap: Record<string, number> = {
    basic: cfg.priceBasic,
    standard: cfg.priceStandard,
    premium: cfg.pricePremium,
  };
  const price = priceMap[tier] ?? 0;
  return Math.round((price * (cfg.prizePct / 100) / cfg.daysPerMonth) * 100) / 100;
}

export async function calculateDailyPot(cfgOverride?: EngineConfig): Promise<PotBreakdown> {
  const cfg = cfgOverride ?? await getEngineConfig();

  const users = await db
    .select({ tier: usersTable.tier })
    .from(usersTable)
    .where(inArray(usersTable.tier, ["basic", "standard", "premium"]));

  const counts: Record<string, number> = { basic: 0, standard: 0, premium: 0 };
  for (const u of users) counts[u.tier] = (counts[u.tier] ?? 0) + 1;

  const breakdown = ["basic", "standard", "premium"].map((tier) => {
    const count = counts[tier] ?? 0;
    const contribution = dailyContributionFromConfig(tier, cfg);
    return { tier, count, contribution, subtotal: Math.round(count * contribution * 100) / 100 };
  });

  const rawPot = breakdown.reduce((s, b) => s + b.subtotal, 0);
  const dailyPot = Math.max(cfg.minPot, Math.round(rawPot));

  // Platform retains the remainder after prize payouts
  const totalPrizePct = cfg.grandPct + cfg.runnerPct + cfg.microPct;
  const platformRetainedPct = Math.max(0, 100 - totalPrizePct);
  const platformRetained = Math.round(dailyPot * platformRetainedPct / 100);

  return {
    basicCount: counts.basic ?? 0,
    standardCount: counts.standard ?? 0,
    premiumCount: counts.premium ?? 0,
    totalSubscribers: users.length,
    dailyPot,
    platformRetained,
    config: cfg,
    breakdown,
  };
}

// ── Wallet helpers ────────────────────────────────────────────────────────────

async function getOrCreateWalletForUser(
  userId: number,
  tx?: Parameters<Parameters<typeof db.transaction>[0]>[0],
): Promise<typeof walletsTable.$inferSelect> {
  const conn = tx ?? db;
  const [existing] = await conn.select().from(walletsTable).where(eq(walletsTable.userId, userId));
  if (existing) return existing;
  const [created] = await conn.insert(walletsTable).values({ userId, balancePaise: 0 }).returning();
  return created;
}

// ── Pool creation ────────────────────────────────────────────────────────────

export async function createDailyPool(): Promise<typeof poolsTable.$inferSelect> {
  const cfg = await getEngineConfig();
  const { dailyPot } = await calculateDailyPot(cfg);

  await db
    .update(poolsTable)
    .set({ status: "closed" })
    .where(eq(poolsTable.status, "active"));

  const drawAt = nextDrawAt(cfg.drawHourIST);
  const dateLabel = drawDateLabel(drawAt);

  const [pool] = await db
    .insert(poolsTable)
    .values({
      name: `Daily Pool – ${dateLabel}`,
      type: "daily",
      status: "active",
      drawAt,
      totalPot: dailyPot,
      ticketCount: 0,
    })
    .returning();

  logger.info({ poolId: pool.id, dailyPot, drawAt }, "engine: created daily pool");
  return pool;
}

// ── Ticket distribution ──────────────────────────────────────────────────────

const TIER_TICKETS_ENGINE: Record<string, number> = { basic: 1, standard: 3, premium: 10 };

/** Activate any pending downgrade plans whose subscription period has now expired */
async function activateExpiredPendingPlans(): Promise<number> {
  const now = new Date();
  const expired = await db
    .select()
    .from(usersTable)
    .where(
      and(
        isNotNull(usersTable.pendingTier),
        lte(usersTable.subscriptionExpiresAt, now),
      )
    );

  if (expired.length === 0) return 0;

  for (const user of expired) {
    const newTier = user.pendingTier!;
    const newTickets = TIER_TICKETS_ENGINE[newTier] ?? 0;
    await db
      .update(usersTable)
      .set({
        tier: newTier,
        ticketsPerDay: newTickets,
        subscriptionPlan: user.pendingSubscriptionPlan,
        subscriptionExpiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000),
        pendingTier: null,
        pendingSubscriptionPlan: null,
      })
      .where(eq(usersTable.id, user.id));
    logger.info({ userId: user.id, newTier }, "engine: pending downgrade activated");
  }
  return expired.length;
}

export async function distributeDailyTickets(poolId: number): Promise<number> {
  // Activate any pending downgrade plans first so users get the right ticket count
  await activateExpiredPendingPlans();

  const [pool] = await db.select().from(poolsTable).where(eq(poolsTable.id, poolId));
  if (!pool) throw new Error(`Pool ${poolId} not found`);

  const existingTickets = await db
    .select({ userId: ticketsTable.userId })
    .from(ticketsTable)
    .where(eq(ticketsTable.poolId, poolId));

  const alreadyDistributed = new Set(existingTickets.map((t) => t.userId));

  const eligibleUsers = await db
    .select()
    .from(usersTable)
    .where(inArray(usersTable.tier, ["basic", "standard", "premium"]));

  const newUsers = eligibleUsers.filter((u) => !alreadyDistributed.has(u.id));
  if (newUsers.length === 0) {
    logger.info({ poolId }, "engine: no new users to distribute tickets to");
    return 0;
  }

  const newTickets = newUsers.flatMap((user) =>
    Array.from({ length: user.ticketsPerDay }, (_, i) => ({
      poolId,
      userId: user.id,
      ticketNumber: `${poolId}-${user.id}-${i + 1}-${crypto.randomUUID()}`,
    }))
  );

  if (newTickets.length > 0) {
    await db.insert(ticketsTable).values(newTickets);
    await db
      .update(poolsTable)
      .set({ ticketCount: sql`ticket_count + ${newTickets.length}` })
      .where(eq(poolsTable.id, poolId));
  }

  logger.info({ poolId, distributed: newTickets.length, users: newUsers.length }, "engine: tickets distributed");
  return newTickets.length;
}

// ── Draw execution ───────────────────────────────────────────────────────────

export async function executeDraw(poolId: number): Promise<{ drawId: number; winnerCount: number }> {
  const cfg = await getEngineConfig();

  // Wrap entire draw in a DB transaction with pessimistic row lock.
  // SELECT … FOR UPDATE ensures only one concurrent executeDraw can proceed;
  // the second caller will wait for the lock and see status = "completed",
  // preventing double prize payouts.
  const { drawId, winnerCount, grandPrize, pool: completedPool, allEntries } = await db.transaction(async (tx) => {
    const locked = await tx.execute(
      sql`SELECT id, status FROM pools WHERE id = ${poolId} FOR UPDATE`
    );
    const lockedPool = (locked.rows?.[0] ?? null) as { id: number; status: string } | null;
    if (!lockedPool) throw new Error(`Pool ${poolId} not found`);
    if (lockedPool.status !== "active") throw new Error(`Pool ${poolId} is not active (status: ${lockedPool.status})`);

    const [pool] = await tx.select().from(poolsTable).where(eq(poolsTable.id, poolId));

    const tickets = await tx
      .select({ userId: ticketsTable.userId })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, poolId));

    if (tickets.length === 0) {
      logger.warn({ poolId }, "engine: draw skipped — no tickets in pool");
      await tx.update(poolsTable).set({ status: "completed" }).where(eq(poolsTable.id, poolId));
      return { drawId: -1, winnerCount: 0, grandPrize: 0, pool, allEntries: [] };
    }

    // Fisher-Yates shuffle using crypto.randomInt (CSPRNG)
    const { randomInt } = await import("node:crypto");
    const shuffled = [...tickets];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = randomInt(0, i + 1);
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    // Deduplicate: each user wins at most one prize per draw
    const seen = new Set<number>();
    const uniqueUserIds: number[] = [];
    for (const ticket of shuffled) {
      if (!seen.has(ticket.userId)) {
        seen.add(ticket.userId);
        uniqueUserIds.push(ticket.userId);
      }
    }

    if (uniqueUserIds.length === 0) {
      logger.warn({ poolId }, "engine: draw skipped — no unique users after dedup");
      await tx.update(poolsTable).set({ status: "completed" }).where(eq(poolsTable.id, poolId));
      return { drawId: -1, winnerCount: 0, grandPrize: 0, pool, allEntries: [] };
    }

    const grandUserId = uniqueUserIds[0];
    const runnerIds = uniqueUserIds.slice(1, 1 + cfg.runnerCount);
    const microIds  = uniqueUserIds.slice(1 + cfg.runnerCount, 1 + cfg.runnerCount + cfg.microCount);

    const totalPot = pool.totalPot;

    const grandPrize  = Math.round(totalPot * (cfg.grandPct  / 100) * 100) / 100;
    const runnerPrize = runnerIds.length > 0
      ? Math.round((totalPot * (cfg.runnerPct / 100) / runnerIds.length) * 100) / 100
      : 0;
    const microPrize  = microIds.length > 0
      ? Math.round((totalPot * (cfg.microPct  / 100) / microIds.length)  * 100) / 100
      : 0;

    const getDisplayName = async (userId: number) => {
      const [u] = await tx.select().from(usersTable).where(eq(usersTable.id, userId));
      return u?.name ?? u?.email ?? `User #${userId}`;
    };

    const [drawResult] = await tx
      .insert(drawResultsTable)
      .values({
        poolId,
        poolName: pool.name,
        totalPot,
        winnerCount: 1 + runnerIds.length + microIds.length,
      })
      .returning();

    const allEntries = [
      {
        drawId: drawResult.id,
        userId: grandUserId,
        userName: await getDisplayName(grandUserId),
        prizeType: "grand",
        prizeAmount: grandPrize,
        paidOut: true,
      },
      ...(await Promise.all(
        runnerIds.map(async (uid) => ({
          drawId: drawResult.id,
          userId: uid,
          userName: await getDisplayName(uid),
          prizeType: "runner_up",
          prizeAmount: runnerPrize,
          paidOut: true,
        }))
      )),
      ...(await Promise.all(
        microIds.map(async (uid) => ({
          drawId: drawResult.id,
          userId: uid,
          userName: await getDisplayName(uid),
          prizeType: "micro",
          prizeAmount: microPrize,
          paidOut: true,
        }))
      )),
    ];

    if (allEntries.length > 0) {
      await tx.insert(winEntriesTable).values(allEntries);
    }

    // Credit wallets and mark pool completed — all within the same transaction
    const prizeLabels: Record<string, string> = {
      grand: "🏆 Grand Prize",
      runner_up: "🥈 Runner-Up Prize",
      micro: "⚡ Micro Prize",
    };

    for (const entry of allEntries) {
      const wallet = await getOrCreateWalletForUser(entry.userId, tx);
      const prizePaise = Math.round(entry.prizeAmount * 100);
      await tx
        .update(walletsTable)
        .set({ balancePaise: sql`balance_paise + ${prizePaise}` })
        .where(eq(walletsTable.id, wallet.id));
      await tx.insert(walletTransactionsTable).values({
        walletId: wallet.id,
        amountPaise: prizePaise,
        type: "prize",
        status: "completed",
        note: `${prizeLabels[entry.prizeType] ?? "Prize"} — ${pool.name} · ₹${entry.prizeAmount.toFixed(2)}`,
      });
      logger.info({ userId: entry.userId, prizePaise, prizeType: entry.prizeType }, "engine: wallet credited");
    }

    await tx.update(poolsTable).set({ status: "completed" }).where(eq(poolsTable.id, poolId));

    return { drawId: drawResult.id, winnerCount: allEntries.length, grandPrize, pool, allEntries };
  });

  logger.info({ poolId, drawId, winnerCount, totalPot: completedPool?.totalPot }, "engine: draw complete");

  // Send push notifications (best-effort, non-blocking — outside transaction)
  setImmediate(async () => {
    try {
      const subs = await db.select().from(pushSubscriptionsTable);
      await Promise.allSettled(
        subs.map((sub) =>
          sendPushNotification(
            { endpoint: sub.endpoint, p256dh: sub.p256dh, authKey: sub.authKey },
            {
              title: "🎉 Draw Complete! Check your results!",
              body: `Today's grand winner takes ₹${grandPrize.toFixed(2)}. Winnings credited to wallets!`,
              url: "/dashboard",
            }
          )
        )
      );
      logger.info({ subs: subs.length }, "engine: push notifications sent");
    } catch (err) {
      logger.warn({ err }, "engine: push notification send failed");
    }
  });

  return { drawId, winnerCount };
}

// ── Daily cycle ──────────────────────────────────────────────────────────────

export async function runDailyCycle(): Promise<{ poolId: number; distributed: number; potBreakdown: PotBreakdown }> {
  const cfg = await getEngineConfig();
  const drawAt = nextDrawAt(cfg.drawHourIST);

  const existing = await db
    .select()
    .from(poolsTable)
    .where(and(eq(poolsTable.status, "active"), eq(poolsTable.drawAt, drawAt)));

  let pool = existing[0];
  let isNew = false;

  if (!pool) {
    pool = await createDailyPool();
    isNew = true;
  } else {
    const { dailyPot } = await calculateDailyPot(cfg);
    if (pool.totalPot !== dailyPot) {
      await db.update(poolsTable).set({ totalPot: dailyPot }).where(eq(poolsTable.id, pool.id));
      pool = { ...pool, totalPot: dailyPot };
      logger.info({ poolId: pool.id, dailyPot }, "engine: updated pool pot from subscriber count");
    }
  }

  const distributed = await distributeDailyTickets(pool.id);
  const potBreakdown = await calculateDailyPot(cfg);

  logger.info({ poolId: pool.id, isNew, distributed }, "engine: daily cycle complete");
  return { poolId: pool.id, distributed, potBreakdown };
}

// ── Scheduled pool opener ─────────────────────────────────────────────────────

/**
 * Finds pending pools whose openAt time has passed and activates them,
 * distributing tickets to each newly-opened pool.
 */
export async function checkAndOpenScheduledPools(): Promise<{ opened: number }> {
  const now = new Date();

  // Only open one scheduled pool per tick (the earliest by openAt).
  // Maintaining the single-active-pool invariant: close any existing active pool first.
  const [nextPending] = await db
    .select()
    .from(poolsTable)
    .where(
      and(
        eq(poolsTable.status, "pending"),
        isNotNull(poolsTable.openAt),
        lte(poolsTable.openAt, now)
      )
    )
    .orderBy(poolsTable.openAt)
    .limit(1);

  if (!nextPending) return { opened: 0 };

  // Close any currently active pools before activating the scheduled one
  await db
    .update(poolsTable)
    .set({ status: "closed" })
    .where(eq(poolsTable.status, "active"));

  await db.update(poolsTable).set({ status: "active" }).where(eq(poolsTable.id, nextPending.id));

  try {
    await distributeDailyTickets(nextPending.id);
  } catch (err) {
    logger.warn({ err, poolId: nextPending.id }, "engine: failed to distribute tickets to newly opened pool");
  }

  logger.info({ poolId: nextPending.id }, "engine: opened scheduled pool");
  return { opened: 1 };
}

// ── Draw check ───────────────────────────────────────────────────────────────

export async function checkAndRunDraw(): Promise<{ ran: boolean; drawId?: number; winnerCount?: number }> {
  const now = new Date();

  const [overduePools] = await db
    .select()
    .from(poolsTable)
    .where(and(eq(poolsTable.status, "active"), lte(poolsTable.drawAt, now)));

  if (!overduePools) return { ran: false };

  logger.info({ poolId: overduePools.id }, "engine: draw time reached, running draw");
  const result = await executeDraw(overduePools.id);
  return { ran: true, ...result };
}
