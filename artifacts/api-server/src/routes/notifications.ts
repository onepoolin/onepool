import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import {
  notificationsTable,
  notificationReadsTable,
  usersTable,
  pushSubscriptionsTable,
} from "@workspace/db";
import { eq, inArray, count, and, sql } from "drizzle-orm";
import { logger } from "../lib/logger";
import webpush from "web-push";

const router = Router();

async function getDbUser(clerkId: string) {
  const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, clerkId));
  return user ?? null;
}

function targetsUser(target: string, tier: string, clerkId: string, isAdmin = false): boolean {
  if (target === "all") return true;
  if (target === "admin" && isAdmin) return true;
  if (target === tier) return true;
  if (target === `user:${clerkId}`) return true;
  return false;
}

/** Count the audience size for a given target at the current moment. */
async function audienceCount(target: string): Promise<number> {
  if (target === "all") {
    const [row] = await db.select({ c: count() }).from(usersTable);
    return Number(row?.c ?? 0);
  }
  if (target === "admin") {
    const [row] = await db.select({ c: count() }).from(usersTable).where(eq(usersTable.isAdmin, true));
    return Number(row?.c ?? 0);
  }
  if (target.startsWith("user:")) return 1;
  // tier targets: basic, standard, premium, free
  const [row] = await db.select({ c: count() }).from(usersTable).where(eq(usersTable.tier, target));
  return Number(row?.c ?? 0);
}

/** Get numeric DB user IDs that match the given notification target. */
async function matchingDbUserIds(target: string): Promise<number[]> {
  if (target === "all") {
    const rows = await db.select({ id: usersTable.id }).from(usersTable);
    return rows.map((r) => r.id);
  }
  if (target === "admin") {
    const rows = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.isAdmin, true));
    return rows.map((r) => r.id);
  }
  if (target.startsWith("user:")) {
    const clerkId = target.slice(5); // strip "user:" prefix
    const [row] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.clerkId, clerkId));
    return row ? [row.id] : [];
  }
  // tier target
  const rows = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.tier, target));
  return rows.map((r) => r.id);
}

/* ── GET /notifications  (user inbox) ── */
router.get("/notifications", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const dbUser = await getDbUser(auth.userId);
    if (!dbUser) { res.json({ notifications: [], unreadCount: 0 }); return; }

    const all = await db.select().from(notificationsTable).orderBy(sql`created_at DESC`);
    const isAdmin = dbUser.isAdmin;
    const matching = all.filter((n) => targetsUser(n.target, dbUser.tier, auth.userId!, isAdmin));

    if (matching.length === 0) { res.json({ notifications: [], unreadCount: 0 }); return; }

    const ids = matching.map((n) => n.id);
    const reads = await db
      .select()
      .from(notificationReadsTable)
      .where(and(inArray(notificationReadsTable.notificationId, ids), eq(notificationReadsTable.userId, auth.userId)));

    const readMap = new Map(reads.map((r) => [r.notificationId, r.readAt]));

    const notifications = matching.map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      type: n.type,
      target: n.target,
      createdAt: n.createdAt,
      sendPush: n.sendPush,
      readAt: readMap.get(n.id) ?? null,
    }));

    const unreadCount = notifications.filter((n) => !n.readAt).length;
    res.json({ notifications, unreadCount });
  } catch (err) {
    logger.error({ err }, "Error fetching notifications");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── POST /notifications/:id/read ── */
router.post("/notifications/:id/read", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

    // Verify the notification exists and targets this user
    const [notification] = await db
      .select()
      .from(notificationsTable)
      .where(eq(notificationsTable.id, id));
    if (!notification) { res.status(404).json({ error: "Notification not found" }); return; }

    const dbUser = await getDbUser(auth.userId);
    const isAdmin = dbUser?.isAdmin ?? false;
    if (!dbUser || !targetsUser(notification.target, dbUser.tier, auth.userId, isAdmin)) {
      res.status(403).json({ error: "Not targeted to you" });
      return;
    }

    await db
      .insert(notificationReadsTable)
      .values({ notificationId: id, userId: auth.userId })
      .onConflictDoNothing();
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Error marking read");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── POST /notifications/read-all ── */
router.post("/notifications/read-all", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const dbUser = await getDbUser(auth.userId);
    if (!dbUser) { res.json({ ok: true }); return; }

    const allFull = await db.select().from(notificationsTable);
    const isAdmin = dbUser.isAdmin;
    const targetIds = allFull
      .filter((n) => targetsUser(n.target, dbUser.tier, auth.userId!, isAdmin))
      .map((n) => n.id);

    if (targetIds.length === 0) { res.json({ ok: true }); return; }

    for (const id of targetIds) {
      await db
        .insert(notificationReadsTable)
        .values({ notificationId: id, userId: auth.userId })
        .onConflictDoNothing();
    }
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Error marking all read");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── GET /admin/notifications ── */
router.get("/admin/notifications", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const [adminUser] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!adminUser || !adminUser.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }

    const rows = await db
      .select({
        id: notificationsTable.id,
        title: notificationsTable.title,
        body: notificationsTable.body,
        type: notificationsTable.type,
        target: notificationsTable.target,
        createdBy: notificationsTable.createdBy,
        createdAt: notificationsTable.createdAt,
        sendPush: notificationsTable.sendPush,
        readCount: count(notificationReadsTable.notificationId),
      })
      .from(notificationsTable)
      .leftJoin(notificationReadsTable, eq(notificationsTable.id, notificationReadsTable.notificationId))
      .groupBy(notificationsTable.id)
      .orderBy(sql`${notificationsTable.createdAt} DESC`)
      .limit(100);

    // Compute audience totals in parallel
    const withCounts = await Promise.all(
      rows.map(async (r) => ({
        ...r,
        readCount: Number(r.readCount),
        totalCount: await audienceCount(r.target),
      }))
    );

    res.json(withCounts);
  } catch (err) {
    logger.error({ err }, "Error listing admin notifications");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── POST /admin/notifications ── */
router.post("/admin/notifications", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const [adminUser] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!adminUser || !adminUser.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }

    const { title, body, type, target, sendPush } = req.body;
    if (!title || !body || !type || !target) {
      res.status(400).json({ error: "title, body, type, target are required" });
      return;
    }

    const [notification] = await db
      .insert(notificationsTable)
      .values({
        title,
        body,
        type: type ?? "info",
        target: target ?? "all",
        createdBy: auth.userId,
        sendPush: sendPush === true,
      })
      .returning();

    // Fire web push only to matching subscribers
    if (sendPush) {
      try {
        const vapidPublicKey = process.env.VAPID_PUBLIC_KEY;
        const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;
        if (vapidPublicKey && vapidPrivateKey) {
          webpush.setVapidDetails("mailto:support@onepool.in", vapidPublicKey, vapidPrivateKey);

          // Get numeric DB user IDs matching the target, then find their subscriptions
          const dbUserIds = await matchingDbUserIds(target);
          const subs = dbUserIds.length > 0
            ? await db
                .select()
                .from(pushSubscriptionsTable)
                .where(inArray(pushSubscriptionsTable.userId, dbUserIds))
            : [];

          const payload = JSON.stringify({ title, body, type });
          await Promise.allSettled(
            subs.map((s) =>
              webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.authKey } }, payload)
            )
          );
        }
      } catch (pushErr) {
        logger.warn({ pushErr }, "Web push send failed (non-fatal)");
      }
    }

    const totalCount = await audienceCount(target);
    res.status(201).json({ ...notification, readCount: 0, totalCount });
  } catch (err) {
    logger.error({ err }, "Error sending notification");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── DELETE /admin/notifications (clear all) ── */
router.delete("/admin/notifications", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const [adminUser] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!adminUser || !adminUser.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }
    await db.delete(notificationsTable);
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Error clearing notifications");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ── DELETE /admin/notifications/:id ── */
router.delete("/admin/notifications/:id", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const [adminUser] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!adminUser || !adminUser.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }

    const id = parseInt(req.params.id);
    if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }
    await db.delete(notificationsTable).where(eq(notificationsTable.id, id));
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Error deleting notification");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
