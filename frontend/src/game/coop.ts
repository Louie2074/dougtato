import { Client, type Room } from '@colyseus/sdk';

export type CoopState = {
  phase: 'lobby' | 'playing' | 'cleared' | 'defeated';
  host: string;
  players: Record<string, { x: number; y: number; hp: number; down: boolean; name: string }>;
  enemies: { x: number; y: number; hp: number }[];
};

const client = new Client(import.meta.env.VITE_GAME_SERVER ?? location.origin);
export const createLobby = () => client.create<CoopState>('coop');
export const joinLobby = (code: string) => client.joinById<CoopState>(code.trim(), {});
export type CoopRoom = Room<CoopState>;
