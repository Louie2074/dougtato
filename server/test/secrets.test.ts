import { districtRooms, prepareSecretTest, category, remember, trial, rooms, descriptions } from '../../client/src/game/secrets';
import { finishTrial, startTrial, stepTrial, steer } from '../../client/src/game/trials';
import { gunStats, hasMod, pact, hex } from '../../client/src/game/run';
import { itemIds, items, isCurse } from '../../client/src/game/data/gear';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilityIds } from "../../client/src/game/data/gear";
import { rewardPreviews, choices, secretAt, deal } from '../../client/src/game/secrets';
import { createRun, damageFactor } from '../../client/src/game/run';
import { rollStock } from '../../client/src/game/data/stock';
import { checkpoint, resume, discard } from '../../client/src/game/checkpoint';
import { Combat, createFighter } from '../../client/src/game/combat';

test('regular exits roll stable rooms before both shops and ordinary floors', () => {
  const seen = new Set<number>();
  let visits = 0, beforeShop = 0;
  for (let i=0;i<100;i++) for (let f=1;f<=60;f++) {
    const k = secretAt(String(i),f);
    assert.equal(k,secretAt(String(i),f));
    if (f%10 === 0) assert.equal(k,-1);
    if (k < 0) continue;
    visits++;
    assert.equal(secretAt(String(i),f+1),-1);
    if ((f+1)%5===0) beforeShop++;
    seen.add(k);
  }
  // Checkpoint seeds must still resolve to the same room IDs after a refactor.
  assert.deepEqual([1, 4, 7, 18, 34, 56].map(floor => secretAt('checkpoint-v1', floor)), [4, -1, -1, 8, 17, -1]);
  assert.equal(seen.size,38);
  assert.ok(visits>520 && visits<660 && beforeShop>0 && beforeShop<visits);
});

test('library rolls one unknown ability and keeps both equipped slots intact', () => {
  const r = createRun();
  r.abilities = ['heal','blink'];
  r.equipped = ['heal','blink'];
  const opts = choices(r,5);
  assert.equal(opts.filter(Boolean).length,1);
  assert.deepEqual(choices(structuredClone(r),5),opts);
  const i = opts.findIndex(Boolean);
  assert.equal(deal(r,5,(i+1)%abilityIds.length),'');
  assert.ok(deal(r,5,i));
  assert.ok(r.abilities.includes(abilityIds[i]));
  assert.deepEqual(r.equipped,['heal','blink']);
  r.abilities = [...abilityIds];
  assert.ok(!choices(r,5).some(Boolean));
});

test('orchard and observatory offer independent, bounded choices',()=>{
  const r=createRun();
  r.hp=50;
  deal(r,6,0);
  assert.equal(r.hp,80);
  deal(r,6,1);
  assert.equal(r.maxHp,108);
  r.bonuses={luck:99};
  deal(r,7,0);
  assert.equal(r.bonuses.luck,100);
  assert.equal(deal(r,7,0),'');
  deal(r,7,1);
  assert.equal(r.gold,130);
});
test('room prices and duplicate grants are enforced', () => {
  const r = createRun();
  assert.ok(deal(r, 0, 0));
  assert.equal(r.altar, 0.85);
  assert.ok(deal(r, 1, 0));
  assert.equal(r.gold, 65);
  r.modifiers = ['wide'];
  // The altar can grant Crown of Greed. Compare at the same post-purchase gold.
  const before = damageFactor({ ...r, gold: r.gold - 45 });
  assert.ok(deal(r, 3, 0));
  assert.ok(Math.abs(damageFactor(r) - before * 1.1) < 1e-7);
  assert.equal(deal(r, 3, 0), '');
  assert.equal(deal(r, 4, 0), '');
  const pick = choices(r,5).findIndex(Boolean);
  assert.ok(deal(r,5,pick));
  assert.equal(deal(r,5,pick),'');
  assert.equal(r.gold, 20);
  assert.equal(r.spent, 80);
});
test('checkpoints preserve stock identity, cleared floor, and exclude playtest', () => {
  let raw = '';
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: () => raw,
      setItem: (_: string, data: string) => (raw = data),
      removeItem: () => (raw = ''),
    },
  });
  const r = createRun(2);
  r.floor = 5;
  const stock = rollStock(r);
  stock.sold.add(stock.offers[0]);
  r.locks[1] = stock.offers[1];
  checkpoint(r, { stock });
  const saved = resume()!;
  assert.equal(saved.run.runId, r.runId);
  assert.ok(saved.stage.stock!.sold.has(saved.stage.stock!.offers[0]));
  assert.equal(saved.stage.stock!.offers[1], saved.run.locks[1]);
  const legacy = JSON.parse(raw);
  legacy.run.abilities = ['renew'];
  legacy.run.equipped = [null, 'renew'];
  legacy.stage.stock.offers[2].id = 'renew';
  raw = JSON.stringify(legacy);
  assert.deepEqual(resume()!.run.equipped,[null,'heal']);
  legacy.run.abilities.push('heal');
  legacy.run.equipped[0] = 'heal';
  legacy.run.items.bloodMoney = 1;
  legacy.run.locks[1].id = legacy.stage.stock.offers[1].id = 'bloodMoney';
  raw = JSON.stringify(legacy);
  const migrated = resume()!;
  assert.deepEqual(migrated.run.abilities,['heal']);
  assert.deepEqual(migrated.run.equipped,['heal',null]);
  assert.notEqual(migrated.stage.stock!.offers[2].id,'renew');
  assert.ok(!('bloodMoney' in migrated.run.items));
  assert.equal(migrated.run.locks[1],null);
  assert.notEqual(migrated.stage.stock!.offers[1].id,'bloodMoney');
  checkpoint(r, { cleared: true, shopped: true });
  r.testing = true;
  r.floor = 49;
  checkpoint(r, {});
  assert.equal(resume()!.run.floor, 5);
  assert.ok(resume()!.stage.cleared);
  r.testing = false;
  r.floor = 81;
  checkpoint(r, { shopped: true });
  assert.equal(resume()!.run.floor, 81);
  discard();
  assert.equal(resume(), undefined);
  raw = 'broken';
  assert.equal(resume(), undefined);
});
test('special enemies telegraph before they attack and ambush has a finite budget', () => {
  const p = createFighter(createRun());
  const fight = new Combat(48, () => [p], true);
  assert.equal(fight.remaining, 88);
  for (const id of ['shield', 'shade', 'digger', 'sniper', 'mimic', 'caller', 'lich'] as const)
    fight['spawn'](id, { x: 40, y: 120 });
  fight.step(16);
  const tells = fight.entities().map((e) => e.tell);
  for (const mark of ['guard', 'veil', 'buried', 'laser', 'chest']) assert.ok(tells.includes(mark), mark);
  assert.equal(fight.shots.length, 0);
  for (let i = 0; i < 58; i++) fight.step(16);
  assert.ok(fight.shots.some((s) => s.damage === 18));
});

test('interrupted enemy warnings never deal early contact damage', () => {
  for (const kind of ['digger', 'shade', 'sniper'] as const) {
    for (const interrupt of ['freeze', 'pull', 'knockback']) {
      const player = createFighter(createRun());
      const combat = new Combat(43, () => [player]);
      combat['spawn'](kind, { x: player.x, y: player.y });
      combat.step(16);
      const enemy = combat.enemies[0];
      assert.ok(enemy.tell);
      if (interrupt === 'freeze') enemy.frozen = 600;
      if (interrupt === 'pull') enemy.pull = { x: player.x, y: player.y, until: 600 };
      if (interrupt === 'knockback') enemy.knockback = { angle: 0, until: 600 };
      combat.step(16);
      assert.equal(player.run.hp, player.run.maxHp, kind + ' during ' + interrupt);
    }
  }
});

test('cursed waves alternate elites and end without gold after 20 seconds for every party size', () => {
  for (const count of [1, 2, 3, 4]) {
    const players = Array.from({ length: count }, () => createFighter(createRun()));
    const fight = new Combat(1, () => players, true);
    for (const player of players) player.run.hp = 10000;
    assert.equal(fight.waveSeconds, 20);
    for (let i = 0; i < 1199; i++) fight.step(1000 / 60);
    assert.equal(fight.waveSeconds, 1);
    const seen = players[0].run.encounters;
    assert.ok(seen.rush >= 2 && seen.volley >= 2);
    assert.equal(fight.step(1000 / 60), 'cleared');
    for (const player of players) assert.equal(player.run.gold, 100);
  }
});

test('new rooms have valid trades, challenges resolve and danger cannot kill',()=>{
  assert.equal(rooms.length,38);
  assert.equal(descriptions.length,rooms.length);
  for(let k=8;k<38;k++){
    const r=createRun();
    r.modifiers=['split','bounce','rail'];
    r.bonuses={luck:20};
    for(const id of itemIds) if(!isCurse(id))r.items[id]=1;
    if(trial(k)){
      const t=startTrial(k,r);
      for(let i=0;i<400;i++){
        steer(t,240,135);
        if(stepTrial(t)) break;
      }
      assert.ok(t.tick>=t.duration || t.hp<=0 || t.hits===5);
      assert.ok(finishTrial(r,t));
      assert.ok(r.hp>0);
    }else{
      const options=choices(r,k);
      assert.ok(options.length,rooms[k]);
      for(const [index,name] of options.entries())if(name)assert.ok(deal(structuredClone(r),k,index),rooms[k]);
      assert.equal(deal(r,k,-1),'');
    }
  }
});

test('Luck shifts danger rolls to benefits and respects protected floors',()=>{
  const r=createRun();
  const counts=[[0,0,0],[0,0,0]];
  for(let i=0;i<5000;i++){
    for(const high of [0,1]){
      r.bonuses={luck:high*75};
      const k=secretAt(String(i),7,[r]);
      if(k>=0) counts[high][category(k)]++;
      assert.notEqual(category(secretAt(String(i),5,[r])),2);
    }
  }
  assert.ok(counts[1][0]>counts[0][0]+70);
  assert.ok(counts[1][2]<counts[0][2]-70);
  remember(r,9);
  for(let i=0;i<300;i++)assert.notEqual(category(secretAt(String(i),8,[r])),2);
});

test('hex expiry, permanent armor and Timekeeper skip bosses',()=>{
  const r=createRun();r.floor=8;r.modifiers=['split'];
  deal(r,11,0);deal(r,20,0);deal(r,27,0);
  assert.deepEqual(r.clock,[9,11,12]);
  assert.equal(pact(r,20),1);
  assert.equal(gunStats(r).armor,8);
  r.floor=9;
  assert.ok(hex(r,11));assert.ok(!hasMod('split',r));
  const p=createFighter(r);
  assert.equal(new Combat(9,()=>[p]).waveSeconds,42);
  r.floor=10;
  assert.ok(hasMod('split',r));
});

test('all 38 rooms can roll with a real inventory and fresh offers avoid repeats',()=>{
  const r=createRun();
  r.modifiers=['split'];
  r.gold=100;
  r.bonuses={luck:20};
  for(const id of itemIds) if(!isCurse(id))r.items[id]=3;
  const seen=new Set<number>();
  for(let i=0;i<5000;i++){
    r.floor=7+10*(i%6);
    const k=secretAt('exit'+i,r.floor,[r]);
    if(k>=0) {
      assert.ok(districtRooms[i%6].includes(k));
      if (r.floor < 41) assert.ok(![0,2,24,26,36].includes(k));
      seen.add(k);
    }
  }
  assert.equal(seen.size,38);
  r.floor=27;
  remember(r,30);
  for(let i=0;i<500;i++)assert.notEqual(secretAt('exit'+i,27,[r]),30);
});

test('secret item rewards show the exact item, effect, rarity and new stack count', () => {
  for (const k of [0,1,24,26,29,35,36]) {
    const r=createRun();
    r.gold=100;
    for (const id of itemIds) if (!isCurse(id)) r.items[id]=3;
    const result=deal(r,k,0);
    assert.ok(typeof result === 'object' && result.kind==='Item');
    const id=itemIds.find(i=>i===result.id)!;
    assert.equal(result.title,items[id][0]);
    assert.equal(result.effect,items[id][1]);
    assert.equal(result.tier,items[id][3]);
    assert.ok(result.detail.endsWith('×'+r.items[id]));
  }
});

test('secret reward previews match confirmation without spending or granting anything early', () => {
  const run = createRun();
  run.floor = 4;
  run.gold = 100;
  run.modifiers.push('pierce');
  for (const id of itemIds.filter(id => !isCurse(id) && items[id][3] === 2).slice(0, 3)) run.items[id] = 1;
  for (const k of [0,1,3,5,24,26,29,33,35,36]) {
    const before = structuredClone(run);
    const previews = rewardPreviews(run,k);
    assert.deepEqual(run,before);
    assert.ok(previews.some(Boolean), rooms[k]);
    previews.forEach((preview,i) => {
      if (!preview) return;
      assert.ok(preview.effect && preview.title);
      assert.deepEqual(deal(structuredClone(run),k,i),preview);
    });
  }
});

test('ambushes surround the party immediately and telegraph the next pack', () => {
  for (const count of [1, 2, 3, 4]) {
    const team = Array.from({length:count}, (_,i) => createFighter(createRun(), 220 + 16*i, 135));
    const fight = new Combat(4, () => team, true);
    const pack = [4, 5, 6, 8][count - 1];
    assert.equal(fight.enemies.length, pack * 3);
    assert.deepEqual(new Set(fight.enemies.map(e => e.key)), new Set(['riftHound','hexEye','graveHook']));
    assert.ok(fight.enemies.every(e => team.every(p => Math.hypot(e.x-p.x,e.y-p.y) >= 72)));
    assert.ok(fight.enemies.some(e => e.elite === 'rush'));
    assert.ok(fight.enemies.some(e => e.elite === 'volley'));
    for (let i = 0; i < 32; i++) fight.step(1000/60);
    assert.equal(fight.entities().filter(e => e.key === 'arrival').length, pack);
    for (let i = 0; i < 28; i++) fight.step(1000/60);
    assert.equal(fight.enemies.length, pack * 4);
  }
});

test('direct playtest supplies missing room prerequisites only in testing', () => {
  rooms.forEach((name, k) => {
    const r = createRun();
    r.gold = 1000;
    const before = structuredClone(r);
    prepareSecretTest(r, k);
    assert.deepEqual(r, before);
    r.testing = true;
    prepareSecretTest(r, k);
    assert.ok(trial(k) || choices(r, k).some(Boolean), name);
  });
});

test('chases and sentries require closing distance and actual rifle hits', () => {
  for (const k of [8,30,31]) {
    const t=startTrial(k,createRun());
    while(t.tick<0) stepTrial(t);
    assert.equal(t.tokens.length,0);
    const idle=structuredClone(t);
    while(!stepTrial(idle)) {}
    assert.equal(idle.score,0,rooms[k]+' should require movement');
    const start={...t.player};
    steer(t,t.target.x,t.target.y);
    stepTrial(t);
    assert.notDeepEqual(t.player,start);
    assert.equal(t.score,0);
    let fired=false;
    while(t.tick<t.duration && t.hp>0) {
      const coin=t.tokens.find(e=>e.type==='coin');
      const goal=coin ?? t.target;
      steer(t,goal.x,goal.y);
      if(stepTrial(t))break;
      if(t.tokens.some(e=>e.type==='shot')) fired=true;
    }
    assert.ok(fired,rooms[k]);
    assert.ok(t.score>0,rooms[k]);
    if(k===8) assert.equal(t.hp,0);
    if(k===31) assert.ok(t.score<=20);
  }
});
