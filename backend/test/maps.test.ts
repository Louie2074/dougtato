import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mapForFloor } from '../../frontend/src/game/data/maps';
import { finalBoss, minibossAt } from '../../frontend/src/game/data/minibosses';
import { MAX_FLOOR } from '../../frontend/src/game/data/floors';

test('every ten-floor district includes the boss it leads up to', () => {
  for (let floor = 1; floor <= MAX_FLOOR; floor++) {
    const end = Math.ceil(floor / 10) * 10;
    const map = mapForFloor(floor);
    assert.equal(map.stage, floor - end + 10);
    assert.equal(map.boss, end === MAX_FLOOR ? finalBoss : minibossAt(end));
  }
});
