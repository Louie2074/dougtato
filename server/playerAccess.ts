import { createClient } from '@supabase/supabase-js';
import { ErrorCode, ServerError } from 'colyseus';

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
if (Boolean(url) !== Boolean(publishableKey)) throw new Error('Set both Supabase configuration values');
if (publishableKey && !publishableKey.startsWith('sb_publishable_')) {
  throw new Error('SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key');
}
export const playerAuthConfig = url && publishableKey ? { url, publishableKey } : null;

export type PlayerIdentity = { user_id: string; username: string };

export function playerDatabase(token: string) {
  if (!playerAuthConfig) throw new Error('Player accounts are disabled');
  return createClient(playerAuthConfig.url, playerAuthConfig.publishableKey, { accessToken: async () => token });
}

export function invalidPlayerToken(code: string) {
  return code === 'PGRST301' || code === 'PGRST303';
}

export async function authorizePlayer(token: string | undefined): Promise<true | PlayerIdentity> {
  if (!playerAuthConfig) return true;
  if (!token) throw new ServerError(ErrorCode.AUTH_FAILED, 'Sign in to play online.');
  const supabase = playerDatabase(token);
  const { data, error } = await supabase.from('player_profiles').select('user_id,username').maybeSingle();
  if (!error && data) return data;
  if (error && !invalidPlayerToken(error.code)) {
    throw new ServerError(ErrorCode.AUTH_FAILED, 'Could not verify player access. Please try again.');
  }
  throw new ServerError(ErrorCode.AUTH_FAILED, 'An approved account is required.');
}
