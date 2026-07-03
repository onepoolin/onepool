import { pgTable, serial, text, integer, timestamp } from "drizzle-orm/pg-core";

export const faqEntriesTable = pgTable("faq_entries", {
  id: serial("id").primaryKey(),
  question: text("question").notNull(),
  answer: text("answer").notNull(),
  position: integer("position").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type FaqEntry = typeof faqEntriesTable.$inferSelect;
export type NewFaqEntry = typeof faqEntriesTable.$inferInsert;
