import {test} from 'node:test';
import assert from 'node:assert/strict';
import {startRoute,choosePortal} from '../../client/src/game/route';
import {guardianKeys} from '../../client/src/game/journey';
import {createRun,heroes} from '../../client/src/game/run';
import {choosePet,selectedPet,earnedPets,achievements,catalog,foes,parseCollection,readCollection,regions,restoreCollection,see,track} from '../../client/src/game/collection';

function storage(){
  const data=new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>data.set(key,value)
  }});
  return data;
}

test('legacy records, malformed data, import rollback and version checks',()=>{
  const s=storage();
  s.set('dougtato.bests.v1','{"kills":25,"floor":12}');
  s.set('dougtato.collection.v1','{');
  const p=readCollection();
  assert.equal(p.totals['max:kills'],25);
  assert.equal(p.totals.kills,undefined);
  assert.throws(()=>parseCollection('{}'));
  assert.throws(()=>parseCollection('{"version":1,"totals":{"__proto__":7},"badges":{}}'));
  for(const invalid of [{history:[{}]},{badges:{a:-1}},{version:2},{active:[null]},{totals:{a:'hello'}}])
    assert.throws(()=>restoreCollection(JSON.stringify({...p,...invalid})));
  restoreCollection('{"version":1,"totals":{"kills":15},"badges":{}}');
  assert.equal(readCollection().totals.kills,15);
  restoreCollection();
  assert.deepEqual(readCollection(),p);
});

test('discovery respects playtest, shop visibility, reconnects and duplicate results',()=>{
  storage();
  const r=createRun(3);
  r.weapon='spear';
  r.floor=10;
  r.testing=true;
  r.modifiers=['wide'];
  r.equipped=['pulse',null];
  r.abilities=['pulse'];
  r.items={feather:2};
  r.purchases={feather:1};
  r.casts={pulse:5};
  r.kills=12;
  r.damage=500;
  r.time=10000;
  r.encounters={'runner:0':12,boss10:1};
  r.defeats={'runner:0':12};
  r.flags=['first','boss10','clean','alive'];
  track(r,2,'won',catalog);
  assert.deepEqual(readCollection().totals,{'max:kills':0,'max:damage':0,'max:floor':0,'max:time':0});
  r.testing=false;
  see(catalog,r);
  assert.equal(readCollection().totals['found:wide'],undefined);
  assert.equal(readCollection().totals['seen:wide'],1);
  track(r,2);
  const initial=readCollection();
  track(structuredClone(r),2);
  assert.deepEqual(readCollection(),initial);
  assert.equal(initial.totals['found:wide'],1);
  assert.equal(initial.totals['stack:feather'],2);
  assert.equal(initial.totals['found:runner'],1);
  assert.equal(initial.totals['defeat:runner:0'],12);
  assert.ok(initial.badges.boss10 && initial.badges.alive);
  r.kills++;
  r.cause='boss10';
  track(r,2,'lost');
  track(r,2,'lost');
  track(r,2,'won');
  const p=readCollection();
  assert.equal(p.totals.kills,13);
  assert.equal(p.totals.buys,1);
  assert.equal(p.totals['death:boss10'],1);
  assert.equal(p.totals.coopRuns,1);
  assert.equal(p.totals.coopWins,undefined);
  assert.equal(p.history.length,1);
  assert.equal(p.history[0].weapon,'spear');
  assert.equal(p.totals['weapon:spear'],1);
  const legacy=structuredClone(p);
  delete legacy.history[0].weapon;
  assert.doesNotThrow(()=>parseCollection(JSON.stringify(legacy)));
  assert.throws(()=>parseCollection(JSON.stringify({...p,history:[{...p.history[0],weapon:'unknown'}]})));
  assert.deepEqual(p.history[0].build,{feather:2,wide:1,pulse:1});
  assert.deepEqual(p.history[0].equipped,['pulse','']);
});

test('all mastery and collection goals can be achieved, with ten completed runs retained and separate unfinished counts',()=>{
  storage();
  for(let i=0;i<=heroes.length;i++){
    const r=createRun(i%heroes.length);
    r.floor=60;
    r.kills=1000;
    r.bosses=10;
    r.maxHit=101;
    r.gold=r.earned=r.spent=1000;
    r.time=1000000+i;
    r.revives=1;
    r.flags=['first','four','alive','close','clean','cleanBoss'];
    r.modifiers=['wide','rear','burst','split','knockback','chain','pierce'];
    r.equipped=['dash','shield'];
    for(const g of catalog){
      r.purchases[g.id]=1;
      if(g.kind==='item') r.items[g.id]=1;
    }
    r.items.spring=25;
    for(const {id} of foes) r.encounters[id]=1;
    r.encounters.rush=r.encounters.volley=1;
    for(const {floor} of regions){
      r.encounters['boss'+floor]=1;
      r.flags.push('boss'+floor);
    }
    track(r,4,i===heroes.length?'abandoned':'won');
  }
  const p=readCollection();
  assert.equal(p.history.length,10);
  assert.equal(p.totals.coopStarts,heroes.length+1);
  assert.equal(p.totals.coopRuns,heroes.length);
  assert.equal(p.totals.fastest,1000000);
  assert.equal(achievements(p).length,50+heroes.length);
  assert.deepEqual(achievements(p).filter(a=>!p.badges[a.id]),[]);
});

test('endless preserves the floor 60 win and records the highest floor once', () => {
  storage();
  const r = createRun();
  r.floor = 60;
  r.time = 1800000;
  track(r, 2, 'won');
  const win = readCollection();
  r.floor = 79;
  r.time += 700000;
  track(r, 2, 'lost');
  const after = readCollection();
  assert.equal(after.totals['max:floor'], 79);
  assert.deepEqual(after.history, win.history);
  assert.equal(after.totals.coopWins, 1);
  assert.equal(after.totals.fastest, 1800000);
});

test('boss pets require clears, honor old saves and remember a hidden choice',()=>{
  storage();
  const run = createRun();
  run.floor = 10;
  run.encounters = {boss10:1};
  track(run);
  choosePet(10);
  assert.equal(selectedPet(),undefined);
  run.flags.push('boss10');
  track(run,2);
  assert.equal(selectedPet()?.key,'fox');
  choosePet(60);
  assert.equal(selectedPet()?.key,'fox');
  for (const {floor} of regions.slice(1)) {
    run.floor = Math.min(50,floor);
    run.flags.push('boss'+floor);
    track(run,2);
  }
  assert.equal(earnedPets(readCollection()).length,13);
  choosePet(130);
  assert.equal(selectedPet()?.key,'petLichKing');
  choosePet(50);
  choosePet(0);
  assert.equal(selectedPet(),undefined);
  choosePet();
  assert.equal(selectedPet()?.key,'petBat');
  restoreCollection('{"version":1,"totals":{},"badges":{"boss20":1}}');
  assert.equal(selectedPet()?.key,'petBee');
});

test('history and pet unlocks preserve actual guardian order and identity at shifting depths',()=>{
  storage();
  const run=createRun();
  startRoute(run,'sample');
  for(let n=1;n<=4;n++){
    run.floor=n*10;
    assert.ok(choosePortal(run,n%2));
  }
  run.floor=60;
  const visited=run.route!.visited;
  run.flags=visited.map(id=>'boss'+id).concat('boss60');
  track(run,1,'won');
  const p=readCollection();
  assert.deepEqual(p.history[0].visited,visited);
  assert.deepEqual(guardianKeys(p.history[0].visited),visited.map(id=>regions.find(r=>r.floor===id)!.boss.key));
  assert.deepEqual(earnedPets(p).map(p=>p.floor).sort((a,b)=>a-b),[...visited,60].sort((a,b)=>a-b));
  for(const invalid of [[60],[10,10],[10,20,30,40,50,70]])
    assert.throws(()=>parseCollection(JSON.stringify({...p,history:[{...p.history[0],visited:invalid}]})));
});
