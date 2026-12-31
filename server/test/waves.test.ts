import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { ENEMIES, scaledHp, wavePlan } from '../../client/src/game/data/enemies';
import { outdoors } from '../../client/src/game/data/floors';
import { createRun } from '../../client/src/game/run';
import { pickWave, waveIds, waveRules, type WaveId } from '../../client/src/game/waves';

function fixture(id:WaveId, party=1, floor=38) {
  const players=Array.from({length:party},()=>{
    const p=createFighter(createRun());
    p.run.testing=true;
    p.run.practiceWave=id;
    p.invuln=Infinity;
    return p;
  });
  const c=new Combat(floor,()=>players);
  const plan=c['plan'];
  return {players,c,plan};
}
test('seeded wave schedule gives each event once per 54 regular floors, preserves outdoor rules and old runs',()=>{
  for (let floor=0; floor<=120; floor++) assert.equal(pickWave(undefined,floor),undefined);
  const schedules=new Set<string>();
  for (let i=0;i<300;i++) {
    const seed='climb-'+i;
    const events=[];
    let previous=0;
    for (let floor=1;floor<=120;floor++) {
      const id=pickWave(seed,floor);
      assert.equal(id,pickWave(seed,floor));
      if (floor%60===0) {
        assert.deepEqual(events.map(e=>e.id).sort(),[...waveIds].sort());
        schedules.add(JSON.stringify(events));
        events.length=0;
      }
      if (!id)continue;
      assert.ok(floor%10 && floor-previous>=3 && floor>=4);
      assert.ok(waveRules[id].rule.length>10);
      if(id==='stampede') assert.ok(outdoors(floor));
      if(id==='lastStand'||id==='nightfall') assert.ok(!outdoors(floor));
      events.push({floor,id});
      previous=floor;
    }
  }
  assert.ok(schedules.size>250);
  const {players}=fixture('swarm');
  assert.equal(new Combat(10,()=>players).special,undefined);
  assert.equal(new Combat(5,()=>players,true).special,undefined);
  assert.equal(new Combat(1,()=>players,false,true).special,undefined);
});

test('each special announces before danger, stays within the normal payout and supports party sizes one to four',()=>{
  for (const id of waveIds) for(let size=1;size<=4;size++){
    const {c,plan}=fixture(id,size);
    const base=wavePlan(38,size);
    assert.equal(plan.gold,base.gold);
    assert.equal(plan.survivalGold,base.survivalGold);
    assert.equal(plan.duration,base.duration-(id==='survival'?9000:0));
    assert.equal(c.special!.view(0).opening,true);
    c.step(2399);
    assert.equal(c.enemies.length,0);
    assert.equal(c['arrivals'].length,0);
    c.step(2);
    assert.ok(!c.special!.view(c.time).opening);
    assert.ok(c['arrivals'].length);
    assert.equal(c.enemies.length,0);
    c.step(421);
    assert.ok(c.enemies.length);
    assert.ok(c.enemies.every(e=>e.wave));
  }
});

test('Swarm stays small, weak and capped under sustained load with bounded snapshot sizes',()=>{
  for(const size of [1,4]){
    const {c,plan}=fixture('swarm',size,55);
    assert.ok(plan.size>=wavePlan(55,size).size*1.5);
    const base=ENEMIES.swarmling;
    for(let i=0; i<1100; i++){
      c.step(COMBAT_STEP);
      assert.ok(c.enemies.length+c['arrivals'].length<=plan.limit);
    }
    assert.equal(c.enemies.length,plan.limit);
    assert.ok(c.enemies.length<=54);
    assert.ok(c.enemies.every(e=>e.key==='swarmling' && e.def.damage<base.damage &&
      e.def.scale<base.scale && e.hp<scaledHp(base.hp,55)*wavePlan(55,size).hp && !e.elite));
    assert.ok(JSON.stringify(c.entities()).length<16000);
    const occupied=new Set(c.enemies.map(e=>Math.floor(e.x/13)+','+Math.floor(e.y/13)));
    assert.ok(occupied.size>plan.limit/3, 'swarm converged into an unreadable stack');
    assert.ok(c.shots.length===0);
  }
});

test('fast Swarm and Elite Hunt clears preserve party gold and XP proportions',()=>{
  for(const id of ['swarm','eliteHunt'] as const){
    const {c,plan,players}=fixture(id,4,25);
    const attacker=players[0];
    for (let i=0;i<=Math.ceil(plan.duration/COMBAT_STEP);i++) {
      if(c.step(COMBAT_STEP)==='cleared') break;
      for(const e of c.enemies) if(e.hp>0) c.damage(e,9999,attacker);
    }
    assert.equal(attacker.run.kills,plan.size);
    for(const p of players) assert.equal(p.run.earned,plan.gold);
    assert.ok(attacker.run.xp!<=c['floorXp']+.001);
    assert.ok(c.waveSeconds===0);
  }
});

test('formations, paired officers and elite hunts make distinct openings',()=>{
  for(const id of ['siege','doubleTrouble','eliteHunt'] as const){
    const {c,players,plan}=fixture(id);
    const group=c.special!.group(0,8,{x:588,y:135},players);
    if(id==='siege'){
      assert.equal(group.length,4);
      assert.deepEqual(group.map(p=>c.special!.enemy(p.order).id),['shield','spearman','archer','swordsman']);
      assert.ok(group[0].x<group[2].x);
    }else if(id==='doubleTrouble') {
      assert.equal(group.length,2);
      assert.deepEqual(group.map(p=>c.special!.enemy(p.order)),[
        {id:'commander',elite:'rush'},{id:'commander',elite:'volley'}]);
      assert.notEqual(c.special!.enemy(2).id,'commander');
    }else{
      assert.ok(plan.size<wavePlan(38,1).size);
      for(let n=0;n<plan.size;n++)assert.ok(c.special!.enemy(n).elite);
    }
  }
});

test('Last Stand shrinks gradually, ticks outside the ring and protects active rescues',()=>{
  const {c,players:[p,q]}=fixture('lastStand',2);
  const wave=c.special!;
  let damage=0;
  const tick=(time:number)=>wave.step(time,[p,q],[],(_,n)=>damage+=n);
  assert.equal(wave.view(3000).inset,0);
  assert.ok(wave.view(12000).inset!>0);
  assert.equal(wave.view(32000).inset,100);
  tick(24000);
  assert.equal(damage,0);
  p.x=-30;
  tick(25100);tick(25200);
  assert.equal(damage,5);
  q.x=p.x;q.run.hp=0;
  tick(26500);
  assert.equal(damage,5);
  q.rescued=true;
  tick(28000);
  assert.equal(damage,10);
});

test('treasure crates, temporary mutations and charge warnings use the shared simulation',()=>{
  const treasure=fixture('treasureRush',2,14);
  assert.equal(treasure.c.objects.length,6);
  assert.ok(treasure.c.objects.every(o=>o.kind==='crate'));
  const {c,players}=fixture('mutations',1,24);
  const enemy=c['spawn']('runner',{x:100,y:100},true);
  c.special!.prepare(enemy,2700);
  const first=enemy.mutation;
  assert.ok(first);
  assert.equal(c.entities().find(e=>e.id===enemy.id)?.mutation,first);
  c.special!.step(9000,players,c.enemies,()=>{});
  assert.ok(enemy.mutation && enemy.mutation!==first);
  c.special!.step(14000,players,c.enemies,()=>{});
  assert.equal(enemy.mutation,undefined);
  assert.equal(enemy.def,ENEMIES.runner);
  const stampede=fixture('stampede',1,24).c;
  stampede.time=stampede['rushAt']-1800;
  stampede.step(COMBAT_STEP);
  assert.equal(stampede.drainEffects().filter(e=>e.kind==='stampede').length,10);
  assert.equal(stampede.enemies.filter(e=>e.charge).length,0);
});
