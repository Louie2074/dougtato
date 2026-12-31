import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, createFighter, COMBAT_STEP, moveSpeed } from '../../client/src/game/combat';
import { createRun } from '../../client/src/game/run';
import { terrainFor, patchRadius } from '../../client/src/game/terrain';

test('rifle breaks frost into a delayed, temporary cloud affecting both players', () => {
  const a = createFighter(createRun()),
    b = createFighter(createRun(), 250, 135);
  const c = new Combat(26, () => [a, b]);
  const ice = c.objects.find((o) => o.kind === 'frost')!;
  ice.x = 280;
  ice.y = 135;
  const speed = moveSpeed(a, 0);
  c.shots.push({
    id: 99,
    x: 265,
    y: 135,
    angle: 0,
    key: 'bullet',
    speed: 600,
    damage: 200,
    pierce: 1,
    expires: 500,
    player: a,
  });
  c.step(COMBAT_STEP);
  assert.ok(ice.trigger);
  assert.equal(moveSpeed(a, c.time), speed);
  assert.equal(a.run.hp, a.run.maxHp);
  c.time = ice.trigger;
  c.step(COMBAT_STEP);
  for (const p of [a, b]) {
    assert.ok(moveSpeed(p, c.time) < speed);
    assert.ok(p.run.hp < p.run.maxHp);
    assert.equal(p.run.kills, 0);
  }
  c.time = ice.end!;
  c.step(COMBAT_STEP);
  assert.equal(moveSpeed(a, c.time), speed);
  assert.ok(!c.objects.includes(ice));
});

test('honey spreads in two stages and wears off after leaving', () => {
  const p = createFighter(createRun());
  const c = new Combat(16, () => [p]);
  const patches = terrainFor(16, 0, 0, [p]);
  assert.equal(patches.length, 8);
  const h = patches[0];
  assert.ok(patches[4].begins > h.begins);
  assert.ok(patchRadius(h, h.begins) < patchRadius(h, h.begins + 950));
  c.patches = patches;
  p.x = h.x;
  p.y = h.y;
  c.time = h.begins;
  c.step(COMBAT_STEP);
  assert.equal(p.ground, 'honey');
  c.patches = [];
  c.step(COMBAT_STEP);
  assert.equal(p.ground, 'honey');
  c.time += 560;
  c.step(COMBAT_STEP);
  assert.equal(p.ground, undefined);
});

test('mirror warns, reflects a bullet, then drops its shield', () => {
  const p = createFighter(createRun());
  const c = new Combat(14, () => [p]);
  c['spawn']('mirror', { x: 310, y: 135 });
  c.step(COMBAT_STEP);
  const e = c.enemies[0];
  assert.equal(e.tell, 'mirrorWindup');
  const hp = e.hp;
  c.time = 680;
  c.shots.push({
    id: 99,
    x: e.x - 6,
    y: e.y,
    angle: 0,
    key: 'bullet',
    speed: 300,
    damage: 200,
    pierce: 1,
    expires: 1500,
    player: p,
  });
  c.step(COMBAT_STEP);
  assert.equal(e.tell, 'reflect');
  assert.equal(e.hp, hp);
  assert.ok(c.shots.some((s) => !s.player && Math.cos(s.angle) < 0));
  c.time = 2000;
  c.step(COMBAT_STEP);
  assert.equal(e.tell, undefined);
});

test('magnet pulls both players after warning and commander buffs only nearby allies', () => {
  const a = createFighter(createRun(), 175, 135),
    b = createFighter(createRun(), 305, 135);
  const c = new Combat(27, () => [a, b]);
  c['spawn']('magnet', { x: 240, y: 135 });
  c['spawn']('commander', { x: 240, y: 175 });
  c.step(COMBAT_STEP);
  const [m, leader] = c.enemies;
  assert.equal(m.tell, 'magnetWindup');
  assert.ok(m.boosted);
  assert.ok(!leader.boosted);
  assert.equal(a.x, 175);
  leader.x = 400;
  c.time = 900;
  c.step(COMBAT_STEP);
  assert.ok(a.x > 175 && b.x < 305);
  assert.ok(!m.boosted);
});

test('only loot crates appear outdoors, including Endless', () => {
 const p=createFighter(createRun());
 delete p.run.waveSeed; // Normal floor scatter, without special event overrides.
 for(let f=1;f<=130;f++){
   const objects=new Combat(f,()=>[p]).objects;
   if(! (f%10)) assert.equal(objects.length,0);
   else if(f%10<=5) assert.deepEqual(objects.map(o=>o.kind),['crate']);
   else assert.ok(objects.some(o=>o.kind!=='crate'));
 }
});

test('the last Hive floors give control back sooner after leaving honey', () => {
  for (const floor of [18, 19, 20]) {
    const p = createFighter(createRun());
    const c = new Combat(floor, () => [p]);
    const h = terrainFor(floor, 0, 0, [p])[0];
    c.patches = [h];
    p.x = h.x;
    p.y = h.y;
    c.time = h.begins;
    c.step(COMBAT_STEP);
    assert.equal(p.ground, 'honey');
    c.patches = [];
    c.time += 260;
    c.step(COMBAT_STEP);
    assert.equal(p.ground, floor === 18 ? 'honey' : undefined);
  }
});
