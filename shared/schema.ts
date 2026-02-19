import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const players = pgTable("players", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().default("Void Walker"),
  aether: integer("aether").notNull().default(100),
  shards: integer("shards").notNull().default(0),
  unlockedCharacters: text("unlocked_characters").array().notNull().default(sql`ARRAY['solaris','void-witch']`),
  bastionUpgrades: jsonb("bastion_upgrades").notNull().default(sql`'{}'::jsonb`),
  totalRuns: integer("total_runs").notNull().default(0),
  bestTime: integer("best_time").notNull().default(0),
  totalKills: integer("total_kills").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

export const runs = pgTable("runs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  playerId: varchar("player_id").notNull().references(() => players.id),
  characterUsed: text("character_used").notNull(),
  timeSurvived: integer("time_survived").notNull().default(0),
  enemiesKilled: integer("enemies_killed").notNull().default(0),
  levelReached: integer("level_reached").notNull().default(1),
  aetherEarned: integer("aether_earned").notNull().default(0),
  shardsEarned: integer("shards_earned").notNull().default(0),
  completedAt: timestamp("completed_at").defaultNow(),
});

export const insertPlayerSchema = createInsertSchema(players).omit({ id: true, createdAt: true });
export const insertRunSchema = createInsertSchema(runs).omit({ id: true, completedAt: true });

export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type Player = typeof players.$inferSelect;
export type InsertRun = z.infer<typeof insertRunSchema>;
export type Run = typeof runs.$inferSelect;
