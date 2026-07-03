import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, pushSubscriptionsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { vapidPublicKey, sendPushNotification } from "../lib/push-service";
import { logger } from "../lib/logger";

const router = Router();

/** GET /push/vapid-public-key — returns the VAPID public key for client subscription */
router.get("/push/vapid-public-key", (_req, res) => {
  res.json({ publicKey: vapidPublicKey });
});

/** POST /push/subscribe — save a push subscription */
router.post("/push/subscribe", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { endpoint, keys } = req.body as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    res.status(400).json({ error: "endpoint and keys.p256dh and keys.auth are required" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    await db
      .insert(pushSubscriptionsTable)
      .values({ userId: user.id, endpoint, p256dh: keys.p256dh, authKey: keys.auth })
      .onConflictDoUpdate({ target: pushSubscriptionsTable.endpoint, set: { p256dh: keys.p256dh, authKey: keys.auth } });

    // Send a welcome notification
    try {
      await sendPushNotification(
        { endpoint, p256dh: keys.p256dh, authKey: keys.auth },
        { title: "🎉 One Pool Notifications On!", body: "You'll be notified when the daily draw runs at 8 PM IST.", url: "/dashboard" }
      );
    } catch { /* welcome notification is best-effort */ }

    res.json({ subscribed: true });
  } catch (err) {
    logger.error({ err }, "Error saving push subscription");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** DELETE /push/unsubscribe */
router.delete("/push/unsubscribe", async (req, res) => {
  const { userId } = getAuth(req);
  if (!userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { endpoint } = req.body as { endpoint?: string };
  if (!endpoint) { res.status(400).json({ error: "endpoint is required" }); return; }

  try {
    await db.delete(pushSubscriptionsTable).where(eq(pushSubscriptionsTable.endpoint, endpoint));
    res.json({ unsubscribed: true });
  } catch (err) {
    logger.error({ err }, "Error removing push subscription");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
