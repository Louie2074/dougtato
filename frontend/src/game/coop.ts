import { Client, type Room } from '@colyseus/sdk';

export type CoopState = {
  phase: 'lobby' | 'playing' | 'cleared' | 'defeated';
  host: string;
  players: Record<string, { x: number; y: number; hp: number; down: boolean; name: string }>;
  enemies: { x: number; y: number; hp: number }[];
};

const defaultServer = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://localhost:8080'
  : location.hostname.endsWith('.fly.dev')
    ? location.origin
    : 'https://fly-io-setup.fly.dev';
const client = new Client(import.meta.env.VITE_GAME_SERVER || defaultServer);
export const createLobby = () => client.create<CoopState>('coop');
export const joinLobby = (code: string) => client.joinById<CoopState>(code.trim(), {});
export type CoopRoom = Room<CoopState>;
