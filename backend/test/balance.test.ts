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
    assert.ok(fight.time > 29000 && fight.time < 30000);
    assert.equal(shooter.run.kills, plan.size);
    for (const p of players)
      assert.equal(p.run.gold, 100 + plan.gold + (p === shooter ? Math.floor(plan.gold / 5) : 0));
    const boss = new Combat(60, () => players).boss!;
    assert.equal(boss.hp, size * finalBoss.hp);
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
  assert.equal(stock.refreshCost, 30);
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

test('denser waves keep their original spawn windows', () => {
  for (const [floor, party, size, duration] of [
    [1, 1, 29, 29200], [1, 4, 75, 29200],
    [19, 1, 39, 32800], [19, 4, 102, 32800],
    [21, 1, 35, 33200], [21, 4, 92, 33200], [59, 4, 142, 40800],
  ]) {
    const plan = wavePlan(floor, party);
    assert.equal(plan.size, size);
    assert.equal(Math.round(plan.interval * (size - 1)), duration);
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
