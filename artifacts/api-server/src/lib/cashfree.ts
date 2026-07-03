/**
 * Cashfree Payments — direct HTTP integration (no SDK).
 *
 * Uses native fetch for zero-dependency, full header visibility, and
 * predictable behaviour in bundled (esbuild) output.
 *
 * Environment:
 *   CASHFREE_APP_ID     — Client ID
 *   CASHFREE_SECRET_KEY — Secret Key
 *   CASHFREE_ENV        — "PRODUCTION" or "SANDBOX" (default SANDBOX)
 */

import { createHmac } from "node:crypto";
import { logger } from "./logger";

const APP_ID = process.env.CASHFREE_APP_ID ?? "";
const SECRET = process.env.CASHFREE_SECRET_KEY ?? "";
const ENV = process.env.CASHFREE_ENV === "PRODUCTION" ? "PRODUCTION" : "SANDBOX";
const BASE = ENV === "PRODUCTION" ? "https://api.cashfree.com/pg" : "https://sandbox.cashfree.com/pg";
const API_VERSION = "2025-01-01";

function headers() {
  return {
    Accept: "application/json",
    "Content-Type": "application/json",
    "x-api-version": API_VERSION,
    "x-client-id": APP_ID,
    "x-client-secret": SECRET,
  };
}

export interface CreateOrderResult {
  orderId: string;
  paymentSessionId: string;
  amount: number;
  currency: string;
}

export interface VerifyResult {
  orderId: string;
  status: string;
  amount: number; // paise
  currency: string;
  notes: Record<string, string>;
}

function checkCreds() {
  if (!APP_ID || !SECRET) throw new Error("Cashfree credentials not configured");
}

/** Create a Cashfree order and return its session ID */
export async function createCashfreeOrder(opts: {
  orderId: string;
  amount: number; // paise
  currency: string;
  customerId: string;
  customerEmail: string;
  customerPhone: string;
  customerName: string;
  returnUrl: string;
  notifyUrl?: string;
  notes?: Record<string, string>;
}): Promise<CreateOrderResult> {
  checkCreds();

  const body = {
    order_id: opts.orderId,
    order_amount: opts.amount / 100,
    order_currency: opts.currency,
    customer_details: {
      customer_id: opts.customerId,
      customer_email: opts.customerEmail,
      customer_phone: opts.customerPhone,
      customer_name: opts.customerName,
    },
    order_meta: {
      return_url: opts.returnUrl,
      notify_url: opts.notifyUrl,
    },
    order_tags: opts.notes,
  };

  const res = await fetch(`${BASE}/orders`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(body),
  });

  const data: any = await res.json().catch(() => ({}));

  if (!res.ok) {
    logger.error(
      { status: res.status, data, orderId: opts.orderId },
      "cashfree: order creation failed"
    );
    const err: any = new Error(data.message ?? `Cashfree order creation failed (${res.status})`);
    err.status = res.status;
    err.response = { status: res.status, data };
    throw err;
  }

  if (!data?.order_id || !data?.payment_session_id) {
    throw new Error("Cashfree order response missing required fields");
  }

  logger.info({ orderId: data.order_id }, "cashfree: order created");
  return {
    orderId: data.order_id,
    paymentSessionId: data.payment_session_id,
    amount: opts.amount,
    currency: opts.currency,
  };
}

/** Fetch an order to verify status, amount, and tags */
export async function fetchCashfreeOrder(orderId: string): Promise<VerifyResult> {
  checkCreds();

  const res = await fetch(`${BASE}/orders/${encodeURIComponent(orderId)}`, {
    method: "GET",
    headers: headers(),
  });

  const data: any = await res.json().catch(() => ({}));

  if (!res.ok) {
    logger.error({ status: res.status, data, orderId }, "cashfree: order fetch failed");
    const err: any = new Error(data.message ?? `Cashfree order fetch failed (${res.status})`);
    err.status = res.status;
    err.response = { status: res.status, data };
    throw err;
  }

  const notes: Record<string, string> = {};
  if (data.order_tags && typeof data.order_tags === "object") {
    Object.assign(notes, data.order_tags);
  }

  return {
    orderId: data.order_id ?? orderId,
    status: data.order_status ?? "UNKNOWN",
    amount: Math.round((data.order_amount ?? 0) * 100),
    currency: data.order_currency ?? "INR",
    notes,
  };
}

/** Verify a Cashfree webhook signature */
export function verifyWebhookSignature(
  signature: string,
  rawBody: string,
  timestamp: string,
): { type: string; object: any } {
  checkCreds();
  const payload = timestamp + rawBody;
  const expected = createHmac("sha256", SECRET).update(payload).digest("base64");
  if (expected !== signature) {
    throw new Error("Webhook signature mismatch");
  }
  const parsed = JSON.parse(rawBody);
  return { type: parsed.type, object: parsed };
}
