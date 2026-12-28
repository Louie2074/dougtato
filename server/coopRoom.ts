import { shopCue } from '../client/src/game/audio/mix';
import { startTrial, stepTrial, finishTrial, steer } from '../client/src/game/trials';
import { trial, category, offering, remember, choices, deal, grant, secretAt } from '../client/src/game/secrets';
import { CloseCode, Room, type Client, type RoomException, type RoomMethodName } from 'colyseus';
import { randomUUID } from 'node:crypto';
import type { Activity, FriendLobby } from '../client/src/game/coopFriends';
import { authorizePlayer, type PlayerIdentity } from './playerAccess';
import { diagnosticId, invalidCommand, log, logError, registerRoom, tickSample, unregisterRoom } from './observability';
import { COMBAT_STEP, Combat, createFighter, returnTeammate, fighterView, moveSpeed, touchesStairs, type Fighter, type MoveCommand, type MoveInput } from '../client/src/game/combat';
import { shopBefore, MAX_FLOOR } from '../client/src/game/data/floors';
import { finalBoss } from '../client/src/game/data/minibosses';
import { rollStock, type Stock } from '../client/src/game/data/stock';
import { applyShopAction, type ShopAction } from '../client/src/game/data/shopActions';
import { createRun, healPlayer, heroes } from '../client/src/game/run';
import type { CampaignState, ShopView } from '../client/src/game/campaign';

type Player = Fighter & { name: string; slot: number; accountId?: string; ready: boolean; shop?: Stock; shopRevision: number; ack: number; moves?: MoveCommand[] };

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
      if (room.phase === 'won' || room.phase === 'defeated') return { mode: 'results' };
      return { mode: 'coop', floor: room.floor };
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
      this.players.set(id, { ...createFighter(createRun(p.run.hero)), name:p.name, slot:p.slot,
        accountId:p.accountId, ready:false, shopRevision:0, ack:0 });
    }
    this.rematch.clear();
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
    if (!room || room.phase !== 'lobby' || room.locked || room.players.size >= room.maxClients) return false;
    const players = [...room.players.values()];
    return players.some(p => p.accountId === sender && p.connected)
      && !players.some(p => p.accountId === recipient);
  }

  static friendLobbies(friendIds: ReadonlySet<string>): FriendLobby[] {
    const lobbies: FriendLobby[] = [];
    for (const room of CoopRoom.rooms) {
      if (room.phase !== 'lobby' || room.locked || room.players.size >= room.maxClients) continue;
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
  private floor = 0;
  private revision = 0;
  private players = new Map<string, Player>();
  private combat?: Combat;
  private elapsed = 0;
  private snapshotElapsed = 0;

  private entrance = -1;
  private trialMs = 0;
  private shrine?: CampaignState['shrine'];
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

  onCreate(options?: { requestId?: unknown }) {
    const requestId = diagnosticId(options?.requestId);
    CoopRoom.rooms.add(this);
    registerRoom(this.roomId, this.diagnosticsId, () => this.phase !== 'lobby' && !this.terminal(), requestId);
    log('room_created', { ...this.logContext(), requestId });
    this.onMessage('rematch', client => {
      const p = this.players.get(client.sessionId);
      if (!p || !this.terminal()) return;
      p.ready = false;
      this.rematch.add(client.sessionId);
      this.returnParty();
    });
    this.onMessage('chat', (client, value) => {
      const p = this.players.get(client.sessionId);
      if (!p || this.phase !== 'lobby' || typeof value !== 'string' || !value.trim() ||
          value.length > 140 || Date.now() - (this.chatTimes.get(client.sessionId) ?? 0) < 600) return;
      this.chatTimes.set(client.sessionId, Date.now());
      this.broadcast('chat', { name: p.name, text: value.trim() });
    });
    this.onMessage('trial', (client, msg) => {
      const room = this.shrine;
      const trial = room?.trials?.[client.sessionId];
      if (room && trial && msg?.revision === this.revision && !room.answers[client.sessionId]) {
        steer(trial, msg.x, msg.y, msg.fire === true);
      }
    });
    this.onMessage('rewardReady', (client, revision) => {
      const ack = this.shrine?.ack;
      if (!ack || revision !== this.revision || ack.includes(client.sessionId)) return;
      ack.push(client.sessionId);
      this.publish();
    });
    this.onMessage('shrine', (client, msg) => {
      const room = this.shrine,
        p = this.players.get(client.sessionId);
      if (
        !room || room.resolved || trial(room.kind) || category(room.kind) === 2 ||
        !p?.connected ||
        msg?.revision !== this.revision ||
        msg.voting !== room.voting ||
        room.answers[client.sessionId] ||
        !Number.isInteger(msg.index)
      )
        return;
      const i = msg.index;
      const down = p.run.hp <= 0;
      const result = i === -1 ? 'Skip' : room.voting ? (i === 0 ? 'Enter' : '') : deal(p.run, room.kind, i);
      if (down) p.run.hp = 0;
      if (result) {
        room.answers[client.sessionId] = result;
        this.publish();
      }
    });
    this.onMessage('snapshot', (client) => {
      client.send('snapshot', this.snapshot());
      this.publishShop([client]);
    });
    this.onMessage('hero', (client, hero: number) => {
      const player = this.players.get(client.sessionId);
      if (this.phase !== 'lobby' || !player || !Number.isInteger(hero) || hero < 0 || hero >= heroes.length)
        return;
      player.ready = false;
      player.run = createRun(hero);
      this.publish();
    });
    this.onMessage('lobbyReady', (client, ready: boolean) => {
      const player = this.players.get(client.sessionId);
      if (this.phase !== 'lobby' || !player?.connected || typeof ready !== 'boolean') return;
      player.ready = ready;
      this.publish();
    });
    this.onMessage('start', (client) => {
      if (this.phase !== 'lobby' || client.sessionId !== this.host || this.players.size < 2 ||
          [...this.players.values()].some(p => !p.connected || !p.ready)) return;
      void this.lock();
      this.openShop();
    });
    this.onMessage('blur', (client, revision) => {
      const player = this.players.get(client.sessionId);
      if (!player || !this.acceptsMovement(revision)) return;
      player.input = undefined;
      player.moves = undefined;
    });
    // Older clients send one input at a time instead of queued movement.
    this.onMessage('input', (client, input) => {
      const player = this.players.get(client.sessionId);
      if (!player?.connected || player.moves || !this.acceptsMovement(input?.revision)) return;
      const at = this.combat!.time;
      if (player.input && at - player.input.at < 30) return;
      const move = readMove(input);
      if (!move) return invalidCommand('invalid');
      player.input = { ...move, at };
    });
    this.onMessage('moves', (client, packet) => {
      const player = this.players.get(client.sessionId);
      if (!player?.connected || !this.acceptsMovement(packet?.revision)) return;
      if (
        !Array.isArray(packet.commands) ||
        packet.commands.length === 0 ||
        packet.commands.length > 6
      ) return invalidCommand('invalid');
      for (const command of packet.commands) {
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
    });
    this.onMessage('ability', (client, action) => {
      const player = this.players.get(client.sessionId);
      if (
        this.introMs ||
        this.phase !== 'playing' ||
        !player?.connected ||
        action?.revision !== this.revision ||
        (action.slot !== 0 && action.slot !== 1) ||
        !Number.isFinite(action.aim)
      )
        return;
      const target =
        action.target && Number.isFinite(action.target.x) && Number.isFinite(action.target.y)
          ? { x: action.target.x, y: action.target.y }
          : undefined;
      this.combat?.cast(player, action.slot, action.aim % (2 * Math.PI), target);
    });
    this.onMessage('endless', (client, revision) => {
      const player = this.players.get(client.sessionId);
      if (this.phase !== 'won' || revision !== this.revision || !player?.connected) return;
      player.ready = true;
      this.advanceEndless();
    });
    this.onMessage('shop', (client, message) => {
      const player = this.players.get(client.sessionId);
      const action: ShopAction | undefined = message?.action;
      if (
        this.phase !== 'shop' ||
        !player?.connected ||
        !player.shop ||
        player.ready ||
        !action ||
        message.phase !== this.revision ||
        message.revision !== player.shopRevision
      )
        return;
      if (action.type === 'ready' && player.shop.reward) return;
      const stock = applyShopAction(player.run, player.shop, action);
      if (!stock) return invalidCommand('invalid');
      if(action.type==='buy' && stock.offers[action.index].tier===4)client.send('legendary',stock.offers[action.index].name);
      client.send('shopCue', shopCue(action.type, stock.reward));
      player.shop = stock;
      player.shopRevision++;
      if (action.type === 'ready' || (stock.reward && action.type === 'buy')) player.ready = true;
      this.publishShop();
      this.advanceShop();
    });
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

  onJoin(client: Client, options?: { requestId?: unknown }) {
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
      slot,
      accountId: account?.user_id,
      ...createFighter(createRun()),
      ready: false,
      shopRevision: 0,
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
    this.allowReconnection(client, 30);
    log('player_dropped', { ...this.logContext(), slot: player.slot + 1, closeCode, reconnectSeconds: 30 });
    this.publish();
    this.publishShop();
    this.advanceShop();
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
    this.publishShop();
  }

  onLeave(client: Client, closeCode?: number) {
    const player = this.players.get(client.sessionId);
    this.players.delete(client.sessionId);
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
    this.publishShop();
    this.advanceShop();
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

  private connected() {
    return [...this.players.values()].filter((player) => player.connected);
  }
  private acceptsMovement(revision: unknown) {
    return revision === this.revision && (this.phase === 'playing' || this.phase === 'cleared');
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
      player.shopRevision = 0;
      if (this.floor && !reward && player.run.hp > 0) healPlayer(25, player.run);
      returnTeammate(player.run, true);
      player.shop = rollStock(player.run, 0, reward);
    }
    this.publish();
    this.publishShop();
  }

  private advanceShop() {
    if (this.phase !== 'shop') return;
    const connected = this.connected();
    if (!connected.length || connected.some((player) => !player.ready)) return;
    const reward = connected[0].shop?.reward;
    if (this.floor && !reward) this.openFloor(this.floor, true);
    else this.openFloor(this.floor + 1);
  }

  private openFloor(floor: number, shopped = false, ambush = false) {
    this.entrance = -1;
    this.shrine = undefined;
    this.ambush = ambush;
    this.floor = floor;
    if (!shopped && shopBefore(floor)) {
      this.openShop();
      return;
    }
    this.phase = 'playing';
    this.revision++;
    let i = 0;
    for (const player of this.players.values()) {
      returnTeammate(player.run);
      player.run.floor = floor;
      const x = 240 + 16 * (i++ - (this.players.size - 1) / 2);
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
    this.combat = new Combat(floor, () => [...this.players.values()], ambush);
    this.introMs = this.combat.boss ? 2000 : 0;
    this.transition('floor_started', { ambush });
    this.publish();
  }

  private progress(outcome?: 'won' | 'lost') {
    for (const client of this.clients) {
      const player = this.players.get(client.sessionId);
      if (player) client.send('progress', { run: player.run, party: this.players.size, outcome });
    }
  }

  private step(dt: number) {
    const combat = this.combat;
    if (!combat) return;
    for (const player of this.connected()) {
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
    if (this.shrine) {
      if (this.stepShrine(this.shrine, dt)) return;
    } else if (this.phase === 'playing') {
      this.stepCombat(combat, dt);
    } else if (this.phase === 'cleared') {
      if (this.stepStairs(combat, dt)) return;
    }
    this.snapshotElapsed += dt;
    if (this.snapshotElapsed >= 50 && (this.phase === 'playing' || this.phase === 'cleared')) {
      this.snapshotElapsed -= 50;
      this.publish();
    }
  }

  private stepShrine(room: NonNullable<CampaignState['shrine']>, dt: number) {
    this.deadline -= dt;
    const ids = [...this.players].flatMap(([id, player]) => player.connected ? [id] : []);
    const isTrial = trial(room.kind);
    if (!room.resolved && isTrial) {
      this.trialMs += dt;
      if (!room.trials && this.trialMs >= 3000) {
        this.trialMs -= 3000;
        room.trials = Object.fromEntries([...this.players].map(([id, player]) => [id, startTrial(room.kind, player.run)]));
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
      for (const [id, player] of this.players) room.answers[id] = deal(player.run, room.kind, 0);
    }
    const acknowledgments = room.ack;
    const settled = acknowledgments && ids.every(id => acknowledgments.includes(id));
    if (!timedOut && !settled && (room.resolved || !ids.every(id => room.answers[id]))) return false;

    const enter = ids.filter(id => room.answers[id] === 'Enter').length > ids.length / 2;
    if (room.kind === 27 && !room.resolved) {
      for (const [id, player] of this.players) room.answers[id] = enter ? deal(player.run, room.kind, 0) : 'Vote declined';
      room.resolved = true;
      this.deadline = 2500;
      this.publish();
    } else if (room.kind === 2 && enter) {
      this.openFloor(this.floor, true, true);
    } else if (!room.voting && !room.resolved && ids.some(id => room.answers[id] && room.answers[id] !== 'Skip')) {
      room.resolved = true;
      if (Object.values(room.answers).some(answer => typeof answer === 'object')) room.ack = [];
      this.deadline = room.ack ? 15000 : 4500;
      this.publish();
    } else {
      this.transition('shrine_resolved', { kind: room.kind, timedOut });
      this.progress();
      this.openFloor(this.floor + 1);
    }
    return true;
  }

  private stepCombat(combat: Combat, dt: number) {
    const before = combat.time;
    const next = combat.step(dt);
    if (next === 'cleared' || (next === 'playing' && Math.floor(before / 2000) !== Math.floor(combat.time / 2000))) {
      this.progress();
    }
    if (next === 'defeated' || next === 'won') this.finish(next);
    if (next !== 'cleared') return;

    this.transition('floor_cleared', { ambush: this.ambush });
    if (combat.mini) {
      this.openShop(true);
      return;
    }
    this.phase = 'cleared';
    if (this.ambush) {
      this.shrine = {
        kind: 2, voting: false, resolved: true, ack: [], options: {},
        answers: Object.fromEntries([...this.players].map(([id, player]) => [id, grant(player.run)])),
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
    for (const player of this.connected()) {
      const input = player.input;
      if (player.run.hp <= 0 || !input || combat.time - input.at > 250) continue;
      combat.movePlayer(player, input, dt);
      if (!touchesStairs(player)) continue;
      if (this.entrance >= 0) this.openShrine(this.entrance);
      else this.openFloor(this.floor + 1);
      return true;
    }
    return false;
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
      costs: Object.fromEntries([...this.players].map(([id, player]) => [id, offering(player.run, kind)])),
      options: Object.fromEntries([...this.players].map(([id, player]) => [id, choices(player.run, kind)])),
    };
    this.deadline = voting ? 12000 : category(kind) === 2 && !trial(kind) ? 3000 : 30000;
    this.transition('shrine_opened', { kind });
    this.publish();
  }

  private advanceEndless() {
    const team = this.connected();
    if (!team.length) return;
    if (team.every(p => p.ready)) this.openFloor(MAX_FLOOR + 1);
    else this.publish();
  }

  private finish(phase: 'won' | 'defeated') {
    if (this.floor) this.progress(phase === 'won' ? 'won' : 'lost');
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
    return {
      diagnosticsId: this.diagnosticsId,
      shrine: this.shrine,
      introMs: this.introMs,
      phase: this.phase,
      host: this.host,
      floor: this.floor,
      endlessReady: this.phase === 'won' ? [...this.players].filter(([,p]) => p.ready).map(([id]) => id) : undefined,
      revision: this.revision,
      players: Object.fromEntries(
        [...this.players].map(([id, player]) => [
          id,
          {
            ...fighterView(player, player.name, combat?.time ?? 0),
            connected:player.connected,
            slot: player.slot,
            lobbyStatus: this.phase !== 'lobby' ? undefined : !player.connected ? 'offline' : player.ready ? 'ready' : 'choosing',
            score: terminal
              ? {
                  taken:player.run.taken, earned:player.run.earned,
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
          },
        ]),
      ),
      entities: combat?.entities() ?? [],
      ambush: this.ambush,
      waveSeconds: combat?.waveSeconds,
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

  private publishShop(clients: readonly Client[] = this.clients) {
    if (this.phase !== 'shop') return;
    const team = this.connected().map((player) => ({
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
      const { sold, ...stock } = player.shop;
      const view: ShopView = {
        revision: player.shopRevision,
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
  }
}
