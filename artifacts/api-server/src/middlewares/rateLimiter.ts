import rateLimit from "express-rate-limit";
import type { Request } from "express";
import { PgRateLimitStore } from "../lib/pgRateLimitStore";

// Skip rate limiting entirely for localhost / loopback in development.
// This prevents dev-environment restarts from consuming the quota and
// locking out all requests via the persistent PG store.
function skipInDev(req: Request): boolean {
  if (process.env.NODE_ENV === "production") return false;
  const ip = req.ip ?? "";
  return ip === "127.0.0.1" || ip === "::1" || ip.startsWith("::ffff:127.");
}

// Each limiter gets a unique prefix to namespace its keys in the shared PG table,
// preventing cross-limiter quota collisions when the same window size is reused.
function pgStore(windowMs: number, prefix: string) {
  return new PgRateLimitStore(windowMs, prefix);
}

export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  skip: skipInDev,
  store: pgStore(15 * 60 * 1000, "global"),
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req) => {
    // Per-user when authenticated, per-IP for unauthenticated / pre-auth traffic
    const clerkId = (req as any).auth?.userId as string | undefined;
    return clerkId ?? req.ip ?? "unknown";
  },
  message: { error: "Too many requests, please try again later." },
});

export const paymentOrderLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: pgStore(60 * 1000, "payment_order"),
  message: { error: "Too many payment requests, please try again later." },
});

export const withdrawalLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  store: pgStore(60 * 1000, "withdrawal"),
  message: { error: "Too many withdrawal requests, please try again later." },
});

export const depositLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  store: pgStore(15 * 60 * 1000, "deposit"),
  message: { error: "Too many deposit requests, please try again later." },
});

export const kycLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  standardHeaders: true,
  legacyHeaders: false,
  store: pgStore(60 * 60 * 1000, "kyc"),
  message: { error: "Too many KYC submissions, please try again later." },
});

// Per-user keyed game limiter — prevents one account from hammering game endpoints.
// keyGenerator produces a per-user key so the prefix further disambiguates from
// other limiters that might use the same user identifier as their key.
// validate.ip is disabled because the primary key is a Clerk user ID, not an IP;
// the req.ip fallback is only reached for unauthenticated callers and the
// express-rate-limit IPv6 normalisation helper is not needed for that fallback.
export const gameLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  store: pgStore(60 * 1000, "game"),
  validate: { keyGeneratorIpFallback: false },
  keyGenerator: (req) => {
    const clerkId = (req as any).auth?.userId as string | undefined;
    return clerkId ?? req.ip ?? "unknown";
  },
  message: { error: "Too many game requests, please slow down." },
});

export const socialTaskLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  store: pgStore(60 * 1000, "social_task"),
  message: { error: "Too many task requests, please try again later." },
});

export const storageUploadLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  store: pgStore(60 * 1000, "storage_upload"),
  message: { error: "Too many upload requests, please try again later." },
});
