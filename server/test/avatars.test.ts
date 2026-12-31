import {test} from 'node:test';
import assert from 'node:assert/strict';
import {avatarOptions, portraitKeys} from '../../client/src/game/avatars';
import {parseCollection, regions} from '../../client/src/game/collection';

test('avatar slots stay compatible and prior victories unlock the matching portraits', () => {
  const save = parseCollection('{"version":1,"totals":{},"badges":{},"history":[],"finished":[],"active":[]}');
  assert.equal(new Set(portraitKeys).size, 17);
  assert.deepEqual(avatarOptions(save).map(o => o.unlocked), [...Array(9).fill(true), ...Array(8).fill(false)]);
  save.totals.wins = 9;
  assert.equal(avatarOptions(save)[15].unlocked, false);
  save.totals.wins++;
  save.badges.cleanBoss = 1;
  for (const [i, region] of regions.slice(0,6).entries()) {
    save.totals['boss'+region.floor] = 1;
    assert.equal(avatarOptions(save)[9+i].name, region.boss.name);
    assert.equal(avatarOptions(save).filter(o => o.unlocked).length, 12+i);
  }
});
