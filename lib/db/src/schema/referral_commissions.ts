import { pgTable, serial, integer, text, bigint, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { usersTable } from "./users";

/** Tracks commission earnings across 10 referral levels. */
export const referralCommissionsTable = pgTable("referral_commissions", {
  id: serial("id").primaryKey(),
  referrerId: integer("referrer_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  refereeId: integer("referee_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  level: integer("level").notNull(), // 1..10
  type: text("type").notNull(), // "signup_tickets" | "purchase_commission" | "subscription_commission"
  amountPaise: bigint("amount_paise", { mode: "number" }).notNull().default(0),
  purchaseAmountPaise: bigint("purchase_amount_paise", { mode: "number" }).notNull().default(0),
  ratePercent: integer("rate_percent").notNull().default(0),
  status: text("status").notNull().default("completed"), // "completed" | "pending" | "reversed"
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const insertReferralCommissionSchema = createInsertSchema(referralCommissionsTable)
  .omit({ id: true, createdAt: true });

export type InsertReferralCommission = z.infer<typeof insertReferralCommissionSchema>;
export type ReferralCommission = typeof referralCommissionsTable.$inferSelect;
