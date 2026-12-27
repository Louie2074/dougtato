import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abilityIds } from "../../frontend/src/game/data/gear";
import { choices, secretAt, deal } from '../../frontend/src/game/secrets';
import { createRun, damageFactor } from '../../frontend/src/game/run';
import { rollStock } from '../../frontend/src/game/data/stock';
import { checkpoint, resume, discard } from '../../frontend/src/game/checkpoint';
import { Combat, createFighter } from '../../frontend/src/game/combat';

test('regular exits roll stable rooms before both shops and ordinary floors', () => {
  const seen = new Set<number>();
  let visits = 0, beforeShop = 0;
  for (let i=0;i<100;i++) for (let f=1;f<=60;f++) {
    const k = secretAt(String(i),f);
    assert.equal(k,secretAt(String(i),f));
    if (f%10 === 0) assert.equal(k,-1);
    if (k < 0) continue;
    visits++;
    if ((f+1)%5===0) beforeShop++;
    seen.add(k);
  }
  assert.equal(seen.size,8);
  assert.ok(visits>500 && visits<800 && beforeShop>0 && beforeShop<visits);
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
  legacy.run.items.bloodMoney = 1;
  legacy.run.locks[1].id = legacy.stage.stock.offers[1].id = 'bloodMoney';
  raw = JSON.stringify(legacy);
  const migrated = resume()!;
  assert.ok(!('bloodMoney' in migrated.run.items));
  assert.equal(migrated.run.locks[1],null);
  assert.notEqual(migrated.stage.stock!.offers[1].id,'bloodMoney');
  checkpoint(r, { cleared: true, shopped: true });
  r.testing = true;
  r.floor = 49;
  checkpoint(r, {});
  assert.equal(resume()!.run.floor, 5);
  assert.ok(resume()!.stage.cleared);
  discard();
  assert.equal(resume(), undefined);
  raw = 'broken';
  assert.equal(resume(), undefined);
});
test('special enemies telegraph before they attack and ambush has a finite budget', () => {
  const p = createFighter(createRun());
  const fight = new Combat(48, () => [p], true);
  assert.equal(fight.remaining, 18);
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

test('cursed waves alternate guaranteed elites and end at 20 seconds for every party size', () => {
  for (const count of [1, 2, 3, 4]) {
    const players = Array.from({ length: count }, () => createFighter(createRun()));
    const fight = new Combat(1, () => players, true);
    for (const player of players) player.run.hp = 10000;
    for (let i = 0; i < 1199; i++) fight.step(1000 / 60);
    assert.equal(fight.waveSeconds, 1);
    const seen = players[0].run.encounters;
    assert.ok(seen.rush >= 2 && seen.volley >= 2);
    assert.equal(fight.step(1000 / 60), 'cleared');
  }
});
