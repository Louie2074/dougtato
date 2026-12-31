import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, COMBAT_STEP, createFighter, fighterView } from '../../client/src/game/combat';
import { itemIds, items } from '../../client/src/game/data/gear';
import { MODIFIERS, type ModifierId } from '../../client/src/game/data/modifiers';
import { buyModifier, createRun, damageFactor, gunStats, healPlayer, refreshMaxHp } from '../../client/src/game/run';

function volley(...mods: ModifierId[]) {
  const run = createRun();
  run.modifiers = mods;
  const player = createFighter(run);
  player.nextFire = 0;
  player.input = { x: 0, y: 0, aim: 0, fire: true, at: 0 };
  const fight = new Combat(10, () => [player]);
  // Weapon spacing fixtures use stationary, small targets.
  fight.boss!.def.scale = 1.8;
  fight.boss!.frozen = Infinity;
  fight.step(COMBAT_STEP);
  player.input.fire = false;
  const advance = (frames: number) => {
    for (let i = 0; i < frames; i++) fight.step(COMBAT_STEP);
  };
  return { fight, advance, run, player };
}

test('all upgrades have unique IDs and items have positive prices', () => {
  assert.equal(itemIds.length, 341);
  assert.equal(MODIFIERS.length, 55);
  assert.equal(new Set([...itemIds, ...MODIFIERS.map(m => m.id)]).size, 396);
  for (const id of itemIds) assert.ok(items[id][2] > 0, id);
});

test("standard rifle has six slots and allows replacement", () => {
  const run = createRun();
  run.gold = 5000;
  for (const mod of MODIFIERS.slice(0, 6)) assert.ok(buyModifier(mod.id, undefined, mod.cost, run));
  assert.ok(!buyModifier('rail', undefined, 170, run));
  assert.ok(buyModifier('rail', 3, 170, run));
  assert.equal(run.modifiers.length, 6);
});

test('stacked health, damage, healing, armor and low-health fire rate', () => {
  const run = createRun();
  run.items = { vest: 2, heart: 1, skull: 1, titan: 2, aid: 2, adrenaline: 1, crown: 1 };
  refreshMaxHp(run);
  assert.equal(run.maxHp, 240);
  assert.equal(gunStats(run).damage, 34);
  assert.equal(gunStats(run).armor, 2);
  assert.ok(Math.abs(damageFactor(run) - 1.4) < 0.001);
  run.hp = 50;
  assert.ok(gunStats(run).fireDelay < 250);
  healPlayer(20, run);
  assert.equal(run.hp, 75);
  assert.ok(Math.abs(run.healCredit - .25) < 1e-8);
});

test('side shots, speed, growth, spiral, orbit and return change flight', () => {
  assert.equal(volley('side').fight.shots.length, 3);
  const { fight, advance } = volley('accelerate', 'grow', 'return');
  advance(32);
  assert.ok(fight.shots[0].speed > 180);
  assert.ok(fight.shots[0].size! > 2);
  assert.ok(Math.cos(fight.shots[0].angle) < 0);
  const orbit = volley('orbit');
  orbit.advance(9);
  const shot = orbit.fight.shots[0];
  assert.ok(Math.abs(Math.hypot(shot.x - 240, shot.y - 135) - 26) < 0.01);
  orbit.advance(15);
  assert.ok(shot.angle < 0);
  const spiral = volley('spiral');
  spiral.advance(5);
  assert.ok(spiral.fight.shots[0].y > 135);
});

test('replication and fractal rounds stop after their intended generations', () => {
  const { fight, advance } = volley('replicate', 'fractal', 'storm', 'scorch', 'bounce', 'singularity');
  advance(45);
  assert.equal(fight.shots.length, 6);
  assert.ok(fight.entities().some(e => e.key === 'trail'));
  assert.ok(fight.drainEffects().some(e => e.kind === 'chain'));
  advance(65);
  assert.equal(fight.shots.length, 0);
  assert.ok(fight.entities().some(e => e.terrain === 'gravity'));
});

test('rail hits two targets immediately, drills tick and shards cannot recurse', () => {
  const { fight, player } = volley();
  fight.shots.length = 0;
  player.run.modifiers = ['rail', 'shrapnel', 'drill'];
  player.volley = 0;
  const boss = fight.boss!;
  const targets = [300, 380].map(x => ({ ...boss, id: x, x, y: 135, hp: 500 }));
  fight.enemies.push(...targets);
  player.nextFire = 0;
  player.input!.fire = true;
  fight.step(COMBAT_STEP);
  player.input!.fire = false;
  assert.ok(targets.every(t => t.hp < 500));
  assert.equal(fight.shots.length, 1);
  const health = targets[0].hp;
  for (let i = 0; i < 24; i++) fight.step(COMBAT_STEP);
  assert.equal(fight.shots.filter(s => s.fragment).length, 3);
  for (let i = 0; i < 38; i++) fight.step(COMBAT_STEP);
  assert.ok(targets[0].hp < health);
  assert.equal(fight.shots.length, 0);
});

test('four rapid-fire players keep separate projectile budgets with rifle mods and attachments', () => {
  for (const attachments of [false, true]) {
    const party = Array.from({ length: 4 }, () => createFighter(createRun()));
    const fight = new Combat(10, () => party);
    fight.boss!.frozen = Infinity;
    for (const p of party) {
      p.run.modifiers = attachments
        ? ['missile', 'plasma', 'scatter', 'fractal', 'replicate', 'bounce']
        : ['side', 'fractal', 'replicate', 'bounce', 'scorch', 'burst'];
      p.run.items = attachments ? { spring: 50 } : { trigger: 5 };
    }
    const peaks = party.map(() => 0);
    const frames = attachments ? 220 : 180;
    for (let i = 0; i < frames; i++) {
      for (const p of party) p.input = { x: 0, y: 0, fire: true, aim: 0, at: fight.time };
      fight.step(COMBAT_STEP);
      party.forEach((p, index) => {
        peaks[index] = Math.max(peaks[index], fight.shots.filter(s => s.player === p).length);
      });
      assert.ok(fight.entities().filter(e => e.key === 'trail').length <= 80);
    }
    if (attachments) {
      assert.ok(peaks.every(peak => peak <= 64));
      assert.ok(party.every(p => fight.shots.some(s => s.player === p)));
    } else {
      assert.deepEqual(peaks, [64, 64, 64, 64]);
    }
  }
});

test('spiral stays centered and advances even with acceleration', () => {
  const { fight, advance } = volley('spiral', 'accelerate');
  const shot = fight.shots[0];
  for (let i = 0; i < 43; i++) {
    const x = shot.x;
    advance(1);
    assert.ok(shot.x > x);
    assert.ok(Math.abs(shot.y - 135) <= 6.001);
  }
});

test('spiral returns through the muzzle and reflects away from walls', () => {
  const back = volley('spiral', 'return');
  back.advance(58);
  const returning = back.fight.shots[0];
  assert.ok(Math.hypot(returning.x - 240, returning.y - 135) < 10);
  const wall = volley('spiral', 'bounce');
  wall.fight.shots[0].x = 597;
  wall.advance(21);
  const reflected = wall.fight.shots[0];
  assert.ok(reflected.x < 545);
  assert.ok(Math.abs(reflected.y - 135) < 7);
});

test('spiral fractal branches fan symmetrically around the aim axis', () => {
  const { fight, advance } = volley('spiral', 'fractal');
  advance(29);
  assert.equal(fight.shots.length, 4);
  assert.equal(new Set(fight.shots.map(s => s.angle)).size, 4);
  assert.ok(Math.abs(fight.shots.reduce((sum, s) => sum + s.angle, 0)) < 1e-6);
});

test('spiral ricochets turn toward the next target without inheriting the wave angle', () => {
  const { fight, advance } = volley('spiral', 'redirect');
  const boss = fight.boss!;
  const first = { ...boss, id: 100, x: 280, y: 135 };
  const next = { ...boss, id: 101, x: 280, y: 215 };
  fight.enemies.push(first, next);
  advance(42);
  assert.ok(first.hp < boss.hp);
  assert.ok(next.hp < boss.hp);
});

test('the HUD bands stay outside the player and ricochet bounds', () => {
  for (const direction of [-1, 1]) {
    const { player, fight, advance } = volley('bounce');
    fight.movePlayer(player, { x: 0, y: direction, fire: false, aim: 0, at: fight.time }, 5000);
    assert.equal(player.y, direction < 0 ? -34 : 304);
    const shot = fight.shots[0];
    shot.x = 120;
    shot.y = direction < 0 ? -44 : 314;
    shot.angle = direction * Math.PI / 2;
    advance(1);
    assert.ok(shot.y > -47 && shot.y < 317);
    assert.ok(Math.sin(shot.angle) * direction < 0);
  }
});

test('held fire preserves fractional ticks across fire rate upgrades without banking idle time', () => {
  for (const spring of [0, 1, 7, 8, 9, 10, 40]) {
    const player = createFighter(createRun());
    player.run.items.spring = spring;
    const fight = new Combat(10, () => [player]);
    fight.boss!.frozen = Infinity;
    const delay = gunStats(player.run).fireDelay;
    let shots = 0;
    for (let i = 0; i < 600; i++) {
      player.input = { x: 0, y: 0, aim: 0, fire: true, at: fight.time };
      const before = player.nextFire;
      fight.step(COMBAT_STEP);
      if (player.nextFire !== before) shots++;
    }
    assert.ok(Math.abs(shots - (fight.time - 280) / delay) <= 1);
    fight.time += 3000;
    player.input!.at = fight.time;
    fight.step(COMBAT_STEP);
    assert.equal(player.nextFire, fight.time + delay);
  }
});

test('delayed burst emits a second muzzle flash and rifle report together', () => {
  const { fight, advance } = volley('burst');
  assert.equal(fight.drainEffects().filter(e => e.kind === 'muzzle').length, 1);
  fight.sounds.clear();
  advance(8);
  assert.ok(fight.sounds.has('rifle'));
  assert.equal(fight.drainEffects().filter(e => e.kind === 'muzzle').length, 1);
});

test('rail beams and storm arcs only make sound when rendered', () => {
  const { fight } = volley('rail', 'storm');
  assert.ok(fight.drainEffects().some(e => e.kind === 'rail'));
  assert.ok(fight.sounds.has('mod-rail'));
  assert.ok(!fight.sounds.has('mod-storm'));
});

test('flame cone hits nearby enemies once regardless of split and burst, then stops', () => {
  const { fight, player, advance } = volley();
  fight.shots.length = 0;
  player.run.modifiers = ['flamethrower', 'split', 'burst'];
  const targets = [[295,135], [295,150], [395,135], [190,135], [265,210]].map(([x,y],i) =>
    ({ ...fight.boss!, id: 500+i, x, y, hp: 500 }));
  fight.enemies.push(...targets);
  player.nextFire = 0;
  player.input!.fire = true;
  advance(1);
  const heat = gunStats(player.run).damage * 55 / gunStats(player.run).fireDelay;
  assert.deepEqual(targets.map(t => t.hp), [500-heat, 500-heat, 500, 500, 500]);
  assert.equal(fight.shots.length, 2);
  assert.ok(fight.sounds.has('mod-flamethrower'));
  player.input!.fire = false;
  fight.sounds.clear();
  advance(10);
  assert.equal(targets[0].hp, 500-heat);
  assert.ok(!fight.sounds.has('mod-flamethrower'));
  assert.equal(fighterView(player, 'solo', fight.time).flaming, false);
});

test('co-op flame snapshots and damage follow each shooter independently', () => {
  const party = [createFighter(createRun()), createFighter(createRun())];
  const fight = new Combat(10, () => party);
  const boss = fight.boss!;
  Object.assign(boss, { x: 330, y: 135, frozen: Infinity });
  for (const [i,p] of party.entries()) {
    p.run.modifiers = ['flamethrower'];
    p.input = { x:0, y:0, aim:i*Math.PI, fire:true, at:0 };
    p.nextFire = 0;
  }
  for(let i=0;i<7;i++) fight.step(COMBAT_STEP);
  assert.ok(party.every(p => fighterView(p, 'coop', fight.time).flaming));
  assert.ok(Math.abs(party[0].run.damage - 2 * 550/280) < 0.001);
  assert.equal(party[1].run.damage, 0);
  assert.equal(party[0].run.damageSources?.flamethrower,party[0].run.damage);
});

test('grenade lands on the nearest enemy in aim and damages the group after flight', () => {
  const { fight, player, advance } = volley();
  fight.shots.length = 0;
  fight.drainEffects();
  const targets = [375,330,355].map(x => ({ ...fight.boss!, id:x, x, y:135, hp:500 }));
  fight.enemies.push(...targets);
  player.volley = 0;
  player.run.modifiers = ['grenade', 'split', 'burst'];
  player.nextFire = 0;
  player.input!.fire = true;
  advance(1);
  player.input!.fire = false;
  assert.deepEqual(fight.drainEffects().filter(e => e.kind === 'grenade').map(e => e.to), [{x:330,y:135}]);
  assert.ok(fight.sounds.has('mod-grenade'));
  advance(16);
  assert.deepEqual(targets.map(t=>t.hp), [500,500,500]);
  advance(3);
  assert.ok(fight.sounds.has('detonate'));
  assert.deepEqual(targets.map(t=>t.hp), [500,480,480]);
  assert.equal(player.run.damageSources?.grenade,40);
});

test('extra bullets do not multiply attachment cadence', () => {
  const { fight, player } = volley('grenade', 'rail', 'split', 'side', 'burst', 'bounce');
  const beams:number[] = [], bombs:number[] = [];
  for(let n=1;n<=11;n++){
    if(n>1){
      player.input!.fire=true;
      player.nextFire=0;
      fight.step(COMBAT_STEP);
    }
    for(const e of fight.drainEffects()){
      if(e.kind==='rail') beams.push(n);
      if(e.kind==='grenade') bombs.push(n);
    }
  }
  assert.deepEqual(beams,[1,4,7,10]);
  assert.deepEqual(bombs,[1,6,11]);
  assert.ok(fight.shots.length>=44);
});

test('co-op attachments use individual aim, blast size and travel limits', () => {
  const party = [createFighter(createRun(), 450, 135),
    createFighter(createRun(7), 210, 135)];
  const fight = new Combat(10, () => party);
  fight.boss!.frozen = Infinity;
  for (const [i, p] of party.entries()) {
    p.run.modifiers = ['grenade', 'rail'];
    p.nextFire = 0;
    p.input = { x: 0, y: 0, aim: i * Math.PI, fire: true, at: 0 };
  }
  fight.step(COMBAT_STEP);
  const fired = fight.drainEffects();
  assert.deepEqual(fired.filter(e => e.kind === 'rail').map(e => e.to?.x), [600, -120]);
  assert.deepEqual(fired.filter(e => e.kind === 'grenade').map(e => e.to?.x), [600, 50]);
  for (let i = 0; i < 20; i++) fight.step(COMBAT_STEP);
  assert.deepEqual(fight.drainEffects().filter(e => e.kind === 'blast').map(e => e.radius), [33, 49.5]);
});
