import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkpoint, resume } from '../../client/src/game/checkpoint';
import { canAcquire, gearRules, rewardItems, validOffer } from '../../client/src/game/data/eligibility';
import { abilityIds, itemIds, items } from '../../client/src/game/data/gear';
import { applyShopAction, leaveShop } from '../../client/src/game/data/shopActions';
import { abilityOffer, itemOffer, levelCost, rollStock, rerollCost, upgrades, type Offer } from '../../client/src/game/data/stock';
import { weaponIds } from '../../client/src/game/data/weapons';
import { paths } from '../../client/src/game/evolutions';
import { buyModifier, createRun, heroes } from '../../client/src/game/run';
import { choices, deal } from '../../client/src/game/secrets';

const exclusive = (o: Offer) => !!gearRules[o.id];
const heroRun = (name: string) => createRun(heroes.findIndex(h => h.name === name));

test('all heroes and paths have their own pool and no other hero can buy or learn their gear', () => {
  assert.equal(heroes.length, 22);
  assert.ok(abilityIds.filter(id => !gearRules[id]).length >= 9);
  for (const [i, {name}] of heroes.entries()) {
    const run = createRun(i);
    const own = (id: Offer['id']) => gearRules[id]?.hero === name && !gearRules[id]?.evolution;
    assert.equal(itemIds.filter(own).length, 6, name);
    assert.equal(itemIds.filter(id => own(id) && items[id][3] === 4).length, 1, name);
    assert.equal(abilityIds.filter(own).length, 3, name);
    for (const id of [...itemIds, ...abilityIds]) if (gearRules[id]) assert.equal(canAcquire(run,id), own(id), name + '/' + id);
    const opening = rollStock(run);
    assert.ok(opening.offers.some(o => own(o.id) && o.tier <= 2 && o.cost <= run.gold), name);
    assert.ok(opening.offers.some(o => ['herbs','kit','parasite','vial'].includes(o.id)), name);
    for (const path of paths[name]) {
      run.floor = 35;
      run.evolution = path;
      run.signatureSeen = 'hero';
      const belongs = (id: Offer['id']) => gearRules[id]?.evolution === path;
      assert.equal(itemIds.filter(belongs).length, 2, path);
      assert.equal(abilityIds.filter(belongs).length, 1, path);
      for (const id of [...itemIds, ...abilityIds]) if (gearRules[id])
        assert.equal(canAcquire(run,id), own(id) || belongs(id), path + '/' + id);
      const after = rollStock(run);
      assert.ok(after.offers.some(o => belongs(o.id) && o.tier < 4), path);
      assert.equal(run.signatureSeen, 'evolution');
      assert.ok(rewardItems(run).every(id => !gearRules[id] || own(id) || belongs(id)));
      if (name !== 'Medic') {
        const index = abilityIds.indexOf('heal');
        assert.equal(choices(run,5)[index], '');
        assert.equal(deal(run,5,index), '');
        after.offers[0] = abilityOffer('heal');
        assert.equal(applyShopAction(run, after, {type:'buy',index:0,slot:0}), undefined);
      }
    }
  }
});

test('fresh offers target 20% personal gear while locks, rewards and rerolls respect both caps', t => {
  let seed = 42, total = 0, personal = 0;
  t.mock.method(Math, 'random', () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 2 ** 32));
  for (const [i, {name}] of heroes.entries()) {
    for (const path of paths[name]) {
      const r = createRun(i);
      r.signatureSeen = 'hero';
      for (let n = 1; n <= 50; n++) {
        r.floor = Math.ceil(n / 4) * 5;
        if (r.floor === 35) {
          r.evolution = path;
          r.signatureSeen = 'evolution';
        }
        const row = rollStock(r, n, n % 10 === 0);
        const count = row.offers.filter(exclusive).length;
        assert.ok(count <= 2);
        assert.equal(new Set(row.offers.map(o => o.id)).size, row.reward ? 3 : 4);
        assert.ok(row.offers.every(o => validOffer(r, o, row.reward)));
        if (!row.reward) {
          total += row.offers.length;
          personal += count;
        }
      }
      const owned = itemIds.filter(id => gearRules[id]?.hero === name && !gearRules[id]?.evolution);
      r.locks = [itemOffer(owned[0]),itemOffer(owned[1]),null,null];
      assert.deepEqual(rollStock(r).offers.filter(exclusive), r.locks.slice(0,2));
    }
  }
  t.diagnostic(personal + ' of ' + total + ' fresh paid offers were exclusive');
  assert.ok(personal / total > .18 && personal / total < .22);
});

test('full holds and pending upgrades defer the path offer until a visible slot opens', () => {
  const r = heroRun('Engineer');
  r.floor = 35;
  r.evolution = 'Machinist';
  r.locks = [itemOffer('coin'), itemOffer('purse'), itemOffer('kit'), itemOffer('guide')];
  assert.deepEqual(rollStock(r).offers, r.locks);
  assert.equal(r.signatureSeen, undefined);
  r.locks[3] = null;
  r.xp = levelCost(r);
  const s = rollStock(r);
  assert.equal(r.signatureSeen, undefined);
  const visible = applyShopAction(r,s,{type:'level',index:0})!;
  assert.equal(gearRules[visible.offers[3].id]?.evolution, 'Machinist');
  assert.equal(r.signatureSeen, 'evolution');
});

test('Gunsmith replacements enforce both limits and Golem skips regen-only offers', () => {
  const r = heroRun('Gunsmith');
  for (const id of ['rear','wide','dart','sidecar','pocket','spark'] as const)
    assert.ok(buyModifier(id, undefined, 0, r), id);
  assert.equal(buyModifier('lead', 2, 0, r), false);
  assert.equal(buyModifier('rail', 0, 0, r), false);
  assert.ok(buyModifier('rail', 5, 0, r));
  assert.ok(buyModifier('lead', 0, 0, r));
  const golem = heroRun('Golem');
  for (const id of ['herbs','kit','bandage','ironRoot'] as const) assert.ok(!canAcquire(golem, id));
  golem.floor = 60;
  golem.items = {tome:2, royal:4};
  golem.bonuses = {armor:5};
  assert.ok(upgrades(golem).every(o => o.stat && o.stat !== 'regen'));
});

test('new weapon IDs survive saves, legacy runs use rifles and foreign IDs are rejected', () => {
  let raw = '';
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value: {
    getItem: () => raw, setItem: (_: string, data: string) => { raw = data; },
  }});
  const r = heroRun('Gunsmith');
  r.floor = 10;
  r.modifiers = ['dart','sidecar','pocket','spark'];
  for (const weapon of weaponIds) {
    checkpoint({...r,weapon}, {shopped:true});
    assert.equal(resume()!.run.weapon, weapon);
  }
  const forged = JSON.parse(raw);
  forged.run.weapon = 'unknown';
  raw = JSON.stringify(forged);
  assert.equal(resume(), undefined);
  const old = createRun();
  old.floor = 5;
  old.abilities = ['heal'];
  old.equipped = ['heal',null];
  raw = JSON.stringify({version:2,run:old,stage:{shopped:true}});
  assert.equal(resume()!.run.weapon ?? 'rifle', 'rifle');
  assert.equal(resume()!.run.equipped[0], 'heal');
});

test('Merchant reservations discount once across visits and portfolio income settles once', () => {
  const r = heroRun('Merchant');
  r.items = { membershipCard:10, investmentPortfolio:2 };
  assert.equal(rerollCost(r,0), 8);
  r.locks[1] = itemOffer('coin');
  r.locks[2] = itemOffer('kit');
  const shop = applyShopAction(r, rollStock(r), {type:'reroll'})!;
  assert.equal(r.locks[1]?.cost,20);
  r.gold = 500;
  leaveShop(r,shop);
  leaveShop(r,shop);
  assert.equal(r.earned,10);
  assert.equal(r.locks[1]?.cost,18);
  assert.equal(r.locks[2]?.cost,50);
  leaveShop(r,rollStock(r));
  assert.equal(r.locks[1]?.cost,18);
});

test('coupons never discount locks and clover upgrades a single boss offer one tier', t => {
  t.mock.method(Math, 'random', () => .01);
  for (const id of ['couponBook','pokerChip'] as const) {
    const r = heroRun(id === 'couponBook' ? 'Merchant' : 'Gambler');
    r.locks[0] = itemOffer('purse');
    r.items[id] = 1;
    const stock = rollStock(r);
    assert.equal(stock.offers.filter(o => o.name.includes('−25%')).length,1);
    assert.equal(r.locks[0].cost,26);
  }
  const r = heroRun('Gambler');
  r.floor = 20;
  const before = rollStock(r,0,true);
  r.items.fourLeafClover = 1;
  const after = rollStock(r,0,true);
  const tiers = (row: typeof before) => row.offers.reduce((n,o) => n+o.tier,0);
  assert.equal(tiers(after), tiers(before)+1);
  assert.ok(after.offers.every(o => o.cost === 0));
});

test('Broken Crown leaves limited legendary offers buyable through undo and repurchase', t => {
  const r = heroRun('Chronomancer');
  r.gold = 999;
  const stock = rollStock(r);
  stock.offers = [itemOffer('broken'),itemOffer('timeLoop')];
  t.mock.method(Math, 'random', () => .99999);
  assert.ok(applyShopAction(r,stock,{type:'buy',index:0}));
  const first = {...r.items};
  assert.equal(first.timeLoop,undefined);
  assert.equal(Object.keys(first).length,3);
  assert.ok(applyShopAction(r,stock,{type:'undo'}));
  assert.ok(applyShopAction(r,stock,{type:'buy',index:0}));
  assert.deepEqual(r.items,first);
  assert.ok(applyShopAction(r,stock,{type:'buy',index:1}));
  assert.equal(r.items.timeLoop,1);
  assert.equal(canAcquire(r,'timeLoop'),false);
});
