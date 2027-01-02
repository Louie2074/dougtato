import type { Position } from './campaign';
import type { Combat, Enemy, Fighter } from './combat';
import type { EnemyId } from './data/enemies';
import { GRENADE_MS } from './data/modifiers';
import { BOTTOM, LEFT, RIGHT } from './field';
import { hitbox } from './stats';

export type Barrier = Position & { id: number; radius: number; until: number; hp: number; max: number };

// Reach is the distance at which an enemy commits. The separate radius
// describes the actual damage area shown during the entire windup.
export const SWORD_HALF_ANGLE = 55 * Math.PI / 180, LUNGE_MS = 200, BURST_MS = 145;
export const FLAIL_SAFE = 19, AXE_SPREAD = .36;
export const attacks = {
  brute: { tell: 'flail', reach: 56, radius: 59, windup: 1020, recovery: 1120 },
  charger: { tell: 'ram', reach: 126, radius: 9, windup: 790, recovery: 1320 },
  blinker: { tell: 'warp', reach: 138, radius: 23, windup: 920, recovery: 1080 },
  warlord: { tell: 'axes', reach: 188, radius: 3, windup: 1050, recovery: 1340 },
  swordsman: { tell: 'slash', reach: 41, radius: 41, windup: 670, recovery: 940 },
  spearman: { tell: 'lunge', reach: 80, radius: 6, windup: 850, recovery: 1260 },
  mauler: { tell: 'hammer', reach: 53, radius: 32, windup: 1140, recovery: 1500 },
  archer: { tell: 'draw', reach: 208, radius: 3, windup: 810, recovery: 1240 },
  rifleman: { tell: 'burst', reach: 238, radius: 3, windup: 980, recovery: 1690 },
  grenadier: { tell: 'bomb', reach: 162, radius: 34, windup: 1260, recovery: 1890 },
  flanker: { tell: 'flank', reach: 66, radius: 6, windup: 710, recovery: 1150 },
  mason: { tell: 'build', reach: 156, radius: 18, windup: 1120, recovery: 1480 },
} as const satisfies Partial<Record<EnemyId, object>>;

type Style = typeof attacks[keyof typeof attacks];
export type Attack = {
  style: Style; from: Position; to: Position; facing: number;
  start: number; release?: number; thrown?: boolean; fired?: number; stopped?: boolean;
  struck?: Set<Fighter>;
};
export const tacticalId = (id: string): id is keyof typeof attacks => Object.hasOwn(attacks, id);
export const tactical = (e: Enemy) => tacticalId(e.def.id);

export function attackView(e: Enemy, time: number) {
  const a = e.attack;
  if (!a) return {};
  const elapsed = time - (a.release ?? a.start);
  return {
    tell: a.release === undefined ? a.style.tell : 'recover',
    facing: a.facing, to: a.to, radius: a.style.radius,
    phase: Math.min(1, elapsed / (a.release === undefined ? a.style.windup : a.style.recovery)),
  };
}

const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const bearing = (a: Position, b: Position) => Math.atan2(b.y - a.y, b.x - a.x);
const point = ({x,y}: Position) => ({x,y});
const offset = (p: Position, angle: number, amount: number) =>
  ({x:p.x + amount * Math.cos(angle), y:p.y + amount * Math.sin(angle)});
const standing = (p: Fighter) => p.connected && p.run.hp > 0;
const close = (c: Combat, e: Enemy) => c.players().some(p => standing(p) && distance(p,e) < 37);
const ranged = (style: Style) => style.tell === 'axes' || style.tell === 'draw' || style.tell === 'burst';
const thrust = (style: Style) => style.tell === 'ram' || style.tell === 'lunge' || style.tell === 'flank';

function approach(c: Combat, e: Enemy, target: Position, seconds: number, blocked: boolean) {
  const angle = bearing(e,target);
  const speed = e.def.speed * (1 + Math.min(.52, c.floor * .009)) * (e.boosted ? 1.25 : 1) *
    (e.elite === 'rush' ? 1.45 : 1);
  // Split flankers left and right. Switch flanks if a wall or arena edge
  // blocks the route. None of the ranged units kite a melee player.
  const side = e.id % 2 ? 1 : -1;
  const turn = blocked ? 1.29 : e.def.id === 'flanker' ? .86 : 0;
  for (const delta of turn ? [turn*side,-turn*side,0] : [0]) {
    const to = offset(e,angle+delta,speed*seconds);
    if (to.x < LEFT+12 || to.x > RIGHT-12 || to.y < c.top+13 || to.y > BOTTOM-13) continue;
    if (c.barrierBetween(e,to,c.enemyRadius(e))) continue;
    Object.assign(e,to);
    break;
  }
  e.facing = angle;
}

function commit(c: Combat, e: Enemy, target: Position, style: Style) {
  const facing = bearing(e,target);
  const range = style.tell === 'hammer' ? 29 : style.tell === 'build' ? distance(e,target)*.5 : style.reach;
  const to = style.tell === 'bomb' || style.tell === 'warp' ? point(target) :
    style.tell === 'flail' ? point(e) : offset(e,facing,range);
  if (thrust(style)) {
    to.x = Math.max(LEFT+12, Math.min(RIGHT-12, to.x));
    to.y = Math.max(c.top+13, Math.min(BOTTOM-13, to.y));
  }
  e.facing = facing;
  e.attack = {style, from:point(e), to, facing, start:c.time};
  c.sounds.add('windup-'+e.def.id);
}

function damage(c: Combat, e: Enemy) {
  return e.def.damage + (e.boosted ? 3 : 0) + (e.elite === 'volley' ? 2 : 0);
}

function impact(c: Combat, e: Enemy, a: Attack) {
  const { tell, radius } = a.style;
  if (tell === 'build') {
    c.addBarrier(a.to, radius, 3600, 12 + Math.min(24, Math.floor(c.floor / 2)));
    e.next = c.time + 5200;
    return;
  }
  if (tell !== 'slash') {
    if (c.barrierBetween(e,a.to)) return;
    if (tell === 'warp') {
      c.effect(e,{kind:'chain',to:a.to,color:0xda92ff});
      Object.assign(e,a.to);
    }
    if (tell !== 'flail') c.effect(a.to, {kind:'blast',radius,color:
      tell === 'warp' ? 0xda92ff : tell === 'bomb' ? 0xff7032 : 0xf8b378});
  }
  for (const p of c.players()) {
    if (!standing(p)) continue;
    const center = tell === 'slash' ? e : a.to;
    const d = distance(center,p);
    // The visible annulus is exact. Even a melee build can duck inside the chain.
    if (tell === 'flail' ? d < FLAIL_SAFE || d > radius : d > radius + hitbox(p.run)) continue;
    if (c.barrierBetween(center,p)) continue;
    if (tell === 'slash' && Math.cos(bearing(e,p)-a.facing) < Math.cos(SWORD_HALF_ANGLE)) continue;
    c.hurt(p,damage(c,e),c.damageSource(e),tell === 'bomb' ? undefined : e, bearing(p,center));
  }
}

// Travel the marked segment over 200 ms. Sweep each step, including long
// simulation frames, but never hit the same fighter twice during a lunge.
function lunge(c: Combat, e: Enemy, a: Attack, elapsed: number) {
  const t = Math.min(1, elapsed/LUNGE_MS);
  const from = point(e);
  const to = {x:a.from.x+(a.to.x-a.from.x)*t, y:a.from.y+(a.to.y-a.from.y)*t};
  if (c.barrierBetween(from,to,c.enemyRadius(e))) { a.stopped = true; return; }
  Object.assign(e,to);
  const dx = to.x-from.x, dy = to.y-from.y;
  const struck = a.struck ??= new Set<Fighter>();
  for (const p of c.players()) {
    if (!standing(p) || struck.has(p)) continue;
    const fraction = Math.max(0, Math.min(1, ((p.x-from.x)*dx+(p.y-from.y)*dy)/(dx*dx+dy*dy || 1)));
    const nearest = {x:from.x+fraction*dx,y:from.y+fraction*dy};
    if (distance(p,nearest) > a.style.radius+hitbox(p.run) || c.barrierBetween(nearest,p)) continue;
    struck.add(p);
    c.hurt(p,damage(c,e),c.damageSource(e),e);
  }
  if (t === 1) a.stopped = true;
}

function shoot(c: Combat, e: Enemy, a: Attack, elapsed: number) {
  const burst = a.style.tell === 'burst';
  const count = (burst ? 3 : 1) + Number(e.elite === 'volley');
  const fired = a.fired ?? 0;
  if (fired >= count || elapsed < fired * BURST_MS) return;
  // Closing the gap interrupts even an in-progress burst.
  if (close(c,e)) { a.stopped = true; return; }
  if (a.style.tell === 'axes') {
    for (const offset of [-AXE_SPREAD,0,AXE_SPREAD]) {
      c.launchShot(e,{key:'danger-warAxe',angle:a.facing+offset,speed:139,damage:damage(c,e),
        source:c.damageSource(e),pierce:1,expires:c.time+1000*a.style.reach/139});
    }
    c.sounds.add('release-warlord');
    a.stopped=true;
    return;
  }
  const speed = burst ? 205 : 147;
  c.launchShot(e,{
    key:burst?'danger-rifleSlug':'danger-arrowHead', angle:a.facing, speed, damage:damage(c,e), source:c.damageSource(e),
    pierce:1, expires:c.time + 1000*a.style.reach/speed,
  });
  c.sounds.add('release-'+e.def.id);
  a.fired = fired + 1;
}

function progress(c: Combat, e: Enemy, a: Attack) {
  const {style} = a;
  if (a.release === undefined) {
    const left = a.start + style.windup - c.time;
    if (style.tell === 'bomb' && left <= GRENADE_MS && !a.thrown && !c.barrierBetween(e,a.to)) {
      c.effect(e,{kind:'grenade',to:a.to,color:0xff7942});
      a.thrown = true;
    }
    if (left > 0) return;
    a.release = c.time;
    if (!ranged(style)) {
      c.sounds.add('release-'+e.def.id);
      if (!thrust(style)) impact(c,e,a);
    }
  }
  const elapsed = c.time-a.release;
  if (!a.stopped && thrust(style)) lunge(c,e,a,elapsed);
  if (!a.stopped && ranged(style)) shoot(c,e,a,elapsed);
  if (elapsed >= style.recovery) e.attack = undefined;
}

// Return true to take ownership of movement, timing and all damage, including
// deliberate harmless windows while players cross a ranged enemy's muzzle.
export function stepTactics(c: Combat, e: Enemy, target: Position, seconds: number) {
  if (!tacticalId(e.def.id)) return false;
  if (e.attack) { progress(c,e,e.attack); return true; }
  const style = attacks[e.def.id];
  const d = distance(e,target);
  const blocked = !!c.barrierBetween(e,target,c.enemyRadius(e));
  if (d > style.reach || blocked) {
    approach(c,e,target,seconds,blocked);
    return true;
  }
  e.facing = bearing(e,target);
  if (e.next > c.time || e.shot > c.time || (ranged(style) && close(c,e))) return true;
  if (style.tell === 'build' && d < 84) return true;
  // Stagger nearby commitments, including the first teaching encounter.
  if (c.enemies.some(other => other.hp > 0 && other.attack && distance(other,e) < 110 &&
    c.time-other.attack.start < (c.floor < 6 ? 770 : 210))) {
    e.next = c.time+120;
    return true;
  }
  commit(c,e,target,style);
  return true;
}
