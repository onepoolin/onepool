import { Router } from "express";
import { getAuth } from "@clerk/express";
import { socialTaskLimiter } from "../middlewares/rateLimiter";
import { validateBody, socialTaskClaimBodySchema, adminCreateTaskBodySchema, adminPatchTaskBodySchema } from "../middlewares/validateBody";
import { db } from "@workspace/db";
import {
  usersTable,
  ticketsTable,
  poolsTable,
  socialTaskCompletionsTable,
  socialTasksTable,
  userTaskCompletionsTable,
  walletsTable,
  walletTransactionsTable,
} from "@workspace/db";
import { eq, and, gte, sql, count, desc } from "drizzle-orm";
import { logger } from "../lib/logger";
import { createHmac, randomUUID } from "crypto";

const router = Router();

// ── Click-token helpers ───────────────────────────────────────────────────────
// When a user clicks "Go →", their browser navigates to GET /tasks/:taskId/redirect.
// The server authenticates the user, generates an HMAC-signed visit token, stores
// the nonce for one-time use, sets the token in an HttpOnly cookie, and issues a
// real 302 redirect to the external URL. POST /tasks/:taskId/complete reads the
// cookie, validates the signature, expiry, user/task binding, and nonce (one-time),
// then processes the reward. No token ever touches client-side JavaScript.

const isDev = process.env["NODE_ENV"] !== "production";

let CLICK_SECRET: string;
if (process.env["TASK_CLICK_SECRET"]) {
  CLICK_SECRET = process.env["TASK_CLICK_SECRET"];
} else if (isDev) {
  CLICK_SECRET = "dev-ephemeral-" + randomUUID();
  logger.warn("TASK_CLICK_SECRET not set — using ephemeral dev secret (tokens invalidated on restart)");
} else {
  throw new Error("TASK_CLICK_SECRET environment variable is required in production");
}

const TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

function taskCookieName(taskId: number): string {
  return `task_visit_${taskId}`;
}

/** Generate a signed cookie value and persist the nonce in the DB (one-time use). */
async function issueVisitToken(userId: number, taskId: number): Promise<string> {
  const nonce = randomUUID();
  const issuedAt = Date.now();
  const expiresAt = new Date(issuedAt + TOKEN_TTL_MS);
  const payload = `${userId}:${taskId}:${nonce}:${issuedAt}`;
  const sig = createHmac("sha256", CLICK_SECRET).update(payload).digest("hex");
  const token = Buffer.from(payload).toString("base64url") + "." + sig;
  // Persist nonce to DB — survives restarts and scale-out; one-time use enforced at consume time
  await db.execute(
    sql`INSERT INTO social_task_visit_nonces (nonce, user_id, task_id, expires_at)
        VALUES (${nonce}::uuid, ${userId}, ${taskId}, ${expiresAt.toISOString()}::timestamptz)`
  );
  // Opportunistically prune expired nonces (non-blocking)
  db.execute(sql`DELETE FROM social_task_visit_nonces WHERE expires_at < NOW()`).catch(() => {});
  return token;
}

/**
 * Validate the cookie value and consume the nonce (one-time use, DB-backed).
 * Returns true if valid; false if tampered, expired, wrong user/task, or replayed.
 */
async function validateAndConsumeVisitToken(token: string, userId: number, taskId: number): Promise<boolean> {
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx === -1) return false;
  const payloadB64 = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  let payload: string;
  try { payload = Buffer.from(payloadB64, "base64url").toString(); } catch { return false; }
  const parts = payload.split(":");
  if (parts.length !== 4) return false;
  const [tUserId, tTaskId, nonce, issuedAtStr] = parts;
  const expectedSig = createHmac("sha256", CLICK_SECRET).update(payload).digest("hex");
  if (sig !== expectedSig) return false;
  if (Number(tUserId) !== userId || Number(tTaskId) !== taskId) return false;
  if (Date.now() > Number(issuedAtStr) + TOKEN_TTL_MS) return false;
  // Atomically delete the nonce — if zero rows deleted it was already consumed or never existed
  const result = await db.execute(
    sql`DELETE FROM social_task_visit_nonces
        WHERE nonce = ${nonce}::uuid
          AND user_id = ${userId}
          AND task_id = ${taskId}
          AND expires_at > NOW()
        RETURNING nonce`
  );
  return (result.rows?.length ?? 0) > 0;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

async function requireUser(req: any, res: any) {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return null; }
  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
  if (!user) { res.status(404).json({ error: "User not found" }); return null; }
  return user;
}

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

async function addBonusTickets(userId: number, n: number, prefix: string) {
  if (n <= 0) return;
  const [pool] = await db.select().from(poolsTable).where(eq(poolsTable.status, "active")).limit(1);
  if (!pool) return;
  const rows = Array.from({ length: n }, (_, i) => ({
    userId,
    poolId: pool.id,
    ticketNumber: `${prefix}-${userId}-${Date.now()}-${i}`,
    source: "bonus" as const,
  }));
  await db.insert(ticketsTable).values(rows);
  await db
    .update(poolsTable)
    .set({ ticketCount: sql`ticket_count + ${n}` })
    .where(eq(poolsTable.id, pool.id));
}

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

// ── Legacy daily social share tasks (keep for backwards compat) ───────────────

const DAILY_TASKS = [
  { type: "whatsapp_share", label: "Share on WhatsApp", emoji: "💬", tickets: 2, description: "Share your referral link with friends on WhatsApp" },
  { type: "facebook_share", label: "Share on Facebook", emoji: "👍", tickets: 2, description: "Post your referral link on Facebook" },
  { type: "instagram_share", label: "Share on Instagram", emoji: "📸", tickets: 2, description: "Share a post or story about One Pool on Instagram" },
  { type: "brand_promo", label: "Promote One Pool", emoji: "📣", tickets: 3, description: "Tell someone about One Pool today — spread the word!" },
] as const;

type TaskType = typeof DAILY_TASKS[number]["type"];
const VALID_TYPES = DAILY_TASKS.map(t => t.type);

// GET /api/social-tasks/today
router.get("/social-tasks/today", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const todayRows = await db
      .select()
      .from(socialTaskCompletionsTable)
      .where(and(
        eq(socialTaskCompletionsTable.userId, user.id),
        gte(socialTaskCompletionsTable.completedAt, startOfToday())
      ));
    const completedTypes = new Set(todayRows.map(r => r.taskType));
    const tasks = DAILY_TASKS.map(t => ({
      type: t.type,
      label: t.label,
      emoji: t.emoji,
      tickets: t.tickets,
      description: t.description,
      completed: completedTypes.has(t.type),
      completedAt: todayRows.find(r => r.taskType === t.type)?.completedAt?.toISOString() ?? null,
    }));
    res.json({ tasks });
  } catch (err) {
    logger.error({ err }, "Error getting social tasks status");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/social-tasks/claim
router.post("/social-tasks/claim", socialTaskLimiter, validateBody(socialTaskClaimBodySchema), async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const { taskType } = req.body as { taskType: string };
  if (!taskType || !VALID_TYPES.includes(taskType as TaskType)) {
    res.status(400).json({ error: "Invalid task type" });
    return;
  }
  const task = DAILY_TASKS.find(t => t.type === taskType)!;
  try {
    const [existing] = await db
      .select()
      .from(socialTaskCompletionsTable)
      .where(and(
        eq(socialTaskCompletionsTable.userId, user.id),
        eq(socialTaskCompletionsTable.taskType, taskType),
        gte(socialTaskCompletionsTable.completedAt, startOfToday())
      ))
      .limit(1);
    if (existing) {
      res.status(409).json({ error: "Already claimed today", alreadyClaimed: true });
      return;
    }
    await db.insert(socialTaskCompletionsTable).values({ userId: user.id, taskType });
    await addBonusTickets(user.id, task.tickets, "BONUS-SOCIAL");
    logger.info({ userId: user.id, taskType, tickets: task.tickets }, "Social task claimed");
    res.json({
      success: true,
      taskType,
      ticketsEarned: task.tickets,
      message: `${task.emoji} +${task.tickets} bonus ticket${task.tickets > 1 ? "s" : ""} added!`,
    });
  } catch (err) {
    logger.error({ err }, "Error claiming social task");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── New one-time DB-backed tasks ──────────────────────────────────────────────

// GET /api/tasks/:taskId/redirect — issue a signed visit token (HttpOnly cookie) then redirect
router.get("/tasks/:taskId/redirect", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const taskId = Number(req.params["taskId"]);
  if (!taskId) { res.status(400).json({ error: "Invalid task id" }); return; }

  try {
    const [task] = await db
      .select()
      .from(socialTasksTable)
      .where(and(eq(socialTasksTable.id, taskId), eq(socialTasksTable.isActive, "true")))
      .limit(1);
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }

    const visitToken = await issueVisitToken(user.id, taskId);
    res.cookie(taskCookieName(taskId), visitToken, {
      httpOnly: true,
      sameSite: "strict",
      secure: !isDev,
      maxAge: TOKEN_TTL_MS,
      path: "/api",
    });
    logger.info({ userId: user.id, taskId }, "tasks: visit token issued, redirecting");
    res.redirect(302, task.url);
  } catch (err) {
    logger.error({ err }, "Error issuing task visit token");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/tasks — active tasks with per-user completion status
router.get("/tasks", async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  try {
    const tasks = await db
      .select()
      .from(socialTasksTable)
      .where(eq(socialTasksTable.isActive, "true"))
      .orderBy(socialTasksTable.displayOrder);

    const completions = await db
      .select({ taskId: userTaskCompletionsTable.taskId, completedAt: userTaskCompletionsTable.completedAt })
      .from(userTaskCompletionsTable)
      .where(eq(userTaskCompletionsTable.userId, user.id));

    const completedMap = new Map(completions.map(c => [c.taskId, c.completedAt]));

    res.json(tasks.map(t => ({
      id: t.id,
      title: t.title,
      description: t.description ?? null,
      url: t.url,
      icon: t.icon,
      rewardTickets: t.rewardTickets,
      completed: completedMap.has(t.id),
      completedAt: completedMap.get(t.id)?.toISOString() ?? null,
    })));
  } catch (err) {
    logger.error({ err }, "Error fetching tasks");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/tasks/:taskId/complete — one-time claim
router.post("/tasks/:taskId/complete", socialTaskLimiter, async (req, res) => {
  const user = await requireUser(req, res);
  if (!user) return;
  const taskId = Number(req.params["taskId"]);
  if (!taskId) { res.status(400).json({ error: "Invalid task id" }); return; }

  try {
    const [task] = await db
      .select()
      .from(socialTasksTable)
      .where(and(eq(socialTasksTable.id, taskId), eq(socialTasksTable.isActive, "true")))
      .limit(1);
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }

    // Validate the HttpOnly visit token set by GET /tasks/:taskId/redirect
    const cookieName = taskCookieName(taskId);
    const visitToken = (req as any).cookies?.[cookieName] as string | undefined;
    if (!visitToken || !(await validateAndConsumeVisitToken(visitToken, user.id, taskId))) {
      res.status(403).json({ error: "Visit the task link first before claiming the reward" });
      return;
    }

    const [existing] = await db
      .select()
      .from(userTaskCompletionsTable)
      .where(and(
        eq(userTaskCompletionsTable.userId, user.id),
        eq(userTaskCompletionsTable.taskId, taskId)
      ))
      .limit(1);

    if (existing) {
      res.status(409).json({ error: "Already claimed", alreadyClaimed: true });
      return;
    }

    // Clear the consumed cookie
    res.clearCookie(cookieName, { path: "/api" });

    await db.insert(userTaskCompletionsTable).values({
      userId: user.id,
      taskId,
      ticketsAwarded: task.rewardTickets,
    });

    await addBonusTickets(user.id, task.rewardTickets, "BONUS-TASK");

    // Record in wallet ledger for auditability (0 paise — it's a ticket reward not money)
    try {
      const [wallet] = await db.select().from(walletsTable).where(eq(walletsTable.userId, user.id));
      if (wallet) {
        await db.insert(walletTransactionsTable).values({
          walletId: wallet.id,
          amountPaise: 0,
          type: "social_task",
          status: "completed",
          note: `${task.icon} ${task.title} — +${task.rewardTickets} bonus ticket${task.rewardTickets !== 1 ? "s" : ""}`,
        });
      }
    } catch { /* non-critical */ }

    logger.info({ userId: user.id, taskId, tickets: task.rewardTickets }, "tasks: one-time task claimed");
    res.json({
      success: true,
      taskId,
      ticketsEarned: task.rewardTickets,
      message: `${task.icon} +${task.rewardTickets} bonus ticket${task.rewardTickets !== 1 ? "s" : ""} added!`,
    });
  } catch (err: any) {
    // Postgres unique_violation (23505) — race-condition double-claim; treat as 409
    if (err?.code === "23505") {
      res.status(409).json({ error: "Already claimed", alreadyClaimed: true });
      return;
    }
    logger.error({ err }, "Error completing task");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Admin task management ─────────────────────────────────────────────────────

// GET /api/admin/tasks
router.get("/admin/tasks", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const tasks = await db
      .select({
        id: socialTasksTable.id,
        title: socialTasksTable.title,
        description: socialTasksTable.description,
        url: socialTasksTable.url,
        icon: socialTasksTable.icon,
        rewardTickets: socialTasksTable.rewardTickets,
        isActive: socialTasksTable.isActive,
        displayOrder: socialTasksTable.displayOrder,
        createdAt: socialTasksTable.createdAt,
        completionCount: count(userTaskCompletionsTable.id),
      })
      .from(socialTasksTable)
      .leftJoin(userTaskCompletionsTable, eq(userTaskCompletionsTable.taskId, socialTasksTable.id))
      .groupBy(socialTasksTable.id)
      .orderBy(socialTasksTable.displayOrder);

    res.json(tasks.map(t => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      completionCount: Number(t.completionCount),
    })));
  } catch (err) {
    logger.error({ err }, "admin: error listing tasks");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/admin/tasks
router.post("/admin/tasks", validateBody(adminCreateTaskBodySchema), async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  const { title, description, url, icon, rewardTickets, isActive, displayOrder } = req.body as {
    title: string; description?: string; url: string; icon?: string;
    rewardTickets?: number; isActive?: boolean; displayOrder?: number;
  };
  if (!title || !url) { res.status(400).json({ error: "title and url are required" }); return; }
  try {
    const [task] = await db.insert(socialTasksTable).values({
      title,
      description: description ?? null,
      url,
      icon: icon ?? "⭐",
      rewardTickets: rewardTickets ?? 2,
      isActive: (isActive ?? true) ? "true" : "false",
      displayOrder: displayOrder ?? 0,
    }).returning();
    logger.info({ taskId: task.id, title }, "admin: created social task");
    res.status(201).json({ ...task, createdAt: task.createdAt.toISOString(), completionCount: 0 });
  } catch (err) {
    logger.error({ err }, "admin: error creating task");
    res.status(500).json({ error: "Internal server error" });
  }
});

// PATCH /api/admin/tasks/:taskId
router.patch("/admin/tasks/:taskId", validateBody(adminPatchTaskBodySchema), async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  const taskId = Number(req.params["taskId"]);
  if (!taskId) { res.status(400).json({ error: "Invalid task id" }); return; }
  const { title, description, url, icon, rewardTickets, isActive, displayOrder } = req.body as {
    title?: string; description?: string; url?: string; icon?: string;
    rewardTickets?: number; isActive?: boolean; displayOrder?: number;
  };
  const patch: Record<string, unknown> = {};
  if (title !== undefined) patch["title"] = title;
  if (description !== undefined) patch["description"] = description;
  if (url !== undefined) patch["url"] = url;
  if (icon !== undefined) patch["icon"] = icon;
  if (rewardTickets !== undefined) patch["rewardTickets"] = rewardTickets;
  if (isActive !== undefined) patch["isActive"] = isActive ? "true" : "false";
  if (displayOrder !== undefined) patch["displayOrder"] = displayOrder;
  if (Object.keys(patch).length === 0) { res.status(400).json({ error: "No fields to update" }); return; }
  try {
    const [task] = await db.update(socialTasksTable).set(patch).where(eq(socialTasksTable.id, taskId)).returning();
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    logger.info({ taskId, patch }, "admin: updated social task");
    // Re-fetch completion count so response matches AdminTask schema
    const [{ completionCount }] = await db
      .select({ completionCount: count(userTaskCompletionsTable.id) })
      .from(userTaskCompletionsTable)
      .where(eq(userTaskCompletionsTable.taskId, taskId));
    res.json({ ...task, createdAt: task.createdAt.toISOString(), completionCount: Number(completionCount) });
  } catch (err) {
    logger.error({ err }, "admin: error updating task");
    res.status(500).json({ error: "Internal server error" });
  }
});

// DELETE /api/admin/tasks/:taskId — soft delete (marks inactive)
router.delete("/admin/tasks/:taskId", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  const taskId = Number(req.params["taskId"]);
  if (!taskId) { res.status(400).json({ error: "Invalid task id" }); return; }
  try {
    const [task] = await db
      .update(socialTasksTable)
      .set({ isActive: "false" })
      .where(eq(socialTasksTable.id, taskId))
      .returning();
    if (!task) { res.status(404).json({ error: "Task not found" }); return; }
    logger.info({ taskId }, "admin: soft-deleted social task");
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "admin: error deleting task");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
