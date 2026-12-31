import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangement, sampleRate, scores } from '../../client/src/game/audio/score';
import { effects } from '../../client/src/game/audio/effects';
import { districts } from '../../client/src/game/data/maps';

test('each region and guardian has a distinct score with room for warnings and overlapping tails', () => {
  const clips = effects(sampleRate);
  const keys = ['music-menu','music-shop','music-secret','music-summit'];
  for (const {track,boss} of districts) {
    assert.ok(clips['attack-'+boss.key] && clips['boss-'+boss.key]);
    keys.push('music-'+track, 'music-'+track+'-boss');
    assert.ok(scores[track][8]);
    assert.ok(scores[track][9]);
  }
  const starts = new Set<string>();
  for (const key of keys) {
    const song = arrangement(key)!;
    assert.ok(song, key);
    assert.ok(song.barLength*16 > sampleRate*24, key);
    const id = Buffer.from(song.render(0).buffer).toString('base64').slice(0,9000);
    assert.ok(!starts.has(id), key);
    starts.add(id);
    let previous = song.render(15);
    for (let bar=0;bar<16;bar++) {
      const samples = song.render(bar);
      let energy=0, peak=0;
      for (let i=0;i<song.barLength;i++) {
        const sample=samples[i]+(previous[song.barLength+i]??0);
        energy+=sample*sample;
        peak=Math.max(peak,Math.abs(sample));
      }
      assert.ok(peak<1 && energy/song.barLength>.0004, key+' bar '+bar+' peak '+peak);
      assert.equal(samples[0],0);
      assert.equal(samples.at(-1),0);
      previous=samples;
    }
  }
});
