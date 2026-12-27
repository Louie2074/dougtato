import { outdoors } from './data/floors';
import { terrainFor, patchRadius, WARNING, FADE, type Terrain, type Patch } from './terrain';
import { ENEMIES, pickEnemy, scaledHp, wavePlan, type EnemyDef, type EnemyId } from './data/enemies';
import { finalBoss, minibossAt, minibosses } from './data/minibosses';
import { dashTickDamage, pulseDamage, abilitySeconds, lifestealPercent, pulseRadius, heroName, damageFactor, hasMod, gunStats, healPlayer, stacks, type RunState } from './run';
import type { CombatEffect, EntityView, PlayerView, Position } from './campaign';

export const RESCUE_RADIUS = 26;
const RESCUE_MS = 1500;
export const COMBAT_STEP = 1000 / 60;

const TOP = 14, BOTTOM = 270 - TOP;
const powers = Object.values(minibosses);
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Position, b: Position) => Math.atan2(b.y - a.y, b.x - a.x);
const teleport = (p: Position, x: number, y: number, top: number) => {
  p.x = Math.max(12, Math.min(468, x));
  p.y = Math.max(top + 13, Math.min(BOTTOM - 13, y));
};
const move = (p: Position, angle: number, length: number, top: number) =>
  teleport(p, p.x + Math.cos(angle) * length, p.y + Math.sin(angle) * length, top);
const nearest = <T extends Position>(point: Position, targets: T[]): T | undefined =>
  targets.reduce<T | undefined>((best, target) =>
    !best || distance(point, target) < distance(point, best) ? target : best, undefined);

export type MoveInput = { x: number; y: number; aim: number; fire: boolean };
export type Input = MoveInput & { at: number };
export type MoveCommand = MoveInput & { seq: number };

export function movePosition(player: Position, input: Position, speed: number, ms: number, ground?: Terrain, drift?: Position, top = TOP) {
  if (ground === 'honey') speed *= 0.55;
  if (drift) {
    const mix = ground === 'ice' ? 1 - Math.exp(-ms / 190) : 1;
    const norm = Math.max(1, Math.hypot(input.x, input.y));
    drift.x += (input.x / norm - drift.x) * mix;
    drift.y += (input.y / norm - drift.y) * mix;
    input = drift;
  }
  const step = speed * ms / (1000 * Math.max(1, Math.hypot(input.x, input.y)));
  teleport(player, player.x + input.x * step, player.y + input.y * step, top);
}

export function moveSpeed(player: Fighter, time: number) {
  return gunStats(player.run).moveSpeed * (player.sprint > time ? 2 : 1);
}
export type Fighter = Position & {
  run: RunState; connected: boolean; aim: number; input?: Input;
  nextFire: number; cooldown: number[]; invuln: number; guard: number; sprint: number;
  bandage: number; renew: number; healTicks: number;
  reviveMs?: number;
  drift?: Position;
  ground?: Terrain;
  hurtUntil?: number;
  dash?: { from: Position; to: Position; start: number };
};
export function createFighter(run: RunState, x = 240, y = 135): Fighter {
  return { run, x, y, drift: { x: 0, y: 0 }, ground: undefined, reviveMs: 0, connected: true, aim: 0, nextFire: 280, cooldown: [0, 0],
    invuln: 0, guard: 0, sprint: 0, bandage: 4000, renew: 0, healTicks: 0 };
}

export function fighterView(player: Fighter, name: string, time: number): PlayerView {
  const { x, y, aim, run } = player;
  return { x, y, aim, name, revive: player.connected && run.hp <= 0 ? (player.reviveMs ?? 0) / RESCUE_MS : undefined,
    hero: run.hero, hp: run.hp, maxHp: run.maxHp, down: run.hp <= 0,
    hurt: (player.hurtUntil ?? 0) > time,
    loadout: { gold: run.gold, modifiers: run.modifiers, items: run.items, equipped: run.equipped,
      cooldowns: player.cooldown.map(readyAt => Math.max(0, readyAt - time)) },
  };
}

export function touchesStairs(player: Fighter) {
  return player.run.hp > 0 && Math.hypot(player.x - 240, player.y - 155) < 16;
}

function hitAlongPath(from: Position, to: Position, center: Position, radius: number) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const along = Math.max(0, Math.min(1,
    ((center.x - from.x) * dx + (center.y - from.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(from.x + dx * along - center.x, from.y + dy * along - center.y) <= radius;
}

type Enemy = Position & {
  id: number; def: Pick<EnemyDef, 'hp' | 'speed' | 'damage' | 'scale'> & { id: EnemyId | 'boss' };
  key: string; hp: number; frozen: number; next: number; shot: number; elite?: 'volley' | 'rush';
  wave?: boolean; eliteNext: number; poison?: { player: Fighter; until: number };
  drillUntil?: number;
  pull?: Position & { until: number }; knockback?: { angle: number; until: number };
};
type Shot = Position & {
  id: number; key: string; angle: number; speed: number; expires: number;
  player?: Fighter; damage: number; pierce: number; lastHit?: number; wide?: boolean;
  age?: number; power?: number; size?: number; copied?: boolean; generation?: number;
  fragment?: boolean; redirected?: boolean; shattered?: boolean; returned?: boolean;
  spiralPhase?: number; mirrored?: boolean; travelAngle?: number;
  trailStart?: Position; nextTrail?: number;
};
function shotScale(shot: Shot) {
  return shot.fragment ? 0.6 : (shot.size ?? 1) * 0.78 ** (shot.generation ?? 0);
}
type Zone = Position & { id: number; begins: number; ends: number; gravity: boolean };
type Trail = Position & { scorch?: boolean; id: number; to: Position; ends: number; next: number; player: Fighter; damage: number };

export class Combat {
  time = 0;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  sounds = new Set<string>();
  private effects: CombatEffect[] = [];
  private zones: Zone[] = [];
  private trails: Trail[] = [];
  private roundStats = new Map<Fighter, ReturnType<typeof gunStats>>();
  private nextStorm = 0;
  private wells: (Position & { id: number; ends: number })[] = [];
  private jobs: { at: number; run: () => void }[] = [];
  private id = 0;
  private spawnAt = 200;
  private pending: number;
  private readonly plan;
  private waveKills = 0;
  private goldPaid = 0;
  private charge?: { angle: number; start: number };
  private stingerAt = 900;
  private attackIndex = 0;
  private won = false;
  patches: Patch[] = [];
  private nextTerrain = 2200;
  private terrainWave = 0;
  readonly mini;
  boss?: Enemy;

  readonly top: number;

  constructor(readonly floor: number, readonly players: () => Fighter[]) {
    // The terrace parapet ends at row 29 of the 135px background.
    this.top = outdoors(floor) ? TOP + Math.ceil(29 * (BOTTOM - TOP) / 135) : TOP;
    if (outdoors(floor)) this.nextTerrain = Infinity;
    else if (floor > 20 && floor <= 30) {
      this.patches = terrainFor(floor, 0, 0, []);
      this.nextTerrain = Infinity;
    }
    this.mini = minibossAt(floor);
    const party = Math.max(1, players().filter(p => p.connected).length);
    this.plan = wavePlan(floor, party);
    this.pending = this.mini || floor === 60 ? 0 : this.plan.size;
    if (this.mini || floor === 60) {
      const mini = this.mini;
      const hp = (mini?.hp ?? finalBoss.hp) * party;
      const boss: Enemy = {
        id: ++this.id, key: mini?.key ?? finalBoss.key, x: 240, y: mini ? 65 : 74, hp,
        def: { id: 'boss', hp, speed: floor === 10 ? 30 : mini ? 24 : 22, damage: mini ? 10 + floor / 5 : 18,
          scale: mini ? 1.8 : 1.6 },
        next: 1100, shot: 0, frozen: 0, eliteNext: 0,
      };
      this.enemies.push(boss);
      this.boss = boss;
    }
  }

  get remaining() {
    return this.boss ? undefined : this.pending + this.enemies.length;
  }

  step(ms: number): 'playing' | 'cleared' | 'won' | 'defeated' {
    this.time += ms;
    if (this.time >= this.nextTerrain && (this.pending || this.enemies.length)) {
      const targets = this.players().filter(p => p.connected && p.run.hp > 0);
      this.patches = terrainFor(this.floor, this.terrainWave++, this.time, targets);
      this.nextTerrain = Math.max(...this.patches.map(p => p.ends)) + FADE + Math.random() * 650;
    }
    if (this.pending && this.time >= this.spawnAt && this.enemies.length < this.plan.limit) {
      this.spawn(pickEnemy(this.floor).id, undefined, true);
      this.pending--;
      this.spawnAt = Math.max(this.spawnAt + this.plan.interval, this.time + 100);
    }
    const jobs = this.jobs.filter(job => job.at <= this.time);
    this.jobs = this.jobs.filter(job => job.at > this.time);
    for (const job of jobs) job.run();
    for (const player of this.players()) if (player.run.hp > 0) this.stepPlayer(player, ms);
    for (const enemy of [...this.enemies]) if (enemy.hp > 0) this.stepEnemy(enemy, ms);
    this.roundStats.clear();
    for (const shot of [...this.shots]) {
      if (shot.player && !this.roundStats.has(shot.player)) this.roundStats.set(shot.player, gunStats(shot.player.run));
      this.stepShot(shot, ms);
    }
    if (this.time >= this.nextStorm) {
      this.nextStorm = this.time + 220;
      for (const player of this.players()) {
        if (!hasMod('storm', player.run)) continue;
        const rounds = this.shots.filter(s => s.player === player && s.expires > this.time && !s.fragment);
        const struck = new Set<Enemy>();
        for (let i = 1; i < Math.min(13, rounds.length); i++) {
          const a = rounds[i - 1], b = rounds[i];
          if (distance(a, b) > 105) continue;
          this.effect(a, { kind: 'chain', to: { x: b.x, y: b.y } });
          for (const enemy of this.enemies) {
            if (struck.has(enemy) || !hitAlongPath(a, b, enemy, this.enemyRadius(enemy) + 3)) continue;
            struck.add(enemy);
            this.damage(enemy, a.damage * 0.45, player);
          }
        }
      }
    }
    this.wells = this.wells.filter(w => w.ends > this.time);
    for (const shot of this.shots) {
      if (shot.expires > this.time || !shot.player || shot.fragment || !hasMod('singularity', shot.player.run)) continue;
      if (this.wells.length >= 24 || this.wells.some(w => distance(w, shot) < 24)) continue;
      this.wells.push({ id: ++this.id, x: shot.x, y: shot.y, ends: this.time + 800 });
    }
    for (const well of this.wells) for (const enemy of this.enemies) {
      if (enemy.def.id !== 'boss' && distance(enemy, well) < 50)
        enemy.pull = { x: well.x, y: well.y, until: this.time + 60 };
    }
    for (const trail of this.trails) {
      if (trail.next <= trail.ends && this.time >= trail.next) {
        trail.next += 250;
        const dx = trail.to.x - trail.x, dy = trail.to.y - trail.y;
        for (const enemy of [...this.enemies]) {
          const along = Math.max(0, Math.min(1,
            ((enemy.x - trail.x) * dx + (enemy.y - trail.y) * dy) / (dx * dx + dy * dy || 1)));
          if (distance(enemy, { x: trail.x + dx * along, y: trail.y + dy * along }) <= 10)
            this.damage(enemy, trail.damage, trail.player);
        }
      }
    }
    this.trails = this.trails.filter(trail => trail.ends > this.time);
    this.zones = this.zones.filter(zone => zone.ends > this.time);
    this.enemies = this.enemies.filter(enemy => enemy.hp > 0);
    // Recycle the oldest projectiles per owner so high fire rates and splitting
    // cannot flood co-op snapshots or evict another player's shots or dash.
    const counts = new Map<Fighter, number>();
    const retain = (player: Fighter, limit: number) => {
      const n = (counts.get(player) ?? 0) + 1;
      counts.set(player, n);
      return n <= limit;
    };
    this.shots = this.shots.reverse().filter(s => s.expires > this.time &&
      (!s.player || retain(s.player, 64))).reverse();
    counts.clear();
    this.trails = this.trails.reverse().filter(t => !t.scorch || retain(t.player, 20)).reverse();
    if (!this.players().some(player => player.run.hp > 0)) return 'defeated';
    if (this.won || (!this.pending && !this.enemies.length)) {
      this.patches.length = 0;
      for (const player of this.players()) {
        if (this.boss) healPlayer(player.run.maxHp, player.run);
        player.ground = undefined;
        player.reviveMs = 0;
      }
      return this.won ? 'won' : 'cleared';
    }
    this.rescue(ms);
    return 'playing';
  }

  private effect(point: Position, effect: Omit<CombatEffect, 'id' | keyof Position>) {
    this.effects.push({ ...effect, x: point.x, y: point.y, id: ++this.id });
  }

  drainEffects(): CombatEffect[] {
    return this.effects.splice(0);
  }

  private later(ms: number, run: () => void) {
    this.jobs.push({ at: this.time + ms, run });
  }

  private spawn(id: EnemyId, position?: Position, wave = false) {
    if (!position) {
      const x = 12 + Math.random() * 456;
      const y = this.top + 13 + Math.random() * (BOTTOM - this.top - 26);
      position = [{ x, y: this.top + 13 }, { x, y: BOTTOM - 13 }, { x: 12, y }, { x: 468, y }][Math.floor(Math.random() * 4)];
    }
    const def = ENEMIES[id];
    const elite = wave && this.floor >= 3 && Math.random() < 0.035 + this.floor * 0.0015
      ? Math.random() < 0.5 ? 'volley' : 'rush' : undefined;
    this.enemies.push({
      ...position, y: Math.max(position.y, this.top + 13), id: ++this.id, key: id, def, wave, hp: Math.ceil(scaledHp(def.hp, this.floor) * this.plan.hp * (elite ? 1.75 : 1)),
      frozen: 0, next: 0, shot: 0, elite, eliteNext: this.time + 1400,
    });
  }

  private rescue(ms: number) {
    const players = this.players();
    if (!players.some(p => p.run.hp <= 0)) return;
    const helpers = players.filter(p => p.connected && p.run.hp > 0);
    for (const ally of players) {
      if (ally.run.hp > 0) continue;
      const helper = nearest(ally, helpers);
      if (!ally.connected || !helper || distance(ally, helper) > RESCUE_RADIUS) {
        ally.reviveMs = 0;
        continue;
      }
      ally.reviveMs = (ally.reviveMs ?? 0) + ms;
      if (ally.reviveMs + 1e-6 < RESCUE_MS) continue;
      ally.reviveMs = 0;
      ally.run.hp = Math.ceil(ally.run.maxHp * 0.4);
      ally.invuln = this.time + 1800;
      helper.run.revives++;
      this.effect(ally, { kind: 'revive', radius: RESCUE_RADIUS, color: 0x78e4b4, text: 'REVIVED' });
    }
  }

  private stepPlayer(player: Fighter, ms: number) {
    const { run } = player;
    const stats = gunStats(run);
    const previous = run.time;
    run.time += ms;
    if (run.items.devil && Math.floor(run.time / 5000) > Math.floor(previous / 5000)) {
      run.hp = Math.max(0, run.hp - 1);
      this.effect(player, { kind: 'damage', color: 0xff5484, text: '-1' });
      this.reviveFeather(player);
      if (!run.hp) return;
    }
    player.ground = undefined;
    const protection = stacks('goggles', run);
    for (const patch of this.patches) {
      const d = distance(player, patch);
      if (this.time < patch.begins || this.time >= patch.ends || d > patchRadius(patch, this.time)) continue;
      switch (patch.kind) {
        case 'ice': case 'honey': player.ground = patch.kind; break;
        case 'lava': this.hurt(player, 8 - protection); break;
        case 'poison': this.hurt(player, 4 - protection); break;
        case 'gravity':
          if (d < 9) this.hurt(player, 5 - protection);
          if (!player.dash) move(player, angleTo(player, patch), Math.min(d, 32 * ms / 1000), this.top);
          break;
      }
    }
    if (run.hp <= 0) return;
    if (this.time >= player.bandage) {
      healPlayer(stacks('bandage', run) + 2 * stacks('heart', run), run);
      player.bandage += 4000;
    }
    if (player.healTicks && this.time >= player.renew) {
      healPlayer(10, run);
      player.healTicks--;
      player.renew += 1000;
    }
    for (const zone of this.zones) {
      if (zone.begins > this.time || distance(zone, player) > (zone.gravity ? 65 : 28)) continue;
      if (zone.gravity) {
        if (distance(zone, player) < 12) this.hurt(player, 12);
        move(player, angleTo(player, zone), 46 * ms / 1000, this.top);
      } else this.hurt(player, 6);
    }
    const dash = player.dash;
    if (dash) {
      const progress = Math.min(1, (this.time - dash.start) / 160);
      teleport(player, dash.from.x + (dash.to.x - dash.from.x) * progress,
        dash.from.y + (dash.to.y - dash.from.y) * progress, this.top);
      if (progress === 1) player.dash = undefined;
    }
    const input = player.input;
    if (!input || this.time - input.at > 250 || !player.connected) return;
    if (!dash) this.movePlayer(player, input, ms);
    if (!input.fire || this.time < player.nextFire) return;
    // Preserve sub-frame time during held fire, but never bank shots while idle.
    const late = this.time - player.nextFire;
    player.nextFire = (late < ms ? player.nextFire : this.time) + stats.fireDelay;
    this.sounds.add(stats.split ? 'split' : 'shot');
    const shoot = (angle: number, power = 1) => {
      if (run.hp <= 0 || !this.players().includes(player)) return;
      this.shots.push({
        id: ++this.id, x: player.x, y: player.y, key: 'bullet', angle, speed: stats.bulletSpeed,
        player, power: run.items.magazine ? power / 2 : power, age: 0, damage: stats.damage, pierce: stats.pierce + Number(hasMod('spiral', run)),
        expires: this.time + 1800 + 600 * stacks('range', run), wide: stats.wide,
      });
    };
    shoot(input.aim);
    if (hasMod('side', run)) {
      shoot(input.aim - Math.PI / 2, 0.5);
      shoot(input.aim + Math.PI / 2, 0.5);
    }
    if (stats.rear) shoot(input.aim + Math.PI);
    if (stats.split) shoot(input.aim + 0.22);
    if (stats.burst) this.later(120, () => shoot(input.aim));
  }

  movePlayer(player: Fighter, input: Input, ms: number) {
    player.aim = input.aim;
    movePosition(player, input, moveSpeed(player, this.time), ms, player.ground, player.drift, this.top);
  }

  cast(player: Fighter, slot: number, aim: number, target?: Position) {
    const run = player.run;
    const id = run.equipped[slot];
    if (!id || run.hp <= 0 || (player.cooldown[slot] ?? 0) > this.time) return;
    const protect = (ms: number) => { player.invuln = Math.max(player.invuln, this.time + ms); };
    if (player.dash && (id === 'blink' || id === 'dash')) return;
    if (target) aim = angleTo(player, target);
    const range = target ? distance(player, target) : Infinity;
    const radius = pulseRadius(run);
    switch (id) {
      case 'blink': move(player, aim, Math.min(85, range), this.top); protect(350); break;
      case 'shield': protect(3000); break;
      case 'heal':
        if (run.hp >= run.maxHp) return;
        healPlayer(30, run);
        break;
      case 'pulse': this.splash(player, radius, pulseDamage(run), player); break;
      case 'frost':
        for (const enemy of this.enemies)
          if (enemy.def.id !== 'boss' && distance(player, enemy) <= 80) enemy.frozen = this.time + 3000;
        break;
      case 'dash': {
        const from = { x: player.x, y: player.y };
        const to = { ...from };
        move(to, aim, Math.min(100, range), this.top);
        player.dash = { from, to, start: this.time };
        this.trails.push({ ...from, id: ++this.id, to,
          ends: this.time + 3000, next: this.time + 250, player, damage: dashTickDamage(run) });
        protect(260);
        break;
      }
      case 'guard': player.guard = this.time + 6000; break;
      case 'purge':
        for (const shot of this.shots) if (!shot.player && distance(shot, player) <= 110) shot.expires = 0;
        protect(1000);
        break;
      case 'sprint': player.sprint = this.time + 4000; break;
      case 'renew': player.healTicks = 5; player.renew = this.time + 1000; break;
    }
    player.cooldown[slot] = this.time + abilitySeconds(id, run) * 1000;
    const effectRadius = id === 'pulse' ? radius : id === 'frost' ? 80 : id === 'purge' ? 110 : 20;
    this.effect(player, { kind: 'aura', radius: effectRadius, color: id === 'heal' || id === 'renew' ? 0x78e4b4 : 0x98baff });
    this.sounds.add('nova');
  }

  private hurt(player: Fighter, damage: number) {
    const run = player.run;
    if (run.hp <= 0 || player.invuln > this.time) return;
    if (stacks('rabbit', run) && Math.random() >= 0.96 ** stacks('rabbit', run)) {
      player.invuln = this.time + 500;
      this.effect(player, { kind: 'aura', text: 'DODGE', color: 0x78e4b4 });
      return;
    }
    run.hp = Math.max(0, run.hp - Math.max(1, damage - gunStats(run).armor - (player.guard > this.time ? 8 : 0)));
    player.invuln = this.time + 500 + 50 * stacks('charm', run);
    this.sounds.add('hurt');
    player.hurtUntil = this.time + 120;
    this.reviveFeather(player);
  }

  private reviveFeather(player: Fighter) {
    const { run } = player;
    if (!run.hp && stacks('feather', run)) {
      run.items.feather = stacks('feather', run) - 1;
      run.hp = Math.ceil(run.maxHp / 2);
      player.invuln = this.time + 2000;
      this.effect(player, { kind: 'revive', radius: 40, color: 0xffcd60, text: 'PHOENIX / REVIVED' });
    }
  }

  private stepEnemy(enemy: Enemy, ms: number) {
    if (enemy.poison && enemy.poison.until > this.time) {
      this.damage(enemy, 2.4 * ms / 1000, enemy.poison.player, false);
      if (enemy.hp <= 0) return;
    }
    const alive = this.players().filter(player => player.run.hp > 0);
    const target = nearest(enemy, alive);
    if (!target) return;
    const seconds = ms / 1000;
    if (enemy.pull && enemy.pull.until > this.time) {
      move(enemy, angleTo(enemy, enemy.pull), distance(enemy, enemy.pull) * 9 * seconds, this.top);
    } else if (enemy.knockback && enemy.knockback.until > this.time) {
      move(enemy, enemy.knockback.angle, 80 * seconds, this.top);
    } else if (enemy.frozen <= this.time) {
      if (enemy.def.id === 'boss') this.stepBoss(enemy, target, seconds);
      else {
        const id = enemy.def.id;
        if (enemy.elite && this.time >= enemy.eliteNext) {
          enemy.eliteNext = this.time + 2800;
          if (enemy.elite === 'volley') for (let i = 0; i < 6; i++) this.enemyShot(enemy, i * Math.PI / 3, 70);
        }
        let speed = enemy.def.speed * (enemy.elite === 'rush' && enemy.eliteNext - this.time > 2050 ? 2.4 : 1);
        if (this.time >= enemy.next) {
          const aim = angleTo(enemy, target);
          switch (id) {
            case 'spitter': enemy.next = this.time + 1400; this.enemyShot(enemy, aim, 90); break;
            case 'warlord': enemy.next = this.time + 1600; this.enemyShot(enemy, aim, 100); break;
            case 'charger': enemy.next = this.time + 1800; speed = 120; break;
            case 'nest':
              enemy.next = this.time + 3200;
              if (this.enemies.length < this.plan.limit) this.spawn('swarmling', { x: enemy.x + 8, y: enemy.y });
              break;
            case 'mender':
              enemy.next = this.time + 1600;
              for (const ally of this.enemies) if (ally.hp > 0 && distance(enemy, ally) < 40) ally.hp += 4;
              break;
            case 'blinker':
              enemy.next = this.time + 2200;
              teleport(enemy, target.x + Math.random() * 80 - 40, target.y + Math.random() * 80 - 40, this.top);
              break;
          }
        }
        move(enemy, angleTo(enemy, target), speed * seconds, this.top);
      }
    }
    for (const player of alive)
      if (distance(enemy, player) < this.enemyRadius(enemy) + this.playerRadius(player)) this.hurt(player, enemy.def.damage);
  }

  private enemyRadius(enemy: Enemy) {
    return enemy.def.id === 'boss' ? (this.mini ? 8 : 13) * enemy.def.scale : 7 * enemy.def.scale * 1.45;
  }

  private playerRadius(player: Fighter) {
    return Math.max(1, 6 * 0.7 ** stacks('tiny', player.run)) * 1.6;
  }

  private stepBoss(boss: Enemy, target: Fighter, seconds: number) {
    const angle = angleTo(boss, target);
    if ((!this.mini || this.mini.key === 'hive') && this.time >= this.stingerAt) {
      const spread = this.mini ? 3 : 2;
      for (let i = -spread; i <= spread; i++) this.enemyShot(boss, angle + i * 0.28, 108, 'stinger');
      this.stingerAt = this.time + (this.mini ? 1500 : 2200);
    }
    if (this.charge) {
      const elapsed = this.time - this.charge.start;
      if (elapsed >= 0 && elapsed < 520) move(boss, this.charge.angle, 235 * seconds, this.top);
      if (elapsed >= 520) {
        if (this.mini?.key === 'butcher' && boss.hp <= boss.def.hp / 2) {
          for (let i = 0; i < 6; i++) this.enemyShot(boss, this.charge.angle + i * Math.PI / 3, 85);
        }
        this.charge = undefined;
        for (const p of this.players()) if (distance(p, boss) <= 36) this.hurt(p, 15);
      }
      return;
    }
    move(boss, angle, boss.def.speed * seconds, this.top);
    if (this.time < boss.next) return;
    const attack = this.mini ?? powers[this.attackIndex++ % powers.length];
    boss.next = this.time + (this.mini ? attack.cooldown : 1400 + 600 * boss.hp / boss.def.hp);
    switch (attack.key) {
      case 'butcher': this.charge = { angle, start: this.time + 650 }; break;
      case 'hive':
        for (let i = -1; i <= 1 && this.enemies.length < 10; i++)
          this.spawn('swarmling', { x: boss.x + i * 20, y: boss.y + 18 });
        break;
      case 'warden': {
        const volley = () => {
          if (boss.hp <= 0) return;
          for (let i = 0; i < 8; i++) this.enemyShot(boss, boss.shot + i * Math.PI / 4, 82);
          boss.shot += 0.24;
        };
        volley();
        if (!this.mini) this.later(490, volley);
        break;
      }
      case 'plague':
      case 'void': {
        const gravity = attack.key === 'void';
        const { x, y } = target;
        this.zones.push({ id: ++this.id, x, y, gravity, begins: this.time + 700,
          ends: this.time + 700 + (gravity ? 1500 : 4200) });
        if (gravity) this.later(700, () => { if (boss.hp > 0) teleport(boss, x < 240 ? 380 : 100, y < 135 ? 200 : 65, this.top); });
        break;
      }
    }
  }

  private enemyShot(enemy: Enemy, angle: number, speed: number, key = 'ebullet') {
    this.shots.push({ id: ++this.id, x: enemy.x, y: enemy.y, key, angle, speed,
      damage: 8 + Math.floor(this.floor / 10), pierce: 1, expires: Infinity });
  }

  // Child shots share the original expiry. Only a primary can replicate or shed shards.
  private fork(shot: Shot, offset: number, power: number, changes: Partial<Shot>) {
    this.shots.push({ ...shot, id: ++this.id, angle: shot.angle + offset,
      power: (shot.power ?? 1) * power, copied: true, shattered: true, trailStart: undefined, ...changes });
  }

  private stepShot(shot: Shot, ms: number) {
    if (shot.expires <= this.time) return;
    const player = shot.player;
    const stats = player && this.roundStats.get(player)!;
    const mods = player?.run.modifiers;
    const rail = !shot.fragment && mods?.includes('rail');
    if (player && mods && !shot.fragment) {
      const age = shot.age = (shot.age ?? 0) + ms;
      if (mods.includes('orbit') && age < 360) {
        const a = shot.angle + age * Math.PI / 180;
        shot.x = Math.min(478, Math.max(2, player.x + 26 * Math.cos(a)));
        shot.y = Math.min(BOTTOM - 2, Math.max(this.top + 2, player.y + 26 * Math.sin(a)));
        return;
      }
      const flight = age - (mods.includes('orbit') ? 360 : 0);
      if (mods.includes('orbit') && flight < ms) {
        const target = nearest(shot, this.enemies.filter(e => e.hp > 0));
        if (target) shot.angle = angleTo(shot, target);
      }
      if (mods.includes('accelerate')) shot.speed = stats!.bulletSpeed * (1 + Math.min(1, flight / 650));
      if (mods.includes('grow')) shot.size = 1 + Math.min(2, flight / 350);
      if (mods.includes('return') && flight >= 500 && !shot.returned) {
        shot.returned = true;
        shot.angle = angleTo(shot, player);
        shot.spiralPhase = 0;
      }
      if (mods.includes('replicate') && !shot.copied && (rail || flight >= 400)) {
        shot.copied = true;
        this.fork(shot, 0.14, 0.75, {});
      }
      while (mods.includes('fractal') && (shot.generation ?? 0) < 2 &&
          (rail || flight >= ((shot.generation ?? 0) + 1) * 220)) {
        shot.generation = (shot.generation ?? 0) + 1;
        const spread = shot.generation === 1 ? 0.16 : 0.08;
        this.fork(shot, spread, 0.68, {});
        shot.angle -= spread;
        shot.power = (shot.power ?? 1) * 0.68;
      }
    }
    const from = { x: shot.x, y: shot.y };
    const dx = Math.cos(shot.angle), dy = Math.sin(shot.angle);
    const travel = rail ? Math.min((dx > 0 ? 480 - shot.x : shot.x) / Math.abs(dx || 1e-9),
      (dy > 0 ? BOTTOM - shot.y : shot.y - this.top) / Math.abs(dy || 1e-9)) : shot.speed * ms / 1000;
    // Keep aim independent from the wave. Integrating sideways velocity into
    // the heading would also rotate later splits, returns and wall reflections.
    let lateral = 0;
    if (!rail && !shot.fragment && mods?.includes('spiral')) {
      const phase = shot.spiralPhase ?? 0;
      shot.spiralPhase = phase + ms * Math.PI / 200;
      lateral = (shot.mirrored ? -6 : 6) * (Math.sin(shot.spiralPhase) - Math.sin(phase));
    }
    shot.x += dx * travel - dy * lateral;
    shot.y += dy * travel + dx * lateral;
    if (!rail && stats?.bounce) {
      if (shot.x < 2 || shot.x > 478) {
        shot.angle = Math.PI - shot.angle;
        shot.mirrored = !shot.mirrored;
        shot.x = shot.x < 2 ? 4 - shot.x : 956 - shot.x;
      }
      if (shot.y < this.top + 2 || shot.y > BOTTOM - 2) {
        shot.angle = -shot.angle;
        shot.mirrored = !shot.mirrored;
        shot.y = shot.y < this.top + 2 ? 2 * (this.top + 2) - shot.y : 2 * (BOTTOM - 2) - shot.y;
      }
    }
    if (shot.spiralPhase !== undefined) shot.travelAngle = angleTo(from, shot);
    if (rail) {
      shot.expires = 0;
      this.effect(from, { kind: 'chain', to: { x: shot.x, y: shot.y }, color: 0x73ffff });
    }
    if (player && !shot.fragment && mods?.includes('scorch')) {
      shot.trailStart ??= from;
      if (rail || this.time >= (shot.nextTrail ?? 0)) {
        this.trails.push({ scorch: true, ...shot.trailStart, id: ++this.id, to: { x: shot.x, y: shot.y },
          ends: this.time + 500, next: this.time + 120, player, damage: shot.damage * (shot.power ?? 1) * 0.12 });
        shot.trailStart = undefined;
        shot.nextTrail = this.time + 160;
      }
    }
    if (shot.x < -8 || shot.x > 488 || shot.y < this.top - 8 || shot.y > BOTTOM + 8) {
      shot.expires = 0;
      return;
    }
    if (!player || !stats) {
      const victim = this.players().find(p => p.run.hp > 0 && hitAlongPath(from, shot, p, this.playerRadius(p) + 3));
      if (victim) { this.hurt(victim, shot.damage); shot.expires = 0; }
      return;
    }
    for (const enemy of [...this.enemies]) {
      if (enemy.hp <= 0 || shot.lastHit === enemy.id ||
          !hitAlongPath(from, shot, enemy, this.enemyRadius(enemy) + (shot.wide ? 4 : 2) * shotScale(shot))) continue;
      shot.lastHit = enemy.id;
      const run = player.run;
      const range = distance(player, enemy);
      let damage = shot.damage + (range <= 60 ? 4 * stacks('boxing', run) : range >= 140 ? 4 * stacks('lens', run) : 0);
      if (enemy.elite) damage += 8 * stacks('stone', run);
      if (enemy.def.id === 'plated' || enemy.def.id === 'bulwark') damage = Math.max(1, damage - 3);
      if (enemy.def.id === 'boss') damage += stacks('medal', run) * 6;
      const critical = Math.random() < stats.critPercent / 100;
      const power = (shot.power ?? 1) * 0.85 ** stacks('overclock', run);
      this.damage(enemy, (critical ? damage * 2 + stacks('fang', run) * 5 : damage) * power, player, true, critical);
      damage *= power;
      if (shot.fragment) { shot.expires = 0; break; }
      if (hasMod('shrapnel', run) && !shot.shattered) {
        shot.shattered = true;
        for (const offset of [-0.65, 0, 0.65]) this.fork(shot, offset, 0.35, {
          x: enemy.x, y: enemy.y, fragment: true, expires: this.time + 500, pierce: 1,
        });
      }
      if (hasMod('drill', run) && enemy.hp > 0) {
        enemy.drillUntil = this.time + 450;
        for (const delay of [150, 300, 450]) this.later(delay, () => this.damage(enemy, damage * 0.23, player));
      }
      if (stats.pierce > 1) this.sounds.add('pierce');
      if (stats.poison) {
        enemy.poison = { player, until: this.time + 2500 };
        this.sounds.add('poison');
      }
      if (stats.freeze && enemy.def.id !== 'boss') {
        enemy.frozen = Math.max(enemy.frozen, this.time + 1500);
        this.sounds.add('freeze');
      }
      if (stats.knockback) enemy.knockback = { angle: angleTo(player, enemy), until: this.time + 100 };
      if (stats.explode) {
        const radius = heroName(run) === 'Demolitionist' ? 33 : 22;
        this.splash(enemy, radius, Math.ceil(damage / 2), player);
        this.effect(enemy, { kind: 'blast', radius });
        this.sounds.add('explode');
      }
      if (stats.chain) {
        const other = nearest(enemy, this.enemies.filter(e => e !== enemy && e.hp > 0));
        if (other) {
          this.effect(enemy, { kind: 'chain', to: { x: other.x, y: other.y } });
          this.damage(other, Math.ceil(damage / 2), player);
          this.sounds.add('chain');
        }
      }
      if (stats.blackhole) for (const other of this.enemies)
        if (other !== enemy && distance(other, enemy) <= 56) other.pull = { x: enemy.x, y: enemy.y, until: this.time + 240 };
      if (rail) continue;
      if (!shot.redirected && hasMod('redirect', run)) {
        const target = nearest(enemy, this.enemies.filter(e => e.hp > 0 && e !== enemy));
        if (target) {
          shot.redirected = true;
          shot.angle = angleTo(shot, target);
          shot.spiralPhase = 0;
          shot.power = (shot.power ?? 1) * 0.8;
          break;
        }
      }
      if (--shot.pierce <= 0) { shot.expires = 0; break; }
    }
  }

  private splash(point: Position, radius: number, damage: number, owner: Fighter) {
    for (const enemy of [...this.enemies])
      if (enemy !== point && distance(point, enemy) <= radius) this.damage(enemy, damage, owner);
  }

  private damage(enemy: Enemy, amount: number, owner: Fighter, round = true, critical = false) {
    if (enemy.hp <= 0) return;
    const run = owner.run;
    const max = enemy.def.id === 'boss' ? enemy.def.hp :
      Math.ceil(scaledHp(enemy.def.hp, this.floor) * this.plan.hp * (enemy.elite ? 1.75 : 1));
    const execute = enemy.hp < max / 4 ? 0.25 * stacks('axe', run) : 0;
    const effective = amount * damageFactor(run) * (1 + execute);
    const damage = round ? Math.round(effective) : effective;
    const dealt = Math.min(damage, enemy.hp);
    run.damage += dealt;
    const drain = lifestealPercent(run) / 100;
    if (run.hp > 0 && drain) healPlayer(dealt * drain, run);
    enemy.hp -= damage;
    if (round) this.effect(enemy, { kind: 'damage', text: String(damage), color: critical ? 0xff667a : 0xffdb86 });
    if (enemy.hp > 0) return;
    owner.run.kills++;
    // Pay only scheduled enemies. Summons cannot be farmed or dilute the wave budget.
    let reward = enemy === this.boss ? (this.mini ? 20 + this.floor / 2 : 60) : 0;
    if (enemy.wave) {
      const earned = Math.floor(++this.waveKills * this.plan.gold / this.plan.size);
      reward = earned - this.goldPaid;
      this.goldPaid = earned;
    }
    if (reward) {
      for (const player of this.players()) {
        const run = player.run;
        const payout = reward * (run.items.shackles ? 2 : 1);
        run.gold += payout;
        if (enemy === this.boss) run.gold += 10 * stacks('bounty', run);
        run.idolCredit += payout * (4 * stacks('idol', run) + stacks('penny', run));
        run.gold += Math.floor(run.idolCredit / 20);
        run.idolCredit %= 20;
      }
    }
    this.effect(enemy, { kind: 'kill', text: reward ? '+' + reward + 'g' : undefined,
      to: reward ? { x: owner.x, y: owner.y } : undefined });
    this.sounds.add('kill');
    if (enemy.def.id === 'bomber' || enemy.def.id === 'bloater') {
      this.effect(enemy, { kind: 'blast', radius: 24 });
      const blast = enemy.def.id === 'bomber' ? 12 : 6;
      this.splash(enemy, 24, blast, owner);
      for (const p of this.players()) if (distance(p, enemy) < 24) this.hurt(p, blast);
    }
    if (enemy.def.id === 'splitter') {
      this.spawn('swarmling', { x: enemy.x - 6, y: enemy.y });
      this.spawn('swarmling', { x: enemy.x + 6, y: enemy.y });
    }
    if (enemy === this.boss) {
      this.zones = [];
      this.shots = this.shots.filter(shot => shot.player);
      if (!this.mini) this.won = true;
    }
  }

  private trailColor(player: Fighter) {
    const stats = this.roundStats.get(player) ?? gunStats(player.run);
    if (stats.poison) return 0x95ff54;
    if (stats.freeze) return 0x70ebff;
    if (stats.explode) return 0xff7842;
    if (stats.chain) return 0x9fafff;
    return stats.blackhole ? 0xe48aff : 0xffd672;
  }

  entities(): EntityView[] {
    return [
      ...this.patches.flatMap((patch, i): EntityView[] => {
        const age = this.time - patch.begins;
        const left = patch.ends - this.time;
        if (age < -WARNING || left <= -FADE) return [];
        return [{
          id: -1 - i, key: 'terrain', x: patch.x, y: patch.y, scale: 1, radius: patchRadius(patch, this.time),
          terrain: patch.kind, state: age < 0 ? 'warning' : left > 0 ? 'active' : 'idle',
          alpha: Math.min(1, 1 + left / FADE), phase: age / WARNING,
        }];
      }),
      ...this.enemies.filter(e => e.hp > 0).map(e => ({ id: e.id, x: e.x, y: e.y, key: e.key,
        scale: e.def.id === 'boss' ? e.def.scale : e.def.scale * 1.45,
        tint: e.frozen > this.time ? 0x88ccee : e.elite === 'rush' ? 0xffb12d : e.elite === 'volley' ? 0xff62ee : undefined })),
      ...this.enemies.filter(e => (e.drillUntil ?? 0) > this.time).map(e => ({
        id: -100 - e.id, x: e.x, y: e.y, key: 'bullet', scale: 1.3, angle: this.time / 40, tint: 0xff8822 })),
      ...this.shots.map(s => ({ id: s.id, x: s.x, y: s.y, key: s.key, scale: s.player ? (s.wide ? 2 : 1) * shotScale(s) : 1.15, angle: s.travelAngle ?? s.angle, speed: s.speed, trailColor: s.player && this.trailColor(s.player) })),
      ...this.wells.map(w => ({ id: w.id, x: w.x, y: w.y, key: 'terrain', terrain: 'gravity' as const,
        radius: 50, tint: 0x59ffd5, scale: 1, state: 'active' as const, phase: (this.time - w.ends + 800) / 1000,
        alpha: Math.min(0.85, (w.ends - this.time) / 350) })),
      ...this.zones.map(z => ({ id: z.id, x: z.x, y: z.y, key: 'hazard', scale: 1, radius: z.gravity ? 65 : 28,
        tint: z.gravity ? 0xce76ff : 0x91ec50, alpha: z.begins > this.time ? 0.12 : 0.35 })),
      ...this.trails.map(t => ({ id: t.id, x: t.x, y: t.y, key: 'trail', scale: distance(t, t.to), angle: angleTo(t, t.to) })),
      ...(this.charge && this.boss && this.charge.start > this.time ? [{ id: 0, x: this.boss.x,
        y: this.boss.y, key: 'charge', scale: 1, angle: this.charge.angle }] : []),
    ];
  }
}
