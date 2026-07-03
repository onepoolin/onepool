import { Router } from "express";
import { getAuth } from "@clerk/express";
import { paymentOrderLimiter } from "../middlewares/rateLimiter";
import { validateBody, createOrderBodySchema, payWithWalletBodySchema, paymentVerifyBodySchema } from "../middlewares/validateBody";
import { db } from "@workspace/db";
import { usersTable, walletsTable, walletTransactionsTable } from "@workspace/db";
import { eq, sql, gte, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import { getOrCreateWallet } from "./wallet";
import { getOrCreateUser } from "./users";
import { createCashfreeOrder, fetchCashfreeOrder } from "../lib/cashfree";
import { distributePurchaseCommission } from "../routes/games";

const router = Router();

const PLANS = [
  {
    id: "basic",
    name: "Basic",
    priceInr: 30,
    ticketsPerDay: 1,
    tier: "basic",
    description: "Great for beginners — 1 shot at the daily pool every day",
    features: [
      "1 ticket per day",
      "Access to daily pool",
      "Win up to 20% of the daily pot",
      "Win history dashboard",
    ],
  },
  {
    id: "standard",
    name: "Standard",
    priceInr: 99,
    ticketsPerDay: 3,
    tier: "standard",
    description: "Boost your odds with 3 tickets daily + exclusive pools",
    features: [
      "3 tickets per day",
      "Access to daily pool",
      "Access to Standard exclusive pools",
      "3x better odds than Basic",
      "Win history dashboard",
    ],
  },
  {
    id: "premium",
    name: "Premium",
    priceInr: 299,
    ticketsPerDay: 10,
    tier: "premium",
    description: "Maximum chances — 10 tickets + all exclusive pools",
    features: [
      "10 tickets per day",
      "Access to daily pool",
      "Access to all exclusive pools",
      "10x better odds than Basic",
      "Priority payout processing",
      "Win history dashboard",
    ],
  },
];

const TIER_TICKETS: Record<string, number> = { basic: 1, standard: 3, premium: 10 };
const TIER_RANK: Record<string, number> = { free: 0, basic: 1, standard: 2, premium: 3 };

function resolveSubscriptionChange(
  user: { tier: string; subscriptionExpiresAt: Date | null },
  plan: typeof PLANS[number],
) {
  const now = new Date();
  const isActive = user.tier !== "free" && user.subscriptionExpiresAt && user.subscriptionExpiresAt > now;
  const currentRank = TIER_RANK[user.tier] ?? 0;
  const newRank = TIER_RANK[plan.tier] ?? 0;

  if (isActive && newRank < currentRank) {
    return { action: "pending" as const };
  }

  const baseDate = (user.tier === plan.tier && user.subscriptionExpiresAt && user.subscriptionExpiresAt > now)
    ? user.subscriptionExpiresAt
    : now;
  const expiresAt = new Date(baseDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  return { action: "immediate" as const, expiresAt };
}

router.get("/subscriptions/plans", (_req, res) => {
  res.json(PLANS);
});

/** GET /subscriptions/config — returns the public Cashfree App ID for the frontend */
router.get("/subscriptions/config", (_req, res) => {
  res.json({ keyId: process.env.CASHFREE_APP_ID ?? "" });
});

/** POST /subscriptions/create-order — creates a Cashfree order for a plan */
router.post("/subscriptions/create-order", paymentOrderLimiter, validateBody(createOrderBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { planId } = req.body as { planId?: string };
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    res.status(400).json({ error: "Invalid plan" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    const orderId = `sub_${user.id}_${planId}_${Date.now()}`;
    const orderData = await createCashfreeOrder({
      orderId,
      amount: plan.priceInr * 100,
      currency: "INR",
      customerId: `user_${user.id}`,
      customerEmail: user.email,
      customerPhone: user.phone ?? "9999999999",
      customerName: user.name ?? "One Pool User",
      returnUrl: `${process.env.REPLIT_DOMAINS?.split(",")[0] ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}` : ""}/plans?order_id={order_id}&plan_id=${planId}`,
      notes: {
        userId: String(user.id),
        planId: String(planId),
        purpose: "subscription",
      },
    });

    await db
      .update(usersTable)
      .set({ paymentOrderId: orderData.orderId })
      .where(eq(usersTable.id, user.id));

    logger.info({ userId: user.id, orderId: orderData.orderId, planId }, "cashfree: subscription order created");

    res.json({
      orderId: orderData.orderId,
      paymentSessionId: orderData.paymentSessionId,
      amount: orderData.amount,
      currency: orderData.currency,
      planId,
      planName: plan.name,
      userEmail: user.email,
      userName: user.name ?? "",
    });
  } catch (err: any) {
    const status = err.response?.status;
    const data = err.response?.data;
    logger.error(
      { err: err.message, status, data, env: process.env.CASHFREE_ENV, appId: process.env.CASHFREE_APP_ID ? "set" : "missing" },
      "Error creating Cashfree order"
    );
    if (status === 401) {
      res.status(503).json({
        error: "Cashfree payment gateway is not configured. Please check that your CASHFREE_APP_ID and CASHFREE_SECRET_KEY are correct and that your Cashfree sandbox account is active.",
        code: "CASHFREE_UNAUTHORIZED",
      });
      return;
    }
    res.status(500).json({ error: "Failed to create payment order. Please try again later." });
  }
});

/** POST /subscriptions/verify — verifies payment and activates subscription */
router.post("/subscriptions/verify", validateBody(paymentVerifyBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { order_id, payment_id } = req.body as {
    order_id?: string;
    payment_id?: string;
  };

  if (!order_id || !payment_id) {
    res.status(400).json({ error: "Missing payment fields" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    // 1. Bind payment to the server-created order for this user.
    if (!user.paymentOrderId || user.paymentOrderId !== order_id) {
      logger.warn({ userId: user.id, order_id, stored: user.paymentOrderId }, "cashfree: order ID mismatch");
      res.status(400).json({ error: "Payment order does not match your pending subscription order" });
      return;
    }

    // 2. Replay protection
    if (user.paymentId === payment_id) {
      logger.warn({ userId: user.id, payment_id }, "cashfree: replayed payment rejected");
      res.status(409).json({ error: "Payment has already been applied" });
      return;
    }

    // 3. Fetch the Cashfree order to get the authoritative plan and amount.
    const order = await fetchCashfreeOrder(order_id);

    const notedPlanId = order.notes.planId;
    const notedUserId = order.notes.userId;

    if (!notedPlanId || notedUserId !== String(user.id)) {
      logger.warn({ userId: user.id, order_id, notedUserId }, "cashfree: order user mismatch");
      res.status(400).json({ error: "Payment order does not match your account" });
      return;
    }

    const plan = PLANS.find((p) => p.id === notedPlanId);
    if (!plan) {
      logger.warn({ userId: user.id, notedPlanId }, "cashfree: unrecognised plan in order tags");
      res.status(400).json({ error: "Invalid plan referenced by payment order" });
      return;
    }

    if (order.status !== "PAID" && order.status !== "SUCCESS") {
      logger.warn({ order_id, status: order.status }, "cashfree: order not paid");
      res.status(400).json({ error: `Payment not completed (status: ${order.status}). Please complete the payment or try again.` });
      return;
    }

    // 4. Verify the order amount matches the plan's expected price.
    const expectedAmountPaise = plan.priceInr * 100;
    if (order.amount !== expectedAmountPaise) {
      logger.warn({ userId: user.id, orderAmount: order.amount, expected: expectedAmountPaise }, "cashfree: amount mismatch");
      res.status(400).json({ error: "Payment amount does not match the plan price" });
      return;
    }

    const decision = resolveSubscriptionChange(user, plan);

    if (decision.action === "pending") {
      await db
        .update(usersTable)
        .set({
          paymentOrderId: null,
          paymentId: payment_id,
          pendingTier: plan.tier,
          pendingSubscriptionPlan: plan.id,
        })
        .where(eq(usersTable.id, user.id));

      logger.info({ userId: user.id, planId: plan.id, paymentId: payment_id }, "cashfree: downgrade queued");
      res.json({
        success: true,
        action: "pending",
        tier: user.tier,
        pendingTier: plan.tier,
        activatesAt: user.subscriptionExpiresAt?.toISOString() ?? null,
      });
    } else {
      await db
        .update(usersTable)
        .set({
          tier: plan.tier,
          ticketsPerDay: TIER_TICKETS[plan.tier] ?? 0,
          paymentOrderId: null,
          paymentId: payment_id,
          subscriptionPlan: plan.id,
          subscriptionExpiresAt: decision.expiresAt,
          pendingTier: null,
          pendingSubscriptionPlan: null,
        })
        .where(eq(usersTable.id, user.id));

      logger.info({ userId: user.id, planId: plan.id, paymentId: payment_id }, "cashfree: subscription activated");

      // Distribute referral commissions
      void distributePurchaseCommission(user, expectedAmountPaise, "subscription", order_id);

      res.json({ success: true, action: "immediate", tier: plan.tier, expiresAt: decision.expiresAt.toISOString() });
    }
  } catch (err) {
    logger.error({ err }, "Error verifying Cashfree payment");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** POST /subscriptions/pay-with-wallet — deduct from wallet and activate subscription */
router.post("/subscriptions/pay-with-wallet", validateBody(payWithWalletBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const { planId } = req.body as { planId?: string };
  const plan = PLANS.find((p) => p.id === planId);
  if (!plan) {
    res.status(400).json({ error: "Invalid plan" });
    return;
  }

  const amountPaise = plan.priceInr * 100;

  try {
    const claims = auth.sessionClaims as Record<string, unknown>;
    const user = await getOrCreateUser(
      auth.userId,
      (claims?.email as string) ?? "",
      claims?.email_verified === true,
      (claims?.name as string | undefined)
    );
    const wallet = await getOrCreateWallet(user.id);

    let updatedWallet: typeof walletsTable.$inferSelect | undefined;
    let decision: ReturnType<typeof resolveSubscriptionChange> | undefined;

    await db.transaction(async (tx) => {
      const [deducted] = await tx
        .update(walletsTable)
        .set({ balancePaise: sql`balance_paise - ${amountPaise}` })
        .where(and(eq(walletsTable.id, wallet.id), gte(walletsTable.balancePaise, amountPaise)))
        .returning();

      if (!deducted) return;

      await tx.insert(walletTransactionsTable).values({
        walletId: wallet.id,
        amountPaise: -amountPaise,
        type: "subscription",
        status: "completed",
        note: `${plan.name} subscription — ₹${plan.priceInr}/month`,
      });

      updatedWallet = deducted;
      decision = resolveSubscriptionChange(user, plan);
    });

    if (!updatedWallet || !decision) {
      res.status(400).json({
        error: "Insufficient wallet balance",
        required: amountPaise,
        available: wallet.balancePaise,
      });
      return;
    }

    if (decision.action === "pending") {
      await db
        .update(usersTable)
        .set({ pendingTier: plan.tier, pendingSubscriptionPlan: planId })
        .where(eq(usersTable.id, user.id));

      logger.info({ userId: user.id, planId, amountPaise }, "wallet: downgrade queued");
      res.json({
        success: true,
        action: "pending",
        tier: user.tier,
        pendingTier: plan.tier,
        activatesAt: user.subscriptionExpiresAt?.toISOString() ?? null,
        newBalancePaise: updatedWallet.balancePaise,
      });
    } else {
      await db
        .update(usersTable)
        .set({
          tier: plan.tier,
          ticketsPerDay: TIER_TICKETS[plan.tier] ?? 0,
          subscriptionPlan: planId,
          subscriptionExpiresAt: decision.expiresAt,
          pendingTier: null,
          pendingSubscriptionPlan: null,
        })
        .where(eq(usersTable.id, user.id));

      logger.info({ userId: user.id, planId, amountPaise }, "wallet: subscription payment complete");
      res.json({
        success: true,
        action: "immediate",
        tier: plan.tier,
        expiresAt: decision.expiresAt.toISOString(),
        newBalancePaise: updatedWallet.balancePaise,
      });
    }
  } catch (err) {
    logger.error({ err }, "Error processing wallet subscription payment");
    res.status(500).json({ error: "Internal server error" });
  }
});

/** DELETE /subscriptions/cancel — user cancels their own subscription */
router.delete("/subscriptions/cancel", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }
    if (user.tier === "free" && !user.subscriptionExpiresAt) {
      res.status(409).json({ error: "No active subscription to cancel" });
      return;
    }
    await db
      .update(usersTable)
      .set({ tier: "free", ticketsPerDay: 0, subscriptionExpiresAt: null })
      .where(eq(usersTable.clerkId, auth.userId));
    logger.info({ userId: user.id, was: user.tier }, "user: subscription cancelled");
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Error cancelling subscription");
    res.status(500).json({ error: "Internal server error" });
  }
});

/**
 * GET /subscriptions/order-status/:orderId
 *
 * Polls Cashfree for the current order status.
 * Useful after the Cashfree checkout modal closes —
 * the frontend can check if the payment was actually PAID
 * before calling /subscriptions/verify.
 */
router.get("/subscriptions/order-status/:orderId", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { orderId } = req.params;
  if (!orderId || typeof orderId !== "string") {
    res.status(400).json({ error: "orderId is required" });
    return;
  }

  try {
    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) { res.status(404).json({ error: "User not found" }); return; }

    // Only allow checking orders that belong to this user
    if (user.paymentOrderId !== orderId) {
      res.status(403).json({ error: "Order does not belong to you" });
      return;
    }

    const order = await fetchCashfreeOrder(orderId);
    res.json({
      orderId: order.orderId,
      status: order.status,
      amount: order.amount,
      currency: order.currency,
      planId: order.notes.planId ?? null,
    });
  } catch (err) {
    logger.error({ err, orderId }, "Error fetching Cashfree order status");
    res.status(500).json({ error: "Could not fetch order status" });
  }
});

/** Legacy — kept so old hooks don't 404 */
router.post("/subscriptions/checkout", async (req, res) => {
  res.status(410).json({ error: "Use /subscriptions/create-order instead" });
});

router.post("/subscriptions/portal", async (_req, res) => {
  res.json({ url: "/plans" });
});

export default router;
