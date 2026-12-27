import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMBAT_STEP, Combat, createFighter } from '../../frontend/src/game/combat';
import { createRun, healPlayer } from '../../frontend/src/game/run';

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

test('lava and poison signal before damage and never cover the spawn', () => {
  for (const floor of [1, 31]) {
    const player = createFighter(createRun());
    const combat = new Combat(floor, () => [player]);
    const patch = combat.patches[0];
    assert.ok(Math.hypot(player.x - patch.x, player.y - patch.y) > patch.radius);
    player.x = patch.x;
    player.y = patch.y;
    combat.time = 2400;
    combat.step(COMBAT_STEP);
    assert.equal(combat.entities()[0].state, 'warning');
    assert.equal(player.run.hp, 100);
    combat.time = 3200;
    combat.step(COMBAT_STEP);
    assert.equal(combat.entities()[0].state, 'active');
    assert.equal(player.run.hp, floor === 1 ? 92 : 96);
  }
});

test('honey slows movement, ice preserves momentum and wells pull inward', () => {
  for (const floor of [11, 21, 41]) {
    const player = createFighter(createRun());
    const combat = new Combat(floor, () => [player]);
    const patch = combat.patches[0];
    player.x = patch.x + 15;
    player.y = patch.y;
    player.input = { x: floor === 41 ? 0 : 1, y: 0, aim: 0, fire: false, at: 0 };
    const start = player.x;
    combat.step(COMBAT_STEP);
    if (floor === 41) assert.ok(player.x < start);
    else assert.ok(player.x > start && player.x < start + 1);
    const stop = player.x;
    player.input.x = 0;
    combat.step(COMBAT_STEP);
    if (floor === 21) assert.ok(player.x > stop);
    if (floor === 11) assert.equal(player.x, stop);
  }
});

test('rescue resets out of range and credits one teammate once', () => {
  const helper = createFighter(createRun());
  const ally = createFighter(createRun());
  ally.run.hp = 0;
  helper.invuln = 5000;
  const combat = new Combat(1, () => [helper, ally]);
  const advance = (ticks: number) => {
    for (let i = 0; i < ticks; i++) combat.step(COMBAT_STEP);
  };
  advance(45);
  assert.equal(Math.round(ally.reviveMs!), 750);
  helper.x += 40;
  advance(1);
  assert.equal(ally.reviveMs, 0);
  helper.x -= 40;
  advance(89);
  assert.equal(ally.run.hp, 0);
  advance(1);
  assert.equal(ally.run.hp, 40);
  advance(5);
  assert.equal(helper.run.revives, 1);
  assert.equal(ally.run.healing, 0);
});

test('healing counts only restored HP', () => {
  const run = createRun();
  run.hp -= 7;
  healPlayer(30, run);
  healPlayer(30, run);
  assert.equal(run.healing, 7);
});
