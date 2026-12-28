import { pact,bulletPower,damageFactor, gunStats, hasMod, heroName, stacks, type RunState } from './run';

export function luck(r: RunState) {
  const i = r.items;
  return Math.max(0,Math.min(100, (r.bonuses?.luck ?? 0) + (heroName(r) === 'Gambler' ? 10 : 0) +
    Math.min(30, 5 * (i.dice ?? 0)) + 3*(i.coin ?? 0) + (i.carrot ?? 0) + 7*(i.foot ?? 0) +
    5*(i.charmLuck ?? 0) + 15*(i.orbLuck ?? 0) + 10*(i.fortune ?? 0) + 25*(i.royal ?? 0)));
}
export const xpBonus = (r: RunState) => (r.bonuses?.xp ?? 0) + 5*(r.items.guide ?? 0) +
  12*(r.items.notes ?? 0) + 30*(r.items.forbidden ?? 0) + 10*(r.items.fortune ?? 0);
export const reach = (r: RunState) => 100 + (r.bonuses?.reach ?? 0) + 20*(r.items.magnet ?? 0) + 50*(r.items.horse ?? 0);
export const armorReduction = (points: number) => 1 - 0.96 ** points;
export const regen = (r: RunState) => 0.5 ** pact(r,22) * Math.max(0, (r.items.bandage ?? 0) + 2*(r.items.heart ?? 0) + (r.bonuses?.regen ?? 0) + (r.items.herbs ?? 0) +
  3*(r.items.kit ?? 0) + 5*(r.items.secondHeart ?? 0) + 8*(r.items.tree ?? 0) - 2*(r.items.batFang ?? 0));
export const goldPercent = (run: RunState) =>
  (run.bonuses?.gold ?? 0) + 4*(run.items.purse ?? 0) + 5*(run.items.charmLuck ?? 0) + (20 + stacks('penny', run) + stacks('idol', run) * 4) * (run.items.shackles ? 8 : 5);
export const hitbox = (run: RunState) => Math.max(1, 6 * 0.7 ** stacks('tiny', run)) * 1.6;
export const dodge = (run: RunState) => 100 * (1 - (run.evolution==='Phantom'?.88:run.evolution==='Lucky Star'?.9:1)*0.96 ** stacks('rabbit', run));
export const blastRadius = (run: RunState) => run.evolution==='Nuclear'?46:heroName(run) === 'Demolitionist' ? 33 : 22;
export const lifetime = (run: RunState) => (1800 + 600 * stacks('range', run)) * (hasMod('barrel', run) ? 1.3 : 1);
export const targets = (run: RunState) => gunStats(run).pierce + Number(hasMod('spiral', run));
export const bullets = (run: RunState) => 1 + pact(run,23) + Number(hasMod('split', run)) + Number(hasMod('burst', run)) +
  Number(hasMod('rear', run)) + 2 * Number(hasMod('side', run));

// Main projectile against an unarmored, mid-range target. Use per-hit rounding, not rounded DPS.
export function rifle(run: RunState) {
  const stats = gunStats(run);
  const factor = bulletPower(run)*damageFactor(run) * 0.85 ** stacks('overclock', run) * (run.items.magazine ? 0.5 : 1);
  const hit = Math.round(stats.damage * factor);
  const critical = Math.round((stats.damage * (run.evolution==="Deadeye"?3:2) + stacks('fang', run) * 5) * factor);
  const rate = 1000 / stats.fireDelay;
  const dps = (hit + (critical - hit) * stats.critPercent / 100) * rate * (stats.burst ? 2 : 1);
  return { ...stats, hit, critical, rate, dps };
}
