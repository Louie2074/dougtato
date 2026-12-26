import type { RunState } from './run';
import type { Stock } from './data/stock';
import type { MapTheme } from './data/maps';

export type Position = { x: number; y: number };
export type EntityView = Position & {
  id: number;
  key: string;
  scale: number;
  angle?: number;
  tint?: number;
  radius?: number;
  alpha?: number;
};
export type PlayerView = Position & { name: string; hero: number; hp: number; maxHp: number; down: boolean; aim: number;
  loadout?: Pick<RunState, 'gold' | 'modifiers' | 'items' | 'equipped'> & { cooldowns: number[] };
};
export type CampaignState = {
  phase: 'lobby' | 'shop' | 'playing' | 'cleared' | 'defeated' | 'won' | 'closed';
  host: string;
  floor: number;
  revision: number;
  theme?: MapTheme;
  players: Record<string, PlayerView>;
  entities: EntityView[];
  boss?: { name: string; hp: number; maxHp: number; color: string };
  reason?: string;
  sounds?: string[];
};
export type ShopView = {
  revision: number;
  floor: number;
  run: RunState;
  stock: Omit<Stock, 'sold'>;
  sold: number[];
  ready: boolean;
  waiting: number;
};
