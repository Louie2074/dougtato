import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRun, healPlayer } from '../../client/src/game/run';
import { breakdown, valuable } from '../../client/src/game/records';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { MODIFIERS, isAttachment } from '../../client/src/game/data/modifiers';
import { rollStock } from '../../client/src/game/data/stock';
import { applyShopAction } from '../../client/src/game/data/shopActions';

test('report covers existing saves and caps healing at missing HP', () => {
  const r = createRun();
  r.healing = 80;
  r.hp = 76;
  healPlayer(50, r, 'Food');
  assert.deepEqual(breakdown(r.healingSources, r.healing), [
    ['Before tracking', 80],
    ['Food', 24],
  ]);
  assert.deepEqual(breakdown(undefined, 150), [['Before tracking', 150]]);
  assert.equal(valuable(r), undefined);
  r.items = { boots: 9, vest: 1 };
  assert.equal(valuable(r)?.id, 'boots');
});

test('old shop heal requests cannot restore HP, spend gold or create undo credit', () => {
  const r = createRun();
  r.hp = 52;
  const stock = rollStock(r);
  const before = structuredClone(r);
  const legacyAction = JSON.parse('{"type":"heal"}');
  assert.equal(applyShopAction(r, stock, legacyAction), undefined);
  assert.deepEqual(r, before);
  assert.equal(applyShopAction(r, stock, { type: 'undo' }), undefined);
});

test('damage totals reconcile per attachment, excluding overkill', () => {
  for (const { id } of MODIFIERS.filter((m) => isAttachment(m.id))) {
    const p = createFighter(createRun());
    p.run.modifiers = [id];
    const fight = new Combat(60, () => [p]);
    const target = fight.boss!;
    target.def.scale = 1.6;
    target.x = p.x + 65;
    target.y = p.y;
    target.frozen = Infinity;
    p.nextFire = 0;
    for (let i = 0; i < 180; i++) {
      p.input = { fire: true, x: 0, y: 0, aim: 0, at: fight.time };
      fight.step(COMBAT_STEP);
    }
    const totals = p.run.damageSources!;
    assert.ok(totals[id] > 0, id);
    assert.ok(Math.abs(Object.values(totals).reduce((a, b) => a + b, 0) - p.run.damage) < 0.001, id);
  }
});
