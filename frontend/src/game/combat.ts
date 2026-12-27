import { terrainFor, patchRadius, WARNING, FADE, type Terrain, type Patch } from './terrain';
import { abilities } from './data/gear';
import { ENEMIES, pickEnemy, scaledHp, wavePlan, type EnemyDef, type EnemyId } from './data/enemies';
import { finalBoss, minibossAt, minibosses } from './data/minibosses';
import { damageFactor, gunStats, healPlayer, stacks, type RunState } from './run';
import type { CombatEffect, EntityView, PlayerView, Position } from './campaign';

export const RESCUE_RADIUS = 26;
const RESCUE_MS = 1500;
export const COMBAT_STEP = 1000 / 60;

const powers = Object.values(minibosses);
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Position, b: Position) => Math.atan2(b.y - a.y, b.x - a.x);
const teleport = (p: Position, x: number, y: number) => {
  p.x = Math.max(12, Math.min(468, x));
  p.y = Math.max(12, Math.min(258, y));
};
const move = (p: Position, angle: number, length: number) =>
  teleport(p, p.x + Math.cos(angle) * length, p.y + Math.sin(angle) * length);
const nearest = <T extends Position>(point: Position, targets: T[]): T | undefined =>
  targets.reduce<T | undefined>((best, target) =>
    !best || distance(point, target) < distance(point, best) ? target : best, undefined);

export type MoveInput = { x: number; y: number; aim: number; fire: boolean };
export type Input = MoveInput & { at: number };
export type MoveCommand = MoveInput & { seq: number };

export function movePosition(player: Position, input: Position, speed: number, ms: number, ground?: Terrain, drift?: Position) {
  if (ground === 'honey') speed *= 0.55;
  if (drift) {
    const mix = ground === 'ice' ? 1 - Math.exp(-ms / 190) : 1;
    const norm = Math.max(1, Math.hypot(input.x, input.y));
    drift.x += (input.x / norm - drift.x) * mix;
    drift.y += (input.y / norm - drift.y) * mix;
    input = drift;
  }
  const step = speed * ms / (1000 * Math.max(1, Math.hypot(input.x, input.y)));
  teleport(player, player.x + input.x * step, player.y + input.y * step);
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
  pull?: Position & { until: number }; knockback?: { angle: number; until: number };
};
type Shot = Position & {
  id: number; key: string; angle: number; speed: number; expires: number;
  player?: Fighter; damage: number; pierce: number; lastHit?: number; wide?: boolean;
};
type Zone = Position & { id: number; begins: number; ends: number; gravity: boolean };
type Trail = Position & { id: number; to: Position; ends: number; next: number; player: Fighter; damage: number };

export class Combat {
  time = 0;
  enemies: Enemy[] = [];
  shots: Shot[] = [];
  sounds = new Set<string>();
  private effects: CombatEffect[] = [];
  private zones: Zone[] = [];
  private trails: Trail[] = [];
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

  constructor(readonly floor: number, readonly players: () => Fighter[]) {
    if (floor > 20 && floor <= 30) {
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
        def: { id: 'boss', hp, speed: mini ? 24 : 22, damage: mini ? 10 + floor / 5 : 18,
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
    for (const shot of [...this.shots]) this.stepShot(shot, ms);
    for (const trail of this.trails) {
      if (this.time < trail.ends && this.time >= trail.next) {
        trail.next = this.time + 250;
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
    this.shots = this.shots.filter(shot => shot.expires > this.time);
    if (!this.players().some(player => player.run.hp > 0)) return 'defeated';
    if (this.won || (!this.pending && !this.enemies.length)) {
      this.patches.length = 0;
      for (const player of this.players()) {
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
      const y = 24 + Math.random() * 234;
      position = [{ x, y: 18 }, { x, y: 258 }, { x: 12, y }, { x: 468, y }][Math.floor(Math.random() * 4)];
    }
    const def = ENEMIES[id];
    const elite = wave && this.floor >= 3 && Math.random() < 0.035 + this.floor * 0.0015
      ? Math.random() < 0.5 ? 'volley' : 'rush' : undefined;
    this.enemies.push({
      ...position, id: ++this.id, key: id, def, wave, hp: Math.ceil(scaledHp(def.hp, this.floor) * this.plan.hp * (elite ? 1.75 : 1)),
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
    run.time += ms;
    player.ground = undefined;
    for (const patch of this.patches) {
      const d = distance(player, patch);
      if (this.time < patch.begins || this.time >= patch.ends || d > patchRadius(patch, this.time)) continue;
      switch (patch.kind) {
        case 'ice': case 'honey': player.ground = patch.kind; break;
        case 'lava': this.hurt(player, 8); break;
        case 'poison': this.hurt(player, 4); break;
        case 'gravity':
          if (d < 9) this.hurt(player, 5);
          if (!player.dash) move(player, angleTo(player, patch), Math.min(d, 32 * ms / 1000));
          break;
      }
    }
    if (run.hp <= 0) return;
    if (this.time >= player.bandage) {
      healPlayer(stacks('bandage', run), run);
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
        move(player, angleTo(player, zone), 46 * ms / 1000);
      } else this.hurt(player, 6);
    }
    const dash = player.dash;
    if (dash) {
      const progress = Math.min(1, (this.time - dash.start) / 160);
      teleport(player, dash.from.x + (dash.to.x - dash.from.x) * progress,
        dash.from.y + (dash.to.y - dash.from.y) * progress);
      if (progress === 1) player.dash = undefined;
    }
    const input = player.input;
    if (!input || this.time - input.at > 250 || !player.connected) return;
    if (!dash) this.movePlayer(player, input, ms);
    if (!input.fire || this.time < player.nextFire) return;
    player.nextFire = this.time + stats.fireDelay;
    this.sounds.add(stats.homing ? 'homing' : stats.split ? 'split' : 'shot');
    const shoot = (angle: number) => {
      if (run.hp <= 0 || !this.players().includes(player)) return;
      this.shots.push({
        id: ++this.id, x: player.x, y: player.y, key: 'bullet', angle, speed: stats.bulletSpeed,
        player, damage: stats.damage, pierce: stats.pierce,
        expires: this.time + 1800 + 600 * stacks('range', run), wide: stats.wide,
      });
    };
    shoot(input.aim);
    if (stats.rear) shoot(input.aim + Math.PI);
    if (stats.split) shoot(input.aim + 0.22);
    if (stats.burst) this.later(120, () => shoot(input.aim));
  }

  movePlayer(player: Fighter, input: Input, ms: number) {
    player.aim = input.aim;
    movePosition(player, input, moveSpeed(player, this.time), ms, player.ground, player.drift);
  }

  cast(player: Fighter, slot: number, aim: number, target?: Position) {
    const run = player.run;
    const id = run.equipped[slot];
    if (!id || run.hp <= 0 || (player.cooldown[slot] ?? 0) > this.time) return;
    const power = 8 * stacks('battery', run);
    const protect = (ms: number) => { player.invuln = Math.max(player.invuln, this.time + ms); };
    if (player.dash && (id === 'blink' || id === 'dash')) return;
    if (target) aim = angleTo(player, target);
    const range = target ? distance(player, target) : Infinity;
    switch (id) {
      case 'blink': move(player, aim, Math.min(85, range)); protect(350); break;
      case 'shield': protect(3000); break;
      case 'heal':
        if (run.hp >= run.maxHp) return;
        healPlayer(30, run);
        break;
      case 'pulse': this.splash(player, 80, 45 + power, player); break;
      case 'frost':
        for (const enemy of this.enemies)
          if (enemy.def.id !== 'boss' && distance(player, enemy) <= 80) enemy.frozen = this.time + 3000;
        break;
      case 'dash': {
        const from = { x: player.x, y: player.y };
        const to = { ...from };
        move(to, aim, Math.min(100, range));
        player.dash = { from, to, start: this.time };
        this.trails.push({ ...from, id: ++this.id, to,
          ends: this.time + 3000, next: this.time + 250, player, damage: 6 + power / 4 });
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
    player.cooldown[slot] = this.time + abilities[id][2] * 1000 / (1 + stacks('clock', run) * 0.1);
    const radius = id === 'pulse' || id === 'frost' ? 80 : id === 'purge' ? 110 : 20;
    this.effect(player, { kind: 'aura', radius, color: id === 'heal' || id === 'renew' ? 0x78e4b4 : 0x98baff });
    this.sounds.add('nova');
  }

  private hurt(player: Fighter, damage: number) {
    const run = player.run;
    if (run.hp <= 0 || player.invuln > this.time) return;
    run.hp = Math.max(0, run.hp - Math.max(1, damage - gunStats(run).armor - (player.guard > this.time ? 8 : 0)));
    player.invuln = this.time + 500 + 50 * stacks('charm', run);
    this.sounds.add('hurt');
    player.hurtUntil = this.time + 120;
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
      move(enemy, angleTo(enemy, enemy.pull), distance(enemy, enemy.pull) * 9 * seconds);
    } else if (enemy.knockback && enemy.knockback.until > this.time) {
      move(enemy, enemy.knockback.angle, 80 * seconds);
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
              teleport(enemy, target.x + Math.random() * 80 - 40, target.y + Math.random() * 80 - 40);
              break;
          }
        }
        move(enemy, angleTo(enemy, target), speed * seconds);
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
      if (elapsed >= 0 && elapsed < 520) move(boss, this.charge.angle, 235 * seconds);
      if (elapsed >= 520) {
        this.charge = undefined;
        for (const p of this.players()) if (distance(p, boss) <= 36) this.hurt(p, 15);
      }
      return;
    }
    move(boss, angle, boss.def.speed * seconds);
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
        if (gravity) this.later(700, () => { if (boss.hp > 0) teleport(boss, x < 240 ? 380 : 100, y < 135 ? 200 : 65); });
        break;
      }
    }
  }

  private enemyShot(enemy: Enemy, angle: number, speed: number, key = 'ebullet') {
    this.shots.push({ id: ++this.id, x: enemy.x, y: enemy.y, key, angle, speed,
      damage: 8 + Math.floor(this.floor / 10), pierce: 1, expires: Infinity });
  }

  private stepShot(shot: Shot, ms: number) {
    if (shot.expires <= this.time) return;
    const player = shot.player;
    const stats = player && gunStats(player.run);
    if (stats && stats.homing) {
      const target = nearest(shot, this.enemies.filter(enemy => enemy.hp > 0));
      if (target) {
        const difference = angleTo(shot, target) - shot.angle;
        const delta = Math.atan2(Math.sin(difference), Math.cos(difference));
        shot.angle += Math.max(-0.08, Math.min(0.08, delta)) * ms / (1000 / 60);
      }
    }
    const from = { x: shot.x, y: shot.y };
    shot.x += Math.cos(shot.angle) * shot.speed * ms / 1000;
    shot.y += Math.sin(shot.angle) * shot.speed * ms / 1000;
    if (stats && stats.bounce) {
      if (shot.x < 2 || shot.x > 478) { shot.angle = Math.PI - shot.angle; shot.x = Math.max(2, Math.min(478, shot.x)); }
      if (shot.y < 2 || shot.y > 268) { shot.angle = -shot.angle; shot.y = Math.max(2, Math.min(268, shot.y)); }
    }
    if (shot.x < -8 || shot.x > 488 || shot.y < -8 || shot.y > 278) {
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
          !hitAlongPath(from, shot, enemy, this.enemyRadius(enemy) + (shot.wide ? 4 : 2))) continue;
      shot.lastHit = enemy.id;
      const run = player.run;
      let damage = shot.damage;
      if (enemy.def.id === 'plated' || enemy.def.id === 'bulwark') damage = Math.max(1, damage - 3);
      if (enemy.def.id === 'boss') damage += stacks('medal', run) * 6;
      const critical = Math.random() < 0.1 + stacks('clover', run) * 0.03;
      this.damage(enemy, critical ? damage * 2 + stacks('fang', run) * 5 : damage, player, true, critical);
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
        this.splash(enemy, 22, Math.ceil(damage / 2), player);
        this.effect(enemy, { kind: 'blast', radius: 22 });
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
      if (--shot.pierce <= 0) { shot.expires = 0; break; }
    }
  }

  private splash(point: Position, radius: number, damage: number, owner: Fighter) {
    for (const enemy of [...this.enemies])
      if (enemy !== point && distance(point, enemy) <= radius) this.damage(enemy, damage, owner);
  }

  private damage(enemy: Enemy, amount: number, owner: Fighter, round = true, critical = false) {
    if (enemy.hp <= 0) return;
    const effective = amount * damageFactor(owner.run);
    const damage = round ? Math.round(effective) : effective;
    owner.run.damage += Math.min(damage, enemy.hp);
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
        run.gold += reward;
        run.idolCredit += reward * stacks('idol', run);
        run.gold += Math.floor(run.idolCredit / 5);
        run.idolCredit %= 5;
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

  private trailColor(run: RunState) {
    const stats = gunStats(run);
    if (stats.poison) return 0x95ff54;
    if (stats.freeze) return 0x70ebff;
    if (stats.explode) return 0xff7842;
    if (stats.chain) return 0x9fafff;
    return stats.homing || stats.blackhole ? 0xe48aff : 0xffd672;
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
      ...this.shots.map(s => ({ id: s.id, x: s.x, y: s.y, key: s.key, scale: s.wide ? 2 : s.player ? 1 : 1.15, angle: s.angle, speed: s.speed, trailColor: s.player && this.trailColor(s.player.run) })),
      ...this.zones.map(z => ({ id: z.id, x: z.x, y: z.y, key: 'hazard', scale: 1, radius: z.gravity ? 65 : 28,
        tint: z.gravity ? 0xce76ff : 0x91ec50, alpha: z.begins > this.time ? 0.12 : 0.35 })),
      ...this.trails.map(t => ({ id: t.id, x: t.x, y: t.y, key: 'trail', scale: distance(t, t.to), angle: angleTo(t, t.to) })),
      ...(this.charge && this.boss && this.charge.start > this.time ? [{ id: 0, x: this.boss.x,
        y: this.boss.y, key: 'charge', scale: 1, angle: this.charge.angle }] : []),
    ];
  }
}
