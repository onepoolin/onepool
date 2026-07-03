import { db } from "@workspace/db";
import { adminAuditLogTable } from "@workspace/db";
import { logger } from "./logger";

export async function logAdminAction(
  adminEmail: string,
  action: string,
  entityType?: string,
  entityId?: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    await db.insert(adminAuditLogTable).values({
      adminEmail,
      action,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
      metadata: metadata ?? null,
    });
  } catch (err) {
    logger.warn({ err, action, adminEmail }, "audit: failed to write audit log entry");
  }
}
