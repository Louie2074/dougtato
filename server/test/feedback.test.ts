import assert from 'node:assert/strict';
import { test } from 'node:test';
import { effects } from '../../client/src/game/audio/effects';
import { mixer } from '../../client/src/game/audio/mix';
import { footstep } from '../../client/src/game/ui/atmosphere';
import { COMBAT_STEP, Combat, createFighter, fighterView } from '../../client/src/game/combat';
import { createRun } from '../../client/src/game/run';

test('shield reactions preserve damage and only signal injury on actual HP loss', () => {
  for (const [shield, cue, loss] of [[25,'absorb',0],[10,'shatter',0],[4,'shatter',6],[0,undefined,10]] as const) {
    const p = createFighter(createRun());
    const c = new Combat(1, () => [p]);
    p.run.shield = shield;
    c.hurt(p, 10);
    c.hurt(p, 10); // still invulnerable
    const events = c.drainEffects();
    assert.equal(events.length, 1);
    const [event] = JSON.parse(JSON.stringify(events));
    assert.equal(event.cue, cue);
    assert.equal(event.text, loss ? '-' + loss : 'BLOCK');
    assert.equal(p.run.taken, loss);
    assert.equal(c.sounds.has('hurt'), !!loss);
    assert.equal(fighterView(p, '', c.time).hurt, !!loss);
  }
});

test('evasion and phoenix feather use separate cues', () => {
  const p = createFighter(createRun());
  const c = new Combat(1, () => [p]);
  p.buffs.lucky = 1000;
  c.random = () => .99;
  c.hurt(p, 999);
  assert.equal(c.drainEffects()[0]?.cue, 'evade');
  assert.equal(p.run.hp, p.run.maxHp);
  c.time = 1500;
  p.run.items.feather = 1;
  c.hurt(p, 999);
  assert.equal(c.drainEffects()[0]?.cue, 'phoenix');
  assert.equal(p.run.hp, Math.ceil(p.run.maxHp / 2));
});

test('weapon highlights follow actual trigger cycles across a firing break', () => {
  for (const weapon of ['minigun','plasmaRifle'] as const) {
    const p = createFighter(createRun());
    p.run.weapon = weapon;
    const c = new Combat(1, () => [p], false, true);
    for (let i = 0; i < 300; i++) {
      p.input = { x:0, y:0, fire:i < 120 || i >= 170, at:c.time, aim:0 };
      c.step(COMBAT_STEP);
    }
    const events = c.drainEffects();
    const shots = events.filter(e => e.kind === 'muzzle');
    if (weapon === 'minigun') {
      assert.equal(shots.filter(e => e.cue === 'spin').length, 2);
      assert.equal(shots.filter(e => e.charge === 0).length, 2);
      assert.ok(shots.some(e => e.charge === 1));
    } else {
      assert.ok(shots.length >= 7);
      assert.equal(events.filter(e => e.cue === 'vent').length, Math.floor(shots.length / 6));
      shots.forEach((e,i) => assert.equal(e.charge, i % 6 / 5));
    }
  }
});

test('all terrain and combat accents are audible and leave enemy warnings independent', () => {
  const clips = effects(22050);
  const keys = ['evade','absorb','shatter','spin','vent','phoenix','streak'];
  for (let floor = 1; floor <= 130; floor++) keys.push(footstep(floor <= 60 ? floor : 1000 + floor));
  for (const key of new Set(keys)) assert.ok(clips[key]?.some(v => Math.abs(v) > .01), key);
  assert.equal(footstep(21), 'stepSnow');
  assert.equal(footstep(27), 'stepIce');
  assert.equal(footstep(1062), 'stepWater');
  const mix = mixer(), heard: string[] = [];
  for (let i = 0; i < 4; i++) mix(['shatter','spin','vent','laser'], 10, key => heard.push(key));
  assert.deepEqual(heard, ['shatter','spin','vent','laser']);
});
