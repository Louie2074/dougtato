import { Client, type Room } from '@colyseus/sdk';

import type { CampaignState as CoopState } from './campaign';
export type { CampaignState as CoopState } from './campaign';

const defaultServer = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://localhost:8080'
  : location.hostname.endsWith('.fly.dev')
    ? location.origin
    : 'https://fly-io-setup.fly.dev';
const client = new Client(import.meta.env.VITE_GAME_SERVER || defaultServer);
export const createLobby = () => client.create<CoopState>('coop');
export const joinLobby = (code: string) => client.joinById<CoopState>(code.trim(), {});
export type CoopRoom = Room<CoopState>;
