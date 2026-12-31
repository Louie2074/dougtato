import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Combat, COMBAT_STEP, createFighter } from '../../client/src/game/combat';
import { createRun, gunStats } from '../../client/src/game/run';
import { type Inventory } from '../../client/src/game/data/gear';

function arena(bag: Inventory) {
  const r = createRun();
  r.items = bag;
  const p = createFighter(r);
  const fight = new Combat(1, () => [p]);
  const target = (x = 320, hp = 100) => {
    const e = fight['spawn']('runner', { x, y: p.y });
    e.hp = hp;
    return e;
  };
  return { r, p, fight, target };
}

test('last round uses volleys, capacitor spends one charge even when a volley splits', () => {
  const { r, p, fight } = arena({ lastRound: 1, capacitor: 1 });
  r.modifiers = ['split'];
  r.equipped[0] = 'sprint';
  p.input = {x:0,y:0,aim:0,fire:true,at:0};
  p.volley = 9;
  p.nextFire = 0;
  fight.cast(p, 0, 0);
  fight.step(COMBAT_STEP);
  assert.deepEqual(fight.shots.map(s => s.power), [3.8,3.8]);
  p.nextFire = 0;
  fight.step(COMBAT_STEP);
  assert.deepEqual(fight.shots.slice(2).map(s => s.power), [1,1]);
});

test('blast echo and kill powder cannot retrigger each other or a cluster', () => {
  const {p, fight, target} = arena({volatilePowder:1,longFuse:1});
  target(320, 2);
  const witness = target(345);
  fight['splash']({x:320,y:p.y}, 20, 40, p);
  assert.equal(witness.hp, 86);
  const fresh = target(320);
  fight['stepEnemy'](fresh, 0);
  fight.step(501);
  assert.equal(fresh.hp, 90);
  assert.equal(fight['jobs'].length, 0);
});

test('critical bell, trophy, manual and hot streak trigger on eligible kills only', () => {
  const {r,p,fight,target} = arena({executionersBell:1,huntingTrophy:1,fieldManual:2,hotStreak:1});
  p.cooldown = [5000,2000];
  const elite = target(320,1), witness = target(345);
  elite.elite = 'rush';
  fight['damage'](elite,10,p,true,true);
  assert.equal(witness.hp,73);
  assert.deepEqual(p.cooldown, [1000,0]);
  fight['damage'](elite,10,p,true,true);
  assert.equal(r.kills,1);
  assert.equal(witness.hp,73);
  p.nextFire=0;
  p.input={x:0,y:0,fire:true,aim:0,at:0};
  fight.step(COMBAT_STEP);
  assert.ok(Math.abs(p.nextFire - fight.time - gunStats(r).fireDelay / 1.04) < 1e-6);
});

test('ember deaths spread a finite burn with the original owner', () => {
  const {p,fight,target} = arena({cinderBox:1});
  const a = target(320,1), b = target(345);
  fight['damage'](a,10,p,true,false,'flamethrower');
  fight['stepEnemy'](b,200);
  assert.equal(b.hp,99);
  assert.equal(b.embers?.owner, p);
  fight.time = 2100;
  fight['stepEnemy'](b,200);
  assert.equal(b.hp,99);
});

test('status bonuses expire, and opening bonus ends after five seconds', () => {
  const {p,fight,target} = arena({icePick:1,bloodhound:1,openingSalvo:1});
  const e = target();
  e.poison = {until:1000,player:p};
  e.frozen = 1000;
  fight['damage'](e,10,p);
  assert.equal(e.hp,81);
  fight.time=6000;
  fight['damage'](e,10,p);
  assert.equal(e.hp,71);
});

test('stone skin belongs to every hero, grants up to four armor and resets on movement', () => {
  const {p,r,fight} = arena({stoneSkin:1});
  for(let i=0;i<5;i++) fight['stepPlayer'](p,1000);
  assert.equal(p.passives.stationaryMs,4000);
  fight['hurt'](p,20);
  assert.equal(r.hp,83);
  p.input={x:1,y:0,fire:false,aim:0,at:0};
  fight['stepPlayer'](p,COMBAT_STEP);
  assert.equal(p.passives.stationaryMs,0);
});

test('contact and direct HP loss are distinct, bubble triggers once, shields cannot farm retaliation', () => {
  const {p,r,fight,target} = arena({deadMansSwitch:1,thornedCrown:1,flashFreeze:4,emergencyBubble:1});
  const e = target(p.x);
  r.hp = 30;
  fight['hurt'](p,10,'runner',e);
  assert.equal(e.hp,67);
  assert.equal(e.frozen,2100);
  assert.equal(r.shield,12);
  fight.time=3000;
  fight['hurt'](p,5,'runner',e);
  assert.equal(e.hp,67);
  assert.equal(r.shield,7);
  r.hp=30;
  fight.time=5000;
  fight['hurt'](p,17);
  assert.equal(r.shield,0);
  assert.equal(e.hp,49);
});

test('dodging phases contact only, unstable reactor increases incoming hits', (t) => {
  const {p,r,fight,target} = arena({ghostBoots:1,rabbit:1,unstableReactor:1});
  const e = target();
  t.mock.method(Math,'random',()=>.999);
  fight['hurt'](p,20);
  delete r.items.rabbit;
  fight.time=600;
  fight['hurt'](p,20,'runner',e);
  assert.equal(r.hp,100);
  fight['hurt'](p,20);
  assert.equal(r.hp,77);
});

test('full-HP food grants limited battery shield and is left for later at cap', () => {
  const {p,r,fight} = arena({spareBattery:1});
  for (let i=0;i<5;i++) fight['drops'].push({id:i,x:p.x,y:p.y,owner:p,ends:1000,food:0});
  fight['pickUpDrops']();
  assert.equal(r.shield,12);
  assert.equal(fight['drops'].length,1);
  r.hp=90;
  fight['pickUpDrops']();
  assert.equal(r.hp,95);
});

test('a teammate breaking a crate can pay personal scrap and rare map loot', t=>{
  const a=createFighter(createRun()), b=createFighter(createRun());
  b.run.items={scrapCollector:1,treasureMap:1};
  const fight=new Combat(1,()=>[a,b]);
  t.mock.method(Math,'random',()=>0);
  const gold=b.run.gold;
  fight['breakObject'](fight.objects[0],a);
  assert.equal(b.run.gold,gold+2);
  assert.equal(Object.keys(b.run.items).length,3);
  assert.equal(Object.keys(a.run.items).length,1);
});

test('crit coin strikes a second target at most once during the delay', t => {
  const {p,r,fight,target} = arena({ricochetCoin:1});
  t.mock.method(Math,'random',()=>0);
  const first = target(), second = target(365);
  for (let i=0;i<2;i++) {
    const shot = { ...first, player:p, angle:0, pierce:1, expires:400, damage:1 };
    fight['hitRifleTargets'](shot,first,p,gunStats(r));
  }
  assert.equal(second.hp,88);
  assert.equal(r.damageSources?.['Ricochet Coin'],12);
});

test('solo food safety net requires a late scheduled kill and once-only collection',t=>{
  const {p,r,fight,target} = arena({});
  t.mock.method(Math,'random',()=>.99);
  r.hp=60;
  fight.time=fight.plan.duration-8000;
  for(let i=0;i<3;i++){
    const e=target(420,1);
    e.wave=i>0;
    fight['damage'](e,10,p);
    assert.equal(fight['drops'].length, Number(i>0));
  }
  fight['finishFloor']();
  assert.equal(r.hp,65);
  assert.equal(fight['drops'].length,0);
});

test('wave end collects only live player-owned food that has not expired',()=>{
  const a=createFighter(createRun()), b=createFighter(createRun());
  const fight=new Combat(1,()=>[a,b]);
  a.run.hp=20;
  b.run.hp=0;
  for (const [id,owner] of [a,a,b].entries())
    fight['drops'].push({x:400,y:150,food:1,id,owner,ends:id*100});
  fight['finishFloor']();
  assert.equal(a.run.hp,30);
  assert.equal(b.run.hp,0);
});

test('Bandage grants its extra regen only below half health',()=>{
  const {p,r,fight} = arena({bandage:1});
  r.hp=20;
  for(let i=0;i<16;i++) fight['stepPlayer'](p,1000);
  assert.equal(r.hp,26);
});
