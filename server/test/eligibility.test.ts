import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { checkpoint, resume } from '../../client/src/game/checkpoint';
import { canAcquire, gearRules, rewardItems, validOffer } from '../../client/src/game/data/eligibility';
import { abilityIds, itemIds, isCurse, items } from '../../client/src/game/data/gear';
import { MODIFIERS, MODIFIER_BY_ID } from '../../client/src/game/data/modifiers';
import { applyShopAction, grantLegendaries, leaveShop } from '../../client/src/game/data/shopActions';
import { abilityOffer, itemOffer, levelCost, rollStock, type Offer } from '../../client/src/game/data/stock';
import { buyModifier, createRun, heroes } from '../../client/src/game/run';
import { choices, deal, grant, offering, rewardPreviews } from '../../client/src/game/secrets';

const catalog: Offer[] = [...itemIds.map(itemOffer), ...abilityIds.map(abilityOffer),
  ...MODIFIERS.map(mod => ({ ...mod, kind: 'mod' as const }))];
const original = { ...gearRules };
afterEach(() => {
  for (const card of catalog) delete gearRules[card.id];
  Object.assign(gearRules, original);
});

test('all acquisition paths respect the same hero, path, campaign and unlock requirements', () => {
  const r = createRun(heroes.findIndex(h => h.name === 'Engineer'));
  for (const card of catalog) delete gearRules[card.id];
  const rule = { hero: 'Engineer', evolution: 'Machinist', mode: 'tower', unlock: 'boss30' } as const;
  for (const id of ['heal', 'coin', 'devil', 'rear', 'royal'] as const) gearRules[id] = rule;
  assert.ok(!canAcquire(r, 'coin'));
  r.evolution = 'Machinist';
  assert.ok(!canAcquire(r, 'coin'));
  r.flags.push('boss30');
  assert.ok(canAcquire(r, 'coin'));
  assert.ok(!canAcquire({ ...r, hero: 0 }, 'coin'));
  assert.ok(!canAcquire({ ...r, floor: 61 }, 'coin'));
  r.evolution = 'Overclocker';
  r.floor = 40;
  for (const card of catalog) {
    const expected = !gearRules[card.id];
    assert.equal(validOffer(r, card), expected, card.id);
    assert.equal(validOffer(r, { ...card, cost: 0 }, true), expected && card.tier > 1, card.id);
    if (card.kind === 'item') assert.equal(rewardItems(r, card.tier).includes(card.id), expected && !isCurse(card.id));
  }
  r.locks = [abilityOffer('heal'), itemOffer('coin'), { ...MODIFIER_BY_ID.rear, kind: 'mod' }, itemOffer('devil')];
  const stock = rollStock(r);
  assert.ok(r.locks.every(o => o === null));
  for (const row of [stock, applyShopAction(r, stock, {type:'reroll'})!, rollStock(r, 0, true)])
    assert.ok(row.offers.every(o => !gearRules[o.id]));
  assert.equal(choices(r, 5)[abilityIds.indexOf('heal')], '');
  assert.equal(buyModifier('rear', undefined, 0, r), false);
  assert.ok(!canAcquire({ ...r, testing: true }, 'heal'));
  for (const card of catalog.filter(o => gearRules[o.id])) {
    stock.offers[0] = card;
    assert.equal(applyShopAction(r, stock, {type:'lock', index:0}), undefined);
    assert.equal(applyShopAction(r, stock, {type:'buy', index:0, slot:0}), undefined);
  }
});

test('exhausting every pool permits safe exits and never charges for unavailable rewards', () => {
  const r = createRun();
  r.items = { aid: 3, coin: 3 };
  for (const o of catalog) gearRules[o.id] = { hero: 'Tank' };
  delete gearRules.broken;
  assert.equal(canAcquire(r, 'broken'), false);
  assert.equal(rollStock(r).offers.length, 0);
  const boss = rollStock(r, 0, true);
  assert.equal(boss.offers.length, 0);
  assert.ok(applyShopAction(r, boss, {type:'ready'}));
  const before = structuredClone(r);
  for (const k of [0, 1, 2, 5, 24, 26, 29, 35, 36]) {
    assert.ok(!choices(r,k).some(Boolean));
    assert.equal(deal(r,k,0), '');
    assert.ok(!rewardPreviews(r,k).some(Boolean));
    assert.equal(offering(r,k), '');
  }
  grantLegendaries(r);
  assert.equal(typeof grant(r), 'string');
  assert.deepEqual(r, before);
  delete gearRules.kit;
  r.locks[3] = itemOffer('kit');
  const row = rollStock(r);
  assert.equal(row.offers.length, 1);
  assert.equal(r.locks[0], row.offers[0]);
  assert.ok(applyShopAction(r, row, {type:'buy',index:0}));
  assert.equal(r.items.kit, 1);
});

test('a held ability stays reserved and learned abilities and curses never duplicate', () => {
  const r = createRun(heroes.findIndex(h => h.name === 'Medic'));
  r.abilities = abilityIds.filter(id => id !== 'heal');
  r.locks[0] = abilityOffer('heal');
  assert.ok(!choices(r, 5).some(Boolean));
  assert.ok(rollStock(r, 0, true).offers.every(o => o.id !== 'heal'));
  r.abilities.push('heal');
  r.items.devil = 1;
  r.locks[1] = itemOffer('devil');
  rollStock(r);
  assert.ok(r.locks.every(o => !o));
  assert.ok(!canAcquire(r, 'heal') && !canAcquire(r, 'devil'));
});

test('legacy holds and learned powers survive migration, fresh offers remain gated', () => {
  let raw = '';
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value: {
    getItem: () => raw, setItem: (_: string, data: string) => { raw = data; },
  } });
  const r = createRun();
  r.floor = 5;
  delete gearRules.heal;
  r.locks[0] = abilityOffer('heal');
  checkpoint(r, {stock:rollStock(r)});
  const legacy = JSON.parse(raw);
  delete legacy.version;
  raw = JSON.stringify(legacy);
  gearRules.heal = original.heal;
  const {run, stage} = resume()!;
  const stock = stage.stock!;
  assert.equal(run.locks[0], stock.offers[0]);
  assert.ok(applyShopAction(run, stock, {type:'buy',index:0,slot:0}));
  assert.ok(applyShopAction(run, stock, {type:'equip',id:'heal',slot:1}));
  assert.deepEqual(run.equipped, [null, 'heal']);
  assert.ok(!canAcquire(r, 'heal'));
  legacy.run.equipped = [null, 'heal'];
  raw = JSON.stringify(legacy);
  assert.equal(resume(), undefined);
});

test('Piggy Bank pays once after free refreshes, never after spending, rewards or ready toggles', () => {
  const r = createRun();
  r.items.piggyBank = 2;
  r.freeRolls = 1;
  const free = applyShopAction(r, rollStock(r), {type:'reroll'})!;
  applyShopAction(r, free, {type:'ready'});
  assert.equal(r.gold, 100);
  leaveShop(r, free);
  leaveShop(r, free);
  leaveShop(r, rollStock(r, 0, true));
  assert.equal(r.gold, 108);
  const paid = applyShopAction(r, rollStock(r), {type:'reroll'})!;
  leaveShop(r, structuredClone(paid));
  assert.equal(r.earned, 8);
  r.items.studyGrant = 2;
  r.xp = levelCost(r);
  const upgrades = rollStock(r);
  assert.ok(applyShopAction(r, upgrades, {type:'redraw'}));
  const shop = applyShopAction(r, upgrades, {type:'level',index:0})!;
  assert.equal(applyShopAction(r, shop, {type:'level',index:0}), undefined);
  leaveShop(r, shop);
  assert.equal(r.earned, 14);
});

test('Bargain Bin halves only fresh commons and stacks by independent roll', t => {
  let roll = 0.3;
  t.mock.method(Math, 'random', () => roll);
  const r = createRun();
  r.items.bargainBin = 1;
  const first = rollStock(r);
  assert.ok(first.offers.every(o => !o.name.includes('½')));
  r.locks[1] = first.offers[1];
  r.items.bargainBin++;
  const next = rollStock(r);
  assert.equal(next.offers[1], first.offers[1]);
  for (const o of next.offers.filter(o => o !== r.locks[1])) {
    assert.equal(o.tier, 1);
    assert.equal(o.cost, Math.round(catalog.find(c => c.id === o.id)!.cost / 2));
  }
  roll = 0.95;
  r.items.bargainBin = 100;
  assert.ok(rollStock(r).offers.every(o => !o.name.includes('½')));
});

test('Trading Stamp rebates the third purchase once, capped at price, and undo rolls it back', () => {
  const r = createRun();
  r.items.tradingStamp = 10;
  const row = rollStock(r);
  row.offers = [itemOffer('piggyBank'),itemOffer('purse'),itemOffer('coin'),itemOffer('herbs')];
  for (const index of [0,1,2]) assert.ok(applyShopAction(r, row, {type:'buy',index}));
  assert.equal(r.earned, items.coin[2]);
  assert.ok(applyShopAction(r, row, {type:'undo'}));
  assert.equal(r.earned, 0);
  for (const index of [2,3]) assert.ok(applyShopAction(r, row, {type:'buy',index}));
  leaveShop(r, row);
  assert.equal(r.earned, items.coin[2]);
  assert.equal(r.gold, 100 - r.spent + r.earned);
});

test('Broken Crown does not charge if the only eligible pair includes a reserved unique item', () => {
  const r = createRun(heroes.findIndex(h => h.name === 'Chronomancer'));
  r.gold = 999;
  for (const id of rewardItems(r,4)) if (id !== 'timeLoop' && id !== 'feather') gearRules[id] = { hero:'Scout' };
  const stock = rollStock(r);
  stock.offers = [itemOffer('broken'),itemOffer('timeLoop')];
  const before = structuredClone(r);
  assert.equal(applyShopAction(r,stock,{type:'buy',index:0}),undefined);
  assert.deepEqual(r,before);
  stock.offers.pop();
  assert.ok(applyShopAction(r,stock,{type:'buy',index:0}));
  assert.equal(r.items.timeLoop,1);
  assert.equal(r.items.feather,1);
});
