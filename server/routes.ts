import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get("/api/player", async (_req, res) => {
    try {
      const player = await storage.getOrCreateDefaultPlayer();
      res.json(player);
    } catch (err) {
      res.status(500).json({ message: "Failed to load player" });
    }
  });

  app.patch("/api/player/:id", async (req, res) => {
    try {
      const player = await storage.updatePlayer(req.params.id, req.body);
      if (!player) return res.status(404).json({ message: "Player not found" });
      res.json(player);
    } catch (err) {
      res.status(500).json({ message: "Failed to update player" });
    }
  });

  app.post("/api/runs", async (req, res) => {
    try {
      const run = await storage.createRun(req.body);

      const player = await storage.getPlayer(req.body.playerId);
      if (player) {
        await storage.updatePlayer(player.id, {
          aether: player.aether + (req.body.aetherEarned || 0),
          shards: player.shards + (req.body.shardsEarned || 0),
          totalRuns: player.totalRuns + 1,
          totalKills: player.totalKills + (req.body.enemiesKilled || 0),
          bestTime: Math.max(player.bestTime, req.body.timeSurvived || 0),
        });
      }

      res.status(201).json(run);
    } catch (err) {
      res.status(500).json({ message: "Failed to save run" });
    }
  });

  app.get("/api/runs/:playerId", async (req, res) => {
    try {
      const runs = await storage.getRunsByPlayer(req.params.playerId);
      res.json(runs);
    } catch (err) {
      res.status(500).json({ message: "Failed to load runs" });
    }
  });

  app.post("/api/player/:id/upgrade", async (req, res) => {
    try {
      const { upgradeId, cost } = req.body;
      const player = await storage.getPlayer(req.params.id);
      if (!player) return res.status(404).json({ message: "Player not found" });
      if (player.aether < cost) return res.status(400).json({ message: "Not enough Aether" });

      const currentUpgrades = (player.bastionUpgrades as Record<string, number>) || {};
      currentUpgrades[upgradeId] = (currentUpgrades[upgradeId] || 0) + 1;

      const updated = await storage.updatePlayer(player.id, {
        aether: player.aether - cost,
        bastionUpgrades: currentUpgrades,
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to purchase upgrade" });
    }
  });

  app.post("/api/player/:id/unlock", async (req, res) => {
    try {
      const { characterId, cost } = req.body;
      const player = await storage.getPlayer(req.params.id);
      if (!player) return res.status(404).json({ message: "Player not found" });
      if (player.shards < cost) return res.status(400).json({ message: "Not enough Shards" });

      const unlocked = [...player.unlockedCharacters];
      if (!unlocked.includes(characterId)) {
        unlocked.push(characterId);
      }

      const updated = await storage.updatePlayer(player.id, {
        shards: player.shards - cost,
        unlockedCharacters: unlocked,
      });

      res.json(updated);
    } catch (err) {
      res.status(500).json({ message: "Failed to unlock character" });
    }
  });

  return httpServer;
}
