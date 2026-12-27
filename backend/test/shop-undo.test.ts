import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRun, heroes, type RunState } from '../../frontend/src/game/run';
import { applyShopAction } from '../../frontend/src/game/data/shopActions';
import { rollStock } from '../../frontend/src/game/data/stock';
import { items, type Item } from '../../frontend/src/game/data/gear';
import { MODIFIERS } from '../../frontend/src/game/data/modifiers';
import { modPreview, preview } from '../../frontend/src/game/preview';
import { rifle } from '../../frontend/src/game/stats';

function fixture(run: RunState, id: Item) {
  const stock = rollStock(run);
  const [name, desc, cost, tier] = items[id];
  stock.offers[0] = { kind: 'item', id, name, desc, cost, tier };
  return stock;
}

test('undo restores locks, purchases, HP, healing, card status and prices', () => {
  const r = createRun();
  r.hp = 40;
  r.items = { bloodMoney: 1, aid: 2 };
  const stock = fixture(r, 'vitality');
  const initial = structuredClone(r);
  applyShopAction(r, stock, { type: 'lock', index: 0 });
  applyShopAction(r, stock, { type: 'buy', index: 0 });
  assert.equal(r.hp, 51);
  assert.equal(r.purchases.vitality, 1);
  const purchased = structuredClone(r);
  applyShopAction(r, stock, { type: 'heal' });
  assert.equal(r.hp, 77);
  applyShopAction(r, stock, { type: 'undo' });
  assert.deepEqual(r, purchased);
  assert.ok(stock.sold.has(stock.offers[0]));
  applyShopAction(r, stock, { type: 'undo' });
  assert.equal(r.locks[0], stock.offers[0]);
  assert.equal(stock.sold.size, 0);
  applyShopAction(r, stock, { type: 'undo' });
  assert.deepEqual(r, initial);
  assert.equal(stock.canUndo, false);
  assert.equal(applyShopAction(r, stock, { type: 'undo' }), undefined);
});

test('Broken Crown undo preserves the rifle and cannot reroll the two legendary grants', () => {
  const r = createRun();
  r.gold = 200;
  r.modifiers = MODIFIERS.slice(0, 6).map(m => m.id);
  const stock = fixture(r, 'broken');
  const initial = structuredClone(r);
  applyShopAction(r, stock, { type: 'buy', index: 0, slot: 4 });
  assert.equal(r.modifiers.length, 5);
  const purchased = structuredClone(r);
  applyShopAction(r, stock, { type: 'undo' });
  assert.deepEqual(r, initial);
  applyShopAction(r, stock, { type: 'buy', index: 0, slot: 4 });
  assert.deepEqual(r, purchased);
});

test('undo reverses attachment swaps, sales, ability replacement and slot changes', () => {
  const r = createRun();
  r.gold = 200;
  r.modifiers = MODIFIERS.slice(0, 6).map(m => m.id);
  r.abilities = ['dash'];
  r.equipped = ['dash', null];
  const stock = rollStock(r);
  stock.offers[0] = { kind: 'mod', ...MODIFIERS[6] };
  stock.offers[1] = { kind: 'ability', id: 'pulse', cost: 30, name: 'Shockwave', tier: 1, desc: '' };
  const initial = structuredClone(r);
  assert.ok(applyShopAction(r, stock, { type: 'buy', index: 0, slot: 2 }));
  assert.ok(applyShopAction(r, stock, { type: 'sell', index: 1 }));
  assert.ok(applyShopAction(r, stock, { type: 'buy', index: 1, slot: 0 }));
  assert.ok(applyShopAction(r, stock, { type: 'equip', id: 'pulse', slot: 1 }));
  for (let i = 0; i < 4; i++) assert.ok(applyShopAction(r, stock, { type: 'undo' }));
  assert.deepEqual(r, initial);
});

test('reroll, ready and single-choice rewards close the undo window', () => {
  const r = createRun();
  const stock = fixture(r, 'vitality');
  applyShopAction(r, stock, { type: 'buy', index: 0 });
  assert.equal(applyShopAction(createRun(), stock, { type: 'undo' }), undefined);
  const fresh = applyShopAction(r, stock, { type: 'reroll' })!;
  for (const s of [stock, fresh]) assert.equal(applyShopAction(r, s, { type: 'undo' }), undefined);
  applyShopAction(r, fresh, { type: 'lock', index: 2 });
  applyShopAction(r, fresh, { type: 'ready' });
  assert.equal(applyShopAction(r, fresh, { type: 'undo' }), undefined);
  const reward = rollStock(r, 0, true);
  assert.ok(applyShopAction(r, reward, { type: 'buy', index: 0, slot: 0 }));
  assert.equal(applyShopAction(r, reward, { type: 'undo' }), undefined);
  assert.equal(applyShopAction(r, reward, { type: 'buy', index: 1, slot: 0 }), undefined);
});

test('stats include damage modifiers, curses, caps and character-specific luck', () => {
  const r = createRun(heroes.findIndex(h => h.name === 'Gunslinger'));
  r.items = { magazine: 1, devil: 1, fang: 1, clover: 40, trigger: 20 };
  r.modifiers = ['burst'];
  assert.equal(rifle(r).hit, 8);
  assert.equal(rifle(r).critical, 20);
  assert.equal(rifle(r).dps, 20 * (1000 / 75) * 2);
  assert.equal(preview('spring', r), 'Fire rate capped');
  assert.equal(preview('clover', r), 'Crit capped');
  r.modifiers.push('rail');
  assert.equal(modPreview('pierce', r), 'Rail overrides this');
  const gambler = createRun(heroes.findIndex(h => h.name === 'Gambler'));
  assert.equal(preview('dice', gambler), 'Luck pts 10 > 15');
});
