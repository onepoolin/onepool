import { db } from "@workspace/db";
import { usersTable, notificationsTable, pushSubscriptionsTable } from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import { logger } from "./logger";
import webpush from "web-push";

const VAPID_FILE_PATH = process.cwd() + "/.vapid-keys.json";

function getVapidKeys(): { publicKey: string; privateKey: string } | null {
  if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
  }
  try {
    const fs = require("fs") as typeof import("fs");
    const raw = fs.readFileSync(VAPID_FILE_PATH, "utf8");
    return JSON.parse(raw) as { publicKey: string; privateKey: string };
  } catch {
    return null;
  }
}

/**
 * Insert an in-app notification targeting all admins (target="admin") and
 * fire web-push to any admin subscriptions found in the database.
 * This function is intentionally fire-and-forget safe — all errors are caught
 * and logged rather than thrown.
 */
export async function notifyAdminsOfFraudEvent(
  eventType: string,
  severity: string,
  userId: number,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    const severityLabel = severity.toUpperCase();
    const title = `🚨 Fraud Alert — ${severityLabel}`;
    const metaStr = metadata && Object.keys(metadata).length > 0
      ? " " + Object.entries(metadata).map(([k, v]) => `${k}: ${v}`).join(", ")
      : "";
    const body = `${severityLabel} severity event (${eventType}) detected for user #${userId}.${metaStr}`;

    await db.insert(notificationsTable).values({
      title,
      body,
      type: "warning",
      target: "admin",
      createdBy: "system",
      sendPush: true,
    });

    const vapidKeys = getVapidKeys();
    if (!vapidKeys) {
      logger.warn("notify-admins: VAPID keys not available, skipping push");
      return;
    }

    webpush.setVapidDetails("mailto:support@onepool.in", vapidKeys.publicKey, vapidKeys.privateKey);

    const adminUsers = await db
      .select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.isAdmin, true));

    if (adminUsers.length === 0) return;

    const adminIds = adminUsers.map((u) => u.id);
    const subs = await db
      .select()
      .from(pushSubscriptionsTable)
      .where(inArray(pushSubscriptionsTable.userId, adminIds));

    if (subs.length === 0) {
      logger.info({ eventType, severity, userId }, "notify-admins: in-app notification created, no push subscriptions found for admins");
      return;
    }

    const pushPayload = JSON.stringify({
      title,
      body: `${severityLabel}: ${eventType} — user #${userId}`,
      url: "/admin",
    });

    const results = await Promise.allSettled(
      subs.map((s) =>
        webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.authKey } },
          pushPayload
        )
      )
    );

    const failed = results.filter((r) => r.status === "rejected").length;
    logger.info(
      { eventType, severity, userId, adminCount: adminIds.length, pushSent: subs.length - failed, pushFailed: failed },
      "notify-admins: fraud alert dispatched"
    );
  } catch (err) {
    logger.error({ err, eventType, severity, userId }, "notify-admins: failed to notify admins of fraud event");
  }
}
