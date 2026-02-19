import { eq, desc } from "drizzle-orm";
import { db } from "./db";
import { players, runs, type Player, type InsertPlayer, type Run, type InsertRun } from "@shared/schema";

export interface IStorage {
  getPlayer(id: string): Promise<Player | undefined>;
  getOrCreateDefaultPlayer(): Promise<Player>;
  updatePlayer(id: string, data: Partial<InsertPlayer>): Promise<Player | undefined>;
  createRun(run: InsertRun): Promise<Run>;
  getRunsByPlayer(playerId: string, limit?: number): Promise<Run[]>;
}

export class DatabaseStorage implements IStorage {
  async getPlayer(id: string): Promise<Player | undefined> {
    const [player] = await db.select().from(players).where(eq(players.id, id));
    return player;
  }

  async getOrCreateDefaultPlayer(): Promise<Player> {
    const existing = await db.select().from(players).limit(1);
    if (existing.length > 0) return existing[0];

    const [player] = await db.insert(players).values({
      name: "Void Walker",
      aether: 100,
      shards: 0,
      unlockedCharacters: ["solaris", "void-witch"],
      bastionUpgrades: {},
    }).returning();
    return player;
  }

  async updatePlayer(id: string, data: Partial<InsertPlayer>): Promise<Player | undefined> {
    const [player] = await db.update(players).set(data).where(eq(players.id, id)).returning();
    return player;
  }

  async createRun(run: InsertRun): Promise<Run> {
    const [result] = await db.insert(runs).values(run).returning();
    return result;
  }

  async getRunsByPlayer(playerId: string, limit = 10): Promise<Run[]> {
    return db.select().from(runs).where(eq(runs.playerId, playerId)).orderBy(desc(runs.completedAt)).limit(limit);
  }
}

export const storage = new DatabaseStorage();
