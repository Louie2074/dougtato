import { weaponOf } from './data/weapons';
import { pathItem, curses, emptySlots, secondWind, criticalMultiplier, pact,bulletPower,damageFactor, gunStats, hasMod, heroName, stacks, type RunState } from './run';

export { luck, reach } from './run';
export const xpBonus = (r: RunState) => (r.bonuses?.xp ?? 0) + 5*(r.items.guide ?? 0) +
  12*(r.items.notes ?? 0) + 30*(r.items.forbidden ?? 0) + 10*(r.items.fortune ?? 0);
export const armorReduction = (points: number) => 1 - 0.96 ** points;
export const regen = (r: RunState) => heroName(r)==='Golem' ? 0 : 0.5 ** pact(r,22) * Math.max(0, pathItem(r,'regen') + 3*stacks('sterileBandages',r) + stacks('boneRing',r) + stacks('oliveBranch',r) +
  Math.floor(emptySlots(r)/2)*stacks('incense',r) + (r.items.bandage ?? 0) * (r.hp < r.maxHp / 2 ? 6 : 1) + 2*(r.items.heart ?? 0) + (r.bonuses?.regen ?? 0) + (r.items.herbs ?? 0) +
  3*(r.items.kit ?? 0) + 5*(r.items.secondHeart ?? 0) + 8*(r.items.tree ?? 0) +
  6 * secondWind(r) + Math.min(6, Math.floor(r.maxHp / 50)) * stacks('ironRoot', r) - 2*(r.items.batFang ?? 0));
export const goldPercent = (run: RunState) =>
  Math.round(Math.max(.4, .92 ** stacks('brokenCompass', run)) * ((pathItem(run,'gold') + 5*stacks('goldenPockets',run)) + (run.bonuses?.gold ?? 0) + 4*(run.items.purse ?? 0) + 5*(run.items.charmLuck ?? 0) + (20 + stacks('penny', run) + stacks('idol', run) * 4) * (run.items.shackles ? 8 : 5)));
export const hitbox = (run: RunState) => Math.max(1, 6 * 0.7 ** stacks('tiny', run)) * 1.6;
export const dodge = (run: RunState) => 100 * (1 - Math.max(.15, 1 - (pathItem(run,'dodge')+3*curses(run)*stacks('hexMirror',run))/100) * (run.evolution==='Phantom'?.88:run.evolution==='Lucky Star'?.9:1)*0.96 ** stacks('rabbit', run));
export const blastRadius = (run: RunState) => 7*stacks('extraFuse',run) + (run.evolution==='Nuclear'?46:heroName(run) === 'Demolitionist' ? 33 : 22);
export const meleeReach = (r:RunState) => (weaponOf(r).reach + 3*stacks('powder',r) + 9*stacks('range',r)
  + 5*stacks('rangefinder',r) + (hasMod('pierce',r)?14:0) + (hasMod('barrel',r)?15:0))
  * Math.max(.6,.85**stacks('tunnelVision',r));
export const meleeArc = (r:RunState) => weaponOf(r).arc + (hasMod('wide',r)?.5:0) +
  (hasMod('split',r)?.8:0)+(hasMod('wobble',r)?.7:0);
export const lifetime = (run: RunState) => (1800 + 600 * stacks('range', run)) * (hasMod('barrel', run) ? 1.3 : 1) * Math.max(.4, .8 ** stacks('tunnelVision', run));
export const targets = (run: RunState) => gunStats(run).pierce + Number(hasMod('spiral', run));
export const bullets = (run: RunState) => weaponOf(run).pellets + pact(run,23) + Number(hasMod('split', run)) + Number(hasMod('burst', run)) +
  Number(hasMod('rear', run)) + 2 * Number(hasMod('side', run));

// Main projectile against an unarmored, mid-range target. Use per-hit rounding, not rounded DPS.
export function rifle(run: RunState) {
  const stats = gunStats(run);
  const factor = bulletPower(run)*damageFactor(run) * 0.85 ** stacks('overclock', run) * (run.items.magazine ? 0.5 : 1);
  const hit = Math.round(stats.damage * factor);
  const critical = Math.round((stats.damage * criticalMultiplier(run) + stacks('fang', run) * 5) * factor);
  const rate = 1000 / stats.fireDelay;
  const dps = weaponOf(run).pellets * (hit + (critical - hit) * stats.critPercent / 100) * rate * (stats.burst ? 2 : 1);
  return { ...stats, hit, critical, rate, dps };
}
