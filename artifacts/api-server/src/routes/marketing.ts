import { Router } from "express";
import { getAuth } from "@clerk/express";
import { db } from "@workspace/db";
import { usersTable, settingsTable } from "@workspace/db";
import { eq, sql, ne } from "drizzle-orm";
import { logger } from "../lib/logger";
import nodemailer from "nodemailer";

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

async function getSetting(key: string): Promise<string | null> {
  const [row] = await db.select().from(settingsTable).where(eq(settingsTable.key, key));
  return row?.value ?? null;
}

async function setSetting(key: string, value: string) {
  await db
    .insert(settingsTable)
    .values({ key, value })
    .onConflictDoUpdate({ target: settingsTable.key, set: { value, updatedAt: new Date() } });
}

function buildTransporter() {
  // Will be called with fresh config from DB each time
  return null; // placeholder — real one built per-send below
}

/* ─── SMTP Config ─── */

router.get("/admin/marketing/smtp-config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [host, port, user, fromName, provider] = await Promise.all([
      getSetting("smtp_host"),
      getSetting("smtp_port"),
      getSetting("smtp_user"),
      getSetting("smtp_from_name"),
      getSetting("smtp_provider"),
    ]);
    // Never return the password
    res.json({
      host: host ?? "",
      port: port ? parseInt(port) : 587,
      user: user ?? "",
      fromName: fromName ?? "One Pool",
      provider: provider ?? "smtp",
      configured: !!(host && user),
    });
  } catch (err) {
    logger.error({ err }, "Error fetching SMTP config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/marketing/smtp-config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { host, port, user, password, fromName, provider } = req.body;
    if (!host || !user) {
      res.status(400).json({ error: "host and user are required" });
      return;
    }
    await Promise.all([
      setSetting("smtp_host", host),
      setSetting("smtp_port", String(port ?? 587)),
      setSetting("smtp_user", user),
      setSetting("smtp_from_name", fromName ?? "One Pool"),
      setSetting("smtp_provider", provider ?? "smtp"),
      ...(password ? [setSetting("smtp_password", password)] : []),
    ]);
    res.json({ ok: true });
  } catch (err) {
    logger.error({ err }, "Error saving SMTP config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/marketing/smtp-test", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const [host, portStr, user, password, fromName] = await Promise.all([
      getSetting("smtp_host"),
      getSetting("smtp_port"),
      getSetting("smtp_user"),
      getSetting("smtp_password"),
      getSetting("smtp_from_name"),
    ]);

    if (!host || !user || !password) {
      res.status(400).json({ error: "SMTP not fully configured — set host, user, and password first" });
      return;
    }

    const transporter = nodemailer.createTransport({
      host,
      port: portStr ? parseInt(portStr) : 587,
      secure: portStr === "465",
      auth: { user, pass: password },
    });

    const { toEmail } = req.body;
    if (!toEmail) { res.status(400).json({ error: "toEmail is required" }); return; }

    await transporter.sendMail({
      from: `"${fromName ?? "One Pool"}" <${user}>`,
      to: toEmail,
      subject: "One Pool — Email Test ✓",
      html: `<p>Your One Pool email configuration is working correctly.</p><p style="color:#FF6600;font-weight:bold;">🎉 SMTP Connected!</p>`,
      text: "Your One Pool email configuration is working correctly.",
    });

    res.json({ ok: true, message: `Test email sent to ${toEmail}` });
  } catch (err: any) {
    logger.error({ err }, "SMTP test failed");
    res.status(500).json({ error: `SMTP error: ${err.message}` });
  }
});

/* ─── Email Campaigns ─── */

router.post("/admin/marketing/send-email", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const { subject, htmlBody, textBody, targetTier, targetAll } = req.body;
    if (!subject || !htmlBody) {
      res.status(400).json({ error: "subject and htmlBody are required" });
      return;
    }

    const [host, portStr, user, password, fromName] = await Promise.all([
      getSetting("smtp_host"),
      getSetting("smtp_port"),
      getSetting("smtp_user"),
      getSetting("smtp_password"),
      getSetting("smtp_from_name"),
    ]);

    if (!host || !user || !password) {
      res.status(400).json({ error: "SMTP not configured. Set it in the Marketing tab first." });
      return;
    }

    // Fetch recipients
    let query = db
      .select({ email: usersTable.email, name: usersTable.name })
      .from(usersTable)
      .where(sql`email IS NOT NULL AND email != ''`);

    if (!targetAll && targetTier) {
      const recipients = await db
        .select({ email: usersTable.email, name: usersTable.name })
        .from(usersTable)
        .where(eq(usersTable.tier, targetTier));

      if (recipients.length === 0) {
        res.status(400).json({ error: "No users match the selected tier" });
        return;
      }

      const transporter = nodemailer.createTransport({
        host,
        port: portStr ? parseInt(portStr) : 587,
        secure: portStr === "465",
        auth: { user, pass: password },
      });

      let sent = 0;
      let failed = 0;
      for (const r of recipients) {
        try {
          await transporter.sendMail({
            from: `"${fromName ?? "One Pool"}" <${user}>`,
            to: r.email,
            subject,
            html: htmlBody.replace(/\{\{name\}\}/g, r.name ?? "there"),
            text: (textBody ?? htmlBody.replace(/<[^>]+>/g, "")).replace(/\{\{name\}\}/g, r.name ?? "there"),
          });
          sent++;
        } catch {
          failed++;
        }
      }

      // Log campaign
      const campaignLog = JSON.parse((await getSetting("email_campaign_log")) ?? "[]");
      campaignLog.unshift({
        id: Date.now(),
        subject,
        targetTier: targetTier ?? "all",
        sentCount: sent,
        failedCount: failed,
        sentAt: new Date().toISOString(),
      });
      await setSetting("email_campaign_log", JSON.stringify(campaignLog.slice(0, 50)));

      res.json({ ok: true, sent, failed, total: sent + failed });
      return;
    }

    // Send to all
    const allRecipients = await db
      .select({ email: usersTable.email, name: usersTable.name })
      .from(usersTable)
      .where(ne(usersTable.tier, "free"));

    const transporter = nodemailer.createTransport({
      host,
      port: portStr ? parseInt(portStr) : 587,
      secure: portStr === "465",
      auth: { user, pass: password },
    });

    let sent = 0;
    let failed = 0;
    for (const r of allRecipients) {
      try {
        await transporter.sendMail({
          from: `"${fromName ?? "One Pool"}" <${user}>`,
          to: r.email,
          subject,
          html: htmlBody.replace(/\{\{name\}\}/g, r.name ?? "there"),
          text: (textBody ?? htmlBody.replace(/<[^>]+>/g, "")).replace(/\{\{name\}\}/g, r.name ?? "there"),
        });
        sent++;
      } catch {
        failed++;
      }
    }

    const campaignLog = JSON.parse((await getSetting("email_campaign_log")) ?? "[]");
    campaignLog.unshift({
      id: Date.now(),
      subject,
      targetTier: "all_paid",
      sentCount: sent,
      failedCount: failed,
      sentAt: new Date().toISOString(),
    });
    await setSetting("email_campaign_log", JSON.stringify(campaignLog.slice(0, 50)));

    res.json({ ok: true, sent, failed, total: sent + failed });
  } catch (err: any) {
    logger.error({ err }, "Error sending email campaign");
    res.status(500).json({ error: err?.message ?? "Internal server error" });
  }
});

router.get("/admin/marketing/email-log", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const raw = await getSetting("email_campaign_log");
    const log = JSON.parse(raw ?? "[]");
    res.json(log);
  } catch (err) {
    logger.error({ err }, "Error fetching email log");
    res.status(500).json({ error: "Internal server error" });
  }
});

/* ─── SEO Config ─── */

const SEO_DEFAULTS = {
  seo_title: "One Pool — India's Community Reward Pool",
  seo_description: "Join One Pool and win daily cash prizes. Subscribe, collect tickets, and enter daily draws. India's biggest community reward platform.",
  seo_keywords: "one pool, community draw, daily prizes, India rewards, ticket pool, win cash",
  seo_og_image: "",
  seo_og_title: "",
  seo_og_description: "",
  seo_twitter_card: "summary_large_image",
  seo_canonical_url: "",
  seo_robots: "index, follow",
};

router.get("/admin/marketing/seo-config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const rows = await db.select().from(settingsTable).where(sql`key LIKE 'seo_%'`);
    const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    res.json({ ...SEO_DEFAULTS, ...stored });
  } catch (err) {
    logger.error({ err }, "Error fetching SEO config");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/admin/marketing/seo-config", async (req, res) => {
  if (!(await checkAdmin(req, res))) return;
  try {
    const updates = req.body as Record<string, string>;
    const allowed = Object.keys(SEO_DEFAULTS);
    const filtered = Object.entries(updates).filter(([k]) => allowed.includes(k));
    await Promise.all(filtered.map(([k, v]) => setSetting(k, v)));
    res.json({ ok: true, updated: filtered.length });
  } catch (err) {
    logger.error({ err }, "Error saving SEO config");
    res.status(500).json({ error: "Internal server error" });
  }
});

// Public SEO endpoint — used by the frontend to inject meta tags
router.get("/seo", async (_req, res) => {
  try {
    const rows = await db.select().from(settingsTable).where(sql`key LIKE 'seo_%'`);
    const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    res.json({ ...SEO_DEFAULTS, ...stored });
  } catch (err) {
    logger.error({ err }, "Error fetching public SEO config");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
