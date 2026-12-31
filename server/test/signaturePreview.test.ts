import { test } from 'node:test';
import assert from 'node:assert/strict';
import { atLimit, canAcquire, itemLimit, rewardItems, validOffer } from '../../client/src/game/data/eligibility';
import { signatureItems, signatures } from '../../client/src/game/data/signatures';
import { itemOffer } from '../../client/src/game/data/stock';
import { abilityPreview, preview } from '../../client/src/game/preview';
import { createRun, heroes, type RunState } from '../../client/src/game/run';

type Signature = keyof typeof signatureItems;
const ids = Object.keys(signatureItems) as Signature[];
function owner(id: Signature) {
  const { hero, evolution } = signatures[id];
  const run = createRun(heroes.findIndex(h => h.name === hero));
  run.evolution = evolution as RunState['evolution'];
  run.gold = 1000;
  run.floor = evolution ? 35 : 20;
  return run;
}

test('each signature item has a compact effect preview that leaves the source run unchanged', () => {
  for (const id of ids) {
    const run = owner(id);
    for (const n of [0,1,5]) {
      run.items[id] = n;
      const before = structuredClone(run);
      const text = preview(id, run, 40);
      assert.ok(text && text.length <= 23, id + ' ' + text);
      assert.doesNotMatch(text, /NaN|undefined|Infinity/);
      assert.notEqual(text, signatureItems[id][1], id);
      assert.deepEqual(run, before, id);
    }
  }
});

test('unique signatures and exhausted stacks leave every new reward and purchase pool', () => {
  const capped = ids.filter(id => Number.isFinite(itemLimit(id)));
  assert.equal(capped.length, 10);
  for (const id of capped) {
    const run = owner(id);
    run.items[id] = itemLimit(id) - 1;
    assert.ok(canAcquire(run, id), id);
    assert.ok(rewardItems(run).includes(id), id);
    const offer = itemOffer(id);
    assert.ok(validOffer(run, offer), id);
    run.items[id] = itemLimit(id);
    assert.ok(atLimit(run, id), id);
    assert.ok(!canAcquire(run, id), id);
    assert.ok(!rewardItems(run).includes(id), id);
    assert.ok(!validOffer(run, offer), id);
    assert.match(preview(id, run), /capped|Already active/, id);
  }
});

test('signature previews account for interacting items, caps, and Medic-only healing', () => {
  const run = owner('couponBook');
  run.items.pokerChip = 1;
  assert.equal(preview('couponBook',run), 'Sale % 15 > 23.5');
  run.items.membershipCard = 4;
  assert.equal(preview('membershipCard',run), 'Save % 40 > 50');
  run.items.goldPlatedBullets = 1;
  run.spent = 70;
  assert.equal(preview('goldPlatedBullets',run,10), 'Bonus % 0 > 2');
  run.items.deadMansHand = 3;
  assert.match(preview('deadMansHand',run), /capped/);
  run.items.windbreaker = 15;
  assert.match(preview('windbreaker',run), /capped/);
  assert.match(abilityPreview('heal',owner('fieldHospital')).desc,/9 to allies in 80px/);
  assert.doesNotMatch(abilityPreview('heal',run).desc,/allies/);
});
