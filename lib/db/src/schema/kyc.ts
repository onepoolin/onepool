import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const kycSubmissionsTable = pgTable("kyc_submissions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => usersTable.id, { onDelete: "cascade" }),
  fullName: text("full_name").notNull(),
  panNumber: text("pan_number").notNull(),
  aadhaarNumber: text("aadhaar_number").notNull(),
  aadhaarFrontUrl: text("aadhaar_front_url").notNull().default(""),
  aadhaarBackUrl: text("aadhaar_back_url").notNull().default(""),
  panUrl: text("pan_url").notNull().default(""),
  status: text("status").notNull().default("pending"),
  rejectionReason: text("rejection_reason"),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
});

export type KycSubmission = typeof kycSubmissionsTable.$inferSelect;
