import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, createFighter, COMBAT_STEP, type Fighter } from '../../client/src/game/combat';
import { canAcquire } from '../../client/src/game/data/eligibility';
import { abilities } from '../../client/src/game/data/gear';
import { signatureAbilities, signatures, techniques } from '../../client/src/game/data/signatures';
import { abilitySeconds, createRun, heroes } from '../../client/src/game/run';
import type { Evolution } from '../../client/src/game/evolutions';

type Id = keyof typeof techniques;

function setup(id: Id, allies: Fighter[] = []) {
  const rule = signatures[id];
  const run = createRun(rule ? heroes.findIndex(h => h.name === rule.hero) : 0);
  run.floor = 40;
  run.evolution = rule?.evolution as Evolution;
  assert.ok(canAcquire(run,id), id);
  run.abilities.push(id);
  run.equipped[0] = id;
  const p = createFighter(run);
  const c = new Combat(40, () => [p,...allies]);
  const boss = c.boss!;
  Object.assign(boss,{x:p.x+53,y:p.y});
  return {p,c,run,boss};
}

function advance(c: Combat, ms: number, interval = COMBAT_STEP) {
  for (let i=0; i<Math.ceil(ms/interval); i++) c.step(interval);
}

test('every new ability casts through shared solo and team logic with a real effect and cooldown', t => {
  t.mock.method(Math,'random',() => .25);
  assert.deepEqual(Object.keys(techniques).sort(), Object.keys(signatureAbilities).sort());
  assert.equal(Object.keys(techniques).length, 110);
  for (const team of [false,true]) for (const id of Object.keys(techniques) as Id[]) {
    const ally = createFighter(createRun());
    ally.run.hp = 10;
    const {p,c,run,boss} = setup(id, team ? [ally] : []);
    run.hp = Math.ceil(run.hp/2);
    const minion = c['spawn']('runner',{x:p.x+38,y:p.y});
    minion.hp = 250;
    minion.poison = {player:p,until:2000};
    p.rewind = {x:201,y:105};
    c.companions.summon(p,'wolf',4500);
    c.launchShot(p,{key:'ebullet',angle:0,speed:100,expires:2500,damage:3,pierce:1});
    c.drainEffects();
    const state = () => JSON.stringify([run.hp,run.gold,run.damage,run.shield,p.x,p.y,p.buffs,p.dash,p.vanished,
      p.guard,p.invuln,p.sprint,c.shots.map(s => s.expires),c['jobs'].length,c.companions.entities(),ally.run.hp,
      minion.hp,minion.knockback,minion.frozen,minion.chilled,minion.shred,minion.markUntil,minion.embers?.until,
      boss.shred,boss.hp,boss.chilled]);
    const before = state(), key = id + (team ? ' co-op' : ' solo');
    c.cast(p,0,0,{x:boss.x,y:boss.y});
    assert.notEqual(state(), before, key);
    assert.equal(run.casts[id],1,key);
    assert.equal(p.cooldown[0],abilitySeconds(id,run)*1000,key);
    assert.ok(c.sounds.has('cast-'+id), key);
    const after = state();
    c.cast(p,0,0);
    const effects = c.drainEffects();
    assert.ok(effects.every(f => Number.isFinite(f.x+f.y)),key);
    const cues = JSON.parse(JSON.stringify(effects)) as typeof effects;
    assert.deepEqual(cues.filter(e => e.ability).map(e => [e.ability,e.aim]), [[id,0]], key);
    assert.equal(state(),after,key);
    assert.equal(run.casts[id],1,key);
    assert.equal(boss.frozen,0,key);
    assert.ok(!boss.knockback,key);
    advance(c,1300,1000/30);
    assert.ok([run.damage,run.hp,run.gold,p.x,p.y,boss.hp].every(Number.isFinite), key);
    assert.ok(c.entities().every(e => Number.isFinite(e.x+e.y)), key);
    assert.ok(c.drainEffects().every(f => Number.isFinite(f.x+f.y)),key);
  }
});

test('team heals select the weakest living recipient and overlap protection is per player', () => {
  const weak = createFighter(createRun()), down = createFighter(createRun()), offline = createFighter(createRun());
  weak.run.hp = 18;
  down.run.hp = 0;
  offline.run.hp = 1;
  offline.connected = false;
  const {c,p,run} = setup('triage',[weak,down,offline]);
  run.hp = 65;
  c.cast(p,0,0);
  assert.equal(weak.run.hp,42);
  assert.equal(run.hp,65);
  assert.equal(weak.run.healingSources?.Abilities,24);
  run.equipped[1] = 'redCross';
  c.cast(p,1,0);
  assert.equal(weak.run.hp,42);
  assert.ok(run.hp>65 && weak.buffs.haste>0);
  assert.equal(down.run.hp,0);
  assert.equal(offline.run.hp,1);
  assert.equal(offline.buffs.haste,undefined);
});

test('spending abilities cannot overdraw, replay on cooldown or reduce health below one', () => {
  const hp = setup('bloodSacrifice');
  hp.run.hp = 3;
  hp.c.cast(hp.p,0,0);
  assert.equal(hp.run.hp,1);
  assert.equal(hp.p.buffs.fury,6000);
  for (const gold of [0,3,200]) {
    const {c,p,run} = setup('liquidation');
    run.gold = gold;
    c.cast(p,0,0);
    c.cast(p,0,0);
    assert.equal(run.gold,Math.max(0,gold-10));
    assert.equal(run.spent,Math.min(gold,10));
    assert.ok(run.damageSources!.Abilities>0);
  }
});

test('bribes convert a minion without rewards and expose a boss when no recruit remains', () => {
  const {c,p,run,boss} = setup('bribe');
  const e = c['spawn']('runner',{x:p.x+26,y:p.y});
  const before = [run.kills,run.gold,run.xp];
  c.cast(p,0,0);
  assert.equal(e.hp,0);
  assert.equal(c.companions.count(p),1);
  assert.deepEqual([run.kills,run.gold,run.xp],before);
  c.time = p.cooldown[0]+1;
  c.cast(p,0,0);
  assert.ok(boss.shred!>c.time);
  assert.equal(c.companions.count(p),0);
});

test('damage zones, critical volleys and secondary projectiles stay bounded at different tick rates', () => {
  for (const hz of [30,60,120]) {
    for (const id of ['midnightDuel','nailBomb','fantheHammer','testFire','snowstorm','alkahest'] as const) {
      const {c,p,run,boss} = setup(id);
      run.modifiers = ['split','burst','replicate','fractal','storm','singularity'];
      c.cast(p,0,0,{x:boss.x,y:boss.y});
      assert.ok(c.shots.every(s => s.payload && s.source==='Abilities'),id);
      advance(c,1100,1000/hz);
      assert.ok((run.damageSources?.Abilities ?? 0)>0,id);
      assert.equal(run.damageSources?.['Rifle & mods'],undefined,id);
      assert.ok(c.shots.length<=16,id);
    }
  }
});

test('scheduled strikes cancel on disconnect and delayed attacks mark the impact before dealing damage', () => {
  const {c,p,boss,run} = setup('meteor');
  c.cast(p,0,0,{x:boss.x,y:boss.y});
  assert.equal(run.damage,0);
  assert.ok(c.drainEffects().some(e=>e.radius===54 && e.x===boss.x));
  p.connected = false;
  advance(c,600);
  assert.equal(run.damage,0);
});

test('new casts trigger the capacitor and the seventh-cast reset without recursion', () => {
  const {c,p,run} = setup('stasis');
  run.items.timeLoop = run.items.capacitor = 1;
  run.casts.haste = 6;
  p.cooldown[1] = 2000;
  c.cast(p,0,0);
  assert.equal(p.passives.charged,true);
  assert.deepEqual(p.cooldown,[0,0]);
  c.cast(p,0,0);
  assert.equal(run.casts.stasis,2);
  assert.ok(p.cooldown[0]>=1000);
  assert.equal(p.buffs.stasis,2000);
  assert.equal(abilities.stasis[2],10);
});

test('contact phase, projectile barriers and Endure protect only against their specified threats', () => {
  const bat = setup('batForm');
  bat.c.cast(bat.p,0,0);
  bat.c['hurt'](bat.p,12,'Contact',bat.boss);
  assert.equal(bat.run.taken,0);
  bat.c['hurt'](bat.p,12,'Hazard');
  assert.equal(bat.run.taken,12);

  const wall = setup('iceWall');
  wall.boss.x = wall.p.x + 240;
  wall.c.cast(wall.p,0,0);
  wall.c.launchShot(wall.p,{key:'ebullet',angle:0,speed:20,expires:2500,damage:4,pierce:1});
  wall.c.step(COMBAT_STEP);
  assert.equal(wall.c.shots.length,0);
  assert.equal(wall.run.taken,0);

  const last = setup('endure');
  last.c.cast(last.p,0,0);
  last.c['hurt'](last.p,1000);
  assert.equal(last.run.hp,1);
  assert.equal(last.p.buffs.endure,0);
  last.c.time = last.p.invuln + 1;
  last.c['hurt'](last.p,1000);
  assert.equal(last.run.hp,0);
});

test('dismantling pays once per prop even with concurrent scavengers', () => {
  const other = createFighter(createRun(heroes.findIndex(h => h.name==='Scavenger')));
  const {c,p,run} = setup('dismantle',[other]);
  c.objects = [{kind:'barrel',x:p.x+25,y:p.y,id:101,hp:10,max:10}];
  other.run.equipped[0] = 'dismantle';
  c.cast(p,0,0);
  c.cast(other,0,0);
  assert.equal(c.objects[0].hp,0);
  assert.equal(run.salvage,1);
  assert.equal(other.run.salvage,1);
});

test('Rewind returns to a historical position without refunding damage, gold or cooldowns', () => {
  const {c,p,boss,run} = setup('rewind');
  boss.frozen = Infinity;
  p.x = 102;
  advance(c,420);
  p.x = 179;
  advance(c,1900);
  run.gold = 12;
  run.hp = 15;
  c.cast(p,0,0);
  assert.equal(p.x,102);
  assert.equal(run.gold,12);
  assert.equal(run.hp,15);
  assert.ok(p.cooldown[0] > c.time);
});

test('Grave Tide respects the eight HP cap with first aid and fractional healing', () => {
  const {c,p,run} = setup('graveTide');
  run.items.aid = 8;
  run.hp = 10;
  run.healCredit = .9;
  for (let i = 0; i < 5; i++) c['spawn']('runner',{x:p.x+40,y:p.y}).hp = 1000;
  c.cast(p,0,0);
  assert.equal(run.healingSources?.Abilities,8);
});

test('Coin Toss telegraphs three landings and deals damage on impact', () => {
  const {c,p,boss,run} = setup('coinToss');
  c.cast(p,0,0,boss);
  const landings = c.drainEffects().filter(e => e.kind === 'grenade');
  assert.equal(landings.length,3);
  assert.equal(new Set(landings.map(e => e.to?.y)).size,3);
  assert.equal(run.damage,0);
  advance(c,400);
  assert.ok(run.damageSources!.Abilities > 0);
});
