import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkpoint, resume } from '../../client/src/game/checkpoint';
import { createRun, resetRun, startCampaign, wager } from '../../client/src/game/run';
import { biomes, biomeAt, choosePortal, favoredItems, lootLean, portalOptions, portalWinner, random, themeFloor, validRoute, type Biome } from '../../client/src/game/route';
import { rollStock, upgrades } from '../../client/src/game/data/stock';
import { applyShopAction } from '../../client/src/game/data/shopActions';
import { deal, districtRooms, rewardPreviews, secretAt } from '../../client/src/game/secrets';

function start(seed:string,slot=0,hero=0) {
  const r=createRun(hero);
  startCampaign(r,seed,slot);
  return r;
}

test('seeded choices visit five unique regular biomes then Prism with no extra decisions', () => {
  const seen = new Set<Biome>(), first = new Set<Biome>();
  for (let n=0;n<384;n++) {
    const run=start('campaign-'+n);
    const r=run.route!;
    first.add(r.visited[0]);
    assert.equal(portalOptions(run),undefined);
    for(let depth=1;depth<=60;depth++){
      run.floor=depth;
      assert.ok(validRoute(r,depth));
      if(depth%10 || depth>40) {
        assert.equal(portalOptions(run),undefined);
        continue;
      }
      const state=structuredClone(r);
      const pair = portalOptions(run)!;
      assert.deepEqual(portalOptions(run),pair);
      assert.notEqual(pair[0],pair[1]);
      assert.ok(pair.every(id=>!r.visited.includes(id)));
      assert.ok(!choosePortal(run,2) && !choosePortal(run,-1));
      assert.deepEqual(r,state);
      const index=(n>>(depth/10))%2;
      assert.ok(choosePortal(run,index));
      assert.equal(r.visited.at(-1),pair[index]);
      assert.equal(choosePortal(run,index),false);
    }
    assert.equal(new Set(r.visited).size,5);
    assert.equal(themeFloor(run,51),51);
    assert.equal(biomeAt(run),60);
    assert.equal(themeFloor({...run,route:undefined},71),71);
    assert.equal(new Set(Array.from({length:12},(_,i)=>biomeAt(run,61+i*10))).size,12);
    assert.equal(themeFloor(run,71)%10,1);
    for (const id of r.visited) seen.add(id);
  }
  assert.deepEqual(first,new Set([10,20,70]));
  assert.deepEqual(seen,new Set(biomes));
});

test('portal ballots are independent of voting order, shop use, abstentions and party slot', () => {
  const decisions=new Set<number>();
  for(let n=0;n<100;n++) {
    const a=start('seed-'+n), b=start('seed-'+n,3);
    a.floor=b.floor=10;
    assert.deepEqual(portalOptions(a),portalOptions(b));
    assert.notEqual(a.route!.states.shops,b.route!.states.shops);
    const tie = portalWinner(a.route!,[0,1,-1]);
    decisions.add(tie);
    rollStock(b);
    random(b,'events');
    random(b,'encounters');
    assert.equal(portalWinner(b.route!,[1,0]),tie);
    assert.equal(portalWinner(b.route!,[]),tie);
    assert.equal(portalWinner(b.route!,[0,1,1,-1]),1);
    assert.equal(portalWinner(b.route!,[-1,0]),0);
    assert.ok(choosePortal(a,tie) && choosePortal(b,tie));
    assert.deepEqual(a.route!.visited,b.route!.visited);
    assert.equal(a.route!.states.routes,b.route!.states.routes);
  }
  assert.equal(decisions.size,2);
});

test('independent streams reproduce gambler rolls, event offers, level options and shop stock', () => {
  const a=start('streams',0,8), b=start('streams',0,8);
  a.floor=b.floor=5;
  assert.deepEqual(a.base,b.base);
  assert.deepEqual(wager(a),wager(b));
  for(let i=0;i<100;i++)random(a,'encounters');
  for(let i=0;i<10;i++) {
    const one=rollStock(a,i), two=rollStock(b,i);
    assert.deepEqual(one,two);
    assert.deepEqual(upgrades(a),upgrades(b));
  }
  assert.deepEqual(rewardPreviews(a,35),rewardPreviews(b,35));
  assert.equal(deal(a,4,0),deal(b,4,0));
  const idle=structuredClone(a.route!);
  for(let i=0;i<20;i++) {
    secretAt('ignored',a.floor,[a]);
    rewardPreviews(a,35);
  }
  assert.deepEqual(a.route,idle);
  assert.notEqual(a.route!.states.encounters,b.route!.states.encounters);
  for(let i=0;i<100;i++)random(b,'encounters');
  assert.deepEqual(a.route,b.route);
});

test('all twelve theme keys keep depth within the region and use their own room lists', () => {
  const run=createRun();
  run.testing=true;
  for(const id of biomes) {
    run.practiceBiome=id;
    assert.equal(biomeAt(run,37),id);
    assert.equal(themeFloor(run,31),id-9+(id>60?1000:0));
    assert.equal(themeFloor(run,40),id+(id>60?1000:0));
    assert.ok(lootLean(id).includes('25%'));
    assert.ok(favoredItems(run).length>=3);
    run.floor=37;
    const rooms=new Set<number>();
    for(let i=0;i<600;i++) {
      const k=secretAt('secret-'+i,run.floor,[run]);
      if(k>=0)rooms.add(k);
    }
    assert.ok(rooms.size>=3);
    for(const k of rooms)assert.ok(districtRooms[id/10-1].includes(k));
  }
  run.testing=false;
  assert.equal(themeFloor(run,32),32);
  assert.equal(portalOptions(run),undefined);
});

test('regional preferences change item selection without changing tiers or personal offers', () => {
  let changes=0;
  for(let i=0;i<300;i++){
    const a=start('lean-'+i);
    a.testing=true;
    a.floor=25;
    a.practiceBiome=110;
    const b={...structuredClone(a),practiceBiome:90 as const};
    const first=rollStock(a),second=rollStock(b);
    assert.deepEqual(first.offers.map(o=>[o.kind,o.tier]),second.offers.map(o=>[o.kind,o.tier]));
    if(first.offers.some((o,i)=>o.id!==second.offers[i].id))changes++;
  }
  assert.ok(changes>15);
});

test('opening bazaar, held cards, portal and committed choice survive checkpoints', () => {
  let raw='';
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>raw, setItem:(_:string,data:string)=>{raw=data;},
  }});
  const run=start('save');
  const stock=rollStock(run);
  assert.ok(applyShopAction(run,stock,{type:'lock',index:0}));
  checkpoint(run,{stock});
  const load=resume()!;
  assert.equal(load.run.floor,0);
  assert.equal(load.run.locks[0],load.stage.stock!.offers[0]);
  assert.deepEqual(rollStock(load.run,1),rollStock(run,1));
  run.floor=10;
  checkpoint(run,{portal:true});
  const options=portalOptions(run);
  const loaded=resume()!;
  assert.ok(loaded.stage.portal);
  assert.deepEqual(portalOptions(loaded.run),options);
  assert.ok(choosePortal(loaded.run,1));
  loaded.run.floor++;
  checkpoint(loaded.run,{shopped:true});
  const next=resume()!;
  assert.equal(biomeAt(next.run),options![1]);
  assert.equal(portalOptions(next.run),undefined);
  assert.equal(random(next.run,'encounters'),random(loaded.run,'encounters'));
  const original=raw;
  for(const corrupt of [{version:5},{visited:[10,10]},{seed:'x'.repeat(200)},{states:{}},{slot:-1}]){
    const invalid=JSON.parse(original);
    Object.assign(invalid.run.route,corrupt);
    raw=JSON.stringify(invalid);
    assert.equal(resume(),undefined);
  }
  const legacy=createRun();
  legacy.floor=16;
  raw=JSON.stringify({version:3,run:legacy,stage:{shopped:true}});
  const restored=Object.assign(resetRun(),resume()!.run);
  assert.equal(restored.route,undefined);
  assert.equal(themeFloor(restored),16);
  assert.equal(portalOptions({...restored,floor:20}),undefined);
  legacy.floor=88;
  legacy.flags=['first','boss10','boss60','boss70','boss80'];
  raw=JSON.stringify({version:3,run:legacy,stage:{shopped:true}});
  assert.deepEqual(resume()!.run.flags,['first','boss10','boss60','endless70','endless80']);
});

test('restoring a floor-entry checkpoint reproduces encounters, objects and hostile projectiles', async () => {
  const { Combat,createFighter,COMBAT_STEP } = await import('../../client/src/game/combat');
  let raw='';
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>raw, setItem:(_:string,data:string)=>{raw=data;},
  }});
  const run = start('encounter-replay');
  run.floor=10;
  assert.ok(choosePortal(run,1));
  run.floor=17;
  checkpoint(run,{shopped:true});
  const simulate = (r:typeof run) => {
    const p=createFighter(r);
    p.invuln=Infinity;
    const c=new Combat(r.floor,()=>[p]);
    for(let i=0;i<540;i++) c.step(COMBAT_STEP);
    const entities = c.entities();
    assert.ok(entities.some(e=>e.flash !== undefined));
    return { entities, states:r.route!.states, wave:c.special?.id };
  };
  const played=simulate(run);
  assert.deepEqual(simulate(resume()!.run),played);
});
