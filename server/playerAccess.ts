import { parseProgress, progressFromTotals, type Progress } from '../client/src/game/unlocks';
import { createClient } from '@supabase/supabase-js';
import { ErrorCode, ServerError } from 'colyseus';

const url = process.env.SUPABASE_URL;
const publishableKey = process.env.SUPABASE_PUBLISHABLE_KEY;
if (Boolean(url) !== Boolean(publishableKey)) throw new Error('Set both Supabase configuration values');
if (publishableKey && !publishableKey.startsWith('sb_publishable_')) {
  throw new Error('SUPABASE_PUBLISHABLE_KEY must be a Supabase publishable key');
}
export const playerAuthConfig = url && publishableKey ? { url, publishableKey } : null;

export type PlayerIdentity = { user_id: string; username: string; progress: Progress };

// Profiles and saved unlocks come from the same RLS-scoped session. An old
// account may have only the original high-water marks and no collection yet.
async function accountProgress(db: ReturnType<typeof playerDatabase>, user: string) {
  const { data } = await db.from('player_data').select('key,value').eq('user_id',user)
    .in('key',['dougtato.collection.v1','dougtato.bests.v1']);
  const read = (key: string) => {
    try { return JSON.parse(data?.find(entry=>entry.key===key)?.value ?? 'null'); }
    catch { return null; }
  };
  const totals = read('dougtato.collection.v1')?.totals;
  const best = read('dougtato.bests.v1')?.floor;
  if (!totals && !best) return parseProgress(undefined);
  const clean: Record<string,number> = {};
  if (totals && typeof totals === 'object') for (const [key,n] of Object.entries(totals))
    if (typeof n === 'number' && Number.isFinite(n) && n > 0) clean[key] = n;
  if (Number.isSafeInteger(best)) clean['max:floor'] = Math.max(clean['max:floor'] ?? 0,best);
  return progressFromTotals(clean);
}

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
  if (!error && data) return { ...data, progress: await accountProgress(supabase,data.user_id) };
  if (error && !invalidPlayerToken(error.code)) {
    throw new ServerError(ErrorCode.AUTH_FAILED, 'Could not verify player access. Please try again.');
  }
  throw new ServerError(ErrorCode.AUTH_FAILED, 'An approved account is required.');
}
