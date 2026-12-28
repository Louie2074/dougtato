import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { flushPlayerStorage, usePlayerStorage } from './game/playerStorage';

type AuthConfig = { url: string; publishableKey: string };

let auth: SupabaseClient | undefined;
export const playerSupabase = () => auth;
export const playerSignedIn = () => Boolean(auth);
export async function playerAccessToken() {
  const { data } = await auth?.auth.getSession() ?? {};
  return data?.session?.access_token;
}

export let playerName = '';
export let avatar = 0;

let activity = 'menu';
export function setActivity(next: 'menu' | 'results' | number) {
  if (activity === String(next)) return;
  activity = String(next);
  if (auth) void heartbeat();
}

let summary: string | undefined;
export function shareProfile(profile: import('./game/coopFriends').FriendProfile) {
  summary = JSON.stringify(profile);
  if (auth) void heartbeat();
}

async function heartbeat() {
  try {
    const token = await playerAccessToken();
    if (token) await fetch('/api/coop/presence?avatar=' + avatar + '&activity=' + activity, {
      method: 'POST', body: summary, headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    });
  } catch { /* Retry on the next heartbeat without interrupting play. */ }
}

export async function chooseAvatar(index: number) {
  if (auth) {
    const { error } = await auth.auth.updateUser({ data: { dougtato_avatar: index } });
    if (error) throw error;
  } else localStorage.setItem('dougtato.avatar', String(index));
  avatar = index;
  if (auth) void heartbeat();
}

export async function signOutPlayer() {
  if (!auth) return;
  await flushPlayerStorage();
  const { error } = await auth.auth.signOut({ scope: 'local' });
  if (error) throw error;
  location.reload();
}

async function config(): Promise<AuthConfig | null> {
  if (import.meta.env.DEV) {
    const url = import.meta.env.VITE_SUPABASE_URL;
    const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
    if (!url && !publishableKey) return null;
    if (!url || !publishableKey || !publishableKey.startsWith('sb_publishable_')) throw new Error('Invalid player authentication configuration');
    return { url, publishableKey };
  }
  const response = await fetch('/api/player-auth', { cache: 'no-store' });
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) &&
      response.ok && response.headers.get('content-type')?.startsWith('text/html')) return null;
  if (!response.ok) throw new Error('Could not load player authentication');
  return response.json();
}

function signInScreen() {
  const screen = document.createElement('main');
  screen.id = 'player-auth';
  screen.innerHTML = `
    <h1>Dougtato</h1>
    <form hidden>
      <label for="player-email">Approved player email</label>
      <input id="player-email" name="email" type="email" autocomplete="email" required>
      <label for="player-password">Password</label>
      <input id="player-password" name="password" type="password" autocomplete="current-password" required>
      <button type="submit">Sign in</button>
      <button type="button" id="player-auth-mode">Create an account</button>
    </form>
    <form id="player-username-form" hidden>
      <label for="player-username">Choose your co-op username</label>
      <input id="player-username" name="username" autocomplete="nickname" required minlength="3" maxlength="16" pattern="[A-Za-z0-9_]{3,16}" aria-describedby="username-rules">
      <p id="username-rules">Use 3–16 letters, numbers, or underscores.</p>
      <button type="submit">Save username</button>
    </form>
    <p role="status">Checking player access…</p>
    <button type="button" id="player-auth-retry" hidden>Retry</button>
    <button type="button" id="player-auth-reset" hidden>Use a different account</button>
  `;
  document.body.append(screen);
  return screen;
}

export async function preparePlayer(): Promise<boolean> {
  const screen = signInScreen();
  const status = screen.querySelector<HTMLElement>('[role=status]')!;
  const retry = screen.querySelector<HTMLButtonElement>('#player-auth-retry')!;
  const reset = screen.querySelector<HTMLButtonElement>('#player-auth-reset')!;
  retry.onclick = () => location.reload();

  try {
    const settings = await config();
    if (!settings) {
      const saved = Number(localStorage.getItem("dougtato.avatar"));
      if (Number.isInteger(saved) && saved >= 0 && saved < 17) avatar = saved;
      screen.remove();
      return true;
    }

    auth = createClient(settings.url, settings.publishableKey, { auth: { flowType: 'pkce' } });
    const client = auth;
    const { data: { session }, error } = await client.auth.getSession();
    const userId = session?.user.id;
    if (!userId) {
      status.textContent = error || new URLSearchParams(location.search).has('error')
        ? 'Could not verify that email link. Sign in after confirming your email.'
        : 'Sign in to play.';
      const form = screen.querySelector('form')!;
      const submit = form.querySelector<HTMLButtonElement>('[type=submit]')!;
      const mode = screen.querySelector<HTMLButtonElement>('#player-auth-mode')!;
      const email = screen.querySelector<HTMLInputElement>('#player-email')!;
      const password = screen.querySelector<HTMLInputElement>('#player-password')!;
      let creating = false;
      form.hidden = false;
      mode.onclick = () => {
        creating = !creating;
        mode.textContent = creating ? 'Back to sign in' : 'Create an account';
        submit.textContent = creating ? 'Create account' : 'Sign in';
        password.autocomplete = creating ? 'new-password' : 'current-password';
        status.textContent = creating ? 'Use an approved email to create your account.' : 'Sign in to play.';
      };
      form.onsubmit = async event => {
        event.preventDefault();
        submit.disabled = mode.disabled = true;
        try {
          const credentials = { email: email.value.trim(), password: password.value };
          if (creating) {
            const { data, error: signupError } = await client.auth.signUp({
              ...credentials,
              options: { emailRedirectTo: location.origin + location.pathname },
            });
            if (signupError) {
              if (signupError.message === 'This email is not approved to play.') status.textContent = signupError.message;
              else if (signupError.code === 'weak_password') status.textContent = 'Choose a stronger password.';
              else if (signupError.code === 'signup_disabled') status.textContent = 'Account creation is currently closed.';
              else status.textContent = 'Could not create the account. Check your details and try again.'
            } else if (data.session) location.reload();
            else status.textContent = 'Check your email to confirm the account. Open the link in this browser.';
          } else {
            const { error: signInError } = await client.auth.signInWithPassword(credentials);
            if (!signInError) location.reload();
            else status.textContent = signInError.code === 'email_not_confirmed'
              ? 'Confirm your email before signing in.' : 'Could not sign in. Check your email and password.';
          }
        } catch {
          status.textContent = 'Could not reach sign-in. Please try again.';
        } finally {
          submit.disabled = mode.disabled = false;
        }
      };
      return false;
    }

    reset.hidden = false;
    reset.onclick = () => {
      void signOutPlayer().catch(() => { status.textContent = 'Could not switch accounts. Please try again.'; });
    };
    const approval = await client.from('approved_players').select('email').maybeSingle();
    if (approval.error) throw approval.error;
    if (!approval.data) {
      status.textContent = 'This account is waiting for approval. Retry after the game admin approves it.';
      retry.hidden = false;
      return false;
    }

    const profile = await client.from('player_profiles').select('username').eq('user_id', userId).maybeSingle();
    if (profile.error) throw profile.error;
    if (!profile.data) {
      const form = screen.querySelector<HTMLFormElement>('#player-username-form')!;
      const input = form.querySelector('input')!;
      const submit = form.querySelector('button')!;
      form.hidden = false;
      status.textContent = '';
      input.focus();
      form.onsubmit = async event => {
        event.preventDefault();
        submit.disabled = true;
        try {
          const { error: profileError } = await client.from('player_profiles').insert({ user_id: userId, username: input.value.trim() });
          if (!profileError) location.reload();
          else status.textContent = profileError.code === '23505'
            ? 'That username is taken. Try another or reload if you already picked one.'
            : 'Could not save that username. Please try again.';
        } catch {
          status.textContent = 'Could not save that username. Please try again.';
        } finally {
          submit.disabled = false;
        }
      };
      return false;
    }

    const syncNotice = document.createElement('p');
    syncNotice.id = 'player-sync-notice';
    syncNotice.setAttribute('role', 'status');
    syncNotice.textContent = 'Cloud sync paused. Changes will retry automatically.';
    syncNotice.hidden = true;
    await usePlayerStorage(userId, {
      async read() {
        const { data, error: loadError } = await client.from('player_data').select('key,value').eq('user_id', userId);
        if (loadError) throw loadError;
        return Object.fromEntries(data.map(row => [row.key, row.value]));
      },
      async write(values) {
        const rows = Object.entries(values).map(([key, value]) => ({ user_id: userId, key, value }));
        const { error: writeError } = await client.from('player_data').upsert(rows);
        if (writeError) throw writeError;
      },
    }, failed => { syncNotice.hidden = !failed; });

    client.auth.onAuthStateChange((_event, current) => {
      if (current?.user.id !== userId) location.reload();
    });
    playerName = profile.data.username;
    const saved = session?.user.user_metadata.dougtato_avatar;
    if (Number.isInteger(saved) && saved >= 0 && saved < 17) avatar = saved;
    void heartbeat();
    window.setInterval(heartbeat, 30000);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void heartbeat(); });
    document.body.append(syncNotice);
    screen.remove();
    return true;
  } catch {
    status.textContent = 'Could not verify access or load saved data. Please try again.';
    retry.hidden = false;
    return false;
  }
}
