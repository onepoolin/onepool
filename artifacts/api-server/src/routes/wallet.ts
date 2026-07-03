import { Router } from "express";
import { getAuth } from "@clerk/express";
import { paymentOrderLimiter, withdrawalLimiter, depositLimiter } from "../middlewares/rateLimiter";
import { validateBody, withdrawBodySchema, depositBodySchema, topupOrderBodySchema } from "../middlewares/validateBody";
import { db } from "@workspace/db";
import { walletsTable, walletTransactionsTable, usersTable, settingsTable } from "@workspace/db";
import { eq, desc, and, sql, gte, count, inArray } from "drizzle-orm";
import { logger } from "../lib/logger";
import { getOrCreateUser } from "./users";
import { logAdminAction } from "../lib/audit";
import { logFraudEvent } from "../lib/fraud";
import { createCashfreeOrder, fetchCashfreeOrder } from "../lib/cashfree";
import { distributePurchaseCommission } from "../routes/games";

const router = Router();

async function getOrCreateWallet(userId: number) {
  const [existing] = await db.select().from(walletsTable).where(eq(walletsTable.userId, userId));
  if (existing) return existing;
  const [created] = await db.insert(walletsTable).values({ userId, balancePaise: 0 }).returning();
  return created;
}

router.get("/wallet/balance", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const wallet = await getOrCreateWallet(user.id);
    res.json({
      balancePaise: wallet.balancePaise,
      balanceRupees: Number((wallet.balancePaise / 100).toFixed(2)),
    });
  } catch (err) {
    logger.error({ err }, "Error fetching wallet balance");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/wallet/transactions", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const wallet = await getOrCreateWallet(user.id);
    const txns = await db.select().from(walletTransactionsTable)
      .where(eq(walletTransactionsTable.walletId, wallet.id))
      .orderBy(desc(walletTransactionsTable.createdAt))
      .limit(50);
    res.json(txns);
  } catch (err) {
    logger.error({ err }, "Error fetching transactions");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── UPI Deposit (manual) ───────────────────────────────────────────────────────────────

const MERCHANT_UPI_DEFAULT = process.env.MERCHANT_UPI_ID ?? "onepool@upi";
const MERCHANT_UPI_KEY = "merchant_upi";

async function getMerchantUpi(): Promise<string> {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.key, MERCHANT_UPI_KEY));
  return row?.value ?? MERCHANT_UPI_DEFAULT;
}

// ── Admin: get/set merchant UPI ID ─────────────────────────────────────────────────
router.get("/admin/deposits/config", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const [me] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!me || !me.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }
    const upiId = await getMerchantUpi();
    res.json({ upiId });
  } catch (err) {
    logger.error({ err }, "Error fetching deposit config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/deposits/config", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { upiId } = req.body;
  if (!upiId || typeof upiId !== "string" || !upiId.includes("@")) {
    res.status(400).json({ error: "Valid UPI ID (e.g. business@upi) is required" }); return;
  }
  try {
    const [me] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!me || !me.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }
    await db
      .insert(settingsTable)
      .values({ key: MERCHANT_UPI_KEY, value: upiId.trim() })
      .onConflictDoUpdate({ target: settingsTable.key, set: { value: upiId.trim(), updatedAt: new Date() } });
    void logAdminAction(me.email, "merchant_upi_update", "settings", upiId.trim());
    res.json({ upiId: upiId.trim() });
  } catch (err) {
    logger.error({ err }, "Error updating merchant UPI");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/wallet/deposit", depositLimiter, validateBody(depositBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { amountPaise, upiId } = req.body;
  if (!amountPaise || typeof amountPaise !== "number" || amountPaise < 100) {
    res.status(400).json({ error: "amountPaise must be a number ≥ 100 (₹1)" });
    return;
  }
  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const wallet = await getOrCreateWallet(user.id);
    const merchantUpi = await getMerchantUpi();
    const upiRef = `OP${Date.now()}${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const [txn] = await db.insert(walletTransactionsTable).values({
      walletId: wallet.id,
      amountPaise,
      type: "deposit",
      status: "pending",
      upiId: upiId ?? null,
      upiRef,
      note: null,
    }).returning();
    res.json({
      ...txn,
      upiRef,
      payToUpi: merchantUpi,
      instructions: `Scan the QR or send ₹${(amountPaise / 100).toFixed(2)} to ${merchantUpi} with UPI note "${upiRef}". Submit your UTR after paying so admin can verify quickly.`,
    });
  } catch (err) {
    logger.error({ err }, "Error creating deposit");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Submit UTR after UPI payment ─────────────────────────────────────────────────────────
router.patch("/wallet/deposits/:id/utr", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { utr, senderUpiId } = req.body;
  if (!utr || typeof utr !== "string" || utr.trim().length < 6) {
    res.status(400).json({ error: "Valid UTR/transaction reference is required (min 6 chars)" });
    return;
  }
  try {
    const txnId = Number(req.params.id);
    if (isNaN(txnId)) { res.status(400).json({ error: "Invalid transaction ID" }); return; }
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const wallet = await getOrCreateWallet(user.id);
    const [updated] = await db
      .update(walletTransactionsTable)
      .set({
        note: `UTR: ${utr.trim()}`,
        ...(senderUpiId ? { upiId: senderUpiId } : {}),
      })
      .where(and(
        eq(walletTransactionsTable.id, txnId),
        eq(walletTransactionsTable.walletId, wallet.id),
        eq(walletTransactionsTable.type, "deposit"),
        eq(walletTransactionsTable.status, "pending"),
      ))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Pending deposit not found or already processed" });
      return;
    }
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Error submitting UTR");
    res.status(500).json({ error: "Internal server error" });
  }
});

// ── Cashfree Wallet Top-Up ────────────────────────────────────────────────────────────────

router.post("/wallet/topup/create-order", paymentOrderLimiter, validateBody(topupOrderBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { amountPaise } = req.body;
  if (!amountPaise || typeof amountPaise !== "number" || amountPaise < 100) {
    res.status(400).json({ error: "amountPaise must be ≥ 100 (₹1 minimum)" });
    return;
  }
  let orderId = "";
  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    orderId = `topup_${user.id}_${Date.now()}`;
    const order = await createCashfreeOrder({
      orderId,
      amount: amountPaise,
      currency: "INR",
      customerId: `user_${user.id}`,
      customerEmail: user.email,
      customerPhone: user.phone ?? "9999999999",
      customerName: user.name ?? "One Pool User",
      returnUrl: `${process.env.REPLIT_DOMAINS?.split(",")[0] ? `https://${process.env.REPLIT_DOMAINS.split(",")[0]}` : ""}/wallet?order_id={order_id}`,
      notes: { purpose: "wallet_topup", dbUserId: String(user.id) },
    });
    res.json({
      orderId: order.orderId,
      paymentSessionId: order.paymentSessionId,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.CASHFREE_APP_ID ?? "",
    });
  } catch (err: any) {
    const status = err.response?.status;
    const data = err.response?.data;
    logger.error(
      { err: err.message, status, data, orderId, env: process.env.CASHFREE_ENV, appId: process.env.CASHFREE_APP_ID ? "set" : "missing" },
      "Error creating Cashfree top-up order"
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

router.post("/wallet/topup/verify", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { order_id, payment_id } = req.body;
  if (!order_id || !payment_id) {
    res.status(400).json({ error: "Missing Cashfree payment fields" });
    return;
  }
  try {
    const order = await fetchCashfreeOrder(order_id);
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);

    if (
      !order ||
      order.notes.purpose !== "wallet_topup" ||
      order.notes.dbUserId !== String(user.id)
    ) {
      logger.warn({ order_id, dbUserId: user.id }, "topup: order ownership/purpose mismatch");
      res.status(400).json({ error: "Payment order does not match this top-up request" });
      return;
    }

    if (order.status !== "PAID" && order.status !== "SUCCESS") {
      logger.warn({ order_id, status: order.status }, "topup: order not paid");
      res.status(400).json({ error: `Payment not completed (status: ${order.status}). Please complete the payment or try again.` });
      return;
    }

    const verifiedAmountPaise = order.amount;
    if (!verifiedAmountPaise || verifiedAmountPaise < 100) {
      res.status(400).json({ error: "Invalid order amount" });
      return;
    }
    const wallet = await getOrCreateWallet(user.id);

    // Insert-first idempotency: the unique DB index on upi_ref guarantees
    // that only one concurrent request can insert a row for this payment ID.
    let txn: typeof walletTransactionsTable.$inferSelect | undefined;

    await db.transaction(async (tx) => {
      const inserted = await tx
        .insert(walletTransactionsTable)
        .values({
          walletId: wallet.id,
          amountPaise: verifiedAmountPaise,
          type: "deposit",
          status: "completed",
          upiRef: payment_id,
          note: `Wallet top-up via Cashfree · ₹${(verifiedAmountPaise / 100).toFixed(2)} · Payment ID: ${payment_id}`,
        })
        .onConflictDoNothing()
        .returning();

      if (!inserted[0]) {
        return;
      }
      txn = inserted[0];
      await tx
        .update(walletsTable)
        .set({ balancePaise: sql`balance_paise + ${verifiedAmountPaise}` })
        .where(eq(walletsTable.id, wallet.id));
    });

    if (!txn) {
      logger.warn({ payment_id, userId: auth.userId }, "topup: replayed payment rejected");
      res.status(409).json({ error: "Payment has already been applied to your wallet" });
      return;
    }

    const updatedWallet = await getOrCreateWallet(user.id);
    logger.info({ userId: user.id, amountPaise: verifiedAmountPaise, paymentId: payment_id }, "topup: wallet credited");

    // Distribute referral commissions
    void distributePurchaseCommission(user, verifiedAmountPaise, "wallet_topup", order_id);

    res.json({
      success: true,
      transaction: txn,
      balancePaise: updatedWallet.balancePaise,
      balanceRupees: Number((updatedWallet.balancePaise / 100).toFixed(2)),
    });
  } catch (err) {
    logger.error({ err }, "Error verifying Cashfree top-up");
    res.status(500).json({ error: "Payment verification failed" });
  }
});

/**
 * GET /wallet/topup/order-status/:orderId
 *
 * Polls Cashfree for the current top-up order status.
 * Useful after the Cashfree checkout modal closes.
 */
router.get("/wallet/topup/order-status/:orderId", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }

  const { orderId } = req.params;
  if (!orderId || typeof orderId !== "string") {
    res.status(400).json({ error: "orderId is required" });
    return;
  }

  try {
    const order = await fetchCashfreeOrder(orderId);
    res.json({
      orderId: order.orderId,
      status: order.status,
      amount: order.amount,
      currency: order.currency,
    });
  } catch (err) {
    logger.error({ err, orderId }, "Error fetching Cashfree top-up order status");
    res.status(500).json({ error: "Could not fetch order status" });
  }
});

// ── Withdrawal ──────────────────────────────────────────────────────────────────────────────

router.post("/wallet/withdraw", withdrawalLimiter, validateBody(withdrawBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { amountPaise, upiId } = req.body;
  if (!amountPaise || typeof amountPaise !== "number" || amountPaise < 10000) {
    res.status(400).json({ error: "amountPaise must be ≥ 10000 (₹100 minimum)" });
    return;
  }
  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const wallet = await getOrCreateWallet(user.id);
    void logFraudEvent(user.id, "withdrawal_request", "low", { amountPaise, upiId });
    let updatedWallet: typeof walletsTable.$inferSelect | undefined;
    let txn: typeof walletTransactionsTable.$inferSelect | undefined;
    await db.transaction(async (tx) => {
      const [deducted] = await tx
        .update(walletsTable)
        .set({ balancePaise: sql`balance_paise - ${amountPaise}` })
        .where(and(eq(walletsTable.id, wallet.id), gte(walletsTable.balancePaise, amountPaise)))
        .returning();
      if (!deducted) return;
      const [inserted] = await tx.insert(walletTransactionsTable).values({
        walletId: wallet.id,
        amountPaise: -amountPaise,
        type: "withdrawal",
        status: "pending",
        upiId,
        note: `Withdrawal request to ${upiId}`,
      }).returning();
      updatedWallet = deducted;
      txn = inserted;
    });
    if (!updatedWallet || !txn) {
      res.status(400).json({ error: "Insufficient wallet balance", required: amountPaise, available: wallet.balancePaise });
      return;
    }
    logger.info({ userId: user.id, amountPaise, upiId }, "wallet: withdrawal requested");
    res.json({ transaction: txn, newBalancePaise: updatedWallet.balancePaise });
  } catch (err) {
    logger.error({ err }, "Error processing withdrawal");
    res.status(500).json({ error: "Internal server error" });
  }
});

// User cancels their own pending withdrawal and gets refunded
router.delete("/wallet/withdraw/:id", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const wallet = await getOrCreateWallet(user.id);
    const txnId = parseInt(req.params.id);
    if (isNaN(txnId)) { res.status(400).json({ error: "Invalid transaction ID" }); return; }

    const [txn] = await db
      .select()
      .from(walletTransactionsTable)
      .where(and(eq(walletTransactionsTable.id, txnId), eq(walletTransactionsTable.walletId, wallet.id)));

    if (!txn) { res.status(404).json({ error: "Transaction not found" }); return; }
    if (txn.type !== "withdrawal") { res.status(400).json({ error: "Not a withdrawal" }); return; }
    if (txn.status !== "pending") { res.status(409).json({ error: "Cannot cancel: withdrawal already processed" }); return; }

    const refundAmount = Math.abs(Number(txn.amountPaise));
    let updatedWallet: typeof walletsTable.$inferSelect | undefined;
    await db.transaction(async (tx) => {
      const [refunded] = await tx
        .update(walletsTable)
        .set({ balancePaise: sql`balance_paise + ${refundAmount}` })
        .where(eq(walletsTable.id, wallet.id))
        .returning();
      await tx
        .update(walletTransactionsTable)
        .set({ status: "failed", note: `Cancelled by user. Refunded ${refundAmount} paise.` })
        .where(eq(walletTransactionsTable.id, txnId));
      updatedWallet = refunded;
    });

    logger.info({ userId: user.id, txnId, refundAmount }, "wallet: withdrawal cancelled by user");
    res.json({ message: "Withdrawal cancelled", newBalancePaise: updatedWallet?.balancePaise });
  } catch (err) {
    logger.error({ err }, "Error cancelling withdrawal");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { getOrCreateWallet };
export default router;
