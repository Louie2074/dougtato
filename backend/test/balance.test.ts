import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, COMBAT_STEP, createFighter } from '../../frontend/src/game/combat';
import { wavePlan } from '../../frontend/src/game/data/enemies';
import { floorKind, shopBefore } from '../../frontend/src/game/data/floors';
import { finalBoss } from '../../frontend/src/game/data/minibosses';
import { MODIFIER_BY_ID } from '../../frontend/src/game/data/modifiers';
import { applyShopAction } from '../../frontend/src/game/data/shopActions';
import { rollStock } from '../../frontend/src/game/data/stock';
import { createRun } from '../../frontend/src/game/run';

test('party size increases pressure while keeping spawn duration and income stable', () => {
  for (let floor = 1; floor < 60; floor++) {
    if (floorKind(floor) !== 'combat') continue;
    const solo = wavePlan(floor, 1);
    for (const count of [2, 3, 4]) {
      const plan = wavePlan(floor, count);
      assert.equal(plan.gold, solo.gold);
      assert.ok(plan.size * plan.hp >= solo.size * count * 0.89);
      assert.ok(Math.abs(plan.interval * (plan.size - 1) - solo.interval * (solo.size - 1)) < 1e-6);
    }
  }
});

test('fast clears still face a full wave and every player earns the same base payout', () => {
  for (const size of [1, 2, 3, 4]) {
    const players = Array.from({ length: size }, () => createFighter(createRun()));
    const fight = new Combat(1, () => players);
    // Isolate wave timing and payouts from fire targeting the stationary test party.
    for (const player of players) player.invuln = Infinity;
    const plan = wavePlan(1, size);
    const shooter = players[0];
    shooter.run.items.idol = 1;
    assert.equal(fight.remaining, plan.size);
    while (fight.time < 31000) {
      for (const enemy of fight.enemies) {
        fight.shots.push({ id: 999, key: 'bullet', x: enemy.x, y: enemy.y, angle: 0, speed: 0,
          damage: 999, player: shooter, pierce: 1, expires: Infinity });
      }
      if (fight.step(COMBAT_STEP) === 'cleared') break;
    }
    assert.equal(fight.remaining, 0);
    assert.ok(Math.abs(fight.time - plan.duration) < 0.001);
    assert.equal(shooter.run.kills, plan.size);
    for (const p of players)
      assert.equal(p.run.gold, 100 + plan.gold + (p === shooter ? Math.floor(plan.gold / 5) : 0));
    const boss = new Combat(60, () => players).boss!;
    assert.equal(boss.hp, Math.round(finalBoss.hp * [1, 2.15, 3.6, 5][size - 1]));
    assert.equal(boss.def.hp, boss.hp);
  }
});

test('locked prices survive district changes and mod charges match the card', t => {
  t.mock.method(Math, 'random', () => 0.2);
  const run = createRun();
  run.gold = 1000;
  run.floor = 54;
  const stock = rollStock(run);
  const index = stock.offers.findIndex(o => o.kind === 'mod');
  const offer = stock.offers[index];
  assert.ok(offer.kind === 'mod');
  assert.equal(offer.cost, Math.round(MODIFIER_BY_ID[offer.id].cost * 1.5));
  assert.ok(applyShopAction(run, stock, { type: 'buy', index }));
  assert.equal(run.gold, 1000 - offer.cost);
  assert.equal(stock.refreshCost, 35);
  assert.ok(rollStock(run, 0, true).offers.every(o => o.cost === 0));
  const early = createRun();
  const held = rollStock(early);
  applyShopAction(early, held, { type: 'lock', index: 0 });
  early.floor = 54;
  assert.equal(rollStock(early).offers[0].cost, held.offers[0].cost);
});

test('the midpoint and boss shops stay on the same floors', () => {
  const floors = Array.from({ length: 60 }, (_, i) => i + 1);
  assert.deepEqual(floors.filter(shopBefore), [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60]);
});

test('all party sizes get the same 32:18 of survival with increasing pressure', () => {
  for (const party of [1, 2, 3, 4]) {
    let total = 0;
    for (let floor = 1; floor < 60; floor++) {
      if (floorKind(floor) !== 'combat') continue;
      const plan = wavePlan(floor, party);
      assert.ok(plan.duration >= 30000 && plan.duration <= 42000);
      assert.ok(Math.abs(plan.interval * (plan.size - 1) + 1800 - plan.duration) < 0.01);
      total += plan.duration;
    }
    assert.equal(total, 1938000);
  }
  assert.deepEqual([1, 19, 21, 59].map(f => wavePlan(f, 1).size), [30, 41, 40, 63]);
  assert.deepEqual([1, 19, 21, 59].map(f => wavePlan(f, 4).size), [77, 106, 103, 168]);
});

test('one survivor can clear a crowded dungeon without killing or collecting full gold', () => {
  for (const size of [1, 2, 3, 4]) {
    const party = Array.from({length: size}, () => createFighter(createRun()));
    const fight = new Combat(26, () => party);
    const plan = wavePlan(26, size);
    party[0].run.hp = 1;
    party[0].invuln = Infinity;
    for (const p of party.slice(1)) { p.run.hp = 0; p.x = 35; }
    fight.time = plan.duration - 1200;
    fight['spawn']('shambler', {x:30,y:100}, true);
    assert.equal(fight.waveSeconds, 2);
    assert.equal(fight.step(1199), 'playing');
    assert.equal(fight.waveSeconds, 1);
    assert.ok(fight.enemies.length && fight.patches.length);
    assert.equal(fight.step(1), 'cleared');
    assert.equal(fight.waveSeconds, 0);
    assert.equal(fight.entities().length, 0);
    assert.equal(fight.step(COMBAT_STEP), 'cleared');
    for (const p of party) {
      assert.equal(p.run.kills, 0);
      assert.equal(p.run.gold, 100 + plan.survivalGold);
    }
    assert.ok(party[0].run.flags.includes('close'));
  }
});

test('empty arenas cannot end early and a lethal last hit beats the timer', () => {
  const player = createFighter(createRun());
  const fight = new Combat(1, () => [player]);
  fight['pending'] = 0;
  assert.equal(fight.step(1000), 'playing');
  fight.time = 29999;
  player.run.hp = 1;
  fight.shots.push({ id:999, x:player.x, y:player.y, key:'ebullet', angle:0, speed:0,
    damage:10, pierce:1, expires:Infinity });
  assert.equal(fight.step(1), 'defeated');
  assert.equal(player.run.gold, 100);
});

test('secret ambushes award no wave gold, cleared saves cannot pay twice and bosses never time out', () => {
  const p = createFighter(createRun());
  const ambush = new Combat(48, () => [p], true);
  assert.equal(ambush.waveSeconds, 12);
  ambush.time = 11999;
  assert.equal(ambush.step(1), 'cleared');
  const restored = new Combat(1, () => [p]);
  restored.clearWave();
  assert.equal(restored.waveSeconds, 0);
  assert.equal(restored.step(30000), 'cleared');
  assert.equal(p.run.gold, 100);
  for (const floor of [10,20,30,40,50,60]) {
    const boss = new Combat(floor, () => [p]);
    boss.time = 120000;
    assert.equal(boss.waveSeconds, undefined);
    assert.equal(boss.step(COMBAT_STEP), 'playing');
  }
});

test('regular shops offer at most one mod, with lower odds on a full rifle', t => {
  let roll = 0.75;
  t.mock.method(Math, 'random', () => roll);
  const run = createRun();
  const mods = () => rollStock(run).offers.filter(o => o.kind === 'mod');
  assert.equal(mods().length, 0);
  roll = 0.74;
  assert.equal(mods().length, 1);
  run.modifiers = ['rear', 'burst', 'wide', 'bounce', 'explode', 'poison'];
  roll = 0.4;
  assert.equal(mods().length, 0);
  roll = 0.39;
  const held = mods()[0];
  assert.ok(held);
  run.locks[0] = held;
  assert.deepEqual(mods(), [held]);
  assert.equal(rollStock(run).offers.length, 4);
});

test('boss clears fully heal solo players and downed teammates before rewards or victory', () => {
  for (const floor of [10, 20, 30, 40, 50, 60]) {
    const hero = createFighter(createRun(4), 240, 120);
    const ally = createFighter(createRun(2));
    const party = floor === 10 ? [hero] : [hero, ally];
    hero.run.hp = 12;
    ally.run.hp = 0;
    const combat = new Combat(floor, () => party);
    combat.boss!.hp = 1;
    hero.run.equipped[0] = 'pulse';
    combat.cast(hero, 0, 0);
    assert.equal(combat.step(COMBAT_STEP), floor === 60 ? 'won' : 'cleared');
    for (const player of party) assert.equal(player.run.hp, player.run.maxHp);
  }
});

test('Golden Shackles carries fractional payouts across small kills and stacks with Penny', () => {
  const player = createFighter(createRun());
  const run = player.run;
  const start = run.gold;
  const fight = new Combat(1, () => [player]);
  run.items.shackles = 1;
  for (let i = 0; i < 5; i++) fight['pay'](1);
  assert.equal(run.gold, start + 8);
  run.items.penny = 1;
  for (let i = 0; i < 25; i++) fight['pay'](1);
  assert.equal(run.gold, start + 50);
  assert.equal(run.earned, 50);
  assert.equal(run.idolCredit, 0);
});
