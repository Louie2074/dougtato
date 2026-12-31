import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { createRun } from '../../client/src/game/run';
import { LEFT, RIGHT } from '../../client/src/game/field';

test('near misses are personal, throttled and distinct from hits', () => {
  const p = createFighter(createRun());
  const c = new Combat(1, () => [p]);
  const shoot = (y: number) => c.shots.push({
    x: 230, y, id: y, angle: 0, speed: 1200, expires: 2000, damage: 3, pierce: 0, key: 'ebullet',
  });
  shoot(150); shoot(151); shoot(190);
  c.step(COMBAT_STEP);
  assert.deepEqual(c.drainEffects().filter(e => e.kind === 'graze').map(e => e.owner), [p.run.runId]);
  assert.equal(p.run.hp,p.run.maxHp);
  shoot(135);
  c.step(COMBAT_STEP);
  assert.ok(p.run.hp < p.run.maxHp);
  assert.ok(!c.drainEffects().some(e => e.kind === 'graze'));
});

test('multiplayer streaks use separate timers, reset after gaps and mark overkill', () => {
  const party = [createFighter(createRun()),createFighter(createRun())];
  const c = new Combat(6, () => party);
  function kill(i: number) {
    const enemy = c['spawn']('runner', {x: 100,y: 100});
    c['damage'](enemy,10000,party[i]);
  }
  for (let i=0;i<9;i++) kill(1);
  c.time += 2600;
  for (let i=0;i<50;i++) kill(0);
  kill(1);
  const deaths = c.drainEffects().filter(e => e.kind === 'kill');
  assert.ok(deaths.every(e=>e.overkill));
  assert.deepEqual(deaths.filter(e=>e.streak).map(e=>[e.streak,e.owner]),
    [10,25,50].map(count=>[count,party[0].run.runId]));
});

test('stampede telegraphs open lanes, crosses once and pays no wave gold', () => {
  const party = Array.from({length:4},()=>createFighter(createRun()));
  const c = new Combat(11, () => party);
  c['rushAt'] = 1800;
  c['pending'] = 0;
  c.step(COMBAT_STEP);
  const warnings = c.drainEffects().filter(e => e.kind === 'stampede');
  assert.equal(warnings.length,10);
  assert.equal(c.enemies.length,0);
  assert.equal(warnings.filter((w,i)=>i && w.y - warnings[i-1].y > 40).length,2);
  for (const p of party) p.y = (warnings[2].y + warnings[3].y)/2;
  for(let i=0;i<110;i++) c.step(COMBAT_STEP);
  assert.equal(c.enemies.length,10);
  assert.ok(c.enemies.every(e=>!e.wave && e.x>LEFT && e.x<RIGHT));
  for(let i=0;i<300;i++) c.step(COMBAT_STEP);
  assert.equal(c.enemies.length,0);
  assert.ok(party.every(p=>p.run.gold===100 && p.run.hp===p.run.maxHp));
});

test('one crowned wave enemy gives the party five extra base gold', () => {
  const party = [createFighter(createRun()),createFighter(createRun())];
  const c = new Combat(1,()=>party);
  c['goldSpawn'] = 1;
  for(let i=0;i<180;i++) c.step(COMBAT_STEP);
  assert.equal(c.entities().filter(e=>e.golden).length,1);
  c['damage'](c.enemies.find(e=>e.golden)!,10000,party[0]);
  assert.deepEqual(party.map(p=>p.run.gold),[105,105]);
});

test('events repeat on resume and never add rush lanes to hazards, bosses, ambush or training', () => {
  const p = createFighter(createRun());
  delete p.run.waveSeed; // Legacy runs retain the original ambient stampede schedule.
  let rush = 0, gold = 0;
  for (let i=0;i<100;i++) {
    p.run.runId = 'event-' + i;
    const wave = new Combat(11,()=>[p]);
    const resumed = new Combat(11,()=>[p]);
    assert.equal(wave['rushAt'],resumed['rushAt']);
    assert.equal(wave['goldSpawn'],resumed['goldSpawn']);
    if (Number.isFinite(wave['rushAt'])) rush++;
    if (wave['goldSpawn'] > 0) gold++;
    assert.equal(new Combat(16,()=>[p])['rushAt'], Infinity);
  }
  assert.ok(rush > 0 && rush < 40 && gold > 0 && gold < 40);
  p.run.testing = true;
  for (const c of [new Combat(10,()=>[p]), new Combat(11,()=>[p],true), new Combat(1,()=>[p],false,true)]) {
    assert.equal(c['rushAt'],Infinity);
    assert.equal(c['goldSpawn'],-1);
  }
});
