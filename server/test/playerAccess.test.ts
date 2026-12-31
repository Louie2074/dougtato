import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { test } from 'node:test';
import { Client } from '@colyseus/sdk';
import { Server, WebSocketTransport } from 'colyseus';
import type { CampaignState } from '../../client/src/game/campaign';

test('matchmaking validates identity and lists a friend’s lobby only before the run starts', async t => {
  const profiles = new Map([
    ['host-token', { user_id: 'host-account', username: 'TowerHero' }],
    ['guest-token', { user_id: 'guest-account', username: 'GuestHero' }],
  ]);
  const supabase = createServer((req, res) => {
    if (req.url?.includes('/player_data?')) {
      res.setHeader('Content-Type','application/json');
      res.end('[]');
      return;
    }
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
    assert.deepEqual(CoopRoom.friendLobbies(new Set()), []);
    assert.deepEqual(CoopRoom.friendLobbies(new Set(['guest-account'])), []);
    assert.deepEqual(CoopRoom.friendLobbies(new Set(['host-account'])), [
      { host: 'TowerHero', code: host.roomId, players: 1, capacity: 4 },
    ]);
    assert.equal(CoopRoom.canInvite(host.roomId, 'host-account', 'guest-account'), true);
    assert.deepEqual(CoopRoom.activity('host-account'), { mode: 'lobby' });
    const guest = await client('guest-token').joinById<CampaignState>(host.roomId, { username: 'AlsoSpoofed' });
    try {
      const snapshot = new Promise<CampaignState>(resolve => { guest.onMessage('snapshot', resolve); });
      guest.send('snapshot');
      const state = await snapshot;
      assert.deepEqual(Object.values(state.players).map(player => [player.name, player.slot]), [
        ['TowerHero', 0], ['GuestHero', 1],
      ]);
      assert.ok(!JSON.stringify(state).includes('host-account'));
      assert.equal(CoopRoom.friendLobbies(new Set(['host-account']))[0].players, 2);
      assert.equal(CoopRoom.canInvite(host.roomId, 'host-account', 'guest-account'), false);

      const shop = new Promise<void>(resolve => {
        guest.onMessage('snapshot', next => { if (next.phase === 'shop') resolve(); });
      });
      guest.onMessage('shop', () => {});
      host.onMessage('shop', () => {});
      host.send('lobbyReady', true);
      guest.send('lobbyReady', true);
      await new Promise<void>(resolve => {
        const off = host.onMessage('snapshot', next => {
          if (Object.values(next.players).every(player => player.lobbyStatus === 'ready')) {
            off();
            resolve();
          }
        });
      });
      host.send('start');
      await shop;
      assert.deepEqual(CoopRoom.friendLobbies(new Set(['host-account'])), []);
      assert.equal(CoopRoom.canInvite(host.roomId, 'host-account', 'another-account'), false);
      assert.deepEqual(CoopRoom.activity('host-account'), { mode: 'coop', floor: 0 });
    } finally {
      await guest.leave();
    }
  } finally {
    await host.leave();
  }
});
