import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MODIFIERS,
  MODIFIER_BY_ID,
  modWeights,
  isAttachment,
  type ModifierId,
} from '../../frontend/src/game/data/modifiers';
import { createRun, buyModifier, modLimit, gunStats } from '../../frontend/src/game/run';
import { lifetime } from '../../frontend/src/game/stats';
import { Combat, createFighter, COMBAT_STEP } from '../../frontend/src/game/combat';
import { rollStock } from '../../frontend/src/game/data/stock';
import { applyShopAction } from '../../frontend/src/game/data/shopActions';

test('mod tiers change at floor boundaries and attachment slots stay independent', () => {
  assert.equal(MODIFIERS.filter((m) => isAttachment(m.id)).length, 15);
  for (const f of [1, 20, 21, 40, 41, 60]) {
    assert.deepEqual(
      Object.values(modWeights(f)),
      f <= 20 ? [65, 27, 7, 1] : f <= 40 ? [45, 35, 16, 4] : [30, 35, 25, 10],
    );
  }
  for (const hero of [0, 3]) {
    const run = createRun(hero);
    for (const id of ['sidecar', 'spark', 'dart', 'lead'] as const) assert.ok(buyModifier(id, undefined, 0, run));
    const stock = rollStock(run);
    stock.offers[0] = { ...MODIFIER_BY_ID.tesla, kind: 'mod', cost: 20 };
    const before = structuredClone(run);
    for (const slot of [undefined, 3, -1, 1.5]) {
      assert.equal(applyShopAction(run, stock, { type: 'buy', index: 0, slot }), undefined);
      assert.deepEqual(run, before);
    }
    assert.ok(applyShopAction(run, stock, { type: 'buy', index: 0, slot: 1 }));
    assert.deepEqual(run.modifiers, ['sidecar', 'tesla', 'dart', 'lead']);
    assert.equal(run.gold, before.gold - 20);
    applyShopAction(run, stock, { type: 'undo' });
    assert.deepEqual(run, before);
    for (const id of ['hollow', 'wobble', 'barrel'] as const)
      if (run.modifiers.length < modLimit(run)) assert.ok(buyModifier(id, undefined, 0, run));
    assert.equal(run.modifiers.length, hero === 3 ? 7 : 6);
    assert.ok(!buyModifier('missile', 3, 0, run));
    assert.ok(buyModifier('missile', 2, 0, run));
  }
});

function setup(...mods: ModifierId[]) {
  const p = createFighter(createRun());
  p.run.modifiers = mods;
  p.nextFire = 0;
  const fight = new Combat(10, () => [p]);
  const boss = fight.boss!;
  Object.assign(boss, { x: 325, y: 135, frozen: Infinity, hp: 10000 });
  const step = (count = 1, fire = false) => {
    for (let i = 0; i < count; i++) {
      p.input = { fire, at: fight.time, x: 0, y: 0, aim: 0 };
      fight.step(COMBAT_STEP);
    }
  };
  return { fight, p, boss, step };
}
test('auxiliary fire has independent cadence and leaves the primary rifle intact', () => {
  for (const [id, n] of [
    ['sidecar', 1],
    ['pocket', 1],
    ['scatter', 5],
    ['dart', 1],
    ['missile', 2],
  ] as const) {
    const { fight, p, step } = setup(id, 'split', 'fractal', 'replicate');
    step(1, true);
    assert.equal(fight.shots.filter((s) => s.payload === id).length, n);
    assert.equal(fight.shots.filter((s) => s.key === 'bullet').length, 2);
    p.nextFire = 0;
    step(1, true);
    assert.equal(fight.shots.filter((s) => s.payload === id).length, n);
    step(105);
    assert.equal(fight.shots.filter((s) => s.payload === id).length, 0);
  }
});
test('plasma charges then pierces without hitting the same enemy twice', () => {
  const { fight, boss, step } = setup('plasma');
  const other = { ...boss, x: 360, id: 222 };
  fight.enemies.push(other);
  step(1, true);
  fight.shots.length = 0;
  step(10);
  assert.equal(fight.shots.length, 0);
  step(110);
  assert.deepEqual([boss.hp, other.hp], [9964, 9964]);
});
test('acid pool ticks for 3 seconds and mortar staggers three shells', () => {
  const { fight, step, boss } = setup('acid', 'mortar');
  step(1, true);
  fight.shots.length = 0;
  step(46);
  const effects = fight.drainEffects();
  assert.equal(effects.filter((e) => e.kind === 'pool').length, 1);
  assert.equal(effects.filter((e) => e.kind === 'blast').length, 3);
  const hp = boss.hp;
  step(170);
  assert.ok(boss.hp < hp);
  const after = boss.hp;
  step(90);
  assert.equal(boss.hp, after);
});
test('Tesla arcs through four unique targets and Spark Plug zaps one', () => {
  const { fight, step, boss } = setup('tesla', 'spark');
  for (let n = 1; n <= 5; n++) fight.enemies.push({ ...boss, id: 100 + n, x: 325 + 22 * n });
  step(1, true);
  const hits = fight.drainEffects().filter((e) => e.kind === 'chain');
  assert.equal(hits.length, 5);
  assert.equal(new Set(hits.map((e) => e.to!.x)).size, 4);
});
test('shockwave pulse and cryo cone apply independently', () => {
  const { boss, step, fight } = setup('wavegun', 'cryo');
  boss.x = 300;
  step(1, true);
  assert.ok(boss.chilled! > fight.time);
  assert.equal(boss.knockback, undefined);
  assert.ok(fight.sounds.has('mod-wavegun'));
  assert.equal(fight.drainEffects().filter((e) => e.kind === 'cryo').length, 1);
});
test('lead, barrel, tracer, wobble, double tap and cluster modify real rounds', () => {
  const { p, step, fight } = setup('lead', 'barrel', 'tracer', 'wobble', 'double', 'cluster');
  p.rounds = 4;
  p.volley = 3;
  step(1, true);
  assert.equal(gunStats(p.run).damage, 12);
  assert.equal(lifetime(p.run), 2340);
  assert.equal(fight.shots.length, 2);
  assert.equal(fight.shots[0].power, 1.5);
  assert.equal(fight.shots[0].speed, 153);
  assert.notEqual(fight.shots[0].y, 135);
  assert.ok(fight.shots[1].cluster);
  step(38);
  assert.equal(fight.shots.filter((s) => s.fragment).length, 5);
});
test('leech, armor shred and bleed apply on contact', () => {
  const { p, step, boss, fight } = setup('leech', 'shred', 'serrated');
  p.run.hp = 50;
  p.hitCount = 19;
  step(1, true);
  step(30);
  assert.equal(p.run.hp, 51);
  assert.ok(boss.shred! > fight.time);
  const hp = boss.hp;
  step(30);
  assert.ok(boss.hp < hp);
});

test('health thresholds and movement apply conditional damage to travelling shots', (t) => {
  t.mock.method(Math, 'random', () => 0.5);
  for (const [mod, percent, expected] of [
    ['hollow', 1, 13],
    ['execution', 0.15, 14],
    ['execution', 1, 10],
    ['hollow', 0.5, 10],
  ] as const) {
    const { step, boss } = setup(mod);
    const before = (boss.hp = boss.def.hp * percent);
    step(1, true);
    step(31);
    assert.equal(Math.round(before - boss.hp), expected);
  }
  const { p, fight } = setup('momentum');
  p.input = { x: 1, y: 0, fire: true, aim: 0, at: 0 };
  fight.step(COMBAT_STEP);
  assert.equal(fight.shots[0].power, 1.2);
});
test('ricochet and volatile procs redirect once and detonate on kills', (t) => {
  t.mock.method(Math, 'random', () => 0.15);
  const { fight, boss, step } = setup('tips', 'volatile');
  const target = { ...boss, id: 200, x: 293, y: 135, hp: 5 };
  fight.enemies.push(target);
  step(1, true);
  step(17);
  assert.ok(fight.sounds.has('mod-tips'));
  assert.ok(fight.sounds.has('mod-volatile'));
  assert.equal(fight.drainEffects().filter((e) => e.kind === 'blast').length, 1);
});
test('four players firing mixed attachments retain separate bounded projectile pools', () => {
  const players = Array.from({ length: 4 }, () => createFighter(createRun()));
  const fight = new Combat(10, () => players);
  fight.boss!.frozen = Infinity;
  for (const p of players) {
    p.run.modifiers = ['missile', 'plasma', 'scatter', 'fractal', 'replicate', 'bounce'];
    p.run.items.spring = 50;
  }
  for (let i = 0; i < 220; i++) {
    for (const p of players) p.input = { x: 0, y: 0, fire: true, aim: 0, at: fight.time };
    fight.step(COMBAT_STEP);
    for (const p of players) assert.ok(fight.shots.filter((s) => s.player === p).length <= 64);
  }
  assert.ok(players.every((p) => fight.shots.some((s) => s.player === p)));
});
