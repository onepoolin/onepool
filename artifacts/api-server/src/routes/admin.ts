import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import {
  usersTable,
  poolsTable,
  ticketsTable,
  drawResultsTable,
  winEntriesTable,
  settingsTable,
  walletsTable,
  walletTransactionsTable,
  kycSubmissionsTable,
  referralsTable,
  adminAuditLogTable,
  fraudEventsTable,
  referralCommissionsTable,
} from "@workspace/db";
import { eq, count, desc, gte, lte, sql, and, inArray, lt, ilike, or, isNotNull, isNull } from "drizzle-orm";
import { updateRiskScore } from "../lib/fraud";
import { logger } from "../lib/logger";
import { getErrors } from "../lib/error-buffer";
import { logAdminAction } from "../lib/audit";

const router = Router();

async function checkAdmin(req: any, res: any): Promise<boolean> {
  const auth = getAuth(req);
  if (!auth.userId) {
    logger.warn({ path: req.path }, "admin auth failed: no userId");
    res.status(401).json({ error: "Unauthorized" });
    return false;
  }
  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.clerkId, auth.userId));
  if (!user || !user.isAdmin) {
    logger.warn({ clerkId: auth.userId, path: req.path }, "admin auth failed: not admin");
    res.status(403).json({ error: "Forbidden" });
    return false;
  }
  return true;
}

async function getAdminEmail(req: any): Promise<string> {
  const auth = getAuth(req);
  if (!auth.userId) return "unknown";
  const [user] = await db
    .select({ email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.clerkId, auth.userId));
  return user?.email ?? "unknown";
}

router.get("/admin/stats", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [userCount] = await db.select({ count: count() }).from(usersTable);
    const [drawCount] = await db.select({ count: count() }).from(drawResultsTable);
    const [ticketCount] = await db.select({ count: count() }).from(ticketsTable);

    const tierCounts = await db
      .select({ tier: usersTable.tier, count: count() })
      .from(usersTable)
      .groupBy(usersTable.tier);

    const tierMap: Record<string, number> = {};
    for (const row of tierCounts) tierMap[row.tier] = Number(row.count);

    const activeSubscribers =
      (tierMap["basic"] ?? 0) + (tierMap["standard"] ?? 0) + (tierMap["premium"] ?? 0);

    const totalRevenue =
      (tierMap["basic"] ?? 0) * 30 +
      (tierMap["standard"] ?? 0) * 99 +
      (tierMap["premium"] ?? 0) * 299;

    const platformRevenue = Math.floor(totalRevenue * 0.4);

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const [todayTickets] = await db
      .select({ count: count() })
      .from(ticketsTable)
      .where(gte(ticketsTable.createdAt, todayStart));

    const pendingWins = await db
      .select({ count: count() })
      .from(winEntriesTable)
      .where(eq(winEntriesTable.paidOut, false));

    res.json({
      totalUsers: Number(userCount.count),
      activeSubscribers,
      totalRevenue,
      platformRevenue,
      pendingPayouts: Number(pendingWins[0]?.count ?? 0),
      totalDrawsRun: Number(drawCount.count),
      todayTickets: Number(todayTickets?.count ?? 0),
      tierBreakdown: {
        basic: tierMap["basic"] ?? 0,
        standard: tierMap["standard"] ?? 0,
        premium: tierMap["premium"] ?? 0,
      },
    });
  } catch (err) {
    logger.error({ err }, "Error fetching admin stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/users", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const users = await db
      .select({
        id: usersTable.id,
        clerkId: usersTable.clerkId,
        email: usersTable.email,
        name: usersTable.name,
        tier: usersTable.tier,
        ticketsPerDay: usersTable.ticketsPerDay,
        isAdmin: usersTable.isAdmin,
        emailVerified: usersTable.emailVerified,
        stripeSubscriptionId: usersTable.stripeSubscriptionId,
        createdAt: usersTable.createdAt,
        bannedAt: usersTable.bannedAt,
        bannedReason: usersTable.bannedReason,
        banExpiresAt: usersTable.banExpiresAt,
      })
      .from(usersTable)
      .orderBy(desc(usersTable.createdAt))
      .limit(100);
    res.json(users);
  } catch (err) {
    logger.error({ err }, "Error fetching users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/pools", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const pools = await db
      .select()
      .from(poolsTable)
      .orderBy(desc(poolsTable.createdAt))
      .limit(50);

    // Count distinct participants per pool
    const poolIds = pools.map((p) => p.id);
    const participantRows = poolIds.length > 0
      ? await db
          .select({ poolId: ticketsTable.poolId, participantCount: sql<number>`COUNT(DISTINCT ${ticketsTable.userId})::int` })
          .from(ticketsTable)
          .where(inArray(ticketsTable.poolId, poolIds))
          .groupBy(ticketsTable.poolId)
      : [];
    const participantMap = new Map(participantRows.map((r) => [r.poolId, r.participantCount]));

    res.json(pools.map((p) => ({ ...p, participantCount: participantMap.get(p.id) ?? 0 })));
  } catch (err) {
    logger.error({ err }, "Error fetching pools");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/pools", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { name, type, drawAt, openAt, totalPot } = req.body;
    if (!name) {
      res.status(400).json({ error: "name is required" });
      return;
    }

    const openAtDate = openAt ? new Date(openAt) : null;
    const drawAtDate = drawAt ? new Date(drawAt) : null;

    // If openAt is set and in the future, pool starts as pending (not yet open)
    const isPending = openAtDate !== null && openAtDate > new Date();
    const status = isPending ? "pending" : "active";

    // Only close currently active pools when immediately activating a new one
    if (status === "active") {
      await db
        .update(poolsTable)
        .set({ status: "closed" })
        .where(eq(poolsTable.status, "active"));
    }

    const [pool] = await db
      .insert(poolsTable)
      .values({
        name,
        type: type ?? "daily",
        status,
        openAt: openAtDate,
        drawAt: drawAtDate,
        totalPot: totalPot ?? 0,
        ticketCount: 0,
      })
      .returning();

    res.status(201).json(pool);
  } catch (err) {
    logger.error({ err }, "Error creating pool");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/pools/:poolId", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const poolId = parseInt(req.params.poolId);
    if (isNaN(poolId)) { res.status(400).json({ error: "Invalid pool ID" }); return; }
    const [pool] = await db.select().from(poolsTable).where(eq(poolsTable.id, poolId));
    if (!pool) { res.status(404).json({ error: "Pool not found" }); return; }
    if (pool.status !== "pending") {
      res.status(409).json({ error: `Only pending pools can be edited (this pool is ${pool.status})` });
      return;
    }

    const { name, type, openAt, drawAt, totalPot } = req.body;
    const updates: Record<string, unknown> = {};
    if (name !== undefined) updates["name"] = name;
    if (type !== undefined) updates["type"] = type;
    if (openAt !== undefined) updates["openAt"] = openAt ? new Date(openAt) : null;
    if (drawAt !== undefined) updates["drawAt"] = drawAt ? new Date(drawAt) : null;
    if (totalPot !== undefined) updates["totalPot"] = totalPot;

    if (Object.keys(updates).length === 0) {
      res.status(400).json({ error: "No fields to update" });
      return;
    }

    const [updated] = await db
      .update(poolsTable)
      .set(updates as any)
      .where(eq(poolsTable.id, poolId))
      .returning();

    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Error updating pool");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/pools/:poolId/clone", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const poolId = parseInt(req.params.poolId);
    if (isNaN(poolId)) { res.status(400).json({ error: "Invalid pool ID" }); return; }
    const [pool] = await db.select().from(poolsTable).where(eq(poolsTable.id, poolId));
    if (!pool) { res.status(404).json({ error: "Pool not found" }); return; }

    const [cloned] = await db
      .insert(poolsTable)
      .values({
        name: `${pool.name} (copy)`,
        type: pool.type,
        status: "pending",
        openAt: null,
        drawAt: null,
        totalPot: pool.totalPot,
        ticketCount: 0,
      })
      .returning();

    res.status(201).json(cloned);
  } catch (err) {
    logger.error({ err }, "Error cloning pool");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/pools/:poolId/history", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const poolId = parseInt(req.params.poolId);
    if (isNaN(poolId)) { res.status(400).json({ error: "Invalid pool ID" }); return; }
    const [pool] = await db.select().from(poolsTable).where(eq(poolsTable.id, poolId));
    if (!pool) { res.status(404).json({ error: "Pool not found" }); return; }

    // Total tickets and unique participant count
    const [ticketAgg] = await db
      .select({
        totalTickets: sql<number>`COUNT(*)::int`,
        uniqueParticipants: sql<number>`COUNT(DISTINCT ${ticketsTable.userId})::int`,
      })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, poolId));

    // Per-user ticket counts for bar chart
    const perUserRows = await db
      .select({
        userId: ticketsTable.userId,
        ticketCount: sql<number>`COUNT(*)::int`,
      })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, poolId))
      .groupBy(ticketsTable.userId)
      .orderBy(desc(sql<number>`COUNT(*)`))
      .limit(20);

    // Enrich with user names
    const userIds = perUserRows.map((r) => r.userId);
    const userRows = userIds.length > 0
      ? await db
          .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email })
          .from(usersTable)
          .where(inArray(usersTable.id, userIds))
      : [];
    const userMap = new Map(userRows.map((u) => [u.id, u.name ?? u.email ?? `User #${u.id}`]));
    const ticketsByUser = perUserRows.map((r) => ({
      userId: r.userId,
      userName: userMap.get(r.userId) ?? `User #${r.userId}`,
      ticketCount: r.ticketCount,
    }));

    // First ticket created_at (when distribution started)
    const [firstTicket] = await db
      .select({ createdAt: ticketsTable.createdAt })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, poolId))
      .orderBy(ticketsTable.createdAt)
      .limit(1);

    // Draw result and winners
    const [drawResult] = await db
      .select()
      .from(drawResultsTable)
      .where(eq(drawResultsTable.poolId, poolId))
      .orderBy(desc(drawResultsTable.drawnAt))
      .limit(1);

    const winners = drawResult
      ? await db
          .select()
          .from(winEntriesTable)
          .where(eq(winEntriesTable.drawId, drawResult.id))
          .orderBy(winEntriesTable.prizeAmount)
      : [];

    // Build synthetic event log
    const events: { timestamp: string; event: string; description: string }[] = [];

    events.push({ timestamp: pool.createdAt.toISOString(), event: "created", description: "Pool created" });

    if (pool.status !== "pending") {
      const openedAt = pool.openAt ?? pool.createdAt;
      events.push({
        timestamp: openedAt.toISOString(),
        event: "opened",
        description: pool.openAt ? "Scheduled open triggered" : "Pool opened",
      });
    }

    if (firstTicket) {
      events.push({
        timestamp: firstTicket.createdAt.toISOString(),
        event: "tickets",
        description: `Tickets distributed — ${ticketAgg?.totalTickets ?? 0} total across ${ticketAgg?.uniqueParticipants ?? 0} participants`,
      });
    }

    if (drawResult) {
      events.push({
        timestamp: drawResult.drawnAt.toISOString(),
        event: "draw",
        description: `Draw run — ${drawResult.winnerCount} winners selected from ₹${drawResult.totalPot} pot`,
      });
      events.push({
        timestamp: drawResult.drawnAt.toISOString(),
        event: "payout",
        description: "Prize winnings credited to winner wallets",
      });
    }

    events.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

    res.json({
      pool: { ...pool, openAt: pool.openAt?.toISOString() ?? null, drawAt: pool.drawAt?.toISOString() ?? null, createdAt: pool.createdAt.toISOString() },
      totalTickets: ticketAgg?.totalTickets ?? 0,
      uniqueParticipants: ticketAgg?.uniqueParticipants ?? 0,
      events,
      ticketsByUser,
      winners: winners.map((w) => ({
        userId: w.userId,
        userName: w.userName,
        prizeType: w.prizeType,
        prizeAmount: w.prizeAmount,
        paidOut: w.paidOut,
      })),
    });
  } catch (err) {
    logger.error({ err }, "Error fetching pool history");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/pools/:poolId/draw", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const poolId = parseInt(req.params.poolId);
    if (isNaN(poolId)) {
      res.status(400).json({ error: "Invalid pool ID" });
      return;
    }

    const [pool] = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.id, poolId));

    if (!pool) {
      res.status(404).json({ error: "Pool not found" });
      return;
    }

    const tickets = await db
      .select({ userId: ticketsTable.userId })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, poolId));

    if (tickets.length === 0) {
      res.status(400).json({ error: "No tickets in this pool" });
      return;
    }

    // Fisher-Yates shuffle (unbiased)
    const shuffled = [...tickets];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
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
      res.status(400).json({ error: "No eligible participants after deduplication" });
      return;
    }

    const grandWinnerUserId = uniqueUserIds[0];
    const runnerIds = uniqueUserIds.slice(1, 6);
    const microIds = uniqueUserIds.slice(6, 56);

    const totalPot = pool.totalPot;
    const grandPrize = Math.floor(totalPot * 0.2);
    const runnerPrize = Math.floor((totalPot * 0.2) / 5);
    const microPrize = Math.floor((totalPot * 0.2) / 50);

    const getUserName = async (userId: number) => {
      const [u] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
      return u?.name ?? u?.email ?? `User #${userId}`;
    };

    const [drawResult] = await db
      .insert(drawResultsTable)
      .values({
        poolId,
        poolName: pool.name,
        totalPot,
        winnerCount: 1 + runnerIds.length + microIds.length,
      })
      .returning();

    const grandEntry = {
      drawId: drawResult.id,
      userId: grandWinnerUserId,
      userName: await getUserName(grandWinnerUserId),
      prizeType: "grand",
      prizeAmount: grandPrize,
      paidOut: false,
    };

    const runnerEntries = await Promise.all(
      runnerIds.map(async (uid) => ({
        drawId: drawResult.id,
        userId: uid,
        userName: await getUserName(uid),
        prizeType: "runner_up",
        prizeAmount: runnerPrize,
        paidOut: false,
      }))
    );

    const microEntries = await Promise.all(
      microIds.map(async (uid) => ({
        drawId: drawResult.id,
        userId: uid,
        userName: await getUserName(uid),
        prizeType: "micro",
        prizeAmount: microPrize,
        paidOut: false,
      }))
    );

    const allEntries = [grandEntry, ...runnerEntries, ...microEntries];
    if (allEntries.length > 0) {
      await db.insert(winEntriesTable).values(allEntries);
    }

    await db
      .update(poolsTable)
      .set({ status: "completed" })
      .where(eq(poolsTable.id, poolId));

    // Credit every winner's wallet immediately (same as engine path)
    const prizeLabels: Record<string, string> = {
      grand: "🏆 Grand Prize",
      runner_up: "🥈 Runner-Up Prize",
      micro: "⚡ Micro Prize",
    };
    let creditedCount = 0;
    await Promise.allSettled(
      allEntries.map(async (entry) => {
        try {
          // Get or create wallet
          let [wallet] = await db
            .select()
            .from(walletsTable)
            .where(eq(walletsTable.userId, entry.userId));
          if (!wallet) {
            [wallet] = await db
              .insert(walletsTable)
              .values({ userId: entry.userId, balancePaise: 0 })
              .returning();
          }

          const prizePaise = entry.prizeAmount * 100; // prizeAmount stored in rupees
          await db
            .update(walletsTable)
            .set({ balancePaise: sql`balance_paise + ${prizePaise}` })
            .where(eq(walletsTable.id, wallet.id));
          await db.insert(walletTransactionsTable).values({
            walletId: wallet.id,
            amountPaise: prizePaise,
            type: "prize",
            status: "completed",
            note: `${prizeLabels[entry.prizeType] ?? "Prize"} — ${pool.name} · ₹${entry.prizeAmount.toFixed(0)}`,
          });
          // Mark paid out
          await db
            .update(winEntriesTable)
            .set({ paidOut: true })
            .where(
              and(
                eq(winEntriesTable.drawId, drawResult.id),
                eq(winEntriesTable.userId, entry.userId)
              )
            );
          creditedCount++;
          logger.info({ userId: entry.userId, prizePaise, prizeType: entry.prizeType }, "admin draw: wallet credited");
        } catch (err) {
          logger.error({ err, userId: entry.userId }, "admin draw: failed to credit winner wallet");
        }
      })
    );

    void logAdminAction(await getAdminEmail(req), "run_draw", "pool", String(poolId), { drawId: drawResult.id, winnerCount: allEntries.length, creditedCount });
    res.json({ drawId: drawResult.id, winnerCount: allEntries.length, creditedCount });
  } catch (err) {
    logger.error({ err }, "Error running draw");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/users/:userId", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    // Wallet balance
    const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
    const walletBalancePaise = wallet?.balancePaise ?? 0;

    // KYC status (latest submission)
    const [kyc] = await db
      .select({ status: kycSubmissionsTable.status })
      .from(kycSubmissionsTable)
      .where(eq(kycSubmissionsTable.userId, userId))
      .orderBy(desc(kycSubmissionsTable.submittedAt))
      .limit(1);
    const kycStatus = kyc?.status ?? null;

    // Win count
    const [{ winCount }] = await db
      .select({ winCount: count() })
      .from(winEntriesTable)
      .where(eq(winEntriesTable.userId, userId));

    res.json({ ...user, walletBalancePaise, kycStatus, winCount });
  } catch (err) {
    logger.error({ err }, "Error fetching user detail");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/users/:userId/wallet/adjust", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

    const { amountPaise, note } = req.body;
    if (amountPaise === undefined || !note) {
      res.status(400).json({ error: "amountPaise and note are required" }); return;
    }
    if (typeof amountPaise !== "number" || amountPaise === 0) {
      res.status(400).json({ error: "amountPaise must be a non-zero number" }); return;
    }

    const [user] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    // Upsert wallet
    let [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
    if (!wallet) {
      [wallet] = await db.insert(walletsTable).values({ userId, balancePaise: 0 }).returning();
    }

    // Apply adjustment atomically (ensure balance doesn't go negative)
    const [updated] = await db
      .update(walletsTable)
      .set({ balancePaise: sql`balance_paise + ${amountPaise}` })
      .where(amountPaise >= 0
        ? eq(walletsTable.id, wallet.id)
        : and(eq(walletsTable.id, wallet.id), gte(walletsTable.balancePaise, -amountPaise)))
      .returning();
    if (!updated) {
      res.status(400).json({ error: "Adjustment would make balance negative" }); return;
    }

    await db.insert(walletTransactionsTable).values({
      walletId: wallet.id,
      amountPaise,
      type: amountPaise > 0 ? "admin_credit" : "admin_debit",
      status: "completed",
      note,
    });

    void logAdminAction(await getAdminEmail(req), "wallet_adjust", "user", String(userId), { amountPaise, note });
    res.json({ balancePaise: updated.balancePaise });
  } catch (err) {
    logger.error({ err }, "Error adjusting wallet");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/users/:userId", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }
    const { tier, isAdmin, ticketsPerDay } = req.body;
    const tierMap: Record<string, number> = { free: 0, basic: 1, standard: 3, premium: 10 };
    const updates: Record<string, any> = {};
    if (tier !== undefined) {
      updates.tier = tier;
      updates.ticketsPerDay = tierMap[tier] ?? 0;
    }
    if (ticketsPerDay !== undefined) updates.ticketsPerDay = ticketsPerDay;
    if (isAdmin !== undefined) updates.isAdmin = Boolean(isAdmin);
    if (Object.keys(updates).length === 0) { res.status(400).json({ error: "Nothing to update" }); return; }
    const [updated] = await db.update(usersTable).set(updates).where(eq(usersTable.id, userId)).returning();
    if (!updated) { res.status(404).json({ error: "User not found" }); return; }
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Error updating user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/winners", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const entries = await db
      .select({
        id: winEntriesTable.id,
        drawId: winEntriesTable.drawId,
        userId: winEntriesTable.userId,
        userName: winEntriesTable.userName,
        prizeType: winEntriesTable.prizeType,
        prizeAmount: winEntriesTable.prizeAmount,
        paidOut: winEntriesTable.paidOut,
        poolName: drawResultsTable.poolName,
        drawnAt: drawResultsTable.drawnAt,
        walletBalancePaise: walletsTable.balancePaise,
      })
      .from(winEntriesTable)
      .leftJoin(drawResultsTable, eq(winEntriesTable.drawId, drawResultsTable.id))
      .leftJoin(walletsTable, eq(winEntriesTable.userId, walletsTable.userId))
      .orderBy(desc(drawResultsTable.drawnAt))
      .limit(200);
    res.json(entries);
  } catch (err) {
    logger.error({ err }, "Error fetching winners");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/winners/:entryId/payout", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const entryId = parseInt(req.params.entryId);
    if (isNaN(entryId)) { res.status(400).json({ error: "Invalid entry ID" }); return; }

    // Fetch the win entry first (outside tx so we can return 404/409 before opening tx)
    const [entry] = await db
      .select()
      .from(winEntriesTable)
      .where(eq(winEntriesTable.id, entryId));
    if (!entry) { res.status(404).json({ error: "Entry not found" }); return; }
    if (entry.paidOut) { res.status(409).json({ error: "Already paid out" }); return; }

    // Fetch pool name for the transaction note
    const [draw] = await db
      .select({ poolName: drawResultsTable.poolName })
      .from(drawResultsTable)
      .where(eq(drawResultsTable.id, entry.drawId));
    const poolName = draw?.poolName ?? `Draw #${entry.drawId}`;

    const prizeLabels: Record<string, string> = {
      grand: "Grand Prize",
      runner_up: "Runner-Up Prize",
      micro: "Micro Prize",
    };
    const prizePaise = Math.round(entry.prizeAmount * 100);
    const prizeLabel = prizeLabels[entry.prizeType] ?? "Prize";

    // Atomic transaction: mark paid + credit wallet + insert transaction record
    const result = await db.transaction(async (tx) => {
      // 1. Mark paid
      const [updated] = await tx
        .update(winEntriesTable)
        .set({ paidOut: true })
        .where(and(eq(winEntriesTable.id, entryId), eq(winEntriesTable.paidOut, false)))
        .returning();
      if (!updated) throw new Error("already_paid");

      // 2. Get or create wallet
      let [wallet] = await tx
        .select()
        .from(walletsTable)
        .where(eq(walletsTable.userId, entry.userId));
      if (!wallet) {
        [wallet] = await tx
          .insert(walletsTable)
          .values({ userId: entry.userId, balancePaise: 0 })
          .returning();
      }

      // 3. Credit wallet atomically
      await tx
        .update(walletsTable)
        .set({ balancePaise: sql`balance_paise + ${prizePaise}` })
        .where(eq(walletsTable.id, wallet.id));

      // 4. Insert transaction record
      await tx.insert(walletTransactionsTable).values({
        walletId: wallet.id,
        amountPaise: prizePaise,
        type: "prize",
        status: "completed",
        note: `${prizeLabel} — ${poolName} · ₹${entry.prizeAmount.toFixed(2)}`,
      });

      return updated;
    });

    void logAdminAction(
      await getAdminEmail(req),
      "mark_payout",
      "win_entry",
      String(entryId),
      { prizePaise, poolName, userId: entry.userId, prizeType: entry.prizeType }
    );

    res.json({
      ...result,
      creditedPaise: prizePaise,
      poolName,
      winnerName: entry.userName,
    });
  } catch (err: any) {
    if (err?.message === "already_paid") {
      res.status(409).json({ error: "Already paid out" });
      return;
    }
    logger.error({ err }, "Error marking payout");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ─── Launch Config ─── */

async function getSettings(): Promise<Record<string, string>> {
  const rows = await db.select().from(settingsTable);
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

function parseLaunchConfig(s: Record<string, string>) {
  const winnerCfg = JSON.parse(s["mega_pool_winner_config"] ?? '{"grand":1,"runner_up":5,"micro":50}');
  return {
    launchPhase: (s["launch_phase"] ?? "pre_launch") as "pre_launch" | "live" | "completed",
    launchDate: s["launch_date"] ?? "2026-07-15T20:00:00+05:30",
    megaPoolPotOverride: parseInt(s["mega_pool_pot_override"] ?? "0", 10),
    grandWinners: winnerCfg.grand ?? 1,
    runnerUpWinners: winnerCfg.runner_up ?? 5,
    microWinners: winnerCfg.micro ?? 50,
  };
}

router.get("/admin/launch-config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const s = await getSettings();
    res.json(parseLaunchConfig(s));
  } catch (err) {
    logger.error({ err }, "Error fetching launch config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/launch-config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { launchPhase, launchDate, megaPoolPotOverride, grandWinners, runnerUpWinners, microWinners } = req.body;

    const updates: { key: string; value: string }[] = [];

    if (launchPhase !== undefined) updates.push({ key: "launch_phase", value: String(launchPhase) });
    if (launchDate !== undefined) updates.push({ key: "launch_date", value: String(launchDate) });
    if (megaPoolPotOverride !== undefined) updates.push({ key: "mega_pool_pot_override", value: String(megaPoolPotOverride) });

    if (grandWinners !== undefined || runnerUpWinners !== undefined || microWinners !== undefined) {
      const s = await getSettings();
      const existing = JSON.parse(s["mega_pool_winner_config"] ?? '{"grand":1,"runner_up":5,"micro":50}');
      const merged = {
        grand: grandWinners ?? existing.grand,
        runner_up: runnerUpWinners ?? existing.runner_up,
        micro: microWinners ?? existing.micro,
      };
      updates.push({ key: "mega_pool_winner_config", value: JSON.stringify(merged) });
    }

    for (const u of updates) {
      await db
        .insert(settingsTable)
        .values({ key: u.key, value: u.value })
        .onConflictDoUpdate({ target: settingsTable.key, set: { value: u.value, updatedAt: new Date() } });
    }

    const s = await getSettings();
    res.json(parseLaunchConfig(s));
  } catch (err) {
    logger.error({ err }, "Error updating launch config");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ─── Reset launch data ─── */

router.post("/admin/reset-launch-data", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { confirm } = req.body;
    if (confirm !== "RESET") {
      res.status(400).json({ error: 'Must pass confirm: "RESET"' });
      return;
    }

    const [winCount] = await db.select({ count: count() }).from(winEntriesTable);
    const [drawCount] = await db.select({ count: count() }).from(drawResultsTable);
    const [ticketCount] = await db.select({ count: count() }).from(ticketsTable);
    const [poolCount] = await db.select({ count: count() }).from(poolsTable);

    await db.delete(winEntriesTable);
    await db.delete(drawResultsTable);
    await db.delete(ticketsTable);
    await db.delete(poolsTable);

    logger.info("Pre-launch data reset completed");

    res.json({
      deletedPools: Number(poolCount.count),
      deletedTickets: Number(ticketCount.count),
      deletedDraws: Number(drawCount.count),
      deletedWinEntries: Number(winCount.count),
    });
  } catch (err) {
    logger.error({ err }, "Error resetting launch data");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/tickets/distribute", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [activePool] = await db
      .select()
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);

    if (!activePool) {
      res.status(404).json({ error: "No active pool" });
      return;
    }

    const allUsers = await db.select().from(usersTable);
    const eligibleUsers = allUsers.filter((u) => u.ticketsPerDay > 0);

    const newTickets = eligibleUsers.flatMap((user) =>
      Array.from({ length: user.ticketsPerDay }, (_, i) => ({
        poolId: activePool.id,
        userId: user.id,
        ticketNumber: `${activePool.id}-${user.id}-${i + 1}-${crypto.randomUUID()}`,
      }))
    );

    if (newTickets.length === 0) {
      res.json({ distributed: 0, message: "No eligible subscribers" });
      return;
    }

    await db.insert(ticketsTable).values(newTickets);

    const totalTickets = newTickets.length;
    await db
      .update(poolsTable)
      .set({
        ticketCount: activePool.ticketCount + totalTickets,
        totalPot: activePool.totalPot + totalTickets,
      })
      .where(eq(poolsTable.id, activePool.id));

    res.json({ distributed: totalTickets });
  } catch (err) {
    logger.error({ err }, "Error distributing tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin Ticket Engine ─────────────────────────────────────────────────────

router.get("/admin/tickets/stats", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [total] = await db.select({ count: count() }).from(ticketsTable);
    const [activePool] = await db.select().from(poolsTable).where(eq(poolsTable.status, "active")).limit(1);
    const activePoolTickets = activePool
      ? await db.select({ count: count() }).from(ticketsTable).where(eq(ticketsTable.poolId, activePool.id))
      : [{ count: 0 }];

    const allTickets = await db.select({ ticketNumber: ticketsTable.ticketNumber }).from(ticketsTable)
      .where(activePool ? eq(ticketsTable.poolId, activePool.id) : undefined as any);
    const bonusCount = allTickets.filter(t => t.ticketNumber.startsWith("BONUS")).length;
    const baseCount = allTickets.length - bonusCount;

    const topHolders = await db
      .select({ userId: ticketsTable.userId, count: count() })
      .from(ticketsTable)
      .where(activePool ? eq(ticketsTable.poolId, activePool.id) : undefined as any)
      .groupBy(ticketsTable.userId)
      .orderBy(desc(count()))
      .limit(10);

    const userIds = topHolders.map(h => h.userId);
    const userRows = userIds.length > 0
      ? await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, tier: usersTable.tier })
          .from(usersTable).where(inArray(usersTable.id, userIds))
      : [];

    const topHoldersWithUser = topHolders.map(h => {
      const u = userRows.find(u => u.id === h.userId);
      return { userId: h.userId, count: Number(h.count), name: u?.name ?? null, email: u?.email ?? "", tier: u?.tier ?? "free" };
    });

    res.json({
      totalTickets: Number(total.count),
      activePoolId: activePool?.id ?? null,
      activePoolName: activePool?.name ?? null,
      activePoolTickets: Number(activePoolTickets[0].count),
      bonusTickets: bonusCount,
      baseTickets: baseCount,
      topHolders: topHoldersWithUser,
    });
  } catch (err) {
    logger.error({ err }, "Error getting ticket stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/tickets", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { poolId, userId, source, limit: lim = "50", offset: off = "0" } = req.query as Record<string, string>;
    const limitN = Math.min(Number(lim) || 50, 200);
    const offsetN = Number(off) || 0;

    const conditions: any[] = [];
    if (poolId) conditions.push(eq(ticketsTable.poolId, Number(poolId)));
    if (userId) conditions.push(eq(ticketsTable.userId, Number(userId)));

    const rows = await db
      .select({
        id: ticketsTable.id,
        ticketNumber: ticketsTable.ticketNumber,
        poolId: ticketsTable.poolId,
        userId: ticketsTable.userId,
        createdAt: ticketsTable.createdAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
        poolName: poolsTable.name,
      })
      .from(ticketsTable)
      .leftJoin(usersTable, eq(ticketsTable.userId, usersTable.id))
      .leftJoin(poolsTable, eq(ticketsTable.poolId, poolsTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(ticketsTable.createdAt))
      .limit(limitN)
      .offset(offsetN);

    const filtered = source === "bonus"
      ? rows.filter(r => r.ticketNumber.startsWith("BONUS"))
      : source === "base"
      ? rows.filter(r => !r.ticketNumber.startsWith("BONUS"))
      : rows;

    const [total] = await db.select({ count: count() }).from(ticketsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    res.json({
      tickets: filtered.map(r => ({
        id: r.id,
        ticketNumber: r.ticketNumber,
        poolId: r.poolId,
        poolName: r.poolName ?? "",
        userId: r.userId,
        userName: r.userName ?? null,
        userEmail: r.userEmail ?? "",
        source: r.ticketNumber.startsWith("BONUS") ? "bonus" : "base",
        createdAt: r.createdAt.toISOString(),
      })),
      total: Number(total.count),
      limit: limitN,
      offset: offsetN,
    });
  } catch (err) {
    logger.error({ err }, "Error listing tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/tickets/issue", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { userId, count: n = 1, reason = "admin" } = req.body as { userId: number; count?: number; reason?: string };
    if (!userId || n < 1 || n > 100) {
      res.status(400).json({ error: "userId required; count must be 1–100" });
      return;
    }
    const [pool] = await db.select().from(poolsTable).where(eq(poolsTable.status, "active")).limit(1);
    if (!pool) { res.status(400).json({ error: "No active pool" }); return; }

    const rows = Array.from({ length: n }, (_, i) => ({
      userId: Number(userId),
      poolId: pool.id,
      ticketNumber: `BONUS-ADMIN-${reason.toUpperCase()}-${userId}-${Date.now()}-${i}`,
    }));
    await db.insert(ticketsTable).values(rows);
    await db.update(poolsTable).set({ ticketCount: sql`ticket_count + ${n}` }).where(eq(poolsTable.id, pool.id));

    logger.info({ userId, count: n, reason }, "Admin issued tickets");
    void logAdminAction(await getAdminEmail(req), "issue_tickets", "user", String(userId), { count: n, reason, poolId: pool.id });
    res.json({ issued: n, poolId: pool.id, poolName: pool.name });
  } catch (err) {
    logger.error({ err }, "Error issuing tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/admin/tickets/:ticketId", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const ticketId = Number(req.params.ticketId);
    const [ticket] = await db.select().from(ticketsTable).where(eq(ticketsTable.id, ticketId)).limit(1);
    if (!ticket) { res.status(404).json({ error: "Ticket not found" }); return; }

    await db.delete(ticketsTable).where(eq(ticketsTable.id, ticketId));
    await db.update(poolsTable).set({ ticketCount: sql`ticket_count - 1` }).where(eq(poolsTable.id, ticket.poolId));

    logger.info({ ticketId }, "Admin voided ticket");
    res.json({ voided: true, ticketId });
  } catch (err) {
    logger.error({ err }, "Error voiding ticket");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/tickets/void-bulk", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { userId, poolId } = req.body as { userId?: number; poolId?: number };
    if (!userId && !poolId) { res.status(400).json({ error: "Provide userId or poolId" }); return; }

    const conditions: any[] = [];
    if (userId) conditions.push(eq(ticketsTable.userId, Number(userId)));
    if (poolId) conditions.push(eq(ticketsTable.poolId, Number(poolId)));

    const toVoid = await db.select({ id: ticketsTable.id, poolId: ticketsTable.poolId })
      .from(ticketsTable).where(and(...conditions));

    if (toVoid.length === 0) { res.json({ voided: 0 }); return; }

    await db.delete(ticketsTable).where(and(...conditions));

    const poolCounts = toVoid.reduce<Record<number, number>>((acc, t) => {
      acc[t.poolId] = (acc[t.poolId] ?? 0) + 1;
      return acc;
    }, {});
    for (const [pid, n] of Object.entries(poolCounts)) {
      await db.update(poolsTable).set({ ticketCount: sql`ticket_count - ${n}` }).where(eq(poolsTable.id, Number(pid)));
    }

    logger.info({ userId, poolId, voided: toVoid.length }, "Admin bulk voided tickets");
    res.json({ voided: toVoid.length });
  } catch (err) {
    logger.error({ err }, "Error bulk voiding tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin Ban / Unban ────────────────────────────────────────────────────────

router.post("/admin/users/:userId/ban", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }
    const { reason, expiresAt } = req.body as { reason?: string; expiresAt?: string };
    if (!reason) { res.status(400).json({ error: "reason is required" }); return; }
    const [user] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    const [updated] = await db.update(usersTable).set({
      bannedAt: new Date(),
      bannedReason: reason,
      banExpiresAt: expiresAt ? new Date(expiresAt) : null,
    }).where(eq(usersTable.id, userId)).returning();
    logger.info({ userId, reason }, "Admin banned user");
    void logAdminAction(await getAdminEmail(req), "ban_user", "user", String(userId), { reason, expiresAt: expiresAt ?? null });
    res.json({ userId: updated.id, bannedAt: updated.bannedAt, bannedReason: updated.bannedReason, banExpiresAt: updated.banExpiresAt });
  } catch (err) {
    logger.error({ err }, "Error banning user");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/users/:userId/unban", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }
    const [user] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    await db.update(usersTable).set({ bannedAt: null, bannedReason: null, banExpiresAt: null }).where(eq(usersTable.id, userId));
    logger.info({ userId }, "Admin unbanned user");
    void logAdminAction(await getAdminEmail(req), "unban_user", "user", String(userId));
    res.json({ userId, banned: false });
  } catch (err) {
    logger.error({ err }, "Error unbanning user");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin Bulk Ops ───────────────────────────────────────────────────────────

router.post("/admin/users/bulk-credit", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { userIds, amountPaise, note } = req.body as { userIds?: number[]; amountPaise?: number; note?: string };
    if (!Array.isArray(userIds) || userIds.length === 0) { res.status(400).json({ error: "userIds array required" }); return; }
    if (!amountPaise || typeof amountPaise !== "number" || amountPaise === 0) { res.status(400).json({ error: "amountPaise must be non-zero number" }); return; }
    if (!note) { res.status(400).json({ error: "note is required" }); return; }

    let processed = 0;
    for (const userId of userIds) {
      let [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
      if (!wallet) {
        [wallet] = await db.insert(walletsTable).values({ userId, balancePaise: 0 }).returning();
      }
      const [updatedBulk] = await db.update(walletsTable)
        .set({ balancePaise: sql`balance_paise + ${amountPaise}` })
        .where(amountPaise >= 0
          ? eq(walletsTable.id, wallet.id)
          : and(eq(walletsTable.id, wallet.id), gte(walletsTable.balancePaise, -amountPaise)))
        .returning();
      if (!updatedBulk) continue;
      await db.insert(walletTransactionsTable).values({
        walletId: wallet.id,
        amountPaise,
        type: amountPaise > 0 ? "admin_credit" : "admin_debit",
        status: "completed",
        note,
      });
      processed++;
    }

    logger.info({ userIds, amountPaise, processed }, "Admin bulk credit");
    res.json({ processed, total: userIds.length });
  } catch (err) {
    logger.error({ err }, "Error bulk crediting wallets");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/users/bulk-set-tier", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { userIds, tier } = req.body as { userIds?: number[]; tier?: string };
    if (!Array.isArray(userIds) || userIds.length === 0) { res.status(400).json({ error: "userIds array required" }); return; }
    const allowedTiers = ["free", "basic", "standard", "premium"];
    if (!tier || !allowedTiers.includes(tier)) { res.status(400).json({ error: "Valid tier required" }); return; }
    const tierTickets: Record<string, number> = { free: 0, basic: 1, standard: 3, premium: 10 };
    await db.update(usersTable).set({ tier, ticketsPerDay: tierTickets[tier] ?? 0 }).where(inArray(usersTable.id, userIds));
    logger.info({ userIds, tier }, "Admin bulk set tier");
    res.json({ processed: userIds.length, tier });
  } catch (err) {
    logger.error({ err }, "Error bulk setting tier");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/users/bulk-ban", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { userIds, reason } = req.body as { userIds?: number[]; reason?: string };
    if (!Array.isArray(userIds) || userIds.length === 0) { res.status(400).json({ error: "userIds array required" }); return; }
    if (!reason) { res.status(400).json({ error: "reason is required" }); return; }
    await db.update(usersTable).set({ bannedAt: new Date(), bannedReason: reason, banExpiresAt: null }).where(inArray(usersTable.id, userIds));
    logger.info({ userIds, reason }, "Admin bulk banned users");
    res.json({ processed: userIds.length });
  } catch (err) {
    logger.error({ err }, "Error bulk banning users");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin User Activity ──────────────────────────────────────────────────────

router.get("/admin/users/:userId/activity", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const events: { type: string; description: string; timestamp: string; meta: Record<string, unknown> }[] = [];

    // Wallet transactions
    const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
    if (wallet) {
      const txns = await db.select().from(walletTransactionsTable).where(eq(walletTransactionsTable.walletId, wallet.id)).orderBy(desc(walletTransactionsTable.createdAt)).limit(50);
      for (const t of txns) {
        const amtStr = `₹${Math.abs(t.amountPaise / 100).toFixed(2)}`;
        let desc = "";
        if (t.type === "subscription") desc = `Paid ${amtStr} for subscription`;
        else if (t.type === "admin_credit") desc = `Admin credited ${amtStr}${t.note ? ` — ${t.note}` : ""}`;
        else if (t.type === "admin_debit") desc = `Admin debited ${amtStr}${t.note ? ` — ${t.note}` : ""}`;
        else if (t.type === "deposit") desc = `Deposited ${amtStr} via UPI`;
        else if (t.type === "withdrawal") desc = `Withdrew ${amtStr} to UPI`;
        else if (t.type === "win_credit") desc = `Won ${amtStr} from draw`;
        else desc = `Wallet ${t.type}: ${amtStr}`;
        events.push({ type: "wallet", description: desc, timestamp: t.createdAt.toISOString(), meta: { txnType: t.type, amountPaise: t.amountPaise, status: t.status } });
      }
    }

    // Tickets
    const tickets = await db.select().from(ticketsTable).where(eq(ticketsTable.userId, userId)).orderBy(desc(ticketsTable.createdAt)).limit(50);
    for (const t of tickets) {
      events.push({ type: "ticket", description: `Received ticket ${t.ticketNumber} for pool #${t.poolId}`, timestamp: t.createdAt.toISOString(), meta: { ticketNumber: t.ticketNumber, poolId: t.poolId } });
    }

    // Win entries
    const wins = await db.select().from(winEntriesTable).where(eq(winEntriesTable.userId, userId)).orderBy(desc(winEntriesTable.wonAt)).limit(20);
    for (const w of wins) {
      events.push({ type: "win", description: `Won ₹${(w.prizeAmount / 100).toFixed(0)} (${w.prizeType.replace("_", " ")}) in draw #${w.drawId}`, timestamp: w.wonAt.toISOString(), meta: { prizeType: w.prizeType, prizeAmount: w.prizeAmount, drawId: w.drawId, paidOut: w.paidOut } });
    }

    // KYC submissions
    const kycs = await db.select().from(kycSubmissionsTable).where(eq(kycSubmissionsTable.userId, userId)).orderBy(desc(kycSubmissionsTable.submittedAt)).limit(10);
    for (const k of kycs) {
      events.push({ type: "kyc", description: `KYC submission — status: ${k.status}`, timestamp: k.submittedAt.toISOString(), meta: { status: k.status } });
    }

    // Ban event
    if (user.bannedAt) {
      events.push({ type: "ban", description: `Account banned${user.bannedReason ? `: ${user.bannedReason}` : ""}`, timestamp: user.bannedAt.toISOString(), meta: { reason: user.bannedReason, expiresAt: user.banExpiresAt?.toISOString() ?? null } });
    }

    // User created
    events.push({ type: "signup", description: "Account created", timestamp: user.createdAt.toISOString(), meta: {} });

    events.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    res.json({ userId, events: events.slice(0, 100) });
  } catch (err) {
    logger.error({ err }, "Error fetching user activity");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Admin Analytics ─────────────────────────────────────────────────────────

router.get("/admin/analytics/revenue", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const rawDays = parseInt(String(req.query.days ?? "30"), 10);
    const numDays = [7, 30, 90].includes(rawDays) ? rawDays : 30;
    const since = new Date();
    since.setDate(since.getDate() - (numDays - 1));
    since.setHours(0, 0, 0, 0);

    // Daily wallet subscription revenue
    const rows = await db
      .select({
        date: sql<string>`DATE(${walletTransactionsTable.createdAt} AT TIME ZONE 'Asia/Kolkata')`,
        amountPaise: sql<number>`COALESCE(SUM(${walletTransactionsTable.amountPaise}), 0)::bigint`,
        txnCount: sql<number>`COUNT(*)::int`,
      })
      .from(walletTransactionsTable)
      .where(
        and(
          eq(walletTransactionsTable.type, "subscription"),
          gte(walletTransactionsTable.createdAt, since)
        )
      )
      .groupBy(sql`DATE(${walletTransactionsTable.createdAt} AT TIME ZONE 'Asia/Kolkata')`)
      .orderBy(sql`DATE(${walletTransactionsTable.createdAt} AT TIME ZONE 'Asia/Kolkata')`);

    // Total all-time from wallet subscription payments
    const [totalRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${walletTransactionsTable.amountPaise}), 0)::bigint` })
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.type, "subscription"));

    // Fill in missing days with zeros
    const dayMap = new Map(rows.map(r => [r.date, r]));
    const days: { date: string; amountPaise: number; count: number }[] = [];
    for (let i = 0; i < numDays; i++) {
      const d = new Date(since);
      d.setDate(d.getDate() + i);
      const dateStr = d.toISOString().slice(0, 10);
      const row = dayMap.get(dateStr);
      days.push({ date: dateStr, amountPaise: row ? Number(row.amountPaise) : 0, count: row ? Number(row.txnCount) : 0 });
    }

    // Tier-based estimated MRR (current subscribers × plan price in paise)
    const tierCounts = await db.select({ tier: usersTable.tier, cnt: count() }).from(usersTable).groupBy(usersTable.tier);
    const tierMap: Record<string, number> = {};
    for (const r of tierCounts) tierMap[r.tier] = Number(r.cnt);
    const planPricePaise: Record<string, number> = { basic: 3000, standard: 9900, premium: 29900 };
    const mrr = (tierMap["basic"] ?? 0) * planPricePaise.basic +
                (tierMap["standard"] ?? 0) * planPricePaise.standard +
                (tierMap["premium"] ?? 0) * planPricePaise.premium;
    const totalSubscribers = (tierMap["basic"] ?? 0) + (tierMap["standard"] ?? 0) + (tierMap["premium"] ?? 0);
    const avgRps = totalSubscribers > 0 ? Math.floor(mrr / totalSubscribers) : 0;

    res.json({
      days,
      totalWalletRevenuePaise: Number(totalRow?.total ?? 0),
      mrrPaise: mrr,
      avgRevenuePerSubscriberPaise: avgRps,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching analytics revenue");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/analytics/subscriptions", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    // Current tier snapshot
    const tierCounts = await db.select({ tier: usersTable.tier, cnt: count() }).from(usersTable).groupBy(usersTable.tier);
    const tierMap: Record<string, number> = {};
    for (const r of tierCounts) tierMap[r.tier] = Number(r.cnt);

    // Weekly new paid subscribers per tier for past 12 weeks (stacked area by tier)
    const since = new Date();
    since.setDate(since.getDate() - 83); // ~12 weeks
    const tierRows = await db
      .select({
        week: sql<string>`TO_CHAR(DATE_TRUNC('week', ${usersTable.createdAt} AT TIME ZONE 'Asia/Kolkata'), 'YYYY-MM-DD')`,
        plan: usersTable.subscriptionPlan,
        cnt: sql<number>`COUNT(*)::int`,
      })
      .from(usersTable)
      .where(
        and(
          gte(usersTable.createdAt, since),
          sql`${usersTable.subscriptionPlan} IS NOT NULL`
        )
      )
      .groupBy(
        sql`DATE_TRUNC('week', ${usersTable.createdAt} AT TIME ZONE 'Asia/Kolkata')`,
        usersTable.subscriptionPlan
      )
      .orderBy(sql`DATE_TRUNC('week', ${usersTable.createdAt} AT TIME ZONE 'Asia/Kolkata')`);

    // Pivot into [{ week, basic, standard, premium }]
    const weekPivot = new Map<string, { week: string; basic: number; standard: number; premium: number }>();
    for (const row of tierRows) {
      const w = row.week;
      if (!weekPivot.has(w)) weekPivot.set(w, { week: w, basic: 0, standard: 0, premium: 0 });
      const entry = weekPivot.get(w)!;
      const p = row.plan ?? "";
      if (p === "basic") entry.basic += Number(row.cnt);
      else if (p === "standard") entry.standard += Number(row.cnt);
      else if (p === "premium") entry.premium += Number(row.cnt);
    }
    const weeklyByTier = Array.from(weekPivot.values()).sort((a, b) => a.week.localeCompare(b.week));

    res.json({
      current: {
        free: tierMap["free"] ?? 0,
        basic: tierMap["basic"] ?? 0,
        standard: tierMap["standard"] ?? 0,
        premium: tierMap["premium"] ?? 0,
      },
      weeklyByTier,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching analytics subscriptions");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/analytics/churn", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const now = new Date();
    const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    // Users who churned in the last 90 days: tier=free, subscriptionExpiresAt within past 90 days
    const churned = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        subscriptionPlan: usersTable.subscriptionPlan,
        subscriptionExpiresAt: usersTable.subscriptionExpiresAt,
        updatedAt: usersTable.updatedAt,
      })
      .from(usersTable)
      .where(
        and(
          eq(usersTable.tier, "free"),
          lt(usersTable.subscriptionExpiresAt, now),
          gte(usersTable.subscriptionExpiresAt, ninetyDaysAgo),
          sql`${usersTable.subscriptionExpiresAt} IS NOT NULL`
        )
      )
      .orderBy(desc(usersTable.subscriptionExpiresAt))
      .limit(100);

    res.json({
      churnCount: churned.length,
      churned: churned.map(u => ({
        userId: u.id,
        email: u.email,
        name: u.name ?? null,
        lastPlan: u.subscriptionPlan ?? "unknown",
        expiredAt: u.subscriptionExpiresAt?.toISOString() ?? null,
        lastActiveAt: u.updatedAt.toISOString(),
      })),
    });
  } catch (err) {
    logger.error({ err }, "Error fetching analytics churn");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Subscription Management ────────────────────────────────────────────────

const PLAN_CONFIG: Record<string, { name: string; priceInr: number; ticketsPerDay: number }> = {
  basic:    { name: "Basic",    priceInr: 30,  ticketsPerDay: 1  },
  standard: { name: "Standard", priceInr: 99,  ticketsPerDay: 3  },
  premium:  { name: "Premium",  priceInr: 299, ticketsPerDay: 10 },
};

router.get("/admin/subscriptions", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const now = new Date();
    const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const rows = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        tier: usersTable.tier,
        subscriptionPlan: usersTable.subscriptionPlan,
        subscriptionExpiresAt: usersTable.subscriptionExpiresAt,
        ticketsPerDay: usersTable.ticketsPerDay,
        paymentOrderId: usersTable.paymentOrderId,
        paymentId: usersTable.paymentId,
        createdAt: usersTable.createdAt,
      })
      .from(usersTable)
      .where(
        or(
          sql`${usersTable.tier} != 'free'`,
          and(
            eq(usersTable.tier, "free"),
            isNotNull(usersTable.subscriptionExpiresAt),
            gte(usersTable.subscriptionExpiresAt, sevenDaysAgo),
          )
        )
      )
      .orderBy(desc(usersTable.subscriptionExpiresAt));

    const result = rows.map(u => {
      const expiresAt = u.subscriptionExpiresAt;
      const daysLeft = expiresAt ? Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) : null;
      return {
        id: u.id,
        email: u.email,
        name: u.name ?? null,
        tier: u.tier,
        plan: u.subscriptionPlan ?? null,
        ticketsPerDay: u.ticketsPerDay,
        expiresAt: expiresAt?.toISOString() ?? null,
        daysLeft,
        status: !expiresAt ? "manual" : daysLeft !== null && daysLeft < 0 ? "expired" : daysLeft !== null && daysLeft <= 7 ? "expiring" : "active",
        paymentRef: u.paymentId ?? u.paymentOrderId ?? null,
        joinedAt: u.createdAt.toISOString(),
      };
    });

    res.json(result);
  } catch (err) {
    logger.error({ err }, "Error fetching admin subscriptions");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/subscriptions/:userId/grant", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

    const { planId, days } = req.body as { planId?: string; days?: number };

    // Validate plan
    if (!planId || !PLAN_CONFIG[planId]) {
      res.status(400).json({ error: `planId must be one of: ${Object.keys(PLAN_CONFIG).join(", ")}` });
      return;
    }

    // Validate days
    const grantDays = typeof days === "number" ? Math.round(days) : 30;
    if (grantDays < 1 || grantDays > 365) {
      res.status(400).json({ error: "days must be between 1 and 365" });
      return;
    }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    const plan = PLAN_CONFIG[planId];

    // If currently subscribed and not expired, extend from current expiry; otherwise from now
    const baseDate = user.subscriptionExpiresAt && user.subscriptionExpiresAt > new Date()
      ? user.subscriptionExpiresAt
      : new Date();
    const expiresAt = new Date(baseDate.getTime() + grantDays * 24 * 60 * 60 * 1000);

    const [updated] = await db
      .update(usersTable)
      .set({
        tier: planId,
        ticketsPerDay: plan.ticketsPerDay,
        subscriptionPlan: planId,
        subscriptionExpiresAt: expiresAt,
      })
      .where(eq(usersTable.id, userId))
      .returning();

    const adminEmail = await getAdminEmail(req);
    void logAdminAction(adminEmail, "subscription_grant", "user", `userId=${userId} plan=${planId} days=${grantDays}`);

    res.json({
      id: updated.id,
      email: updated.email,
      tier: updated.tier,
      plan: updated.subscriptionPlan,
      expiresAt: updated.subscriptionExpiresAt?.toISOString() ?? null,
      daysLeft: grantDays,
    });
  } catch (err) {
    logger.error({ err }, "Error granting subscription");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.delete("/admin/subscriptions/:userId", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.params.userId);
    if (isNaN(userId)) { res.status(400).json({ error: "Invalid user ID" }); return; }

    const [user] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    if (user.tier === "free" && !user.subscriptionExpiresAt) {
      res.status(409).json({ error: "User has no active subscription" });
      return;
    }

    await db
      .update(usersTable)
      .set({ tier: "free", ticketsPerDay: 0, subscriptionExpiresAt: null })
      .where(eq(usersTable.id, userId));

    const adminEmail = await getAdminEmail(req);
    void logAdminAction(adminEmail, "subscription_cancel", "user", `userId=${userId} was=${user.tier}`);

    res.json({ ok: true, userId });
  } catch (err) {
    logger.error({ err }, "Error cancelling subscription");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/analytics/tickets", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [activePool] = await db.select().from(poolsTable).where(eq(poolsTable.status, "active")).limit(1);

    if (!activePool) {
      res.json({ buckets: [], bonusCount: 0, baseCount: 0, totalUsers: 0, poolName: null });
      return;
    }

    // Count tickets per user
    const perUser = await db
      .select({ userId: ticketsTable.userId, cnt: sql<number>`COUNT(*)::int` })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, activePool.id))
      .groupBy(ticketsTable.userId);

    // Bucket
    const buckets = [
      { label: "1", min: 1, max: 1, count: 0 },
      { label: "2–5", min: 2, max: 5, count: 0 },
      { label: "6–10", min: 6, max: 10, count: 0 },
      { label: "11+", min: 11, max: Infinity, count: 0 },
    ];
    for (const row of perUser) {
      const n = Number(row.cnt);
      const b = buckets.find(b => n >= b.min && n <= b.max);
      if (b) b.count++;
    }

    // Bonus vs base
    const allTickets = await db
      .select({ ticketNumber: ticketsTable.ticketNumber })
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, activePool.id));
    const bonusCount = allTickets.filter(t => t.ticketNumber.startsWith("BONUS")).length;

    res.json({
      buckets: buckets.map(b => ({ label: b.label, count: b.count })),
      bonusCount,
      baseCount: allTickets.length - bonusCount,
      totalUsers: perUser.length,
      poolName: activePool.name,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching analytics tickets");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ─── Referrals ─── */

router.get("/admin/users/search", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const q = ((req.query.q as string) ?? "").trim();
    const limit = Math.min(parseInt((req.query.limit as string) ?? "10", 10), 20);
    if (!q) { res.json([]); return; }
    const users = await db
      .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, tier: usersTable.tier, referralCode: usersTable.referralCode })
      .from(usersTable)
      .where(or(ilike(usersTable.name, `%${q}%`), ilike(usersTable.email, `%${q}%`)))
      .orderBy(usersTable.email)
      .limit(limit);
    res.json(users);
  } catch (err) {
    logger.error({ err }, "Error searching users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/referrals/leaderboard", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const s = await getSettings();
    const ticketsPerLevel = [
      parseInt(s["referral_l1_tickets"] ?? "5", 10),
      parseInt(s["referral_l2_tickets"] ?? "3", 10),
      parseInt(s["referral_l3_tickets"] ?? "2", 10),
      parseInt(s["referral_l4_tickets"] ?? "1", 10),
      parseInt(s["referral_l5_tickets"] ?? "1", 10),
      parseInt(s["referral_l6_tickets"] ?? "1", 10),
      parseInt(s["referral_l7_tickets"] ?? "1", 10),
      parseInt(s["referral_l8_tickets"] ?? "1", 10),
      parseInt(s["referral_l9_tickets"] ?? "1", 10),
      parseInt(s["referral_l10_tickets"] ?? "1", 10),
    ];

    // Import getTeamSize for team size calculation
    const { getTeamSize } = await import("./games");

    // Top 20 by accepted direct referral count
    const rows = await db
      .select({
        referrerId: referralsTable.referrerId,
        referralCount: sql<number>`COUNT(*)::int`,
      })
      .from(referralsTable)
      .where(eq(referralsTable.rewardGranted, true))
      .groupBy(referralsTable.referrerId)
      .orderBy(desc(sql<number>`COUNT(*)`))
      .limit(20);

    const enriched = await Promise.all(
      rows.map(async (r) => {
        // User details
        const [user] = await db
          .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, tier: usersTable.tier, referralCode: usersTable.referralCode })
          .from(usersTable)
          .where(eq(usersTable.id, r.referrerId));

        // Count referrals per level and total team size
        const { getTeamByLevel } = await import("./games");
        const levelCounts = await getTeamByLevel(r.referrerId);

        let totalBonusTickets = 0;
        for (let level = 1; level <= 10; level++) {
          totalBonusTickets += (levelCounts[level] ?? 0) * ticketsPerLevel[level - 1];
        }

        // Also count commission earnings
        const [{ totalCommission }] = await db
          .select({ totalCommission: sql<number>`COALESCE(SUM(${referralCommissionsTable.amountPaise}), 0)::int` })
          .from(referralCommissionsTable)
          .where(eq(referralCommissionsTable.referrerId, r.referrerId));

        const teamSize = await getTeamSize(r.referrerId);
        let commissionTier = "Bronze (5%)";
        if (teamSize >= 2500) commissionTier = "Diamond (20%)";
        else if (teamSize >= 1500) commissionTier = "Gold (15%)";
        else if (teamSize >= 500) commissionTier = "Silver (10%)";

        return {
          referrerId: r.referrerId,
          name: user?.name ?? null,
          email: user?.email ?? "",
          tier: user?.tier ?? "free",
          referralCode: user?.referralCode ?? null,
          referralCount: r.referralCount,
          totalBonusTicketsGenerated: totalBonusTickets,
          totalTeamSize: teamSize,
          commissionTier,
          totalCommissionPaise: totalCommission,
        };
      })
    );

    res.json(enriched);
  } catch (err) {
    logger.error({ err }, "Error fetching referral leaderboard");
    res.status(500).json({ error: "Internal server error" });
  }
});

async function buildReferralTreeNode(
  userId: number,
  maxDepth: number,
  currentDepth: number,
): Promise<any> {
  const [u] = await db
    .select({ id: usersTable.id, name: usersTable.name, email: usersTable.email, tier: usersTable.tier, ticketsPerDay: usersTable.ticketsPerDay })
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!u) return null;

  if (currentDepth >= maxDepth) {
    // Count children without fetching them (for expandability indicator)
    const [{ cnt }] = await db
      .select({ cnt: sql<number>`COUNT(*)::int` })
      .from(referralsTable)
      .where(eq(referralsTable.referrerId, userId));
    return {
      userId,
      name: u.name ?? null,
      email: u.email,
      tier: u.tier,
      ticketsPerDay: u.ticketsPerDay,
      rewardGranted: false,
      childCount: cnt,
      children: [],
    };
  }

  const rows = await db
    .select({ refereeId: referralsTable.refereeId, rewardGranted: referralsTable.rewardGranted })
    .from(referralsTable)
    .where(eq(referralsTable.referrerId, userId));

  const children = await Promise.all(
    rows.map((r) => buildReferralTreeNode(r.refereeId, maxDepth, currentDepth + 1))
  );

  return {
    userId,
    name: u.name ?? null,
    email: u.email,
    tier: u.tier,
    ticketsPerDay: u.ticketsPerDay,
    rewardGranted: false,
    childCount: children.length,
    children: children.filter(Boolean),
  };
}

router.get("/admin/referrals/tree", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const userId = parseInt(req.query.userId as string);
    const maxDepth = Math.min(parseInt(req.query.depth as string) || 5, 10);
    if (isNaN(userId)) {
      res.status(400).json({ error: "userId query param required" });
      return;
    }

    const [root] = await db.select().from(usersTable).where(eq(usersTable.id, userId));
    if (!root) { res.status(404).json({ error: "User not found" }); return; }

    const tree = await buildReferralTreeNode(userId, maxDepth, 0);
    res.json(tree);
  } catch (err) {
    logger.error({ err }, "Error fetching referral tree");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/referrals/attribute", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { refereeId, referrerId } = req.body;
    if (!refereeId || !referrerId) {
      res.status(400).json({ error: "refereeId and referrerId are required" });
      return;
    }

    const [referee] = await db.select().from(usersTable).where(eq(usersTable.id, refereeId));
    if (!referee) { res.status(404).json({ error: "Referee not found" }); return; }

    const [referrerUser] = await db.select().from(usersTable).where(eq(usersTable.id, referrerId));
    if (!referrerUser) { res.status(404).json({ error: "Referrer not found" }); return; }

    if (refereeId === referrerId) {
      res.status(400).json({ error: "User cannot refer themselves" });
      return;
    }

    const existing = await db.select().from(referralsTable).where(eq(referralsTable.refereeId, refereeId));
    if (existing.length > 0) {
      res.status(409).json({ error: "This user already has a referral attribution" });
      return;
    }

    const [newReferral] = await db
      .insert(referralsTable)
      .values({ referrerId, refereeId })
      .returning();

    await db
      .update(usersTable)
      .set({ referredBy: referrerUser.referralCode ?? String(referrerId) })
      .where(eq(usersTable.id, refereeId));

    res.json({ id: newReferral.id, referrerId, refereeId });
  } catch (err) {
    logger.error({ err }, "Error attributing referral");
    res.status(500).json({ error: "Internal server error" });
  }
});

const REFERRAL_LEVEL_KEYS = [
  "referral_l1_tickets", "referral_l2_tickets", "referral_l3_tickets",
  "referral_l4_tickets", "referral_l5_tickets", "referral_l6_tickets",
  "referral_l7_tickets", "referral_l8_tickets", "referral_l9_tickets", "referral_l10_tickets",
];
const DEFAULT_TICKETS = [5, 3, 2, 1, 1, 1, 1, 1, 1, 1];

router.get("/admin/referrals/config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const s = await getSettings();
    const result: Record<string, number> = {};
    for (let i = 0; i < 10; i++) {
      result[`l${i + 1}Tickets`] = parseInt(s[REFERRAL_LEVEL_KEYS[i]] ?? String(DEFAULT_TICKETS[i]), 10);
    }
    res.json(result);
  } catch (err) {
    logger.error({ err }, "Error fetching referral config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.put("/admin/referrals/config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const updates: { key: string; value: string }[] = [];
    for (let i = 0; i < 10; i++) {
      const key = `l${i + 1}Tickets`;
      const val = req.body[key];
      if (val !== undefined) {
        const v = Number(val);
        if (!Number.isInteger(v) || v < 0) {
          res.status(400).json({ error: `${key} must be a non-negative integer` });
          return;
        }
        updates.push({ key: REFERRAL_LEVEL_KEYS[i], value: String(v) });
      }
    }

    if (updates.length === 0) {
      res.status(400).json({ error: "At least one level ticket value is required" });
      return;
    }

    for (const u of updates) {
      await db
        .insert(settingsTable)
        .values({ key: u.key, value: u.value })
        .onConflictDoUpdate({ target: settingsTable.key, set: { value: u.value, updatedAt: new Date() } });
    }

    const s = await getSettings();
    const result: Record<string, number> = {};
    for (let i = 0; i < 10; i++) {
      result[`l${i + 1}Tickets`] = parseInt(s[REFERRAL_LEVEL_KEYS[i]] ?? String(DEFAULT_TICKETS[i]), 10);
    }
    res.json(result);
  } catch (err) {
    logger.error({ err }, "Error updating referral config");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── System Health, Error Log, and Audit Log ─────────────────────────────────

router.get("/admin/system/health", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;

  // DB ping
  let dbOk = false;
  let latencyMs: number | null = null;
  let dbError: string | null = null;
  try {
    const start = Date.now();
    await db.execute(sql`SELECT 1`);
    latencyMs = Date.now() - start;
    dbOk = true;
  } catch (err: any) {
    dbError = err?.message ?? "DB error";
    logger.error({ err }, "health: db ping failed");
  }

  // Active pool
  let activePool: { id: number; name: string; status: string; ticketCount: number } | null = null;
  try {
    const [pool] = await db
      .select({ id: poolsTable.id, name: poolsTable.name, status: poolsTable.status, ticketCount: poolsTable.ticketCount })
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);
    if (pool) activePool = pool;
  } catch (err: any) {
    logger.error({ err }, "health: active pool query failed");
  }

  // Memory
  let memory = { rss: 0, heapUsed: 0, heapTotal: 0 };
  try {
    const mem = process.memoryUsage();
    memory = {
      rss: Math.floor(mem.rss / 1024 / 1024),
      heapUsed: Math.floor(mem.heapUsed / 1024 / 1024),
      heapTotal: Math.floor(mem.heapTotal / 1024 / 1024),
    };
  } catch (err: any) {
    logger.error({ err }, "health: memory usage failed");
  }

  res.json({
    db: { ok: dbOk, latencyMs, error: dbError },
    uptime: Math.floor(process.uptime()),
    memory,
    activePool,
  });
});

router.get("/admin/system/errors", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  res.json(getErrors());
});

router.get("/admin/system/audit", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { action, adminEmail, limit: lim = "50", offset: off = "0" } = req.query as Record<string, string>;
    const limitN = Math.min(Number(lim) || 50, 200);
    const offsetN = Number(off) || 0;

    const conditions: any[] = [];
    if (action) conditions.push(eq(adminAuditLogTable.action, action));
    if (adminEmail) conditions.push(eq(adminAuditLogTable.adminEmail, adminEmail));

    const where = conditions.length > 0 ? and(...conditions) : undefined;

    const entries = await db
      .select()
      .from(adminAuditLogTable)
      .where(where)
      .orderBy(desc(adminAuditLogTable.createdAt))
      .limit(limitN)
      .offset(offsetN);

    const [{ total }] = await db
      .select({ total: count() })
      .from(adminAuditLogTable)
      .where(where);

    res.json({
      entries: entries.map((e) => ({
        id: e.id,
        adminEmail: e.adminEmail,
        action: e.action,
        entityType: e.entityType ?? null,
        entityId: e.entityId ?? null,
        metadata: e.metadata ?? null,
        createdAt: e.createdAt.toISOString(),
      })),
      total: Number(total),
      limit: limitN,
      offset: offsetN,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching audit log");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ──────────────────────────────────────────────────────────────────────────────
// CSV / certificate helpers
// ──────────────────────────────────────────────────────────────────────────────

function escCsv(v: string | number | boolean | null | undefined): string {
  if (v == null) return '""';
  return `"${String(v).replace(/"/g, '""')}"`;
}
function buildCsv(headers: string[], rows: (string | number | boolean | null | undefined)[][]): string {
  return [headers, ...rows].map(row => row.map(escCsv).join(",")).join("\n");
}
function sendCsv(res: any, entity: string, csv: string): void {
  const date = new Date().toISOString().slice(0, 10);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="one-pool-${entity}-${date}.csv"`);
  res.send(csv);
}
function escHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;");
}

// ── GET /admin/export/users ───────────────────────────────────────────────────
router.get("/admin/export/users", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const users = await db.select().from(usersTable).orderBy(usersTable.id);
    const wallets = await db.select().from(walletsTable);
    const walletMap = new Map(wallets.map(w => [w.userId, w.balancePaise]));

    const kycRows = await db
      .select({ userId: kycSubmissionsTable.userId, status: kycSubmissionsTable.status })
      .from(kycSubmissionsTable)
      .orderBy(desc(kycSubmissionsTable.submittedAt));
    const kycMap = new Map<number, string>();
    for (const k of kycRows) {
      if (!kycMap.has(k.userId)) kycMap.set(k.userId, k.status);
    }

    const headers = ["id", "name", "email", "tier", "walletBalance_Rs", "createdAt", "kycStatus", "banned"];
    const rows = users.map(u => [
      u.id,
      u.name ?? "",
      u.email,
      u.tier,
      ((walletMap.get(u.id) ?? 0) / 100).toFixed(2),
      u.createdAt.toISOString(),
      kycMap.get(u.id) ?? "none",
      u.bannedAt ? "true" : "false",
    ]);
    sendCsv(res, "users", buildCsv(headers, rows));
  } catch (err) {
    logger.error({ err }, "Error exporting users CSV");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /admin/export/winners ─────────────────────────────────────────────────
router.get("/admin/export/winners", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const entries = await db.select().from(winEntriesTable).orderBy(desc(winEntriesTable.wonAt));
    const draws = await db.select().from(drawResultsTable);
    const drawMap = new Map(draws.map(d => [d.id, d]));

    const userIds = [...new Set(entries.map(e => e.userId))];
    const userRows = userIds.length > 0
      ? await db.select({ id: usersTable.id, email: usersTable.email }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const emailMap = new Map(userRows.map(u => [u.id, u.email]));

    const headers = ["id", "drawId", "winnerId", "userName", "email", "poolName", "prizeType", "prizeAmount_Rs", "paidOut", "wonAt"];
    const rows = entries.map(e => {
      const draw = drawMap.get(e.drawId);
      return [
        e.id,
        e.drawId,
        e.userId,
        e.userName,
        emailMap.get(e.userId) ?? "",
        draw?.poolName ?? "",
        e.prizeType,
        e.prizeAmount.toFixed(0),
        e.paidOut ? "true" : "false",
        e.wonAt.toISOString(),
      ];
    });
    sendCsv(res, "winners", buildCsv(headers, rows));
  } catch (err) {
    logger.error({ err }, "Error exporting winners CSV");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /admin/export/kyc ─────────────────────────────────────────────────────
router.get("/admin/export/kyc", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const rows = await db
      .select({
        id: kycSubmissionsTable.id,
        userId: kycSubmissionsTable.userId,
        status: kycSubmissionsTable.status,
        submittedAt: kycSubmissionsTable.submittedAt,
        reviewedAt: kycSubmissionsTable.reviewedAt,
      })
      .from(kycSubmissionsTable)
      .orderBy(desc(kycSubmissionsTable.submittedAt));
    const userIds = [...new Set(rows.map(r => r.userId))];
    const userRows = userIds.length > 0
      ? await db.select({ id: usersTable.id, email: usersTable.email }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const emailMap = new Map(userRows.map(u => [u.id, u.email]));

    const headers = ["id", "userId", "email", "status", "submittedAt", "reviewedAt"];
    const csvRows = rows.map(k => [
      k.id,
      k.userId,
      emailMap.get(k.userId) ?? "",
      k.status,
      k.submittedAt.toISOString(),
      k.reviewedAt?.toISOString() ?? "",
    ]);
    sendCsv(res, "kyc", buildCsv(headers, csvRows));
  } catch (err) {
    logger.error({ err }, "Error exporting KYC CSV");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /admin/withdrawals ─────────────────────────────────────────────
router.get("/admin/withdrawals", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const txns = await db
      .select()
      .from(walletTransactionsTable)
      .where(
        and(
          eq(walletTransactionsTable.type, "withdrawal"),
          inArray(walletTransactionsTable.status, ["pending", "under_review"])
        )
      )
      .orderBy(desc(walletTransactionsTable.createdAt))
      .limit(200);

    const walletIds = [...new Set(txns.map(t => t.walletId))];
    const wallets = walletIds.length > 0
      ? await db.select().from(walletsTable).where(inArray(walletsTable.id, walletIds))
      : [];
    const walletToUser = new Map(wallets.map(w => [w.id, w.userId]));

    const userIds = [...new Set(wallets.map(w => w.userId))];
    const userRows = userIds.length > 0
      ? await db.select({ id: usersTable.id, name: usersTable.name, email: usersTable.email }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const userMap = new Map(userRows.map(u => [u.id, u]));

    const enriched = txns.map(t => {
      const userId = walletToUser.get(t.walletId);
      const user = userId ? userMap.get(userId) : undefined;
      return {
        ...t,
        userName: user?.name ?? null,
        userEmail: user?.email ?? "",
      };
    });

    res.json(enriched);
  } catch (err) {
    logger.error({ err }, "Error listing withdrawals");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── PATCH /admin/withdrawals/:id/process ─────────────────────────────────────────
router.patch("/admin/withdrawals/:id/process", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  const action = req.body?.action as string;
  const txnId = parseInt(req.params.id);
  if (isNaN(txnId) || !["complete", "fail", "under_review"].includes(action)) {
    res.status(400).json({ error: "Invalid action. Use 'complete', 'fail', or 'under_review'" });
    return;
  }

  try {
    const [txn] = await db.select().from(walletTransactionsTable).where(eq(walletTransactionsTable.id, txnId));
    if (!txn) { res.status(404).json({ error: "Withdrawal not found" }); return; }
    if (txn.type !== "withdrawal") { res.status(400).json({ error: "Not a withdrawal transaction" }); return; }
    if (txn.status !== "pending" && txn.status !== "under_review") {
      res.status(409).json({ error: "Already processed" }); return;
    }

    let updatedWallet: typeof walletsTable.$inferSelect | undefined;
    await db.transaction(async (tx) => {
      if (action === "fail") {
        // Refund the user
        const refundAmount = Math.abs(Number(txn.amountPaise));
        const [refunded] = await tx
          .update(walletsTable)
          .set({ balancePaise: sql`balance_paise + ${refundAmount}` })
          .where(eq(walletsTable.id, txn.walletId))
          .returning();
        await tx
          .update(walletTransactionsTable)
          .set({ status: "failed", note: `Failed by admin. Refunded ${refundAmount} paise.` })
          .where(eq(walletTransactionsTable.id, txnId));
        updatedWallet = refunded;
        void logAdminAction(await getAdminEmail(req), "admin_withdrawal_fail", "withdrawal", String(txnId), { refundAmount, walletId: txn.walletId });
      } else if (action === "complete") {
        await tx
          .update(walletTransactionsTable)
          .set({ status: "completed", note: `Completed by admin. UPI: ${txn.upiId ?? "—"}` })
          .where(eq(walletTransactionsTable.id, txnId));
        void logAdminAction(await getAdminEmail(req), "admin_withdrawal_complete", "withdrawal", String(txnId), { walletId: txn.walletId });
      } else {
        await tx
          .update(walletTransactionsTable)
          .set({ status: "under_review", note: `Moved to under review by admin.` })
          .where(eq(walletTransactionsTable.id, txnId));
        void logAdminAction(await getAdminEmail(req), "admin_withdrawal_under_review", "withdrawal", String(txnId), { walletId: txn.walletId });
      }
    });

    logger.info({ txnId, action, adminUserId: getAuth(req).userId }, "admin: withdrawal processed");
    res.json({ message: `Withdrawal ${action}d`, newBalancePaise: updatedWallet?.balancePaise });
  } catch (err) {
    logger.error({ err }, "Error processing withdrawal");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /admin/export/withdrawals ─────────────────────────────────────────────
router.get("/admin/export/withdrawals", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const txns = await db
      .select()
      .from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.type, "withdrawal"))
      .orderBy(desc(walletTransactionsTable.createdAt));

    const walletIds = [...new Set(txns.map(t => t.walletId))];
    const wallets = walletIds.length > 0
      ? await db.select().from(walletsTable).where(inArray(walletsTable.id, walletIds))
      : [];
    const walletToUser = new Map(wallets.map(w => [w.id, w.userId]));

    const userIds = [...new Set(wallets.map(w => w.userId))];
    const userRows = userIds.length > 0
      ? await db.select({ id: usersTable.id, email: usersTable.email }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const emailMap = new Map(userRows.map(u => [u.id, u.email]));

    const headers = ["id", "userId", "email", "amount_Rs", "status", "requestedAt", "processedAt"];
    const csvRows = txns.map(t => {
      const userId = walletToUser.get(t.walletId);
      return [
        t.id,
        userId ?? "",
        emailMap.get(userId ?? -1) ?? "",
        (Math.abs(Number(t.amountPaise)) / 100).toFixed(2),
        t.status,
        t.createdAt.toISOString(),
        t.status === "completed" || t.status === "failed" ? t.createdAt.toISOString() : "",
      ];
    });
    sendCsv(res, "withdrawals", buildCsv(headers, csvRows));
  } catch (err) {
    logger.error({ err }, "Error exporting withdrawals CSV");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /admin/export/tickets ─────────────────────────────────────────────────
// Exports current active pool tickets only (matching the Ticket Engine tab scope)
router.get("/admin/export/tickets", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [activePool] = await db
      .select({ id: poolsTable.id })
      .from(poolsTable)
      .where(eq(poolsTable.status, "active"))
      .limit(1);

    if (!activePool) {
      sendCsv(res, "tickets", buildCsv(["ticketNumber", "userId", "email", "source", "createdAt"], []));
      return;
    }

    const tickets = await db
      .select()
      .from(ticketsTable)
      .where(eq(ticketsTable.poolId, activePool.id))
      .orderBy(ticketsTable.createdAt);

    const userIds = [...new Set(tickets.map(t => t.userId))];
    const userRows = userIds.length > 0
      ? await db.select({ id: usersTable.id, email: usersTable.email }).from(usersTable).where(inArray(usersTable.id, userIds))
      : [];
    const emailMap = new Map(userRows.map(u => [u.id, u.email]));

    const headers = ["ticketNumber", "userId", "email", "source", "createdAt"];
    const csvRows = tickets.map(t => [
      t.ticketNumber,
      t.userId,
      emailMap.get(t.userId) ?? "",
      t.ticketNumber.startsWith("BONUS") ? "bonus" : "base",
      t.createdAt.toISOString(),
    ]);
    sendCsv(res, "tickets", buildCsv(headers, csvRows));
  } catch (err) {
    logger.error({ err }, "Error exporting tickets CSV");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── GET /admin/winners/:winEntryId/certificate ────────────────────────────────
router.get("/admin/winners/:winEntryId/certificate", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const winEntryId = parseInt(req.params.winEntryId);
    if (isNaN(winEntryId)) { res.status(400).json({ error: "Invalid win entry ID" }); return; }

    const [entry] = await db.select().from(winEntriesTable).where(eq(winEntriesTable.id, winEntryId));
    if (!entry) { res.status(404).json({ error: "Win entry not found" }); return; }

    const [draw] = await db.select().from(drawResultsTable).where(eq(drawResultsTable.id, entry.drawId));

    const certNum = `ONE-${String(winEntryId).padStart(6, "0")}`;
    const drawDate = draw?.drawnAt
      ? new Date(draw.drawnAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
      : new Date(entry.wonAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });
    const poolName = draw?.poolName ?? `Draw #${entry.drawId}`;
    const prizeRs = entry.prizeAmount.toLocaleString("en-IN");
    const prizeLabel = entry.prizeType === "grand" ? "Grand Prize" : entry.prizeType === "runner_up" ? "Runner-Up Prize" : "Micro Prize";

    // Escape all DB-sourced values before interpolation to prevent XSS
    const safeWinnerName = escHtml(entry.userName);
    const safePoolName = escHtml(poolName);
    const safePrizeLabel = escHtml(prizeLabel);
    const safeDrawDate = escHtml(drawDate);
    const safePrizeRs = escHtml(prizeRs);
    const safeCertNum = escHtml(certNum);

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Winner Certificate — ${safeCertNum}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: Georgia, 'Times New Roman', serif; background: #f9f6f0; display: flex; justify-content: center; align-items: center; min-height: 100vh; padding: 32px; }
    .cert { background: #fff; width: 760px; border: 3px solid #FF6600; border-radius: 16px; padding: 56px 64px; position: relative; box-shadow: 0 8px 40px rgba(255,102,0,0.12); }
    .cert::before { content: ''; position: absolute; inset: 10px; border: 1px solid #ffe0c4; border-radius: 10px; pointer-events: none; }
    .logo { display: flex; align-items: center; gap: 12px; justify-content: center; margin-bottom: 40px; }
    .logo-box { background: #FF6600; color: #fff; font-weight: 900; font-size: 22px; width: 44px; height: 44px; border-radius: 10px; display: flex; align-items: center; justify-content: center; font-family: Arial, sans-serif; }
    .logo-text { font-size: 26px; font-weight: 800; color: #FF6600; letter-spacing: 1px; font-family: Arial, sans-serif; }
    .title { text-align: center; font-size: 13px; font-family: Arial, sans-serif; letter-spacing: 4px; text-transform: uppercase; color: #999; margin-bottom: 12px; }
    .headline { text-align: center; font-size: 42px; font-weight: 700; color: #1a1a1a; margin-bottom: 8px; }
    .subtitle { text-align: center; font-size: 16px; color: #888; font-family: Arial, sans-serif; margin-bottom: 40px; }
    .divider { width: 80px; height: 3px; background: #FF6600; margin: 0 auto 40px; border-radius: 2px; }
    .awarded-to { text-align: center; font-size: 13px; font-family: Arial, sans-serif; letter-spacing: 3px; text-transform: uppercase; color: #aaa; margin-bottom: 12px; }
    .winner-name { text-align: center; font-size: 36px; font-weight: 700; color: #FF6600; margin-bottom: 32px; }
    .details { background: #fff8f3; border: 1px solid #ffe0c4; border-radius: 12px; padding: 24px 32px; margin-bottom: 40px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
    .detail-item { }
    .detail-label { font-size: 11px; font-family: Arial, sans-serif; letter-spacing: 2px; text-transform: uppercase; color: #aaa; margin-bottom: 6px; }
    .detail-value { font-size: 18px; font-weight: 600; color: #1a1a1a; font-family: Arial, sans-serif; }
    .prize-value { font-size: 24px; font-weight: 800; color: #FF6600; }
    .cert-num { text-align: center; font-size: 12px; font-family: 'Courier New', monospace; color: #bbb; margin-bottom: 24px; letter-spacing: 2px; }
    .footer { text-align: center; font-size: 13px; color: #bbb; font-family: Arial, sans-serif; line-height: 1.8; }
    .seal { width: 80px; height: 80px; border-radius: 50%; background: #FF6600; margin: 0 auto 20px; display: flex; align-items: center; justify-content: center; flex-direction: column; }
    .seal-text { color: #fff; font-size: 9px; font-family: Arial, sans-serif; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; text-align: center; }
    @media print {
      body { background: #fff; padding: 0; }
      .cert { box-shadow: none; border-radius: 0; width: 100%; border-color: #FF6600; }
      .cert::before { display: none; }
    }
  </style>
</head>
<body>
  <div class="cert">
    <div class="logo">
      <div class="logo-box">1</div>
      <div class="logo-text">ONE POOL</div>
    </div>
    <p class="title">Certificate of Achievement</p>
    <h1 class="headline">Winner Certificate</h1>
    <p class="subtitle">India's Community Reward Pool Platform</p>
    <div class="divider"></div>
    <p class="awarded-to">This certificate is proudly awarded to</p>
    <p class="winner-name">${safeWinnerName}</p>
    <div class="details">
      <div class="detail-item">
        <div class="detail-label">Pool</div>
        <div class="detail-value">${safePoolName}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Prize Category</div>
        <div class="detail-value">${safePrizeLabel}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Draw Date</div>
        <div class="detail-value">${safeDrawDate}</div>
      </div>
      <div class="detail-item">
        <div class="detail-label">Prize Amount</div>
        <div class="prize-value">&#8377;${safePrizeRs}</div>
      </div>
    </div>
    <div class="seal">
      <div class="seal-text">One Pool<br>Verified<br>Winner</div>
    </div>
    <p class="cert-num">Certificate No: ${safeCertNum}</p>
    <div class="footer">
      One Pool — India's Community Reward Pool Platform<br>
      This certificate is valid proof of a legitimate draw win on the One Pool platform.
    </div>
  </div>
</body>
</html>`;

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.send(html);
  } catch (err) {
    logger.error({ err }, "Error generating winner certificate");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ─── Fraud Admin Routes ────────────────────────────────────────────────────────

router.get("/admin/fraud/events", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { type, severity, resolved, limit: limitQ, offset: offsetQ } = req.query;
    const pageLimit = Math.min(parseInt(String(limitQ ?? "50"), 10), 200);
    const pageOffset = parseInt(String(offsetQ ?? "0"), 10);

    const conditions = [];
    if (type) conditions.push(eq(fraudEventsTable.type, String(type)));
    if (severity) conditions.push(eq(fraudEventsTable.severity, String(severity)));
    if (resolved === "true") conditions.push(isNotNull(fraudEventsTable.resolvedAt));
    if (resolved === "false") conditions.push(isNull(fraudEventsTable.resolvedAt));

    const rows = await db
      .select({
        id: fraudEventsTable.id,
        userId: fraudEventsTable.userId,
        type: fraudEventsTable.type,
        severity: fraudEventsTable.severity,
        metadata: fraudEventsTable.metadata,
        createdAt: fraudEventsTable.createdAt,
        resolvedAt: fraudEventsTable.resolvedAt,
        resolvedBy: fraudEventsTable.resolvedBy,
        userEmail: usersTable.email,
      })
      .from(fraudEventsTable)
      .innerJoin(usersTable, eq(fraudEventsTable.userId, usersTable.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(fraudEventsTable.createdAt))
      .limit(pageLimit)
      .offset(pageOffset);

    const [{ total }] = await db
      .select({ total: count() })
      .from(fraudEventsTable)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    res.json({ events: rows, total: Number(total), limit: pageLimit, offset: pageOffset });
  } catch (err) {
    logger.error({ err }, "Error fetching fraud events");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/fraud/users", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const topUsers = await db
      .select({
        id: usersTable.id,
        email: usersTable.email,
        name: usersTable.name,
        riskScore: usersTable.riskScore,
        bannedAt: usersTable.bannedAt,
      })
      .from(usersTable)
      .where(gte(usersTable.riskScore, 1))
      .orderBy(desc(usersTable.riskScore))
      .limit(50);

    const results = await Promise.all(
      topUsers.map(async (u) => {
        const events = await db
          .select({ type: fraudEventsTable.type, severity: fraudEventsTable.severity, createdAt: fraudEventsTable.createdAt })
          .from(fraudEventsTable)
          .where(and(eq(fraudEventsTable.userId, u.id), isNull(fraudEventsTable.resolvedAt)))
          .orderBy(desc(fraudEventsTable.createdAt));
        return {
          ...u,
          openEventCount: events.length,
          lastEventType: events[0]?.type ?? null,
          lastEventAt: events[0]?.createdAt ?? null,
        };
      })
    );

    res.json(results);
  } catch (err) {
    logger.error({ err }, "Error fetching fraud users");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/fraud/events/:eventId/resolve", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const eventId = parseInt(req.params.eventId);
    if (isNaN(eventId)) { res.status(400).json({ error: "Invalid event ID" }); return; }

    const adminEmail = await getAdminEmail(req);
    const [updated] = await db
      .update(fraudEventsTable)
      .set({ resolvedAt: new Date(), resolvedBy: adminEmail })
      .where(and(eq(fraudEventsTable.id, eventId), isNull(fraudEventsTable.resolvedAt)))
      .returning();

    if (!updated) { res.status(404).json({ error: "Event not found or already resolved" }); return; }

    await updateRiskScore(updated.userId);
    void logAdminAction(adminEmail, "resolve_fraud_event", "fraud_event", String(eventId), { userId: updated.userId });

    // Return full FraudEvent shape (including userEmail) to match OpenAPI contract.
    const [user] = await db.select({ email: usersTable.email }).from(usersTable).where(eq(usersTable.id, updated.userId));
    res.json({ ...updated, userEmail: user?.email ?? "" });
  } catch (err) {
    logger.error({ err }, "Error resolving fraud event");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/fraud/stats", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const last24h = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [{ openCount }] = await db
      .select({ openCount: count() })
      .from(fraudEventsTable)
      .where(isNull(fraudEventsTable.resolvedAt));

    const [{ criticalCount }] = await db
      .select({ criticalCount: count() })
      .from(fraudEventsTable)
      .where(and(isNull(fraudEventsTable.resolvedAt), eq(fraudEventsTable.severity, "critical")));

    const [{ last24hCount }] = await db
      .select({ last24hCount: count() })
      .from(fraudEventsTable)
      .where(gte(fraudEventsTable.createdAt, last24h));

    const [{ highRiskUsers }] = await db
      .select({ highRiskUsers: count() })
      .from(usersTable)
      .where(gte(usersTable.riskScore, 50));

    const [{ totalUsers }] = await db.select({ totalUsers: count() }).from(usersTable);

    const bySeverity = await db
      .select({ severity: fraudEventsTable.severity, cnt: count() })
      .from(fraudEventsTable)
      .where(gte(fraudEventsTable.createdAt, last30Days))
      .groupBy(fraudEventsTable.severity);

    const byType = await db
      .select({ type: fraudEventsTable.type, cnt: count() })
      .from(fraudEventsTable)
      .where(gte(fraudEventsTable.createdAt, last30Days))
      .groupBy(fraudEventsTable.type);

    const pctHighRisk = totalUsers > 0 ? Math.round((Number(highRiskUsers) / Number(totalUsers)) * 100) : 0;

    res.json({
      openCount: Number(openCount),
      criticalCount: Number(criticalCount),
      last24hCount: Number(last24hCount),
      highRiskUserPct: pctHighRisk,
      bySeverity: Object.fromEntries(bySeverity.map((r) => [r.severity, Number(r.cnt)])),
      byType: Object.fromEntries(byType.map((r) => [r.type, Number(r.cnt)])),
    });
  } catch (err) {
    logger.error({ err }, "Error fetching fraud stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
