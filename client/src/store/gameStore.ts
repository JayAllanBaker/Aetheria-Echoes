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
  
  // Actions
  setScreen: (screen: GameState['currentScreen']) => void;
  selectCharacter: (id: CharacterId) => void;
  addCurrency: (type: 'aether' | 'shards', amount: number) => void;
  addXp: (amount: number) => void;
  resetRun: () => void;
}

export const useGameStore = create<GameState>((set) => ({
  currentScreen: 'menu',
  selectedCharacter: 'solaris',
  currency: {
    aether: 100,
    shards: 0,
  },
  level: 1,
  xp: 0,
  xpToNextLevel: 100,
  characters: [
    {
      id: 'solaris',
      name: 'Solaris Knight',
      role: 'Vanguard',
      description: 'Balanced fighter with solar dash attacks.',
      asset: '/assets/characters/solaris-knight.png',
      unlocked: true,
    },
    {
      id: 'void-witch',
      name: 'Void Witch',
      role: 'Controller',
      description: 'Masters gravity to crowd control enemies.',
      asset: '/assets/characters/void-witch.png',
      unlocked: true,
    },
    {
      id: 'clockwork',
      name: 'Clockwork Ranger',
      role: 'Marksman',
      description: 'Long-range precision with automated turrets.',
      asset: '/assets/characters/clockwork-ranger.png',
      unlocked: false,
    }
  ],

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
      // Level Up!
      return {
        xp: newXp - state.xpToNextLevel,
        level: state.level + 1,
        xpToNextLevel: Math.floor(state.xpToNextLevel * 1.2),
        currentScreen: 'upgrade', // Trigger upgrade screen
      };
    }
    return { xp: newXp };
  }),
  resetRun: () => set({
    level: 1,
    xp: 0,
    xpToNextLevel: 100,
    currentScreen: 'game',
  })
}));
