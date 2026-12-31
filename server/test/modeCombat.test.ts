import test from 'node:test';
import assert from 'node:assert/strict';
import { ruleId, normalizeRules, advanceFloor, floorNumber, floorCount, score, canEndless,
  isAssisted, type Rules, type Mode, type Rule } from '../../client/src/game/modes';
import { createRun, startCampaign, heroes, healPlayer, refreshMaxHp } from '../../client/src/game/run';
import { biomes, portalOptions, validRoute, themeFloor } from '../../client/src/game/route';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { rollStock, upgrades } from '../../client/src/game/data/stock';
import { MODIFIER_BY_ID, slotConflict } from '../../client/src/game/data/modifiers';
import { rewardItems, canAcquire } from '../../client/src/game/data/eligibility';
import { deal } from '../../client/src/game/secrets';

const now=Date.UTC(2026,8,14);
function draft(settings:Partial<Rules>,hero=0,slot=0,ms=now) {
  const run=createRun(hero);
  startCampaign(run,'fixture-'+slot,slot,normalizeRules({mode:'tower',tier:1,...settings},ms)!);
  return run;
}
function encounter(rule:Rule='normal',tier=1,floor=1){
  const run=draft({mode:'custom',tier,rule});
  run.floor=floor;
  const p=createFighter(run);
  const c=new Combat(floor,()=>[p]);
  return {run,p,c};
}

test('Daily UTC seed is independent of id, party slot and requested tier. Shop path and time tie repeatably',()=>{
  const a=draft({mode:'daily',tier:4},9,0);
  const b=draft({mode:'daily'},1,3,now+86399999);
  assert.deepEqual(a.rules,b.rules);
  assert.equal(a.hero,0);assert.equal(b.weapon,'rifle');
  assert.equal(a.route!.seed,b.route!.seed);
  for(let i=0;i<10;i++)assert.deepEqual(rollStock(a,i).offers,rollStock(b,i).offers);
  a.floor=b.floor=10;
  assert.deepEqual(portalOptions(a),portalOptions(b));
  const d=draft({mode:'daily'},0,0,now+86400000);
  assert.notEqual(ruleId(a.rules),ruleId(d.rules));
  b.time=999;
  assert.equal(score(a),score(b));
  b.time=1000;assert.equal(score(a),score(b));
  b.dailyProgress=.4;assert.equal(score(b)-score(a),4000);
  a.dailyProgress=.99;
  b.floor=11;b.time=10000000;assert.ok(score(b)>score(a));
  b.floor=a.floor=60;b.bosses=6;assert.ok(score(b)>score(a));
  a.bosses=6;assert.ok(score(a)>score(b));
  b.testing=true;assert.equal(score(b),0);
  for(const input of [null,{},[],{mode:'constructor',tier:1},{mode:'tower',tier:-1},
    {mode:'custom',tier:1,density:100},{mode:'custom',tier:1,rule:'broken'},
    {mode:'custom',tier:1,weapon:'gold'}])assert.equal(normalizeRules(input),undefined);
});

test('Weekly cycles Monday UTC, every hero gets valid gear, and each rule retains legal choices',()=>{
  const seen=new Set<Rule>();
  for(let i=0;i<7;i++){
    const ms=now+i*7*86400000;
    const rules=normalizeRules({mode:'weekly',tier:0},ms)!;
    assert.deepEqual(normalizeRules({mode:'weekly',tier:5},ms+604799999),rules);
    assert.ok(rules.rule);seen.add(rules.rule);
    for(let h=0;h<heroes.length;h++){
      const r=draft(rules,h,0,ms);
      assert.equal(rollStock(r,0).offers.length,4);
      assert.equal(upgrades(r).length,4);
      assert.ok(rewardItems(r,4).length>2);
      if(rules.rule==='legendary'){
        assert.equal(r.modifiers.length,6);
        for(const [idx,id]of r.modifiers.entries()){
          assert.equal(MODIFIER_BY_ID[id].tier,4);
          assert.equal(slotConflict(r.modifiers.slice(0,idx),id,r),false);
        }
      }
    }
  }
  assert.equal(seen.size,7);
});
test('Challenge mechanics in shared combat, including shield sustain and bounded splash',()=>{
  const a=encounter('fragile');
  a.run.items.tree=2;refreshMaxHp(a.run);
  assert.equal(a.run.maxHp,1);a.run.shield=10;
  for(let i=0;i<245;i++)a.c.step(COMBAT_STEP);
  assert.equal(a.run.shield,18);
  const b=encounter('famine');b.run.hp=1;
  assert.equal(b.run.shield,16);
  b.run.shield=3;
  new Combat(1,()=>[b.p],true);
  assert.equal(b.run.shield,3);
  assert.equal(encounter('double').c['plan'].hp,.72);
  healPlayer(100,b.run,'Food');assert.equal(b.run.hp,1);
  assert.equal(canAcquire(b.run,'heal'),false);
  assert.equal(deal(b.run,34,0),'');assert.equal(b.run.hp,1);
  healPlayer(100,b.run,'Boss clear');assert.equal(b.run.hp,100);
  assert.equal(encounter('double').c['plan'].size,2*encounter().c['plan'].size);
  assert.equal(encounter('cursed').run.items.shackles,1);
  assert.ok(encounter('elite').c.spawn('runner',{x:160,y:116},true).elite);
  const {p,c,run}=encounter('explosive');
  const front=c.spawn('shambler',{x:160,y:116});
  const other=c.spawn('shambler',{x:159,y:117});
  c.damage(front,5,p);const hp=other.hp;
  assert.ok(hp<c.maxHealth(other));c.damage(front,5,p);assert.equal(hp,other.hp);
  assert.deepEqual(Object.keys(run.damageSources!),['Powder burst']);
});

test('Short climbs keep 6 bosses and one midpoint evolution. Blitz curses expire before the next gate',()=>{
  for(const mode of ['blitz','rush','tower'] as Mode[]){
    const r=draft({mode});
    let bosses=0,display=0;
    while(r.floor<60){
      r.floor=advanceFloor(r);
      assert.equal(floorNumber(r),++display);
      if(r.floor%10===0)bosses++;
      if(r.floor===30)assert.equal(display,floorCount(r)/2);
    }
    assert.equal(bosses,6);assert.equal(display,floorCount(r));
    assert.equal(canEndless(r),mode==='tower');
  }
  const r=draft({mode:'blitz'});r.floor=4;
  deal(r,27,0);assert.deepEqual(r.clock,[5,8,12]);
  deal(r,10,0);assert.deepEqual([r.hexes![0].start,r.hexes![0].end],[5,8]);
  const custom=draft({mode:'custom',classic:true,weapon:'sword'});
  custom.floor=10;
  assert.ok(isAssisted(custom)&&validRoute(custom.route!,10));
  assert.equal(custom.weapon,'sword');assert.equal(portalOptions(custom),undefined);
});

test('Higher tiers add elite pairs, reinforcement waves, phases and distinct formations',()=>{
  assert.ok(encounter('normal',0).c['plan'].size<encounter().c['plan'].size);
  const {c}=encounter('normal',2);
  const pair=Array.from({length:5},()=>c.spawn('runner',{x:200,y:100},true).elite);
  assert.deepEqual(pair.slice(3),['rush','volley']);
  assert.ok(encounter('normal',4,17).c.special);
  const fight=encounter('normal',5,60);
  fight.p.invuln=Infinity;fight.c.boss!.hp*=.64;
  fight.c.step(COMBAT_STEP);assert.equal(fight.c['rupture'],1);
  fight.c.boss!.hp*=.25;
  fight.c.step(COMBAT_STEP);assert.equal(fight.c['rupture'],2);
  assert.equal(fight.c.bossHealth.hp,fight.c.boss!.hp);
});

test('Endless cycles all 12 regions, distinct guardian pairs and a special escort formation',()=>{
  const ids=new Set<number>();
  for(let f=70;f<=180;f+=10){
    const r=draft({});r.floor=f;
    const p=createFighter(r),c=new Combat(f,()=>[p]);
    assert.ok(c.partner && c.boss && c.partner.key!==c.boss.key);
    ids.add(c.biome);
    assert.equal(c.theme,themeFloor(r));
    assert.ok(Number.isFinite(c.bossHealth.maxHp));
  }
  assert.deepEqual(ids,new Set(biomes));
  const {c}=encounter('normal',1,78);
  assert.equal(c.special?.id,'procession');
  assert.equal(c.special?.enemy(2).id,'lich');
});
