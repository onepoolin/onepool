import { db } from "@workspace/db";
import { sql } from "drizzle-orm";
import { logger } from "./logger";

/**
 * Scheduled job to clean up expired social task visit nonces.
 * Runs every hour by default; prevents the nonce table from bloating.
 * 
 * Call this during app startup via startNoncePruner() to enable.
 */

let prunerInterval: NodeJS.Timeout | null = null;
const PRUNE_INTERVAL_MS = 60 * 60 * 1000; // 1 hour

async function pruneExpiredNonces(): Promise<number> {
  try {
    const result = await db.execute(sql`
      DELETE FROM social_task_visit_nonces
      WHERE expires_at < NOW()
      RETURNING nonce
    `);
    const deletedCount = result.rows?.length ?? 0;
    if (deletedCount > 0) {
      logger.info({ deletedCount }, "nonce-pruner: cleaned up expired nonces");
    }
    return deletedCount;
  } catch (err) {
    logger.error({ err }, "nonce-pruner: failed to clean nonces");
    return 0;
  }
}

export function startNoncePruner(): void {
  if (prunerInterval) {
    logger.warn("nonce-pruner: already running");
    return;
  }

  logger.info("nonce-pruner: starting (runs hourly)");

  // Run immediately on startup
  pruneExpiredNonces().catch((err) => logger.error({ err }, "nonce-pruner: initial run failed"));

  // Then schedule recurring cleanup
  prunerInterval = setInterval(() => {
    pruneExpiredNonces().catch((err) => logger.error({ err }, "nonce-pruner: scheduled run failed"));
  }, PRUNE_INTERVAL_MS);
}

export function stopNoncePruner(): void {
  if (prunerInterval) {
    clearInterval(prunerInterval);
    prunerInterval = null;
    logger.info("nonce-pruner: stopped");
  }
}

export { pruneExpiredNonces };
