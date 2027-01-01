import { portalWinner, themeFloor } from '../../client/src/game/route';
import { guardians } from '../../client/src/game/data/minibosses';
import { SECRET_START_MS } from '../../client/src/game/secrets';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';
import { matchMaker, Server, WebSocketTransport } from 'colyseus';
import { Client as GameClient, type Room } from '@colyseus/sdk';
import type { AddressInfo } from 'node:net';
import type { CampaignState, ShopView } from '../../client/src/game/campaign';
import type { ShopAction } from '../../client/src/game/data/shopActions';
import { attachmentFull, isAttachment } from '../../client/src/game/data/modifiers';
import { CoopRoom } from '../coopRoom';
import { COMBAT_STEP, type Combat, type Fighter, type MoveCommand } from '../../client/src/game/combat';
import { placeTag, type Tag } from '../../client/src/game/ui/tracking';
import { CoopMotion } from '../../client/src/game/coopMotion';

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
    room.onMessage('merchant', offer => assert.ok(offer === null || offer.name.length));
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
    let guest = add(await sdk.joinById<CampaignState>(host.roomId,{progress:{floor:60}}));
    const authority = matchMaker.getLocalRoomById(host.roomId) as CoopRoom;
    const match = authority as unknown as MatchInternals;
    authority.setSimulationInterval();
    guest.send('hero', 8);
    await waitFor(() => view(host)?.players[guest.sessionId]?.hero === 8);
    host.send('lobbyReady', true);
    guest.send('lobbyReady', true);
    await waitFor(() => Object.values(view(host).players).every(p => p.lobbyStatus === 'ready'));
    guest.send('weapon', 'spear');
    await waitFor(() => view(host).players[guest.sessionId].weapon === 'spear');
    assert.equal(view(host).players[guest.sessionId].lobbyStatus, 'choosing');
    guest.send('weapon', '__proto__');
    guest.send('weapon', ['rifle']);
    guest.send('lobbyReady', true);
    await waitFor(() => view(host).players[guest.sessionId].lobbyStatus === 'ready');
    assert.equal(view(host).players[guest.sessionId].loadout?.weapon, 'spear');
    guest.send('lobbyReady', false);
    await waitFor(() => view(host).players[guest.sessionId].lobbyStatus === 'choosing');
    host.send('start');
    await delay(30);
    assert.equal(match.phase, 'lobby');
    guest.send('lobbyReady', true);
    guest.send('hero', 2);
    await waitFor(() => view(host)?.players[guest.sessionId]?.hero === 2);
    assert.equal(view(host).players[guest.sessionId].lobbyStatus, 'choosing');
    guest.send('lobbyReady', true);
    await waitFor(() => view(host).players[guest.sessionId].lobbyStatus === 'ready');
    guest.send('start');
    await delay(20);
    assert.equal(match.phase, 'lobby');
    host.send('start');
    await waitFor(() => rooms.every(r => shops.get(r.sessionId)?.floor === 0));
    const bazaar = shops.get(host.sessionId)!;
    assert.equal(shops.get(guest.sessionId)!.run.weapon, 'spear');
    assert.equal(bazaar.run.weapon ?? 'rifle', 'rifle');
    guest.send('weapon', 'sniper');
    const index = bazaar.stock.offers.findIndex(offer => offer.cost <= bazaar.run.gold);
    assert.notEqual(index, -1);
    // A client can choose only an index and slot. Server stock owns price,
    // equipment and whether a run is eligible for normal progression.
    send(host, { type: 'buy', index, slot: 0, cost: -100, testing: true, items: { piggyBank: 100 } } as ShopAction);
    await waitFor(() => shops.get(host.sessionId)?.sold.includes(index) === true);
    assert.equal(match.players.get(host.sessionId)!.run.testing, false);
    assert.ok((match.players.get(host.sessionId)!.run.items.piggyBank ?? 0) <= 1);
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
    await waitFor(() => shops.get(guest.sessionId)?.waiting === 1);
    assert.deepEqual(shops.get(guest.sessionId)!.team?.map(player => player.ready), [true, false]);
    assert.equal(match.phase, 'shop');
    const ready = shops.get(host.sessionId)!;
    const undoReady = { phase: view(host).revision, revision: ready.revision };
    host.send('unready', undoReady);
    await waitFor(() => !shops.get(host.sessionId)?.ready && shops.get(guest.sessionId)?.waiting === 2);
    const resumed = shops.get(host.sessionId)!;
    assert.deepEqual(resumed.sold, ready.sold);
    assert.deepEqual(resumed.stock, ready.stock);
    assert.deepEqual(resumed.run, ready.run);
    const saver = match.players.get(guest.sessionId)!.run;
    saver.items.piggyBank = 2;
    send(guest, { type: 'equip', id: 'heal', slot: 0 });
    send(guest, { type: 'ready' });
    await waitFor(() => shops.get(guest.sessionId)?.ready === true);
    assert.deepEqual(saver.equipped, [null, null]);
    assert.equal(saver.gold, 100);
    guest.send('unready', { phase: view(guest).revision, revision: shops.get(guest.sessionId)!.revision });
    await waitFor(() => !shops.get(guest.sessionId)?.ready);
    send(host, { type: 'ready' });
    await waitFor(() => shops.get(host.sessionId)?.ready === true);
    host.send('unready', undoReady); // Stale click must not undo the second confirmation.
    send(guest, { type: 'ready' });
    await waitFor(() => view(host).floor === 1 && view(host).phase === 'playing');
    assert.equal(saver.gold, 108);
    assert.equal(saver.weapon, 'spear');
    assert.equal(saver.earned, 8);
    delete saver.items.piggyBank;
    await assert.rejects(sdk.joinById(host.roomId));
    const hostFighter = match.players.get(host.sessionId)!;
    const hostX = hostFighter.x;
    host.send('input', { revision: match.revision, x: 1, y: 0, aim: 0, fire: false });
    await waitFor(() => hostFighter.input?.x === 1);
    match.step(COMBAT_STEP);
    assert.ok(hostFighter.x > hostX);
    host.send('blur', match.revision);
    await waitFor(() => hostFighter.input === undefined);

    // Delay the input and snapshot paths independently over the live Colyseus connection.
    const motion = new CoopMotion();
    const initial = view(guest);
    assert.equal(initial.waveSeconds, 30);
    assert.equal(view(host).waveSeconds, initial.waveSeconds);
    const start = initial.players[guest.sessionId];
    assert.ok(Math.abs(start.x - initial.players[host.sessionId].x) >= 32);
    assert.ok(start.movement);
    let confirmed = start;
    let sent: MoveCommand | undefined;
    const inFlight: Promise<unknown>[] = [];
    const stopSnapshots = guest.onMessage('snapshot', (state: CampaignState) => {
      if (state.revision !== initial.revision) return;
      inFlight.push(delay(75).then(() => {
        confirmed = state.players[guest.sessionId];
        motion.reconcile(confirmed);
      }));
    });
    const tick = setInterval(() => match.step(COMBAT_STEP), COMBAT_STEP);
    try {
      for (let frame = 0; frame < 24; frame++) {
        const commands = motion.advance(confirmed, { x: frame < 14 ? 1 : -1, y: -1, aim: 1.25, fire: false }, COMBAT_STEP);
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
    } finally {
      clearInterval(tick);
      stopSnapshots();
      await Promise.all(inFlight);
    }

    const visited = new Set<number>();
    const bosses = new Set<string>();
    let visits=0;
    let rewards = 0;
    let decisions = 0;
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
          // Check the revive before a level choice can change maximum and current HP.
          const entry = shops.get(room.sessionId)!;
          assert.ok(entry.team?.every(member=>Array.isArray(member.build.modifiers) && member.build.items));
          if (view(host).floor === 10 && !entry.stock.reward) {
            if (room === host) assert.equal(entry.run.hp, 40, 'entering a shop grants no healing');
            else assert.equal(entry.run.hp, Math.ceil(entry.run.maxHp * 0.2), 'downed teammates still return');
          }
          while (shops.get(room.sessionId)!.run.choices) {
            const rev = shops.get(room.sessionId)!.revision;
            send(room, {type:'level', index:0});
            await waitFor(() => shops.get(room.sessionId)!.revision > rev);
          }
          if(view(host).floor===30 && entry.stock.reward){
            const rev=shops.get(room.sessionId)!.revision;
            send(room,{type:'evolve',index:room===host?0:1});
            await waitFor(()=>shops.get(room.sessionId)!.revision>rev);
            assert.ok(shops.get(room.sessionId)!.run.evolution);
          }
          const { stock, run } = shops.get(room.sessionId)!;

          const first = stock.offers[0];
          const slot = first.kind === 'mod' && attachmentFull(run.modifiers, first.id)
            ? run.modifiers.findIndex(isAttachment) : 0;
          send(room, stock.reward ? { type: 'buy', index: 0, slot } : { type: 'ready' });
          if (stock.reward && room === host) {
            await waitFor(() => !!shops.get(host.sessionId)?.ready);
            host.send('unready', { phase: match.revision, revision: shops.get(host.sessionId)!.revision });
          }
        }
        await waitFor(() => match.phase !== 'shop');
        continue;
      }

      if (match.phase === 'portal') {
        const revision = match.revision;
        await waitFor(() => rooms.every(r => view(r).phase === 'portal' && view(r).revision === revision));
        const state = view(host);
        const {options} = state.portal!;
        assert.equal(new Set(options).size,2);
        assert.ok(options.every(id=>!state.visited?.includes(id)));
        assert.equal(state.floor,++decisions*10);
        assert.deepEqual(view(guest).portal!.options,options);
        const route = match.players.get(host.sessionId)!.run.route!;
        const original = structuredClone(route);
        const votes = [[0,1],[-1,1],[0],[]][decisions-1];
        if (decisions===1) {
          guest.send('portal',{revision,index:1});
          await waitFor(()=>view(host).portal?.votes[guest.sessionId]===1);
          const token=guest.reconnectionToken, id=guest.sessionId;
          guest.reconnection.enabled=false;
          guest.connection.close();
          await waitFor(()=>view(host).players[id].connected===false);
          match.step(1200);
          rooms.splice(rooms.indexOf(guest),1);
          snapshots.delete(id);
          guest=add(await sdk.reconnect<CampaignState>(token));
          await waitFor(()=>view(guest)?.phase==='portal' && !!view(guest).players[id]?.connected);
          assert.equal(guest.sessionId,id);
          assert.equal(view(guest).portal!.seconds,11);
          assert.equal(view(guest).portal!.votes[id],1);
          assert.deepEqual(view(guest).portal!.options,options);
        }
        host.send('portal',{revision:revision-1,index:1});
        host.send('portal',{revision,index:2});
        host.send('portal',{revision,index:'0'});
        for (const [i,index] of votes.entries()) {
          rooms[i].send('portal',{revision,index});
          rooms[i].send('portal',{revision,index:1-index});
        }
        host.send('snapshot');
        await waitFor(()=>votes.every((v,i)=>view(host).portal?.votes[rooms[i].sessionId]===v));
        assert.deepEqual(route,original);
        match.step(votes.length<2?12010:COMBAT_STEP);
        const winner=portalWinner(route,votes);
        await waitFor(()=>rooms.every(r=>view(r).portal?.winner===winner));
        match.step(805);
        await waitFor(()=>rooms.every(r=>view(r).phase==='playing' && view(r).floor===state.floor+1));
        for (const [id,player] of match.players) {
          assert.equal(player.run.route!.visited.at(-1),options[winner]);
          assert.deepEqual(player.run.route!.visited,view(host).visited,id);
          assert.equal(themeFloor(player.run),view(guest).theme);
        }
        continue;
      }

      const combat = match.combat!;
      if (combat.floor === 2 && !visited.has(2)) {
        const ally = match.players.get(guest.sessionId)!;
        assert.equal(ally.run.hp, Math.ceil(ally.run.maxHp * 0.2));
        assert.equal(ally.rescued, false);
      }
      if (combat.floor === 6 && visits === 2) {
        await waitFor(() => rooms.every(r => view(r).ambush && view(r).waveSeconds === 20));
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
      if (match.phase === 'cleared') {
        if (match.shrine?.kind === 2 && match.shrine.resolved) {
          await waitFor(() => rooms.every(r => !!view(r).shrine?.ack));
          for (const r of rooms) {
            const reward = view(r).shrine!.answers[r.sessionId];
            assert.ok(typeof reward === 'object' && reward.tier === 4 && reward.effect && reward.title);
            r.send('rewardReady', match.revision);
          }
          await waitFor(() => match.shrine?.ack?.length === 2);
          match.step(COMBAT_STEP);
          assert.equal(match.combat?.floor, 7);
          continue;
        }
        // Force both room types so socket coverage is independent of the room ID.
        match.entrance = combat.floor === 4 ? 5 : combat.floor === 6 && visits === 1 ? 2 : combat.floor===7 ? 30 : combat.floor===8 ? 27 : combat.floor===12 ? 31 : combat.floor===18 ? 8 : -1;
        if (combat.floor === 9) shooter.run.hp = 40;
        // Exercise a downed guest entering both a normal floor and a shop.
        if (combat.floor === 1 || combat.floor === 9) {
          const ally = match.players.get(guest.sessionId)!;
          ally.run.hp = 0;
          ally.rescued = true;
        }
        shooter.x = 240;
        shooter.y = 154;
        shooter.input = { x: 0, y: 1, aim: 0, fire: false, at: combat.time };
        const kind = match.entrance;
        if (kind === 30 || combat.floor === 2) {
          shooter.x = 100;
          const revision = match.revision;
          host.send('takeStairs', revision);
          guest.send('takeStairs', revision);
          await waitFor(() => !!match.shrine || match.revision !== revision);
          if (combat.floor === 2) assert.equal(match.combat?.floor, 3);
        } else match.step(1000 / 60);
        if (kind >= 0) {
          visits++;
          await waitFor(() => rooms.every(r => view(r).shrine?.kind === kind));
          if([8,30,31].includes(kind)){
            match.step(SECRET_START_MS + 50);
            await waitFor(()=>rooms.every(r=>view(r).shrine?.trials?.[r.sessionId]));
            const trials = match.shrine!.trials!;
            const before = rooms.map(r => match.players.get(r.sessionId)!.run.gold);
            const hero = trials[host.sessionId];
            const ally = trials[guest.sessionId];
            host.send('trial',{revision:match.revision,x:100,y:105});
            await waitFor(() => hero.aim.x === 100);
            assert.equal(ally.aim.x,240);
            match.step(3000);
            for (let i = 0; i < hero.duration && !match.shrine!.resolved; i++) {
              // Exercise a moving player alongside a stationary one.
              const goal = hero.tokens.find(token => token.type === 'coin') ?? hero.target;
              hero.aim = {x:goal.x,y:goal.y};
              match.step(50);
            }
            for(const [i,attempt] of [hero,ally].entries()){
              const reward = kind===8 ? (attempt.hp ? -Math.floor(before[i]*.15) : 12) :
                kind===30 ? Math.min(72,8*attempt.score) : 3*attempt.score;
              assert.equal(match.players.get(rooms[i].sessionId)!.run.gold,before[i]+reward);
            }
            assert.ok(hero.score>0);
            assert.equal(Object.keys(match.shrine!.answers).length,2);
            match.step(4600);
            continue;
          }
          for (const room of rooms) {
            const shrine = view(room).shrine!;
            assert.equal(shrine.voting,kind===2 || kind===27);
            const options=shrine.options[room.sessionId];
            assert.equal(options.filter(Boolean).length,1);
            room.send('shrine',{revision:match.revision,voting:shrine.voting,
              index:shrine.voting ? 0 : room===host ? options.findIndex(Boolean) : -1});
          }
          await waitFor(()=>Object.keys(match.shrine!.answers).length===2);
          match.step(COMBAT_STEP);
          if (kind === 5) {
            const reward = match.shrine!.answers[host.sessionId];
            assert.ok(typeof reward === 'object' && reward.kind === 'Ability' && reward.effect);
            match.step(15050);
            assert.equal(match.phase, 'shop');
          }
          if(kind===27) match.step(2600);
        }
      }
      await delay(5);
    }

    await waitFor(() => rooms.every(r => view(r).phase === 'won'));
    assert.equal(view(host).floor, 60);
    for (const [id, player] of match.players) {
      assert.deepEqual(view(guest).players[id].score, {
        taken:player.run.taken,earned:player.run.earned,
        damage: Math.round(player.run.damage), kills: player.run.kills,
        healing: player.run.healing, revives: player.run.revives,
      });
    }
    assert.equal(visits,6);
    assert.equal(rewards, 5);
    assert.deepEqual(stops, [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
    assert.equal(decisions,4);
    const route = view(host).visited!;
    assert.equal(new Set(route).size,5);
    assert.deepEqual([...bosses], [...route.map(id=>guardians[id].key), 'boss']);
    for (let floor = 1; floor <= 60; floor++)
      assert.ok(visited.has(floor), `missing floor ${floor}`);

    host.send("endless", view(host).revision);
    await waitFor(() => view(guest).endlessReady?.includes(host.sessionId) === true);
    assert.equal(view(host).phase, "won");
    guest.send("endless", view(guest).revision);
    await waitFor(() => rooms.every(r => view(r).phase === "playing" && view(r).floor === 61));
    assert.equal(match.combat?.floor, 61);

    const originalLobby = host.roomId;
    const guestHero = view(guest).players[guest.sessionId].hero;
    for (const player of match.players.values()) player.run.hp = 0;
    match.step(COMBAT_STEP);
    await waitFor(() => rooms.every(room => view(room).phase === 'defeated'));
    for (const room of rooms) room.send('rematch');
    await waitFor(() => rooms.every(room => view(room).phase === 'lobby'));
    assert.equal(host.roomId, originalLobby);
    assert.equal(view(host).players[guest.sessionId].weapon, 'spear');
    assert.equal(view(host).players[guest.sessionId].hero, guestHero);
    assert.equal(view(host).players[guest.sessionId].lobbyStatus, 'choosing');

    let chat: { name: string; text: string } | undefined;
    guest.onMessage('chat', message => { chat = message; });
    host.onMessage('chat', () => {});
    host.send('chat', '  Ready for another?  ');
    await waitFor(() => !!chat);
    assert.deepEqual(chat, { name: view(host).players[host.sessionId].name, text: 'Ready for another?' });

    const lobbyHost = add(await sdk.create<CampaignState>('coop'));
    const bazaarHost = add(await sdk.joinById<CampaignState>(lobbyHost.roomId));
    const combatHost = add(await sdk.joinById<CampaignState>(lobbyHost.roomId,{progress:{floor:60}}));
    const survivor = add(await sdk.joinById<CampaignState>(lobbyHost.roomId));
    await waitFor(() => Object.keys(view(lobbyHost)?.players ?? {}).length === 4);
    combatHost.send('weapon', 'hammer');
    survivor.send('weapon', 'shotgun');
    await waitFor(() => view(lobbyHost).players[survivor.sessionId].weapon === 'shotgun' &&
      view(lobbyHost).players[combatHost.sessionId].weapon === 'hammer');
    await assert.rejects(sdk.joinById(lobbyHost.roomId));
    await lobbyHost.leave();
    await waitFor(() => view(bazaarHost)?.host === bazaarHost.sessionId);
    assert.equal(view(bazaarHost).phase, 'lobby');

    for (const room of [bazaarHost, combatHost, survivor]) room.send('lobbyReady', true);
    await waitFor(() => Object.values(view(bazaarHost).players).every(p => p.lobbyStatus === 'ready'));
    bazaarHost.send('start');
    await waitFor(() => view(survivor)?.phase === 'shop');
    const shopRevision = view(survivor).revision;
    await bazaarHost.leave();
    await waitFor(() => [combatHost, survivor].every(room => view(room).host === combatHost.sessionId));
    assert.equal(view(survivor).revision, shopRevision);
    assert.equal(view(survivor).phase, 'shop');

    const secondAuthority = matchMaker.getLocalRoomById(survivor.roomId) as CoopRoom;
    const secondMatch = secondAuthority as unknown as MatchInternals;
    const reserve = secondAuthority.allowReconnection.bind(secondAuthority);
    let expire: (() => void) | undefined;
    secondAuthority.allowReconnection = (client, seconds) => {
      assert.equal(seconds, 30);
      const reservation = reserve(client, seconds);
      // Trigger the same expiry as Colyseus' timer without making the suite wait 30 seconds.
      expire = () => reservation.reject(false);
      return reservation;
    };
    async function drop(room: Room<CampaignState>) {
      expire = undefined;
      room.reconnection.enabled = false;
      room.connection.close();
      await waitFor(() => !!expire && secondMatch.players.get(room.sessionId)?.connected === false);
      assert.equal(view(survivor).host, room.sessionId);
    }

    const token = combatHost.reconnectionToken;
    await drop(combatHost);
    const reconnected = add(await sdk.reconnect<CampaignState>(token));
    assert.equal(reconnected.sessionId, combatHost.sessionId);
    await waitFor(() => view(reconnected)?.host === reconnected.sessionId && shops.get(reconnected.sessionId)?.floor === 0);
    assert.equal(shops.get(reconnected.sessionId)!.run.weapon, 'hammer');
    assert.equal(view(reconnected).players[survivor.sessionId].weapon, 'shotgun');
    for (const room of [reconnected, survivor]) send(room, { type: 'ready' });
    await waitFor(() => view(survivor).phase === 'playing' && view(survivor).floor === 1);
    const combat = secondMatch.combat;
    const floorRevision = view(survivor).revision;
    // Losing the last survivor pauses a live wave only through the reservation.
    secondAuthority.setSimulationInterval();
    const remaining = secondMatch.players.get(survivor.sessionId)!;
    remaining.run.hp = 0;
    const nextToken = reconnected.reconnectionToken;
    await drop(reconnected);
    await waitFor(() => view(survivor).partyState === 'reconnecting');
    const frozen = combat!.time;
    secondMatch.step(1000);
    assert.equal(combat!.time, frozen);
    const back = add(await sdk.reconnect<CampaignState>(nextToken));
    await waitFor(() => view(survivor).players[back.sessionId].connected === true && !view(survivor).partyState);
    secondMatch.step(COMBAT_STEP);
    assert.ok(combat!.time > frozen);
    remaining.run.hp = remaining.run.maxHp;
    secondAuthority.setSimulationInterval(() => secondMatch.step(COMBAT_STEP), COMBAT_STEP);
    await drop(back);
    expire!();
    await waitFor(() => view(survivor).host === survivor.sessionId && !view(survivor).players[reconnected.sessionId]);
    assert.equal(view(survivor).revision, floorRevision);
    assert.equal(view(survivor).floor, 1);
    assert.equal(secondMatch.combat, combat);
    survivor.send('moves', { revision: floorRevision, commands: [{ seq: 1, x: 1, y: 0, aim: 0, fire: false }] });
    await waitFor(() => view(survivor).players[survivor.sessionId].movement?.ack === 1);
    assert.equal(view(survivor).phase, 'playing');
    secondMatch.players.get(survivor.sessionId)!.run.hp = 0;
    await waitFor(() => view(survivor).phase === 'defeated');
    await survivor.leave();
    await waitFor(() => !matchMaker.getLocalRoomById(survivor.roomId));
  } finally {
    await Promise.all(rooms.filter(room => room.connection.isOpen).map(room => room.leave()));
    await server.gracefullyShutdown(false);
  }
});

test('four stacked names stay separate from each other and both HUD strips', () => {
  const camera = { scrollX:-80, scrollY:33 };
  for (const x of [-78, 160, 395]) for (const y of [54, 168, 280]) {
    const tags: Tag[] = [];
    for (const width of [18, 70, 23, 64]) {
      const tag = placeTag({x,y}, width, camera, tags);
      assert.ok(tag.x - tag.half >= -80 && tag.x + tag.half <= 400);
      assert.ok(tag.y >= 54 && tag.y <= 276);
      assert.ok(tags.every(t => t === tag || Math.abs(t.y - tag.y) >= 18));
    }
    assert.equal(tags.length, 4);
  }
});
