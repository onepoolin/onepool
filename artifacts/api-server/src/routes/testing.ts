import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import {
  usersTable,
  poolsTable,
  settingsTable,
  walletsTable,
  kycSubmissionsTable,
  winEntriesTable,
  ticketsTable,
} from "@workspace/db";
import { eq, count, desc, sql } from "drizzle-orm";
import { logger } from "../lib/logger";

const router = Router();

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

interface TestResult {
  name: string;
  status: "pass" | "fail" | "warn";
  message: string;
  durationMs: number;
  details?: Record<string, unknown>;
}

async function runCheck(name: string, fn: () => Promise<{ status: "pass" | "fail" | "warn"; message: string; details?: Record<string, unknown> }>): Promise<TestResult> {
  const start = Date.now();
  try {
    const result = await fn();
    return { name, ...result, durationMs: Date.now() - start };
  } catch (err: any) {
    return { name, status: "fail", message: err?.message ?? "Unknown error", durationMs: Date.now() - start };
  }
}

router.get("/admin/tests/run", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const results: TestResult[] = await Promise.all([

      runCheck("Database connectivity", async () => {
        await db.execute(sql`SELECT 1`);
        return { status: "pass", message: "PostgreSQL connection healthy" };
      }),

      runCheck("Users table", async () => {
        const [{ total }] = await db.select({ total: count() }).from(usersTable);
        return { status: "pass", message: `${total} users registered`, details: { total } };
      }),

      runCheck("Paying subscribers", async () => {
        const [{ paying }] = await db
          .select({ paying: count() })
          .from(usersTable)
          .where(sql`tier != 'free'`);
        const status = paying === 0 ? "warn" : "pass";
        return { status, message: `${paying} paying subscribers`, details: { paying } };
      }),

      runCheck("Pools table", async () => {
        const [activePools] = await db
          .select({ cnt: count() })
          .from(poolsTable)
          .where(eq(poolsTable.status, "active"));
        const status = activePools.cnt === 0 ? "warn" : "pass";
        return { status, message: `${activePools.cnt} active pool(s)`, details: { active: activePools.cnt } };
      }),

      runCheck("Tickets table", async () => {
        const [{ total }] = await db.select({ total: count() }).from(ticketsTable);
        return { status: "pass", message: `${total} ticket entries in DB`, details: { total } };
      }),

      runCheck("Wallet table", async () => {
        const [{ total }] = await db.select({ total: count() }).from(walletsTable);
        return { status: "pass", message: `${total} wallets created`, details: { total } };
      }),

      runCheck("KYC submissions", async () => {
        const [{ total }] = await db.select({ total: count() }).from(kycSubmissionsTable);
        const [{ pending }] = await db
          .select({ pending: count() })
          .from(kycSubmissionsTable)
          .where(eq(kycSubmissionsTable.status, "pending"));
        const status = pending > 5 ? "warn" : "pass";
        return {
          status,
          message: `${total} total KYC, ${pending} pending review`,
          details: { total, pending },
        };
      }),

      runCheck("Win entries", async () => {
        const [{ total }] = await db.select({ total: count() }).from(winEntriesTable);
        const [{ unpaid }] = await db
          .select({ unpaid: count() })
          .from(winEntriesTable)
          .where(eq(winEntriesTable.paidOut, false));
        const status = unpaid > 10 ? "warn" : "pass";
        return {
          status,
          message: `${total} total wins, ${unpaid} awaiting payout`,
          details: { total, unpaid },
        };
      }),

      runCheck("Settings table", async () => {
        const rows = await db.select().from(settingsTable).limit(1);
        return { status: "pass", message: `Settings table accessible (${rows.length > 0 ? "has data" : "empty"})` };
      }),

      runCheck("Engine config", async () => {
        const rows = await db.select().from(settingsTable).where(sql`key LIKE 'engine_%'`);
        const count_ = rows.length;
        const status = count_ === 0 ? "warn" : "pass";
        return {
          status,
          message: count_ === 0 ? "No engine config saved yet (using defaults)" : `${count_} engine config keys stored`,
          details: { configKeys: count_ },
        };
      }),

      runCheck("Email config", async () => {
        const smtpRows = await db.select().from(settingsTable).where(sql`key LIKE 'smtp_%'`);
        const hasConfig = smtpRows.length >= 3;
        return {
          status: hasConfig ? "pass" : "warn",
          message: hasConfig ? "SMTP email config is set" : "SMTP email not yet configured (set it in Marketing tab)",
          details: { keysFound: smtpRows.length },
        };
      }),

      runCheck("SEO config", async () => {
        const seoRows = await db.select().from(settingsTable).where(sql`key LIKE 'seo_%'`);
        const status = seoRows.length === 0 ? "warn" : "pass";
        return {
          status,
          message: seoRows.length === 0 ? "No SEO config saved (using defaults)" : `${seoRows.length} SEO fields configured`,
          details: { keysFound: seoRows.length },
        };
      }),

      runCheck("API health endpoint", async () => {
        return { status: "pass", message: "API server is responding (this check ran successfully)" };
      }),

    ]);

    const passCount = results.filter((r) => r.status === "pass").length;
    const failCount = results.filter((r) => r.status === "fail").length;
    const warnCount = results.filter((r) => r.status === "warn").length;

    res.json({
      summary: { pass: passCount, fail: failCount, warn: warnCount, total: results.length },
      results,
      ranAt: new Date().toISOString(),
    });
  } catch (err) {
    logger.error({ err }, "Error running tests");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
