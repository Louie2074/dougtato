import { playerAccessToken } from '../playerAuth';

export type Activity = { mode: 'menu' | 'lobby' | 'results' } | { mode: 'solo' | 'coop'; floor: number };
export type FriendProfile = { hero: number; floor: number; wins: number; badges: string[] };
export type Friend = { profile?: FriendProfile; activity?: Activity; user_id: string; online?: boolean; avatar?: number; username: string; status: 'incoming' | 'outgoing' | 'friend' };
export function friendStatus(friend: Friend) {
  if (!friend.online) return '○ Offline';
  const activity = friend.activity;
  if (!activity) return '● Online';
  switch (activity.mode) {
    case 'menu': return '● Main menu';
    case 'lobby': return '● In lobby';
    case 'results': return '● Results';
    default: return '● ' + (activity.mode === 'solo' ? 'Solo' : 'Co-op') +
      ' · ' + (activity.floor ? 'Floor ' + activity.floor : 'Bazaar');
  }
}

export type FriendLobby = { code: string; host: string; players: number; capacity: number };
export type DailyScore = {
  username: string; self: boolean; score: number; party: number;
  floor: number; won: boolean; rank: number; day: string;
};
export type CoopSocial = { daily?: DailyScore[]; invites?: { id: string; name: string }[]; friends: Friend[]; lobbies: FriendLobby[] };

export async function loadSocial(): Promise<CoopSocial> {
  const token = await playerAccessToken();
  if (!token) throw new Error('Sign in to see friends.');
  const response = await fetch('/api/coop/friends', { headers: { Authorization: 'Bearer ' + token } });
  if (!response.ok) throw new Error('Could not load friend activity.');
  return response.json();
}

export async function lobbyInvite(body: { action: 'send'; code: string; recipient: string } |
  { action: 'accept' | 'decline'; id: string }): Promise<{ code?: string }> {
  const token = await playerAccessToken();
  if (!token) throw new Error('Sign in to use invites.');
  const response = await fetch('/api/coop/invites', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error('Invite unavailable.');
  return response.json();
}
