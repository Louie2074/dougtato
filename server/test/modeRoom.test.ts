import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { setTimeout as sleep } from 'node:timers/promises';
import { Client, type Room } from '@colyseus/sdk';
import { matchMaker, Server, WebSocketTransport } from 'colyseus';
import { COMBAT_STEP } from '../../client/src/game/combat';
import type { CoopRoom } from '../coopRoom';
import type { CampaignState, ShopView } from '../../client/src/game/campaign';
import type { CoopSocial } from '../../client/src/game/coopFriends';
import { normalizeRules, ruleId, type Rules } from '../../client/src/game/modes';
import { createRun, startCampaign } from '../../client/src/game/run';
import { checkpoint, resume } from '../../client/src/game/checkpoint';

test('mode resumes keep the actual UTC challenge, assisted settings, schedule and equipment constraints', () => {
  let raw='';
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    getItem:()=>raw, setItem:(_:string,value:string)=>{raw=value;},
  }});
  for (const mode of ['daily','weekly','tower','rush','blitz','custom'] as const) {
    const rules=normalizeRules({mode,tier:1,classic:true,rule:'legendary',weapon:'hammer'},Date.UTC(2025,1,5))!;
    const r=createRun(15);
    startCampaign(r,'original',0,rules);
    r.floor=mode==='rush'?10:mode==='blitz'?2:1;
    checkpoint(r,{shopped:true});
    const good=raw;
    assert.deepEqual(resume()!.run.rules,rules);
    if (mode==='daily' || mode==='weekly') assert.equal(resume()!.run.route!.seed,ruleId(rules));
    const alter=(changes:object)=>{
      const bad=JSON.parse(good);
      Object.assign(bad.run,changes);
      raw=JSON.stringify(bad);
      assert.equal(resume(),undefined);
    };
    alter({rules:{mode,tier:8}});
    if(mode==='daily'){
      alter({hero:2});
      alter({weapon:'smg'});
      alter({rules:{...rules,day:'2025-02-03'}});
    }
    if(mode==='custom')alter({rules:{mode:'tower',tier:1}});
    if(mode==='blitz'||mode==='rush')alter({floor:3});
  }
});

test('authenticated mode lobbies and daily comparisons use authoritative room state', async t => {
  const names:Record<string,string>={a:'Scout',b:'Raven',c:'Rookie'};
  let accepted=true;
  const supabase=createServer((req,res)=>{
    const key=req.headers.authorization?.slice('Bearer '.length) ?? '';
    res.setHeader('Content-Type','application/json');
    const send=(rows:unknown[])=>res.end(JSON.stringify(rows));
    if(!names[key]) return send([]);
    if(req.url?.includes('/player_data?'))return send([{key:'dougtato.collection.v1',
      value:JSON.stringify({totals:key==='c'?{}:{'max:floor':60,'towerWins:4':1}})}]);
    if(req.url?.includes('/player_profiles?'))return send([{user_id:'user-'+key,username:names[key]}]);
    if(req.url?.includes('/rpc/list_coop_friends'))return send(Object.entries(names).filter(([id])=>id!==key)
      .map(([id,username])=>({user_id:'user-'+id,username,status:accepted && key!=='c' && id!=='c'?'friend':'incoming'})));
    res.writeHead(404).end();
  });
  await new Promise<void>(resolve=>{supabase.listen(0,'127.0.0.1',resolve);});
  t.after(()=>{supabase.close();});
  process.env.SUPABASE_URL='http://127.0.0.1:'+(supabase.address() as AddressInfo).port;
  process.env.SUPABASE_PUBLISHABLE_KEY='sb_publishable_fake';
  const {CoopRoom}=await import('../coopRoom');
  const {installSocial}=await import('../social');
  const {dailyBoard}=await import('../daily');
  const transport=new WebSocketTransport();
  const game=new Server({transport,gracefullyShutdown:false,greet:false,express:installSocial});
  game.define('coop',CoopRoom);
  await game.listen(0,'127.0.0.1');
  const url='http://127.0.0.1:'+(transport.server!.address() as AddressInfo).port;
  const sdk=(id:string)=>new Client(url,{headers:{Authorization:'Bearer '+id}});
  type Peer=Room<CampaignState>;
  const rooms:Peer[]=[];
  const views=new Map<Peer,CampaignState>(), shops=new Map<Peer,ShopView>();
  const add=(room:Peer)=>{
    rooms.push(room);
    room.onMessage('snapshot',s=>views.set(room,s));
    room.onMessage('shop',s=>shops.set(room,s));
    for(const type of ['progress','merchant','shopCue'])room.onMessage(type,()=>{});
    room.send('snapshot');
    return room;
  };
  const view=(p:Peer)=>views.get(p)!;
  const until=async (fn:()=>unknown)=>{
    for(let n=0;n<500;n++){
      if(fn())return;
      await sleep(10);
    }
    assert.fail('Missing server transition');
  };
  const close=async (party:Peer[])=>Promise.all(party.filter(p=>p.connection.isOpen).map(p=>p.leave()));
  t.after(async()=>{await close(rooms);await game.gracefullyShutdown(false);});
  async function party(keys:string[]){
    const options={progress:{floor:100,tier:5},score:999999999,testing:true};
    const a=add(await sdk(keys[0]).create<CampaignState>('coop',options));
    const match=matchMaker.getLocalRoomById(a.roomId) as CoopRoom;
    match.setSimulationInterval();
    const peers=[a];
    for(const key of keys.slice(1))peers.push(add(await sdk(key).joinById<CampaignState>(a.roomId,options)));
    await until(()=>peers.every(p=>Object.keys(view(p)?.players??{}).length===peers.length));
    return {a,peers,match};
  }
  async function ready(peers:Peer[]){
    for(const p of peers)p.send('lobbyReady',true);
    await until(()=>Object.values(view(peers[0]).players).every(p=>p.lobbyStatus==='ready'));
  }
  async function begin(peers:Peer[],rules:Rules) {
    const a=peers[0];
    a.send('rules',rules);
    await until(()=>peers.every(p=>view(p).rules?.mode===rules.mode));
    await ready(peers);
    a.send('start');
    await until(()=>peers.every(p=>view(p).phase==='shop'&&shops.get(p)?.floor===0));
    for(const p of peers) p.send('shop',{phase:view(p).revision,revision:0,action:{type:'ready'}});
    await until(()=>peers.every(p=>view(p).phase==='playing'));
  }
  const social=async (token:string):Promise<CoopSocial>=>{
    const response=await fetch(url+'/api/coop/friends?me=user-a&score=99999999',{headers:{Authorization:'Bearer '+token}});
    assert.equal(response.status,200);
    assert.equal(response.headers.get('cache-control'),'no-store');
    return response.json();
  };

  await t.test('host rules clear readiness, respect mixed unlocks and reject spoofed client progress',async()=>{
    const {a,peers}=await party(['a','c']);
    const b=peers[1];
    b.send('rules',{mode:'custom',tier:5});
    b.send('hero',21);
    b.send('weapon','hammer');
    await ready(peers);
    assert.equal(view(a).rules!.mode,'tower');
    assert.equal(view(a).players[b.sessionId].hero,0);
    assert.equal(view(a).players[b.sessionId].weapon??'rifle','rifle');
    a.send('rules',{mode:'rush',tier:1});
    await until(()=>view(a).ruleBlock);
    assert.match(view(a).ruleBlock!,/Floor 30/);
    assert.ok(Object.values(view(a).players).every(p=>p.lobbyStatus==='choosing'));
    await ready(peers);
    a.send('start');
    a.send('rules',{mode:'tower',tier:5});
    await until(()=>view(a).ruleBlock?.includes('Tower 1'));
    a.send('rules',{mode:'custom',tier:5,weapon:'invalid'});
    a.send('rules',{mode:'custom',tier:5,density:1000});
    await ready(peers);
    assert.equal(view(a).rules!.mode,'tower');
    a.send('rules',{mode:'custom',tier:5});
    await until(()=>view(b).rules?.mode==='custom');
    b.send('hero',21);
    b.send('weapon','hammer');
    await until(()=>view(a).players[b.sessionId].weapon==='hammer');
    assert.equal(view(a).players[b.sessionId].hero,21);
    a.send('rules',{mode:'tower',tier:1});
    await until(()=>view(b).rules?.mode==='tower');
    assert.equal(view(b).players[b.sessionId].hero,0);
    assert.equal(view(b).players[b.sessionId].weapon??'rifle','rifle');
    await close(peers);
  });

  for(const mode of ['tower','weekly','blitz','rush','custom'] as const) await t.test(mode+' reaches the expected first playable depth',async()=>{
    const {a,peers,match}=await party(['a','b']);
    const rules=normalizeRules({mode,tier:1,weapon:'daggers',classic:true,rule:'legendary',density:1.5})!;
    await begin(peers,rules);
    assert.equal(view(a).floor,mode==='rush'?10:mode==='blitz'?2:1);
    assert.deepEqual(view(a).rules,rules);
    assert.equal(view(a).partySize,2);
    const run=shops.get(a)!.run;
    assert.deepEqual(run.rules,rules);
    assert.equal(run.testing,false);
    if(mode==='custom'){
      assert.equal(run.weapon,'daggers');
      assert.equal(run.route!.classic,true);
      assert.equal(run.modifiers.length,6);
    }
    if(mode==='weekly')assert.equal(run.route!.seed,ruleId(rules));
    if(mode==='rush'){
      assert.equal(run.gold,460);
      assert.ok(view(a).boss);
      // Isolate the post-boss shop transition, without recording a win.
      match['openShop'](true);
      await until(()=>peers.every(p=>shops.get(p)?.stock.reward));
      for(const p of peers)p.send('shop',{phase:view(p).revision,revision:0,action:{type:'buy',index:0,slot:0}});
      await until(()=>peers.every(p=>view(p).phase==='portal'));
      for(const p of peers)p.send('portal',{revision:view(p).revision,index:0});
      await until(()=>Object.keys(view(a).portal!.votes).length===2);
      match['step'](17);
      match['step'](810);
      await until(()=>peers.every(p=>shops.get(p)?.floor===20));
      assert.ok(!shops.get(a)!.stock.reward);
    }
    await close(peers);
  });

  await t.test('daily server clocks grade real idle defeats and expose scores only to accepted friends',async()=>{
    const daily=normalizeRules({mode:'daily',tier:5})!;
    const before=(await social('a')).daily!;
    assert.deepEqual(before,[]);
    assert.equal((await fetch(url+'/api/coop/friends')).status,401);
    assert.equal((await fetch(url+'/api/coop/friends',{headers:{Authorization:'Bearer invalid'}})).status,403);
    let original:unknown;
    for (const keys of [['a'],['a'],['a','b']]) {
      const {a,peers,match}=await party(keys);
      a.send('hero',4);
      a.send('weapon','hammer');
      await begin(peers,{...daily,day:'1999-01-01',tier:5,weapon:'hammer'});
      assert.deepEqual(view(a).rules,daily);
      assert.equal(shops.get(a)!.run.hero,0);
      assert.equal(shops.get(a)!.run.weapon,'rifle');
      const offerIds=shops.get(a)!.stock.offers.map(card=>card.id);
      if (original) assert.deepEqual(offerIds,original);
      original=offerIds;
      for(let i=0;i<1820 && match['phase']==='playing';i++) match['step'](COMBAT_STEP);
      await until(()=>view(a).phase==='defeated');
      assert.ok(view(a).dailyVerified);
      const points=view(a).players[a.sessionId].score!.points!;
      assert.ok(points>0 && points<10000);
      for(const p of peers)assert.equal(view(a).players[p.sessionId].score!.points,points);
      await close(peers);
    }
    const results=(await social('a')).daily!;
    assert.equal(results.length,3);
    assert.equal(results.filter(s=>s.party===1 && s.self).length,1);
    assert.ok(results.every(s=>s.rank===1 && s.day===daily.day));
    assert.equal(results.filter(s=>s.party===2).length,2);
    assert.equal((await social('c')).daily!.length,0);
    accepted=false;
    assert.ok((await social('a')).daily!.every(s=>s.self));
    assert.deepEqual(dailyBoard('user-a',new Set(['user-b']),Date.now()+86400000),[]);
  });
});
