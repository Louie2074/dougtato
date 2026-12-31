import type Phaser from 'phaser';
import type { CombatEffect, PlayerView } from '../campaign';
import { weaponOf } from '../data/weapons';

// Time each pose from the server's committed direction, reach and attack timings.
export function meleePoses() {
  const swings = new Map<string, { effect: CombatEffect; start: number }>();
  return {
    clear: () => swings.clear(),
    begin(effect: CombatEffect, now: number) {
      if (effect.owner) swings.set(effect.owner, { effect, start: now });
    },
    pose(p: PlayerView, now: number, trail: Phaser.GameObjects.Graphics, reduced: boolean) {
      const key = p.loadout?.runId ?? '';
      const swing = swings.get(key);
      if (!swing) return { angle: p.aim, length: 25 };
      const { effect, start } = swing;
      const w = weaponOf(p);
      const aim = effect.aim ?? p.aim, arc = effect.arc ?? w.arc, radius = effect.radius ?? w.reach;
      const windup = effect.duration ?? w.windup;
      const phase = (now - start - windup) / Math.max(1, effect.active ?? w.active);
      const sign = effect.reverse ? -1 : 1;
      const progress = unit(phase);
      const thrust = p.weapon === 'spear' && arc < .6;
      const angle = thrust ? aim : aim + sign * arc * (progress - .5);
      const dx = Math.cos(angle), dy = Math.sin(angle);
      if (phase < 0) {
        const ready = unit((now - start) / Math.max(1, windup));
        const count = Math.ceil(arc * radius / 6);
        trail.fillStyle(w.color, .38 + ready * .33);
        for (let i = 0; i <= count; i++) {
          const a = aim + arc * (i / count - .5);
          trail.fillRect(Math.round(p.x + Math.cos(a) * radius), Math.round(p.y + Math.sin(a) * radius), 2, 2);
        }
        return { angle: aim + (angle - aim) * ready, length: 25 - 8 * ready };
      }
      const recovery = unit((phase - 1) * 1.8);
      if (recovery === 1) swings.delete(key);
      const length = radius - (radius - 25) * recovery;
      if (thrust) {
        trail.lineStyle(3, w.color, .6 * (1 - recovery)).lineBetween(p.x, p.y, p.x + dx * length, p.y + dy * length);
      } else if (progress > 0) {
        const a = angle - sign * arc * Math.min(progress, reduced ? .15 : .4);
        trail.lineStyle(reduced ? 2 : 4, w.color, .56 * (1 - recovery))
          .beginPath().arc(p.x, p.y, radius - 2, Math.min(a, angle), Math.max(a, angle)).strokePath();
        if (!reduced) trail.lineStyle(1, 0xfff8e2, .87 * (1 - recovery))
          .beginPath().arc(p.x, p.y, radius, Math.min(a, angle), Math.max(a, angle)).strokePath();
      }
      if (p.weapon === 'whip') {
        for (let i = 4; i <= length; i += 3) {
          const a = angle - sign * .34 * Math.sin(i / length * Math.PI);
          trail.fillStyle(i % 2 ? w.color : 0xfff4ec).fillRect(Math.round(p.x + Math.cos(a)*i), Math.round(p.y + Math.sin(a)*i), 2, 2);
        }
        return {angle, length: 19};
      }
      return { angle: angle + (aim - angle) * recovery, length };
    },
  };
}

const unit = (value: number) => Math.max(0, Math.min(1, value));
