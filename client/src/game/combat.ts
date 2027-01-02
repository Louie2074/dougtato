import { biomeAt, random, themeFloor, type Biome } from './route';
import { guardianAt } from './data/minibosses';
import { fusionDeck, fusionInterval, castGuardian } from './guardianPowers';

import { SpecialWave, pickWave } from './waves';
import { stepTactics, tactical, tacticalId, attackView, type Attack, type Barrier } from './tactics';
import { Companions } from './companions';
import { castTechnique } from './techniques';
import { techniques } from './data/signatures';
import { meleeWeapon, minigunMove, spinUpMs, weaponOf, type WeaponId } from './data/weapons';
import { wager, heroName, curses, salvagePower, pathItem, abilityPower } from './run';
import { meleeReach, meleeArc } from './stats';
import { scatter,reachOf,type Breakable } from './breakables';
import { rewardItems } from './data/eligibility';
import {items} from './data/gear';
import { LEFT, RIGHT, TOP, BOTTOM, WIDTH, WINDOW_HEIGHT } from './field';
import { GRENADE_MS, FLAME_RANGE, FLAME_SPREAD } from './data/modifiers';
import { accent } from './audio/mix';
import { deaths } from './audio/effects';
import { armorReduction, luck, reach, regen, xpBonus, blastRadius, goldPercent, dodge, hitbox, lifetime } from './stats';
import { breakSounds, materialHit } from './audio/contact';
import { districtFor, outdoors } from './data/floors';
import { terrainFor, patchRadius, WARNING, FADE, type Terrain, type Patch } from './terrain';
import { ENEMIES, pickEnemy, scaledHp, wavePlan, type EnemyDef, type EnemyId } from './data/enemies';
import { bossSpeed, finalBoss, minibossAt, minibosses, partnerAt } from './data/minibosses';
import { criticalMultiplier, incomingDamageFactor, hex,pact,bulletPower,dashTickDamage, pulseDamage, abilitySeconds, healingFactor, lifestealPercent, pulseRadius, damageFactor, hasMod, gunStats, healPlayer, refreshMaxHp, stacks, type RunState } from './run';
import type { CombatEffect, EntityView, PlayerView, Position } from './campaign';

export const RESCUE_RADIUS = 26;
const RESCUE_MS = 1500;
export const COMBAT_STEP = 1000 / 60;


const exposedCore = { text: 'CORE EXPOSED', multiplier: 4, shotBonus: 7 };
const meltdown = { text: 'MELTDOWN', multiplier: 24, shotBonus: 28 };
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const angleTo = (a: Position, b: Position) => Math.atan2(b.y - a.y, b.x - a.x);
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const teleport = (p: Position, x: number, y: number, top: number, padX = 12, padY = 13) => {
  p.x = clamp(x, LEFT + padX, RIGHT - padX);
  p.y = clamp(y, top + padY, BOTTOM - padY);
};
const move = (p: Position, angle: number, length: number, top: number, padding?: number) =>
  teleport(p, p.x + Math.cos(angle) * length, p.y + Math.sin(angle) * length, top, padding, padding);
const coordinates = ({ x, y }: Position) => ({ x, y });
const nearest = <T extends Position>(point: Position, targets: T[]): T | undefined =>
  targets.reduce<T | undefined>((best, target) =>
    !best || distance(point, target) < distance(point, best) ? target : best, undefined);

export type MoveInput = { x: number; y: number; aim: number; fire: boolean };
export type Input = MoveInput & { at: number };
export type MoveCommand = MoveInput & { seq: number };

export function movePosition(player: Position, input: Position, speed: number, ms: number, ground?: Terrain, drift?: Position, top = TOP) {
  if (ground === 'honey') speed *= 0.4;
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
  const {run,buffs}=player;
  const speed=gunStats(run).moveSpeed + (buffs.wings>time ? 25*stacks('batWings',run):0);
  const spin=run.weapon==='minigun' && player.input?.fire ? minigunMove : 1;
  return speed * spin * (1 + (buffs.momentum??0) + (buffs.speed??0)) * ((player.coldUntil??0)>time?.52:1) * (player.sprint > time ? 2 : 1);
}
export type Fighter = Position & {
  run: RunState; connected: boolean; aim: number; input?: Input;
  volley?:number; nextFire: number; cooldown: number[]; invuln: number; guard: number; sprint: number;
  buffs: Record<string, number>;
  rewind?: Position; history?:Position[];
  passives: {
    charged?: boolean; bubbleUsed?: boolean; stationaryMs?: number;
    trophyUntil?: number; ghostUntil?: number; nextCoin?: number;
  };
  nextRam?:number; nextBonus?:number; vanished?:number;
  drainStart?: number; drained?: number;
  reviveMs?: number; rescued: boolean;
  drift?: Position;
  stickyUntil?:number; coldUntil?:number; ground?: Terrain;
  flameAt?: number;
  nextWave?: number; nextTesla?: number; hitCount?: number; rounds?: number;
  hurtUntil?: number; firedAt?: number;
  dash?: { from: Position; to: Position; start: number };
};
export function freshInput(player: Fighter, time: number) {
  const { input } = player;
  if (!input || time - input.at > 250 || !player.connected) return;
  return input;
}

export function returnTeammate(run: RunState, shop = false) {
  if (shop) run.autoReturnUsed = false;
  if (run.hp > 0 || run.autoReturnUsed) return;
  run.hp = Math.ceil(run.maxHp * 0.2);
  run.autoReturnUsed = !shop;
}

export function createFighter(run: RunState, x = 240, y = 135): Fighter {
  return { run, x, y, history:undefined, rewind:undefined, buffs:{}, passives:{}, volley:0, rounds:0, hitCount:0, nextTesla:0, nextWave:0, firedAt:undefined, flameAt:undefined,
    drift: { x: 0, y: 0 }, ground: undefined, reviveMs: 0, rescued: false, connected: true, aim: 0, nextFire: 280, cooldown: [0, 0],
    invuln: 0, guard: 0, sprint: 0 };
}

const fortified = (p:Fighter) => p.run.evolution==='Fortress' && stationary(p);
function stationary(p:Fighter){
  return !p.input?.x && !p.input?.y && !p.dash &&
    Math.hypot(p.drift?.x??0,p.drift?.y??0)<.05;
}
export function fighterView(player: Fighter, name: string, time: number): PlayerView {
  const { x, y, aim, run } = player;
  return { x, y, aim, name, revive: player.connected && !player.rescued && run.hp <= 0 ? (player.reviveMs ?? 0) / RESCUE_MS : undefined,
    hero: run.hero, weapon: run.weapon, hp: run.hp, maxHp: run.maxHp, down: run.hp <= 0, autoReturnUsed: run.autoReturnUsed,
    flaming: player.flameAt !== undefined && time >= player.flameAt && time - player.flameAt < 100,
    firing: player.firedAt !== undefined && time >= player.firedAt && time - player.firedAt < 65,
    hurt: (player.hurtUntil ?? 0) > time,
    vanished: (player.vanished??0)>time,
    loadout: { weapon: run.weapon, kills: run.kills, buffs:[
      player.ground==='honey'?'STICKY':'',
      (player.coldUntil??0)>time?'CHILLED':'',
      player.guard>time?'Guard '+Math.ceil((player.guard-time)/1000)+'s':'',
      player.sprint>time?'Sprint '+Math.ceil((player.sprint-time)/1000)+'s':'',
      fortified(player)?'Fortress +10':'',
      (player.passives.stationaryMs ?? 0) >= 1000 ? 'Stone +' + Math.floor(player.passives.stationaryMs! / 1000) * stacks('stoneSkin', run) : '',
      (player.passives.trophyUntil ?? 0) > time ? 'Trophy' : '',
      player.passives.charged ? 'Charged' : '',
    ].filter(Boolean).join('  '), shield:run.shield,evolution:run.evolution,hexes:run.hexes, pacts:run.pacts, clock:run.clock, freeRolls:run.freeRolls, level:run.level, xp:run.xp, bonuses:run.bonuses, runId:run.runId, tempered:run.tempered, altar:run.altar, base: run.base, abilities: run.abilities, gold: run.gold, modifiers: run.modifiers, items: run.items, equipped: run.equipped,
      cooldowns: player.cooldown.map(readyAt => Math.max(0, readyAt - time)) },
  };
}

export function touchesStairs(player: Fighter) {
  return player.run.hp > 0 && Math.hypot(player.x - 240, player.y - 155) < 16;
}

function hitAlongPath(from: Position, to: Position, center: Position, radius: number) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const along = clamp(((center.x - from.x) * dx + (center.y - from.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
  return Math.hypot(from.x + dx * along - center.x, from.y + dy * along - center.y) <= radius;
}

export type Enemy = Position & {
  attack?:Attack;
  mutation?:'swift'|'giant';
  markUntil?: number;
  golden?: boolean; midas?: boolean;
  charge?: number;
  embers?: { owner:Fighter; until:number; dps:number; source?:string };
  burningUntil?:number; chargedUntil?:number;
  boosted?:boolean; reflectedAt?:number; flashUntil?:number; impact?:number;
  chilled?: number; shred?: number; bleed?: {player:Fighter; until:number; dps:number};
  id: number; def: Pick<EnemyDef, 'hp' | 'speed' | 'damage' | 'scale'> & { id: EnemyId | 'boss' };
  key: string; hp: number; recoverUntil?:number; frozen: number; next: number; shot: number; elite?: 'volley' | 'rush';
  tell?: string; facing?: number; until?: number; awake?: boolean;
  wave?: boolean; eliteNext: number; poison?: { player: Fighter; until: number; source?:string };
  drillUntil?: number;
  pull?: Position & { until: number }; knockback?: { angle: number; until: number };
};
const targetable = (enemy: Enemy) => enemy.hp > 0 && enemy.tell !== 'buried';
const blocks = (enemy: Enemy, angle: number) => enemy.tell === 'guard' && Math.cos(angle - enemy.facing!) < -0.45;
const activeFighter = (player: Fighter) => player.connected && player.run.hp > 0;

type Payload = 'missile' | 'plasma' | 'pocket' | 'scatter' | 'sidecar' | 'dart';
export type Shot = Position & {
  weapon?: WeaponId; melee?: Enemy;
  objectsHit?:Set<number>; payload?: Payload; struck?: Set<number>; cluster?: boolean; tracer?: boolean;
  source?: string;
  id: number; key: string; angle: number; speed: number; expires: number;
  player?: Fighter; damage: number; pierce: number; lastHit?: number; wide?: boolean;
  age?: number; power?: number; size?: number; copied?: boolean; generation?: number;
  fragment?: boolean; redirected?: boolean; shattered?: boolean; returned?: boolean;
  spiralPhase?: number; banked?:boolean; mirrored?: boolean; travelAngle?: number;
  trailStart?: Position; nextTrail?: number;
};
function shotScale(shot: Shot) {
  return shot.fragment ? 0.6 : (shot.size ?? 1) * 0.78 ** (shot.generation ?? 0);
}
type Zone = Position & {
  id: number; begins: number; ends: number; radius: number;
  kind: 'frost' | 'rift' | 'root' | 'breath' | 'blight' | 'bloom'; angle: number;
};
function direction(z: Zone, time: number) {
  if (z.kind !== 'breath') return z.angle;
  // Show the entire sweep during windup. Lock the origin until the cast ends.
  return z.angle + Math.max(0, (time - z.begins) / (z.ends - z.begins)) * 1.5;
}
type Trail = Position & { scorch?: boolean; id: number; to: Position; ends: number; next: number; player: Fighter; damage: number };

export class Combat {
  readonly practice?: { samples: { at: number; amount: number }[]; crit: number };
  time = 0;
  enemies: Enemy[] = [];
  readonly companions: Companions;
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
  private graves: (Position & { kind: EnemyId })[] = [];
  private lastEdge?: number;
  private tier=1;
  private formation=0;
  private rupture=0;
  private cursedSpawns = 0;
  private nextElite?: Enemy['elite'];
  private spawnAt = 200;
  private pending: number;
  private cleared = false;
  private readonly plan;
  private soloFood = false;
  private drops: (Position & {owner: Fighter; id:number; food:number; ends:number})[] = [];
  private waveKills = 0;
  private goldPaid = 0;
  private charge?: { angle: number; start: number; from: Position; to: Position };
  private hiveAt = 2400;
  private burstWindow = 0;
  private guardShown = false;
  private stingerAt = 900;
  private attackIndex = 0;
  private plagueIndex = 0;
  private overgrown = false;
  private core?: typeof exposedCore;
  private seals = new Map<number, number>();
  private arrivals: (Position & { order?:number; id: number; at: number })[] = [];
  private won = false;
  objects:Breakable[]=[];
  barriers:Barrier[]=[];
  readonly special?:SpecialWave;
  private objectOwners=new Map<Breakable,Fighter>();
  patches: Patch[] = [];
  private nextTerrain = 2200;
  private terrainWave = 0;
  readonly mini;
  readonly theme:number;
  readonly biome:number;
  readonly deck?:readonly Biome[];
  private readonly seedOwner?:RunState;
  random() {return this.seedOwner ? random(this.seedOwner,'encounters'):Math.random();}
  private bossPatches:Patch[]=[];
  private activePatches:Patch[]=[];
  private graveAt=0;
  private rotations = new Map<string,number>();
  private strikes: (EntityView & {ownerBoss:Enemy; start:number; impactAt:number})[] = [];
  boss?: Enemy;
  partner?: Enemy;
  private isGuardian(enemy: Enemy) {
    return enemy === this.boss || enemy === this.partner;
  }

  private get burstGuard() {
    if (!this.boss || this.time >= this.burstWindow) return 0;
    const lead = .9 - this.boss.hp / this.boss.def.hp - this.time / this.burstWindow;
    return clamp(lead * 2.5, 0, .65);
  }

  get bossHealth() {
    return { hp: Math.max(0, this.boss!.hp) + Math.max(0, this.partner?.hp ?? 0),
      maxHp: this.boss!.def.hp + (this.partner?.def.hp ?? 0),
      guard: Math.round(this.burstGuard * 100) || undefined,
      partnerHp: this.partner && Math.max(0, this.partner.hp) };
  }

  readonly top: number;

  private streaks = new Map<Fighter, { count: number; time: number }>();
  private grazed = new Map<Fighter, number>();
  private goldSpawn = -1;
  private midasSpawn = 0;
  private rushAt = Infinity;
  private lanes: number[] = [];
  private direction = 1;
  private damaged = new Set<Fighter>();

  damageSource(enemy: Enemy) {
    if (enemy.key === 'riftHound') return 'Rift Hound';
    if (enemy.key === 'graveHook') return 'Grave Hook';
    if (enemy.key === 'hexEye') return 'Hex Eye';
    return this.species(enemy.def.id);
  }

  private species(id: string) {
    return id === 'boss' ? (this.floor>60?'endless':'boss') + this.biome : id + ':' + districtFor(this.theme);
  }

  private encounter(id: string) {
    const key = this.species(id);
    for (const { run } of this.players()) run.encounters[key] = (run.encounters[key] ?? 0) + 1;
  }

  constructor(
    readonly floor: number,
    readonly players: () => Fighter[],
    ambush = false,
    training = false,
  ) {
    // The terrace parapet ends at row 29 of the 203px background.
    const host=this.seedOwner=players()[0]?.run;
    this.tier=training?1:host?.rules?.tier??1;
    const rules=host?.rules;
    this.theme=host?themeFloor(host,floor):floor;
    this.biome=host && (floor<=60||host.route)?biomeAt(host,floor):floor;
    if(host?.route && floor>=51 && floor<=60 && host.route.visited.length===5)this.deck=host.route.visited.slice();
    this.top = outdoors(floor) ? TOP + WINDOW_HEIGHT : TOP;
    if (outdoors(floor)) this.nextTerrain = Infinity;
    else if (this.theme > 20 && this.theme <= 30) {
      this.patches = terrainFor(this.theme,0,0,[],()=>this.random());
      this.nextTerrain = Infinity;
    }
    this.mini = guardianAt(this.theme,floor);
    for(const p of players()){
      const r=p.run, b=p.buffs;
      if(r.rules?.rule==='famine' && !ambush)r.shield=Math.max(16,r.shield??0);
      if(r.rules?.rule==='fragile' && !ambush){
        r.shield=Math.max(32,r.shield??0);
        r.maxHp=1;
        r.hp=Math.min(r.hp,1);
      }
      const ward=pathItem(r,'ward');
      if(ward) r.shield=Math.max(r.shield??0,Math.round(ward*(1+.25*stacks('sacredPendant',r))));
      if(heroName(r)==='Gambler'){
        const {up,down,text}=wager(r);
        b[up]=.18;
        b[down]=-.08;
        this.effect(p,{kind:'aura',text,color:0xffdf76});
      }
      if(r.items.wildCard){
        const stat=['speed','might','rapid'][Math.floor(this.random()*3)];
        b[stat]=(b[stat]??0)+.14*r.items.wildCard;
      }
    }
    if(!ambush && floor%10)this.objects=scatter(this.theme,this.top,floor,()=>this.random(),this.deck);
    const party = Math.max(1, players().filter((p) => p.connected).length);
    for(const {run} of players()) if(!ambush && run.evolution==='Paladin')run.shield=Math.max(20+5*stacks('sacredPendant',run), run.shield ?? 0);
    this.companions = new Companions(this);
    this.plan = wavePlan(floor, party, ambush);
    if (!ambush && floor%10) {
      const run = players()[0]?.run;
      const blitz=rules?.mode==='blitz';
      if(blitz){
        this.plan.duration=20000+Math.floor(floor/20)*1000;
        this.plan.gold=Math.round(this.plan.gold*2.12);
        this.plan.survivalGold=Math.round(this.plan.gold*.34);
      }
      const density=(this.tier===0?.77:1)*(rules?.density??1)*(rules?.rule==='double'?2:1);
      this.plan.size=Math.max(4,Math.round(this.plan.size*density*(blitz?.82:1)));
      if(this.tier===0)this.plan.hp*=.85;
      if(rules?.rule==='elite')this.plan.hp*=.54;
      if(rules?.rule==='double')this.plan.hp*=.72;
      if(density>1)this.plan.limit=Math.min(56,Math.ceil(this.plan.limit*Math.sqrt(density)));
      if (run?.clock?.includes(floor)) this.plan.duration += 10000;
      if (run && hex(run,15)) this.plan.size = Math.round(1.25*this.plan.size);
      this.plan.interval = (this.plan.duration-1800)/(this.plan.size-1);
    }

    if (!training && !ambush && floor%10) {
      const wave=host?.testing && host.practiceWave ||
        (floor>60 && host?.route && floor%10===8?'procession':pickWave(host?.waveSeed, floor)) ||
        (this.tier>=4 && floor%10===7 ? (floor%20===7?'nightfall':'siege') :
          floor>60 && host?.route && floor%10===4?'mutations':undefined);
      if (wave && wave!=='normal') {
        this.special=new SpecialWave(wave, floor, party, this.plan, this.top, this.objects);
        this.spawnAt=2400;
        if (this.special.suppressTerrain) {
          this.nextTerrain=Infinity;
          this.patches=[];
        }
      }
    }
    this.pending = this.mini || floor === 60 ? 0 : this.plan.size;
    // Use the host run seed so resuming a floor can't reroll its events.
    if (!ambush && !training && this.pending) {
      const seed=host?.route?.seed ?? host?.runId ?? '';
      let roll = floor;
      for (const c of seed) roll = Math.imul(roll ^ c.charCodeAt(0), 16777619) >>> 0;
      if (!this.special && roll % 5 === 0) this.goldSpawn = 3 + ((roll >>> 7) % Math.floor(this.plan.size * .55));
      // Keep the two dodging gaps clear of dungeon hazards.
      if (this.special?.id==='stampede' || (!host?.waveSeed && floor > 10 && outdoors(floor) && (roll >>> 12) % 5 === 0)) {
        this.rushAt = this.plan.duration * .44;
        this.direction = (roll & 1) ? 1 : -1;
      }
    }
    if (training && floor === 1 && players().length === 1 && players()[0].run.testing) {
      this.practice = { samples: [], crit: 0 };
      this.objects = [];
      this.pending = 0;
      this.spawn('runner', { x: 336, y: 135 }).hp = Infinity;
    }
    if (ambush && this.pending) {
      this.cursedPack(this.plan.pack * 3, true);
      this.spawnAt = 500;
    }
    if (this.mini || floor === 60) {
      const mini = this.mini;
      // Give late guardians time to complete their patterns.
      const scaling = floor >= 30 && floor <= 50 ? [1, 2.65, 4.4, 5.6]
        : floor === 60 ? [1, 2.45, 4.05, 5.4] : [1, 2.15, 3.6, 5];
      const multiplier = scaling[party - 1]*(this.tier===0?.78:1)*(rules?.mode==='blitz'?.82:1);
      if (party > 1 && floor >= 30 && floor <= 60) this.burstWindow = floor === 60 ? 55000 : 26000;
      // Solo burst builds can skip the last two guardians' attacks entirely.
      // Keep shorter windows than co-op, with no guard on Adventurer or practice starts.
      if (party === 1 && this.tier > 0 && !host?.practiceBossHp && floor >= 40 && floor <= 60)
        this.burstWindow = floor === 60 ? 35000 : 16000;
      if(rules?.mode==='blitz')this.burstWindow*=.72;
      const hp = Math.round((mini?.hp ?? finalBoss.hp) * multiplier);
      const boss: Enemy = {
        id: ++this.id,
        key: mini?.key ?? finalBoss.key,
        x: 240,
        y: mini ? 48 : 36,
        hp,
        def: {
          id: 'boss',
          hp,
          speed: bossSpeed(this.theme)*(this.mini && floor!==this.theme ? .88+Math.min(60,floor)*.004:1),
          damage: mini ? 10 + floor / 5 : 18,
          scale: mini ? 5.4 : 4.8,
        },
        next: 1100,
        shot: 0,
        frozen: 0,
        eliteNext: 0,
      };
      this.enemies.push(boss);
      this.boss = boss;
      if(host?.testing && host.practiceBossHp)boss.hp=Math.ceil(hp*clamp(host.practiceBossHp,.01,1));
      const partner = partnerAt(floor);
      if (partner) {
        const life = Math.round(finalBoss.hp * multiplier * (0.55 + (floor - 70) * 0.009));
        boss.hp = boss.def.hp = life;
        boss.x = 100;
        boss.def.speed = 49;
        boss.def.damage = 22;
        this.partner = { ...boss, id: ++this.id, x: 380, next: host?.route?2750:1100, key: partner.key,
          def: { ...boss.def, speed: 36 } };
        this.enemies.push(this.partner);
      }
      this.encounter('boss');
    }
  }

  clearWave() {
    // A staircase appearing under a stationary player must not take them upstairs.
    for (const player of this.players()) {
      if (touchesStairs(player)) {
        player.y = 130;
        player.drift = { x: 0, y: 0 };
      }
    }
    this.drops = [];
    this.cleared = true;
    this.pending = 0;
    this.arrivals = [];
    this.enemies = [];
    this.shots = [];
    this.objects = [];
    this.objectOwners.clear();
    this.patches = [];
    this.bossPatches=[];
    this.strikes=[];
    this.activePatches=[];
    this.zones = [];
    this.barriers = [];
    this.trails = [];
    this.wells = [];
    this.jobs = [];
  }

  get waveSeconds() {
    if (this.boss || this.practice) return undefined;
    return this.cleared ? 0 : Math.max(0, Math.ceil((this.plan.duration - this.time - 1e-6) / 1000));
  }

  get remaining() {
    return this.boss ? undefined : this.pending + this.arrivals.length + this.enemies.length;
  }

  step(ms: number): 'playing' | 'cleared' | 'won' | 'defeated' {
    if (this.cleared) return 'cleared';
    this.time += ms;
    const samples = this.practice?.samples;
    while (samples?.length && samples[0].at <= this.time - 5000) samples.shift();
    this.advanceArena();
    this.fields(ms);
    this.pickUpDrops();
    const jobs = this.jobs.filter((job) => job.at <= this.time);
    this.jobs = this.jobs.filter((job) => job.at > this.time);
    for (const job of jobs) job.run();
    if (this.objects.length) this.stepObjects(ms);
    const pools=this.activePatches.filter(a=>a.kind==='blood'&&this.time>=a.begins&&this.time<a.ends);
    const leaders = this.enemies.filter(enemy => enemy.key === 'commander' && enemy.hp > 0 && enemy.frozen < this.time);
    for (const enemy of this.enemies) {
      enemy.boosted = (enemy.key !== 'commander' && enemy !== this.boss && leaders.some(leader => distance(leader, enemy) < 90)) ||
        pools.some(a=>distance(a,enemy)<a.radius);
    }
    for (const player of this.players()) if (player.run.hp > 0) this.stepPlayer(player, ms);
    for (const enemy of [...this.enemies]) if (enemy.hp > 0) this.stepEnemy(enemy, ms);
    if(this.barriers.length){
      for(const p of this.players())if(activeFighter(p))this.avoidWalls(p,hitbox(p.run));
      for(const enemy of this.enemies)if(targetable(enemy))this.avoidWalls(enemy,this.enemyRadius(enemy));
    }
    this.companions.step(ms);
    this.advanceProjectiles(ms);

    if (!this.players().some(player => player.run.hp > 0)) {
      // Reward survival on a failed Daily, never a faster wipe. An ambush
      // follows a cleared floor, so losing it cannot erase that clear.
      if(this.seedOwner?.rules?.mode==='daily'){
        const part=this.plan.ambush?1:this.boss?1-this.bossHealth.hp/this.bossHealth.maxHp:this.time/this.plan.duration;
        for(const player of this.players())player.run.dailyProgress=part;
      }
      return 'defeated';
    }
    if (this.won || (this.boss ? !this.enemies.length : this.waveSeconds === 0)) return this.finishFloor();
    this.rescue(ms);
    return 'playing';
  }

  addBarrier(at: Position, radius:number, duration:number, hp:number) {
    // Leave room for an escape even along the parapet and around a downed player.
    if (this.barriers.length >= 6 || at.x < LEFT+radius+36 || at.x > RIGHT-radius-36 ||
        at.y < this.top+radius+36 || at.y > BOTTOM-radius-36 ||
        this.players().some(p=>distance(p,at)<radius+32) ||
        this.barriers.some(b=>distance(b,at)<radius+b.radius) ||
        this.objects.some(o=>o.hp>0 && distance(o,at)<radius+10))return;
    this.barriers.push({...coordinates(at), radius,hp,max:hp,until:this.time+duration,id:++this.id});
  }

  barrierBetween(from:Position,to:Position,pad=0) {
    let nearest:Barrier|undefined;
    for(const wall of this.barriers) {
      if(wall.hp>0 && wall.until>this.time && hitAlongPath(from,to,wall,wall.radius+pad) &&
        (!nearest || distance(from,wall)<distance(from,nearest))) nearest=wall;
    }
    return nearest;
  }

  private chip(wall:Barrier,power:number) {
    wall.hp-=Math.max(0,power);
    this.effect(wall,{kind:wall.hp>0?'spark':'blast',radius:wall.radius,color:0xcdb191});
    this.sounds.add('block');
  }

  private blockShot(from:Position, shot:Shot) {
    if(!this.barriers.length)return false;
    const wall=this.barrierBetween(from,shot,2);
    if(!wall)return false;
    shot.expires=0;
    this.chip(wall,shot.player ? shot.damage*(shot.power??1) : 0);
    return true;
  }

  private avoidWalls(body:Position, pad:number) {
    for(const b of this.barriers){
      if (b.hp<=0 || distance(body,b)>=b.radius+pad)continue;
      const a=angleTo(b,body);
      body.x=b.x+Math.cos(a)*(b.radius+pad);
      body.y=b.y+Math.sin(a)*(b.radius+pad);
    }
  }

  // Both the snapshot and the single damage frame use this locked rectangle
  // or annulus. Test the player's center, like terrain, so the gaps are safe.
  strike(ownerBoss: Enemy, at: Position, angle: number, length: number, radius: number,
    delay: number, tint: number, ring=false) {
    const origin=coordinates(at);
    this.strikes.push({id:++this.id,key:ring?'sealRing':'sealLine',...origin,angle,scale:length,
      radius,tint,ownerBoss,start:this.time,impactAt:this.time+delay});
    this.later(delay,()=>{
      if(ownerBoss.hp<=0)return;
      this.sounds.add(ring?'release-brute':'release-charger');
      const dx=Math.cos(angle),dy=Math.sin(angle);
      for(const player of this.players()){
        if(!activeFighter(player))continue;
        const x=player.x-origin.x,y=player.y-origin.y;
        const hit=ring ? Math.abs(Math.hypot(x,y)-length)<=radius :
          Math.abs(x*dy-y*dx)<=radius && Math.abs(x*dx+y*dy)<=length/2;
        if(hit)this.hurt(player,ownerBoss.def.damage*.75,this.damageSource(ownerBoss));
      }
    });
  }

  danger(patch:Patch) {
    if(this.bossPatches.length<12)this.bossPatches.push(patch);
  }

  private fields(ms:number) {
    this.bossPatches=this.bossPatches.filter(p=>p.ends+FADE>this.time);
    this.activePatches=this.bossPatches.length?this.patches.concat(this.bossPatches):this.patches;
    for(const p of this.activePatches){
      if(p.begins>this.time || p.ends<=this.time)continue;
      if(p.kind==='sand' || p.kind==='belt'){
        const speed=p.kind==='sand'?24:13;
        move(p,p.angle??0,speed*ms/1000,this.top);
      }
      if(!this.boss && p.kind==='grave' && p.ends-this.time<=ms && this.time>=this.graveAt &&
        !this.plan.ambush && this.enemies.length<Math.min(this.plan.limit,this.boss?7:24)
        && !this.players().some(f=>activeFighter(f)&&distance(f,p)<45)){
        this.graveAt=this.time+1200;
        this.spawn('shambler',coordinates(p));
        this.effect(p,{kind:'aura',text:'RISEN',color:0x83ffce});
      }
    }
  }

  private stampede() {
    if (this.time < this.rushAt - 1800) return;
    if (!this.lanes.length) {
      const step = (BOTTOM - this.top) / 12;
      for (let i = 0; i < 12; i++) {
        if (i === 3 || i === 8) continue;
        const y = this.top + (i + .5) * step;
        this.lanes.push(y);
        this.effect({ x: this.direction > 0 ? LEFT : RIGHT, y }, { kind: 'stampede' });
      }
    }
    if (this.time < this.rushAt) return;
    const x = this.direction > 0 ? LEFT + 12 : RIGHT - 12;
    for (const y of this.lanes) {
      if (this.players().some(p => activeFighter(p) && distance(p, { x, y }) < 45)) continue;
      // Unpaid runners leave the arena after crossing it once.
      this.spawn('runner', { x, y }).charge = this.direction;
    }
    this.rushAt = Infinity;
  }

  private advanceArena() {
    if(this.strikes.length)this.strikes=this.strikes.filter(s=>s.ownerBoss.hp>0 && s.impactAt+180>this.time);
    if(this.barriers.length)this.barriers=this.barriers.filter(b=>b.hp>0 && b.until>this.time);
    this.special?.step(this.time,this.players(),this.enemies,(p,n)=>this.hurt(p,n,'Last Stand'));
    this.stampede();
    if(this.tier===5 && this.boss && this.boss.hp>0){
      const boss=this.boss,life=boss.hp/boss.def.hp;
      if(this.rupture<(this.mini?1:2) && life<=(this.rupture===0?.65:.28)){
        // Separate phase breaks replace the next action, rather than stacking
        // a second guardian on top of the normal five-seal rotation.
        this.rupture++;
        boss.next=Math.max(boss.next,this.time+2600);
        this.effect(boss,{kind:'aura',text:this.mini?'ENRAGE':'FRACTURE '+this.rupture,color:0xff7657,radius:70});
        this.sounds.add('phase');
        const turn=this.rupture,aim=angleTo(boss,this.players().find(activeFighter)??boss);
        for(let n=0;n<turn+(this.mini?0:1);n++)this.later(1000+n*450,()=>{
          if(boss.hp<=0)return;
          for(let j=2;j<=10;j++)this.enemyShot(boss,aim+j*Math.PI/6+n*.38,86+n*8);
        });
      }
    }
    if (this.boss && (this.floor >= 20 || this.players().some(p=>meleeWeapon(p.run)))) {
      const exposed = this.time >= (this.mini ? 55000 : 90000);
      const phase = !this.mini && this.time >= 120000 ? meltdown : exposedCore;
      if (exposed && this.core !== phase) {
        this.core = phase;
        this.effect(this.boss.hp > 0 ? this.boss : this.partner ?? this.boss, { kind: 'aura', text: phase.text, color: 0xffca4c, radius: 36 });
        this.sounds.add('phase');
      }
    }
    if (this.time >= this.nextTerrain && (!this.boss || this.enemies.length)) {
      const targets = this.players().filter(activeFighter);
      this.patches = terrainFor(this.theme,this.terrainWave++,this.time,targets,()=>this.random(),this.deck);
      // In the finale the attack scheduler owns displacement and the ice mechanic.
      if(this.deck && this.boss)this.patches=this.patches.filter(p=>!['ice','gravity','current','belt','sand','honey'].includes(p.kind)).slice(0,2);
      this.nextTerrain = Math.max(this.time+2600,...this.patches.map((p) => p.ends)) + FADE + this.random() * 650;
      if(this.tier>=3)this.nextTerrain-=Math.min(720,Math.max(0,this.nextTerrain-this.time-2200));
      if(this.tier===0)this.nextTerrain+=1400;
    }
    if (
      this.pending && this.time < this.plan.duration - 500 &&
      this.time >= this.spawnAt &&
      this.enemies.length + this.arrivals.length < this.plan.limit
    ) {
      if (this.plan.ambush) {
        this.cursedPack(this.plan.pack, false);
        this.spawnAt = this.time + this.plan.interval;
      } else if(this.special) {
        const capacity = Math.min(this.pending,this.plan.limit-this.enemies.length-this.arrivals.length);
        const group=this.special.group(this.plan.size-this.pending,capacity,this.safeEdge(),this.players());
        for(const spot of group)this.warnArrival(spot);
        this.pending-=group.length;
        this.spawnAt=this.time+this.plan.interval*group.length;
      } else {
        this.warnArrival(this.waveArrival());
        this.pending--;
        // Ease into the wave, then tighten the gaps. Never dump a backlog after a crowded spell.
        const progress = (this.plan.size - this.pending) / (this.plan.size - 1);
        const gap = this.plan.interval * (1.16 - 0.32 * progress);
        this.spawnAt = Math.max(this.spawnAt + gap, this.time + this.plan.interval * 0.65);
      }
    }
    while (this.arrivals.length && this.arrivals[0].at <= this.time) {
      const { x, y, order } = this.arrivals.shift()!;
      const occupied = this.players().some((p) => p.run.hp > 0 && distance(p, { x, y }) < 38);
      if (this.boss) {
        if (!occupied) this.spawn('swarmling', { x, y });
      } else if (occupied) {
        this.warnArrival({...this.safeEdge(),order});
      } else if (this.plan.ambush) {
        this.spawnCursed({ x, y });
      } else {
        const profile=this.special?.enemy(order??0);
        const run=this.players()[0]?.run;
        const kind=(run?.testing && run.practiceEnemy) || profile?.id || this.pickFamily();
        const enemy=this.spawn(kind,{x,y},true,false,profile?.elite);
        this.special?.prepare(enemy,this.time);
        if(!this.special && (this.tier===5||this.floor>60 && this.seedOwner?.route)){
          const step=this.tier===5?3:Math.max(2,7-Math.floor((this.floor-61)/10));
          if(this.formation%step===0){
            enemy.mutation=this.formation%(step*2)?'swift':'giant';
            enemy.def=enemy.mutation==='swift'?{...enemy.def,speed:enemy.def.speed*1.28}:
              {...enemy.def,scale:enemy.def.scale*1.25,damage:enemy.def.damage+3};
          }
        }
        if (++this.midasSpawn%5===0 && this.players().some(p=>p.run.items.midasTouch)) enemy.midas=true;
        if (this.goldSpawn > 0 && --this.goldSpawn === 0) enemy.golden = true;
      }
    }
  }

  healing(player: Fighter, amount: number, source: string) {
    const { run } = player, before = run.hp;
    const shield = run.shield ?? 0;
    const wasted = healPlayer(amount, run, source);
    const absorbed = (run.shield ?? 0) - shield;
    const gain = run.hp - before;
    if(wasted && run.items.bloodReservoir) player.buffs.reserve=this.time+3000;
    if(gain && run.items.adrenalineSyringe)player.buffs.adrenaline=this.time+3000;
    if(gain && run.evolution==='Combat Medic' && (player.buffs.counter??0)<=this.time){
      player.buffs.counter=this.time+900;
      const target=nearest(player,this.enemies.filter(targetable));
      if(target)this.specialShot(player,angleTo(player,target),10+gain,'Combat Medic');
    }
    // Suppress repeated zero-value ticks from passive healing at full health.
    if (!gain && !absorbed && source !== 'Abilities') return;
    const text = [gain && '+' + gain + ' HP', absorbed > 0 && '+' + absorbed + ' shield',
      wasted && wasted + ' excess'].filter(Boolean).join(' · ');
    if (text) this.effect(player, { kind: 'aura', heal: source, color: gain ? 0x78e4b4 : absorbed ? 0x86dfff : 0xb9b2ca, text });
  }

  private pickUpDrops(sweep = false) {
    if (this.drops.length) this.drops = this.drops.filter(drop => {
      const p = drop.owner, r = p.run;
      if (drop.ends <= this.time) return false;
      if (!activeFighter(p) || (!sweep && distance(drop,p) > 22*reach(r)/100)) return true;
      if (r.hp >= r.maxHp) {
        const copies = stacks('spareBattery', r);
        const gain = Math.min(3 * copies, 12 * copies - (r.shield ?? 0));
        if (gain <= 0) return true;
        r.shield = (r.shield ?? 0) + gain;
        this.effect(p, {kind:'aura', text:'+' + gain + ' shield', color:0x86dfff});
        this.sounds.add('pickup');
        return false;
      }
      const base = [5,10,20,r.maxHp*0.15][drop.food];
      this.healing(p, (1+.25*stacks('runeHeart',r))*(base + 2*(r.items.lunch ?? 0))*(1 + 0.5*(r.items.rations ?? 0) + (r.items.fork ?? 0)), 'Food');
      this.sounds.add('pickup');
      return false;
    });
  }

  private advanceProjectiles(ms: number) {
    this.roundStats.clear();
    for (const shot of [...this.shots]) {
      if (shot.player && !this.roundStats.has(shot.player))
        this.roundStats.set(shot.player, gunStats(shot.player.run));
      this.stepShot(shot, ms);
    }
    if (this.time >= this.nextStorm) {
      this.nextStorm = this.time + 220;
      for (const player of this.players()) {
        if (!hasMod('storm', player.run)) continue;
        const rounds = this.shots.filter((s) => s.player === player && s.expires > this.time && !s.fragment && !s.payload);
        const struck = new Set<Enemy>();
        for (let i = 1; i < Math.min(13, rounds.length); i++) {
          const a = rounds[i - 1],
            b = rounds[i];
          if (distance(a, b) > 105) continue;
          this.sounds.add('mod-storm');
          this.effect(a, { kind: 'chain', to: { x: b.x, y: b.y } });
          for (const enemy of this.enemies) {
            if (struck.has(enemy) || !hitAlongPath(a, b, enemy, this.enemyRadius(enemy) + 3)) continue;
            struck.add(enemy);
            this.damage(enemy, a.damage * 0.45, player);
          }
        }
      }
    }
    this.wells = this.wells.filter((w) => w.ends > this.time);
    for (const shot of this.shots) {
      if (shot.expires > this.time || !shot.player || shot.fragment || shot.payload || !hasMod('singularity', shot.player.run))
        continue;
      if (this.wells.length >= 24 || this.wells.some((w) => distance(w, shot) < 24)) continue;
      this.sounds.add('mod-singularity');
      this.wells.push({ id: ++this.id, x: shot.x, y: shot.y, ends: this.time + 800 });
    }
    for (const well of this.wells)
      for (const enemy of this.enemies) {
        if (enemy.def.id !== 'boss' && distance(enemy, well) < 50)
          enemy.pull = { x: well.x, y: well.y, until: this.time + 60 };
      }
    for (const trail of this.trails) {
      if (trail.next <= trail.ends && this.time >= trail.next) {
        trail.next += 250;
        for (const enemy of [...this.enemies]) {
          const radius = 10 + (this.isGuardian(enemy) ? this.enemyRadius(enemy) : 0);
          if (hitAlongPath(trail, trail.to, enemy, radius)) this.damage(enemy, trail.damage, trail.player, true, false, 'Trails');
        }
      }
    }
    this.trails = this.trails.filter((trail) => trail.ends > this.time);
    this.zones = this.zones.filter((zone) => zone.ends > this.time);
    this.enemies = this.enemies.filter((enemy) => enemy.hp > 0);
    // Recycle the oldest projectiles per owner so high fire rates and splitting
    // cannot flood co-op snapshots or evict another player's shots or dash.
    const counts = new Map<Fighter, number>();
    const retain = (player: Fighter, limit: number) => {
      const n = (counts.get(player) ?? 0) + 1;
      counts.set(player, n);
      return n <= limit;
    };
    this.shots = this.shots
      .reverse()
      .filter((s) => s.expires > this.time && (!s.player || retain(s.player, 64)))
      .reverse();
    counts.clear();
    this.trails = this.trails
      .reverse()
      .filter((t) => !t.scorch || retain(t.player, 20))
      .reverse();
  }

  private finishFloor() {
    if (!this.boss) {
      if(!this.plan.ambush)for(const p of this.players())if(activeFighter(p)&&heroName(p.run)==='Pacifist'){
        const left=this.enemies.filter(e=>e.wave && e.hp>0).length;
        // Reward survival even if the team clears the last few enemies.
        const gold=Math.max(5,Math.min(10,left))+5*stacks('peaceTreaty',p.run);
        p.run.gold+=gold;
        p.run.earned+=gold;
      }
      this.pickUpDrops(true);
      this.clearWave();
      if (this.plan.survivalGold) this.pay(this.plan.survivalGold);
    }
    if (this.floor !== 60 && !this.plan.ambush)
      this.gainXp(this.floorXp * (this.boss ? 1.6 : 0.6));
    const party = this.players();
    const allAlive = party.every(activeFighter);
    this.patches.length = this.activePatches.length = this.bossPatches.length = 0;
    for (const player of party) {
      player.stickyUntil = player.coldUntil = player.ground = undefined;
      const { run } = player;
      if (run.evolution === 'Tycoon' && !this.plan.ambush) {
        const interest = Math.min(20, Math.floor(run.gold * 0.05));
        run.gold += interest;
        run.earned += interest;
      }
      const flag = (name: string) => {
        if (!run.flags.includes(name)) run.flags.push(name);
      };
      if (this.floor === 1) flag('first');
      if (run.hp > 0 && run.hp <= 5) flag('close');
      if (!this.damaged.has(player) && run.hp > 0) flag(this.boss ? 'cleanBoss' : 'clean');
      if (this.boss) {
        flag((this.floor>60?'endless':'boss') + this.biome);
        if (party.length === 4) flag('four');
        if (allAlive && party.length > 1) flag('alive');
        run.bosses += this.partner ? 2 : 1;
        healPlayer(run.maxHp, run, 'Boss clear');
      }
      player.reviveMs = 0;
    }
    return this.won ? 'won' : 'cleared';
  }

  effect(point: Position, effect: Omit<CombatEffect, 'id' | keyof Position>) {
    this.effects.push({ ...effect, x: point.x, y: point.y, id: ++this.id });
  }

  drainEffects(): CombatEffect[] {
    return this.effects.splice(0);
  }

  later(ms: number, run: () => void) {
    this.jobs.push({ at: this.time + ms, run });
  }

  private cursedPack(count: number, opening: boolean) {
    const live = this.players().filter(activeFighter);
    if (!live.length) return;
    const room = this.plan.limit - this.enemies.length - this.arrivals.length;
    const start = this.random() * Math.PI * 2;
    for (let i = 0; i < Math.min(count, room) && this.pending; i++) {
      const target = live[(Math.floor(this.time / 1000) + i) % live.length];
      let point: Position | undefined;
      // Try successive angles when the party hugs a wall or splits up.
      for (let j = 0; j < 12; j++) {
        const angle = start + i * 2 * Math.PI / count + j * 2.4;
        const radius = 86 + ((i + j) % 3) * 15;
        const pos = { x: target.x + radius * Math.cos(angle), y: target.y + radius * Math.sin(angle) };
        if (pos.x < LEFT+12 || pos.x > RIGHT-12 || pos.y < this.top+12 || pos.y > BOTTOM-12) continue;
        if (live.some(p => distance(p,pos)<72) || this.arrivals.some(a => distance(a,pos)<19)
          || this.enemies.some(e => distance(e,pos)<19)) continue;
        point = pos;
        break;
      }
      point ??= this.safeEdge();
      if (opening) this.spawnCursed(point);
      else this.warnArrival(point);
      this.pending--;
    }
  }

  private spawnCursed(point: Position) {
    const n = this.cursedSpawns;
    // Keep the base species for kill tracking, damage scaling and audio.
    const id = n % 8 === 3 ? 'spitter' : n % 4 === 2 ? 'shambler' : 'runner';
    const enemy = this.spawn(id, point, true);
    enemy.key = id === 'spitter' ? 'hexEye' : id === 'runner' ? 'riftHound' : 'graveHook';
    if (id === 'runner') {
      // The swarm should be dense, but early hounds should fall to a well-placed shot.
      enemy.def = { ...enemy.def, hp: 6, damage: 4 };
      enemy.hp = this.enemyHealth(enemy.def, enemy.elite);
    }
    if (id === 'shambler') enemy.def = { ...enemy.def, damage: 6 };
    enemy.next = this.time + 1050 + (n % 7) * 110;
  }

  private warnArrival(position: Position & {order?:number}) {
    this.arrivals.push({ ...position, id: ++this.id, at: this.time + 420 });
  }

  // Replace a scheduled edge spawn with a telegraphed interception. Never
  // spawn directly on another fighter or increase the wave's XP/gold budget.
  private waveArrival() {
    const index = this.plan.size - this.pending;
    const spacing = this.floor >= 51 ? 4 : this.floor >= 41 ? 5 : 6;
    if (this.floor >= 31 && index % spacing === spacing - 1) {
      const party = this.players().filter(activeFighter);
      if (!party.length) return this.safeEdge();
      const player = party[Math.floor(index / spacing) % party.length];
      const input = freshInput(player, this.time);
      if (input && Math.hypot(input.x, input.y) > .1) {
        const point = coordinates(player);
        move(point, Math.atan2(input.y, input.x), 126, this.top);
        if (party.every(p => distance(p, point) >= 85)) return point;
      }
    }
    return this.safeEdge();
  }

  private safeEdge() {
    const players = this.players().filter((p) => p.run.hp > 0);
    // Across the arena from the previous warning, with the usual safety checks.
    const start = this.plan.flank && this.lastEdge !== undefined ? this.lastEdge ^ 1 : Math.floor(this.random() * 4);
    // Rotate around the perimeter in case multiple players camp the same edge.
    for (let i = 0; i < 4; i++) {
      const x = LEFT + 12 + this.random() * (WIDTH - 24);
      const y = this.top + 13 + this.random() * (BOTTOM - this.top - 26);
      const pos = [
        { x, y: this.top + 13 },
        { x, y: BOTTOM - 13 },
        { x: LEFT + 12, y },
        { x: RIGHT - 12, y },
      ][(start + i) % 4];
      if (players.every((p) => distance(p, pos) >= 72)) {
        this.lastEdge = this.lastEdge === undefined ? (start + i) % 4 : undefined;
        return pos;
      }
    }
    const gaps = Array.from({ length: 5 }, (_, i) => ({ x: LEFT + 40 + (WIDTH - 80) * i / 4, y: this.top + 13 }));
    return gaps.find((pos) => players.every((p) => distance(p, pos) >= 45)) ?? gaps[0];
  }

  private enemyHealth(def: Enemy['def'], elite?: Enemy['elite']) {
    const hiveBee = this.biome === 20 && def.id === 'swarmling';
    return Math.ceil(scaledHp(def.hp, this.floor) * this.plan.hp * (elite ? 1.75 : 1) * (hiveBee ? 0.57 : 1));
  }

  private pickFamily() {
    // Keep depth unlocks intact, weighting native species within the legal pool.
    const families:EnemyId[][]=[
      ['mauler','plated','swordsman'],['swarmling','nest','runner'],['spearman','shield','archer'],
      ['splitter','mender','bloater'],['shade','blinker','magnet'],[],
      ['spitter','spearman','digger'],['runner','archer','charger'],['digger','mimic','flanker'],
      ['nest','splitter','brute'],['rifleman','mason','plated'],['mender','commander','swordsman'],
      ['lich','caller','shade']];
    if(this.tier>=4 && this.floor>=11 && this.formation%14<3){
      const team:EnemyId[]=this.floor%2?['shield','rifleman','flanker']:['commander','swordsman','mender'];
      return team[this.formation%14];
    }
    if(this.seedOwner?.route && this.random()<.23){
      const local=families[districtFor(this.theme)].filter(id=>ENEMIES[id].unlock<=this.floor);
      if(local.length)return local[Math.floor(this.random()*local.length)];
    }
    return pickEnemy(this.floor,()=>this.random()).id;
  }

  spawn(id: EnemyId, position: Position, wave = false, pod = false, forcedElite?:Enemy['elite']) {
    const def = ENEMIES[id];
    let elite: Enemy['elite']=forcedElite;
    if (wave && this.plan.ambush) {
      // Stagger rush and volley elites across the flood.
      const index = this.cursedSpawns++;
      if (index % 8 === 1) elite = index % 16 === 1 ? 'rush' : 'volley';
    } else if (wave && !this.special && this.floor >= 3) {
      const chance = 0.035 + this.floor * 0.0015 + Math.max(0, this.plan.pressure - 0.8) * 0.6;
      if (this.nextElite) {
        elite = this.nextElite;
        this.nextElite = undefined;
      } else if (this.random() < chance) {
        elite = this.random() < 0.5 ? 'volley' : 'rush';
        // Use the next scheduled arrival, preserving the warning and gold budget.
        if (this.plan.pressure > 0.4) this.nextElite = elite === 'rush' ? 'volley' : 'rush';
      }
    }
    if(!this.special && !this.plan.ambush && this.floor<13 && tacticalId(id))elite=undefined;
    if(wave && !this.plan.ambush){
      const pos=this.formation++%16;
      if(this.seedOwner?.rules?.rule==='elite' || (this.tier>=2 && !this.special && (pos===3||pos===4)))
        elite=pos%2?'rush':'volley';
    }
    if (elite) for (const { run } of this.players()) run.encounters[elite] = (run.encounters[elite] ?? 0) + 1;
    if (!pod) this.encounter(id);
    const location = { ...position };
    teleport(location, position.x, position.y, this.top);
    const enemy: Enemy = {
      ...location,
      id: ++this.id,
      key: id,
      def,
      wave,
      hp: this.enemyHealth(def, elite),
      frozen: 0,
      next: 0,
      shot: 0,
      elite,
      eliteNext: this.time + 1400,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private rescue(ms: number) {
    const players = this.players();
    if (!players.some((p) => p.run.hp <= 0)) return;
    const helpers = players.filter(activeFighter);
    for (const ally of players) {
      if (ally.run.hp > 0 || ally.rescued) continue;
      const helper = nearest(ally, helpers);
      if (!ally.connected || !helper || distance(ally, helper) > RESCUE_RADIUS) {
        ally.reviveMs = 0;
        continue;
      }
      ally.reviveMs = (ally.reviveMs ?? 0) + ms*(1+.35*stacks('defibrillator',helper.run));
      if (ally.reviveMs + 1e-6 < RESCUE_MS) continue;
      ally.reviveMs = 0;
      ally.rescued = true;
      ally.run.hp = Math.ceil(ally.run.maxHp * 0.4);
      ally.invuln = this.time + 1800;
      helper.run.revives++;
      this.sounds.add('revive');
      this.effect(ally, { kind: 'revive', radius: RESCUE_RADIUS, color: 0x78e4b4, text: 'REVIVED' });
    }
  }

  private specialShot(p:Fighter,angle:number,damage:number,source:string,pierce=1,rocket=false,at:Position=p){
    const key=rocket?'missile':'dart';
    this.launchShot(at,{player:p,key,payload:key,angle,damage,speed:255,source,pierce,expires:this.time+1100});
  }

  private passiveTicks(p:Fighter,ms:number){
    const b=p.buffs,r=p.run,i=r.items;
    const tick=(period:number)=>Math.floor(this.time/period)>Math.floor((this.time-ms)/period);
    if(r.equipped.includes('rewind') && tick(200)){
      const list=p.history??=[];
      list.push(coordinates(p));
      if(list.length>10)p.rewind=list.shift();
    }
    if(b.meditate>this.time && stationary(p) && tick(500))r.shield=Math.max(r.shield??0,Math.min(28,(r.shield??0)+4));
    if(i.walkingFortress && tick(12000)){
      r.shield=Math.max(r.shield??0,Math.min(30*i.walkingFortress,(r.shield??0)+10*i.walkingFortress));
      this.effect(p,{kind:'aura',radius:42,color:0x72d9fa});
    }
    if(i.highNoon && tick(6000)){
      for(const foe of this.enemies.filter(targetable).sort((a,b)=>distance(p,a)-distance(p,b)).slice(0,5)){
        this.effect(foe,{kind:'aura',radius:12,color:0xffcc42});
        this.specialShot(p,angleTo(p,foe),32*i.highNoon,'High Noon');
      }
    }
    if(i.jackpotMachine && tick(8000)){
      if(this.random()<.5)b.fury=this.time+4000;
      else this.itemBlast(p,p,88,62*i.jackpotMachine,'Jackpot');
    }
    if(i.abyssCrown && tick(6000))this.itemBlast(p,p,100,(28+15*curses(r))*i.abyssCrown,'Abyss Crown');
    if(i.junkCannon && tick(4000))for(let n=0;n<8;n++)this.specialShot(p,n*Math.PI/4,22*i.junkCannon,'Junk Cannon');
    if(i.sanctuaryBell && tick(7000)){
      this.effect(p,{kind:'aura',radius:108,color:0x75e3ba});
      for(const e of this.enemies){
        if(e.def.id==='boss')this.damage(e,65*i.sanctuaryBell,p,true,false,'Sanctuary Bell');
        else if(distance(p,e)<108)e.knockback={angle:angleTo(p,e),until:this.time+480};
      }
    }
  }

  private stepPlayer(player: Fighter, ms: number) {
    const { run } = player;
    const stats = gunStats(run);
    const previous = run.time;
    run.time += ms;
    if(run.rules?.rule==='fragile' && Math.floor(run.time/4000)>Math.floor(previous/4000) && (run.shield??0)<32){
      run.shield=Math.min(32,(run.shield??0)+8);
      this.effect(player,{kind:'aura',text:'WARD',color:0x9cdfef});
    }
    if (run.items.devil && run.rules?.rule!=='fragile' && Math.floor(run.time / 5000) > Math.floor(previous / 5000)) {
      run.taken++;
      this.damaged.add(player);
      run.cause = 'Devil curse';
      run.hp = Math.max(0, run.hp - 1);
      this.effect(player, { kind: 'damage', color: 0xff5484, text: '-1' });
      this.reviveFeather(player);
      this.recordHit(run, 1);
      if (!run.hp) return;
    }
    player.ground = (player.stickyUntil??0)>this.time?'honey':undefined;
    this.passiveTicks(player,ms);
    const protection = stacks('goggles', run)+3*stacks('stoneSole',run);
    for (const patch of this.activePatches) {
      const d = distance(player, patch);
      if (this.time < patch.begins || this.time >= patch.ends || d > patchRadius(patch, this.time)) continue;
      switch (patch.kind) {
        case 'current': case 'belt':
          if(!player.dash)move(player,patch.angle??0,(patch.kind==='belt'?48:28)*ms/1000,this.top);
          if(patch.kind==='current'&&d<12)this.hurt(player,5-protection,'Riptide');
          break;
        case 'conductive':
          this.hurt(player,11-protection,'Lightning');
          break;
        case 'sand':case 'bramble':
          player.coldUntil=this.time+100;
          if(patch.kind==='bramble' && d<19)this.hurt(player,5-protection,'Thorns');
          break;
        case 'grave':if(d<16)this.hurt(player,5-protection,'Unquiet grave');break;
        case 'blood':this.hurt(player,4-protection,'Blood pool');break;
        case 'ice':
          if(!run.items.snowBoots)player.ground??='ice';
          break;
        case 'honey':
          player.stickyUntil = this.time + (this.theme === 19 || this.theme === 20 ? 250 : 550);
          player.ground='honey';
          break;
        case 'lava':
          this.hurt(player, 8 - protection);
          break;
        case 'poison':
          this.hurt(player, 4 - protection);
          break;
        case 'gravity':
          if (d < 9) this.hurt(player, 5 - protection);
          if (!player.dash) move(player, angleTo(player, patch), Math.min(d, (32 * ms) / (1000*(1+stacks('fortressCore',run)))), this.top);
          break;
      }
    }
    if (run.hp <= 0) return;
    if (Math.floor(previous/1000) < Math.floor(run.time/1000)) this.healing(player, regen(run)/16, 'Regen');
    for (const zone of this.zones) {
      if (zone.begins > this.time || zone.ends <= this.time || distance(zone, player) > zone.radius) continue;
      if (zone.kind === 'rift') continue; // Portal mouths only telegraph projectile origins.
      if (zone.kind === 'breath') {
        if (Math.cos(angleTo(zone, player) - direction(zone, this.time)) >= Math.cos(0.23)) this.hurt(player, 10);
      } else if (zone.kind !== 'bloom') this.hurt(player, zone.kind === 'blight' ? 6 : 12);
    }
    if (run.items.stoneSkin) {
      player.passives.stationaryMs = stationary(player)
        ? Math.min(4000, (player.passives.stationaryMs ?? 0) + ms) : 0;
    }
    const dash = player.dash;
    if (dash) {
      const progress = Math.min(1, (this.time - dash.start) / 160);
      teleport(
        player,
        dash.from.x + (dash.to.x - dash.from.x) * progress,
        dash.from.y + (dash.to.y - dash.from.y) * progress,
        this.top,
      );
      if (progress === 1) player.dash = undefined;
    }
    const input = freshInput(player, this.time);
    if (!input) return;
    const startX = player.x, startY = player.y;
    if (!dash) this.movePlayer(player, input, ms);
    const moving = !!dash || player.x !== startX || player.y !== startY;
    if(heroName(run)==='Scout')player.buffs.momentum= moving ? Math.min(.18,(player.buffs.momentum??0)+ms*.00012):0;
    if (input.fire && (player.firedAt !== undefined || this.time >= player.nextFire)) {
      this.fireWeapon(player, input, stats, moving, ms);
    }
  }

  private fireWeapon(player: Fighter, input: Input, stats: ReturnType<typeof gunStats>, moving: boolean, ms: number) {
    const { run } = player, { aim } = input;
    const w=weaponOf(run), buffs=player.buffs;
    const drive=(buffs.overload>this.time?2:buffs.boost>this.time?1.5:1) *
      (1+.16*stacks('coolingSystem',run)+.2*stacks('oiledGears',run)+.4*stacks('unstableCapacitor',run));
    const fittingPower=(1+.2*stacks('spareParts',run)+.18*stacks('workbench',run)+pathItem(run,'attachment')/100)*
      .85**stacks('unstableCapacitor',run);
    // One stream per trigger, independent of projectile count and delayed bursts.
    if (hasMod('flamethrower', run) && this.time - (player.flameAt ?? -Infinity) >= 100 / drive - 1e-6) {
      player.flameAt = this.time;
      this.sounds.add('mod-flamethrower');
      const dx = Math.cos(aim), dy = Math.sin(aim);
      // Each 100 ms pulse deals 55% of the rifle's sustained damage over that interval.
      const heat = stats.damage * w.pellets * fittingPower * 55 / stats.fireDelay * (run.items.magazine ? 0.5 : 1)
        * 0.85 ** stacks('overclock', run);
      for (const enemy of [...this.enemies]) {
        if (!targetable(enemy)) continue;
        const x = enemy.x - player.x, y = enemy.y - player.y;
        const forward = x * dx + y * dy;
        const radius = this.enemyRadius(enemy);
        if (forward <= 0 || forward > FLAME_RANGE + radius ||
            Math.abs(x * dy - y * dx) > forward * FLAME_SPREAD + radius) continue;
        if (blocks(enemy, aim) || this.barrierBetween(player,enemy)) {
          this.sounds.add('block');
          continue;
        }
        enemy.awake = true;
        this.damage(enemy, heat, player, false, false, 'flamethrower');
      }
    }
    const baseDamage = stats.damage * w.pellets * fittingPower * (run.items.magazine ? 0.5 : 1) * 0.85 ** stacks('overclock', run);
    if (hasMod('tesla', run) && this.time >= (player.nextTesla ?? 0)) {
      this.arc(player, baseDamage * 0.95, 4);
      player.nextTesla = this.time + 1500 / drive;
    }
    if (hasMod('wavegun', run) && this.time >= (player.nextWave ?? 0)) {
      this.sounds.add('mod-wavegun');
      this.effect(player, {kind:'aura', radius:74, color:0x8cdbff});
      for(const e of [...this.enemies]) if(targetable(e) && distance(e, player) <= 74) {
        if(e.def.id!=='boss') e.knockback = {angle:angleTo(player,e), until:this.time+340};
        this.damage(e, baseDamage*1.65, player, true, false, 'wavegun');
      }
      player.nextWave = this.time + 4000 / drive;
    }
    if (this.time < player.nextFire) return;
    // Preserve sub-frame time during held fire, but never bank shots while idle.
    const late = this.time - player.nextFire;
    const streak = run.items.hotStreak && this.streaks.get(player);
    const bonus = streak && this.time - streak.time <= 2500
      ? .04 * stacks('hotStreak', run) * Math.min(5, streak.count) : 0;
    const held = this.time - (player.firedAt ?? -Infinity) < stats.fireDelay+130;
    if (!held) buffs.start = this.time;
    const continuous = this.time-(buffs.start??this.time);
    const spin = run.weapon==='minigun' ? Math.min(1,continuous/spinUpMs) : 0;
    const speed = 1 + bonus + spin + (buffs.rapid??0) + (continuous>=2000?.18*stacks('bandolier',run):0)
      + (this.time<=5000?.4*stacks('quickdrawHolster',run):0) + (buffs.haste>this.time?.35:0)
      + (buffs.adrenaline>this.time?.25*stacks('adrenalineSyringe',run):0) + (buffs.blood>this.time?.15:0);
    player.nextFire = (late < ms ? player.nextFire : this.time) + Math.max(75,w.windup+w.active*.6,stats.fireDelay / speed);
    const volley = player.volley ?? 0;
    player.volley = volley + 1;
    if (run.weapon==='plasmaRifle' && player.volley%6===0) {
      player.nextFire+=550;
      this.effect(player,{kind:'aura',cue:'vent',text:'VENT',color:w.color});
    }
    const powerBonus = (run.weapon==='plasmaRifle' ? (volley%6)*.135 : 0) +
      (player.volley%3===0?.6*stacks('pendulum',run):0) + (player.volley % 10 === 0 ? 2 * stacks('lastRound', run) : 0) +
      (player.passives.charged ? .8 * stacks('capacitor', run) : 0);
    player.passives.charged = false;
    const layer = accent(run.modifiers.filter(id=>hasMod(id,run)), volley);
    if(volley===0)buffs.cycles=0;
    const start=Math.floor(buffs.cycles??0);
    buffs.cycles=(buffs.cycles??0)+Math.min(4,drive);
    const end=Math.floor(buffs.cycles);
    if(run.items.excalibur && player.volley%4===0)this.specialShot(player,aim,36*run.items.excalibur,'Excalibur',6);
    if(run.items.prototype && player.volley%4===0)this.specialShot(player,aim,35*run.items.prototype,'Prototype',1,true);
    if(run.items.mountainSoul && player.volley%5===0)this.itemBlast(player,player,70,run.maxHp*.24*run.items.mountainSoul,'Mountain Soul');
    for(let index=start;index<end;index++) {
      const beam = index % 3 === 0 && hasMod('rail', run);
      const bomb = index % 5 === 0 && hasMod('grenade', run);
      this.auxiliary(player, aim, index, baseDamage);
      if (beam || bomb) this.attachments(player, aim, baseDamage, beam, bomb);
    }
    if(meleeWeapon(run))return this.swing(player,aim,volley,1+powerBonus,moving,stats);
    if (layer) this.sounds.add(layer);
    // Use the actual volley and spin clocks, including pauses and fire-rate buffs.
    const charge = run.weapon === 'plasmaRifle' ? volley % 6 / 5 : run.weapon === 'minigun' ? spin : undefined;
    let spunUp = spin === 1 && (player.firedAt ?? 0) - (buffs.start ?? 0) < spinUpMs;
    const shoot = (angle: number, power = 1) => {
      if (run.hp <= 0 || !this.players().includes(player)) return;
      player.rounds = (player.rounds ?? 0) + 1;
      const tracer = hasMod('tracer', run) && player.rounds % 5 === 0;
      power *= 1 + powerBonus;
      if (tracer) {
        power *= 1.5;
        this.sounds.add('mod-tracer');
      }
      if (hasMod('momentum', run) && moving) power *= 1.2;
      player.firedAt = this.time;
      this.sounds.add(run.weapon && run.weapon!=='rifle'?'weapon-'+run.weapon:'rifle');
      this.effect({ x: player.x + 16 * Math.cos(angle), y: player.y + 16 * Math.sin(angle) },
        { kind: 'muzzle', weapon:run.weapon, charge, cue: spunUp ? 'spin' : undefined, to: { x: player.x, y: player.y } });
      spunUp = false;
      this.launchShot(player, {
        key: 'bullet', weapon:run.weapon,
        tracer,
        cluster: hasMod('cluster', run) && player.rounds % 6 === 0,
        angle,
        speed: stats.bulletSpeed,
        player,
        power: power * bulletPower(run) * (run.items.magazine ? 0.5 : 1),
        age: 0,
        damage: stats.damage,
        pierce: stats.pierce + Number(hasMod('spiral', run)),
        expires: this.time + lifetime(run),
        wide: stats.wide,
      });
    };
    for(let i=0;i<w.pellets;i++) shoot(aim+w.spread*(i/Math.max(1,w.pellets-1)-.5));
    if (hasMod('double', run) && volley % 4 === 3) {
      this.sounds.add('mod-double');
      shoot(aim - 0.035);
    }
    if (hasMod('side', run)) {
      shoot(aim - Math.PI / 2, 0.5);
      shoot(aim + Math.PI / 2, 0.5);
    }
    if (stats.rear) shoot(aim + Math.PI);
    for(let i=0;i<pact(run,23);i++) shoot(aim-0.14*(1+i));
    if (stats.split) shoot(aim + 0.22);
    if (stats.burst) this.later(120, () => shoot(input.aim));
  }

  private swing(player:Fighter, aim:number, volley:number, power:number, moving:boolean, stats: ReturnType<typeof gunStats>) {
    const r=player.run, w=weaponOf(r), reach=meleeReach(r), b=player.buffs;
    const arc=hasMod('spiral',r) && volley%3===2 ? Math.PI*2 : meleeArc(r);
    const reverse=volley%2===1;
    const shotPower=power*bulletPower(r)*(r.items.magazine?.5:1)
      *(r.weapon==='sword' && volley%3===2?1.55:1)
      *(hasMod('momentum',r)&&moving?1.2:1)
      *(hasMod('tracer',r)&&volley%5===4?1.5:1);
    player.firedAt=this.time;
    this.effect(player,{kind:'swing',owner:r.runId,weapon:r.weapon,aim,arc,radius:reach,duration:w.windup,active:w.active,reverse});
    this.sounds.add('weapon-'+r.weapon);
    if (hasMod('bounce',r)) b.parry=this.time+Math.max(80,w.windup);
    // Sweep the angular interval traversed between samples. Each swing owns a hit set.
    const samples=Math.ceil(w.active/COMBAT_STEP);
    const strike=(angle:number,width:number,scale:number,delay:number,echo=false)=>{
      const hits=new Set<number>();
      const thrust=r.weapon==='spear' && width<.6;
      const steps=thrust?1:samples;
      const sign=reverse?-1:1;
      for(let i=0;i<steps;i++) this.later(w.windup+delay+i*w.active/steps,()=>{
        if (!activeFighter(player)) return;
        const a=angle+sign*width*((i+.5)/steps-.5);
        const inside=(e:Position,radius:number)=>{
          const d=distance(player,e);
          if(d>reach+radius)return false;
          const cone=width/(2*steps)+Math.asin(Math.min(1,(radius+3)/Math.max(d,1)));
          return d<=radius || Math.cos(angleTo(player,e)-a)>=Math.cos(Math.min(Math.PI,cone));
        };
        for(const wall of this.barriers)if(wall.hp>0 && !hits.has(wall.id) && inside(wall,wall.radius)){
          hits.add(wall.id);
          this.chip(wall,stats.damage*shotPower*scale*damageFactor(r));
        }
        for(const obj of this.objects) if(obj.hp>0 && !this.barrierBetween(player,obj) && !hits.has(obj.id) && inside(obj,10)){
          hits.add(obj.id);
          obj.hp-=Math.max(1,stats.damage*shotPower*scale*damageFactor(r)*(1+stacks('pryBar',r)));
          if(obj.hp<=0)this.breakObject(obj,player);
        }
        for(const e of [...this.enemies]){
          if(!targetable(e) || hits.has(e.id) || !inside(e,this.enemyRadius(e)) || this.barrierBetween(player,e))continue;
          hits.add(e.id);
          const far=distance(player,e)-this.enemyRadius(e)>=reach*.7;
          const central=Math.cos(angleTo(player,e)-angle)>.93;
          const flank=Math.cos((e.facing??angleTo(e,player))-angleTo(e,player))<.2 || !central;
          const bonus=(r.weapon==='whip'?(far?1.55:.8):1)*
            (r.weapon==='battleaxe'?1+.15*Math.min(3,hits.size-1):1)*
            (r.weapon==='daggers'&&flank?1.55:1)*(far&&hasMod('grow',r)?1.25:1)*
            (central&&hasMod('drill',r)?1.3:1);
          const point=coordinates(e);
          this.hitRifleTargets({...point,id:++this.id,melee:e,key:'strike',player,angle:angleTo(player,e),
            speed:200,damage:stats.damage,power:shotPower*scale*bonus,pierce:1,expires:this.time+500,
            cluster:!echo && hits.size===1 && hasMod('cluster',r)&&volley%6===5,
            shattered:echo||hits.size>1},point,player,stats);
          if(e.tell==='reflect'||blocks(e,angleTo(player,e)))continue;
          this.effect(point,{kind:'spark',color:w.color});
          this.sounds.add('melee-impact');
          if(r.weapon==='hammer' && e.def.id!=='boss')e.knockback={angle:angleTo(player,e),until:this.time+290};
          if(hasMod('scorch',r))this.ignite(e,player);
          if(hasMod('singularity',r))for(const o of this.enemies)
            if(o!==e && o.def.id!=='boss' && distance(e,o)<55)o.pull={...point,until:this.time+210};
          if(!echo && hits.size===1){
            if(hasMod('fractal',r))this.itemBlast(point,player,25,stats.damage*.35,'Fractal Edge');
            if(hasMod('redirect',r)||(hasMod('tips',r)&&this.random()<.2)){
              const next=this.nextTarget(e);
              if(next && distance(next,e)<60){
                this.effect(point,{kind:'chain',to:coordinates(next)});
                this.damage(next,stats.damage*.8,player);
              }
            }
          }
        }
      });
      if(echo)this.later(w.windup+delay,()=>this.effect(player,{kind:'aura',radius:reach,color:w.color}));
    };
    strike(aim,arc,1,0);
    if(stats.rear)strike(aim+Math.PI,arc,1,0,true);
    if(hasMod('side',r))for(const sign of [-1,1])strike(aim+sign*Math.PI/2,arc,.5,0,true);
    if(stats.burst)strike(aim,arc,1,120,true);
    if(hasMod('return',r))strike(aim+Math.PI,arc,1,210,true);
    if(hasMod('double',r)&&volley%4===3)strike(aim,arc,1,80,true);
    if(hasMod('replicate',r)&&volley%4===3)strike(aim,arc,1,190,true);
    if(hasMod('orbit',r))this.itemBlast(player,player,reach,stats.damage*.3,'Ring Guard');
    if(hasMod('storm',r)&&volley%3===2)this.arc(player,stats.damage*.4,4);
  }

  private ignite(e:Enemy,owner:Fighter) {
    e.burningUntil=this.time+(heroName(owner.run)==='Alchemist'?3000:2000);
    e.embers={owner,until:e.burningUntil,dps:5};
  }

  arc(player: Fighter, damage: number, count: number) {
    const pool = this.enemies.filter(targetable);
    let from: Position = player;
    for (let i = 0; i < count; i++) {
      const target = nearest(from, pool);
      if (!target || distance(from, target) > (i ? 74 : 112)) break;
      pool.splice(pool.indexOf(target), 1);
      this.sounds.add(count === 1 ? 'mod-spark' : 'mod-tesla');
      this.effect(from, { kind: 'chain', to: { x: target.x, y: target.y }, color: 0x89ebff });
      this.damage(target, damage, player, true, false, count===4?"tesla":"spark");
      from = target;
    }
  }

  private auxiliary(player: Fighter, aim: number, volley: number, damage: number) {
    const run = player.run;
    const launch = (payload: Payload, angle: number, speed: number, power: number, life = 1600) => {
      if (payload !== 'plasma') this.sounds.add('mod-' + payload);
      this.launchShot(player, { player, payload, key: payload, speed, angle, pierce: 1, damage: damage * power, expires: this.time + life });
    };
    if (hasMod('sidecar', run) && volley % 2 === 0) launch('sidecar', aim + 0.06, 210, 0.5);
    if (hasMod('spark', run) && volley % 5 === 0) this.arc(player, damage * 0.85, 1);
    if (hasMod('dart', run) && volley % 4 === 0) launch('dart', aim, 385, 1.2);
    if (hasMod('pocket', run) && volley % 6 === 0) launch('pocket', aim, 145, 1.6);
    if (hasMod('scatter', run) && volley % 5 === 0)
      for (let i = -2; i <= 2; i++) launch('scatter', aim + i * 0.16, 235, 0.55, 420);
    if (hasMod('cryo', run) && volley % 5 === 0) {
      this.sounds.add('mod-cryo');
      this.effect(player, { kind: 'cryo', to: {x: player.x + 92 * Math.cos(aim), y: player.y + 92 * Math.sin(aim)} });
      for (const e of [...this.enemies]) {
        if (!targetable(e) || distance(e, player) > 92 || Math.cos(angleTo(player,e)-aim) < 0.88) continue;
        e.chilled = this.time + 1400*(1+.3*stacks('blueFlask',run));
        this.damage(e, damage * 0.65, player, true, false, 'cryo');
      }
    }
    if (hasMod('missile', run) && volley % 7 === 0)
      for (const sign of [-1, 1]) launch('missile', aim + sign * 0.12, 225, 1.55, 1100);
    if (hasMod('plasma', run) && volley % 6 === 0) {
      this.effect(player, {kind:'aura', radius:13, color:0xe48aff});
      this.sounds.add('mod-plasma');
      this.later(100, () => {
        if (run.hp > 0 && this.players().includes(player)) launch('plasma', player.aim, 330, 5, 2500);
      });
    }
    const mortar = hasMod('mortar', run) && volley % 10 === 0;
    const acid = hasMod('acid', run) && volley % 6 === 0;
    if (!mortar && !acid) return;
    const targets = this.enemies.filter(targetable);
    const end = { x: player.x, y: player.y };
    move(end, aim, 145, this.top);
    if (acid) {
      const target = nearest(end, targets.filter(e => Math.cos(angleTo(player,e)-aim) > 0.93 && distance(e,player)<170)) ?? end;
      const to = {x:target.x, y:target.y};
      this.sounds.add('mod-acid');
      this.effect(player, {kind:'grenade', to, color:0x95ff54});
      this.later(GRENADE_MS, () => {
        this.effect(to, {kind:'pool', color:0x95ff54});
        for (let i=0; i<6; i++) this.later(i*500, () => this.splash(to, 25, damage*0.32, player,true,'acid'));
      });
    }
    if (mortar) {
      const groups = targets.map(e => ({e, size:targets.filter(t => distance(e,t)<52).length}))
        .sort((a,b) => b.size-a.size);
      for(let i=0;i<3;i++) {
        const target = groups.length ? groups[i % groups.length].e : end;
        const to = {x:target.x,y:target.y};
        this.later(i*170, () => {
          this.sounds.add('mod-mortar');
          this.effect(player,{kind:'grenade',to,color:0xffaf48});
          this.later(GRENADE_MS, () => this.detonate(to, player, damage*1.6,'mortar'));
        });
      }
    }
  }

  private detonate(at: Position, player: Fighter, damage: number, source: string, radius = blastRadius(player.run) * 1.25) {
    this.effect(at, {kind:'blast', radius});
    this.sounds.add('detonate');
    this.splash(at, radius, damage, player,true,source,source==='Abilities');
  }

  // Fork once, leaving enemies in the piercing lane for the full direct hit.
  private plasmaDischarge(shot: Shot, impact: Enemy, player: Fighter) {
    const dx = Math.cos(shot.angle), dy = Math.sin(shot.angle);
    const targets = this.enemies.filter(e => {
      if (e === impact || !targetable(e) || distance(e, impact) > 90) return false;
      const offset = (e.x - shot.x) * dy - (e.y - shot.y) * dx;
      return Math.abs(offset) > this.enemyRadius(e) + 8;
    }).sort((a, b) => distance(a, impact) - distance(b, impact));
    this.effect(impact, { kind: 'aura', radius: 24, color: 0x91eaff });
    for (const target of targets.slice(0, 3)) {
      this.effect(impact, { kind: 'chain', to: { x: target.x, y: target.y }, color: 0xc28aff });
      target.awake = true;
      this.damage(target, shot.damage * 0.3, player, true, false, 'plasma');
    }
  }

  private cratePrize(p: Fighter) {
    // Breaking scenery should never silently impose a tradeoff.
    const r = p.run, pool = rewardItems(r, 2).filter(id => !['leadBoots','unstableReactor','tunnelVision','heavyTrigger','starvingHeart'].includes(id));
    const id = pool[Math.floor(this.random() * pool.length)];
    if (!id) {
      r.gold += 5;
      r.earned += 5;
      return '+5 gold';
    }
    r.items[id] = stacks(id, r) + 1;
    refreshMaxHp(r);
    return items[id][0] + ' • ' + items[id][1];
  }

  breakObject(obj: Breakable, owner: Fighter) {
    obj.hp = 0;
    this.sounds.add(breakSounds[obj.kind]);
    if(obj.kind==='crate' && owner.run.items.oldCoin){
      owner.run.gold+=3*owner.run.items.oldCoin;
      owner.run.earned+=3*owner.run.items.oldCoin;
    }
    // Each owner rolls once even when a teammate breaks the object.
    for (const p of this.players()) {
      if (!activeFighter(p)) continue;
      if(heroName(p.run)==='Scavenger'){
        const current=salvagePower(p.run);
        p.run.salvage=Math.min(72,(p.run.salvage??0)+1);
        if(salvagePower(p.run)>current)this.effect(p,{kind:'aura',color:0xe5ad54,text:'Salvage +1 damage'});
      }
      const bag = p.run.items;
      if (bag.scrapCollector && this.random() < 1 - .75 ** bag.scrapCollector) {
        p.run.gold += 2;
        p.run.earned += 2;
        this.effect(p,{kind:'aura',text:'+2g',color:0xffdf76});
      }
      if (obj.kind === 'crate' && bag.treasureMap && this.random() < Math.min(.24,.06 * bag.treasureMap)) {
        this.effect(p,{kind:'aura',text:this.cratePrize(p),color:0xffdf76});
      }
    }
    if (obj.kind === 'crate') {
      const roll = this.random();
      const r = owner.run;
      let text = '+5 gold';
      if (roll < 0.04) {
        text = this.cratePrize(owner);
      } else if (roll < 0.44) {
        this.drops.push({ id: ++this.id, x: obj.x, y: obj.y, food: 1, owner, ends: this.time + 10000 });
        text = 'Food';
      } else {
        r.gold += 5;
        r.earned += 5;
      }
      this.effect(obj, { kind: 'aura', color: 0xffdf76, text, radius: 13 });
      obj.end = this.time;
      return;
    }
    obj.trigger = this.time + 750;
    obj.end = obj.trigger + (obj.kind==='rod'?1400:obj.kind === 'barrel' || obj.kind === 'comb' ? 250 : 3250);
    this.objectOwners.set(obj, owner);
  }

  private hitObjects(from: Position, to: Shot, owner: Fighter) {
    for (const obj of this.objects) {
      if (obj.hp <= 0 || to.objectsHit?.has(obj.id) || !hitAlongPath(from, to, obj, 12)) continue;
      (to.objectsHit ??= new Set()).add(obj.id);
      obj.hp -= Math.max(1, to.damage * (1+stacks('pryBar',owner.run)) * (to.power ?? 1) * damageFactor(owner.run));
      if (obj.hp <= 0) this.breakObject(obj, owner);
    }
  }

  private stepObjects(ms: number) {
    for (const obj of this.objects) {
      if (!obj.trigger || this.time < obj.trigger) continue;
      if (this.time >= obj.end!) {
        this.objectOwners.delete(obj);
        continue;
      }
      const radius = reachOf[obj.kind];
      const burst = obj.kind === 'barrel';
      const well = obj.kind === 'riftstone';
      const spring = obj.kind==='pearl';
      const clampTrap=obj.kind==='seed';
      const gears=obj.kind==='flywheel';
      const cold = obj.kind === 'frost';
      const tick = this.time >= (obj.tick ?? 0);
      if (tick) obj.tick = this.time + 650;
      if (obj.kind === 'comb') {
        if (tick)
          for (const x of [-16, 0, 16]) {
            if (this.enemies.length < this.plan.limit) this.spawn('swarmling', { x: obj.x + x, y: obj.y });
          }
        continue;
      }
      if (burst && tick) {
        this.effect(obj, { kind: 'blast', radius });
        this.sounds.add('blast');
      }
      for (const p of this.players()) {
        const d = distance(p, obj);
        if (p.run.hp <= 0 || d > radius) continue;
        if(cold || clampTrap || obj.kind==='urn')p.coldUntil=this.time+160;
        if((gears||spring)&&!p.dash)move(p,angleTo(obj,p)+(gears?1.57:0),ms*.042,this.top);
        if(obj.kind==='chalice' || spring)continue;
        if (well && !p.dash) move(p, angleTo(p, obj), Math.min(d, (42 * ms) / 1000), this.top);
        if (tick && (!well || d < 11))
          this.hurt(p, burst ? 12 : cold ? 4 : 6, obj.kind === 'frost' ? 'Freezing mist' : obj.kind);
      }
      for (const e of [...this.enemies]) {
        if (!targetable(e) || distance(e, obj) > radius) continue;
        if (cold || obj.kind==='urn') e.chilled = this.time + 350;
        if(spring || gears)e.knockback={angle:angleTo(obj,e)+(gears?1.57:0),until:this.time+100};
        if(clampTrap && e.def.id!=='boss')e.frozen=this.time+150;
        if(obj.kind==='chalice'){e.markUntil=this.time+1500;continue;}
        if(obj.kind==='ossuary')e.shred=this.time+1800;
        if(obj.kind==='rod' && tick)this.effect(obj,{kind:'chain',to:coordinates(e),color:0xf9d573});
        if (well) e.pull = { x: obj.x, y: obj.y, until: this.time + 80 };
        if (tick && !well) this.damage(e, (burst ? 55 : obj.kind==='rod'?19:9) * (1 + this.floor * 0.05), this.objectOwners.get(obj)!, true, false, 'Terrain');
      }
    }
    this.objects = this.objects.filter((o) => !o.end || o.end > this.time);
  }

  private stepPayload(shot: Shot, player: Fighter, ms: number) {
    const from = coordinates(shot);
    const plasma = shot.payload === 'plasma';
    const missile = shot.payload === 'missile';
    shot.x += Math.cos(shot.angle) * shot.speed * ms / 1000;
    shot.y += Math.sin(shot.angle) * shot.speed * ms / 1000;
    if(this.blockShot(from,shot))return;
    this.hitObjects(from,shot,player);
    let spent = shot.x < LEFT || shot.x > RIGHT || shot.y < this.top || shot.y > BOTTOM;
    for(const e of [...this.enemies]) {
      if (!targetable(e) || shot.struck?.has(e.id) ||
          !hitAlongPath(from,shot,e,this.enemyRadius(e)+(plasma?8:3))) continue;
      e.awake = true;
      if (plasma && !shot.struck) this.plasmaDischarge(shot, e, player);
      if (!missile) {
        if (shot.payload === 'pocket' && e.def.id !== 'boss') e.knockback = {angle:shot.angle, until:this.time+280};
        this.damage(e,shot.damage,player, true, false, shot.source ?? shot.payload);
      }
      if (!plasma && !(shot.payload==='dart' && --shot.pierce>0)) { spent=true; break; }
      (shot.struck ??= new Set()).add(e.id);
    }
    if (spent || shot.expires <= this.time) {
      if (missile) this.detonate(shot, player, shot.damage,shot.source ?? 'missile');
      shot.expires = 0;
    }
  }

  // One auxiliary shot per attachment, independent of splits, bursts and fragments.
  private attachments(player: Fighter, aim: number, damage: number, beam: boolean, bomb: boolean) {
    const dx = Math.cos(aim), dy = Math.sin(aim);
    const wall = Math.min(
      (dx > 0 ? RIGHT - player.x : player.x - LEFT) / Math.abs(dx || 1e-9),
      (dy > 0 ? BOTTOM - player.y : player.y - this.top) / Math.abs(dy || 1e-9),
    );
    const point = (length: number) => ({ x: player.x + dx * length, y: player.y + dy * length });
    const barrier=this.barrierBetween(player,point(wall));
    const limit=barrier?distance(player,barrier):wall;
    let range = Math.min(limit, 160);
    if (beam) {
      this.sounds.add('mod-rail');
      if(barrier)this.chip(barrier,damage*1.5);
      this.effect(player, { kind: 'rail', to: point(limit), color: 0x73ffff });
    }
    for (const enemy of [...this.enemies]) {
      if (!targetable(enemy)) continue;
      const x = enemy.x - player.x, y = enemy.y - player.y;
      const along = x * dx + y * dy;
      if (along < 0 || along>limit || Math.abs(x * dy - y * dx) > this.enemyRadius(enemy) + 2) continue;
      range = Math.min(range, along);
      if (beam) {
        enemy.awake = true;
        this.damage(enemy, damage * 1.5, player, true, false, 'rail');
      }
    }
    if (bomb) {
      const to = point(range);
      const radius = blastRadius(player.run) * 1.5;
      this.sounds.add('mod-grenade');
      this.effect(player, { kind: 'grenade', to });
      this.later(GRENADE_MS, () => this.detonate(to, player, damage * 2, 'grenade', radius));
    }
  }

  movePlayer(player: Fighter, input: Input, ms: number) {
    player.aim = input.aim;
    movePosition(player, input, moveSpeed(player, this.time), ms, player.ground, player.drift, this.top);
  }

  cast(player: Fighter, slot: number, aim: number, target?: Position) {
    const run = player.run;
    const id = run.equipped[slot];
    if (!id || run.hp <= 0 || (player.cooldown[slot] ?? 0) > this.time) return;
    const protect = (ms: number) => {
      player.invuln = Math.max(player.invuln, this.time + ms);
    };
    if (player.dash && (id === 'blink' || id === 'dash')) return;
    if (target) aim = angleTo(player, target);
    const range = target ? distance(player, target) : Infinity;
    const radius = pulseRadius(run);
    switch (id) {
      case 'blink':
        move(player, aim, Math.min(85, range), this.top);
        protect(350);
        break;
      case 'shield':
        protect(3000);
        break;
      case 'heal':
        const allies = heroName(run) === 'Medic' ? this.players().filter(p=>p!==player && activeFighter(p) &&
          p.run.hp < p.run.maxHp && (p.buffs.firstAid??0)<=this.time && distance(p,player) <= 80) : [];
        if (run.hp >= run.maxHp && !allies.length) return;
        this.healing(player, 30, 'Abilities');
        for (const ally of allies) {
          ally.buffs.firstAid=this.time+2000;
          this.healing(ally, 9, 'Mend');
        }
        break;
      case 'pulse':
        this.splash(player, radius, pulseDamage(run), player,true,'Abilities');
        break;
      case 'frost':
        for (const enemy of this.enemies)
          if (enemy.def.id !== 'boss' && distance(player, enemy) <= 80) enemy.frozen = this.time + 3000;
        break;
      case 'dash': {
        const from = coordinates(player);
        const to = { ...from };
        move(to, aim, Math.min(100, range), this.top);
        player.dash = { from, to, start: this.time };
        this.trails.push({
          ...from,
          id: ++this.id,
          to,
          ends: this.time + 3000,
          next: this.time + 250,
          player,
          damage: dashTickDamage(run),
        });
        protect(260);
        break;
      }
      case 'guard':
        player.guard = this.time + 6000;
        break;
      case 'purge':
        for (const shot of this.shots) if (!shot.player && distance(shot, player) <= 110) shot.expires = 0;
        protect(1000);
        break;
      case 'sprint':
        player.sprint = this.time + 4000;
        break;
      default:
        if (!Object.hasOwn(techniques, id)) return;
        castTechnique(this,player,id,aim,target);
    }
    if (run.items.capacitor) player.passives.charged = true;
    run.casts[id] = (run.casts[id] ?? 0) + 1;
    player.cooldown[slot] = this.time + abilitySeconds(id, run) * 1000;
    if (run.items.timeLoop && Object.values(run.casts).reduce((a,b)=>a+b,0)%7===0) player.cooldown.fill(0);
    const effectRadius = id === 'pulse' ? radius : id === 'frost' ? 80 : id === 'purge' ? 110 : 20;
    this.effect(player, {
      kind: 'aura',
      ability: id, aim,
      radius: effectRadius,
      color: id === 'heal' ? 0x78e4b4 : 0x98baff,
    });
    this.sounds.add('cast-' + id);
  }

  private recordHit(run: RunState, amount: number) {
    if (amount <= 0) return;
    const hits = (run.recentHits ?? []).filter(h => run.time - h.at <= 5000);
    hits.push({ at: run.time, amount, source: run.cause });
    run.recentHits = hits;
    if (!run.hp) {
      run.deathRecap = hits;
      run.recentHits = [];
    }
  }

  hurt(player: Fighter, damage: number, cause = this.boss ? this.species('boss') : 'Floor hazard', contact?: Enemy, incomingAngle = contact && angleTo(player, contact)) {
    const run = player.run;
    if (run.hp <= 0 || player.invuln > this.time) return;
    const buffs = player.buffs;
    if (contact && (buffs.phase > this.time || (player.passives.ghostUntil ?? 0) > this.time)) return;
    const chance = dodge(run) + (buffs.lucky>this.time?25:0) +
      (stationary(player)?0:6*stacks('windbreaker',run)) +
      (run.items.quietSandals && this.enemies.filter(e=>targetable(e)&&distance(e,player)<85).length>=3 ? 6*run.items.quietSandals:0);
    if (chance>0 && this.random() * 100 >= 100 - Math.min(90,chance)) {
      if(run.items.phantomCloak)this.companions.summon(player,'decoy',3000*run.items.phantomCloak);
      player.invuln = this.time + (run.evolution==='Phantom'?1200:500);
      if (run.items.ghostBoots) player.passives.ghostUntil = this.time + 1000 + 600 * run.items.ghostBoots;
      if(run.evolution==='Phantom')player.vanished=player.invuln;
      this.effect(player, { kind: 'aura', cue: 'evade', text: 'DODGE', color: 0x78e4b4 });
      return;
    }
    if(this.tier===0)damage*=.7;
    const healthBefore = run.hp;
    const resist = contact ? 2*stacks('royalArmor',run)+3*stacks('reinforcedSkull',run)+2*stacks('ironJaw',run)+
      ((contact.chilled??0)>this.time?2*stacks('sleetMantle',run):0) :
      (cause==='barrel'||cause==='furnace'||cause.includes('bomber') ? 4*stacks('blastShield',run):0);
    const incoming = Math.max(1, Math.round(damage * incomingDamageFactor(run)) - resist - (player.guard > this.time ? 8 : 0));
    // Bank fractional mitigation so small hits still benefit from one point of armor.
    const credit = (run.armorCredit ?? 0) + incoming * armorReduction(gunStats(run).armor +
      (run.items.paleRobe && this.companions.count(player)?3*run.items.paleRobe:0) +
      (run.items.loyalCollar?this.companions.familiarCount(player)*run.items.loyalCollar:0) +
      Math.floor((player.passives.stationaryMs ?? 0) / 1000) * stacks('stoneSkin', run) +
      (fortified(player) ? 10 : 0));
    const blocked = Math.floor(credit + 1e-9);
    run.armorCredit = Math.max(0, credit - blocked);
    const hit=Math.max(1,incoming-blocked);
    const absorbed=Math.min(run.shield??0,hit);
    if(absorbed)run.shield!-=absorbed;
    run.hp = Math.max(0, run.hp - hit + absorbed);
    run.taken += healthBefore - run.hp;
    if (run.hp > 0) this.effect(player, {
      kind: 'damage', owner: run.runId, aim: healthBefore > run.hp ? incomingAngle : undefined,
      cue: absorbed ? run.shield ? 'absorb' : 'shatter' : undefined,
      color: healthBefore === run.hp ? 0x86eaff : 0xff5484,
      text: healthBefore === run.hp ? 'BLOCK' : '-' + (healthBefore - run.hp),
    });
    run.cause = cause;
    this.damaged.add(player);
    player.invuln = this.time + (this.plan.ambush ? 750 : 500) + 50 * stacks('charm', run) + 80*stacks('splitSecond',run);
    if (!run.hp && buffs.endure>this.time) {
      run.hp=1;
      run.taken--;
      buffs.endure=0;
    }
    const lost = healthBefore - run.hp;
    if (lost) {
      this.sounds.add('hurt');
      player.hurtUntil = this.time + 120;
    }
    this.reviveFeather(player);
    this.recordHit(run, lost);
    if (!lost) return;
    if(run.items.warPaint)buffs.pain=this.time+4000;
    if(run.items.painEngine)player.cooldown=player.cooldown.map(t=>Math.max(0,t-1000*run.items.painEngine!));
    if(run.items.defibrillator && run.hp>0 && run.hp<run.maxHp*.25 && !buffs.defib){
      buffs.defib=1;
      run.shield=(run.shield??0)+12*run.items.defibrillator;
    }
    if (run.items.emergencyBubble && !player.passives.bubbleUsed && healthBefore >= run.maxHp / 4 && run.hp > 0 && run.hp < run.maxHp / 4) {
      player.passives.bubbleUsed = true;
      run.shield = (run.shield ?? 0) + Math.round(12 * run.items.emergencyBubble*(1+.25*stacks('sacredPendant',run)));
      this.effect(player, {kind:'aura', radius:19, color:0x86dfff, text:'BUBBLE'});
    }
    if (run.items.flashFreeze) {
      this.effect(player, {kind:'aura', radius:55, color:0x95ecff});
      for (const e of this.enemies) if (e.def.id !== 'boss' && distance(player,e) <= 55)
        e.frozen = Math.max(e.frozen, this.time + 700 * Math.min(3,run.items.flashFreeze));
    }
    if(contact && heroName(run)==='Tank')this.damage(contact,2*gunStats(run).armor,player,true,false,'Tank');
    if(contact && run.items.spikedArmor)this.damage(contact,2*lost*run.items.spikedArmor,player,true,false,'Spiked Armor');
    if (contact && run.items.thornedCrown)
      this.damage(contact, lost * 1.5 * run.items.thornedCrown, player, true, false, items.thornedCrown[0]);
    if (run.items.deadMansSwitch)
      this.itemBlast(player, player, 46, 18 * run.items.deadMansSwitch, items.deadMansSwitch[0]);
  }

  private reviveFeather(player: Fighter) {
    const { run } = player;
    if (!run.hp && stacks('feather', run)) {
      run.items.feather = stacks('feather', run) - 1;
      run.hp = Math.ceil(run.maxHp / 2);
      player.invuln = this.time + 2000;
      this.effect(player, { kind: 'revive', cue: 'phoenix', radius: 40, color: 0xffcd60, text: 'PHOENIX / REVIVED' });
    }
  }

  private stepEnemy(enemy: Enemy, ms: number) {
    if (enemy.embers && enemy.embers.until > this.time) {
      this.damage(enemy, (1+.3*stacks('redFlask',enemy.embers.owner.run))*enemy.embers.dps * ms / 1000, enemy.embers.owner, false, false, enemy.embers.source ?? 'Burn');
      if (enemy.hp <= 0) return;
    }
    if (enemy.bleed && enemy.bleed.until >= this.time) {
      this.damage(enemy, enemy.bleed.dps * ms / 1000, enemy.bleed.player, false);
      if (enemy.hp <= 0) return;
    }
    if (enemy.poison && enemy.poison.until > this.time) {
      this.damage(enemy, (1+.4*stacks('greenFlask',enemy.poison.player.run))*(2.4 * ms) / 1000, enemy.poison.player, false,false,enemy.poison.source);
      if (enemy.hp <= 0) return;
    }
    if (this.practice) return;
    if (enemy.charge) {
      if (enemy.frozen <= this.time) enemy.x += enemy.charge * ms * ((enemy.chilled ?? 0) > this.time ? .08 : .16);
      if (enemy.x < LEFT || enemy.x > RIGHT) enemy.hp = 0;
      else for (const player of this.players()) {
        if (activeFighter(player) && distance(enemy, player) < this.enemyRadius(enemy) + hitbox(player.run))
          this.hurt(player, enemy.def.damage, 'Stampede', enemy);
      }
      return;
    }
    if (enemy.key === 'pod') {
      if (this.time >= enemy.next) {
        enemy.hp = 0;
        this.spawn('swarmling', { x: enemy.x, y: enemy.y });
        this.effect(enemy, { kind: 'aura', color: 0x91ec50, radius: 15 });
      }
      return;
    }
    const alive = this.players().filter((player) => player.run.hp > 0);
    const visible = alive.filter(p=>(p.vanished??0)<=this.time);
    const taunt = visible.find(p=>p.buffs.taunt>this.time && distance(enemy,p)<145);
    const focus = taunt ?? nearest(enemy, visible);
    const decoy = enemy.def.id !== 'boss' && !taunt && this.companions.decoy(enemy);
    const target = decoy && focus ? {...focus, ...coordinates(decoy),input:undefined} : focus;
    if (enemy.attack && (!target || enemy.frozen>this.time || (enemy.knockback?.until??0)>this.time || (enemy.pull?.until??0)>this.time)) {
      enemy.attack=undefined;
      enemy.next=this.time+350;
    }
    if (!target) return;
    const seconds = ms / 1000 * ((enemy.chilled ?? 0) > this.time ? (enemy.def.id === 'boss' ? 0.8 : 0.5) : 1);
    if (enemy.pull && enemy.pull.until > this.time) {
      move(enemy, angleTo(enemy, enemy.pull), distance(enemy, enemy.pull) * 9 * seconds, this.top);
    } else if (enemy.knockback && enemy.knockback.until > this.time) {
      move(enemy, enemy.knockback.angle, 80 * seconds, this.top);
    } else if (enemy.frozen <= this.time) {
      if (enemy.def.id === 'boss') this.stepBoss(enemy, target, seconds);
      else {
        const id = enemy.def.id;
        if(stepTactics(this,enemy,target,seconds))return;
        if (id === 'mimic' && !enemy.awake) {
          enemy.awake = distance(enemy, target) < 86 || this.time > enemy.eliteNext + 1700;
          if (!enemy.awake) return;
          this.sounds.add('pounce');
        }
        if (enemy.tell && this.time >= enemy.until!) {
          if (enemy.tell === 'laser') {
            this.enemyShot(enemy, enemy.facing!, 210,'danger-rifleSlug');
            this.shots[this.shots.length - 1].damage = 18;
          }
          if (enemy.tell === 'mirrorWindup') {
            enemy.tell = 'reflect';
            enemy.until = this.time + 1200;
          } else if (enemy.tell === 'magnetWindup') {
            enemy.tell = 'pull';
            enemy.until = this.time + 1350;
          } else enemy.tell = undefined;
        }
        if(enemy.tell==='pull'){
          for(const p of alive){
            const d=distance(p,enemy);
            if(d<116&&!p.dash)move(p,angleTo(p,enemy),Math.min(d,45*seconds),this.top);
          }
          return;
        }
        if(enemy.tell==='magnetWindup')return;
        if (enemy.tell === 'buried' || enemy.tell === 'laser') return;
        const elitePeriod = 2800 - 600 * this.plan.pressure;
        if (enemy.elite && this.time >= enemy.eliteNext) {
          enemy.eliteNext = this.time + elitePeriod;
          if (enemy.elite === 'volley' && distance(enemy,target)>36) this.radialShots(enemy, 0, 6, 70);
        }
        const rushing = enemy.elite === 'rush' && enemy.eliteNext - this.time > elitePeriod - 750;
        let speed = enemy.def.speed * (enemy.boosted?1.25:1) * (this.plan.ambush ? 1.15 : 1) * (1 + 0.55 * this.plan.pressure) * (rushing ? 2.4 : 1);
        if (this.time >= enemy.next) {
          const aim = angleTo(enemy, target);
          switch (id) {
            case 'shield':
            case 'sniper':
            case 'shade':
            case 'digger':
              enemy.facing = aim;
              enemy.tell =
                id === 'shield' ? 'guard' : id === 'sniper' ? 'laser' : id === 'shade' ? 'veil' : 'buried';
              if (id !== 'shield') this.sounds.add(enemy.tell);
              enemy.until = this.time + (id === 'shield' ? 1600 : 900);
              enemy.next = this.time + 3400;
              if (id === 'digger') teleport(enemy, target.x, target.y, this.top);
              if (id !== 'shield') return;
              break;
            case 'mirror':
              enemy.tell='mirrorWindup';
              enemy.until=this.time+650;
              enemy.next=this.time+3900;
              break;
            case 'magnet':
              enemy.tell='magnetWindup';
              enemy.until=this.time+850;
              enemy.next=this.time+4400;
              break;
            case 'caller':
              this.effect(enemy,{kind:'aura',color:0xf698ff,radius:25,text:'SUMMON'});
              this.sounds.add('summon');
              enemy.next = this.time + 4200;
              for (const dx of [-10, 10])
                if (this.enemies.length < this.plan.limit)
                  this.spawn('swarmling', { x: enemy.x + dx, y: enemy.y });
              break;
            case 'lich': {
              enemy.next = this.time + 3500;
              const grave = this.enemies.length<this.plan.limit ? this.graves.pop() : undefined;
              if (grave && this.enemies.length < this.plan.limit) {
                this.spawn(grave.kind, grave);
                this.effect(enemy,{kind:'chain',to:{x:grave.x,y:grave.y},color:0xc7ff82});
                this.effect(grave, { kind: 'aura', color: 0xc7ff82, radius: 14 });
              }
              break;
            }
            case 'spitter':
              if (enemy.key === 'hexEye') {
                enemy.next = this.time + 2550;
                for (const offset of [-0.23, 0.23]) this.enemyShot(enemy, aim + offset, 106);
                break;
              }
              enemy.next = this.time + 1400;
              if(distance(enemy,target)>36)this.enemyShot(enemy, aim, 90,'danger-venomGlob');
              break;
            case 'nest':
              enemy.next = this.time + 3200;
              if (this.enemies.length < this.plan.limit) this.spawn('swarmling', { x: enemy.x + 8, y: enemy.y });
              break;
            case 'mender':
              enemy.next = this.time + 1600;
              for(const ally of this.enemies){
                if(ally===enemy || ally===this.boss || ally.hp<=0 || distance(enemy,ally)>84)continue;
                const max=this.maxHealth(ally);
                if(ally.hp>=max)continue;
                ally.hp=Math.min(max,ally.hp+Math.ceil(max*.12));
                this.effect(enemy,{kind:'chain',to:{x:ally.x,y:ally.y},color:0x60ff90});
              }
              break;
          }
        }
        if (enemy.tell === 'veil') return;
        if (enemy.key === 'riftHound') {
          const weave = Math.sin(this.time / 230 + enemy.id) * .58;
          move(enemy, angleTo(enemy,target) + weave, speed * .98 * seconds, this.top);
        } else if (enemy.key === 'graveHook') {
          // Sweep across a retreat route, then close the last stretch directly.
          const hook = distance(enemy,target) > 46 ? (enemy.id % 2 ? .83 : -.83) : 0;
          move(enemy, angleTo(enemy,target) + hook, speed * 1.62 * seconds, this.top);
        } else if (id === 'swarmling' && distance(enemy,target)>35) {
          // A brood splits around the target, then converges from both sides.
          move(enemy,angleTo(enemy,target)+(enemy.id%2 ? .68 : -.68),speed*seconds,this.top);
        } else if (id === 'runner' && distance(enemy,target)>55) {
          const input=freshInput(target,this.time);
          const lead=input ? {x:target.x+input.x*32,y:target.y+input.y*32} : target;
          move(enemy,angleTo(enemy,lead),speed*seconds,this.top);
        } else if (id === 'shade' && enemy.until && this.time < enemy.until + 340)
          move(enemy, enemy.facing!, 240 * seconds, this.top);
        else {
          // Alternate pursuers and interceptors. Commit to direct pursuit up close.
          const cutOff = enemy.id % 3 === 0 && this.floor >= 4 && distance(enemy, target) > 55;
          const lead = cutOff ? freshInput(target, this.time) : undefined;
          const goal = lead ? { x: target.x + lead.x * 46, y: target.y + lead.y * 46 } : target;
          move(enemy, angleTo(enemy, goal), speed * seconds, this.top);
        }
      }
    }
    if (this.isGuardian(enemy)) {
      const pad = this.mini ? 54 : 77;
      teleport(enemy, enemy.x, enemy.y, this.top, pad, pad);
    }
    if(tactical(enemy))return;
    // Forced movement and freeze skip the AI above, but warnings still protect the player.
    if (enemy.tell === 'buried' || enemy.tell === 'veil' || enemy.tell === 'laser') return;
    for (const player of alive)
      if (distance(enemy, player) < this.contactRadius(enemy) + hitbox(player.run) && !this.barrierBetween(enemy,player)){
        if(player.run.evolution==='Juggernaut' && this.time >= (player.nextRam??0)){
          player.nextRam=this.time+500;
          this.damage(enemy,40,player, true, false, 'Abilities');
          if(enemy.hp<=0)break;
        }
        this.hurt(player, enemy.def.damage+(enemy.boosted?3:0), this.damageSource(enemy), enemy);
      }
  }

  // Arms and cape are safe to hit. Contact is limited to the guardian's core.
  private contactRadius(enemy:Enemy) {
    return this.enemyRadius(enemy)*(this.isGuardian(enemy)?.78:1);
  }

  enemyRadius(enemy: Enemy) {
    return enemy.def.id === 'boss' ? (this.mini ? 8 : 13) * enemy.def.scale : 7 * enemy.def.scale * 1.45;
  }

  private zone(kind: Zone['kind'], pos: Position, radius: number, delay: number, duration: number, angle = 0) {
    this.zones.push({
      id: ++this.id,
      kind,
      x: pos.x,
      y: pos.y,
      angle,
      radius,
      begins: this.time + delay,
      ends: this.time + delay + duration,
    });
  }

  private leadPoint(player: Fighter, seconds: number, fallback?: number) {
    const input = freshInput(player, this.time);
    const point = coordinates(player);
    if (input && Math.hypot(input.x, input.y) > .1)
      move(point, Math.atan2(input.y, input.x), Math.min(100, moveSpeed(player, this.time)) * seconds, this.top);
    else if (fallback !== undefined) move(point, fallback, Math.min(100, moveSpeed(player, this.time)) * seconds, this.top);
    return point;
  }

  private plague(boss: Enemy, target: Fighter, angle: number) {
    const party = this.players().filter(activeFighter);
    const n = this.plagueIndex++;
    const cast = this.mini ? n % 5 : n % 2;
    const enraged = this.overgrown;
    // The Convergence borrows the original bloom and roots.
    const marsh = this.biome === 40;
    const intercept = (p: Fighter, seconds: number) => this.leadPoint(p, seconds, angleTo(boss, p));
    const name = ['SPORE BLOOM', 'ROOT ERUPTIONS', 'TOXIC BREATH', 'SEED PODS', 'CONTAGION'][cast];
    this.effect(boss, { kind: 'aura', color: 0xd8ff69, text: name });
    switch (cast) {
      case 0: {
        this.zone('bloom', boss, 29, 750, 60, angle);
        // Telegraph a pocket of blight in each runner's path before the second ring.
        if (marsh) for (const p of party) this.zone('blight', this.leadPoint(p, .9), 25, 900, 1700);
        for (let j = 0; j < (enraged ? 3 : 2); j++)
          this.later(750 + 450 * j, () => {
            // Rotate the safe lanes between rings so a straight retreat is risky.
            const count = 16 + (party.length >= 3 ? 4 : 0);
            for (let i = 0; i < count; i++)
              if (i % (count / 4))
                this.enemyShot(boss, angle + ((i + j * (marsh ? 1.5 : 0.5)) * Math.PI * 2) / count, marsh ? (enraged ? 140 : 120) : 75, 'spore');
          });
        break;
      }
      case 1:
        // Cross the escape route with a delayed spore fan as roots erupt.
        if (marsh) for (const delay of [540, 1230]) this.later(delay, () => {
          const prey = nearest(boss, this.players().filter(activeFighter));
          if (!prey) return;
          const bearing = angleTo(boss, this.leadPoint(prey, .5));
          for (let i = -3; i <= 3; i++) this.enemyShot(boss, bearing + i * .24, 155, 'spore');
        });
        for (const p of party) {
          this.zone('root', p, marsh ? 21 : 18, 900, 550);
          for (let i = 1; i <= (enraged ? 2 : 1); i++) {
            const point = marsh ? intercept(p, i === 1 ? 1 : 1.55) : coordinates(p);
            if (!marsh) move(point, angleTo(boss, p), i * 35, this.top);
            if (distance(point, p) > 25) this.zone('root', point, marsh ? 21 : 18, 900 + i * 200, 550);
          }
        }
        break;
      case 2: {
        const reach = marsh ? (enraged ? 205 : 175) : (enraged ? 150 : 128);
        this.zone('breath', boss, reach, 1050, 1400, angle - 0.75);
        // Far players can dodge the cone for free, so telegraph a separate interception.
        if (marsh) for (const p of party) {
          if (distance(boss, p) > reach + 25) this.zone('root', intercept(p, 1), 22, 1000, 700);
          else this.zone('blight', p, 23, 750, 1850);
        }
        boss.next = Math.max(boss.next, this.time + 2600);
        break;
      }
      case 3:
        for (let i = 0; i < 2 + Math.floor(party.length / 2) && this.enemies.length < 9; i++) {
          const pod = this.spawn('swarmling', this.safeEdge(), false, true);
          pod.key = 'pod';
          pod.hp = 45 + party.length * 10;
          pod.next = this.time + (enraged ? 3000 : 3900);
          // Destroying a pod before it opens also prevents its spore bursts.
          if (marsh) for (const delay of [900, 2200]) this.later(delay, () => {
            if (pod.hp <= 0) return;
            const prey = nearest(pod, this.players().filter(activeFighter));
            if (prey) for (const offset of [-.2, 0, .2])
              this.enemyShot(boss, angleTo(pod, prey) + offset, 150, 'spore', pod);
          });
        }
        break;
      case 4: {
        const marked = party[Math.floor(n / 5) % party.length] ?? target;
        this.effect(marked, { kind: 'aura', color: 0xd8ff69, text: 'KEEP MOVING', radius: 14 });
        for (let i = 0; i < (enraged ? 8 : 6); i++)
          this.later(i * 310, () => {
            if (!activeFighter(marked)) return;
            // Alternate the trail with a predicted patch, leaving room to turn back.
            const point = marsh && i % 2 ? this.leadPoint(marked, .7) : marked;
            this.zone('blight', point, marsh ? 21 : 13, marsh ? 680 : 540, marsh ? 2600 : 2000);
          });
        break;
      }
    }
  }

  // Use the same warning markers as wave arrivals, without awarding wave gold.
  private swarm(boss: Enemy, walls: boolean) {
    const extra = this.players().filter(p => p.connected).length - 1;
    const count = (walls ? (extra ? 4 : 3) : 5) + extra;
    const offset = this.random() * 2 * Math.PI;
    for (let i = 0; i < count && this.enemies.length + this.arrivals.length < (this.mini ? 10 + 2 * extra : 15 + 3 * extra); i++) {
      const a = offset + i * 2 * Math.PI / count;
      const x = walls ? (i % 2 ? RIGHT - 18 : LEFT + 18) : boss.x + Math.cos(a) * 68;
      const y = walls ? this.top + (BOTTOM - this.top) * (i + 0.5) / count : boss.y + Math.sin(a) * 68;
      if (x < LEFT + 12 || x > RIGHT - 12 || y < this.top + 13 || y > BOTTOM - 13) continue;
      this.warnArrival({ x, y });
    }
  }

  private stepBoss(boss: Enemy, target: Fighter, seconds: number) {
    const mini = boss === this.partner ? partnerAt(this.floor) : this.mini;
    if (mini?.key === 'plague' && !this.overgrown && boss.hp <= boss.def.hp * 0.3) {
      this.overgrown = true;
      this.effect(boss, { kind: 'aura', text: 'OVERGROWTH', color: 0xffca4c, radius: 36 });
    }
    if (this.zones.some((z) => (z.kind === 'breath' || z.kind === 'bloom') && this.time < z.ends)) return;
    const angle = angleTo(boss, target);
    if (mini?.key === 'hive' && this.time >= this.hiveAt) {
      this.swarm(boss, true);
      this.hiveAt = this.time + (boss.hp < boss.def.hp / 2 ? 3900 : 5200);
    }
    if (((!mini && !this.deck) || mini?.key === 'hive') && this.time >= this.stingerAt) {
      if (!mini) this.seals.set(1, this.time + 640);
      const spread = mini ? 3 : 2;
      // Lock the fan before release. Leave space to sidestep at the edge of a melee swing.
      this.effect(boss,{kind:'aura',radius:48,text:'STING',color:0xffbc46});
      this.later(500,()=>{
        if(boss.hp<=0)return;
        for (let i=-spread;i<=spread;i++)
          this.enemyShot(boss,angle+i*.34,mini?112:140,'stinger');
      });
      this.stingerAt = this.time + (mini ? 2000 : 2200);
    }
    if (boss === this.boss && this.charge) {
      const { start, from, to, angle: heading } = this.charge;
      const t = Math.min(1, (this.time - start) / 620);
      if (t < 0) return;
      boss.x = from.x + (to.x - from.x) * t;
      boss.y = from.y + (to.y - from.y) * t;
      if (t === 1) {
        this.radialShots(boss, heading, boss.hp <= boss.def.hp / 2 ? 8 : 4, 108, 'danger-butcher');
        this.charge = undefined;
        boss.recoverUntil=this.time+660;
        this.effect(boss, { kind: 'blast', radius: 68, color: 0xff5349 });
        for (const p of this.players()) if (distance(p, boss) <= 68) this.hurt(p, 15, undefined, undefined, angleTo(p,boss));
      }
      return;
    }
    if ((boss.recoverUntil??0)>this.time) return;
    // Close large gaps faster, easing back into normal speed in melee range.
    const pursuit = 1 + Math.min(.38, Math.max(0, distance(boss, target) - 100) / 380);
    const approach = meleeWeapon(target.run) && distance(boss,target)<this.enemyRadius(boss)+38 ? .7 : 1;
    move(boss, angle, boss.def.speed * pursuit * approach * seconds, this.top);
    if (this.time < boss.next) return;
    boss.recoverUntil=this.time+320;
    const powers = fusionDeck(this.deck);
    const index=this.attackIndex++%powers.length;
    const attack = mini ?? powers[index];
    boss.next = this.time + (mini ? attack.cooldown : 1400 + (600 * boss.hp) / boss.def.hp);
    if (!mini) {
      if(this.deck)boss.next=this.time+fusionInterval(attack.key,boss.hp/boss.def.hp);
      this.seals.set(index,boss.next);
      this.effect(boss,{kind:'aura',text:attack.name,color:parseInt(attack.color.slice(1),16),radius:54});
    }
    if (mini?.key === 'plague' && this.overgrown) boss.next -= 550;
    if(this.tier===0)boss.next+=540;
    if(this.tier>=3 && !this.partner && this.attackIndex%2===0){
      const heading=angle;
      this.effect(boss,{kind:'aura',text:'CROSSFIRE',color:0xff9c53,radius:62});
      this.later(720,()=>{
        if(boss.hp>0)for(const sign of [-1,1])this.enemyShot(boss,heading+sign*(this.rupture?.41:.68),94);
      });
    }
    this.sounds.add('attack-' + attack.key);
    // A seal keeps its own turn in Convergence and in paired Endless fights.
    const turn=this.rotations.get(attack.key)??0;
    this.rotations.set(attack.key,turn+1);
    if ((turn%2) && (attack.key==='butcher' || attack.key==='hive')) {
      castGuardian(this,boss,target,attack.key,turn);
      return;
    }
    switch (attack.key) {
      case 'butcher': {
        const from = coordinates(boss);
        const to = { ...from };
        // A close duel should allow the melee player to catch the boss between charges.
        const rushDistance=meleeWeapon(target.run) && distance(boss,target)<145 ? 158 : 300;
        move(to, angle, rushDistance, this.top, mini ? 54 : 77);
        this.charge = { angle: angleTo(from, to), start: this.time + 850, from, to };
        break;
      }
      case 'hive':
        if(!mini && this.deck)this.later(600,()=>{
          if(boss.hp>0)for(const spread of [-.75,-.4,0,.4,.75])this.enemyShot(boss,angle+spread,130,'stinger');
        });
        this.swarm(boss, false);
        break;
      case 'warden':
        this.warden(boss, target, turn);
        break;
      case 'plague':
        this.plague(boss, target, angle);
        break;
      case 'void':
        this.voidWalker(boss, target, turn);
        break;
      default:
        castGuardian(this,boss,target,attack.key,turn);
    }
  }

  private warden(boss: Enemy, target: Fighter, turn: number) {
    const phase = this.mini ? boss.shot++ % 3 : turn % 3;
    const rage = boss.hp <= boss.def.hp / 2;
    const drift = target.drift ?? { x: 0, y: 0 };
    const predict = (seconds: number) => {
      const point = coordinates(target);
      const lead = moveSpeed(target, this.time) * seconds;
      teleport(point, point.x + drift.x * lead, point.y + drift.y * lead, this.top);
      return point;
    };
    if (phase === 0) {
      // Commit to the slide at cast time. Turning across the line beats the intercept.
      const aim = predict(Math.min(1.25, 0.45 + distance(boss, target) / 215));
      this.zone('frost', aim, 24, 1100, 220);
      const heading = angleTo(boss, aim);
      for (let wave = 0; wave < (rage ? 3 : 2); wave++) {
        this.later(420 + wave * 240, () => {
          for (let i = -2; i <= 2; i++)
            this.enemyShot(boss, heading + i * 0.19 + wave * 0.055, 215, 'icicle');
        });
      }
    } else if (phase === 1) {
      // Two descending curtains with a moving opening. Steer early to line up both gaps.
      const center = Math.max(LEFT + 75, Math.min(RIGHT - 75, predict(0.7).x));
      for (let row = 0; row < 2; row++) {
        const gap = center + (row ? (drift.x > 0 ? -38 : 38) : 0);
        for (let x = LEFT + 12; x < RIGHT; x += 24) {
          if (Math.abs(x - gap) < 1.2 * (rage ? 28 : 36)) continue;
          const point = { x, y: this.top + 16 };
          const delay = 620 + row * 720;
          this.later(row * 720, () => this.zone('rift', point, 9, 620, 90, Math.PI / 2));
          this.later(delay, () => this.enemyShot(boss, Math.PI / 2, 158, 'icicle', point));
        }
      }
    } else {
      // Fractures race along the slide while a radial burst discourages stopping.
      for (let i = 0; i < 5; i++) this.zone('frost', predict(i * 0.36), 21, 750 + i * 180, 350);
      this.radialShots(boss, 0, rage ? 18 : 14, 125, 'icicle');
    }
  }

  private voidWalker(boss: Enemy, target: Fighter, turn: number) {
    const phase = this.mini ? boss.shot++ % 3 : turn % 3;
    const rage = boss.hp <= boss.def.hp / 2;
    // Lock the warning to a predicted position. Changing direction beats the trap.
    const center = this.biome === 50 ? this.leadPoint(target, phase === 1 ? .85 : .55) : coordinates(target);
    const heading = angleTo(boss, center);
    if (phase === 2) {
      const solo = this.players().filter(p => p.connected).length === 1;
      const speed = (solo ? 122 : 136) + (this.biome === 50 ? 18 : 0);
      // A delayed portal punishes orbiting the entire spiral in one direction.
      if (this.biome === 50) this.later(500, () => {
        const prey = nearest(boss, this.players().filter(activeFighter));
        if (!prey) return;
        const point = this.leadPoint(prey, 1.6);
        if (distance(point, prey) < 75) return;
        const aim = angleTo(point, prey);
        this.zone('rift', point, 14, 700, 150, aim);
        this.later(700, () => {
          for (let i = -2; i <= 2; i++) this.enemyShot(boss, aim + i * .24, 180, 'umbra', point);
        });
      });
      // Rotating spiral arms change handedness halfway through the cast.
      for (let i = 0; i < 14; i++) this.later(i * 115, () => {
        const a = heading + Math.min(i, 13 - i) * 0.34;
        this.radialShots(boss, a, rage ? 4 : 3, speed, 'umbra');
      });
      return;
    }
    // Alternating crossfire, then a collapsing ring with an escape sector.
    const allies = phase === 0 && this.mini
      ? this.players().filter(p => p !== target && activeFighter(p))
      : [];
    // Keep two adjacent portals open as an exit even in the denser second phase.
    const ring = this.biome === 50 ? (rage ? 18 : 15) : (rage ? 14 : 11);
    const count = phase === 0 ? 4 + 2 * allies.length : ring;
    for (let i = 0; i < count; i++) {
      if (phase === 1 && i < 2) continue;
      // Keep the primary cross intact. Each teammate gets a lighter opposing pair.
      const pair = phase === 0 && i >= 4 ? Math.floor((i - 4) / 2) : -1;
      const focus = pair < 0 ? center : { x: allies[pair].x, y: allies[pair].y };
      const a = pair < 0 ? heading + i * 2 * Math.PI / (phase === 0 ? 4 : count)
        : angleTo(boss, focus) + Math.PI * (0.25 + i % 2);
      const point = { ...focus };
      move(point, a, phase === 0 ? 125 : 145, this.top);
      if (distance(point, focus) < 54) continue;
      const aim = angleTo(point, focus);
      const delay = pair >= 0 ? 950 + pair * 250 : phase === 0 ? 750 + (i % 2) * 450 : 900;
      this.zone('rift', point, 14, delay, 150, aim);
      this.later(delay, () => {
        const spread = pair >= 0 ? 1 : phase === 0 ? (rage ? 3 : 2) : 0;
        const speed = phase === 0 ? (this.biome === 50 ? 188 : 166) : distance(point, center) / .72;
        for (let j = -spread; j <= spread; j++) this.enemyShot(boss, aim + j * .2, speed, 'umbra', point);
      });
    }
  }

  radialShots(enemy: Enemy, heading: number, count: number, speed: number, key?: string) {
    for (let i = 0; i < count; i++) this.enemyShot(enemy, heading + i * 2 * Math.PI / count, speed, key);
  }

  enemyShot(enemy: Enemy, angle: number, speed: number, key = 'ebullet', origin: Position = enemy) {
    if (key === 'stinger' || key === 'spore') this.sounds.add(key);
    else if (enemy.def.id !== 'boss') this.sounds.add('enemyShot');
    const bonus = this.isGuardian(enemy) ? (this.core?.shotBonus ?? 0)+(enemy.boosted?2:0) : enemy.elite ? Math.floor(6 * this.plan.pressure) : 0;
    this.launchShot(origin, {
      key,
      angle,
      speed: speed*(this.tier===0?.84:1)*(enemy.def.id==='boss'?
        (this.mini && this.theme!==this.floor?.82+.006*Math.min(60,this.floor):1) : (1+.4*this.plan.pressure)),
      source: this.damageSource(enemy),
      damage: (this.plan.ambush ? 5 : 8) + Math.floor(this.floor / 10) + bonus,
      pierce: 1,
      expires: Infinity,
    });
  }

  launchShot({ x, y }: Position, shot: Omit<Shot, 'id' | keyof Position>) {
    this.shots.push({ ...shot, x, y, id: ++this.id });
  }

  // Child shots share the original expiry. Only a primary can replicate or shed shards.
  private fork(shot: Shot, offset: number, power: number, impact?: Position) {
    this.launchShot(impact ?? shot, {
      ...shot, melee:undefined,
      angle: shot.angle + offset,
      power: (shot.power ?? 1) * power,
      cluster: false,
      copied: true,
      shattered: true,
      trailStart: undefined,
      ...(impact && { fragment: true, pierce: 1, expires: this.time + 500 }),
    });
  }

  private reflectShot(shot: Shot, axis: keyof Position, min: number, max: number) {
    const value = shot[axis];
    if (!(value < min || value > max)) return;
    const wall = clamp(value, min, max);
    if (!shot.banked && shot.player?.run.weapon==='sawblade' && hasMod('bounce',shot.player.run)) {
      shot.power=(shot.power??1)*1.5;
      shot.banked=true;
    }
    this.sounds.add('mod-bounce');
    this.effect({ ...coordinates(shot), [axis]: wall }, { kind: 'spark' });
    shot.angle = axis === 'x' ? Math.PI - shot.angle : -shot.angle;
    shot.mirrored = !shot.mirrored;
    shot[axis] = 2 * wall - shot[axis];
  }

  private stepShot(shot: Shot, ms: number) {
    if (shot.payload && shot.player) return this.stepPayload(shot, shot.player, ms);
    if (shot.expires <= this.time) return;
    const player = shot.player;
    const stats = player && this.roundStats.get(player);
    if (!player) {
      let speed = 1;
      for(const p of this.players()) if(activeFighter(p)){
        const d=distance(shot,p);
        if(p.buffs.stasis>this.time) return;
        if(p.buffs.wall>this.time && d<48){ shot.expires=0;return; }
        if(p.buffs.parry>this.time && d<=meleeReach(p.run) && Math.cos(angleTo(p,shot)-p.aim)>0) {
          p.buffs.parry=0;shot.expires=0;
          this.effect(shot,{kind:'spark', parry:true, color:0xf2ffff, aim:shot.angle});this.sounds.add('parry');
          return;
        }
        if(p.buffs.slow>this.time && d<135)speed=.45;
        else if(heroName(p.run)==='Chronomancer' && d<100+15*stacks('blueSand',p.run))speed=Math.min(.85,speed);
      }
      ms *= speed;
    }
    const from = this.advanceShot(shot, ms, stats);
    if (!from || this.blockShot(from,shot)) return;
    if (player && stats) this.hitRifleTargets(shot, from, player, stats);
    else {
      const victim = this.players().find(p => p.run.hp > 0 && hitAlongPath(from, shot, p, hitbox(p.run) + 3));
      if (victim) {
        this.hurt(victim, shot.damage, shot.source ?? 'Enemy projectile', undefined, shot.angle + Math.PI);
        shot.expires = 0;
      } else {
        const dx = shot.x - from.x, dy = shot.y - from.y;
        for (const p of this.players()) {
          if (!activeFighter(p) || this.time < (this.grazed.get(p) ?? 0)) continue;
          // Only signal a miss as the bullet passes the closest point.
          if ((from.x-p.x)*dx + (from.y-p.y)*dy >= 0 || (shot.x-p.x)*dx + (shot.y-p.y)*dy < 0) continue;
          if (!hitAlongPath(from, shot, p, hitbox(p.run) + 8)) continue;
          this.grazed.set(p, this.time + 450);
          this.effect(shot, { kind: 'graze', owner: p.run.runId,
            heavy: shot.key.startsWith('danger-') || shot.speed >= 190 || shot.damage >= 14, to: { x: from.x, y: from.y } });
        }
      }
    }
  }

  private advanceShot(shot: Shot, ms: number, stats?: ReturnType<typeof gunStats>) {
    const { player } = shot;
    const jam = player && hex(player.run, 11)?.mod;
    const installed = player?.run.modifiers;
    const mods = jam ? installed?.filter(id => id !== jam) : installed;
    if (player && mods && !shot.fragment) {
      const age = (shot.age = (shot.age ?? 0) + ms);
      if (mods.includes('orbit') && age < 360) {
        const a = shot.angle + (age * Math.PI) / 180;
        shot.x = Math.min(RIGHT - 2, Math.max(LEFT + 2, player.x + 26 * Math.cos(a)));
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
      if (mods.includes('replicate') && !shot.copied && flight >= 400) {
        shot.copied = true;
        this.fork(shot, 0.14, 0.75);
      }
      while (
        mods.includes('fractal') &&
        (shot.generation ?? 0) < 2 &&
        flight >= ((shot.generation ?? 0) + 1) * 220
      ) {
        shot.generation = (shot.generation ?? 0) + 1;
        const spread = shot.generation === 1 ? 0.16 : 0.08;
        this.fork(shot, spread, 0.68);
        shot.angle -= spread;
        shot.power = (shot.power ?? 1) * 0.68;
      }
    }
    const from = coordinates(shot);
    const dx = Math.cos(shot.angle),
      dy = Math.sin(shot.angle);
    const travel = (shot.speed * ms) / 1000;
    // Keep aim independent from the wave. Integrating sideways velocity into
    // the heading would also rotate later splits, returns and wall reflections.
    let lateral = 0;
    if (!shot.fragment && mods?.includes('spiral')) {
      const phase = shot.spiralPhase ?? 0;
      shot.spiralPhase = phase + (ms * Math.PI) / 200;
      lateral = (shot.mirrored ? -6 : 6) * (Math.sin(shot.spiralPhase) - Math.sin(phase));
    }
    if (!shot.fragment && mods?.includes('wobble')) {
      const age = shot.age ?? 0;
      lateral += 3 * (Math.sin(age / 41) - Math.sin((age - ms) / 41));
    }
    shot.x += dx * travel - dy * lateral;
    shot.y += dy * travel + dx * lateral;
    if (stats?.bounce) {
      this.reflectShot(shot, 'x', LEFT + 2, RIGHT - 2);
      this.reflectShot(shot, 'y', this.top + 2, BOTTOM - 2);
    }
    if (shot.spiralPhase !== undefined || mods?.includes('wobble')) shot.travelAngle = angleTo(from, shot);
    if (player && !shot.fragment && mods?.includes('scorch')) {
      shot.trailStart ??= from;
      if (this.time >= (shot.nextTrail ?? 0)) {
        this.trails.push({
          scorch: true,
          ...shot.trailStart,
          id: ++this.id,
          to: { x: shot.x, y: shot.y },
          ends: this.time + 500,
          next: this.time + 120,
          player,
          damage: shot.damage * (shot.power ?? 1) * 0.12,
        });
        shot.trailStart = undefined;
        shot.nextTrail = this.time + 160;
      }
    }
    if (shot.x < LEFT - 8 || shot.x > RIGHT + 8 || shot.y < this.top - 8 || shot.y > BOTTOM + 8) {
      shot.expires = 0;
      return;
    }
    return from;
  }

  private hitRifleTargets(shot: Shot, from: Position, player: Fighter, stats: ReturnType<typeof gunStats>) {
    const { run } = player;
    if (!shot.melee) this.hitObjects(from, shot, player);
    for (const enemy of shot.melee ? [shot.melee] : [...this.enemies]) {
      if (
        !targetable(enemy) ||
        shot.lastHit === enemy.id ||
        !hitAlongPath(from, shot, enemy, this.enemyRadius(enemy) + (shot.wide ? 4 : 2) * shotScale(shot))
      )
        continue;
      if(enemy.tell==='reflect'){
        shot.expires=0;
        if(this.time>=(enemy.reflectedAt??0)){
          enemy.reflectedAt=this.time+380;
          this.enemyShot(enemy,shot.angle+Math.PI,128);
          this.effect(enemy,{kind:'aura',color:0x79faff,radius:14});
        }
        break;
      }
      if (blocks(enemy, shot.angle)) {
        this.sounds.add('block');
        shot.expires = 0;
        this.effect(enemy, { kind: 'aura', color: 0xffcd61, radius: 10 });
        break;
      }
      enemy.awake = true;
      shot.lastHit = enemy.id;
      const range = distance(player, enemy);
      let damage =
        shot.damage + (range <= 60 ? 4 * stacks('boxing', run) : 0) +
        ((shot.melee ? range-this.enemyRadius(enemy)>=.7*meleeReach(run) : range>=140) ? 4*stacks('lens',run) : 0);
      if (enemy.elite) damage += 8 * stacks('stone', run);
      if (enemy.def.id === 'plated' || enemy.def.id === 'bulwark') damage = Math.max(1, damage - 3);
      if (enemy.def.id === 'boss') {
        damage += stacks('medal', run) * 6;
        if(shot.melee)damage*= (enemy.recoverUntil??0)>this.time ? 1.65 : 1.18;
      }
      const fraction = enemy.hp / this.maxHealth(enemy);
      if (fraction > 0.75 && hasMod('hollow',run)) damage *= 1.25;
      if (fraction < 0.25 && hasMod('execution',run)) damage *= 1.4;
      const b=player.buffs;
      const nearTip=shot.melee ? range-this.enemyRadius(enemy) >= .7*meleeReach(run) : range>=140;
      if(run.items.sharpshootersBadge && !this.enemies.some(e=>e!==enemy&&targetable(e)&&distance(e,enemy)<60))
        damage*=1+.3*run.items.sharpshootersBadge;
      if(run.items.sharedTeeth)damage+=this.companions.count(player)*run.items.sharedTeeth;
      if(heroName(run)==='Gunslinger'){
        b.hits=Math.min(10,(b.lastHit>this.time?b.hits:0)+1);
        b.lastHit=this.time+1100;
        damage*=1+.015*b.hits;
      }
      b.hit=(b.hit??0)+1;
      const critical = this.random() * 100 < stats.critPercent + (b.focus>this.time?60:0)+(b.lucky>this.time?25:0)+
        (b.hit%6===0?45*stacks('deadMansHand',run):0);
      if ((heroName(run)==='Frostborn' && critical)||(run.items.iceShard && b.hit%3===0))
        enemy.chilled=this.time+1200+360*stacks('iceShard',run);
      if(critical && run.items.philosopherStone){
        this.ignite(enemy,player);
        enemy.poison={player,until:this.time+3750};
      }
      if(run.items.emptyVessel && b.hit%3===0)this.itemBlast(player,player,58,12*run.items.emptyVessel,'Empty Vessel');
      if(run.items.wrathEngine && run.hp < run.maxHp/2 && (b.quake??0)<=this.time){
        b.quake=this.time+1800;
        this.itemBlast(player,player,76,40*run.items.wrathEngine,'Wrath Engine');
      }
      if(critical && run.evolution==='Desperado' && !shot.fragment && this.time>=(player.nextBonus??0)){
        player.nextBonus=this.time+150;
        this.launchShot(player, { key: 'bullet', angle: angleTo(player, enemy), speed: stats.bulletSpeed||210,
          player, damage: stats.damage, pierce: 1, fragment: true, expires: this.time + lifetime(run) });
      }
      const power = (shot.power ?? 1) * 0.85 ** stacks('overclock', run);
      this.damage(
        enemy,
        (critical ? damage * (criticalMultiplier(run)+(nearTip?.5*stacks('huntersLens',run):0)) + stacks('fang', run) * 5 : damage) * power,
        player,
        true,
        critical,
      );
      if (critical && run.items.ricochetCoin && this.time >= (player.passives.nextCoin ?? 0) &&
          this.random() < 1 - .75 ** run.items.ricochetCoin) {
        const other = this.nextTarget(enemy);
        if (other && targetable(other) && distance(other, enemy) <= 120) {
          player.passives.nextCoin = this.time + 250;
          this.effect(enemy, {kind:'chain', to:{x:other.x,y:other.y},color:0xffdc69});
          this.damage(other, 12, player, true, false, items.ricochetCoin[0]);
        }
      }
      this.companions.hit(player, enemy);
      damage *= power;
      if (hasMod('leech',run) && run.hp > 0 && (b.leechAt??0)<=this.time) {
        if (shot.melee || weaponOf(run).pellets>1) b.leechAt=this.time+75;
        player.hitCount = (player.hitCount ?? 0) + 1;
        if (player.hitCount % 20 === 0) {
          this.healing(player, 1, 'Leech');
          this.sounds.add('mod-leech');
        }
      }
      if (enemy.hp > 0) {
        if (hasMod('serrated', run)) {
          enemy.bleed = {player, until:this.time+(heroName(run)==='Alchemist'?3000:2000), dps:damage*0.15};
          this.sounds.add('mod-serrated');
        }
        if (hasMod('shred',run)) {
          enemy.shred = this.time+2000;
          this.sounds.add('mod-shred');
        }
      } else if (hasMod('volatile',run) && this.random() < 0.2) {
        this.sounds.add('mod-volatile');
        this.effect(enemy,{kind:'blast',radius:blastRadius(run)});
        this.splash(enemy,blastRadius(run),damage*0.7,player);
      }
      if (shot.cluster) {
        shot.cluster = false;
        this.sounds.add('mod-cluster');
        for (let i = 0; i < 5; i++) this.fork(shot, i * Math.PI * 2 / 5, 0.4, enemy);
      }
      if (shot.fragment) {
        shot.expires = 0;
        break;
      }
      if (hasMod('shrapnel', run) && !shot.shattered) {
        shot.shattered = true;
        for (const offset of [-0.65, 0, 0.65]) this.fork(shot, offset, 0.35, enemy);
      }
      if (!shot.melee && hasMod('drill', run) && enemy.hp > 0) {
        enemy.drillUntil = this.time + 450;
        for (const delay of [150, 300, 450]) this.later(delay, () => this.damage(enemy, damage * 0.23, player));
      }
      if (stats.pierce > 1) this.sounds.add('mod-pierce');
      if (stats.knockback) this.sounds.add('mod-knockback');
      if (stats.blackhole) this.sounds.add('mod-blackhole');
      if (hasMod('drill',run)) this.sounds.add('mod-drill');
      if (stats.poison) {
        enemy.poison = { player, until: this.time + (heroName(run)==='Alchemist'?3750:2500) };
        this.sounds.add('mod-poison');
      }
      if (stats.freeze && enemy.def.id !== 'boss') {
        enemy.frozen = Math.max(enemy.frozen, this.time + 1500);
        this.sounds.add('mod-freeze');
      }
      if (stats.knockback && enemy.def.id!=='boss') enemy.knockback = { angle: angleTo(player, enemy), until: this.time + (run.weapon==='crossbow'?(hasMod('knockback',run)?350:230):100) };
      if (stats.explode) {
        const radius = blastRadius(run);
        this.splash(enemy, radius, Math.ceil(damage / 2), player);
        this.effect(enemy, { kind: 'blast', radius });
        this.sounds.add('mod-explode');
      }
      if (stats.chain) {
        const other = this.nextTarget(enemy);
        if (other) {
          this.effect(enemy, { kind: 'chain', to: { x: other.x, y: other.y } });
          this.damage(other, Math.ceil(damage / 2), player);
          if(run.weapon==='arcRifle' && hasMod('chain',run)) {
            const next=nearest(other,this.enemies.filter(e=>e!==enemy&&e!==other&&targetable(e)));
            if(next){
              this.effect(other,{kind:'chain',to:coordinates(next)});
              this.damage(next, Math.ceil(damage*.4),player);
            }
          }
          this.sounds.add('mod-chain');
        }
      }
      if (stats.blackhole)
        for (const other of this.enemies)
          if (other !== enemy && distance(other, enemy) <= 56)
            other.pull = { x: enemy.x, y: enemy.y, until: this.time + 240 };
      if (!shot.melee && !shot.redirected && (hasMod('redirect', run) || (hasMod('tips',run) && this.random()<0.2))) {
        const target = this.nextTarget(enemy);
        if (target) {
          if (!hasMod('redirect',run)) this.sounds.add('mod-tips');
          shot.redirected = true;
          shot.angle = angleTo(shot, target);
          shot.spiralPhase = 0;
          shot.power = (shot.power ?? 1) * 0.8;
          break;
        }
      }
      if (--shot.pierce <= 0) {
        shot.expires = 0;
        break;
      }
    }
  }

  private nextTarget(enemy: Enemy) {
    return nearest(enemy, this.enemies.filter(other => other !== enemy && other.hp > 0));
  }

  // Item reactions deal damage directly. They never start another blast, cluster or echo.
  itemBlast(point: Position, owner: Fighter, radius: number, amount: number, source: string) {
    this.effect(point, {kind:'blast', radius});
    this.sounds.add('detonate');
    for (const e of [...this.enemies]) if (targetable(e) && distance(e, point) <= radius + this.enemyRadius(e))
      this.damage(e, amount, owner, true, false, source);
  }

  splash(point: Position, radius: number, damage: number, owner: Fighter, cluster=true, source='Rifle & mods', abilityBlast=false) {
    if(cluster && owner.run.evolution==='Cluster' && radius>=30){
      const {x,y}=point;
      for(let i=0;i<3;i++){
        const a=i*Math.PI*2/3;
        const at={x:x+Math.cos(a)*radius*.7,y:y+Math.sin(a)*radius*.7};
        this.later(125+i*50,()=>{
          this.effect(at,{kind:'blast',radius:radius*.5});
          this.splash(at,radius*.5,damage*.25,owner,false,source);
        });
      }
    }
    const explosive = abilityBlast || source !== 'acid' && source !== 'Abilities' && source !== 'Terrain';
    const r=owner.run;
    if(explosive && cluster){
      damage*=1+.25*stacks('nitroPowder',r)+pathItem(r,'blast')/100;
      const b=owner.buffs;
      if(r.items.nuclearWarhead && (b.blasts=(b.blasts??0)+1)%6===0)
        this.itemBlast(point,owner,94,85*r.items.nuclearWarhead,'Nuclear Warhead');
      if(r.items.fragmentationCasing)for(let i=0;i<4;i++)
        this.specialShot(owner, i*Math.PI/2, 8*r.items.fragmentationCasing,'Fragmentation',1,false,point);
    }
    const fuse = owner.run.items.longFuse;
    if (explosive && cluster && fuse) {
      const at = {x:point.x, y:point.y};
      this.later(500, () => this.itemBlast(at, owner, radius, damage * .25 * fuse, items.longFuse[0]));
    }
    for (const enemy of [...this.enemies]) {
      if (enemy === point || enemy.hp <= 0 || distance(point, enemy) > radius + (this.isGuardian(enemy) ? this.enemyRadius(enemy) : 0)) continue;
      this.damage(enemy, damage, owner, true, false, source);
      if(explosive && heroName(r)==='Demolitionist' && this.random()<.22)this.ignite(enemy,owner);
      if(explosive && enemy.hp<=0 && r.items.chainReaction)this.itemBlast(enemy,owner,38,20*r.items.chainReaction,'Chain Reaction');
      if (explosive && enemy.hp <= 0 && owner.run.items.volatilePowder)
        this.itemBlast(enemy, owner, 32, 14 * owner.run.items.volatilePowder, items.volatilePowder[0]);
    }
  }

  private timekeeperBonus(run: RunState) {
    return run.clock?.includes(this.floor) ? 1.35 : 1;
  }

  private get floorXp() {
    const mode=this.seedOwner?.rules?.mode;
    return (100 + this.floor * 3)*(mode==='blitz'?(this.boss?1:2.25):mode==='rush'?6:1);
  }

  private gainXp(amount: number) {
    const team = this.players();
    const boost = team.reduce((total, player) => total + xpBonus(player.run), 0) / Math.max(1, team.length);
    for (const { run } of team) run.xp = (run.xp ?? 0) + amount * this.timekeeperBonus(run) * (1 + boost / 100);
  }

  private pay(reward: number, boss = false) {
    for (const player of this.players()) {
      const run = player.run;
      // Existing saves store fractional gold in twentieths. Pay in integer
      // hundredths so Shackles also stacks exactly with Penny and Idol.
      const bet = run.items.doubleorNothing && !boss ? (this.random()<.5?0:2) : 1;
      const credit = Math.round(run.idolCredit * 5) + bet * reward * Math.round(goldPercent(run) * this.timekeeperBonus(run));
      run.idolCredit = (credit % 100) / 5;
      const payout = Math.floor(credit / 100) + (boss ? 10 * stacks('bounty', run) : 0);
      run.gold += payout;
      run.earned += payout;
    }
  }

  maxHealth(enemy: Enemy) {
    return enemy.def.id === 'boss'
        ? enemy.def.hp
        : this.enemyHealth(enemy.def, enemy.elite);
  }

  damage(enemy: Enemy, amount: number, owner: Fighter, round = true, critical = false, source = 'Rifle & mods') {
    if (enemy.hp <= 0) return;
    const run = owner.run;
    if(run.rules?.rule==='explosive' && source!=='Powder burst' && amount>0){
      // Convert once. A machine gun still hurts its target on every hit,
      // but secondary hits cannot detonate again or flood the network.
      this.damage(enemy,amount,owner,round,critical,'Powder burst');
      if((owner.buffs.powder??0)<=this.time){
        owner.buffs.powder=this.time+115;
        const radius=blastRadius(run);
        this.effect(enemy,{kind:'blast',radius});
        this.sounds.add('detonate');
        for(const other of [...this.enemies])if(other!==enemy && targetable(other) &&
            distance(enemy,other)<radius+this.enemyRadius(other))
          this.damage(other,amount*.52,owner,round,false,'Powder burst');
      }
      return;
    }
    const max = this.maxHealth(enemy);
    const execute = enemy.hp < max / 4 ? 0.25 * stacks('axe', run) : 0;
    const evolutionBonus=run.evolution==='Reaper' && enemy.hp<max/2 ? 1.5 :
      run.evolution==='High Roller' && this.random()<.25 ? 2 : 1;
    const extra = (this.time <= 5000 ? .4 * stacks('openingSalvo',run) : 0)
      + ((owner.passives.trophyUntil ?? 0) > this.time ? .35 * stacks('huntingTrophy',run) : 0)
      + (enemy.frozen > this.time || (enemy.chilled ?? 0) > this.time ? .3 * stacks('icePick',run) : 0)
      + ((enemy.bleed?.until ?? 0) > this.time || (enemy.poison?.until ?? 0) > this.time ? .22 * stacks('bloodhound',run) : 0);
    const b=owner.buffs, chilled=enemy.frozen>this.time || (enemy.chilled??0)>this.time;
    const perks = (b.might??0) + (b.fury>this.time?.35:0) + (b.reserve>this.time?.2*stacks('bloodReservoir',run):0)
      + (b.pain>this.time?.15*stacks('warPaint',run):0)
      + (enemy.elite?.25*stacks('holyWater',run):0)
      + (enemy.hp<max?.18*stacks('ancientFang',run):0)
      + (chilled ? (heroName(run)==='Frostborn'?.25:0)+.15*stacks('glacierChip',run):0)
      + ((enemy.burningUntil??0)>this.time?.2*stacks('crucible',run):0)
      + (run.items.soulUrn?.04*this.companions.count(owner)*run.items.soulUrn:0)
      + (this.isGuardian(enemy)?(heroName(run)==='Pacifist'?.25:0)+.15*stacks('truceCharm',run):0);
    const effective = Math.max(0,amount) * (1 + extra + perks) * evolutionBonus * damageFactor(run) * (1 + execute) * ((enemy.shred ?? 0) > this.time ? 1.15 : 1);
    const exposure = this.isGuardian(enemy) ? this.core?.multiplier ?? 1 : 1;
    let damage = round ? Math.round(effective * exposure) : effective * exposure;
    // The first 10% is always unguarded, then resistance
    // ramps with the lead over a steady clear and fades as the clock catches up.
    const guard = enemy === this.boss ? this.burstGuard : 0;
    if (guard && damage > 0) {
      damage *= 1 - guard;
      if (round) damage = Math.max(1, Math.round(damage));
      if (!this.guardShown) {
        this.guardShown = true;
        this.effect(enemy, { kind: 'aura', text: 'BURST GUARD', color: 0x96d9ff, radius: 36 });
      }
    }
    if (source === 'flamethrower') enemy.burningUntil = Math.max(enemy.burningUntil ?? 0, this.time + 340);
    if (source === 'tesla' || source === 'spark') enemy.chargedUntil = this.time + 230;
    if(damage>0){enemy.flashUntil=this.time+75;enemy.impact=angleTo(owner,enemy);}
    const dealt = Math.min(damage, enemy.hp);
    if (this.practice) {
      this.practice.samples.push({ at: this.time, amount: dealt });
      if (critical) this.practice.crit += dealt;
    }
    run.damage += dealt;
    const totals = run.damageSources ??= {};
    totals[source] = (totals[source] ?? 0) + dealt;
    if(this.deck && this.isGuardian(enemy) && enemy.hp>max/4 && enemy.hp-damage<=max/4 && enemy.hp>damage){
      this.effect(enemy,{kind:'aura',radius:68,text:'UNBOUND',color:0xff7fa0});
      this.sounds.add('phase');
    }
    if (this.isGuardian(enemy) && enemy.hp > max / 2 && enemy.hp - damage <= max / 2 && enemy.hp > damage) {
      this.effect(enemy, { kind: 'aura', radius: 24, text: 'HALF HEALTH', color: 0xffbd54 });
      this.sounds.add('phase');
    }
    run.maxHit = Math.max(run.maxHit, dealt);
    const drain = (lifestealPercent(run) + (owner.buffs.rage>this.time?3:0)) / 100;
    if (run.hp > 0 && drain) {
      if (owner.drainStart === undefined || this.time - owner.drainStart >= 1000 || this.time < owner.drainStart) {
        owner.drainStart = this.time;
        owner.drained = 0;
      }
      // Apply the cap after equipment bonuses. Healing penalties still apply.
      const remaining = Math.max(0, 3 / healingFactor(run) - (owner.drained ?? 0));
      const amount = Math.min(dealt * drain / exposure, remaining);
      owner.drained = (owner.drained ?? 0) + amount;
      if (amount) this.healing(owner, amount, 'Lifesteal');
    }
    enemy.hp -= damage;
    if (round) this.effect(enemy, { kind: 'damage', weapon: source==='Rifle & mods'?owner.run.weapon:undefined, text: String(damage), color: critical ? 0xff667a : 0xffdb86 });
    if (critical) this.sounds.add('crit');
    if (enemy.hp > 0) {
      if (round && !critical) this.sounds.add(materialHit(enemy.def.id, districtFor(this.theme)));
      return;
    }
    this.defeat(enemy, owner);
    if (enemy.elite) {
      if (run.items.huntingTrophy) owner.passives.trophyUntil = this.time + 8000;
      if (run.items.fieldManual) {
        const cut = 2000 * run.items.fieldManual;
        owner.cooldown = owner.cooldown.map(t => Math.max(0, t - cut));
      }
    }
    if (critical && run.items.executionersBell)
      this.itemBlast(enemy, owner, 45, 20 * run.items.executionersBell, items.executionersBell[0]);
    if (run.items.cinderBox && (enemy.burningUntil ?? 0) > this.time) {
      for (const e of this.enemies) if (targetable(e) && distance(e, enemy) <= 40) {
        e.embers = { owner, until:this.time+2000, source:items.cinderBox[0], dps:5 * run.items.cinderBox };
        e.burningUntil = e.embers.until;
      }
    }
  }

  private defeat(enemy: Enemy, owner: Fighter) {
    const run = owner.run;
    if (enemy.key === 'pod') {
      this.effect(enemy, { kind: 'kill' });
      return;
    }
    if (enemy.wave && enemy.def.id !== 'boss' && !['lich', 'caller', 'nest'].includes(enemy.def.id)) {
      if (this.graves.length >= 10) this.graves.shift();
      this.graves.push({ kind: enemy.def.id, x: enemy.x, y: enemy.y });
    }
    run.kills++;
    this.companions.kill(owner,enemy);
    const b=owner.buffs;
    if(run.items.batWings)b.wings=this.time+2000;
    if(enemy.midas){
      for (const merchant of this.players()) if(merchant.run.items.midasTouch) {
        merchant.run.gold+=3;
        merchant.run.earned+=3;
        this.itemBlast(enemy,merchant,42,28*merchant.run.items.midasTouch,'Midas Touch');
        for(let i=0;i<4;i++)this.specialShot(merchant,i*Math.PI/2,7,'Midas Touch',1,false,enemy);
      }
    }
    if(enemy.wave && (heroName(run)==='Vampire' || (enemy.markUntil??0)>this.time)){
      if(heroName(run)==='Vampire')b.blood=this.time+1300;
      this.effect(enemy,{kind:'chain',to:coordinates(owner),color:0xcf3057});
      if ((enemy.markUntil??0)>this.time && activeFighter(owner) && (b.siphon??0)<=this.time) {
        b.siphon=this.time+500;
        this.healing(owner,2,'Blood Moon');
      }
    }
    if(heroName(run)==='Alchemist')for(const other of this.enemies)
      if(targetable(other)&&distance(other,enemy)<48)other.poison={player:owner,until:this.time+3750};
    if((enemy.chilled??0)>this.time && run.items.winterCrown)
      for(let i=0;i<5;i++)this.specialShot(owner,i*2*Math.PI/5,10*run.items.winterCrown,'Winter Crown',1,false,enemy);
    const prev = this.streaks.get(owner);
    const count = prev && this.time - prev.time <= 2500 ? prev.count + 1 : 1;
    this.streaks.set(owner, { count, time: this.time });
    if (enemy.elite) run.defeats[enemy.elite] = (run.defeats[enemy.elite] ?? 0) + 1;
    const species = this.species(enemy.def.id);
    run.defeats[species] = (run.defeats[species] ?? 0) + 1;
    // Pay only scheduled enemies. Summons cannot be farmed or dilute the wave budget.
    const bossClear = this.isGuardian(enemy) && this.bossHealth.hp === 0;
    let reward = bossClear ? (this.mini ? 20 + this.floor / 2 : 60) : 0;
    if(bossClear && this.seedOwner?.rules?.mode==='rush')reward=245+this.floor*2;
    if (enemy.wave) {
      if (!this.plan.ambush) {
        this.gainXp(this.floorXp * 0.4 * (enemy.elite && !this.special ? 2 : 1) / this.plan.size);
        for (const p of this.players()) {
          const r = p.run, quality = luck(r)/100;
          const chance = Math.min(0.08,0.02*(1+quality)*(1+0.25*(r.items.fertilizer ?? 0))*Math.min(1,50/this.plan.size));
          if (!p.connected) continue;
          if (this.random() >= chance) {
            // Solo has no revive. A late scheduled kill offers one apple in a dry wave.
            if (!this.soloFood && this.players().length === 1 && r.hp < r.maxHp * .75 && this.plan.duration - this.time <= 9000) {
              this.soloFood = true;
              this.drops.push({id:++this.id,x:enemy.x,y:enemy.y,food:0,owner:p,ends:this.time+10000});
            }
            continue;
          }
          this.soloFood = true;
          const roll = this.random();
          const food = roll < 0.02+quality*0.04 ? 3 : roll < 0.12+quality*0.1 ? 2 : roll < 0.4+quality*0.2 ? 1 : 0;
          this.drops.push({id:++this.id,x:enemy.x,y:enemy.y,food,owner:p,ends:this.time+10000});
        }
      }
      const earned = Math.floor((++this.waveKills * (this.plan.gold - this.plan.survivalGold)) / this.plan.size);
      reward = earned - this.goldPaid;
      this.goldPaid = earned;
    }
    if (enemy.golden) reward += 5;
    if (reward) this.pay(reward, bossClear);
    this.effect(enemy, {
      kind: 'kill',
      ...([10, 25, 50].includes(count) ? { streak: count, owner: run.runId } : {}),
      overkill: -enemy.hp >= Math.max(12, this.maxHealth(enemy) * .5) || undefined,
      species: enemy.key,
      xp: !!enemy.wave && !this.plan.ambush,
      text: reward ? '+' + reward + 'g' : undefined,
      to: reward || enemy.wave ? { x: owner.x, y: owner.y } : undefined,
    });
    this.sounds.add(enemy.def.id === 'boss' ? 'blast' : deaths[enemy.def.id]);
    if (enemy.def.id === 'bomber' || enemy.def.id === 'bloater') {
      this.effect(enemy, { kind: 'blast', radius: 24 });
      const blast = enemy.def.id === 'bomber' ? 12 : 6;
      this.splash(enemy, 24, blast, owner,true,'Terrain');
      for (const p of this.players()) if (distance(p, enemy) < 24) this.hurt(p, blast, this.species(enemy.def.id), undefined, angleTo(p,enemy));
    }
    if (enemy.def.id === 'splitter') {
      for(const dx of [-6,6])if(this.enemies.length+this.arrivals.length<this.plan.limit)
        this.spawn('swarmling',{x:enemy.x+dx,y:enemy.y});
    }
    if (this.isGuardian(enemy)) {
      this.strikes=this.strikes.filter(s=>s.ownerBoss!==enemy);
      if (enemy === this.boss) this.charge = undefined;
      if (this.bossHealth.hp > 0) return;
      this.zones = [];
      this.jobs = [];
      this.arrivals = [];
      this.seals.clear();
      this.charge = undefined;
      for (const summon of this.enemies) if (summon !== enemy) summon.hp = 0;
      for (const shot of this.shots) if (!shot.player) shot.expires = 0;
      this.shots = this.shots.filter((shot) => shot.player);
      if (!this.mini) this.won = true;
    }
  }

  private trailColor(player: Fighter) {
    const stats = this.roundStats.get(player) ?? gunStats(player.run);
    if (stats.poison) return 0x95ff54;
    if (stats.freeze) return 0x70ebff;
    if (stats.explode) return 0xff7842;
    if (stats.chain || hasMod('storm', player.run)) return 0x9fafff;
    if (hasMod('scorch', player.run)) return 0xff7842;
    if (hasMod('singularity', player.run)) return 0xe48aff;
    return stats.blackhole ? 0xe48aff : 0xffd672;
  }

  entities(): EntityView[] {
    const { time } = this;
    const view = ({id, x, y}: Position & { id: number }, key: string, scale = 1) => ({ id, key, x, y, scale });
    return [
      ...this.strikes.map(({ownerBoss,start,impactAt,...shape}):EntityView=>({
        ...shape,state:time<impactAt?'warning':'active',
        phase:time<impactAt?(time-start)/(impactAt-start):(time-impactAt)/180,
      })),
      ...this.drops.map(drop => ({
        ...view(drop, 'food'),
        food: drop.food,
        owner: drop.owner.run.runId,
        alpha: drop.ends - time < 2000 && Math.floor(time / 160) % 2 ? 0.35 : 1,
      })),
      ...(this.activePatches.length?this.activePatches:this.patches).flatMap((patch, index): EntityView[] => {
        const age = time - patch.begins, left = patch.ends - time;
        if (age < -WARNING || left <= -FADE) return [];
        return [{
          ...view({ ...coordinates(patch), id: -1 - index }, 'terrain'),
          radius: patchRadius(patch, time),
          terrain: patch.kind, angle:patch.angle,
          state: age < 0 ? 'warning' : left > 0 ? 'active' : 'idle',
          alpha: Math.min(1, 1 + left / FADE),
          phase: age / WARNING,
        }];
      }),
      ...this.objects.map((obj): EntityView => ({
        ...view(obj, 'object'), objectKind: obj.kind,
        state: !obj.trigger ? 'idle' : obj.trigger > time ? 'warning' : 'active',
        radius: reachOf[obj.kind],
        phase: obj.trigger ? (time - obj.trigger) / 750 : obj.hp / obj.max,
      })),
      ...this.enemies.filter(enemy => enemy.hp > 0).map(enemy => ({
        ...view(enemy, this.practice ? 'dummy' : enemy.key, enemy.def.id === 'boss' ? enemy.def.scale : enemy.def.scale * 1.45),
        boosted: enemy.boosted, golden: enemy.golden || enemy.midas,
        casting: (enemy.frozen <= time && ((['spitter','hexEye'].includes(enemy.key) && enemy.next > time && enemy.next - time < 330)
          || (enemy.elite === 'volley' && enemy.eliteNext > time && enemy.eliteNext - time < 330))) || undefined,
        poisoned: (enemy.poison?.until ?? 0) > time || undefined,
        burning: (enemy.burningUntil ?? 0) > time || undefined,
        charged: (enemy.chargedUntil ?? 0) > time || undefined,
        flash: (enemy.flashUntil ?? 0) > time,
        impact: (enemy.flashUntil ?? 0) > time ? enemy.impact : undefined,
        wear: enemy.def.id === 'boss' || ['plated', 'bulwark', 'shield'].includes(enemy.key) ? Math.floor(enemy.hp * 100 / this.maxHealth(enemy)) : undefined,
        tell: enemy.key === 'mimic' && !enemy.awake ? 'chest' : enemy.tell,
        facing: enemy.facing,
        mutation:enemy.mutation,
        ...attackView(enemy,time),
        alpha: enemy.tell === 'buried' ? 0 : enemy.tell === 'veil' ? 0.16 : 1,
        tint: enemy.frozen > time || (enemy.chilled ?? 0) > time ? 0x88ccee
          : enemy.elite === 'rush' ? 0xffb12d : enemy.elite === 'volley' ? 0xff62ee
          : this.plan.ambush ? 0xec89ff : undefined,
      })),
      ...this.enemies.filter(enemy => (enemy.drillUntil ?? 0) > time).map(enemy => ({
        ...view({ ...coordinates(enemy), id: -100 - enemy.id }, 'bullet', 1.3),
        angle: time / 40,
        tint: 0xff8822,
      })),
      ...this.companions.entities(),
      ...this.barriers.filter(b=>b.hp>0).map(b=>({
        ...view(b,'barrier',b.radius),hp:b.hp,maxHp:b.max,
      })),
      ...this.shots.map(shot => ({
        weapon: shot.weapon,
        ...view(shot, shot.key, shot.player ? (shot.wide ? 2 : 1) * shotScale(shot) : 1.15),
        angle: shot.travelAngle ?? shot.angle,
        speed: shot.speed,
        trailColor: shot.player && !shot.payload ? shot.tracer ? 0xff7842 : this.trailColor(shot.player) : undefined,
      })),
      ...this.wells.map((well): EntityView => ({
        ...view(well, 'terrain'),
        terrain: 'gravity',
        radius: 50,
        tint: 0x59ffd5,
        state: 'active',
        phase: (time - well.ends + 800) / 1000,
        alpha: Math.min(0.85, (well.ends - time) / 350),
      })),
      ...this.zones.map((zone): EntityView => ({
        ...view(zone, zone.kind === 'rift' && (this.mini?.key === 'warden' || this.partner?.key === 'warden') ? 'iceGate' : zone.kind),
        radius: zone.radius,
        angle: direction(zone, time),
        tint: 0xce76ff,
        state: zone.begins > time ? 'warning' : 'active',
        alpha: zone.begins > time ? 0.12 : 0.35,
      })),
      ...this.arrivals.map(arrival => ({ ...view(arrival, 'arrival'), phase: (arrival.at - time) / 420 })),
      ...[...this.seals].flatMap(([i, until]) =>
        until > time ? [{ ...view({ id: -20 - i, x: 0, y: 0 }, 'seal'), phase: i }] : [],
      ),
      ...this.trails.map(trail => ({
        ...view(trail, 'trail', distance(trail, trail.to)),
        angle: angleTo(trail, trail.to),
      })),
      ...(this.charge && this.boss && this.charge.start > time ? [{
        ...view({ ...coordinates(this.boss), id: 0 }, 'charge', distance(this.charge.from, this.charge.to)),
        angle: this.charge.angle,
        radius: this.enemyRadius(this.boss),
      }] : []),
    ];
  }
}
