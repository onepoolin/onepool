import { db } from "@workspace/db";
import { fraudEventsTable, usersTable, gamePlaysTable } from "@workspace/db";
import { eq, isNull, gte, and, sql } from "drizzle-orm";
import { logger } from "./logger";
import { notifyAdminsOfFraudEvent } from "./notify-admins";

export type FraudEventType =
  | "multi_account_phone"
  | "multi_account_kyc"
  | "game_velocity"
  | "referral_ring"
  | "payment_tamper"
  | "checkin_velocity"
  | "rapid_withdrawal"
  | "withdrawal_request";

export type FraudSeverity = "low" | "medium" | "high" | "critical";

const SEVERITY_SCORE: Record<FraudSeverity, number> = {
  low: 5,
  medium: 15,
  high: 30,
  critical: 50,
};

export async function logFraudEvent(
  userId: number,
  type: FraudEventType,
  severity: FraudSeverity,
  metadata?: Record<string, unknown>
): Promise<number> {
  try {
    const [event] = await db
      .insert(fraudEventsTable)
      .values({ userId, type, severity, metadata: metadata ?? null })
      .returning();

    await updateRiskScore(userId);
    logger.warn({ userId, type, severity }, "fraud: event logged");

    if (severity === "critical" || severity === "high") {
      notifyAdminsOfFraudEvent(type, severity, userId, metadata).catch((err) => {
        logger.error({ err }, "fraud: background admin notification failed");
      });
    }

    return event.id;
  } catch (err) {
    logger.error({ err, userId, type }, "fraud: failed to log event");
    return -1;
  }
}

export async function updateRiskScore(userId: number): Promise<number> {
  try {
    const openEvents = await db
      .select({ severity: fraudEventsTable.severity })
      .from(fraudEventsTable)
      .where(and(eq(fraudEventsTable.userId, userId), isNull(fraudEventsTable.resolvedAt)));

    let score = 0;
    for (const ev of openEvents) {
      score += SEVERITY_SCORE[ev.severity as FraudSeverity] ?? 0;
    }
    const capped = Math.min(score, 100);

    await db.update(usersTable).set({ riskScore: capped }).where(eq(usersTable.id, userId));
    return capped;
  } catch (err) {
    logger.error({ err, userId }, "fraud: failed to update risk score");
    return 0;
  }
}

export async function getFraudContext(userId: number) {
  const events = await db
    .select()
    .from(fraudEventsTable)
    .where(eq(fraudEventsTable.userId, userId));
  const openCount = events.filter((e) => !e.resolvedAt).length;
  const score = events
    .filter((e) => !e.resolvedAt)
    .reduce((s, e) => s + (SEVERITY_SCORE[e.severity as FraudSeverity] ?? 0), 0);
  return { events, openCount, score: Math.min(score, 100) };
}

export async function checkGameVelocity(userId: number, gameType: string): Promise<{ blocked: boolean; retryAfter?: number }> {
  try {
    // Check for an active 1-hour lockout — any unresolved game_velocity event
    // created within the last hour means this user is still cooling down.
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const [activeLock] = await db
      .select({ createdAt: fraudEventsTable.createdAt })
      .from(fraudEventsTable)
      .where(and(
        eq(fraudEventsTable.userId, userId),
        eq(fraudEventsTable.type, "game_velocity"),
        isNull(fraudEventsTable.resolvedAt),
        gte(fraudEventsTable.createdAt, oneHourAgo),
      ))
      .limit(1);

    if (activeLock) {
      const lockExpiresAt = activeLock.createdAt.getTime() + 60 * 60 * 1000;
      const retryAfter = Math.max(0, Math.ceil((lockExpiresAt - Date.now()) / 1000));
      return { blocked: true, retryAfter };
    }

    // Count plays in the current 10-minute window.
    const windowStart = new Date(Date.now() - 10 * 60 * 1000);
    const [{ cnt }] = await db
      .select({ cnt: sql<number>`count(*)::int` })
      .from(gamePlaysTable)
      .where(and(eq(gamePlaysTable.userId, userId), gte(gamePlaysTable.playedAt, windowStart)));

    if (cnt >= 20) {
      // Log the event — this also serves as the persisted 1-hour lockout sentinel.
      await logFraudEvent(userId, "game_velocity", "high", { playsInWindow: cnt, gameType, windowMinutes: 10 });
      return { blocked: true, retryAfter: 3600 };
    }

    const dateIst = new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
    await db.insert(gamePlaysTable).values({ userId, gameType, dateIst }).onConflictDoNothing();
    return { blocked: false };
  } catch (err) {
    logger.error({ err, userId }, "fraud: game velocity check failed");
    return { blocked: false };
  }
}
