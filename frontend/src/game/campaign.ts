import type { Terrain } from './terrain';
import type { RunState } from './run';
import type { Stock } from './data/stock';

export type Position = { x: number; y: number };
export type EntityView = Position & {
  id: number;
  key: string;
  scale: number;
  angle?: number;
  tint?: number;
  radius?: number;
  alpha?: number;
  flip?: boolean;
  speed?: number;
  terrain?: Terrain;
  phase?: number;
  state?: 'idle' | 'warning' | 'active';
  trailColor?: number;
};
export type CombatEffect = Position & {
  id: number;
  kind: 'damage' | 'kill' | 'blast' | 'chain' | 'aura' | 'revive';
  radius?: number;
  color?: number;
  text?: string;
  to?: Position;
};
export type PlayerView = Position & { name: string; hero: number; hp: number; maxHp: number; down: boolean; aim: number;
  revive?: number;
  score?: Pick<RunState, 'kills' | 'damage' | 'healing' | 'revives'>;
  hurt?: boolean; firing?: boolean;
  movement?: { top: number; ack: number; speed: number; dashing: boolean; drift?: Position; ground?: Terrain };
  loadout?: Pick<RunState, 'base' | 'abilities' | 'gold' | 'modifiers' | 'items' | 'equipped'> & { cooldowns: number[] };
};
export type CampaignState = {
  phase: 'lobby' | 'shop' | 'playing' | 'cleared' | 'defeated' | 'won' | 'closed';
  host: string;
  floor: number;
  revision: number;
  players: Record<string, PlayerView>;
  entities: EntityView[];
  remaining?: number;
  boss?: { name: string; hp: number; maxHp: number; color: string };
  reason?: string;
  sounds?: string[];
  effects?: CombatEffect[];
};
export type ShopView = {
  revision: number;
  floor: number;
  run: RunState;
  stock: Omit<Stock, 'sold'>;
  sold: number[];
  ready: boolean;
  waiting: number;
  team?: { name: string; ready: boolean; purchases: number }[];
};
