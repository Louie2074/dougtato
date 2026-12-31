import assert from 'node:assert/strict';
import test from 'node:test';
import { createRun } from '../../client/src/game/run';
import { createFighter, Combat, COMBAT_STEP } from '../../client/src/game/combat';
import { fusionDeck, fusionInterval } from '../../client/src/game/guardianPowers';
import { guardians, minibossAt } from '../../client/src/game/data/minibosses';
import { biomeAt, biomes, startRoute, themeFloor, type Biome } from '../../client/src/game/route';
import { districtFor } from '../../client/src/game/data/floors';
import { mapForFloor } from '../../client/src/game/data/maps';
import { terrainFor } from '../../client/src/game/terrain';
import { scatter } from '../../client/src/game/breakables';
function load(visited:Biome[],depth:number,party=1){
  const ps=Array.from({length:party},(_,i)=>{
    const r=createRun(i);
    startRoute(r,'tower-test',i);
    r.route!.visited=[...visited];
    r.floor=depth;
    const p=createFighter(r,230+55*i,188);
    p.invuln=Infinity;
    return p;
  });
  return {ps,c:new Combat(depth,()=>ps)};
}
for(const id of biomes)test('guardian '+id+' moves between gates with its own scenery and attacks',()=>{
  for(const depth of [10,50]){
    const ids=[...biomes.filter(k=>k!==id).slice(0,depth/10-1),id];
    const {ps,c}=load(ids,depth,depth===10?1:4);
    const r=ps[0].run;
    assert.equal(biomeAt(r),id);
    assert.equal(districtFor(c.theme),id/10-1);
    assert.equal(mapForFloor(c.theme).boss.key,guardians[id].key);
    assert.equal(c.boss?.key,guardians[id].key);
    assert.equal(c.bossHealth.maxHp,minibossAt(depth)!.hp*(depth===10?1:5.6));
    const rooms=new Set<string>();
    for(let f=depth-9;f<=depth;f++){
      const theme=themeFloor(r,f);
      const map=mapForFloor(theme);
      if(f<=depth-5)rooms.add(map.name);
      assert.equal(terrainFor(theme,0,0,ps).length===0,f<=depth-5);
      const objects=scatter(theme,0,f);
      assert.ok(objects.every(o=>o.max<=54));
      assert.equal(objects.some(o=>o.kind!=='crate'),f>depth-5);
    }
    assert.equal(rooms.size,5);
    for(let i=0;i<850;i++){
      if(i===353)c.boss!.hp=c.bossHealth.maxHp*.2;
      c.step(COMBAT_STEP);
      if(i%29===0)assert.ok(c.entities().every(e=>Number.isFinite(e.x+e.y+e.scale)));
    }
    assert.ok(c.sounds.has('attack-'+guardians[id].key));
    c.damage(c.boss!,1e8,ps[0]);
    assert.equal(c.step(COMBAT_STEP),'cleared');
    for(const p of ps)assert.ok(p.run.flags.includes('boss'+id));
  }
});
test('all 792 five-guardian sets supply five attacks, portraits and bounded recovery in either order',()=>{
  let count=0;
  function visit(ids:Biome[],from:number) {
    if(ids.length<5){
      for(let i=from;i<biomes.length;i++)visit([...ids,biomes[i]],i+1);
      return;
    }
    count++;
    for(const route of [ids,ids.slice().reverse()]){
      const deck=fusionDeck(route);
      assert.deepEqual(deck.map(v=>v.key),route.map(id=>guardians[id].key));
      assert.equal(new Set(deck.map(v=>v.art)).size,5);
      for(const g of deck){
        assert.equal(g.art.length,g.key==='hive'?17:['butcher','warden','plague','void'].includes(g.key)?18:20);
        assert.ok(g.art.every(row=>row.length===10));
        const intervals=[1,.49,.24].map(life=>fusionInterval(g.key,life));
        assert.ok(intervals.every(ms=>ms>=1500&&ms<=4000));
        assert.ok(intervals[0]>intervals[1] && intervals[1]>intervals[2]);
      }
    }
  }
  visit([],0);
  assert.equal(count,792);
});
test('the final scheduler cycles the actual route, excludes unrelated guardians and leaves no forced-motion floor trap',()=>{
  for(const ids of [[30,50,70,80,110],[120,90,130,100,40],[10,20,30,40,50]] as Biome[][]){
    const {c}=load(ids,60,ids[0]===30?4:1);
    const keys=ids.map(id=>'attack-'+guardians[id].key);
    const cast:string[]=[];
    for(let frame=0;frame<1800;frame++){
      c.sounds.clear();
      c.step(COMBAT_STEP);
      for(const sound of c.sounds)if(sound.startsWith('attack-'))cast.push(sound);
      assert.ok(!c.patches.some(p=>['gravity','current','belt','ice'].includes(p.kind)));
      assert.equal(c.bossHealth.hp,c.boss!.hp);
      assert.ok(c.enemies.length<34);
    }
    assert.deepEqual(cast.slice(0,5),keys);
    assert.ok(cast.length>=8);
    assert.ok(cast.every(k=>keys.includes(k)));
  }
});
test('encounter stream replays without changing the next shop after a resume',()=>{
  const run=createRun(1);
  startRoute(run,'repeatable');
  run.floor=7;
  const play=()=>{
    const r=structuredClone(run),p=createFighter(r);
    const c=new Combat(r.floor,()=>[p]);
    for(let k=0;k<480;k++)c.step(COMBAT_STEP);
    assert.equal(r.route!.states.shops,run.route!.states.shops);
    return c.entities();
  };
  assert.deepEqual(play(),play());
});

test('co-op strikes lock to the preview, respect safe zones and cancel on death',()=>{
  for(const ring of [true,false]){
    const {ps,c}=load([10],10,2);
    const [a,b]=ps;
    const owner=c.boss!;
    owner.frozen=Infinity;
    a.invuln=b.invuln=0;
    const hp=ps.map(p=>p.run.hp);
    c.strike(owner,a,Math.PI/2,55,9,880,0xff1100,ring);
    const preview=()=>c.entities().find(e=>e.key===(ring?'sealRing':'sealLine'));
    const x=a.x;
    // Swap places during the warning. Only the final position counts.
    a.x=b.x; b.x=x;
    for(let i=0;i<50;i++)c.step(16);
    assert.equal(preview()?.state,'warning');
    assert.equal(preview()?.x,x);
    assert.deepEqual(ps.map(p=>p.run.hp),hp);
    for(let i=0;i<6;i++)c.step(16);
    assert.equal(preview()?.state,'active');
    assert.deepEqual(ps.map((p,i)=>p.run.hp<hp[i]),[ring,!ring]);
    c.strike(owner,b,0,150,10,750,0xffffff);
    c.damage(owner,1e7,b);
    assert.ok(!c.entities().some(e=>e.key.startsWith('seal')));
  }
});
