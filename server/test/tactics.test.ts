import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Combat, createFighter, COMBAT_STEP, type Fighter } from '../../client/src/game/combat';
import { ENEMIES, ENEMY_IDS, pickEnemy, type EnemyId } from '../../client/src/game/data/enemies';
import { weaponIds, meleeWeapon } from '../../client/src/game/data/weapons';
import { tacticalId } from '../../client/src/game/tactics';
import { createRun } from '../../client/src/game/run';

function fight(id: EnemyId, gap: number, allies: Fighter[] = []) {
  const p = createFighter(createRun());
  const c = new Combat(1, () => [p,...allies]);
  c['pending'] = 0;
  c.objects = [];
  const e = c['spawn'](id,{x:p.x-gap,y:p.y});
  const view = () => c.entities().find(x=>x.id===e.id)!;
  return {c,p,e,view};
}
function advance(c: Combat, ms: number, tick = COMBAT_STEP) {
  const end = c.time + ms;
  while (end - c.time > .0001) c.step(Math.min(tick,end-c.time));
}

test('enemy pool staggers introductions and mixes armed units with unarmed creatures', t => {
  const armed = ENEMY_IDS.filter(tacticalId);
  assert.equal(armed.length,12);
  const first = armed.map(id=>ENEMIES[id].unlock);
  assert.equal(new Set(first).size,12);
  assert.ok(Math.min(...first) > 1);
  let draw = 0;
  t.mock.method(Math,'random',() => draw);
  for (const floor of [1,2,4,6,7,9,12,16,18,22,60]) {
    const seen = new Set<EnemyId>();
    for (let n=0;n<512;n++) {
      draw=n/512;
      const foe=pickEnemy(floor);
      assert.ok(foe.unlock<=floor);
      seen.add(foe.id);
    }
    assert.ok(seen.has('runner') && seen.has('shambler'));
    for (const id of armed) assert.equal(seen.has(id),ENEMIES[id].unlock<=floor,id);
  }
});

const gaps = {brute:41,charger:91,blinker:103,warlord:126,swordsman:30,spearman:65,mauler:33,archer:112,rifleman:126,grenadier:114,flanker:56,mason:142};
const armed = Object.keys(gaps) as (keyof typeof gaps)[];

test('windups lock their target, announce reach, then show a safe recovery in the shared view', () => {
  for (const id of armed) {
    const {c,p,e,view} = fight(id,gaps[id]);
    c.step(COMBAT_STEP);
    const opening = view();
    assert.ok(c.sounds.has('windup-'+id),id);
    assert.equal(opening.phase,0,id);
    assert.ok(opening.radius && opening.to && opening.tell && opening.facing===0,id);
    assert.ok(e.attack!.style.windup >= 650,id);
    const {windup,recovery} = e.attack!.style;
    p.y += 86;
    advance(c,windup-5);
    assert.equal(view().facing,0,id);
    assert.deepEqual(view().to,opening.to,id);
    assert.ok(view().phase! > .95,id);
    assert.equal(c.shots.length,0,id);
    assert.equal(c.barriers.length,0,id);
    advance(c,25);
    assert.equal(view().tell,'recover',id);
    assert.ok(c.sounds.has('release-'+id),id);
    advance(c,recovery-75);
    assert.equal(view().tell,'recover',id);
    assert.ok(view().phase! > .9,id);
    assert.equal(p.run.taken,0,id);
  }
});

test('committed attacks hit once on the marked area at 30, 60 and 120 Hz', () => {
  for (const hz of [30,60,120]) for (const id of armed) {
    if (id==='mason') continue;
    const {c,p,e} = fight(id,gaps[id]);
    c.step(1000/hz);
    const delay = e.attack!.style.windup;
    advance(c,delay-10,1000/hz);
    assert.equal(p.run.taken,0,id);
    advance(c,960,1000/hz);
    assert.equal(p.run.taken,ENEMIES[id].damage,id+' '+hz);
    if (id==='spearman' || id==='flanker') assert.ok(e.x>p.x,id);
  }
});

test('rifle bursts keep the original line, stop on close approach and never fire point blank', () => {
  for (const id of ['rifleman','archer'] as const) {
    const {c,p} = fight(id,12);
    advance(c,3200);
    assert.equal(c.shots.length,0);
    assert.equal(p.run.taken,0);
  }
  for (const elite of [false,true]) {
    const {c,p,e} = fight('rifleman',175);
    if (elite) e.elite='volley';
    advance(c,1020);
    assert.equal(c.shots.length,1);
    p.y += 55;
    advance(c,455);
    assert.equal(c.shots.length,elite?4:3);
    assert.ok(c.shots.every(s=>s.angle===0));
  }
  const {c,p,e} = fight('rifleman',128);
  advance(c,1030);
  p.x=e.x+15;
  advance(c,310);
  assert.equal(e.attack?.fired,1);
});

test('committed attacks are interrupted by freeze, pulls and knockback without contact leaks', () => {
  for (const stop of ['frozen','knockback','pull']) {
    const {c,p,e} = fight('swordsman',9);
    advance(c,620);
    if (stop==='frozen') e.frozen=1200;
    if (stop==='knockback') e.knockback={angle:Math.PI,until:1200};
    if (stop==='pull') e.pull={x:p.x,y:p.y,until:1200};
    advance(c,425);
    assert.equal(p.run.taken,0,stop);
    assert.equal(e.attack,undefined,stop);
  }
});

test('Mason cover is announced, solid, temporary and cannot trap an approaching player', () => {
  const {c,p,e,view}=fight('mason',142);
  c.step(COMBAT_STEP);
  const at=view().to!;
  advance(c,1200);
  const wall=c.barriers[0];
  assert.ok(wall && wall.hp>0);
  assert.equal(c.barrierBetween(e,p),wall);
  assert.equal(wall.x,at.x);
  assert.ok(c.entities().some(x=>x.key==='barrier' && x.id===wall.id));
  advance(c,3800);
  assert.ok(!c.barriers.includes(wall));
  const second=fight('mason',142);
  second.c.step(COMBAT_STEP);
  Object.assign(second.p,second.view().to);
  advance(second.c,1200);
  assert.equal(second.c.barriers.length,0);
});

test('new cover blocks committed thrusts, bombs and rifle bursts', () => {
  for (const id of ['spearman','rifleman','grenadier'] as const) {
    const {c,p,e}=fight(id,id==='spearman'?80:140);
    advance(c,500);
    c.addBarrier({x:(p.x+e.x)/2-6,y:p.y},12,4000,200);
    assert.equal(c.barriers.length,1);
    advance(c,1670);
    assert.equal(p.run.taken,0,id);
    assert.ok(p.x>e.x);
  }
});

test('opposite flankers approach from different sides before committing', () => {
  const {c,p,e}=fight('flanker',155);
  const other=c['spawn']('flanker',{x:e.x,y:e.y});
  advance(c,550);
  assert.ok((other.y-p.y)*(e.y-p.y)<0);
  assert.ok(e.x>p.x-155 && other.x>p.x-155);
});

test('every melee weapon closes on every new foe and removes it without any ranged gear', t => {
  t.mock.method(Math,'random',()=>.9);
  for (const weapon of weaponIds) if (meleeWeapon({weapon})) {
    for (const id of armed) {
      const {p,c,e} = fight(id,142);
      p.run.weapon = weapon;
      for (let i=0;i<330 && e.hp>0 && p.run.hp>0;i++) {
        const aim=Math.atan2(e.y-p.y,e.x-p.x);
        const moving=Math.hypot(e.x-p.x,e.y-p.y)>25;
        p.input={x:moving?Math.cos(aim):0,y:moving?Math.sin(aim):0,aim,fire:true,at:c.time};
        c.step(1000/30);
      }
      assert.ok(e.hp<=0 && p.run.hp>0,weapon+' vs '+id);
      assert.equal(p.run.kills,1);
    }
  }
});

test('a teammate can interrupt a rifle burst and overlapping sword warnings are staggered', () => {
  const ally=createFighter(createRun(),302,160);
  const rifle=fight('rifleman',170,[ally]);
  advance(rifle.c,1030);
  ally.x=rifle.e.x;
  ally.y=rifle.e.y+12;
  advance(rifle.c,450);
  assert.equal(rifle.e.attack?.fired,1);
  assert.equal(ally.run.taken,0);
  const {c,p,e}=fight('swordsman',33);
  const other=c['spawn']('swordsman',{x:p.x+33,y:p.y});
  advance(c,510);
  assert.equal(e.attack?.style.tell,'slash');
  assert.equal(other.attack,undefined);
  advance(c,500);
  assert.equal(other.attack?.style.tell,'slash');
  assert.ok(e.attack?.release !== undefined);
});

test('brute flails leave space inside the sweep and warlords can be rushed',()=>{
  for(const gap of [16,34,65]){
    const {c,p,e}=fight('brute',34);
    const hp=p.run.hp;
    c.step(COMBAT_STEP);
    p.x=e.x+gap;
    advance(c,1040);
    assert.equal(p.run.hp<hp,gap===34,'gap '+gap);
  }
  for(const rush of [false,true]){
    const {c,p,e}=fight('warlord',124);
    c.step(COMBAT_STEP);
    if(rush)p.x=e.x+25;
    advance(c,1060);
    assert.equal(c.shots.filter(s=>s.key==='danger-warAxe').length,rush?0:3);
  }
});
