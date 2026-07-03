import { Router, type IRouter, type Request, type Response } from "express";
import { storageUploadLimiter } from "../middlewares/rateLimiter";
import { Readable } from "stream";
import { getAuth } from "@clerk/express";
import { eq, and } from "drizzle-orm";
import {
  RequestUploadUrlBody,
  RequestUploadUrlResponse,
} from "@workspace/api-zod";
import { db } from "@workspace/db";
import { usersTable, kycSubmissionsTable, storageUploadClaimsTable } from "@workspace/db";
import { ObjectStorageService, ObjectNotFoundError } from "../lib/objectStorage";
import { getOrCreateUser } from "./users";

const router: IRouter = Router();
const objectStorageService = new ObjectStorageService();

/**
 * POST /storage/uploads/request-url
 *
 * Request a presigned URL for file upload.
 * The client sends JSON metadata (name, size, contentType) — NOT the file.
 * Then uploads the file directly to the returned presigned URL.
 *
 * Requires authentication. Records the object path → user ownership so that
 * the submitting user can be verified at KYC submission time.
 */
router.post("/storage/uploads/request-url", storageUploadLimiter, async (req: Request, res: Response) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const parsed = RequestUploadUrlBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Missing or invalid required fields" });
    return;
  }

  try {
    const { name, size, contentType } = parsed.data;

    const user = await getOrCreateUser(
      auth.userId,
      (auth.sessionClaims as any)?.email ?? "",
      (auth.sessionClaims as any)?.email_verified === true,
      (auth.sessionClaims as any)?.name ?? undefined,
    );

    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

    await db.insert(storageUploadClaimsTable).values({
      userId: user.id,
      objectPath,
    });

    res.json(
      RequestUploadUrlResponse.parse({
        uploadURL,
        objectPath,
        metadata: { name, size, contentType },
      }),
    );
  } catch (error) {
    req.log.error({ err: error }, "Error generating upload URL");
    res.status(500).json({ error: "Failed to generate upload URL" });
  }
});

/**
 * GET /storage/public-objects/*
 *
 * Serve public assets from PUBLIC_OBJECT_SEARCH_PATHS.
 * These are unconditionally public — no authentication or ACL checks.
 * IMPORTANT: Always provide this endpoint when object storage is set up.
 */
router.get("/storage/public-objects/*filePath", async (req: Request, res: Response) => {
  try {
    const raw = req.params.filePath;
    const filePath = Array.isArray(raw) ? raw.join("/") : raw;
    const file = await objectStorageService.searchPublicObject(filePath);
    if (!file) {
      res.status(404).json({ error: "File not found" });
      return;
    }

    const response = await objectStorageService.downloadObject(file);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    req.log.error({ err: error }, "Error serving public object");
    res.status(500).json({ error: "Failed to serve public object" });
  }
});

/**
 * GET /storage/objects/*
 *
 * Serve object entities from PRIVATE_OBJECT_DIR.
 *
 * Access control:
 * - Must be authenticated (Clerk session required).
 * - Authorization is enforced BEFORE object existence is confirmed to prevent
 *   existence oracle leakage.
 * - Admins may access any object.
 * - Regular users may only access objects whose upload was claimed by them
 *   AND which appear in their own KYC submission.
 */
router.get("/storage/objects/*path", async (req: Request, res: Response) => {
  const auth = getAuth(req);
  if (!auth.userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  try {
    const raw = req.params.path;
    const wildcardPath = Array.isArray(raw) ? raw.join("/") : raw;
    const objectPath = `/objects/${wildcardPath}`;

    const [user] = await db.select().from(usersTable).where(eq(usersTable.clerkId, auth.userId));
    if (!user) {
      res.status(403).json({ error: "Forbidden" });
      return;
    }

    if (!user.isAdmin) {
      const [kyc] = await db
        .select({
          aadhaarFrontUrl: kycSubmissionsTable.aadhaarFrontUrl,
          aadhaarBackUrl: kycSubmissionsTable.aadhaarBackUrl,
          panUrl: kycSubmissionsTable.panUrl,
        })
        .from(kycSubmissionsTable)
        .where(eq(kycSubmissionsTable.userId, user.id));

      const kycPaths = [kyc?.aadhaarFrontUrl, kyc?.aadhaarBackUrl, kyc?.panUrl].filter(Boolean);
      if (!kycPaths.includes(objectPath)) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }

      const [claim] = await db
        .select({ id: storageUploadClaimsTable.id })
        .from(storageUploadClaimsTable)
        .where(
          and(
            eq(storageUploadClaimsTable.objectPath, objectPath),
            eq(storageUploadClaimsTable.userId, user.id),
          ),
        );
      if (!claim) {
        res.status(403).json({ error: "Forbidden" });
        return;
      }
    }

    const objectFile = await objectStorageService.getObjectEntityFile(objectPath);
    const response = await objectStorageService.downloadObject(objectFile);

    res.status(response.status);
    response.headers.forEach((value, key) => res.setHeader(key, value));

    if (response.body) {
      const nodeStream = Readable.fromWeb(response.body as ReadableStream<Uint8Array>);
      nodeStream.pipe(res);
    } else {
      res.end();
    }
  } catch (error) {
    if (error instanceof ObjectNotFoundError) {
      req.log.warn({ err: error }, "Object not found");
      res.status(404).json({ error: "Object not found" });
      return;
    }
    req.log.error({ err: error }, "Error serving object");
    res.status(500).json({ error: "Failed to serve object" });
  }
});

export default router;
