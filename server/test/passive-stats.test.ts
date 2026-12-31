import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, createFighter } from '../../client/src/game/combat';
import { abilityIds, itemIds, items } from '../../client/src/game/data/gear';
import { applyShopAction, stampRefund } from '../../client/src/game/data/shopActions';
import { itemOffer, rollStock } from '../../client/src/game/data/stock';
import { abilityPreview, itemDiff, preview } from '../../client/src/game/preview';
import { abilityPower, badgeDamagePercent, createRun, damageFactor, gunStats, healingFactor, healPlayer, refreshMaxHp } from '../../client/src/game/run';
import { goldPercent, lifetime, luck, reach, regen, rifle } from '../../client/src/game/stats';

test('movement, armor, pickups and fire rate use the resulting stats in order', () => {
  const r = createRun();
  r.items = { hollowBones: 1, leadBoots: 1, lodestone: 1, windSail: 1, flywheel: 1 };
  refreshMaxHp(r);
  assert.equal(r.maxHp, 90);
  assert.equal(r.hp, 90);
  assert.equal(gunStats(r).armor, 3);
  assert.equal(reach(r), 145);
  assert.equal(gunStats(r).moveSpeed, (78 + 22 + 14) * .9);
  assert.equal(gunStats(r).fireDelay, 280 / 1.06);
  r.items = { plating: 8, lodestone: 2, horse: 3, windSail: 2, boots: 8, flywheel: 2 };
  assert.equal(reach(r), 430);
  assert.equal(gunStats(r).moveSpeed, 78 + 60 + 144);
  assert.equal(gunStats(r).fireDelay, 280 / 1.24);
  r.items = { hollowBones: 100, leadBoots: 100, heavyTrigger: 100, tunnelVision: 100 };
  refreshMaxHp(r);
  assert.equal(r.hp, 1);
  assert.equal(gunStats(r).moveSpeed, (78 + 2200) * .4);
  assert.equal(gunStats(r).fireDelay, 700);
  assert.equal(lifetime(r), 720);
});

test('rifle tradeoffs change actual incoming hits and outgoing critical power', () => {
  const run = createRun();
  run.items = { unstableReactor: 1, heavyTrigger: 1, tunnelVision: 1 };
  const p = createFighter(run);
  const combat = new Combat(1, () => [p]);
  p.invuln = 0;
  combat['hurt'](p, 20);
  assert.equal(run.hp, 77);
  assert.equal(rifle(run).hit, 19);
  assert.equal(rifle(run).critical, Math.round(15 * 2.75 * 1.28));
  assert.equal(lifetime(run), 1440);
  assert.equal(gunStats(run).fireDelay, 280 / .88);
  run.evolution = 'Deadeye';
  assert.equal(rifle(run).critical, Math.round(15 * 3.75 * 1.28));
});

test('low-health items honor thresholds, boss recovery and existing shields', () => {
  const r = createRun();
  r.items = { starvingHeart: 1, secondWind: 2, ironRoot: 1 };
  r.hp = 50;
  assert.equal(damageFactor(r), 1);
  r.hp = 30;
  assert.equal(damageFactor(r), 1.45);
  assert.equal(regen(r), 2);
  r.hp--;
  assert.equal(regen(r), 14);
  assert.equal(gunStats(r).moveSpeed, 102);
  healPlayer(10, r);
  assert.equal(r.hp, 37);
  r.items = { starvingHeart: 100, ironRoot: 2, heart: 3 };
  refreshMaxHp(r);
  assert.equal(healingFactor(r), .2);
  assert.equal(regen(r), 18);
  r.hp = 1;
  r.hexes = [{ k: 10, start: 0, end: 10 }];
  healPlayer(r.maxHp, r, 'Boss clear');
  assert.equal(r.hp, r.maxHp);
  r.evolution = 'Blood Lord';
  r.shield = 100;
  healPlayer(20, r);
  assert.equal(r.shield, 100);
});

test('spell power counts learned skills and recharge counts only active mods', () => {
  const r = createRun();
  r.items = { spellInk: 2, tuningFork: 2 };
  assert.equal(abilityPower(r), 0);
  assert.equal(abilityPreview('pulse', r).desc, 'Base 53 dmg within 80px');
  assert.deepEqual(r.abilities, []);
  r.abilities = [...abilityIds];
  r.modifiers = ['split', 'bounce', 'rear', 'wide', 'freeze', 'storm', 'rail'];
  assert.equal(abilityPower(r), 40);
  assert.equal(gunStats(r).rechargePercent, 170);
  r.modifiers.pop();
  r.hexes = [{ k: 11, start: 0, end: 1, mod: 'wide' }];
  assert.equal(gunStats(r).rechargePercent, 160);
});

test('luck and enemy gold use opposite limits, badges count distinct owned commons', () => {
  const r = createRun();
  r.items = { brokenCompass: 1, starChart: 1, collectorsBadge: 2, coin: 0, boots: 3 };
  assert.equal(luck(r), 12);
  assert.equal(goldPercent(r), 92);
  assert.equal(gunStats(r).critPercent, 14);
  assert.equal(badgeDamagePercent(r), 4);
  assert.equal(damageFactor(r), 1.04);
  r.items.brokenCompass = 100;
  assert.equal(luck(r), 100);
  assert.equal(goldPercent(r), 40);
  assert.equal(gunStats(r).critPercent, 30);
  for (const id of itemIds) if (items[id][3] === 1) r.items[id] = 1;
  assert.equal(badgeDamagePercent(r), 30);
});

test('shop comparisons preview costs, penalties, proc odds and caps without mutating the run', () => {
  const r = createRun();
  r.items = { crown: 1, bargainBin: 1, flashFreeze: 3, treasureMap: 4, ricochetCoin: 1 };
  const before = structuredClone(r);
  for (const id of ['leadBoots', 'hollowBones', 'unstableReactor', 'heavyTrigger', 'tunnelVision', 'brokenCompass', 'starvingHeart'] as const)
    assert.ok(itemDiff(id, r, 0).some(change => change.loss), id);
  assert.ok(itemDiff('unstableReactor', r, 0).some(d => d.loss && d.text === 'Taken % 100 → 115'));
  assert.equal(preview('heavyTrigger', r, 100), 'Hit 11 > 15');
  assert.equal(preview('bargainBin', r), 'Chance % 20 > 36');
  assert.equal(preview('ricochetCoin', r), 'Chance % 25 > 43.8');
  assert.equal(preview('flashFreeze', r), 'Freeze capped');
  assert.equal(preview('treasureMap', r), 'Loot capped');
  assert.deepEqual(r, before);
});

test('a third-card Trading Stamp refunds itself and previews the same Crown damage as buying', () => {
  const r = createRun();
  r.items = { crown: 1, core: 9 };
  const stock = rollStock(r);
  stock.offers = [itemOffer('coin'), itemOffer('magnet'), itemOffer('tradingStamp')];
  for (const index of [0, 1]) assert.ok(applyShopAction(r, stock, { type: 'buy', index }));
  r.gold = 100;
  const card = stock.offers[2];
  const refund = stampRefund(r, stock, card);
  assert.equal(refund, 6);
  const diff = itemDiff('tradingStamp', r, card.cost - refund);
  const before = rifle(r).hit;
  assert.ok(applyShopAction(r, stock, { type: 'buy', index: 2 }));
  assert.equal(r.gold, 74);
  assert.ok(diff.some(row => row.text === 'Damage ' + before + ' → ' + rifle(r).hit));
});
