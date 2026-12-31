import { Combat, COMBAT_STEP, createFighter } from '../../client/src/game/combat';
import { createRun } from '../../client/src/game/run';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapForFloor } from '../../client/src/game/data/maps';
import { finalBoss, minibossAt } from '../../client/src/game/data/minibosses';
import { MAX_FLOOR } from '../../client/src/game/data/floors';

test('every ten-floor district includes the boss it leads up to', () => {
  for (let floor = 1; floor <= MAX_FLOOR; floor++) {
    const end = Math.ceil(floor / 10) * 10;
    const map = mapForFloor(floor);
    assert.equal(map.stage, floor - end + 10);
    assert.equal(map.boss, end === MAX_FLOOR ? finalBoss : minibossAt(end));
  }
});

test('only dungeon floors and boss chambers spawn stage hazards', () => {
  const names = new Set<string>();
  for (let floor = 1; floor <= MAX_FLOOR; floor++) {
    const player = createFighter(createRun());
    delete player.run.waveSeed; // Check the baseline hazard schedule.
    const fight = new Combat(floor, () => [player]);
    const outside = (floor - 1) % 10 < 5;
    if (outside) names.add(mapForFloor(floor).name);
    for (const time of [2200, 8000, 16000]) {
      fight.time = time;
      fight.step(COMBAT_STEP);
      assert.equal(fight.patches.length > 0, !outside, 'floor ' + floor);
    }
  }
  assert.equal(names.size, 30);
});
