export type Friend = { user_id: string; online?: boolean; avatar?: number; username: string; status: 'incoming' | 'outgoing' | 'friend' };
export type FriendLobby = { code: string; host: string; players: number; capacity: number };
export type CoopSocial = { friends: Friend[]; lobbies: FriendLobby[] };
