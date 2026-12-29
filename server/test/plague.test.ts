import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, COMBAT_STEP, createFighter } from '../../client/src/game/combat';
import { createRun } from '../../client/src/game/run';
import { muralPoint } from '../../client/src/game/art/arena';
import { minibosses } from '../../client/src/game/data/minibosses';

function arena(floor: number, size = 1) {
  const players = Array.from({ length: size }, (_, i) => createFighter(createRun(), 40 + i * 100, 210));
  for (const p of players) p.invuln = Infinity;
  const fight = new Combat(floor, () => players);
  function advance(until: number) {
    while (fight.time < until) fight.step(COMBAT_STEP);
    return fight.entities();
  }
  function shoot(target: { x: number; y: number }) {
    fight.shots.push({ id: 99999, x: target.x, y: target.y, player: players[0], key: 'bullet',
      speed: 0, angle: 0, expires: Infinity, pierce: 1, damage: 50000 });
    return fight.step(COMBAT_STEP);
  }
  return { fight, players, advance, shoot };
}

test('Plagueheart warns, sweeps, hatches destructible pods and clears its attacks on death', () => {
  for (const size of [1, 2, 3, 4]) {
    const { fight, advance, shoot, players } = arena(40, size);
    const opening = advance(1300);
    assert.ok(opening.some(e => e.key === 'bloom' && e.state === 'warning'));
    assert.equal(opening.filter(e => e.key === 'blight' && e.state === 'warning').length, size);
    assert.equal(advance(2000).filter(e => e.key === 'spore').length, size >= 3 ? 16 : 12);
    assert.ok(advance(4200).some(e => e.key === 'root' && e.state === 'warning'));
    assert.ok(advance(5100).some(e => e.key === 'root' && e.state === 'active'));
    const warning = advance(7000).find(e => e.key === 'breath')!;
    const active = advance(8200).find(e => e.key === 'breath')!;
    assert.equal(warning.state, 'warning');
    assert.equal(active.state, 'active');
    assert.ok(active.angle! > warning.angle!);
    const pods = advance(9900).filter(e => e.key === 'pod');
    assert.equal(pods.length, 2 + Math.floor(size / 2));
    shoot(pods[0]);
    assert.equal(players[0].run.gold, 100);
    assert.equal(players[0].run.kills, 0);
    assert.equal(advance(13600).filter(e => e.key === 'swarmling').length, pods.length - 1);
    assert.ok(fight.entities().some(e => e.key === 'blight' && e.state === 'active'));
    fight.boss!.hp *= 0.3;
    advance(14000);
    assert.equal(fight.drainEffects().filter(e => e.text === 'OVERGROWTH').length, 1);
    assert.equal(shoot(fight.boss!), 'cleared');
    assert.deepEqual(fight.entities(), []);
  }
});

test('the Convergence illuminates all five murals and inherits the bloom', () => {
  const { fight, advance, shoot } = arena(60);
  const seen = new Set<number>();
  let bloom = false;
  for (let t = 100; t <= 11000; t += 100) {
    for (const e of advance(t)) {
      if (e.key === 'seal') seen.add(e.phase!);
      if (e.key === 'bloom') bloom = true;
    }
  }
  assert.equal(seen.size, 5);
  assert.ok(bloom);
  assert.equal(shoot(fight.boss!), 'won');
  assert.deepEqual(fight.entities(), []);
});

test('visible mural pixels and diamond borders lie inside the innermost final ellipse', () => {
  Object.values(minibosses).forEach((boss, i) => {
    const { dx, dy } = muralPoint(i);
    const inside = (x: number, y: number) =>
      assert.ok(Math.hypot((Math.round(dx) + x) / 101, (Math.round(dy) + y) / 56.56) < 0.95);
    for (const side of [-17, 17]) {
      inside(side, 0);
      inside(0, side);
    }
    boss.art.forEach((row, y) => [...row].forEach((pixel, x) => {
      if (pixel === '.') return;
      inside(x - 10, y - 9);
      inside(9 - x, y - 9);
    }));
  });
});

test('a player walking onto a spawn warning gets a new warning elsewhere', () => {
  const { players, advance } = arena(1);
  const original = advance(230).find(e => e.key === 'arrival')!;
  players[0].x = original.x;
  players[0].y = original.y;
  const next = advance(650).find(e => e.key === 'arrival')!;
  assert.ok(Math.hypot(original.x - next.x, original.y - next.y) >= 45);
});

test('Floor 40 roots lead lateral movement and warn distant players during breath', () => {
  for (const size of [1, 4]) {
    const {fight, players, advance} = arena(40, size);
    const p = players[0];
    advance(3700);
    p.x = -80;
    p.y = 40;
    while (fight.time < 4200) {
      p.input = {x:0, y:1, aim:0, fire:false, at:fight.time};
      fight.step(COMBAT_STEP);
    }
    const roots = fight.entities().filter(e => e.key === 'root' && e.state === 'warning' && e.x === p.x);
    assert.equal(roots.length, 2);
    assert.ok(roots[1].y - roots[0].y > 60);
    advance(6300);
    p.x = 550;
    p.y = 40;
    const sweep = advance(7000);
    assert.ok(sweep.some(e => e.key === 'breath' && e.radius === 175));
    assert.ok(sweep.some(e => e.key === 'root' && e.state === 'warning' && e.x > 500));
  }
});

test('live pods fire at the party while destroyed pods cancel both bursts', () => {
  const {fight,players,shoot,advance} = arena(40);
  const boss = fight.boss!;
  boss.next = Infinity;
  fight['plagueIndex'] = 3;
  fight['plague'](boss,players[0],0);
  const pods = fight.enemies.filter(e => e.key === 'pod');
  assert.equal(pods.length,2);
  shoot(pods[0]);
  advance(850);
  assert.equal(fight.shots.length,0);
  advance(920);
  assert.equal(fight.shots.filter(s => s.key === 'spore').length,3);
  shoot(pods[1]);
  fight.shots = [];
  advance(2300);
  assert.equal(fight.shots.length,0);
});

test('moving away from a predicted Void Walker gate does not drag the portal', () => {
  const {fight,players,advance,shoot} = arena(50);
  const boss = fight.boss!, p = players[0];
  boss.next = Infinity;
  boss.shot = 2;
  fight['voidWalker'](boss,p);
  advance(450);
  p.input = {x:1,y:0,fire:false,aim:0,at:fight.time};
  const gate = advance(550).find(e=>e.key==='rift')!;
  assert.ok(gate.x > p.x + 90);
  p.input.x = -1;
  assert.equal(advance(800).find(e=>e.key==='rift')!.x,gate.x);
  shoot(boss);
  assert.equal(fight['jobs'].length,0);
});
