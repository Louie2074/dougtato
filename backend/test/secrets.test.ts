import { test } from 'node:test';
import assert from 'node:assert/strict';
import { secretAt, deal } from '../../frontend/src/game/secrets';
import { createRun, damageFactor } from '../../frontend/src/game/run';
import { rollStock } from '../../frontend/src/game/data/stock';
import { checkpoint, resume, discard } from '../../frontend/src/game/checkpoint';
import { Combat, createFighter } from '../../frontend/src/game/combat';

test('five unique secrets on optional floors with stable locations', () => {
  for (let i = 0; i < 100; i++) {
    const found = new Set<number>();
    for (let f = 1; f <= 60; f++) {
      const k = secretAt(String(i), f);
      if (k < 0) continue;
      assert.ok(f % 10 >= 2 && f % 10 <= 8);
      assert.ok(!found.has(k));
      found.add(k);
    }
    assert.equal(found.size, 5);
  }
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
  assert.ok(deal(r, 5, 0));
  assert.equal(deal(r, 5, 0), '');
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
  assert.equal(fight.remaining, 11);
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
