import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, COMBAT_STEP, createFighter } from '../../frontend/src/game/combat';
import { abilityIds, isCurse, itemIds } from '../../frontend/src/game/data/gear';
import { MODIFIERS, type ModifierId } from '../../frontend/src/game/data/modifiers';
import { preview } from '../../frontend/src/game/preview';
import { createRun, gunStats, heroes, refreshMaxHp } from '../../frontend/src/game/run';

function exercise(modifiers: ModifierId[], count = 1) {
  const party = Array.from({ length: count }, (_, i) => {
    const run = createRun(heroes.findIndex(h => h.name === 'Engineer'));
    run.modifiers = modifiers;
    if (count > 1) run.items.spring = 50;
    run.floor = 60;
    const p = createFighter(run, 240 + i, 160);
    p.invuln = 10000;
    p.nextFire = 0;
    return p;
  });
  const fight = new Combat(60, () => party);
  const boss = fight.boss!;
  boss.frozen = Infinity;
  for (let frame = 0; frame < (count > 1 ? 160 : 40); frame++) {
    for (const p of party) p.input = { x: 0, y: 0, aim: Math.atan2(boss.y-p.y, boss.x-p.x), fire: true, at: fight.time };
    if (fight.step(COMBAT_STEP) !== 'playing') break;
    for (const shot of fight.shots) assert.ok(Number.isFinite(shot.x + shot.y + shot.damage));
    assert.ok(fight.shots.length <= 256 * count + 100);
  }
  assert.ok(party.some(p => p.run.damage > 0), modifiers.join(','));
}

test('all single and paired rifle trajectories and mixed four-player builds remain bounded', () => {
  const ids = MODIFIERS.map(m => m.id);
  for (const [i, a] of ids.entries()) {
    exercise([a]);
    for (const b of ids.slice(i+1)) exercise([a,b]);
    exercise([a, ids[(i+1)%ids.length], ids[(i+2)%ids.length]]);
  }
  let seed = 208;
  for (let size = 4; size <= 7; size++) for (let trial = 0; trial < 10; trial++) {
    const pool = [...ids];
    exercise(Array.from({length:size}, () => {
      seed = (seed * 48271) % 2147483647;
      return pool.splice(seed % pool.length, 1)[0];
    }), 4);
  }
});

test('nine heroes retain finite stats and readable previews up to 100 stacks', () => {
  for (const [hero] of heroes.entries()) for (const id of itemIds) {
    for (const n of isCurse(id) ? [0,1] : [0,1,2,5,10,25,50,100]) {
      const run = createRun(hero);
      run.items[id] = n;
      refreshMaxHp(run);
      const stats = gunStats(run);
      for (const v of Object.values(stats)) if (typeof v === 'number') assert.ok(Number.isFinite(v), id);
      assert.ok(stats.fireDelay >= 75 && stats.critPercent <= 100 && run.maxHp > 0);
      assert.doesNotMatch(preview(id, run), /NaN|Infinity|undefined/);
    }
  }
});

test('every ability counts one cast per cooldown and run identities are distinct', () => {
  for (const id of abilityIds) {
    const run = createRun();
    assert.notEqual(run.runId, createRun().runId);
    run.equipped[0] = id;
    run.hp = 20;
    const player = createFighter(run);
    const combat = new Combat(10, () => [player]);
    for (let i = 0; i < 2; i++) combat.cast(player, 0, 0, { x: 350, y: 150 });
    assert.equal(run.casts[id], 1, id);
    assert.ok(player.cooldown[0] > 0);
  }
});
