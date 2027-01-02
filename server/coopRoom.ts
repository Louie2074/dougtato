import { bankDaily } from './daily';
import { modeGate, parseProgress, type Progress } from '../client/src/game/unlocks';
import { advanceFloor, floorNumber, canEndless, isAssisted, normalizeRules, score, type Rules } from '../client/src/game/modes';
import { portalOptions, portalWinner, choosePortal, themeFloor } from '../client/src/game/route';
import { isWeapon } from '../client/src/game/data/weapons';
import { pets } from '../client/src/game/pets';
import { shopCue } from '../client/src/game/audio/mix';
import { startTrial, stepTrial, finishTrial, steer } from '../client/src/game/trials';
import { trial, category, offering, remember, rewardPreviews, SECRET_START_MS, SECRET_REVEAL_MS, choices, deal, grant, secretAt } from '../client/src/game/secrets';
import { CloseCode, Room, type Client, type Messages, type RoomException, type RoomMethodName } from 'colyseus';
import { randomUUID } from 'node:crypto';
import type { Activity, FriendLobby } from '../client/src/game/coopFriends';
import { authorizePlayer, type PlayerIdentity } from './playerAccess';
import { diagnosticId, invalidCommand, log, logError, registerRoom, tickSample, unregisterRoom } from './observability';
import { COMBAT_STEP, Combat, createFighter, returnTeammate, fighterView, freshInput, moveSpeed, touchesStairs, type Fighter, type MoveCommand, type MoveInput } from '../client/src/game/combat';
import { shopBefore, MAX_FLOOR } from '../client/src/game/data/floors';
import { finalBoss } from '../client/src/game/data/minibosses';
import { rollStock, type Stock } from '../client/src/game/data/stock';
import { applyShopAction, leaveShop, type ShopAction } from '../client/src/game/data/shopActions';
import { createRun, heroes, startCampaign, type RunState } from '../client/src/game/run';
import type { CampaignState, Position, ShopView } from '../client/src/game/campaign';

type Player = Fighter & {
  progress: Progress;
  name: string;
  slot: number;
  pet?: number;
  accountId?: string;
  ready: boolean;
  shop?: { stock: Stock; revision: number };
  ack: number;
  moves?: MoveCommand[];
};
type Shrine = NonNullable<CampaignState['shrine']>;

function readMove(input: MoveInput | undefined): MoveInput | undefined {
  if (!input || ![input.x, input.y, input.aim].every(Number.isFinite) || typeof input.fire !== 'boolean') return;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return { x: clamp(input.x), y: clamp(input.y), aim: input.aim % (2 * Math.PI), fire: input.fire };
}

export class CoopRoom extends Room {
  private static readonly rooms = new Set<CoopRoom>();

  static activity(accountId: string): Activity | undefined {
    for (const room of this.rooms) {
      if (![...room.players.values()].some(p => p.connected && p.accountId === accountId)) continue;
      if (room.phase === 'lobby') return { mode: 'lobby' };
      if (room.terminal()) return { mode: 'results' };
      return { mode: 'coop', floor: floorNumber({floor:room.floor,rules:room.rules}) };
    }
  }

  static feedback(code: string, sender: string, recipient: string, status: string) {
    for (const room of this.rooms) if (room.roomId === code && room.phase === 'lobby') {
      room.clients.find(c => room.players.get(c.sessionId)?.accountId === sender)?.send('inviteStatus', { recipient, status });
    }
  }

  private rematch = new Set<string>();
  private chatTimes = new Map<string, number>();
  private returnParty() {
    if (!this.terminal() || !this.players.size || ![...this.players.keys()].every(id => this.rematch.has(id))) return;
    for (const [id, p] of this.players) {
      this.players.set(id, { ...createFighter({ ...createRun(p.run.hero), weapon: p.run.weapon }), name:p.name, slot:p.slot, pet:p.pet,
        accountId:p.accountId, progress:p.progress, ready:false, ack:0 });
    }
    this.rematch.clear();
    this.partySize = this.combatMs = 0;
    this.dailyVerified = undefined;
    this.rules = normalizeRules(this.rules)!;
    this.floor = this.introMs = this.trialMs = this.elapsed = 0;
    this.entrance = -1;
    this.ambush = false;
    this.shrine = undefined;
    this.phase = 'lobby';
    this.revision++;
    void this.unlock();
    this.publish();
  }

  static canInvite(code: string, sender: string, recipient: string) {
    const room = [...this.rooms].find(r => r.roomId === code);
    if (!room?.hasLobbySeat()) return false;
    const players = [...room.players.values()];
    return players.some(p => p.accountId === sender && p.connected)
      && !players.some(p => p.accountId === recipient);
  }

  static friendLobbies(friendIds: ReadonlySet<string>): FriendLobby[] {
    const lobbies: FriendLobby[] = [];
    for (const room of CoopRoom.rooms) {
      if (!room.hasLobbySeat()) continue;
      const host = room.players.get(room.host);
      if (!host?.connected || !host.accountId || !friendIds.has(host.accountId)) continue;
      lobbies.push({ code: room.roomId, host: host.name, players: room.players.size, capacity: room.maxClients });
    }
    return lobbies;
  }

  static override onAuth(token: string) {
    return authorizePlayer(token);
  }

  maxClients = 4;
  seatReservationTimeout = 30;
  private host = '';
  private phase: CampaignState['phase'] = 'lobby';
  private rules: Rules = {mode:'tower',tier:1};
  private partySize = 0;
  private combatMs = 0;
  private dailyVerified?: boolean;
  private floor = 0;
  private revision = 0;
  private players = new Map<string, Player>();
  private combat?: Combat;
  private encounterRun?: RunState;
  private elapsed = 0;
  private snapshotElapsed = 0;

  private entrance = -1;
  private trialMs = 0;
  private shrine?: CampaignState['shrine'];
  private portal?: CampaignState['portal'];
  private deadline = 0;
  private ambush = false;
  private introMs = 0;
  private readonly diagnosticsId = randomUUID();
  private phaseStarted = performance.now();
  private shopWarned = false;
  private shuttingDown = false;

  private logContext() {
    return { roomId: this.diagnosticsId, floor: this.floor, phase: this.phase,
      revision: this.revision, players: this.players.size, connected: this.clients.length };
  }

  private transition(event: string, fields: Record<string, unknown> = {}) {
    const now = performance.now();
    log(event, { ...this.logContext(), previousStageMs: Math.round(now - this.phaseStarted), ...fields });
    this.phaseStarted = now;
  }

  messages: Messages<CoopRoom> = {
    rematch(client: Client) {
      const player = this.players.get(client.sessionId);
      if (!player || !this.terminal()) return;
      player.ready = false;
      this.rematch.add(client.sessionId);
      this.returnParty();
    },
    chat(client: Client, value: unknown) {
      const player = this.players.get(client.sessionId);
      if (!player || this.phase !== 'lobby' || typeof value !== 'string' || !value.trim() ||
          value.length > 140 || Date.now() - (this.chatTimes.get(client.sessionId) ?? 0) < 600) return;
      this.chatTimes.set(client.sessionId, Date.now());
      this.broadcast('chat', { name: player.name, text: value.trim() });
    },
    takeStairs(client: Client, revision: unknown) {
      const player = this.connectedPlayer(client, revision);
      if (player && this.phase === 'cleared' && !this.shrine && (player.run.hp > 0 || this.partyState() === 'stranded')) this.takeStairs();
    },
    trial(client: Client, msg?: { revision: number; x: number; y: number }) {
      const room = this.shrine;
      const trial = room?.trials?.[client.sessionId];
      if (room && trial && msg?.revision === this.revision && !room.answers[client.sessionId]) {
        steer(trial, msg.x, msg.y);
      }
    },
    rewardReady(client: Client, revision: unknown) {
      const ack = this.shrine?.ack;
      if (!ack || revision !== this.revision || ack.includes(client.sessionId)) return;
      ack.push(client.sessionId);
      this.publish();
    },
    shrine(client: Client, msg?: { revision: number; voting: boolean; index: number }) {
      const room = this.shrine;
      const id = client.sessionId;
      const player = this.connectedPlayer(client, msg?.revision);
      if (
        !room || room.resolved || trial(room.kind) || category(room.kind) === 2 ||
        !player || !msg || msg.voting !== room.voting || room.answers[id] || !Number.isInteger(msg.index)
      )
        return;
      const i = msg.index;
      const down = player.run.hp <= 0;
      const result = i === -1 ? 'Skip' : room.voting ? (i === 0 ? 'Enter' : '') : deal(player.run, room.kind, i);
      if (down) player.run.hp = 0;
      if (result) {
        room.answers[id] = result;
        this.publish();
      }
    },
    portal(client: Client, msg?: { revision: number; index: number }) {
      const portal = this.portal;
      if (!msg || this.phase !== 'portal' || !portal || portal.winner !== undefined ||
          !this.connectedPlayer(client,msg.revision) || Object.hasOwn(portal.votes,client.sessionId) ||
          ![-1,0,1].includes(msg.index)) return;
      portal.votes[client.sessionId] = msg.index;
      this.publish();
    },
    snapshot(client: Client) {
      client.send('snapshot', this.snapshot());
      this.publishShop([client]);
    },
    rules(client: Client, value: unknown) {
      if (this.phase !== 'lobby' || client.sessionId !== this.host || !this.players.get(this.host)?.connected) return;
      const rules = normalizeRules(value);
      if (rules && JSON.stringify(rules) !== JSON.stringify(this.rules)) this.setRules(rules);
    },
    hero(client: Client, hero: number) {
      const player = this.players.get(client.sessionId);
      if (this.phase !== 'lobby' || !player?.connected || !Number.isInteger(hero) || hero < 0 || hero >= heroes.length ||
          this.rules.mode === 'daily' || (this.rules.mode !== 'custom' && !player.progress.heroes.includes(hero)))
        return;
      player.ready = false;
      player.run = { ...createRun(hero), weapon: player.run.weapon };
      this.publish();
    },
    weapon(client: Client, id: unknown) {
      const player = this.players.get(client.sessionId);
      if (this.phase !== 'lobby' || !player?.connected || !isWeapon(id) || this.rules.weapon ||
          (this.rules.mode !== 'custom' && !player.progress.weapons.includes(id))) return;
      if (id === (player.run.weapon ?? 'rifle')) return;
      player.ready = false;
      player.run.weapon = id;
      this.publish();
    },
    lobbyReady(client: Client, ready: boolean) {
      const player = this.players.get(client.sessionId);
      if (this.phase !== 'lobby' || !player?.connected || typeof ready !== 'boolean') return;
      player.ready = ready;
      this.publish();
    },
    start(client: Client) {
      if (this.phase !== 'lobby' || client.sessionId !== this.host || this.players.size < (this.rules.mode === 'daily' ? 1 : 2) ||
          this.ruleBlock() || [...this.players.values()].some(p => !p.connected || !p.ready)) return;
      // A party readied just before UTC rollover must first see the new rules.
      const current = normalizeRules(this.rules)!;
      if (current.day !== this.rules.day) return this.setRules(current);
      void this.lock();
      this.partySize = this.players.size;
      this.combatMs = 0;
      const seed = randomUUID();
      let slot = 0;
      for (const player of this.players.values()) startCampaign(player.run, seed, slot++, this.rules);
      this.openShop();
    },
    blur(client: Client, revision: unknown) {
      const player = this.players.get(client.sessionId);
      if (!player || !this.combat || revision !== this.revision) return;
      player.input = undefined;
      player.moves = undefined;
    },
    // Older clients send one input at a time instead of queued movement.
    input(client: Client, input?: MoveInput & { revision: number }) {
      const player = this.connectedPlayer(client, input?.revision);
      if (!player || player.moves || !this.combat) return;
      const at = this.combat.time;
      if (player.input && at - player.input.at < 30) return;
      const move = readMove(input);
      if (!move) return invalidCommand('invalid');
      player.input = { ...move, at };
    },
    moves(client: Client, packet?: { revision: number; commands: MoveCommand[] }) {
      const player = this.connectedPlayer(client, packet?.revision);
      if (!player || !packet || !this.combat) return;
      const commands = packet.commands;
      if (!Array.isArray(commands) || !commands.length || commands.length > 6) return invalidCommand('invalid');
      for (const command of commands) {
        const move = readMove(command);
        const last = player.moves?.at(-1)?.seq ?? player.ack;
        if (!move || !Number.isSafeInteger(command.seq)) {
          invalidCommand('invalid');
          continue;
        }
        if (command.seq <= last) {
          invalidCommand('stale');
          continue;
        }
        const queue = (player.moves ??= []);
        // A delayed burst may lose old input, but it cannot buy extra server ticks.
        if (queue.length === 12) {
          invalidCommand('queueFull');
          queue.shift();
        }
        queue.push({ ...move, seq: command.seq });
      }
    },
    ability(client: Client, action?: { revision: number; slot: number; aim: number; target?: Position }) {
      const player = this.connectedPlayer(client, action?.revision);
      if (!player || !action || this.introMs || this.phase !== 'playing' ||
          (action.slot !== 0 && action.slot !== 1) || !Number.isFinite(action.aim)) return;
      const target =
        action.target && Number.isFinite(action.target.x) && Number.isFinite(action.target.y)
          ? { x: action.target.x, y: action.target.y }
          : undefined;
      this.combat?.cast(player, action.slot, action.aim % (2 * Math.PI), target);
    },
    endless(client: Client, revision: unknown) {
      const player = this.connectedPlayer(client, revision);
      if (this.phase !== 'won' || !player || !canEndless(player.run) || this.rematch.has(client.sessionId)) return;
      player.ready = true;
      this.advanceEndless();
    },
    unready(client: Client, message?: { phase: number; revision: number }) {
      const player = this.connectedPlayer(client, message?.phase);
      const shop = player?.shop;
      if (this.phase !== 'shop' || !player?.ready || !shop || shop.stock.reward ||
          message?.revision !== shop.revision) return;
      player.ready = false;
      shop.revision++;
      this.publishShop();
    },
    shop(client: Client, message?: { action: ShopAction; phase: number; revision: number }) {
      const player = this.connectedPlayer(client, message?.phase);
      const action = message?.action;
      const shop = player?.shop;
      if (this.phase !== 'shop' || !player || player.ready || !shop ||
          !action || message.revision !== shop.revision) return;
      const stock = applyShopAction(player.run, shop.stock, action);
      if (!stock) return invalidCommand('invalid');
      if (action.type === 'buy' || action.type === 'reroll') {
        client.send('merchant', action.type === 'buy' ? stock.offers[action.index] : null);
      }
      client.send('shopCue', action.type === 'lock' && !player.run.locks[action.index] ? 'unlock' : shopCue(action.type, stock.reward));
      shop.stock = stock;
      shop.revision++;
      if (action.type === 'ready' || (stock.reward && action.type === 'buy')) player.ready = true;
      this.publishShop(this.clients, true);
    },
  };

  private setRules(rules: Rules) {
    this.rules = rules;
    for (const player of this.players.values()) {
      player.ready = false;
      if (rules.mode === 'daily' || (rules.mode !== 'custom' && !player.progress.heroes.includes(player.run.hero))) {
        player.run = createRun();
      }
      if (rules.weapon) player.run.weapon = rules.weapon;
      else if (rules.mode !== 'custom' && !player.progress.weapons.includes(player.run.weapon ?? 'rifle'))
        player.run.weapon = 'rifle';
    }
    this.publish();
  }

  private ruleBlock() {
    if (this.rules.mode === 'custom') return;
    const gate = modeGate(this.rules.mode);
    for (const {progress,name} of this.players.values()) {
      if (progress.floor < gate) return name + ' needs Floor ' + gate;
      if (progress.tier < this.rules.tier) return name + ' has unlocked up to Tower ' + progress.tier;
    }
  }

  onCreate(options?: { requestId?: unknown }) {
    const requestId = diagnosticId(options?.requestId);
    CoopRoom.rooms.add(this);
    registerRoom(this.roomId, this.diagnosticsId, () => this.phase !== 'lobby' && !this.terminal(), requestId);
    log('room_created', { ...this.logContext(), requestId });
    this.setSimulationInterval((dt) => {
      const started = performance.now();
      const simulating = !!this.combat;
      if (this.phase === 'shop' && !this.shopWarned && started - this.phaseStarted >= 120_000) {
        const pending = this.connected().filter(player => !player.ready).length;
        if (pending) {
          this.shopWarned = true;
          log('shop_waiting', { ...this.logContext(), pending, durationMs: Math.round(started - this.phaseStarted) }, 'warn');
        }
      }
      this.elapsed += Math.min(dt, 100);
      while (this.elapsed >= COMBAT_STEP) {
        this.step(COMBAT_STEP);
        this.elapsed -= COMBAT_STEP;
      }
      if (simulating) tickSample(performance.now() - started, dt);
    }, COMBAT_STEP);
  }

  onJoin(client: Client, options?: { requestId?: unknown; pet?: unknown; progress?:unknown }) {
    const requestId = diagnosticId(options?.requestId);
    if (this.phase !== 'lobby') {
      log('seat_rejected', { ...this.logContext(), requestId, reason: 'run_already_started' });
      client.leave(4000, 'Run already started');
      return;
    }
    const identity = client.auth as PlayerIdentity | true | undefined;
    const account = identity && identity !== true ? identity : undefined;
    if (account && [...this.players.values()].some(player => player.accountId === account.user_id)) {
      client.leave(4000, 'This account is already in the lobby.');
      return;
    }
    if (!this.host) this.host = client.sessionId;
    const slots = new Set([...this.players.values()].map(player => player.slot));
    const slot = [0, 1, 2, 3].find(index => !slots.has(index))!;
    this.players.set(client.sessionId, {
      name: account?.username ?? 'P' + (slot + 1),
      pet: options?.pet === 0 ? 0 : pets.find(p => p.floor === options?.pet)?.floor,
      slot,
      accountId: account?.user_id,
      progress: account?.progress ?? parseProgress(options?.progress),
      ...createFighter({...createRun(),weapon:this.rules.weapon}),
      ready: false,
      ack: 0,
    });
    log('player_joined', { ...this.logContext(), requestId, slot: slot + 1 });
    this.publish();
  }

  onDrop(client: Client, closeCode?: number) {
    const player = this.players.get(client.sessionId);
    if (!player || this.terminal()) return;
    player.connected = false;
    if (this.phase === 'lobby') player.ready = false;
    player.input = undefined;
    if (player.moves) player.moves.length = 0;
    this.allowReconnection(client, this.seatReservationTimeout);
    log('player_dropped', { ...this.logContext(), slot: player.slot + 1, closeCode, reconnectSeconds: this.seatReservationTimeout });
    this.publish();
    this.publishShop(this.clients, true);
  }

  onReconnect(client: Client) {
    const player = this.players.get(client.sessionId);
    if (player) {
      player.connected = true;
      if (!this.host) {
        this.host = client.sessionId;
        log('host_transferred', { ...this.logContext(), newHost: player.slot + 1, reason: 'seat_reconnected' });
      }
      log('player_reconnected', { ...this.logContext(), slot: player.slot + 1 });
    }
    this.publish();
    // The last connected seat may have been waiting on a player who
    // dropped after it. Reward shops cannot be un-readied.
    this.publishShop(this.clients, true);
  }

  onLeave(client: Client, closeCode?: number) {
    const player = this.players.get(client.sessionId);
    this.players.delete(client.sessionId);
    if (this.portal && this.portal.winner === undefined) delete this.portal.votes[client.sessionId];
    this.chatTimes.delete(client.sessionId);
    this.rematch.delete(client.sessionId);
    if (!player) return;
    const reason = closeCode === CloseCode.SERVER_SHUTDOWN ? 'server_shutdown'
      : closeCode === CloseCode.CONSENTED ? 'voluntary' : player.connected ? 'connection_closed' : 'reconnect_expired';
    log('player_left', { ...this.logContext(), slot: player.slot + 1, closeCode, reason });
    if (client.sessionId === this.host) {
      // Map order is join order. If all seats are reserved, the first reconnect takes over.
      const next = [...this.players].find(([, candidate]) => candidate.connected);
      this.host = next?.[0] ?? '';
      if (next) log('host_transferred', { ...this.logContext(), previousHost: player.slot + 1, newHost: next[1].slot + 1, reason });
    }
    if (this.terminal()) {
      this.returnParty();
      if (this.phase === 'won') this.advanceEndless();
      return;
    }
    this.publish();
    this.publishShop(this.clients, true);
  }

  onBeforeShutdown() {
    this.shuttingDown = true;
    super.onBeforeShutdown();
  }

  onDispose() {
    CoopRoom.rooms.delete(this);
    unregisterRoom(this.roomId);
    const outcome = this.terminal() ? this.phase : this.shuttingDown ? 'server_shutdown' : 'empty';
    log('room_disposed', { ...this.logContext(), outcome });
  }

  onUncaughtException(error: RoomException, operation: RoomMethodName) {
    logError(error, { ...this.logContext(), operation });
  }

  private hasLobbySeat() {
    return this.phase === 'lobby' && !this.locked && this.players.size < this.maxClients;
  }

  private connected() {
    return [...this.players.values()].filter((player) => player.connected);
  }
  private playerRecord<T>(read: (player: Player) => T): Record<string, T> {
    return Object.fromEntries(Array.from(this.players, ([id, player]) => [id, read(player)]));
  }

  // Reserve the last survivor's place during reconnect. After a permanent
  // departure, a cleared party can still use Continue under normal revive rules.
  private partyState(): CampaignState['partyState'] {
    if (this.shrine || (this.phase !== 'playing' && this.phase !== 'cleared')) return;
    let reserved = false;
    for (const player of this.players.values()) {
      if (player.run.hp <= 0) continue;
      if (player.connected) return;
      reserved = true;
    }
    if (reserved) return 'reconnecting';
    if (this.phase === 'cleared') return 'stranded';
  }

  private connectedPlayer(client: Client, revision: unknown) {
    const player = this.players.get(client.sessionId);
    return player?.connected && revision === this.revision ? player : undefined;
  }

  private terminal() {
    return this.phase === 'won' || this.phase === 'defeated';
  }

  private openShop(reward = false) {
    this.phase = 'shop';
    this.revision++;
    this.shopWarned = false;
    this.transition('shop_opened', { reward });
    this.combat = undefined;
    for (const player of this.players.values()) {
      player.run.floor = this.floor;
      player.ready = false;
      returnTeammate(player.run, true);
      player.shop = { stock: rollStock(player.run, 0, reward), revision: 0 };
    }
    this.publish();
    this.publishShop();
  }

  private nextDepth() {
    return advanceFloor({floor:this.floor,rules:this.rules});
  }

  private openFloor(floor = this.nextDepth(), ambush = false) {
    const bazaar = this.floor === 0;
    const needsShop = !bazaar && floor !== this.floor && shopBefore(floor);
    this.entrance = -1;
    this.shrine = undefined;
    this.ambush = ambush;
    this.floor = floor;
    if (needsShop) {
      this.openShop();
      return;
    }
    this.phase = 'playing';
    this.revision++;
    let i = 0;
    for (const player of this.players.values()) {
      returnTeammate(player.run);
      player.run.floor = floor;
      const x = 240 + 36 * (i++ - (this.players.size - 1) / 2);
      Object.assign(player, createFighter(player.run, player.run.hp > 0 ? x : 240), {
        connected: player.connected,
        input: undefined,
        dash: undefined,
        stickyUntil:undefined,coldUntil:undefined,
        nextRam:undefined, nextBonus:undefined, vanished:undefined,
        hurtUntil: undefined,
        shop: undefined,
        moves: undefined,
        ack: 0,
      });
    }
    this.encounterRun = this.players.values().next().value?.run;
    this.combat = new Combat(floor, () => [...this.players.values()], ambush);
    this.introMs = this.combat.boss ? 2000 : 0;
    this.transition('floor_started', { ambush });
    this.publish();
  }

  private progress(outcome?: 'won' | 'lost') {
    for (const client of this.clients) {
      const player = this.players.get(client.sessionId);
      if (!player) continue;
      // Keep the local Daily history consistent with the room's score even
      // for a seat which spent part of the round awaiting a revive.
      const daily=this.rules.mode==='daily';
      const run=daily ? {...player.run,time:this.combatMs}:player.run;
      client.send('progress',{run,party:daily?this.partySize:this.players.size,outcome});
    }
  }

  private stepPortal(portal: NonNullable<CampaignState['portal']>, dt: number) {
    // A reserved seat keeps its submitted vote. Missing answers never block
    // connected players. If everyone dropped, wait for a reconnect.
    const party = this.connected();
    if (!party.length) return;
    this.deadline -= dt;
    if (portal.winner !== undefined) {
      if (this.deadline > 0) return;
      for (const {run} of this.players.values()) choosePortal(run,portal.winner);
      this.portal = undefined;
      this.transition('portal_resolved', { winner: portal.options[portal.winner] });
      this.openFloor();
      return;
    }
    const seconds = Math.max(0, Math.ceil(this.deadline/1000));
    const pending = [...this.players].some(([id,p]) => p.connected && !Object.hasOwn(portal.votes,id));
    if (!seconds || !pending) {
      portal.winner = portalWinner(party[0].run.route!,Object.values(portal.votes));
      this.deadline = 800;
    } else if (seconds === portal.seconds) return;
    portal.seconds = seconds;
    this.publish();
  }

  private step(dt: number) {
    if (this.portal) return this.stepPortal(this.portal,dt);
    const combat = this.combat;
    if (!combat) return;
    const party = this.connected();
    if (!party.length || this.partyState() === 'reconnecting') return;
    for (const player of party) {
      if (!player.moves) continue;
      const command = player.moves.shift();
      player.input = command && { ...command, at: combat.time };
      if (command) player.ack = command.seq;
    }
    if (this.introMs > 0) {
      this.introMs = Math.max(0, this.introMs - dt);
      if (!this.introMs) this.publish();
      return;
    }
    if (this.phase === 'playing') this.stepCombat(combat, dt);
    else if (this.shrine ? this.stepShrine(this.shrine, dt) : this.stepStairs(combat, dt)) return;
    this.snapshotElapsed += dt;
    if (this.snapshotElapsed >= 50 && this.combat) {
      this.snapshotElapsed -= 50;
      this.publish();
    }
  }

  private stepShrine(room: Shrine, dt: number) {
    this.deadline -= dt;
    const ids = [...this.players].flatMap(([id, player]) => player.connected ? [id] : []);
    const isTrial = trial(room.kind);
    if (!room.resolved && isTrial) {
      this.trialMs += dt;
      if (!room.trials && this.trialMs >= SECRET_START_MS) {
        this.trialMs -= SECRET_START_MS;
        room.trials = this.playerRecord(player => startTrial(room.kind, player.run));
      }
      const trials = room.trials;
      while (trials && this.trialMs >= 50) {
        this.trialMs -= 50;
        for (const [id, player] of this.players) {
          const attempt = trials[id];
          if (attempt && !room.answers[id] && stepTrial(attempt)) room.answers[id] = finishTrial(player.run, attempt);
        }
      }
    }
    const timedOut = this.deadline <= 0;
    if (timedOut && !room.resolved && !isTrial && category(room.kind) === 2) {
      room.answers = this.playerRecord(player => deal(player.run, room.kind, 0));
    }
    const ack = room.ack;
    const pending = ack ? ids.some(id => !ack.includes(id)) : room.resolved || ids.some(id => !room.answers[id]);
    if (!timedOut && pending) return false;

    if (!room.resolved) {
      const enter = room.voting && ids.filter(id => room.answers[id] === 'Enter').length > ids.length / 2;
      if (room.kind === 2 && enter) {
        this.openFloor(this.floor, true);
        return true;
      }
      if (room.kind === 27 || (!room.voting && ids.some(id => room.answers[id] && room.answers[id] !== 'Skip'))) {
        const vote = room.kind === 27;
        if (vote) room.answers = this.playerRecord(player => enter ? deal(player.run, room.kind, 0) : 'Vote declined');
        room.resolved = true;
        if (!vote && Object.values(room.answers).some(answer => typeof answer === 'object')) room.ack = [];
        this.deadline = vote ? 2500 : room.ack ? 15000 : 4500;
        this.publish();
        return true;
      }
    }
    this.transition('shrine_resolved', { kind: room.kind, timedOut });
    this.progress();
    this.openFloor();
    return true;
  }

  private stepCombat(combat: Combat, dt: number) {
    const before = combat.time;
    const next = combat.step(dt);
    this.combatMs += combat.time - before;
    if (next === 'playing') {
      if (Math.floor(before / 2000) !== Math.floor(combat.time / 2000)) this.progress();
      return;
    }
    // Carry the room's stream to every seat even if the original host left.
    const encounters = this.encounterRun?.route?.states.encounters;
    if (encounters !== undefined) for (const {run} of this.players.values())
      if (run.route) run.route.states.encounters = encounters;
    this.encounterRun = undefined;
    if (next !== 'cleared') return this.finish(next);

    this.progress();
    this.transition('floor_cleared', { ambush: this.ambush });
    if (combat.mini) return this.openShop(true);
    this.phase = 'cleared';
    if (this.ambush) {
      this.shrine = {
        kind: 2, voting: false, resolved: true, ack: [], options: {},
        answers: this.playerRecord(player => grant(player.run)),
      };
      this.deadline = 15000;
      this.progress();
    } else {
      this.entrance = secretAt(this.roomId, this.floor, [...this.players.values()].map(player => player.run));
    }
    this.publish();
  }

  private stepStairs(combat: Combat, dt: number) {
    combat.time += dt;
    for (const player of this.players.values()) {
      const input = freshInput(player, combat.time);
      if (player.run.hp <= 0 || !input) continue;
      combat.movePlayer(player, input, dt);
      if (!touchesStairs(player)) continue;
      this.takeStairs();
      return true;
    }
    return false;
  }

  private takeStairs() {
    if (this.entrance >= 0) this.openShrine(this.entrance);
    else this.openFloor();
  }

  private openShrine(kind: number) {
    this.entrance = -1;
    this.trialMs = 0;
    for (const player of this.players.values()) remember(player.run, kind);
    const voting = kind === 2 || kind === 27;
    this.shrine = {
      kind,
      voting,
      answers: {},
      previews: this.playerRecord(player => rewardPreviews(player.run, kind)),
      costs: this.playerRecord(player => offering(player.run, kind)),
      options: this.playerRecord(player => choices(player.run, kind)),
    };
    this.deadline = category(kind) === 2 && !trial(kind) ? SECRET_START_MS : SECRET_REVEAL_MS + (voting ? 12000 : 30000);
    this.transition('shrine_opened', { kind });
    this.publish();
  }

  private advanceEndless() {
    const team = this.connected();
    if (!team.length || !canEndless(team[0].run)) return;
    if (team.every(p => p.ready)) this.openFloor(MAX_FLOOR + 1);
    else this.publish();
  }

  private finish(phase: 'won' | 'defeated') {
    if (this.rules.mode === 'daily') {
      this.dailyVerified = bankDaily([...this.players.values()],this.partySize,this.combatMs,phase === 'won');
    }
    if (this.floor) this.progress(phase === 'won' ? 'won' : 'lost');
    for (const player of this.players.values()) if (!isAssisted(player.run)) {
      const p = player.progress;
      const tier = phase === 'won' && this.rules.mode === 'tower' && this.rules.tier === p.tier
        ? Math.min(5,p.tier+1) : p.tier;
      player.progress = parseProgress({...p,tier,floor:Math.max(p.floor,floorNumber(player.run))});
    }
    this.phase = phase;
    this.transition('run_ended', { outcome: phase });
    this.revision++;
    this.combat = undefined;
    void this.lock();
    if (phase === 'won') {
      for (const p of this.players.values()) p.ready = false;
      this.publish();
      return;
    }
    this.publish();
    const revision = this.revision;
    this.clock.setTimeout(() => {
      if (this.phase === 'defeated' && this.revision === revision) void this.disconnect();
    }, 180000);
  }

  private snapshot(): CampaignState {
    const combat = this.combat;
    const boss = combat?.boss;
    const bossDefinition = combat?.mini ?? finalBoss;
    const terminal = this.terminal();
    const run = this.players.values().next().value?.run;
    return {
      rules: this.rules,
      ruleBlock: this.phase === 'lobby' ? this.ruleBlock() : undefined,
      partySize: this.partySize || this.players.size,
      dailyVerified: this.dailyVerified,
      portal: this.portal,
      theme: run && themeFloor(run, this.floor),
      visited: run?.route?.visited,
      diagnosticsId: this.diagnosticsId,
      shrine: this.shrine,
      partyState: this.partyState(),
      introMs: this.introMs,
      phase: this.phase,
      host: this.host,
      floor: this.floor,
      endlessReady: this.phase === 'won' ? [...this.players].filter(([,p]) => p.ready).map(([id]) => id) : undefined,
      revision: this.revision,
      players: this.playerRecord<CampaignState['players'][string]>(player => ({
        ...fighterView(player, player.name, combat?.time ?? 0),
        pet: player.pet ?? pets.find(pet => player.run.flags.includes('boss' + pet.floor))?.floor,
        connected: player.connected,
        slot: player.slot,
        lobbyStatus: this.phase !== 'lobby' ? undefined : !player.connected ? 'offline' : player.ready ? 'ready' : 'choosing',
        score: terminal
          ? {
              ...(this.rules.mode === 'daily' && { points: score({...player.run,time:this.combatMs}) }),
              taken: player.run.taken,
              earned: player.run.earned,
              damage: Math.round(player.run.damage),
              kills: player.run.kills,
              healing: player.run.healing,
              revives: player.run.revives,
            }
          : undefined,
        movement: combat && {
          top: combat.top,
          ground: player.ground,
          drift: player.drift,
          ack: player.ack,
          speed: moveSpeed(player, combat.time),
          dashing: this.phase === 'playing' && !!player.dash,
        },
      })),
      entities: combat?.entities() ?? [],
      ambush: this.ambush,
      waveSeconds: combat?.waveSeconds,
      wave: combat?.special?.view(combat.time),
      boss: boss && {
        name: bossDefinition.name,
        ...combat!.bossHealth,
        color: bossDefinition.color,
      },
      sounds: combat ? [...combat.sounds] : [],
    };
  }

  private publish() {
    const snapshot = this.snapshot();
    snapshot.effects = this.combat?.drainEffects();
    this.broadcast('snapshot', snapshot);
    this.combat?.sounds.clear();
  }

  private publishShop(clients: readonly Client[] = this.clients, advance = false) {
    if (this.phase !== 'shop') return;
    const connected = this.connected();
    const team = connected.map((player) => ({
      name: player.name,
      slot: player.slot,
      ready: player.ready,
      build: player.run,
      purchases: Object.values(player.run.purchases).reduce((total, n) => total + n, 0),
    }));
    const waiting = team.filter(player => !player.ready).length;
    for (const client of clients) {
      const player = this.players.get(client.sessionId);
      if (!player?.shop) continue;
      const { sold, ...stock } = player.shop.stock;
      const view: ShopView = {
        revision: player.shop.revision,
        floor: this.floor,
        run: player.run,
        stock,
        sold: stock.offers.flatMap((offer, i) => sold.has(offer) ? [i] : []),
        team,
        ready: player.ready,
        waiting,
      };
      client.send('shop', view);
    }
    if (advance && connected.length && !waiting) {
      for (const player of connected) if (player.shop) leaveShop(player.run, player.shop.stock);
      const options = connected[0].shop?.stock.reward && portalOptions(connected[0].run);
      if (options) {
        this.phase = 'portal';
        this.revision++;
        this.deadline = 12000;
        this.portal = {options,votes:{},seconds:12};
        this.transition('portal_opened');
        this.publish();
        return;
      }
      const replayFloor = this.floor !== 0 && !connected[0].shop?.stock.reward;
      this.openFloor(replayFloor ? this.floor : this.nextDepth());
    }
  }
}
