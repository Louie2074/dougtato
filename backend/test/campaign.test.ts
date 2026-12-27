import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { matchMaker, Server, WebSocketTransport } from 'colyseus';
import { Client as GameClient, type Room } from '@colyseus/sdk';
import type { AddressInfo } from 'node:net';
import type { CampaignState, ShopView } from '../../frontend/src/game/campaign';
import type { ShopAction } from '../../frontend/src/game/data/shopActions';
import { attachmentFull, isAttachment } from '../../frontend/src/game/data/modifiers';
import { CoopRoom } from '../coopRoom';
import { COMBAT_STEP, type Combat, type Fighter, type MoveCommand } from '../../frontend/src/game/combat';
import { CoopMotion } from '../../frontend/src/game/coopMotion';
import { CoopShots } from '../../frontend/src/game/coopShots';

type MatchInternals = {
  entrance:number;
  shrine?:CampaignState['shrine'];
  revision: number;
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
    room.onMessage('progress', ({ run }) => assert.ok(run.runId && run.floor >= 1));
    room.onMessage('shopCue', (key: string) => assert.equal(typeof key, 'string'));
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
    guest.send('hero', 8);
    await waitFor(() => view(host)?.players[guest.sessionId]?.hero === 8);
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
    assert.equal(shops.get(host.sessionId)!.stock.canUndo, true);
    send(host, { type: 'undo' });
    await waitFor(() => shops.get(host.sessionId)?.sold.length === 0);
    assert.deepEqual(shops.get(host.sessionId)!.run, bazaar.run);
    assert.equal(shops.get(host.sessionId)!.stock.canUndo, false);
    send(host, { type: 'buy', index, slot: 0 });
    await waitFor(() => shops.get(host.sessionId)?.sold.includes(index) === true);
    host.send('shop', { phase: view(host).revision, revision: bazaar.revision, action: { type: 'reroll' } });
    send(host, { type: 'ready' });
    await waitFor(() => shops.get(host.sessionId)?.ready === true);
    assert.equal(shops.get(host.sessionId)!.stock.refreshes, 0);
    assert.equal(match.phase, 'shop');
    send(guest, { type: 'ready' });
    await waitFor(() => view(host).floor === 1 && view(host).phase === 'playing');
    await assert.rejects(sdk.joinById(host.roomId));
    // Delay the input and snapshot paths independently over the live Colyseus connection.
    const motion = new CoopMotion();
    const shots = new CoopShots();
    const initial = view(guest);
    assert.equal(initial.waveSeconds, 30);
    assert.equal(view(host).waveSeconds, initial.waveSeconds);
    const start = initial.players[guest.sessionId];
    assert.ok(start.movement && start.rifle);
    shots.reconcile(start, undefined, [], new Map(), 0);
    const started = performance.now();
    let matchedBullet = false;
    let confirmed = start;
    let sent: MoveCommand | undefined;
    const inFlight: Promise<unknown>[] = [];
    const stopSnapshots = guest.onMessage('snapshot', (state: CampaignState) => {
      if (state.revision !== initial.revision) return;
      inFlight.push(delay(75).then(() => {
        const previousVolley = confirmed.rifle?.volley;
        confirmed = state.players[guest.sessionId];
        motion.reconcile(confirmed);
        const from = new Map();
        shots.reconcile(confirmed, previousVolley, state.entities, from, performance.now() - started);
        if (from.size) {
          matchedBullet = true;
          assert.equal(shots.visible(performance.now() - started).length, 0);
        }
      }));
    });
    const tick = setInterval(() => match.step(COMBAT_STEP), COMBAT_STEP);
    try {
      for (let frame = 0; frame < 24; frame++) {
        const now = frame * COMBAT_STEP;
        const commands = motion.advance(confirmed,
          { x: frame < 14 ? 1 : -1, y: -1, aim: 1.25, fire: frame === 19 }, COMBAT_STEP,
          (command, pose) => shots.predict(confirmed.rifle!, command, pose, now));
        if (frame === 19) {
          assert.equal(shots.visible(now).length, 1);
          assert.equal(match.combat!.shots.some(shot => shot.player === match.players.get(guest.sessionId)), false);
        }
        if (commands) {
          sent = commands.at(-1);
          inFlight.push(delay(75).then(() => guest.send('moves', { revision: initial.revision, commands })));
        }
        if (frame === 3) {
          assert.ok(motion.pose(confirmed).x > start.x);
          assert.equal(confirmed.x, start.x);
          assert.equal(match.players.get(guest.sessionId)!.x, start.x);
        }
        await delay(16);
      }
      assert.ok(sent);
      await waitFor(() => confirmed.movement?.ack === sent!.seq);
      assert.equal(confirmed.rifle?.volley, 1);
      assert.ok(matchedBullet);
      assert.ok(confirmed.x > start.x);
      assert.ok(confirmed.y < start.y);
      assert.equal(confirmed.aim, 1.25);
      const stopped = { x: confirmed.x, y: confirmed.y };
      guest.send('moves', { revision: initial.revision, commands: [sent] });
      guest.send('moves', { revision: initial.revision - 1, commands: [{ ...sent, seq: sent.seq + 1 }] });
      await delay(180);
      assert.equal(confirmed.movement?.ack, sent.seq);
      assert.deepEqual({ x: confirmed.x, y: confirmed.y }, stopped);
      assert.ok(Math.hypot(motion.pose(confirmed).x - stopped.x, motion.pose(confirmed).y - stopped.y) < 1);
      const now = performance.now() - started + 300;
      const rejected = { ...sent, seq: sent.seq + 1, fire: true };
      assert.ok(shots.predict(confirmed.rifle!, rejected, stopped, now));
      shots.reconcile({ ...confirmed, movement: { ...confirmed.movement!, ack: rejected.seq } },
        confirmed.rifle?.volley, [], new Map(), now + 20);
      assert.equal(shots.visible(now + 40).length, 1);
      assert.equal(shots.visible(now + 100).length, 0);
    } finally {
      clearInterval(tick);
      stopSnapshots();
      await Promise.all(inFlight);
    }

    const visited = new Set<number>();
    const bosses = new Set<string>();
    let visits=0;
    let rewards = 0;
    const stops: number[] = [];

    for (let transition = 0; transition < 100 && !['won', 'defeated'].includes(match.phase); transition++) {
      if (match.phase === 'shop') {
        // The pre-boss shop and post-boss reward share a floor. Wait for the
        // new revision and its unsent selection, even on a delayed socket.
        await waitFor(() => rooms.every(r => {
          const shop = shops.get(r.sessionId);
          return view(r).phase === 'shop' && view(r).revision === match.revision &&
            shop?.floor === view(r).floor && !shop.ready && shop.revision === 0;
        }));
        if (shops.get(host.sessionId)!.stock.reward) rewards++;
        else stops.push(view(host).floor);
        for (const room of rooms) {
          const { stock, run } = shops.get(room.sessionId)!;
          if (room === guest && view(host).floor === 10 && !stock.reward) {
            assert.equal(run.hp, Math.ceil(run.maxHp * 0.2), 'return before shopping without the free heal');
          }
          const first = stock.offers[0];
          const slot = first.kind === 'mod' && attachmentFull(run.modifiers, first.id)
            ? run.modifiers.findIndex(isAttachment) : 0;
          send(room, stock.reward ? { type: 'buy', index: 0, slot } : { type: 'ready' });
        }
        await waitFor(() => match.phase !== 'shop');
        continue;
      }

      const combat = match.combat!;
      if (combat.floor === 2 && !visited.has(2)) {
        const ally = match.players.get(guest.sessionId)!;
        assert.equal(ally.run.hp, Math.ceil(ally.run.maxHp * 0.2));
        assert.equal(ally.rescued, false);
      }
      visited.add(combat.floor);
      if (combat.boss) bosses.add(combat.boss.key);
      const shooter = match.players.get(host.sessionId)!;
      // Accelerate the playthrough through the actual projectile and damage rules.
      shooter.run.items.core = 900;
      shooter.run.items.spring = 40;
      shooter.run.items.plating = 100;
      shooter.run.hp = shooter.run.maxHp = 10000;
      for (let tick = 0; tick < 3000 && match.phase === 'playing'; tick++) {
        const target = combat.enemies.find(enemy => enemy.hp > 0 && !['guard','buried'].includes(enemy.tell??'')) ??
          combat.enemies.find(enemy=>enemy.hp>0);
        if (target) {
          // Chase distant targets. Gravity wells can pull a stationary shooter out of rifle range.
          const dx = target.x - shooter.x, dy = target.y - shooter.y;
          const aim = Math.atan2(dy, dx);
          const advance = Math.hypot(dx, dy) > 125;
          shooter.input = { x: advance ? Math.cos(aim) : 0, y: advance ? Math.sin(aim) : 0,
            aim, fire: true, at: combat.time };
        }
        match.step(1000 / 60);
      }
      assert.notEqual(match.phase, 'playing', `floor ${combat.floor} did not resolve`);
      if (match.phase === 'cleared' && match.entrance >= 0) {
        visits++;
        const kind = match.entrance;
        shooter.x = 327;
        shooter.y = 155;
        shooter.input = { x: 0, y: 0, aim: 0, fire: false, at: combat.time };
        match.step(COMBAT_STEP);
        await waitFor(() => rooms.every((r) => view(r).shrine?.voting));
        for (const room of rooms) room.send('shrine', { revision: match.revision, voting: true, index: 0 });
        await waitFor(() => Object.keys(match.shrine!.answers).length === 2);
        match.step(COMBAT_STEP);
        if (kind !== 2) {
          assert.equal(match.shrine?.voting, false);
          for (const room of rooms) room.send('shrine', { revision: match.revision, voting: false, index: -1 });
          await waitFor(() => Object.keys(match.shrine!.answers).length === 2);
          match.step(COMBAT_STEP);
        }
      } else if (match.phase === 'cleared') {
        // Exercise a downed guest entering both a normal floor and a shop.
        if (combat.floor === 1 || combat.floor === 9) {
          const ally = match.players.get(guest.sessionId)!;
          ally.run.hp = 0;
          ally.rescued = true;
        }
        shooter.x = 240;
        shooter.y = 154;
        shooter.input = { x: 0, y: 1, aim: 0, fire: false, at: combat.time };
        match.step(1000 / 60);
      }
      await delay(5);
    }

    await waitFor(() => rooms.every(r => view(r).phase === 'won'));
    assert.equal(view(host).floor, 60);
    for (const [id, player] of match.players) {
      assert.deepEqual(view(guest).players[id].score, {
        damage: Math.round(player.run.damage), kills: player.run.kills,
        healing: player.run.healing, revives: player.run.revives,
      });
    }
    assert.equal(visits,5);
    assert.equal(rewards, 5);
    assert.deepEqual(stops, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
    assert.deepEqual([...bosses], ['butcher', 'hive', 'warden', 'plague', 'void', 'boss']);
    for (let floor = 1; floor <= 60; floor++)
      assert.ok(visited.has(floor), `missing floor ${floor}`);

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
