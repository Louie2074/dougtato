import { progress } from './mastery';
import { flushPlayerStorage } from './playerStorage';
import { selectedPet, readCollection } from './collection';
import { playerAccessToken } from '../playerAuth';
import { Client, type Room } from '@colyseus/sdk';
import { observeConnection, reportClient } from './clientDiagnostics';

import type { CampaignState as CoopState } from './campaign';
export type { CampaignState as CoopState } from './campaign';

const defaultServer = location.hostname === 'localhost' || location.hostname === '127.0.0.1'
  ? 'http://localhost:8080'
  : location.hostname.endsWith('.fly.dev')
    ? location.origin
    : 'https://dougtato.fly.dev';
const endpoint = import.meta.env.VITE_GAME_SERVER || defaultServer;

async function connect(action: 'create' | 'join', code = '') {
  const requestId = globalThis.crypto?.randomUUID?.();
  let response: Response | undefined;
  const token = await playerAccessToken();
  const headers: Record<string, string> = {};
  if (requestId && new URL(endpoint, location.href).origin === location.origin) headers['X-Dougtato-Request-Id'] = requestId;
  if (token) headers.Authorization = 'Bearer ' + token;
  const client = new Client(endpoint, {
    fetchFn: async (url, options) => {
      response = await fetch(url, options);
      return response;
    },
    headers,
  });
  try {
    if (token) await flushPlayerStorage()?.catch(() => undefined);
    const options = { requestId, progress: token ? undefined : progress(), pet: readCollection().hidePets ? 0 : selectedPet()?.floor };
    const room = action === 'create' ? await client.create<CoopState>('coop', options)
      : await client.joinById<CoopState>(code.trim(), options);
    observeConnection(room, requestId);
    return room;
  } catch (error) {
    // Fly already logs explicit HTTP rejections. Report only failures it may not have seen.
    if (!response || response.ok) reportClient({ stage: 'matchmaking', reason: response ? 'socket' : 'network', requestId });
    throw error;
  }
}

export const createLobby = () => connect('create');
export const joinLobby = (code: string) => connect('join', code);
export type CoopRoom = Room<CoopState>;
