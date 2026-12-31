import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRun, heroes} from '../../client/src/game/run';
import {catalog,equipStyle,parseCollection,readCollection,see,track} from '../../client/src/game/collection';
import {progress} from '../../client/src/game/mastery';
import {bests,record} from '../../client/src/game/records';
import {heroGate,modeGate,parseProgress,progressFromTotals,weaponGate} from '../../client/src/game/unlocks';
import {weaponIds} from '../../client/src/game/data/weapons';
import {score,type Mode} from '../../client/src/game/modes';
import {cosmetics,slots} from '../../client/src/game/wardrobe';

function storage(){
  const data=new Map<string,string>();
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:(key:string)=>data.get(key)??null,
    setItem:(key:string,value:string)=>data.set(key,value)
  }});
  return data;
}
function result(mode:Mode,tier:number,hero=0){
  const run=createRun(hero);
  run.rules={mode,tier};
  run.floor=60;run.time=234500;run.kills=245;run.bosses=6;
  return run;
}

test('baseline choices, bounded guest input and every milestone',()=>{
  const base=parseProgress(undefined);
  assert.deepEqual(base.heroes,[0,1,2,3,4,5,6,7,8,9]);
  assert.deepEqual(base.weapons,['rifle','revolver','smg','shotgun','sniper','sword']);
  assert.deepEqual(parseProgress({tier:42,floor:Infinity,weapons:['sponge'],heroes:[-1,100,2,2]}),base);
  assert.equal(modeGate('daily'),0);
  assert.equal(modeGate('weekly'),10);
  assert.equal(modeGate('rush'),30);
  for(let floor=0;floor<=60;floor++){
    const access=parseProgress({floor});
    heroes.forEach((_,i)=>assert.equal(access.heroes.includes(i),floor>=heroGate(i)));
    for(const id of weaponIds)assert.equal(access.weapons.includes(id),floor>=weaponGate(id));
  }
  const end=parseProgress({floor:60});
  assert.equal(end.heroes.length,heroes.length);
  assert.equal(end.weapons.length,weaponIds.length);
});

test('pre-tier victories, hero and weapon imports survive later runs',()=>{
  const data=storage();
  const totals={wins:2,'win:Scout':2,'hero:Pacifist':1,'weapon:whip':1,'max:floor':8};
  data.set('dougtato.collection.v1',JSON.stringify({version:1,totals,badges:{}}));
  assert.deepEqual(progressFromTotals(totals),progress());
  assert.equal(progress().tier,2);
  assert.ok(progress().heroes.includes(21));
  assert.ok(progress().weapons.includes('whip'));
  assert.equal(readCollection().totals['trophy:1:Scout'],2);
  track(result('tower',0,1),1,'won');
  const t=readCollection().totals;
  assert.equal(t['trophy:1:Scout'],2);
  assert.equal(t['trophy:0:Scout'],1);
  assert.equal(t['runs:tower:1'],2);
});

test('only Tower clears earn trophies and unlock the next tier, once per run',()=>{
  storage();
  for(const mode of ['daily','weekly','blitz','rush'] as const){
    const r=result(mode,1);
    track(r,2,'won');
    assert.equal(progress().tier,1);
    assert.equal(readCollection().totals['trophy:1:Doug'],undefined);
    assert.equal(readCollection().totals['wins:'+mode+':1'],1);
    if(mode==='daily')assert.equal(readCollection().totals['score:daily:1:2'],score(r));
  }
  for(let n=0;n<=5;n++){
    const r=result('tower',n,n);
    track(r,1,'won');track(r,1,'won');
    assert.equal(progress().tier,Math.min(5,n+1));
    assert.equal(readCollection().totals['trophy:'+n+':'+heroes[n].name],1);
  }
  const r=result('tower',3);
  track(r,1,'won');r.floor=94;track(r,1,'lost');
  assert.equal(readCollection().totals['best:tower:3'],94);
  assert.equal(readCollection().history[0].floor,60);
  assert.equal(readCollection().history[0].won,true);
});

test('custom and playtest never save a reward, offer, record, badge or history entry',()=>{
  const data=storage();
  for(const mode of ['tower','custom'] as const){
    const r=result(mode,5);
    r.testing=mode==='tower';r.flags=['boss60'];r.gold=15000;
    see(catalog,r);track(r,2,'won',catalog);record(r);
    r.floor=73;track(r,1,'lost');
    assert.equal(data.size,0);
  }
});

test('records stay independent across tiers and use actual displayed floor numbers',()=>{
  storage();
  for(const [mode,tier,expected] of [['tower',1,60],['tower',0,60],['blitz',0,30],['rush',2,6]] as const){
    const r=result(mode,tier);
    assert.equal(bests(r.rules).floor,0);
    record(r);
    assert.equal(bests(r.rules).floor,expected);
  }
  assert.equal(bests().floor,60);
});

test('cosmetic locks, selection and collection export are durable by slot',()=>{
  storage();
  for(const c of cosmetics)assert.equal(equipStyle(c.slot,c.id),false);
  const r=result('tower',1);
  track(r,1,'won');
  for(const c of cosmetics){
    assert.equal(equipStyle(c.slot,c.id),true);
    assert.equal(readCollection().wardrobe?.[c.slot],c.id);
  }
  const p=readCollection();
  assert.equal(Object.keys(p.wardrobe!).length,Object.keys(slots).length);
  assert.deepEqual(parseCollection(JSON.stringify(p)),p);
  assert.equal(equipStyle('sky','solar'),false);
  equipStyle('sky');
  assert.equal(readCollection().wardrobe?.sky,undefined);
  assert.equal(parseCollection(JSON.stringify({...p,totals:{}})).wardrobe,undefined);
});
