import test from 'node:test';
import assert from 'node:assert/strict';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { weapons,weaponIds } from '../../client/src/game/data/weapons';
import {createRun} from '../../client/src/game/run';

test('even the shortest weapon can punish a recovered boss without contact, at every tower gate',()=>{
  for(const weapon of weaponIds.filter(id=>weapons[id].reach))for(const depth of [10,20,30,40,50,60,70]){
    const p=createFighter(createRun());
    p.run.weapon=weapon;
    const c=new Combat(depth,()=>[p]);
    const b=c.boss!;
    b.x=230;
    b.y=p.y;
    p.x=b.x-c.enemyRadius(b)-18;
    b.recoverUntil=700;
    p.nextFire=0;
    p.input={at:0,x:0,y:0,fire:true,aim:0};
    const hp=p.run.hp;
    for(let k=0;k<36;k++)c.step(COMBAT_STEP);
    assert.ok(b.hp<b.def.hp,weapon+' vs '+depth);
    assert.equal(p.run.hp,hp,weapon+' vs '+depth);
  }
});
test('a nearby melee target has a shorter chase and gets an opening after a long duel',()=>{
  const p=createFighter(createRun());
  p.run.weapon='sword';
  const c=new Combat(10,()=>[p]);
  c.time=1100;
  c.step(COMBAT_STEP);
  assert.ok(c.entities().some(e=>e.key==='charge' && e.scale<=159));
  c.time=55000;
  c.step(COMBAT_STEP);
  const boss=c.boss!;
  c.damage(boss,10,p);
  assert.equal(boss.def.hp-boss.hp,40);
});
test('both directions of fire stop at masonry, which can be cut down or left to expire',()=>{
  const p=createFighter(createRun(),110,144);
  const c=new Combat(1,()=>[p]);
  c.addBarrier({x:160,y:p.y},14,2000,12);
  c.launchShot({x:220,y:p.y},{angle:Math.PI,pierce:1,key:'ebullet',damage:9,speed:600,expires:800});
  for(let k=0;k<12;k++)c.step(COMBAT_STEP);
  assert.equal(c.shots.length,0);
  assert.equal(p.run.hp,p.run.maxHp);
  assert.equal(c.barriers[0].hp,12);
  p.run.weapon='sword';p.nextFire=0;p.input={at:c.time,x:0,y:0,aim:0,fire:true};
  for(let k=0;k<17;k++)c.step(COMBAT_STEP);
  assert.equal(c.barriers.length,0);
});
