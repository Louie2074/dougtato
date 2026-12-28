import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { createRun } from '../../client/src/game/run';
import { mapForFloor, stageMusic } from '../../client/src/game/data/maps';
import { wavePlan } from '../../client/src/game/data/enemies';
import { shopBefore } from '../../client/src/game/data/floors';
import { terrainFor } from '../../client/src/game/terrain';

test('endless mixes valid maps, hazards and shops with increasing pressure', () => {
  const maps = new Set();
  for (let f = 61; f <= 250; f++) {
    const p = createFighter(createRun());
    const c = new Combat(f, () => [p]);
    const map = mapForFloor(f);
    maps.add(map.index);
    assert.ok(map.name && !stageMusic(f).includes('undefined'));
    assert.equal(shopBefore(f), f % 5 === 0);
    assert.ok(c.objects.every((o) => o.kind));
    assert.equal(!!c.partner, f % 10 === 0);
    assert.equal(c.step(COMBAT_STEP), 'playing');
    const hazards = terrainFor(f, 0, 0, [p]);
    if (map.stage <= 5) assert.equal(hazards.length, 0);
    else assert.ok(new Set(hazards.map((h) => h.kind)).size >= (f >= 81 ? 3 : 2));
  }
  assert.equal(maps.size, 6);
  for (const count of [1, 2, 4]) {
    const a = wavePlan(61, count),
      b = wavePlan(111, count);
    assert.ok(b.hp > a.hp && b.limit > a.limit && b.interval < a.interval);
  }
});

test('both guardians must fall in either order and the reward heals the team', () => {
  for (const f of [70, 80, 90, 100])
    for (const reverse of [true, false]) {
      const p = createFighter(createRun()),
        q = createFighter(createRun());
      const c = new Combat(f, () => [p, q]);
      const bosses = [c.boss!, c.partner!];
      if (reverse) bosses.reverse();
      for (let i = 0; i < 90; i++) c.step(COMBAT_STEP);
      assert.ok(c.bossHealth.hp > 0);
      c['damage'](bosses[0], 1e8, p);
      assert.equal(c.step(COMBAT_STEP), 'playing');
      assert.equal(c.bossHealth.hp, bosses[1].hp);
      q.run.hp = 5;
      c['damage'](bosses[1], 1e8, p);
      assert.equal(c.step(COMBAT_STEP), 'cleared');
      assert.equal(q.run.hp, q.run.maxHp);
      assert.equal(p.run.bosses, 2);
    }
});
