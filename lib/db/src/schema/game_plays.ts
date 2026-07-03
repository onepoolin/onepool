import { pgTable, serial, integer, text, timestamp, jsonb, unique } from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const gamePlaysTable = pgTable(
  "game_plays",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    gameType: text("game_type").notNull(),
    dateIst: text("date_ist").notNull(),
    playedAt: timestamp("played_at", { withTimezone: true }).notNull().defaultNow(),
    gameData: jsonb("game_data").notNull().default({}),
  },
  (table) => [
    unique("game_plays_user_game_date_uniq").on(table.userId, table.gameType, table.dateIst),
  ]
);

export type GamePlay = typeof gamePlaysTable.$inferSelect;
