import assert from 'node:assert/strict';
import { test } from 'node:test';
import { effects } from '../../client/src/game/audio/effects';
import { breakSounds, materialHit } from '../../client/src/game/audio/contact';
import { rescueCue } from '../../client/src/game/audio/rescue';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { createRun, heroes } from '../../client/src/game/run';
import { Gust } from '../../client/src/game/ui/weather';

test('all destinations, hero previews and materials have playable cues', () => {
  const clips = effects(22050);
  const hits = [materialHit('shield',1),materialHit('runner',12),materialHit('runner',1)];
  assert.equal(new Set(hits).size,3);
  for (const key of [...hits, ...Object.values(breakSounds), ...heroes.map(h => 'hero-'+h.name),
    ...Array.from({length:13},(_,i) => 'habitat-'+i), 'parry','flyby','unlock','downed','aid','aidLost']) {
    assert.ok(clips[key]?.some(sample => Math.abs(sample) > .01),key);
  }
});

test('co-op cues follow revive milestones and stay silent on success and disconnects', () => {
  const up = {down:false}, down = {down:true,revive:0}, helping = {...down,revive:.2};
  assert.equal(rescueCue(up,down)?.key,'downed');
  assert.equal(rescueCue(down,down),undefined);
  assert.equal(rescueCue(helping,{...down,revive:.25}),undefined);
  assert.ok(rescueCue(helping,{...down,revive:.75})!.rate > rescueCue(down,helping)!.rate);
  assert.equal(rescueCue(helping,down)?.key,'aidLost');
  assert.equal(rescueCue(helping,up),undefined);
  assert.equal(rescueCue(helping,{...down,connected:false}),undefined);
});

test('parry and directional damage feedback respect deflection and shield absorption', () => {
  const p = createFighter(createRun());
  const combat = new Combat(1, () => [p]);
  p.run.weapon = 'sword';
  p.buffs.parry = 1000;
  p.aim = 0;
  combat.shots.push({x:p.x+12,y:p.y,id:1,angle:Math.PI,speed:200,expires:1000,damage:5,pierce:0,key:'ebullet'});
  combat.step(COMBAT_STEP);
  assert.ok(combat.drainEffects().some(e => e.parry));
  assert.equal(p.run.hp,p.run.maxHp);
  p.run.shield = 20;
  combat.hurt(p,10,'test',undefined,0);
  assert.equal(combat.drainEffects().find(e=>e.kind==='damage')?.aim,undefined);
  p.invuln = p.run.shield = 0;
  combat.hurt(p,10,'test',undefined,0);
  assert.ok(combat.drainEffects().some(e=>e.owner===p.run.runId && e.aim===0));
});

test('explosion gusts are local, rate limited, and expire', () => {
  const g = new Gust();
  assert.equal(g.push(0,0),0);
  g.start(10,15,30,0);
  g.start(200,200,30,80);
  g.tick(160);
  assert.ok(g.push(10,15)>0);
  assert.equal(g.push(200,200),0);
  g.tick(420);
  assert.equal(g.push(10,15),0);
});
