import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { matchMaker, Server, WebSocketTransport } from 'colyseus';
import { Client as GameClient, type Room } from '@colyseus/sdk';
import type { AddressInfo } from 'node:net';
import type { CampaignState, ShopView } from '../../frontend/src/game/campaign';
import type { ShopAction } from '../../frontend/src/game/data/shopActions';
import { CoopRoom } from '../coopRoom';
import type { Combat, Fighter } from '../../frontend/src/game/combat';

type MatchInternals = {
  combat?: Combat;
  phase: CampaignState['phase'];
  step(ms: number): void;
  players: Map<string, Fighter>;
};

test('two clients progress from the bazaar through the floor 60 victory', async () => {
  const server = new Server({ transport: new WebSocketTransport(), gracefullyShutdown: false, greet: false });
  server.define('coop', CoopRoom);
  await server.listen(0, '127.0.0.1');
  const address = server.transport.server!.address() as AddressInfo;
  const sdk = new GameClient('http://127.0.0.1:' + address.port);
  const rooms: Room<CampaignState>[] = [];
  const snapshots = new Map<string, CampaignState>();
  const shops = new Map<string, ShopView>();
  async function waitFor(predicate: () => boolean) {
    for (let i = 0; i < 300; i++) {
      if (predicate()) return;
      await delay(10);
    }
    assert.fail('Timed out waiting for campaign message');
  }
  const add = (room: Room<CampaignState>) => {
    rooms.push(room);
    room.onMessage('snapshot', (view: CampaignState) => snapshots.set(room.sessionId, view));
    room.onMessage('shop', (view: ShopView) => shops.set(room.sessionId, view));
    room.send('snapshot');
    return room;
  };
  const view = (room: Room<CampaignState>) => snapshots.get(room.sessionId)!;
  const send = (room: Room<CampaignState>, action: ShopAction) => {
    room.send('shop', { phase: view(room).revision, revision: shops.get(room.sessionId)!.revision, action });
  };
  try {
    const host = add(await sdk.create<CampaignState>('coop'));
    const guest = add(await sdk.joinById<CampaignState>(host.roomId));
    const authority = matchMaker.getLocalRoomById(host.roomId) as CoopRoom;
    const match = authority as unknown as MatchInternals;
    authority.setSimulationInterval();
    guest.send('hero', 2);
    await waitFor(() => view(host)?.players[guest.sessionId]?.hero === 2);
    guest.send('start');
    await delay(20);
    assert.equal(match.phase, 'lobby');
    host.send('start');
    await waitFor(() => rooms.every(r => shops.get(r.sessionId)?.floor === 0));
    const bazaar = shops.get(host.sessionId)!;
    const index = bazaar.stock.offers.findIndex(offer => offer.cost <= bazaar.run.gold);
    assert.notEqual(index, -1);
    send(host, { type: 'buy', index, slot: 0 });
    await waitFor(() => shops.get(host.sessionId)?.sold.includes(index) === true);
    assert.equal(shops.get(host.sessionId)!.run.gold, bazaar.run.gold - bazaar.stock.offers[index].cost);
    assert.equal(shops.get(guest.sessionId)!.run.gold, 100);
    host.send('shop', { phase: view(host).revision, revision: bazaar.revision, action: { type: 'reroll' } });
    send(host, { type: 'ready' });
    await waitFor(() => shops.get(host.sessionId)?.ready === true);
    assert.equal(shops.get(host.sessionId)!.stock.refreshes, 0);
    assert.equal(match.phase, 'shop');
    send(guest, { type: 'ready' });
    await waitFor(() => view(host).floor === 1 && view(host).phase === 'playing');
    await assert.rejects(sdk.joinById(host.roomId));
    const visited = new Set<number>();
    const bosses = new Set<string>();
    let rewards = 0;
    const shopFloors = new Set<number>();

    for (let transition = 0; transition < 100 && !['won', 'defeated'].includes(match.phase); transition++) {
      if (match.phase === 'shop') {
        await waitFor(() => rooms.every(r => view(r).phase === 'shop' && shops.get(r.sessionId)?.floor === view(r).floor));
        if (shops.get(host.sessionId)!.stock.reward) rewards++;
        else shopFloors.add(view(host).floor);
        for (const room of rooms) send(room, shops.get(room.sessionId)!.stock.reward
          ? { type: 'buy', index: 0, slot: 0 } : { type: 'ready' });
        await waitFor(() => match.phase !== 'shop');
        continue;
      }

      const combat = match.combat!;
      visited.add(combat.floor);
      if (combat.boss) bosses.add(combat.boss.key);
      const shooter = match.players.get(host.sessionId)!;
      // Accelerate the playthrough through the actual projectile and damage rules.
      shooter.run.items.core = 900;
      shooter.run.items.plating = 100;
      shooter.run.hp = shooter.run.maxHp = 10000;
      for (let tick = 0; tick < 2500 && match.phase === 'playing'; tick++) {
        const target = combat.enemies.find(enemy => enemy.hp > 0);
        if (target) shooter.input = {
          x: 0, y: 0, aim: Math.atan2(target.y - shooter.y, target.x - shooter.x), fire: true, at: combat.time,
        };
        match.step(1000 / 60);
      }
      assert.notEqual(match.phase, 'playing', `floor ${combat.floor} did not resolve`);
      if (match.phase === 'cleared') {
        shooter.x = 240;
        shooter.y = 154;
        shooter.input = { x: 0, y: 1, aim: 0, fire: false, at: combat.time };
        match.step(1000 / 60);
      }
      await delay(5);
    }

    await waitFor(() => rooms.every(r => view(r).phase === 'won'));
    assert.equal(view(host).floor, 60);
    assert.equal(rewards, 5);
    assert.deepEqual([...shopFloors], [6, 12, 18, 24, 30, 36, 42, 48, 54]);
    assert.deepEqual([...bosses], ['butcher', 'hive', 'warden', 'plague', 'void', 'boss']);
    for (let floor = 1; floor <= 60; floor++)
      assert.ok(visited.has(floor) || shopFloors.has(floor), `missing floor ${floor}`);

    const secondHost = add(await sdk.create<CampaignState>('coop'));
    const secondGuest = add(await sdk.joinById<CampaignState>(secondHost.roomId));
    const third = add(await sdk.joinById<CampaignState>(secondHost.roomId));
    const fourth = add(await sdk.joinById<CampaignState>(secondHost.roomId));
    await waitFor(() => Object.keys(view(secondHost)?.players ?? {}).length === 4);
    await assert.rejects(sdk.joinById(secondHost.roomId));
    secondHost.send('start');
    await waitFor(() => view(secondGuest)?.phase === 'shop');
    await fourth.leave();
    await waitFor(() => Object.keys(view(secondGuest)?.players ?? {}).length === 3);
    assert.equal(view(secondGuest).phase, 'shop');
    await secondHost.leave();
    await waitFor(() => [secondGuest, third].every(room => view(room)?.phase === 'closed'));
    assert.equal(view(secondGuest).reason, 'HOST LEFT THE GAME');
  } finally {
    await Promise.all(rooms.filter(room => room.connection.isOpen).map(room => room.leave()));
    await server.gracefullyShutdown(false);
  }
});
