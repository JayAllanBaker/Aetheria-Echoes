import { create } from 'zustand';

export type CharacterId = 'solaris' | 'void-witch' | 'clockwork';

export interface Character {
  id: CharacterId;
  name: string;
  role: string;
  description: string;
  asset: string;
  unlocked: boolean;
}

export interface Upgrade {
  id: string;
  name: string;
  description: string;
  rarity: 'common' | 'rare' | 'epic';
  icon: string;
}

interface GameState {
  playerId: string | null;
  currentScreen: 'boot' | 'menu' | 'loadout' | 'game' | 'upgrade' | 'results' | 'bastion';
  selectedCharacter: CharacterId;
  currency: {
    aether: number;
    shards: number;
  };
  characters: Character[];
  level: number;
  xp: number;
  xpToNextLevel: number;
  bastionUpgrades: Record<string, number>;
  totalRuns: number;
  bestTime: number;
  totalKills: number;
  isLoaded: boolean;

  setScreen: (screen: GameState['currentScreen']) => void;
  selectCharacter: (id: CharacterId) => void;
  addCurrency: (type: 'aether' | 'shards', amount: number) => void;
  addXp: (amount: number) => void;
  resetRun: () => void;
  loadPlayer: () => Promise<void>;
  saveRun: (data: { characterUsed: string; timeSurvived: number; enemiesKilled: number; levelReached: number; aetherEarned: number; shardsEarned: number }) => Promise<void>;
  purchaseUpgrade: (upgradeId: string, cost: number) => Promise<boolean>;
  unlockCharacter: (characterId: CharacterId, cost: number) => Promise<boolean>;
}

const CHARACTER_DATA: Omit<Character, 'unlocked'>[] = [
  {
    id: 'solaris',
    name: 'Solaris Knight',
    role: 'Vanguard',
    description: 'Balanced fighter with solar dash attacks.',
    asset: '/assets/characters/solaris-knight.png',
  },
  {
    id: 'void-witch',
    name: 'Void Witch',
    role: 'Controller',
    description: 'Masters gravity to crowd control enemies.',
    asset: '/assets/characters/void-witch.png',
  },
  {
    id: 'clockwork',
    name: 'Clockwork Ranger',
    role: 'Marksman',
    description: 'Long-range precision with automated turrets.',
    asset: '/assets/characters/clockwork-ranger.png',
  }
];

export const useGameStore = create<GameState>((set, get) => ({
  playerId: null,
  currentScreen: 'menu',
  selectedCharacter: 'solaris',
  currency: { aether: 100, shards: 0 },
  level: 1,
  xp: 0,
  xpToNextLevel: 100,
  bastionUpgrades: {},
  totalRuns: 0,
  bestTime: 0,
  totalKills: 0,
  isLoaded: false,
  characters: CHARACTER_DATA.map(c => ({ ...c, unlocked: c.id !== 'clockwork' })),

  setScreen: (screen) => set({ currentScreen: screen }),
  selectCharacter: (id) => set({ selectedCharacter: id }),

  addCurrency: (type, amount) => set((state) => ({
    currency: {
      ...state.currency,
      [type]: state.currency[type] + amount,
    }
  })),

  addXp: (amount) => set((state) => {
    const newXp = state.xp + amount;
    if (newXp >= state.xpToNextLevel) {
      return {
        xp: newXp - state.xpToNextLevel,
        level: state.level + 1,
        xpToNextLevel: Math.floor(state.xpToNextLevel * 1.2),
        currentScreen: 'upgrade',
      };
    }
    return { xp: newXp };
  }),

  resetRun: () => set({
    level: 1,
    xp: 0,
    xpToNextLevel: 100,
    currentScreen: 'game',
  }),

  loadPlayer: async () => {
    try {
      const res = await fetch('/api/player');
      if (!res.ok) throw new Error('Failed to load');
      const player = await res.json();

      const unlocked: string[] = player.unlockedCharacters || ['solaris', 'void-witch'];

      set({
        playerId: player.id,
        currency: { aether: player.aether, shards: player.shards },
        bastionUpgrades: player.bastionUpgrades || {},
        totalRuns: player.totalRuns,
        bestTime: player.bestTime,
        totalKills: player.totalKills,
        isLoaded: true,
        characters: CHARACTER_DATA.map(c => ({
          ...c,
          unlocked: unlocked.includes(c.id),
        })),
      });
    } catch (err) {
      console.error('Failed to load player:', err);
      set({ isLoaded: true });
    }
  },

  saveRun: async (data) => {
    const { playerId } = get();
    if (!playerId) return;
    try {
      await fetch('/api/runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, playerId }),
      });

      set((state) => ({
        currency: {
          aether: state.currency.aether + data.aetherEarned,
          shards: state.currency.shards + data.shardsEarned,
        },
        totalRuns: state.totalRuns + 1,
        totalKills: state.totalKills + data.enemiesKilled,
        bestTime: Math.max(state.bestTime, data.timeSurvived),
      }));
    } catch (err) {
      console.error('Failed to save run:', err);
    }
  },

  purchaseUpgrade: async (upgradeId: string, cost: number) => {
    const { playerId, currency } = get();
    if (!playerId || currency.aether < cost) return false;
    try {
      const res = await fetch(`/api/player/${playerId}/upgrade`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ upgradeId, cost }),
      });
      if (!res.ok) return false;
      const player = await res.json();
      set({
        currency: { aether: player.aether, shards: player.shards },
        bastionUpgrades: player.bastionUpgrades || {},
      });
      return true;
    } catch (err) {
      console.error('Failed to purchase upgrade:', err);
      return false;
    }
  },

  unlockCharacter: async (characterId: CharacterId, cost: number) => {
    const { playerId, currency } = get();
    if (!playerId || currency.shards < cost) return false;
    try {
      const res = await fetch(`/api/player/${playerId}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ characterId, cost }),
      });
      if (!res.ok) return false;
      const player = await res.json();
      const unlocked: string[] = player.unlockedCharacters || [];
      set({
        currency: { aether: player.aether, shards: player.shards },
        characters: CHARACTER_DATA.map(c => ({
          ...c,
          unlocked: unlocked.includes(c.id),
        })),
      });
      return true;
    } catch (err) {
      console.error('Failed to unlock character:', err);
      return false;
    }
  },
}));
