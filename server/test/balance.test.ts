import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, COMBAT_STEP, createFighter } from '../../client/src/game/combat';
import { wavePlan } from '../../client/src/game/data/enemies';
import { floorKind } from '../../client/src/game/data/floors';
import { finalBoss } from '../../client/src/game/data/minibosses';
import { MODIFIER_BY_ID } from '../../client/src/game/data/modifiers';
import { applyShopAction } from '../../client/src/game/data/shopActions';
import { rollStock } from '../../client/src/game/data/stock';
import { createRun } from '../../client/src/game/run';

test('fast clears still face a full wave and every player earns the same base payout', () => {
  // Exercise the base wave and a seeded golden spawn for each party size.
  for (const [seed, bonus] of [['base', 0], ['first', 5]] as const) for (const size of [1, 2, 3, 4]) {
    const players = Array.from({ length: size }, () => createFighter(createRun()));
    players[0].run.runId = seed;
    const fight = new Combat(1, () => players);
    // Isolate wave timing and payouts from fire targeting the stationary test party.
    for (const player of players) player.invuln = Infinity;
    const plan = wavePlan(1, size);
    const shooter = players[0];
    shooter.run.items.idol = 1;
    assert.equal(fight.remaining, plan.size);
    while (fight.time < 31000) {
      for (const enemy of fight.enemies) {
        fight.shots.push({ id: 999, key: 'bullet', x: enemy.x, y: enemy.y, angle: 0, speed: 0,
          damage: 999, player: shooter, pierce: 1, expires: Infinity });
      }
      if (fight.step(COMBAT_STEP) === 'cleared') break;
    }
    assert.equal(fight.remaining, 0);
    assert.ok(Math.abs(fight.time - plan.duration) < 0.001);
    assert.equal(shooter.run.kills, plan.size);
    const payout = plan.gold + bonus;
    for (const p of players)
      assert.equal(p.run.gold, 100 + payout + (p === shooter ? Math.floor(payout / 5) : 0));
    const boss = new Combat(60, () => players).boss!;
    assert.equal(boss.hp, Math.round(finalBoss.hp * [1, 2.45, 4.05, 5.4][size - 1]));
    assert.equal(boss.def.hp, boss.hp);
  }
});

test('locked prices survive district changes and mod charges match the card', t => {
  t.mock.method(Math, 'random', () => 0.2);
  const run = createRun();
  run.gold = 1000;
  run.floor = 54;
  const stock = rollStock(run);
  const index = stock.offers.findIndex(o => o.kind === 'mod');
  const offer = stock.offers[index];
  assert.ok(offer.kind === 'mod');
  assert.equal(offer.cost, Math.round(MODIFIER_BY_ID[offer.id].cost * 1.74));
  assert.ok(applyShopAction(run, stock, { type: 'buy', index }));
  assert.equal(run.gold, 1000 - offer.cost);
  assert.equal(stock.refreshCost, 35);
  assert.ok(rollStock(run, 0, true).offers.every(o => o.cost === 0));
  const early = createRun();
  const held = rollStock(early);
  applyShopAction(early, held, { type: 'lock', index: 0 });
  early.floor = 54;
  assert.equal(rollStock(early).offers[0].cost, held.offers[0].cost);
});

test('party size increases pressure while preserving wave duration and income', () => {
  let total = 0;
  for (let floor = 1; floor < 60; floor++) {
    if (floorKind(floor) !== 'combat') continue;
    const solo = wavePlan(floor, 1);
    assert.ok(solo.duration >= 30000 && solo.duration <= 36000);
    total += solo.duration;
    for (const party of [1, 2, 3, 4]) {
      const plan = wavePlan(floor, party);
      assert.equal(plan.duration, solo.duration);
      assert.equal(plan.gold, solo.gold);
      assert.ok(plan.size * plan.hp >= solo.size * party * 0.89);
      assert.ok(Math.abs(plan.interval * (plan.size - 1) + 1800 - plan.duration) < 1e-6);
    }
  }
  assert.equal(total, 1767000);
  assert.deepEqual([1, 19, 21, 59].map(f => wavePlan(f, 1).size), [30, 38, 40, 63]);
  assert.deepEqual([1, 19, 21, 59].map(f => wavePlan(f, 4).size), [77, 98, 103, 168]);
});

test('one survivor can clear a crowded dungeon without killing or collecting full gold', () => {
  for (const size of [1, 2, 3, 4]) {
    const party = Array.from({length: size}, () => createFighter(createRun()));
    const fight = new Combat(26, () => party);
    const plan = wavePlan(26, size);
    party[0].run.hp = 1;
    party[0].invuln = Infinity;
    for (const p of party.slice(1)) { p.run.hp = 0; p.x = 35; }
    fight.time = plan.duration - 1200;
    fight['spawn']('shambler', {x:30,y:100}, true);
    assert.equal(fight.waveSeconds, 2);
    assert.equal(fight.step(1199), 'playing');
    assert.equal(fight.waveSeconds, 1);
    assert.ok(fight.enemies.length && fight.patches.length);
    assert.equal(fight.step(1), 'cleared');
    assert.equal(fight.waveSeconds, 0);
    assert.equal(fight.entities().length, 0);
    assert.equal(fight.step(COMBAT_STEP), 'cleared');
    for (const p of party) {
      assert.equal(p.run.kills, 0);
      assert.equal(p.run.gold, 100 + plan.survivalGold);
    }
    assert.ok(party[0].run.flags.includes('close'));
  }
});

test('empty arenas cannot end early and a lethal last hit beats the timer', () => {
  const player = createFighter(createRun());
  const fight = new Combat(1, () => [player]);
  fight['pending'] = 0;
  assert.equal(fight.step(1000), 'playing');
  fight.time = 29999;
  player.run.hp = 1;
  fight.shots.push({ id:999, x:player.x, y:player.y, key:'ebullet', angle:0, speed:0,
    damage:10, pierce:1, expires:Infinity });
  assert.equal(fight.step(1), 'defeated');
  assert.equal(player.run.gold, 100);
});

test('cleared saves cannot pay twice and bosses never time out', () => {
  const p = createFighter(createRun());
  const restored = new Combat(1, () => [p]);
  restored.clearWave();
  assert.equal(restored.waveSeconds, 0);
  assert.equal(restored.step(30000), 'cleared');
  assert.equal(p.run.gold, 100);
  for (const floor of [10,20,30,40,50,60]) {
    const boss = new Combat(floor, () => [p]);
    boss.time = 120000;
    assert.equal(boss.waveSeconds, undefined);
    assert.equal(boss.step(COMBAT_STEP), 'playing');
  }
});

test('regular shops offer at most one mod, with lower odds on a full rifle', t => {
  let roll = 0.75;
  t.mock.method(Math, 'random', () => roll);
  const run = createRun();
  const mods = () => rollStock(run).offers.filter(o => o.kind === 'mod');
  assert.equal(mods().length, 0);
  roll = 0.74;
  assert.equal(mods().length, 1);
  run.modifiers = ['rear', 'burst', 'wide', 'bounce', 'explode', 'poison'];
  roll = 0.4;
  assert.equal(mods().length, 0);
  roll = 0.39;
  const held = mods()[0];
  assert.ok(held);
  run.locks[0] = held;
  assert.deepEqual(mods(), [held]);
  assert.equal(rollStock(run).offers.length, 4);
});

test('boss clears fully heal solo players and downed teammates before rewards or victory', () => {
  for (const floor of [10, 20, 30, 40, 50, 60]) {
    const hero = createFighter(createRun(4), 240, 120);
    const ally = createFighter(createRun(2));
    const party = floor === 10 ? [hero] : [hero, ally];
    hero.run.hp = 12;
    ally.run.hp = 0;
    const combat = new Combat(floor, () => party);
    combat.boss!.hp = 1;
    hero.run.equipped[0] = 'pulse';
    combat.cast(hero, 0, 0);
    assert.equal(combat.step(COMBAT_STEP), floor === 60 ? 'won' : 'cleared');
    for (const player of party) assert.equal(player.run.hp, player.run.maxHp);
  }
});

test('Golden Shackles carries fractional payouts across small kills and stacks with Penny', () => {
  const player = createFighter(createRun());
  const run = player.run;
  const start = run.gold;
  const fight = new Combat(1, () => [player]);
  run.items.shackles = 1;
  for (let i = 0; i < 5; i++) fight['pay'](1);
  assert.equal(run.gold, start + 8);
  run.items.penny = 1;
  for (let i = 0; i < 25; i++) fight['pay'](1);
  assert.equal(run.gold, start + 50);
  assert.equal(run.earned, 50);
  assert.equal(run.idolCredit, 0);
});

test('pressure preserves the opening district, boss damage rules and optional ambushes', () => {
  assert.equal(wavePlan(9, 4).pressure, 0);
  assert.equal(wavePlan(9, 4).flank, false);
  assert.equal(wavePlan(11, 4).flank, true);
  assert.equal(wavePlan(59, 1).flank, true);
  assert.equal(wavePlan(59, 4, true).pressure, 0);
  assert.equal(finalBoss.hp, 41700);
  const player = createFighter(createRun());
  const fight = new Combat(60, () => [player]);
  fight['enemyShot'](fight.boss!, 0, 108);
  assert.equal(fight.shots[0].speed, 108);
});

test('co-op warnings come from opposite sides in pairs and elites alternate within a pair', t => {
  const party = [createFighter(createRun()), createFighter(createRun())];
  const fight = new Combat(31, () => party);
  t.mock.method(Math, 'random', () => 0);
  const first = fight['safeEdge']();
  const second = fight['safeEdge']();
  assert.ok(first.y < second.y);
  fight['spawn']('spitter', first, true);
  fight['spawn']('runner', second, true);
  assert.deepEqual(fight.enemies.map(e => e.elite), ['volley', 'rush']);
  fight['enemyShot'](fight.enemies[0], 0, 90);
  assert.ok(fight.shots[0].speed > 90);
});

test('the final core exposes after 90 seconds without a free clear or amplified lifesteal', () => {
  const player = createFighter(createRun());
  const fight = new Combat(60, () => [player]);
  const boss = fight.boss!;
  player.run.hp = 40;
  player.run.items.vampire = 1;
  fight.time = 89998;
  fight.step(1);
  fight['damage'](boss, 100, player);
  assert.equal(boss.hp, boss.def.hp - 100);
  assert.equal(fight.step(1), 'playing');
  fight['damage'](boss, 100, player);
  assert.equal(boss.hp, boss.def.hp - 500);
  assert.equal(player.run.hp, 43);
  fight['enemyShot'](boss, 0, 108);
  assert.equal(fight.shots.at(-1)?.damage, 21);
});

test('only later mini-bosses expose their core at 55 seconds', () => {
  for (const floor of [10, 20, 30, 40, 50, 60]) {
    const player = createFighter(createRun());
    const fight = new Combat(floor, () => [player]);
    const boss = fight.boss!;
    fight.time = 54999;
    assert.equal(fight.step(1), 'playing');
    fight['damage'](boss, 10, player);
    const exposed = floor >= 20 && floor <= 50;
    assert.equal(boss.def.hp - boss.hp, exposed ? 40 : 10);
    fight['enemyShot'](boss, 0, 90);
    assert.equal(fight.shots.at(-1)?.damage, 8 + floor / 10 + (exposed ? 7 : 0));
  }
});

test('meltdown requires a hit to finish the fight and only affects the final boss', () => {
  for (const floor of [50, 60]) {
    const player = createFighter(createRun());
    const fight = new Combat(floor, () => [player]);
    const boss = fight.boss!;
    fight.time = 119999;
    assert.equal(fight.step(1), 'playing');
    fight['damage'](boss, 10, player);
    assert.equal(boss.def.hp - boss.hp, floor === 60 ? 240 : 40);
    fight['enemyShot'](boss, 0, 108);
    assert.equal(fight.shots.at(-1)?.damage, floor === 60 ? 42 : 20);
  }
});

test('bosses close long gaps faster without accelerating through the player', () => {
  for (const floor of [10,20,30,40,50,60]) {
    const player = createFighter(createRun());
    const fight = new Combat(floor, () => [player]);
    const boss = fight.boss!;
    const travel = (gap: number) => {
      boss.x = 100;
      boss.y = player.y = 132;
      player.x = boss.x + gap;
      fight['stepBoss'](boss, player, .1);
      return boss.x - 100;
    };
    const near = travel(60);
    assert.ok(Math.abs(near - boss.def.speed / 10) < .001);
    assert.ok(Math.abs(travel(300) - near * 1.38) < .001);
  }
});

test('interceptors cut across live input but stop leading up close or on stale input', () => {
  const player = createFighter(createRun());
  const fight = new Combat(11, () => [player]);
  fight['spawn']('shambler', {x:100, y:130});
  const foe = fight.enemies[0];
  foe.id = 3;
  function drift(gap: number, age: number) {
    foe.x = 100;
    foe.y = player.y = 130;
    player.x = foe.x + gap;
    player.input = {x:0, y:1, fire:false, aim:0, at:fight.time-age};
    fight['stepEnemy'](foe, 100);
    return foe.y - 130;
  }
  assert.ok(drift(160, 0) > 0);
  assert.equal(drift(160, 260), 0);
  assert.equal(drift(50, 0), 0);
});

test('burst guard cushions fast late openings, then expires before core exposure', () => {
  for (const floor of [10, 20, 30, 40, 50, 60, 70]) for (const size of [1, 2, 3, 4]) {
    const team = Array.from({length:size}, () => createFighter(createRun()));
    const fight = new Combat(floor, () => team);
    const boss = fight.boss!;
    const hit = () => {
      const before = boss.hp;
      fight['damage'](boss, 100, team[0]);
      return before - boss.hp;
    };
    const guarded = floor >= (size > 1 ? 30 : 40) && floor <= 60;
    assert.equal(hit(), 100);
    boss.hp = boss.def.hp / 2;
    assert.equal(fight.bossHealth.guard, guarded ? 65 : undefined);
    assert.equal(hit(), guarded ? 35 : 100);
    fight.time = size === 1 ? (floor === 60 ? 35000 : 16000) : (floor === 60 ? 55000 : 26000);
    // A steady pace through half the boss health costs no extra damage.
    fight.time /= 2;
    assert.equal(fight.bossHealth.guard, undefined);
    fight.time *= 2;
    boss.hp = 150;
    assert.equal(hit(), 100);
    assert.equal(fight.bossHealth.guard, undefined);
  }
});

test('a late interception replaces one arrival, respects teammates and uses live movement', () => {
  const p = createFighter(createRun(), 240, 140);
  const ally = createFighter(createRun(), 100, 100);
  for (const [floor, spacing] of [[31,6],[41,5],[51,4]]) {
    const fight = new Combat(floor, () => [p,ally]);
    fight['pending'] = wavePlan(floor,2).size - spacing + 1;
    p.input = {x:1,y:0,at:0,fire:false,aim:0};
    ally.x = 100;
    assert.deepEqual(fight['waveArrival'](), {x:366,y:140});
    ally.x = 365;
    assert.notDeepEqual(fight['waveArrival'](), {x:366,y:140});
    ally.x = 100;
    fight.time = 300;
    assert.notDeepEqual(fight['waveArrival'](), {x:366,y:140});
  }
});

test('healing bonuses cannot bypass the lifesteal ceiling', () => {
  const player = createFighter(createRun(4));
  player.run.items.aid = 5;
  player.run.hp = 20;
  const fight = new Combat(40, () => [player]);
  for (const t of [0, 100, 999, 1000, 1100]) {
    fight.time = t;
    fight['damage'](fight.boss!, 400, player);
    assert.equal(player.run.hp, t < 1000 ? 23 : 26);
  }
});

test('solo Adventurer and partial-health boss practice skip burst guard', () => {
  for (const tier of [0,1]) {
    const p=createFighter(createRun());
    p.run.rules={mode:'tower',tier};
    if (tier) { p.run.testing=true; p.run.practiceBossHp=.25; }
    const fight = new Combat(50,()=>[p]);
    fight.boss!.hp = fight.boss!.def.hp / 4;
    assert.equal(fight.bossHealth.guard, undefined);
  }
});
