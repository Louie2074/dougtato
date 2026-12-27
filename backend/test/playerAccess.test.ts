import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { Client } from '@colyseus/sdk';
import { Server, WebSocketTransport } from 'colyseus';
import type { CampaignState } from '../../frontend/src/game/campaign';

test('matchmaking requires an approved profile and uses the server-resolved username', async t => {
  const profiles = new Map([
    ['host-token', { user_id: 'host-account', username: 'TowerHero' }],
    ['guest-token', { user_id: 'guest-account', username: 'GuestHero' }],
  ]);
  const supabase = createServer((req, res) => {
    assert.match(req.url ?? '', /^\/rest\/v1\/player_profiles\?/);
    const profile = profiles.get(req.headers.authorization?.slice('Bearer '.length) ?? '');
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(profile ? [profile] : []));
  });
  await new Promise<void>(resolve => { supabase.listen(0, '127.0.0.1', resolve); });
  t.after(() => { supabase.close(); });
  process.env.SUPABASE_URL = 'http://127.0.0.1:' + (supabase.address() as AddressInfo).port;
  process.env.SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_test';
  const { CoopRoom } = await import('../coopRoom');
  const transport = new WebSocketTransport();
  const game = new Server({ transport, gracefullyShutdown: false, greet: false });
  game.define('coop', CoopRoom);
  await game.listen(0, '127.0.0.1');
  const url = 'http://127.0.0.1:' + (transport.server!.address() as AddressInfo).port;
  t.after(async () => { await game.gracefullyShutdown(false); });
  const client = (token?: string) => new Client(url, {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
  });

  await assert.rejects(client().create('coop'), /sign in/i);
  const host = await client('host-token').create<CampaignState>('coop', { username: 'Spoofed' });
  host.onMessage('snapshot', () => {});
  try {
    await assert.rejects(client('unapproved-token').joinById(host.roomId), /approved account/i);
    const guest = await client('guest-token').joinById<CampaignState>(host.roomId, { username: 'AlsoSpoofed' });
    try {
      const snapshot = new Promise<CampaignState>(resolve => { guest.onMessage('snapshot', resolve); });
      guest.send('snapshot');
      const state = await snapshot;
      assert.deepEqual(Object.values(state.players).map(player => [player.name, player.slot]), [
        ['TowerHero', 0], ['GuestHero', 1],
      ]);
      assert.ok(!JSON.stringify(state).includes('host-account'));
    } finally {
      await guest.leave();
    }
  } finally {
    await host.leave();
  }
});
