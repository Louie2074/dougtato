import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Combat, createFighter } from '../../client/src/game/combat';
import { createRun, gunStats } from '../../client/src/game/run';
import { weaponIds, weapons, type WeaponId } from '../../client/src/game/data/weapons';
import { MODIFIERS, type ModifierId } from '../../client/src/game/data/modifiers';

function range(weapon:WeaponId, mods:ModifierId[]=[], hz=60) {
  const r=createRun();
  r.weapon=weapon;
  r.modifiers=mods;
  r.testing=true;
  const p=createFighter(r,310,135);
  const c=new Combat(1,()=>[p],false,true);
  p.nextFire=0;
  p.input={x:0,y:0,fire:true,aim:0,at:0};
  function advance(ms:number, held=false){
    for(let i=0;i<Math.round(hz*ms/1000);i++){
      p.input!.at=c.time;
      c.step(1000/hz);
      if(!held)p.input!.fire=false;
    }
  }
  return {c,r,p,advance,e:c.enemies[0]};
}
test('all starting weapons and individual mods land hits without unbounded projectiles or invalid totals',()=>{
  for(const w of weaponIds)for(const {id} of MODIFIERS){
    const {c,r,advance}=range(w,[id],30);
    advance(1250,true);
    assert.ok(Number.isFinite(r.damage)&&r.damage>0,w+' '+id+' damage '+r.damage);
    assert.ok(c.shots.length<160 && c.shots.every(s=>[s.x,s.y,s.angle,s.speed,s.damage].every(Number.isFinite)),w+' '+id+' shots');
  }
});
test('melee sweeps respect wind-up, reach and rear blind spots at different tick rates',()=>{
  for(const hz of [30,60,120])for(const id of weaponIds){
    const w=weapons[id];
    if(!w.reach)continue;
    for(const at of [-26,26,w.reach+25]){
      const {c,p,e,advance}=range(id,[],hz);
      e.x=p.x+at;
      advance(750);
      assert.equal(c.practice!.samples.length,Number(at===26),id+' '+at+' at '+hz);
      if(at===26)assert.ok(c.practice!.samples[0].at>=w.windup);
    }
  }
});
test('modded hammer echoes and shrapnel expire, one primary strike with one deliberate echo',()=>{
  const {r,c,advance}=range('hammer',['burst','shrapnel']);
  advance(1750);
  assert.ok(r.damage>=gunStats(r).damage*2);
  assert.equal(c.shots.length,0);
});
test('two Medics can self-cast but cannot stack ally healing in the same window',()=>{
  const ps=[9,9,2].map(i=>createFighter(createRun(i),204,138));
  const c=new Combat(1,()=>ps);
  for(const p of ps){p.run.hp=10;p.run.equipped=['heal'];}
  c.cast(ps[0],0,0);
  assert.equal(ps[2].run.hp,19);
  c.cast(ps[1],0,0);
  assert.equal(ps[2].run.hp,19);
  for(const p of ps.slice(0,2))assert.ok(p.run.hp>=40);
});
