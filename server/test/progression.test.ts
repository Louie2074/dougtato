import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRun } from '../../client/src/game/run';
import { Combat, createFighter, COMBAT_STEP } from '../../client/src/game/combat';
import { luck, regen, reach } from '../../client/src/game/stats';
import { oddsFor, rollStock, levelCost } from '../../client/src/game/data/stock';
import { applyShopAction } from '../../client/src/game/data/shopActions';

test('rarity gates and Luck apply even with no early abilities left', () => {
  const r = createRun();
  r.items.royal = 4;
  r.abilities = ['pulse','blink','dash','heal','guard','purge','sprint'];
  assert.equal(luck(r),100);
  for (let floor = 0; floor <= 60; floor++) {
    r.floor = floor;
    const odds = Object.values(oddsFor(floor,100));
    assert.ok(odds.every(n=>n>=0));
    assert.ok(Math.abs(odds.reduce((s,n)=>s+n)-100)<1e-6);
    const shop = rollStock(r);
    assert.equal(shop.offers.length,4);
    assert.ok(shop.offers.every(o=>o.tier <= (floor<=10 ? 2 : floor<=20 ? 3 : 4)));
  }
});

test('Jackpot applies on acquisition, undo restores price and free rerolls are spent', () => {
  const r = createRun();
  const stock = rollStock(r);
  stock.offers[0] = {kind:'item',id:'jackpot',cost:5,tier:4,name:'Jackpot',desc:''};
  const cost = stock.refreshCost;
  applyShopAction(r,stock,{type:'buy',index:0});
  assert.equal(stock.refreshCost,0);
  applyShopAction(r,stock,{type:'undo'});
  assert.equal(stock.refreshCost,cost);
  applyShopAction(r,stock,{type:'buy',index:0});
  const next = applyShopAction(r,stock,{type:'reroll'})!;
  assert.ok(next.refreshCost > 0);
  assert.equal(r.gold,95);
});

test('Hive Mother adds use the same health for damage thresholds as for spawning', () => {
  const p = createFighter(createRun());
  const fight = new Combat(20,()=>[p]);
  fight['spawn']('swarmling',{x:5,y:5});
  const bee = fight.enemies.at(-1)!;
  assert.equal(fight['maxHealth'](bee),bee.hp);
});

test('banked upgrades require valid confirmation before rewards, preserve overflow and reject repeats', () => {
  const r = createRun();
  r.xp = levelCost(r)+17;
  r.items.serum = r.items.tome = 1;
  const s = rollStock(r,0,true);
  assert.equal(r.choices?.length,5);
  assert.equal(applyShopAction(r,s,{type:'ready'}),undefined);
  assert.equal(applyShopAction(r,s,{type:'level',index:-1}),undefined);
  const before = r.gold;
  assert.ok(applyShopAction(r,s,{type:'redraw'}));
  assert.equal(r.gold,before-15);
  const next = applyShopAction(r,s,{type:'level',index:0})!;
  assert.ok(next.reward);
  assert.equal(r.level,2);
  assert.ok(r.maxHp>=102);
  assert.equal(r.xp,17);
  assert.equal(applyShopAction(r,next,{type:'level',index:0}),undefined);
});

test('opening draw includes sustain, with no duplicate cards or legendary offers', () => {
  const r = createRun();
  for (const f of [0,5]) {
    r.floor = f;
    for (let i=0; i<100; i++) {
      const cards = rollStock(r).offers;
      assert.ok(cards.some(o=>['herbs','parasite','kit','vial'].includes(o.id)));
      assert.ok(cards.every(o=>o.tier<=2));
      assert.equal(new Set(cards.map(o=>o.id)).size,4);
    }
  }
});

test('recovery respects the drain budget, full HP and pickup expiry', () => {
  const p = createFighter(createRun(4));
  p.run.hp = 20;
  const fight = new Combat(10,()=>[p]);
  fight['damage'](fight.boss!,500,p);
  fight['damage'](fight.boss!,100,p);
  assert.equal(p.run.hp,23);
  fight.time = 1001;
  fight['damage'](fight.boss!,100,p);
  assert.equal(p.run.hp,24);
  p.run.hp = p.run.maxHp;
  fight['drops'].push({owner:p,id:100,x:p.x,y:p.y,food:1,ends:1100});
  fight.step(COMBAT_STEP);
  assert.equal(fight['drops'].length,1);
  fight.time=1101;
  fight.step(COMBAT_STEP);
  assert.equal(fight['drops'].length,0);
});

test('shared XP averages bonuses and food belongs to one player', () => {
  const a = createFighter(createRun()), b = createFighter(createRun());
  a.run.items.guide = 2;
  const fight = new Combat(1,()=>[a,b]);
  fight['gainXp'](100);
  assert.equal(a.run.xp,105);
  assert.equal(b.run.xp,105);
  a.run.items.kit = a.run.items.magnet = 1;
  assert.equal(regen(a.run),3);
  assert.equal(reach(a.run),120);
  a.run.hp = b.run.hp = 50;
  fight['drops'].push({owner:a,id:100,x:a.x,y:a.y,food:1,ends:10000});
  fight.step(COMBAT_STEP);
  assert.equal(a.run.hp,60);
  assert.equal(b.run.hp,50);
  assert.equal(fight['drops'].length,0);
});

test('percentage armor banks fractional savings on small hits and scales with hit size', () => {
  for (const hit of [4, 20]) {
    const p = createFighter(createRun());
    p.run.bonuses = {armor:1};
    p.run.hp = p.run.maxHp = 1000;
    const fight = new Combat(1,()=>[p]);
    for (let i=0; i<25; i++) {
      fight.time += 600;
      fight['hurt'](p,hit);
    }
    assert.equal(p.run.taken,24*hit);
  }
});

test('regen gear and level points heal at the same reduced rate', () => {
  const p = createFighter(createRun());
  p.run.hp = 50;
  p.run.bonuses = {regen:2};
  p.run.items = {bandage:1,heart:1};
  const fight = new Combat(1,()=>[p]);
  for (let i=0;i<16;i++) fight['stepPlayer'](p,1000);
  assert.equal(p.run.hp,55);
});

import {itemDiff,levelPreview,pendingLevels} from '../../client/src/game/preview';
test('level cards use real stats and shop comparisons preserve the live run',()=>{
 const r=createRun();r.xp=940;
 const before=structuredClone(r);
 assert.equal(pendingLevels(r),2);
 assert.match(levelPreview(r,{stat:'hp',amount:6,tier:1}),/100 → 106 HP/);
 const diff=itemDiff('glass',r,10);
 assert.ok(diff.some(d=>d.loss)&&diff.some(d=>!d.loss));
 assert.deepEqual(r,before);
});
