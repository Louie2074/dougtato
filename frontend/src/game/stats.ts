import { damageFactor, gunStats, hasMod, heroName, stacks, type RunState } from './run';

export const luck = (run: RunState) => Math.min(30, stacks('dice', run) * 5 + (heroName(run) === 'Gambler' ? 10 : 0));
export const goldPercent = (run: RunState) =>
  (100 + stacks('penny', run) * 5 + stacks('idol', run) * 20) * (run.items.shackles ? 2 : 1);
export const hitbox = (run: RunState) => Math.max(1, 6 * 0.7 ** stacks('tiny', run)) * 1.6;
export const dodge = (run: RunState) => 100 * (1 - 0.96 ** stacks('rabbit', run));
export const blastRadius = (run: RunState) => heroName(run) === 'Demolitionist' ? 33 : 22;
export const lifetime = (run: RunState) => (1800 + 600 * stacks('range', run)) * (hasMod('barrel', run) ? 1.3 : 1);
export const targets = (run: RunState) => gunStats(run).pierce + Number(hasMod('spiral', run));
export const bullets = (run: RunState) => 1 + Number(hasMod('split', run)) + Number(hasMod('burst', run)) +
  Number(hasMod('rear', run)) + 2 * Number(hasMod('side', run));

// Main projectile against an unarmored, mid-range target. Use per-hit rounding, not rounded DPS.
export function rifle(run: RunState) {
  const stats = gunStats(run);
  const factor = damageFactor(run) * 0.85 ** stacks('overclock', run) * (run.items.magazine ? 0.5 : 1);
  const hit = Math.round(stats.damage * factor);
  const critical = Math.round((stats.damage * 2 + stacks('fang', run) * 5) * factor);
  const rate = 1000 / stats.fireDelay;
  const dps = (hit + (critical - hit) * stats.critPercent / 100) * rate * (stats.burst ? 2 : 1);
  return { ...stats, hit, critical, rate, dps };
}
