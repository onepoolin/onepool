import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const drawResultsTable = pgTable("draw_results", {
  id: serial("id").primaryKey(),
  poolId: integer("pool_id").notNull(),
  poolName: text("pool_name").notNull(),
  totalPot: integer("total_pot").notNull(),
  winnerCount: integer("winner_count").notNull().default(56),
  drawnAt: timestamp("drawn_at", { withTimezone: true }).notNull().defaultNow(),
});

export const winEntriesTable = pgTable("win_entries", {
  id: serial("id").primaryKey(),
  drawId: integer("draw_id").notNull(),
  userId: integer("user_id").notNull(),
  userName: text("user_name").notNull(),
  prizeType: text("prize_type").notNull(),
  prizeAmount: integer("prize_amount").notNull(),
  paidOut: boolean("paid_out").notNull().default(false),
  wonAt: timestamp("won_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertDrawResultSchema = createInsertSchema(drawResultsTable).omit({ id: true, drawnAt: true });
export type InsertDrawResult = z.infer<typeof insertDrawResultSchema>;
export type DrawResult = typeof drawResultsTable.$inferSelect;

export const insertWinEntrySchema = createInsertSchema(winEntriesTable).omit({ id: true, wonAt: true });
export type InsertWinEntry = z.infer<typeof insertWinEntrySchema>;
export type WinEntry = typeof winEntriesTable.$inferSelect;
