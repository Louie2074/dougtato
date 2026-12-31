import { test } from 'node:test';
import assert from 'node:assert/strict';
import { armory, armed } from '../../client/src/game/art/enemyWeapons';
import { attacks } from '../../client/src/game/tactics';
import { effects } from '../../client/src/game/audio/effects';
import { mixer } from '../../client/src/game/audio/mix';

test('armed foes carry distinct weapons with valid handles and separate windup and release cues', () => {
  const clips = effects(22050);
  const voices = new Set<string>();
  const silhouettes = new Set<string>();
  for (const id of [...Object.keys(attacks), 'shield']) {
    assert.ok(armed(id),id);
    const [pivot, ...rows] = armory[id];
    for (const row of rows) assert.match(row,/^[.kwasroycl]+$/,id);
    assert.ok(rows[Math.floor(rows.length/2)][pivot] && rows[Math.floor(rows.length/2)][pivot]!=='.',id);
    const shape = rows.join('/').replace(/[a-z]/g,'#');
    assert.ok(!silhouettes.has(shape), id);
    silhouettes.add(shape);
    if (id === 'shield') continue;
    for (const prefix of ['windup-', 'release-']) {
      const cue = clips[prefix+id];
      assert.ok(cue && cue.some(v => Math.abs(v) > .01),prefix+id);
      const audio = Buffer.from(cue.buffer).toString('base64');
      assert.ok(!voices.has(audio),prefix+id);
      voices.add(audio);
    }
  }
});

test('the enemy audio lanes survive a simultaneous rifle burst, death and melee impact', () => {
  const mix = mixer();
  const heard:string[] = [];
  const keys = ['rifle','clang','melee-impact','windup-spearman','release-rifleman'];
  for (let t=0;t<4;t++) mix(keys,t,k=>heard.push(k));
  assert.deepEqual(heard,keys);
});
