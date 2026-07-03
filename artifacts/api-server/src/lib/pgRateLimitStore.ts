/**
 * PostgreSQL-backed store for express-rate-limit.
 *
 * Persists hit counts in the `rate_limit_hits` table so that limits survive
 * server restarts and are shared across multiple instances.
 *
 * Each limiter instance gets a unique `prefix` so its rows are isolated from
 * other limiters even when they share the same window size or client key.
 *
 * Uses INSERT … ON CONFLICT DO UPDATE (upsert) for atomic increments with no
 * read-modify-write races.
 */
import type { Store, Options, IncrementResponse } from "express-rate-limit";
import { pool } from "@workspace/db";

export class PgRateLimitStore implements Store {
  private windowMs: number;
  // Named limiterPrefix to avoid conflict with the public `prefix` field on
  // the express-rate-limit Store interface (TypeScript structural typing).
  private readonly limiterPrefix: string;

  constructor(windowMs: number, limiterPrefix: string) {
    this.windowMs = windowMs;
    this.limiterPrefix = limiterPrefix;
  }

  init(options: Options): void {
    this.windowMs = options.windowMs ?? this.windowMs;
  }

  private windowStart(): Date {
    const now = Date.now();
    return new Date(now - (now % this.windowMs));
  }

  private namespaced(key: string): string {
    return `${this.limiterPrefix}:${key}`;
  }

  async increment(key: string): Promise<IncrementResponse> {
    const win = this.windowStart();
    const resetTime = new Date(win.getTime() + this.windowMs);
    const nsKey = this.namespaced(key);

    const result = await pool.query<{ hits: number }>(
      `INSERT INTO rate_limit_hits (key, window_start, hits)
         VALUES ($1, $2, 1)
       ON CONFLICT (key, window_start)
         DO UPDATE SET hits = rate_limit_hits.hits + 1
       RETURNING hits`,
      [nsKey, win.toISOString()]
    );

    const totalHits = result.rows[0]?.hits ?? 1;
    return { totalHits, resetTime };
  }

  async decrement(key: string): Promise<void> {
    const win = this.windowStart();
    const nsKey = this.namespaced(key);
    await pool.query(
      `UPDATE rate_limit_hits
          SET hits = GREATEST(hits - 1, 0)
        WHERE key = $1 AND window_start = $2`,
      [nsKey, win.toISOString()]
    );
  }

  async resetKey(key: string): Promise<void> {
    const nsKey = this.namespaced(key);
    await pool.query(`DELETE FROM rate_limit_hits WHERE key = $1`, [nsKey]);
  }

  async resetAll(): Promise<void> {
    await pool.query(
      `DELETE FROM rate_limit_hits WHERE key LIKE $1`,
      [`${this.limiterPrefix}:%`]
    );
  }
}
