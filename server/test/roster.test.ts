import { abilityPreview, preview } from '../../client/src/game/preview';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, COMBAT_STEP, createFighter } from '../../client/src/game/combat';
import { createRun, heroes, gunStats, damageFactor, modLimit, buyModifier } from '../../client/src/game/run';
import { itemIds, items, isCurse } from '../../client/src/game/data/gear';
import { rollStock } from '../../client/src/game/data/stock';
import { applyShopAction } from '../../client/src/game/data/shopActions';
import { portraits, heroPalette, walkingFrame } from '../../client/src/game/art/heroes';

const character = (name: string) => createRun(heroes.findIndex(h => h.name === name));

test('each hero has a complete 16px portrait', () => {
  for (const hero of heroes) {
    const rows = portraits[hero.name];
    assert.equal(rows.length, 16);
    for (const foot of [false, true]) {
      const frame = walkingFrame(rows, foot);
      assert.ok(frame.every(row => row.length === 16));
      assert.deepEqual(frame.slice(0, 13), rows.slice(0, 13));
      assert.notDeepEqual(frame, rows);
    }
    assert.ok(rows.every(row => /[^.]/.test(row)), hero.name);
    for (const row of rows) {
      assert.equal(row.length, 16, hero.name + ' ' + row);
      assert.ok([...row].every(pixel => pixel === '.' || Object.hasOwn(heroPalette, pixel)));
    }
  }
});

test('Engineer can sacrifice a seventh mod to Broken Crown exactly once', () => {
  const r = character('Engineer');
  assert.equal(damageFactor(r), 0.8);
  r.modifiers = ['split', 'bounce', 'rear', 'wide', 'freeze', 'storm'];
  assert.ok(buyModifier('rail', undefined, 0, r));
  const stock = rollStock(r);
  stock.offers[0] = { kind: 'item', id: 'broken', name: 'Broken Crown', cost: 50, tier: 4, desc: '' };
  assert.equal(applyShopAction(r, stock, { type: 'buy', index: 0 }), undefined);
  assert.equal(r.gold, 100);
  assert.ok(applyShopAction(r, stock, { type: 'buy', index: 0, slot: 2 }));
  assert.equal(modLimit(r), 6);
  assert.equal(r.modifiers.length, 6);
  assert.ok(!r.modifiers.includes('rear'));
  assert.equal(itemIds.filter(id => !isCurse(id) && items[id][3] === 4 && r.items[id]).length, 2);
  assert.equal(r.gold, 50);
});

test('Vampire drains actual damage', () => {
  const r = character('Vampire');
  r.hp = 50;
  const p = createFighter(r);
  const c = new Combat(10, () => [p]);
  r.equipped[0] = 'pulse';
  c.cast(p, 0, 0);
  assert.equal(r.hp, 50);
  assert.ok(Math.abs(r.healCredit - 0.675) < 1e-9);
  p.cooldown[0] = 0;
  c.enemies[0].hp = 25;
  c.cast(p, 0, 0);
  assert.equal(r.hp, 51);
  assert.ok(Math.abs(r.healCredit - 0.05) < 1e-9);
});

test('Merchant discounts cards and services, cards only spend gold', () => {
  const r = character('Merchant');
  assert.equal(r.hp, 75);
  const stock = rollStock(r);
  assert.equal(stock.refreshCost, 16);
  for (const offer of stock.offers) if (offer.kind === 'item')
    assert.equal(offer.cost, Math.round(items[offer.id][2] * 0.8));
  r.gold = 36;
  r.hp = 10;
  assert.ok(!buyModifier('wide', undefined, 40, r));
  assert.ok(buyModifier('wide', undefined, 36, r));
  assert.equal(r.hp, 10);
  assert.equal(r.gold, 0);
});

test('Gunslinger and curses modify firing, movement, damage and timed health drain', () => {
  const r = character('Gunslinger');
  assert.equal(damageFactor(r), 0.8);
  assert.equal(gunStats(r).fireDelay, 280 / 1.35);
  r.items = { devil: 1, shackles: 1, magazine: 1 };
  assert.equal(gunStats(r).fireDelay, 140 / 1.35);
  assert.equal(gunStats(r).moveSpeed, 78 * 0.75);
  assert.equal(damageFactor(r), 1.32);
  r.time = 4999;
  const p = createFighter(r);
  p.nextFire = 0;
  p.input = { x: 0, y: 0, aim: 0, fire: true, at: 0 };
  const c = new Combat(10, () => [p]);
  c.step(COMBAT_STEP);
  assert.equal(c.shots[0].power, 0.5);
  assert.equal(r.hp, 99);
  c.boss!.hp = 1;
  r.equipped[0] = 'pulse';
  c.cast(p, 0, 0);
  assert.equal(r.gold, 140);
});

test('Demolitionist shockwave reaches beyond 80 pixels', () => {
  const r = character('Demolitionist');
  r.equipped[0] = 'pulse';
  const p = createFighter(r, 240, 170);
  const c = new Combat(10, () => [p]);
  c.cast(p, 0, 0);
  assert.equal(r.damage, 45);
  assert.ok(gunStats(r).moveSpeed < 78);
});

test('Gambler keeps rolled stats, with a higher rare threshold', t => {
  let roll = 0.75;
  t.mock.method(Math, 'random', () => roll);
  const r = character('Gambler');
  assert.equal(r.hp, 113);
  assert.equal(gunStats(r).damage, 12);
  assert.equal(gunStats(r).moveSpeed, 86);
  // The opening common cutoff is 77 for Gambler and 85 for Knight.
  roll = 0.80;
  assert.ok(rollStock(r).offers.every(o => o.tier === 2));
  assert.ok(rollStock(createRun()).offers.every(o => o.tier === 1));
});

test('character bonuses stack with matching items', () => {
  const doug = character('Doug'), scout = character('Scout'), tank = character('Tank');
  assert.equal(gunStats(doug).rechargePercent, 110);
  assert.equal(gunStats(scout).critPercent, 18);
  assert.equal(gunStats(tank).armor, 2);
  doug.items.clock = scout.items.clover = tank.items.plating = 1;
  assert.equal(gunStats(doug).rechargePercent, 120);
  assert.equal(gunStats(scout).critPercent, 21);
  assert.equal(gunStats(tank).armor, 4);
});

test('ability and lifesteal previews include hero perks and item stacks', () => {
  const vampire = character('Vampire');
  assert.equal(preview('vampire', vampire), 'Lifesteal % 1.5 > 3');
  vampire.items.vampire = 1;
  assert.equal(preview('vampire', vampire), 'Lifesteal % 3 > 4.3');
  const doug = character('Doug');
  assert.equal(abilityPreview('sprint', doug).cooldown, '9.09s cooldown');
  doug.items.clock = doug.items.reactor = 1;
  doug.equipped[0] = 'sprint';
  const player = createFighter(doug);
  new Combat(1, () => [player]).cast(player, 0, 0);
  assert.equal(abilityPreview('sprint', doug).cooldown, (player.cooldown[0] / 1000).toFixed(2) + 's cooldown');
  const demo = character('Demolitionist');
  demo.items.battery = demo.items.reactor = 1;
  assert.match(abilityPreview('pulse', demo).desc, /65 dmg within 120px/);
  assert.match(abilityPreview('dash', demo).desc, /44 base DPS/);
});

test('Fire Dash applies three full seconds of the displayed base DPS', () => {
  const run = character('Doug');
  run.equipped[0] = 'dash';
  run.items.battery = 1;
  const p = createFighter(run);
  const fight = new Combat(10, () => [p]);
  fight.boss!.frozen = Infinity;
  const hp = fight.boss!.hp;
  fight.cast(p, 0, -Math.PI / 2);
  for (let i = 0; i < 182; i++) fight.step(COMBAT_STEP);
  assert.match(abilityPreview('dash', run).desc, /32 base DPS/);
  assert.equal(hp - fight.boss!.hp, 32 * 3);
});

test('First Aid Kit previews and Mend share diminishing healing bonuses', () => {
  const r = character('Doug');
  assert.equal(preview('aid', r), 'Healing % 100 > 115');
  r.items.aid = 1;
  assert.equal(preview('aid', r), 'Healing % 115 > 126.3');
  r.items.aid = 2;
  r.equipped[0] = 'heal';
  r.hp = 10;
  assert.equal(abilityPreview('heal', r).desc, 'Restore 37.9 HP');
  const player = createFighter(r);
  new Combat(31, () => [player]).cast(player, 0, 0);
  assert.equal(r.hp, 47);
  assert.equal(r.healCredit, .875);
});
