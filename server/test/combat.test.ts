import { cameraOffset, LEFT, RIGHT, TOP, BOTTOM } from '../../client/src/game/field';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COMBAT_STEP, Combat, createFighter, fighterView, returnTeammate, touchesStairs } from '../../client/src/game/combat';
import { createRun, healPlayer } from '../../client/src/game/run';

test('a fast shot hits across a tick and emits damage, kill and blast effects once', () => {
  const run = createRun();
  run.modifiers.push('explode');
  const fighter = createFighter(run, 100, 100);
  const fight = new Combat(1, () => [fighter]);
  const boss = new Combat(10, () => [fighter]).boss!;
  fight.enemies.push({ ...boss, x: 150, y: 100, hp: 20, next: Infinity, def: { ...boss.def, scale: 1.8, speed: 0 } });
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

test('a corner collision reflects both projectile axes in the same tick', () => {
  const fighter = createFighter(createRun());
  fighter.run.modifiers.push('bounce');
  const fight = new Combat(10, () => [fighter]);
  const shot = {
    id: 99, x: LEFT + 3, y: fight.top + 3, angle: -3 * Math.PI / 4,
    key: 'bullet', speed: 240, damage: 10, pierce: 1, expires: 1000, player: fighter,
  };
  fight.shots.push(shot);
  fight.step(COMBAT_STEP);

  assert.ok(shot.x > LEFT + 2 && shot.y > fight.top + 2);
  assert.ok(Math.cos(shot.angle) > 0 && Math.sin(shot.angle) > 0);
  const impacts = fight.drainEffects().filter(effect => effect.kind === 'spark');
  assert.equal(impacts.length, 2);
  assert.equal(impacts[0].x, LEFT + 2);
  assert.equal(impacts[1].y, fight.top + 2);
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

test('lava and poison lock their warning before dealing damage', () => {
  for (const floor of [6, 36]) {
    const player = createFighter(createRun());
    const combat = new Combat(floor, () => [player]);
    combat.time = 2200;
    combat.step(COMBAT_STEP);
    const patch = combat.patches[0];
    player.x = patch.x;
    player.y = patch.y;
    combat.time = 2400;
    combat.step(COMBAT_STEP);
    assert.equal(combat.entities()[0].state, 'warning');
    assert.equal(player.run.hp, 100);
    combat.time = patch.begins;
    combat.step(COMBAT_STEP);
    assert.equal(combat.entities()[0].state, 'active');
    assert.equal(player.run.hp, floor === 6 ? 92 : 96);
  }
});

test('honey slows movement, ice preserves momentum and wells pull inward', () => {
  for (const floor of [16, 26, 46]) {
    const player = createFighter(createRun());
    const combat = new Combat(floor, () => [player]);
    combat.time = 2200;
    combat.step(COMBAT_STEP);
    const patch = combat.patches[0];
    combat.time = patch.begins;
    player.x = patch.x + 15;
    player.y = patch.y;
    player.input = { x: floor === 46 ? 0 : 1, y: 0, aim: 0, fire: false, at: combat.time };
    const start = player.x;
    combat.step(COMBAT_STEP);
    if (floor === 46) assert.ok(player.x < start);
    else assert.ok(player.x > start && player.x < start + 1);
    const stop = player.x;
    player.input.x = 0;
    combat.step(COMBAT_STEP);
    if (floor === 26) assert.ok(player.x > stop);
    if (floor === 16) assert.equal(player.x, stop);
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

test('wells fade without pulling, disappear and reroll on the next wave', () => {
  const player = createFighter(createRun());
  const combat = new Combat(46, () => [player]);
  combat.time = 2200;
  combat.step(COMBAT_STEP);
  const well = combat.patches[0];
  player.x = well.x + 12;
  player.y = well.y;
  combat.time = well.ends + 150;
  combat.step(COMBAT_STEP);
  assert.equal(player.x, well.x + 12);
  const faded = combat.entities()[0];
  assert.ok(faded.alpha! > 0 && faded.alpha! < 1);
  combat.time = well.ends + 600;
  assert.ok(!combat.entities().some(e => e.id === faded.id));
  combat.time += 2000;
  combat.step(COMBAT_STEP);
  assert.ok(combat.patches[0].begins > well.ends);
  assert.equal(combat.entities()[0].state, 'warning');
});

test('ice covers opposite corners and poison grows beyond its initial footprint', () => {
  const players = [createFighter(createRun(), 14, 22), createFighter(createRun(), 465, 251)];
  new Combat(26, () => players).step(COMBAT_STEP);
  assert.ok(players.every(p => p.ground === 'ice'));
  const marsh = new Combat(36, () => players);
  marsh.time = 2200;
  marsh.step(COMBAT_STEP);
  const cloud = marsh.patches[0];
  marsh.time = cloud.begins;
  assert.equal(marsh.entities()[0].radius, 20);
  marsh.time += 2000;
  assert.equal(marsh.entities()[0].radius, 55);
});

test('windows block walking, blink and fire dash, including during the stairs phase', () => {
  for (const floor of [1, 5, 11, 25, 34, 42, 55, 6, 10]) {
    const p = createFighter(createRun());
    const c = new Combat(floor, () => [p]);
    const limit = floor === 6 || floor === 10 ? -34 : 18;
    c.movePlayer(p, { x: 0, y: -1, at: 0, aim: 0, fire: false }, 5000);
    assert.equal(p.y, limit);
    p.run.equipped = ['blink', 'dash'];
    p.y += 35;
    c.cast(p, 0, -Math.PI / 2);
    assert.equal(p.y, limit);
    p.y += 35;
    c.cast(p, 1, -Math.PI / 2);
    assert.equal(p.dash!.to.y, limit);
  }
});

test('the Butcher locks a long charge and doubles landing volleys at low health', () => {
  for (const enraged of [false, true]) {
    const p = createFighter(createRun(), 30, 220);
    const c = new Combat(10, () => [p]);
    if (enraged) c.boss!.hp /= 2;
    c.time = 1100;
    c.step(COMBAT_STEP);
    assert.ok(c.entities().some(e => e.key === 'charge'));
    assert.equal(c.boss!.next - c.time, 2150);
    const lane = c.entities().find(e => e.key === 'charge')!;
    assert.ok(lane.scale > 240);
    p.y = 20;
    for (let i = 0; i < 89; i++) c.step(COMBAT_STEP);
    assert.ok(Math.abs(c.boss!.x - lane.x - lane.scale * Math.cos(lane.angle!)) < 0.01);
    assert.equal(c.shots.length, enraged ? 8 : 4);
  }
});

test('each teammate gets one rescue per encounter and exhausted rings disappear', () => {
  const helper = createFighter(createRun());
  const a = createFighter(createRun());
  const b = createFighter(createRun());
  const combat = new Combat(1, () => [helper, a, b]);
  a.run.hp = 0;
  assert.equal(fighterView(a, 'A', 0).revive, 0);
  combat['rescue'](1500);
  assert.equal(a.run.hp, 40);
  a.run.hp = b.run.hp = 0;
  combat['rescue'](1500);
  assert.equal(a.run.hp, 0);
  assert.equal(fighterView(a, 'A', 0).revive, undefined);
  assert.equal(b.run.hp, 40);
  assert.equal(helper.run.revives, 2);
  returnTeammate(a.run);
  assert.equal(a.run.hp, 20);
  Object.assign(a, createFighter(a.run));
  a.run.hp = 0;
  const next = new Combat(2, () => [helper, a]);
  next['rescue'](1500);
  assert.equal(a.run.hp, 40);
});

test('automatic recovery rounds up, never heals survivors and never grants healing credit', () => {
  const run = createRun();
  run.maxHp = 103;
  run.hp = 0;
  returnTeammate(run);
  assert.equal(run.hp, 21);
  run.hp = 1;
  returnTeammate(run);
  assert.equal(run.hp, 1);
  assert.equal(run.healing, 0);
});

test('a second downed finish needs a rescue until the shop resets the automatic return', () => {
  const run = createRun();
  run.hp = 0;
  returnTeammate(run);
  assert.equal(run.hp, 20);
  run.hp = 0;
  returnTeammate(run);
  assert.equal(run.hp, 0);
  const helper = createFighter(createRun(), 216);
  const ally = createFighter(run);
  const fight = new Combat(3, () => [helper, ally]);
  assert.equal(fighterView(ally, 'ally', 0).revive, 0);
  fight['rescue'](1500);
  assert.equal(run.hp, 40);
  assert.equal(helper.run.revives, 1);
  run.hp = 0;
  returnTeammate(run, true);
  assert.equal(run.hp, 20);
  assert.equal(run.autoReturnUsed, false);
  run.hp = 0;
  returnTeammate(run);
  assert.equal(run.hp, 20);
});

test('camera scroll tracks the player and stops at all four arena edges', () => {
  assert.deepEqual(cameraOffset(240, 135), { x: 0, y: 0 });
  assert.deepEqual(cameraOffset(311.2, 110.8), { x: 71, y: -24 });
  for (const x of [LEFT, RIGHT]) for (const y of [TOP, BOTTOM]) {
    const scroll = cameraOffset(x, y);
    assert.equal(x - scroll.x, x === LEFT ? 0 : 480);
    assert.equal(y - scroll.y, y === TOP ? 14 : 256);
    const player = createFighter(createRun(), x + (x === LEFT ? 12 : -12), y + (y === TOP ? 13 : -13));
    const arena = new Combat(26, () => [player]);
    arena.step(COMBAT_STEP);
    assert.equal(player.ground, 'ice');
  }
});

test('players and projectiles cross the old side walls in both directions', () => {
  for (const direction of [-1, 1]) {
    const p = createFighter(createRun(), direction > 0 ? 479 : 1, 130);
    const c = new Combat(1, () => [p]);
    p.nextFire = 0;
    p.input = { x: direction, y: 0, aim: direction > 0 ? 0 : Math.PI, fire: true, at: 0 };
    for (let i = 0; i < 10; i++) c.step(COMBAT_STEP);
    assert.ok(direction > 0 ? p.x > 480 : p.x < 0);
    assert.ok(c.shots.some(s => direction > 0 ? s.x > 480 : s.x < 0));
    c.movePlayer(p, p.input, 4000);
    assert.equal(p.x, direction > 0 ? RIGHT - 12 : LEFT + 12);
  }
});

test('all six bosses render at triple size without touching the starting player', () => {
  for (const floor of [10, 20, 30, 40, 50, 60]) {
    const p = createFighter(createRun());
    const fight = new Combat(floor, () => [p]);
    fight.step(COMBAT_STEP);
    assert.equal(fight.entities().find(e => e.key === fight.boss!.key)?.scale, floor === 60 ? 4.8 : 5.4);
    assert.equal(p.run.hp, p.run.maxHp);
  }
});

test('hive warns before queen and wall spawns, skips occupied spots and cancels on death', () => {
  const p = createFighter(createRun(), 450, 240);
  p.invuln = Infinity;
  const fight = new Combat(20, () => [p]);
  const warnings = () => fight.entities().filter(e => e.key === 'arrival');
  const advance = () => { for (let i = 0; i < 30; i++) fight.step(COMBAT_STEP); };
  fight.time = 1100;
  fight.step(COMBAT_STEP);
  assert.equal(warnings().length, 5);
  advance();
  assert.equal(fight.enemies.length, 6);
  fight.time = 2400;
  fight.step(COMBAT_STEP);
  const walls = warnings();
  assert.equal(walls.length, 3);
  assert.ok(walls.every(e => e.x === LEFT + 18 || e.x === RIGHT - 18));
  p.x = walls[0].x;
  p.y = walls[0].y;
  advance();
  assert.equal(fight.enemies.length, 8);
  fight['swarm'](fight.boss!, true);
  assert.ok(warnings().length);
  fight['damage'](fight.boss!, 1e6, p);
  assert.equal(warnings().length, 0);
});

test('Warden locks a slide intercept and fires only ice through all three casts', () => {
  const p = createFighter(createRun(), 240, 190);
  p.invuln = Infinity;
  const fight = new Combat(30, () => [p]);
  p.drift = { x: 1, y: 0 };
  fight['warden'](fight.boss!, p);
  const mark = () => fight.entities().find(e => e.key === 'frost')!;
  assert.equal(fight['zones'].find(z => z.kind === 'frost')!.begins, 1100);
  const locked = mark().x;
  assert.ok(locked > p.x);
  p.drift.x = -1;
  fight.step(COMBAT_STEP);
  assert.equal(mark().x, locked);
  fight.boss!.next = Infinity;
  for (let i = 0; i < 32; i++) fight.step(COMBAT_STEP);
  assert.ok(fight.shots.length >= 5);
  fight['warden'](fight.boss!, p);
  fight.step(COMBAT_STEP);
  assert.ok(fight.entities().some(e => e.key === 'iceGate'));
  fight['warden'](fight.boss!, p);
  assert.ok(fight.entities().filter(e => e.key === 'frost').length >= 5);
  assert.ok(fight.shots.every(s => s.key === 'icicle'));
});

test('Void Walker warns before crossfire and cancels queued volleys on death', () => {
  const p = createFighter(createRun(), 240, 140);
  const fight = new Combat(50, () => [p]);
  const boss = fight.boss!;
  fight['voidWalker'](boss, p);
  assert.equal(fight.entities().filter(e => e.key === 'rift').length, 4);
  assert.equal(fight.shots.length, 0);
  for (let i = 0; i < 48; i++) fight.step(COMBAT_STEP);
  assert.ok(fight.shots.length && fight.shots.every(s => s.key === 'umbra'));
  fight['voidWalker'](boss, p);
  fight['voidWalker'](boss, p);
  fight['damage'](boss, 1e6, p);
  assert.equal(fight['jobs'].length, 0);
  assert.equal(fight.shots.length, 0);
  assert.ok(!fight.entities().some(e => e.key === 'rift'));
});

test('Void Walker aims extra portals only at active teammates and slows solo spirals', () => {
  for (const size of [1, 2, 3, 4]) {
    const party = Array.from({ length: size }, (_, i) => createFighter(createRun(), 240 + 36 * i, 140));
    const fight = new Combat(50, () => party);
    const boss = fight.boss!;
    if (size === 4) {
      party[2].run.hp = 0;
      party[3].connected = false;
    }
    fight['voidWalker'](boss, party[0]);
    const portals = fight.entities().filter(e => e.key === 'rift');
    const active = size === 4 ? 2 : size;
    assert.equal(portals.length, 4 + 2 * (active - 1));
    for (const [i, gate] of portals.slice(4).entries()) {
      const ally = party[1 + Math.floor(i / 2)];
      assert.equal(gate.angle, Math.atan2(ally.y - gate.y, ally.x - gate.x));
    }
    boss.shot = 2;
    fight['voidWalker'](boss, party[0]);
    fight.step(COMBAT_STEP);
    assert.equal(fight.shots.length, 3);
    assert.ok(fight.shots.every(s => s.speed === (size === 1 ? 122 : 136)));
  }
});

test('death recap keeps only the final five seconds and actual HP lost for each fighter', () => {
  const players = [createFighter(createRun()), createFighter(createRun())];
  const fight = new Combat(1, () => players);
  const p = players[0];
  for (const [at, amount] of [[1, 5], [5000, 10], [10000, 200]]) {
    fight.time = p.run.time = at;
    fight['hurt'](p, amount, 'test');
  }
  assert.deepEqual(p.run.deathRecap?.map(h => h.amount), [10, 85]);
  assert.equal(players[1].run.deathRecap, undefined);
});

test('food captions separate restored HP from wasted healing', () => {
  const run = createRun();
  run.hp = run.maxHp - 2;
  const player = createFighter(run);
  const fight = new Combat(1, () => [player]);
  fight['drops'].push({ id: 700, x: player.x, y: player.y, owner: player, food: 2, ends: 1000 });
  fight.step(COMBAT_STEP);
  assert.equal(run.hp, run.maxHp);
  assert.equal(fight.drainEffects().find(e => e.heal === 'Food')?.text, '+2 HP · 18 excess');
  fight.step(COMBAT_STEP);
  assert.equal(fight.drainEffects().some(e => e.heal), false);
});

test('combat snapshots expire ranged warnings and elemental effects', () => {
  const player = createFighter(createRun());
  const fight = new Combat(1, () => [player]);
  const enemy = fight['spawn']('spitter', {x: 150, y: 140});
  enemy.next = 280;
  enemy.poison = { player, until: 390 };
  fight['damage'](enemy, 1, player, true, false, 'tesla');
  fight['damage'](enemy, 1, player, true, false, 'flamethrower');
  const read = () => fight.entities().find(e => e.id === enemy.id)!;
  assert.ok(read().casting && read().poisoned && read().burning && read().charged);
  fight.time = 500;
  assert.ok(!read().casting && !read().poisoned && !read().burning && !read().charged);
});

test('clearing a wave under a player requires a fresh step onto the stairs', () => {
  const onStairs = createFighter(createRun(), 240, 155);
  const teammate = createFighter(createRun(), 120, 90);
  const fight = new Combat(4, () => [onStairs, teammate]);
  fight.clearWave();
  assert.equal(touchesStairs(onStairs), false);
  assert.deepEqual([teammate.x, teammate.y], [120, 90]);
  onStairs.y = 155;
  assert.equal(touchesStairs(onStairs), true);
});

test('training target stays put beyond wave timeout and DPS expires after five seconds', () => {
  const run = createRun();
  const player = createFighter(run);
  const start = () => new Combat(1, () => [player], false, true);
  assert.equal(start().practice, undefined);
  run.testing = true;
  const fight = start();
  const target = fight.enemies[0];
  fight.shots.push({ id: 99, x: 240, y: 135, angle: 0, key: 'bullet', speed: 6000,
    damage: 22, pierce: 1, expires: 1000, player });
  fight.step(COMBAT_STEP);
  assert.ok(run.damage > 0);
  assert.equal(fight.practice!.samples[0].amount, run.damage);
  for (let i = 0; i < 40000 / COMBAT_STEP; i++) assert.equal(fight.step(COMBAT_STEP), 'playing');
  assert.equal(fight.practice!.samples.length, 0);
  assert.equal(fight.enemies.length, 1);
  assert.deepEqual([target.x, target.y, run.kills], [336, 135, 0]);
});

test('excess healing excludes restored health and Blood Lord shield', () => {
  const run = createRun();
  run.hp = run.maxHp - 3;
  assert.equal(healPlayer(10, run), 7);
  assert.equal(run.healing, 3);
  run.evolution = 'Blood Lord';
  assert.equal(healPlayer(12, run), 0);
  assert.equal(run.shield, 12);
  assert.equal(healPlayer(20, run), 12);
});
