import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMBAT_STEP, Combat, createFighter } from '../../frontend/src/game/combat';
import { createRun } from '../../frontend/src/game/run';

test('a fast shot hits across a tick and emits damage, kill and blast effects once', () => {
  const run = createRun();
  run.modifiers.push('explode');
  const fighter = createFighter(run, 100, 100);
  const fight = new Combat(1, () => [fighter]);
  const boss = new Combat(10, () => [fighter]).boss!;
  fight.enemies.push({ ...boss, x: 150, y: 100, hp: 20, next: Infinity, def: { ...boss.def, speed: 0 } });
  fight.shots.push({ id: 99, x: 100, y: 100, angle: 0, key: 'bullet', speed: 6000,
    damage: 22, pierce: 1, expires: 1000, player: fighter });
  assert.equal(fight.step(COMBAT_STEP), 'playing');
  assert.equal(run.kills, 1);
  assert.equal(run.damage, 20);
  assert.equal(fight.shots.length, 0);
  assert.deepEqual(fight.drainEffects().map(effect => effect.kind), ['damage', 'kill', 'blast']);
  fight.step(COMBAT_STEP);
  assert.deepEqual(fight.drainEffects(), []);
});

test('boss contact uses armor and consumes a Phoenix Feather before defeat', () => {
  const run = createRun();
  run.hp = 5;
  run.items.feather = 1;
  run.items.plating = 2;
  const fighter = createFighter(run, 240, 65);
  const fight = new Combat(10, () => [fighter]);
  assert.equal(fight.step(COMBAT_STEP), 'playing');
  assert.equal(run.hp, 50);
  assert.equal(run.items.feather, 0);
  assert.equal(fight.drainEffects()[0]?.kind, 'revive');
  fight.step(COMBAT_STEP);
  assert.equal(run.hp, 50);
});
