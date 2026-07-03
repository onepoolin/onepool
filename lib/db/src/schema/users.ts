import { pgTable, text, serial, integer, timestamp, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  clerkId: text("clerk_id").notNull().unique(),
  email: text("email").notNull(),
  name: text("name"),
  tier: text("tier").notNull().default("free"),
  ticketsPerDay: integer("tickets_per_day").notNull().default(0),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  paymentOrderId: text("payment_order_id"),
  paymentId: text("payment_id"),
  subscriptionPlan: text("subscription_plan"),
  subscriptionExpiresAt: timestamp("subscription_expires_at", { withTimezone: true }),
  pendingTier: text("pending_tier"),
  pendingSubscriptionPlan: text("pending_subscription_plan"),
  isAdmin: boolean("is_admin").notNull().default(false),
  referralCode: text("referral_code").unique(),
  referredBy: text("referred_by"),
  lastSpinAt: timestamp("last_spin_at", { withTimezone: true }),
  lastQuizAt: timestamp("last_quiz_at", { withTimezone: true }),
  lastScratchAt: timestamp("last_scratch_at", { withTimezone: true }),
  lastCheckinAt: timestamp("last_checkin_at", { withTimezone: true }),
  checkinStreak: integer("checkin_streak").notNull().default(0),
  phone: text("phone"),
  dateOfBirth: text("date_of_birth"),
  city: text("city"),
  state: text("state"),
  onboardingCompleted: boolean("onboarding_completed").notNull().default(false),
  emailVerified: boolean("email_verified").notNull().default(false),
  lastGuessAt: timestamp("last_guess_at", { withTimezone: true }),
  lastWordAt: timestamp("last_word_at", { withTimezone: true }),
  bannedAt: timestamp("banned_at", { withTimezone: true }),
  bannedReason: text("banned_reason"),
  banExpiresAt: timestamp("ban_expires_at", { withTimezone: true }),
  riskScore: integer("risk_score").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof usersTable.$inferSelect;
