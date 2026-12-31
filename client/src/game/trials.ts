import { meleeWeapon } from './data/weapons';
import { meleeReach, meleeArc } from './stats';
import { isAttachment } from './data/modifiers';
import type { Position } from './campaign';
import { gunStats, type RunState } from './run';
import { trialSeconds } from './secrets';

type Token = Position & {
  type: 'coin' | 'blast' | 'chest' | 'bug' | 'shot' | 'bolt';
  dx: number;
  dy: number;
  age: number;
  hp: number;
};
export type Trial = ReturnType<typeof startTrial>;
export function startTrial(k: number, r: RunState) {
  const stats = gunStats(r);
  const melee = meleeWeapon(r);
  return {
    k,
    hero: r.hero,
    weapon: r.weapon,
    arc: melee ? meleeArc(r) : 0,
    evolution: r.evolution,
    floor: r.floor,
    stride: Math.max(4, Math.min(9, stats.moveSpeed / 14)),
    range: melee ? meleeReach(r) : k === 8 ? 74 : 100,
    lastDrop: -10,
    facing: 0,
    tick: -60,
    duration: (trialSeconds(k) ?? 15) * 20,
    score: 0,
    hits: 0,
    immune: 0,
    player: { x: 240, y: k === 8 ? 218 : 164 },
    aim: { x: 240, y: k === 8 ? 218 : 164 },
    target: { x: 240, y: 75 },
    hp: k === 8 ? 5 : k === 30 ? 3 : 18,
    tokens: [] as Token[],
    next: 0,
    mods: r.modifiers,
    speed: melee ? 7.5 : Math.min(10, stats.bulletSpeed / 24),
    rate: Math.max(3, Math.min(7, Math.round(stats.fireDelay / 50))),
    inset: 0,
  };
}
const dist = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
export function steer(t: Trial, x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return;
  t.aim = { x: Math.max(18, Math.min(462, x)), y: Math.max(60, Math.min(228, y)) };
}
export function stepTrial(t: Trial) {
  const n = ++t.tick;
  if (n < 0) return false;
  const { player: p, k, target: q, aim: a, tokens, mods } = t;
  const add = (type: Token['type'], x: number, y: number, dx = 0, dy = 0, hp = 1) =>
    tokens.push({ type, x, y, dx, dy, age: 0, hp });
  const hit = () => {
    if (n >= t.immune && t.hits < 5) {
      t.immune = n + 18;
      t.hits++;
    }
  };
  const d = Math.max(t.stride, dist(p, a));
  p.x += ((a.x - p.x) * t.stride) / d;
  p.y += ((a.y - p.y) * t.stride) / d;
  if (k === 8 || k === 31 || k === 30) {
    if (k === 30) {
      // Each destroyed sentry moves the fight to another section of the room.
      const stations = [
        [92, 85],
        [378, 171],
        [243, 64],
        [76, 192],
        [381, 82],
        [220, 197],
      ];
      [q.x, q.y] = stations[t.score % stations.length];
      if (n % 25 === 18) {
        const aim = Math.atan2(p.y - q.y, p.x - q.x);
        for (const offset of [-0.38, 0, 0.38])
          add('bolt', q.x, q.y, 5 * Math.cos(aim + offset), 5 * Math.sin(aim + offset));
      }
    } else {
      // Cut corners to intercept the courier along a figure eight.
      const phase = n / (k === 8 ? 38 : 32);
      q.x = 240 + 168 * Math.cos(phase);
      q.y = k === 8 ? 108 + 38 * Math.sin(2 * phase) : 135 + 66 * Math.sin(2 * phase);
    }
    function hitQuarry() {
      if (k === 31) {
        if (n - t.lastDrop >= 10) {
          add('coin', q.x, q.y);
          t.lastDrop = n;
        }
      } else if (k === 8) {
        t.score++;
        t.hp--;
      } else if (--t.hp === 0) {
        t.score++;
        t.hp = 3;
        t.next = n + 6;
        return true;
      }
      return t.hp === 0;
    }
    t.facing = Math.atan2(q.y - p.y, q.x - p.x);
    if (n >= t.next && dist(p, q) <= t.range && n >= t.immune) {
      t.next = n + t.rate;
      if (t.arc) {
        // Resolve the auto-aimed strike now, without creating a traveling round.
        hitQuarry();
      } else {
        const speed = Math.max(13, t.speed * 2);
        add('shot', p.x, p.y, speed * Math.cos(t.facing), speed * Math.sin(t.facing));
      }
    }
    for (const e of tokens) {
      e.x += e.dx;
      e.y += e.dy;
      e.age++;
      if (e.type === 'coin' && dist(p, e) < 22) {
        t.score++;
        e.hp = 0;
      } else if (e.type === 'bolt' && dist(p, e) < 10) {
        t.immune = n + 14;
        e.hp = 0;
      } else if (
        e.type === 'shot' &&
        Math.min(dist(e, q), Math.hypot(e.x - e.dx - q.x, e.y - e.dy - q.y)) < (mods.includes('wide') ? 20 : 16)
      ) {
        e.hp = 0;
        if (hitQuarry()) break;
      }
    }
    t.tokens = tokens.filter((e) => e.hp > 0 && e.age < 85 && e.x > 0 && e.x < 480 && e.y > 30 && e.y < 240);
    return t.hp <= 0 || (k === 30 && t.score >= 9) || n >= t.duration;
  }
  if (k === 17) t.inset = Math.floor((72 * n) / t.duration);
  if (k === 28 && n % 6 === 0) add('coin', 24 + ((n * 31) % 431), 35, 0, 3);
  if (k === 14 && n % (n < 80 ? 15 : n < 160 ? 10 : 6) === 0) {
    add('blast', p.x, p.y);
    add('blast', 40 + ((n * 97) % 400), 65 + ((n * 67) % 142));
  }
  if (k === 16) {
    q.x = 240 + 164 * Math.sin(n / 42);
    q.y = 87 + 25 * Math.cos(n / 12);
    if (n % Math.max(14, t.rate * 4) === 0) {
      const angle = Math.atan2(p.y - q.y, p.x - q.x);
      const spread = [0];
      if (mods.includes('split')) spread.push(0.25);
      if (mods.includes('burst') || mods.includes('double')) spread.push(-0.18);
      if (mods.includes('rear')) spread.push(Math.PI);
      if (mods.includes('side')) spread.push(-Math.PI / 2, Math.PI / 2);
      if (mods.some(isAttachment)) add('blast', p.x, p.y);
      for (const offset of spread)
        add('bolt', q.x, q.y, Math.cos(angle + offset) * t.speed * 0.65, Math.sin(angle + offset) * t.speed * 0.65);
    }
  }
  if ((k === 9 || k === 13 || k === 17) && n % (k === 13 ? 3 : 16) === 0) {
    const count = k === 13 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const edge = (n + i + Math.floor(n / 16)) % 4;
      add(
        k === 9 ? 'chest' : 'bug',
        edge < 2 ? 12 + 456 * edge : 20 + ((n * 47) % 436),
        edge < 2 ? 42 + ((n * 31) % 180) : 40 + (edge - 2) * 190,
        0,
        0,
        k === 9 ? 2 : 1,
      );
    }
  }
  const foes = tokens.filter((e) => e.type === 'chest' || e.type === 'bug');
  if (n % t.rate === 0) {
    const target = k === 16 ? q : foes.sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (target && (!t.arc || dist(p,target) <= t.range)) {
      const angle = Math.atan2(target.y - p.y, target.x - p.x);
      t.facing = angle;
      t.next = n + t.rate;
      if (t.arc) {
        if (k === 16) t.hp--;
        for (const foe of foes) {
          const delta = Math.atan2(foe.y - p.y, foe.x - p.x) - angle;
          if (dist(p,foe) <= t.range && Math.cos(delta) >= Math.cos(Math.min(Math.PI,t.arc/2)) && --foe.hp === 0) t.score++;
        }
      } else {
        for (const offset of mods.includes('split') ? [0, .22] : [0])
          add('shot', p.x, p.y, 12 * Math.cos(angle + offset), 12 * Math.sin(angle + offset));
      }
    }
  }
  if (k === 17 && (Math.abs(p.x - 240) > 230 - 2 * t.inset || Math.abs(p.y - 136) > 96 - t.inset)) hit();
  for (const e of tokens) {
    if (!e.hp) continue;
    e.age++;
    e.x += e.dx;
    e.y += e.dy;
    const range = dist(p, e);
    if (e.type === 'blast') {
      if (e.age === 22 && range < 37) hit();
      if (e.age > 26) e.hp = 0;
    } else if (e.type === 'coin') {
      if (range < 22) {
        t.score++;
        e.hp = 0;
      }
    } else if (e.type === 'shot') {
      if (k === 16 && dist(e, q) < 16) {
        t.hp = Math.max(0, t.hp - 1);
        e.hp = 0;
      }
      for (const foe of foes)
        if (e.hp && foe.hp && dist(e, foe) < 13) {
          foe.hp--;
          e.hp = 0;
          if (!foe.hp) t.score++;
        }
    } else {
      if (e.type === 'bolt') {
        if (mods.includes('accelerate') && e.age < 30) {
          e.dx *= 1.02;
          e.dy *= 1.02;
        }
        if (mods.includes('return') && e.age === 22) {
          e.dx *= -1;
          e.dy *= -1;
        }
        if (mods.includes('spiral') || mods.includes('wobble')) {
          const turn = Math.sin(e.age * 0.42) * 0.18;
          const x = e.dx;
          e.dx = x * Math.cos(turn) - e.dy * Math.sin(turn);
          e.dy = e.dy * Math.cos(turn) + x * Math.sin(turn);
        }
        if (mods.includes('replicate') && e.age === 9 && e.hp === 1 && tokens.length < 32)
          add('bolt', e.x, e.y, e.dx - e.dy * 0.25, e.dy + e.dx * 0.25, 2);
      }
      if (e.type !== 'bolt') {
        const speed = e.type === 'bug' ? 2.55 : 2;
        e.x += ((p.x - e.x) * speed) / Math.max(1, range);
        e.y += ((p.y - e.y) * speed) / Math.max(1, range);
      } else if (mods.includes('bounce') && e.age < 70) {
        if (e.x < 10 || e.x > 470) e.dx *= -1;
        if (e.y < 38 || e.y > 233) e.dy *= -1;
      }
      if (range < (e.type === 'bolt' ? (mods.includes('wide') ? 13 : 9) : 14)) {
        hit();
        e.hp = 0;
      }
    }
  }
  t.tokens = tokens.filter((e) => e.hp > 0 && e.x >= 0 && e.x <= 480 && e.y >= 30 && e.y <= 242 && e.age < 190);
  return n >= t.duration || t.hits >= 5 || t.hp <= 0;
}
export function finishTrial(r: RunState, t: Trial) {
  const { k, score, hits } = t;
  if (k === 8 && t.hp > 0) {
    const lost = Math.floor(r.gold * 0.15);
    r.gold -= lost;
    return 'Thief escaped · Lost ' + lost + ' gold';
  }
  const damage = Math.max(0, Math.min(r.hp - 1, Math.ceil(r.maxHp * hits * 0.04)));
  r.hp -= damage;
  r.taken += damage;
  const gold =
    k === 28
      ? score * 4
      : k === 30
        ? Math.min(72, score * 8)
        : k === 31
          ? score * 3
          : k === 8
            ? 12
            : hits >= 5
              ? 0
              : k === 16 && t.hp <= 0
                ? 35
                : 15;
  r.gold += gold;
  r.earned += gold;
  return (k === 8 ? 'Gold recovered · ' : damage ? '-' + damage + ' HP · ' : '') + '+' + gold + ' gold';
}
