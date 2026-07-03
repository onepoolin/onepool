import { Router } from "express";
import { verifyWebhookSignature } from "../lib/cashfree";
import { db } from "@workspace/db";
import { usersTable, walletsTable, walletTransactionsTable } from "@workspace/db";
import { eq, sql, gte, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import { getOrCreateWallet } from "./wallet";

const router = Router();

const PLANS = [
  { id: "basic", name: "Basic", priceInr: 30, tier: "basic", ticketsPerDay: 1 },
  { id: "standard", name: "Standard", priceInr: 99, tier: "standard", ticketsPerDay: 3 },
  { id: "premium", name: "Premium", priceInr: 299, tier: "premium", ticketsPerDay: 10 },
];

const TIER_TICKETS: Record<string, number> = { basic: 1, standard: 3, premium: 10 };
const TIER_RANK: Record<string, number> = { free: 0, basic: 1, standard: 2, premium: 3 };

/**
 * POST /webhooks/cashfree
 *
 * Receives Cashfree webhook events.
 * Cashfree sends:
 *   - x-webhook-signature header
 *   - x-webhook-timestamp header
 *   - raw JSON body
 *
 * We verify the signature, parse the payload, and apply the payment.
 */
router.post("/cashfree", async (req, res) => {
  const signature = req.headers["x-webhook-signature"] as string | undefined;
  const timestamp = req.headers["x-webhook-timestamp"] as string | undefined;

  if (!signature || !timestamp) {
    logger.warn({ headers: req.headers }, "cashfree-webhook: missing signature or timestamp");
    res.status(400).json({ error: "Missing webhook headers" });
    return;
  }

  // req.body is a Buffer because we mount this router BEFORE express.json()
  const rawBody = req.body instanceof Buffer ? req.body.toString("utf-8") : String(req.body);
  if (!rawBody) {
    logger.warn("cashfree-webhook: empty body");
    res.status(400).json({ error: "Empty webhook body" });
    return;
  }

  // Verify signature
  let event: { type: string; object: any } | null = null;
  try {
    const verified = verifyWebhookSignature(signature, rawBody, timestamp);
    event = verified;
  } catch (err: any) {
    logger.warn({ err, signature, timestamp }, "cashfree-webhook: signature verification failed");
    res.status(401).json({ error: "Invalid webhook signature" });
    return;
  }

  if (!event || !event.object) {
    logger.warn("cashfree-webhook: empty verified event");
    res.status(400).json({ error: "Invalid webhook payload" });
    return;
  }

  const payload = event.object as any;
  const order = payload?.order ?? payload?.data?.order ?? null;
  const payment = payload?.payment ?? payload?.data?.payment ?? null;

  if (!order || !order.order_id) {
    logger.warn({ eventType: event.type }, "cashfree-webhook: no order in payload");
    res.status(200).json({ ok: true, note: "no order data" });
    return;
  }

  const orderId: string = order.order_id;
  const paymentId: string = payment?.cf_payment_id ?? orderId;
  const orderStatus: string = order.order_status ?? "";

  // Only process successful / paid orders
  if (orderStatus !== "PAID" && orderStatus !== "SUCCESS") {
    logger.info({ orderId, orderStatus, eventType: event.type }, "cashfree-webhook: order not paid, skipping");
    res.status(200).json({ ok: true, note: "order not paid" });
    return;
  }

  const tags: Record<string, string> = {};
  if (order.order_tags && typeof order.order_tags === "object") {
    Object.assign(tags, order.order_tags);
  }

  logger.info({ orderId, paymentId, tags, eventType: event.type }, "cashfree-webhook: processing");

  try {
    if (tags.purpose === "wallet_topup" && tags.dbUserId) {
      await applyWalletTopup(orderId, paymentId, tags.dbUserId, order);
    } else if (tags.purpose === "subscription" && tags.userId && tags.planId) {
      await applySubscription(orderId, paymentId, tags.userId, tags.planId, order);
    } else {
      logger.warn({ orderId, tags }, "cashfree-webhook: unrecognised order purpose");
    }

    res.status(200).json({ ok: true });
  } catch (err: any) {
    logger.error({ err, orderId }, "cashfree-webhook: processing failed");
    // Return 200 anyway so Cashfree doesn't retry indefinitely.
    // We log the error and can reconcile manually.
    res.status(200).json({ ok: true, warning: "processing failed — logged for manual review" });
  }
});

async function applyWalletTopup(
  orderId: string,
  paymentId: string,
  dbUserId: string,
  order: any,
) {
  const userId = Number(dbUserId);
  if (isNaN(userId)) {
    logger.warn({ dbUserId, orderId }, "cashfree-webhook: invalid dbUserId");
    return;
  }

  const amountPaise = Math.round((order.order_amount ?? 0) * 100);
  if (!amountPaise || amountPaise < 100) {
    logger.warn({ orderId, amountPaise }, "cashfree-webhook: invalid top-up amount");
    return;
  }

  const [user] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.id, userId));
  if (!user) {
    logger.warn({ userId, orderId }, "cashfree-webhook: user not found for top-up");
    return;
  }

  const wallet = await getOrCreateWallet(userId);

  await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(walletTransactionsTable)
      .values({
        walletId: wallet.id,
        amountPaise,
        type: "deposit",
        status: "completed",
        upiRef: paymentId,
        note: `Wallet top-up via Cashfree webhook · ₹${(amountPaise / 100).toFixed(2)} · Order: ${orderId}`,
      })
      .onConflictDoNothing()
      .returning();

    if (!inserted[0]) {
      logger.info({ paymentId, userId }, "cashfree-webhook: top-up already applied (idempotency)");
      return;
    }

    await tx
      .update(walletsTable)
      .set({ balancePaise: sql`balance_paise + ${amountPaise}` })
      .where(eq(walletsTable.id, wallet.id));
  });

  logger.info({ userId, amountPaise, orderId, paymentId }, "cashfree-webhook: wallet credited");
}

async function applySubscription(
  orderId: string,
  paymentId: string,
  dbUserId: string,
  planId: string,
  order: any,
) {
  const userId = Number(dbUserId);
  if (isNaN(userId)) {
    logger.warn({ dbUserId, orderId }, "cashfree-webhook: invalid dbUserId");
    return;
  }

  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    logger.warn({ planId, orderId }, "cashfree-webhook: unknown plan");
    return;
  }

  const expectedAmountPaise = plan.priceInr * 100;
  const orderAmountPaise = Math.round((order.order_amount ?? 0) * 100);
  if (orderAmountPaise !== expectedAmountPaise) {
    logger.warn({ orderId, orderAmountPaise, expected: expectedAmountPaise }, "cashfree-webhook: amount mismatch");
    return;
  }

  const [user] = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.id, userId));

  if (!user) {
    logger.warn({ userId, orderId }, "cashfree-webhook: user not found for subscription");
    return;
  }

  // Replay protection
  if (user.paymentId === paymentId) {
    logger.info({ userId, paymentId }, "cashfree-webhook: subscription already applied (idempotency)");
    return;
  }

  const currentRank = TIER_RANK[user.tier] ?? 0;
  const newRank = TIER_RANK[plan.tier] ?? 0;
  const isDowngrade = user.tier !== "free" && newRank < currentRank;

  if (isDowngrade) {
    await db
      .update(usersTable)
      .set({
        paymentOrderId: null,
        paymentId,
        pendingTier: plan.tier,
        pendingSubscriptionPlan: plan.id,
      })
      .where(eq(usersTable.id, user.id));

    logger.info({ userId, planId, paymentId }, "cashfree-webhook: downgrade queued");
  } else {
    const baseDate = (user.tier === plan.tier && user.subscriptionExpiresAt && user.subscriptionExpiresAt > new Date())
      ? user.subscriptionExpiresAt
      : new Date();
    const expiresAt = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);

    await db
      .update(usersTable)
      .set({
        tier: plan.tier,
        ticketsPerDay: TIER_TICKETS[plan.tier] ?? 0,
        paymentOrderId: null,
        paymentId,
        subscriptionPlan: plan.id,
        subscriptionExpiresAt: expiresAt,
        pendingTier: null,
        pendingSubscriptionPlan: null,
      })
      .where(eq(usersTable.id, user.id));

    logger.info({ userId, planId, paymentId }, "cashfree-webhook: subscription activated");
  }
}

export default router;
