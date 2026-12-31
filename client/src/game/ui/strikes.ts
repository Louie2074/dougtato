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
      // Detail stays inside the committed sweep, so the leading tip still
      // reads as the hit boundary even with a full-circle or reversed attack.
      if (!reduced && progress > 0 && recovery < 1) {
        const fade = 1 - recovery;
        const x = p.x + dx*radius, y = p.y + dy*radius;
        if (thrust) {
          for (const side of [-1,1]) {
            trail.lineStyle(1,w.color,.8*fade)
              .lineBetween(x,y,x-16*dx-side*dy*5,y-16*dy+side*dx*5);
          }
        } else if (p.weapon === 'hammer' || p.weapon === 'battleaxe') {
          const steps = p.weapon === 'hammer' ? 4 : 7;
          for(let i=1;i<=steps;i++){
            const t = i / steps;
            const a = angle - sign*arc*Math.min(progress,.4)*t;
            const ux = Math.cos(a), uy = Math.sin(a);
            const tx = p.x+ux*(radius-3), ty = p.y+uy*(radius-3);
            const size = (i%2 ? 16 : 9)*(1-.55*t);
            trail.fillStyle(w.color,fade*(.86-.6*t)).fillTriangle(
              tx-uy*3,ty+ux*3, tx+uy*3,ty-ux*3,
              tx-size*(ux-.4*sign*uy),ty-size*(uy+.4*sign*ux));
          }
        } else if (p.weapon !== 'whip') {
          const paired = p.weapon === 'daggers';
          const a = angle - sign * arc * Math.min(progress, paired ? .52 : .28);
          trail.lineStyle(paired ? 2 : 1,w.color,.75*fade).beginPath()
            .arc(p.x,p.y,radius-(paired ? 9 : 6),Math.min(a,angle),Math.max(a,angle)).strokePath();
        }
        const hx = Math.round(x), hy = Math.round(y);
        trail.fillStyle(w.color,fade).fillRect(hx-4,hy-1,9,3).fillRect(hx-1,hy-4,3,9)
          .fillStyle(0xfffeed,fade).fillRect(hx-2,hy,5,1).fillRect(hx,hy-2,1,5);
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
