import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRun, gunStats } from '../../client/src/game/run';
import { rifle } from '../../client/src/game/stats';
import { createFighter, fighterView, moveSpeed, Combat, COMBAT_STEP } from '../../client/src/game/combat';
import { assistedTarget } from '../../client/src/game/assist';
import { isWeapon, meleeWeapon, weaponIds, weaponKey, weaponMod, itemEffect, weaponStats, weapons, weaponOf } from '../../client/src/game/data/weapons';
import { MODIFIERS } from '../../client/src/game/data/modifiers';
import { silhouettes, projectiles } from '../../client/src/game/art/weapons';
import { effects } from '../../client/src/game/audio/effects';
import { startTrial, steer, stepTrial } from '../../client/src/game/trials';

test('legacy rifle fallback and all weapon identities, art, cues, inspections and base stats', () => {
  const r = createRun();
  delete r.weapon;
  assert.equal(weaponOf(r), weapons.rifle);
  assert.equal(weaponKey(r), 'gun');
  for (const invalid of [null, [], {}, 'toString', '__proto__', 'Rifle']) assert.ok(!isWeapon(invalid));
  assert.equal(new Set(weaponIds).size, 16);
  assert.equal(Object.keys(silhouettes).length, 15);
  assert.equal(Object.keys(projectiles).length, 9);
  const audio = effects(22050);
  assert.ok(audio['melee-impact'].length > 0);
  for (const id of weaponIds) {
    assert.ok(isWeapon(id));
    r.weapon = id;
    r.kills = 33;
    const v = fighterView(createFighter(r), 'Player', 0);
    assert.equal(v.weapon, id);
    assert.equal(v.loadout?.weapon, id);
    assert.equal(v.loadout?.kills, 33);
    assert.ok(weaponStats(id).includes('damage'));
    assert.equal(gunStats(r).fireDelay, weapons[id].delay);
    assert.ok(rifle(r).dps > 0);
    if (id !== 'rifle') {
      assert.ok(silhouettes[id]?.length);
      assert.equal(!!projectiles[id], !meleeWeapon(r));
    }
    assert.ok(audio[id==='rifle'?id:'weapon-'+id].some(sample=>sample!==0));
    for (const mod of MODIFIERS) {
      const mapped = weaponMod(mod.id,r);
      assert.equal(mapped.id,mod.id);
      assert.ok(mapped.name && mapped.desc);
      if (!meleeWeapon(r)) assert.equal(mapped.name,mod.name);
    }
  }
  assert.match(weaponMod('chain',{weapon:'arcRifle'}).desc,/Second arc/);
  assert.match(weaponMod('knockback',{weapon:'crossbow'}).desc,/350ms/);
  assert.match(weaponMod('bounce',{weapon:'sawblade'}).desc,/50%/);
  r.weapon='spear';
  assert.match(weaponMod('bounce',r).name,/Parry/);
  assert.match(itemEffect('powder',r),/reach/);
});

test('assisted aim ignores buried enemies and nonenemy network entities',()=>{
  const near = {id:1,key:'runner',scale:1,x:25,y:15,flash:false};
  const far = {...near,id:2,x:60};
  const buried = {...near,id:3,x:18,tell:'buried'};
  const shot = {id:4,key:'bullet',scale:1,x:15,y:15};
  const player = {x:15,y:15};
  assert.equal(assistedTarget(player,[shot,buried]),undefined);
  assert.deepEqual(assistedTarget(player,[shot,far,buried,near]),{x:25,y:15});
});

test('each melee choice can land direct hits and collect drops in moving-target trials',()=>{
  const r=createRun();
  for (const weapon of weaponIds) {
    r.weapon=weapon;
    if (!meleeWeapon(r)) continue;
    for (const id of [8,30,31,16]) {
      const t=startTrial(id,r);
      assert.ok(t.arc>0);
      for (let n=0;n<t.duration+70;n++) {
        steer(t,t.target.x,t.target.y);
        const done=stepTrial(t);
        assert.ok(t.tokens.every(e=>e.type!=='shot'));
        if (done) break;
      }
      assert.ok(id===16 ? t.hp<18 : t.score>0, weapon+' room '+id);
    }
  }
});

test('minigun preview matches sustained fire and movement penalty', () => {
  const run = createRun();
  run.weapon = 'minigun';
  const p = createFighter(run);
  const c = new Combat(1, () => [p]);
  const speed = moveSpeed(p, 0);
  for (let i = 0; i < 120; i++) {
    p.input = { x:0, y:0, fire:true, at:c.time, aim:0 };
    c.step(COMBAT_STEP);
  }
  assert.equal(moveSpeed(p, c.time), speed * .75);
  assert.ok(Math.abs(p.nextFire - p.firedAt! - 95) < COMBAT_STEP);
  assert.match(weaponStats('minigun'), /5.3 → 10.5\/s/);
});
