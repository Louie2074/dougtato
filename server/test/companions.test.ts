import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Combat, createFighter, type Enemy } from '../../client/src/game/combat';
import { createRun, heroes } from '../../client/src/game/run';
import { ENEMIES } from '../../client/src/game/data/enemies';
import { allies } from '../../client/src/game/art/companions';
import { assistedTarget } from '../../client/src/game/assist';

const hero = (name:string) => createFighter(createRun(heroes.findIndex(h=>h.name===name)));
const enemy = (hp=1):Enemy => ({
  id:987,key:'runner',def:ENEMIES.runner,x:275,y:135,hp,frozen:0,next:0,shot:0,eliteNext:0,
});

test('Engineer constructs, turret kill credit and replication persist until expiration',()=>{
  const p=hero('Engineer');
  p.run.items={mechanicalArmy:1,assemblyLine:1};
  const c=new Combat(1,()=>[p]);
  c.companions.summon(p,'turret',9000);
  const target=enemy();
  c.enemies.push(target);
  assert.deepEqual(assistedTarget(p,c.enemies),{x:275,y:135});
  c.companions.step(16);
  assert.equal(assistedTarget(p,c.enemies),undefined);
  assert.equal(p.run.kills,1);
  assert.equal(p.run.damageSources?.Companions,1);
  const followers=c.entities().filter(e=>e.ally);
  assert.equal(followers.length,5);
  assert.equal(new Set(followers.map(f=>f.id)).size,5);
  assert.equal(followers.filter(e=>e.key==='ally-drone').length,4);
  c.time=5000; c.companions.step(16);
  assert.equal(c.companions.count(p),4);
  c.time=9001; c.companions.step(16);
  assert.equal(c.companions.count(p),3);
  p.connected=false;
  assert.equal(c.companions.entities().length,0);
});

test('Necromancer raises only three foes and companion kills cannot trigger additional summons',()=>{
  const p=hero('Necromancer');
  p.run.items={graveWax:2};
  const c=new Combat(1,()=>[p]);
  c.damage(enemy(),50,p);
  assert.equal(c.companions.count(p),1);
  c.enemies.push(enemy());
  c.companions.step(16);
  assert.equal(p.run.kills,2);
  assert.equal(c.companions.count(p),1);
  for (let i=0;i<6;i++) c.damage(enemy(),50,p);
  assert.equal(c.companions.count(p),3);
  c.time=11999; c.companions.step(16);
  assert.equal(c.companions.count(p),3);
  c.time=12000; c.companions.step(16);
  assert.equal(c.companions.count(p),0);
});

test('bounded regional swarm, recall, timed boosts and a decoy use separate slots',()=>{
  const p=hero('Summoner');
  p.run.items={alphaWolf:1};
  const c=new Combat(59,()=>[p]);
  const target=enemy(500);
  c.enemies.push(target);
  c.companions.step(16);
  assert.equal(c.companions.familiarCount(p),7);
  c.companions.summon(p,'wolf',6000,50);
  c.companions.summon(p,'decoy',3000);
  assert.equal(c.companions.count(p),12);
  assert.ok(c.companions.decoy(target));
  c.companions.recall(p);
  for (const e of c.companions.entities()) assert.ok(e.x===p.x && e.y===p.y);
  c.time=3000;
  assert.equal(c.companions.decoy(target),undefined);
  c.time=6000; c.companions.step(16);
  assert.equal(c.companions.count(p),7);
  const damage=(boost:boolean)=>{
    const player=hero('Summoner');
    if(boost) player.buffs.frenzy=6000;
    const game=new Combat(1,()=>[player]);
    game.enemies.push(enemy(500));
    game.companions.step(16);
    return player.run.damage;
  };
  assert.ok(damage(false)>0);
  assert.equal(damage(true),2*damage(false));
});

test('beacons target a wounded teammate without overlap, revives or exceeding HP budgets',()=>{
  const a=hero('Medic'), b=hero('Medic'), p=hero('Tank'), down=hero('Doug');
  p.run.hp=1; down.run.hp=0;
  const c=new Combat(1,()=>[a,b,p,down]);
  c.companions.summon(a,'beacon',20000);
  c.companions.summon(b,'beacon',20000);
  c.companions.step(16);
  assert.equal(p.run.hp,5);
  for(let i=1;i<=19;i++){ c.time=i*1000; c.companions.step(16); }
  assert.equal(p.run.hp,73);
  assert.equal(down.run.hp,0);
  assert.equal(c.companions.entities().length,0);
  a.run.items={fieldHospital:1,medicalLicense:3};
  a.run.hp=1;
  for(let i=0;i<14;i++){ c.time=20000+1000*i; c.companions.step(16); }
  assert.equal(a.run.hp,31);
  assert.equal(p.run.hp,73);
  c.time=35000; c.companions.step(16);
  assert.ok(a.run.hp>31);
});

test('blood bats have a cooldown, companions respect enemy burrow and all ally art is complete',()=>{
  const p=hero('Vampire');
  p.run.items={draculasHeart:1};
  const c=new Combat(1,()=>[p]);
  const e=enemy(500);
  e.tell='buried'; c.enemies.push(e);
  c.companions.hit(p,e); c.companions.hit(p,e);
  c.companions.step(16);
  assert.equal(c.companions.count(p),2);
  assert.equal(e.hp,500);
  e.tell=undefined; c.time=300; c.companions.step(16);
  assert.ok(e.hp<500);
  c.time=4500; c.companions.hit(p,e);
  assert.equal(c.companions.count(p),0);
  c.time=5000; c.companions.hit(p,e);
  assert.equal(c.companions.count(p),2);
  for(const [name,rows] of Object.entries(allies)){
    assert.ok(rows.length>=6,name);
    for(const row of rows) assert.equal(row.length,rows[0].length,name);
  }
});
