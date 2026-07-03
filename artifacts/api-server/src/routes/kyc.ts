import { Router } from "express";
import { getAuth } from "@clerk/express";
import { kycLimiter } from "../middlewares/rateLimiter";
import { validateBody, kycSubmitBodySchema } from "../middlewares/validateBody";
import { db } from "@workspace/db";
import { kycSubmissionsTable, usersTable, storageUploadClaimsTable } from "@workspace/db";
import { eq, and, ne } from "drizzle-orm";
import { logger } from "../lib/logger";
import { getOrCreateUser } from "./users";
import { logAdminAction } from "../lib/audit";
import { logFraudEvent } from "../lib/fraud";

const router = Router();

router.get("/kyc/status", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const [kyc] = await db.select().from(kycSubmissionsTable).where(eq(kycSubmissionsTable.userId, user.id));
    if (!kyc) { res.json(null); return; }
    res.json({
      id: kyc.id,
      status: kyc.status,
      fullName: kyc.fullName,
      panNumber: kyc.panNumber.slice(0, 2) + "XXXXX" + kyc.panNumber.slice(-3),
      aadhaarNumber: "XXXX-XXXX-" + kyc.aadhaarNumber.slice(-4),
      hasAadhaarFront: !!kyc.aadhaarFrontUrl,
      hasAadhaarBack: !!kyc.aadhaarBackUrl,
      hasPanDoc: !!kyc.panUrl,
      submittedAt: kyc.submittedAt,
      reviewedAt: kyc.reviewedAt,
      rejectionReason: kyc.rejectionReason,
    });
  } catch (err) {
    logger.error({ err }, "Error fetching KYC status");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.post("/kyc/submit", kycLimiter, validateBody(kycSubmitBodySchema), async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { fullName, panNumber, aadhaarNumber, aadhaarFrontUrl, aadhaarBackUrl, panUrl } = req.body;

  if (!fullName || !panNumber || !aadhaarNumber) {
    res.status(400).json({ error: "fullName, panNumber, and aadhaarNumber are required" });
    return;
  }
  if (!aadhaarFrontUrl || !aadhaarBackUrl || !panUrl) {
    res.status(400).json({ error: "Aadhaar front, Aadhaar back, and PAN card images are required" });
    return;
  }

  const isValidStoragePath = (url: string) => typeof url === "string" && url.startsWith("/objects/");
  if (!isValidStoragePath(aadhaarFrontUrl) || !isValidStoragePath(aadhaarBackUrl) || !isValidStoragePath(panUrl)) {
    res.status(400).json({ error: "Document URLs must reference application storage objects" });
    return;
  }

  // Verify the authenticated user owns all three upload objects before persisting
  // them to a KYC record. This prevents IDOR: an attacker cannot bind another
  // user's uploaded documents to their own KYC submission.
  try {
    const submittingUser = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const documentPaths = [aadhaarFrontUrl, aadhaarBackUrl, panUrl];
    const claims = await db
      .select({ objectPath: storageUploadClaimsTable.objectPath })
      .from(storageUploadClaimsTable)
      .where(
        and(
          eq(storageUploadClaimsTable.userId, submittingUser.id),
        ),
      );
    const claimedPaths = new Set(claims.map((c) => c.objectPath));
    if (!documentPaths.every((p) => claimedPaths.has(p))) {
      res.status(403).json({ error: "Document objects were not uploaded by the current user" });
      return;
    }
  } catch (err) {
    logger.error({ err }, "Error verifying document upload ownership");
    res.status(500).json({ error: "Internal server error" });
    return;
  }

  const panRegex = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
  if (!panRegex.test(panNumber.toUpperCase())) {
    res.status(400).json({ error: "Invalid PAN number format (e.g. ABCDE1234F)" });
    return;
  }
  const cleanAadhaar = aadhaarNumber.replace(/\D/g, "");
  if (cleanAadhaar.length !== 12) {
    res.status(400).json({ error: "Aadhaar number must be 12 digits" });
    return;
  }

  try {
    const user = await getOrCreateUser(auth.userId, (auth.sessionClaims as any)?.email ?? "", (auth.sessionClaims as any)?.email_verified === true, (auth.sessionClaims as any)?.name ?? undefined);
    const [existing] = await db.select().from(kycSubmissionsTable).where(eq(kycSubmissionsTable.userId, user.id));

    if (existing && existing.status !== "rejected") {
      res.status(409).json({ error: "KYC already submitted", status: existing.status });
      return;
    }

    // ── Multi-account detection ────────────────────────────────────────────────
    // Check if same phone number or PAN/Aadhaar already exists on another user's verified KYC
    if (user.phone) {
      const phoneMatch = await db
        .select({ userId: usersTable.id })
        .from(usersTable)
        .where(and(eq(usersTable.phone, user.phone), ne(usersTable.id, user.id)))
        .limit(1);
      if (phoneMatch.length > 0) {
        void logFraudEvent(user.id, "multi_account_phone", "critical", { matchedUserId: phoneMatch[0].userId, phone: "redacted" });
        void logFraudEvent(phoneMatch[0].userId, "multi_account_phone", "critical", { matchedUserId: user.id, phone: "redacted" });
      }
    }

    const panUpper = panNumber.toUpperCase();
    const panMatch = await db
      .select({ userId: kycSubmissionsTable.userId })
      .from(kycSubmissionsTable)
      .where(and(eq(kycSubmissionsTable.panNumber, panUpper), ne(kycSubmissionsTable.userId, user.id)))
      .limit(1);
    if (panMatch.length > 0) {
      void logFraudEvent(user.id, "multi_account_kyc", "critical", { matchedUserId: panMatch[0].userId, field: "pan" });
      void logFraudEvent(panMatch[0].userId, "multi_account_kyc", "critical", { matchedUserId: user.id, field: "pan" });
    } else {
      const aadhaarMatch = await db
        .select({ userId: kycSubmissionsTable.userId })
        .from(kycSubmissionsTable)
        .where(and(eq(kycSubmissionsTable.aadhaarNumber, cleanAadhaar), ne(kycSubmissionsTable.userId, user.id)))
        .limit(1);
      if (aadhaarMatch.length > 0) {
        void logFraudEvent(user.id, "multi_account_kyc", "critical", { matchedUserId: aadhaarMatch[0].userId, field: "aadhaar" });
        void logFraudEvent(aadhaarMatch[0].userId, "multi_account_kyc", "critical", { matchedUserId: user.id, field: "aadhaar" });
      }
    }

    const kycData = {
      fullName,
      panNumber: panNumber.toUpperCase(),
      aadhaarNumber: cleanAadhaar,
      aadhaarFrontUrl,
      aadhaarBackUrl,
      panUrl,
      status: "pending" as const,
      rejectionReason: null,
      submittedAt: new Date(),
      reviewedAt: null,
    };

    if (existing && existing.status === "rejected") {
      const [updated] = await db.update(kycSubmissionsTable)
        .set(kycData)
        .where(eq(kycSubmissionsTable.id, existing.id))
        .returning();
      res.json({ id: updated.id, status: updated.status });
      return;
    }

    const [created] = await db.insert(kycSubmissionsTable)
      .values({ userId: user.id, ...kycData })
      .returning();
    res.json({ id: created.id, status: created.status });
  } catch (err) {
    logger.error({ err }, "Error submitting KYC");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.get("/admin/kyc", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  try {
    const [me] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!me || !me.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }
    const rows = await db
      .select({
        id: kycSubmissionsTable.id,
        userId: kycSubmissionsTable.userId,
        fullName: kycSubmissionsTable.fullName,
        panNumber: kycSubmissionsTable.panNumber,
        aadhaarNumber: kycSubmissionsTable.aadhaarNumber,
        aadhaarFrontUrl: kycSubmissionsTable.aadhaarFrontUrl,
        aadhaarBackUrl: kycSubmissionsTable.aadhaarBackUrl,
        panUrl: kycSubmissionsTable.panUrl,
        status: kycSubmissionsTable.status,
        rejectionReason: kycSubmissionsTable.rejectionReason,
        submittedAt: kycSubmissionsTable.submittedAt,
        reviewedAt: kycSubmissionsTable.reviewedAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(kycSubmissionsTable)
      .innerJoin(usersTable, eq(kycSubmissionsTable.userId, usersTable.id))
      .orderBy(kycSubmissionsTable.submittedAt);
    res.json(rows);
  } catch (err) {
    logger.error({ err }, "Error listing KYC submissions");
    res.status(500).json({ error: "Internal server error" });
  }
});

router.patch("/admin/kyc/:id", async (req, res) => {
  const auth = getAuth(req);
  if (!auth.userId) { res.status(401).json({ error: "Unauthorized" }); return; }
  const { action, rejectionReason } = req.body;
  if (!["approve", "reject"].includes(action)) {
    res.status(400).json({ error: "action must be 'approve' or 'reject'" });
    return;
  }
  try {
    const [me] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!me || !me.isAdmin) { res.status(403).json({ error: "Forbidden" }); return; }
    const [updated] = await db.update(kycSubmissionsTable)
      .set({
        status: action === "approve" ? "verified" : "rejected",
        rejectionReason: action === "reject" ? (rejectionReason ?? "Documents could not be verified") : null,
        reviewedAt: new Date(),
      })
      .where(eq(kycSubmissionsTable.id, Number(req.params.id)))
      .returning();
    if (!updated) { res.status(404).json({ error: "KYC submission not found" }); return; }
    void logAdminAction(me.email, action === "approve" ? "approve_kyc" : "reject_kyc", "kyc_submission", String(req.params.id), { rejectionReason: rejectionReason ?? null });
    res.json(updated);
  } catch (err) {
    logger.error({ err }, "Error reviewing KYC");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
