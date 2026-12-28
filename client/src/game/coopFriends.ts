import { playerAccessToken } from '../playerAuth';

export type Friend = { user_id: string; online?: boolean; avatar?: number; username: string; status: 'incoming' | 'outgoing' | 'friend' };
export type FriendLobby = { code: string; host: string; players: number; capacity: number };
export type CoopSocial = { invites?: { id: string; name: string }[]; friends: Friend[]; lobbies: FriendLobby[] };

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
