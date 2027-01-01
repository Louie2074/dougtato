import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arrangement, sampleRate, scores, musicPhase } from '../../client/src/game/audio/score';
import { effects } from '../../client/src/game/audio/effects';
import { districts, stageMusic } from '../../client/src/game/data/maps';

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
    assert.ok(song.barLength*song.bars > sampleRate*24, key);
    const id = Buffer.from(song.render(0).buffer).toString('base64').slice(0,9000);
    assert.ok(!starts.has(id), key);
    starts.add(id);
    const fight=key.endsWith('-boss');
    if(fight) {
      assert.ok(song.barLength < arrangement(key.slice(0,-5))!.barLength);
      assert.notDeepEqual(song.render(1),song.render(1,1));
      assert.notDeepEqual(song.render(1,1),song.render(1,2));
    }
    let previous = song.render(song.bars-1,fight?2:0);
    for (let bar=0;bar<song.bars;bar++) {
      const samples = song.render(bar, fight?musicPhase(1-bar/song.bars):0);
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

test('the orchestra enters at half health and doubles the pulse at one quarter',()=>{
  assert.deepEqual([1,.51,.5,.26,.25,.1].map(musicPhase),[0,0,1,1,2,2]);
});

test('Ice Throne keeps the original 112 BPM loop through every phase',()=>{
  assert.equal(stageMusic(29,true),'music-citadel-boss');
  assert.equal(stageMusic(30),'music-citadel');
  const song=arrangement(stageMusic(30,true))!;
  assert.equal(song.barLength,Math.round(sampleRate*240/112));
  assert.equal(song.bars,16);
  assert.deepEqual(song.render(0),song.render(16,2));
});
