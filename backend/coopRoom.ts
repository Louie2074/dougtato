import { shopCue } from '../frontend/src/game/audio/mix';
import {startTrial,stepTrial,finishTrial,steer} from '../frontend/src/game/trials';
import { trial, category, offering, remember, choices, deal, grant, secretAt } from '../frontend/src/game/secrets';
import { CloseCode, Room, type Client, type RoomException, type RoomMethodName } from 'colyseus';
import { randomUUID } from 'node:crypto';
import type { FriendLobby } from '../frontend/src/game/coopFriends';
import { authorizePlayer, type PlayerIdentity } from './playerAccess';
import { diagnosticId, invalidCommand, log, logError, registerRoom, tickSample, unregisterRoom } from './observability';
import { COMBAT_STEP, Combat, createFighter, returnTeammate, fighterView, moveSpeed, touchesStairs, type Fighter, type MoveCommand, type MoveInput } from '../frontend/src/game/combat';
import { shopBefore, MAX_FLOOR } from '../frontend/src/game/data/floors';
import { finalBoss, minibossAt } from '../frontend/src/game/data/minibosses';
import { rollStock, type Stock } from '../frontend/src/game/data/stock';
import { applyShopAction, type ShopAction } from '../frontend/src/game/data/shopActions';
import { createRun, healPlayer, heroes } from '../frontend/src/game/run';
import type { CampaignState, ShopView } from '../frontend/src/game/campaign';

type Player = Fighter & { name: string; slot: number; accountId?: string; ready: boolean; shop?: Stock; shopRevision: number; ack: number; moves?: MoveCommand[] };

function readMove(input: MoveInput | undefined): MoveInput | undefined {
  if (!input || ![input.x, input.y, input.aim].every(Number.isFinite) || typeof input.fire !== 'boolean') return;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return { x: clamp(input.x), y: clamp(input.y), aim: input.aim % (2 * Math.PI), fire: input.fire };
}

export class CoopRoom extends Room {
  private static readonly rooms = new Set<CoopRoom>();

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
  private reason?: string;
  private players = new Map<string, Player>();
  private combat?: Combat;
  private elapsed = 0;
  private snapshotElapsed = 0;

  private entrance = -1;
  private trialMs=0;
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
    this.onMessage('trial',(client,msg)=>{
      const t=this.shrine?.trials?.[client.sessionId];
      if(t && msg?.revision===this.revision && !this.shrine?.answers[client.sessionId])
        steer(t,msg.x,msg.y,msg.fire===true);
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
        !room || room.resolved || trial(room.kind) || category(room.kind)===2 ||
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
      this.sendShop(client);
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
      if (
        !player?.connected ||
        !this.acceptsMovement(packet?.revision)
      ) return;
      if (
        !Array.isArray(packet.commands) ||
        !packet.commands.length ||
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
      client.send('shopCue', shopCue(action.type,stock.reward));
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
      run: createRun(),
      x: 240,
      y: 135,
      aim: 0,
      connected: true,
      ready: false,
      rescued: false,
      shopRevision: 0,
      ack: 0,
      nextFire: 0,
      cooldown: [0, 0],
      dash: undefined,
      invuln: 0,
      guard: 0,
      sprint: 0,
      renew: 0,
      healTicks: 0,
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
    if (!player || this.terminal()) return;
    const reason = closeCode === CloseCode.SERVER_SHUTDOWN ? 'server_shutdown'
      : closeCode === CloseCode.CONSENTED ? 'voluntary' : player.connected ? 'connection_closed' : 'reconnect_expired';
    log('player_left', { ...this.logContext(), slot: player.slot + 1, closeCode, reason });
    if (client.sessionId === this.host) {
      // Map order is join order. If all seats are reserved, the first reconnect takes over.
      const next = [...this.players].find(([, candidate]) => candidate.connected);
      this.host = next?.[0] ?? '';
      if (next) log('host_transferred', { ...this.logContext(), previousHost: player.slot + 1, newHost: next[1].slot + 1, reason });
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
    return ['won', 'defeated', 'closed'].includes(this.phase);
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

  private progress(outcome?: 'won' | 'lost' | 'abandoned') {
    for (const client of this.clients) {
      const player = this.players.get(client.sessionId);
      if (player) client.send('progress', { run: player.run, party: this.players.size, outcome });
    }
  }

  private step(dt: number) {
    const combat = this.combat;
    if (!combat || this.terminal()) return;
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
      const room = this.shrine;
      this.deadline -= dt;
      const ids = [...this.players].filter(([, p]) => p.connected).map(([id]) => id);
      if(!room.resolved && trial(room.kind)){
        this.trialMs+=dt;
        if(!room.trials && this.trialMs>=3000){
          this.trialMs-=3000;
          room.trials=Object.fromEntries([...this.players].map(([id,p])=>[id,startTrial(room.kind,p.run)]));
        }
        if(room.trials) while(this.trialMs>=50){
          this.trialMs-=50;
          for(const [id,p] of this.players){
            const t=room.trials[id];
            if(t && !room.answers[id] && stepTrial(t))room.answers[id]=finishTrial(p.run,t);
          }
        }
      }
      if(!room.resolved && category(room.kind)===2 && !trial(room.kind) && this.deadline<=0)
        for(const [id,p] of this.players)room.answers[id]=deal(p.run,room.kind,0);
      if (this.deadline <= 0 || (room.ack && ids.every(id => room.ack!.includes(id))) || (!room.resolved && ids.every((id) => room.answers[id]))) {
        const enter = ids.filter((id) => room.answers[id] === 'Enter').length > ids.length / 2;
        if(room.kind===27 && !room.resolved){
          for(const [id,p] of this.players) room.answers[id]=enter?deal(p.run,27,0):'Vote declined';
          room.resolved=true;
          this.deadline=2500;
          this.publish();
          return;
        }
        if (room.kind===2 && enter) {
          this.openFloor(this.floor, true, true);
          return;
        }
        if (!room.voting && !room.resolved && ids.some(id => room.answers[id] && room.answers[id] !== 'Skip')) {
          room.resolved = true;
          if (Object.values(room.answers).some(answer => typeof answer === 'object')) room.ack = [];
          this.deadline = room.ack ? 15000 : 4500;
          this.publish();
          return;
        }
        this.transition('shrine_resolved', { kind: room.kind, timedOut: this.deadline <= 0 });
        this.progress();
        this.openFloor(this.floor + 1);
        return;
      }
    } else if (this.phase === 'playing') {
      const before = combat.time;
      const next = combat.step(dt);
      if (
        next === 'cleared' ||
        (next === 'playing' && Math.floor(before / 2000) !== Math.floor(combat.time / 2000))
      )
        this.progress();
      if (next === 'defeated' || next === 'won') this.finish(next);
      if (next === 'cleared') {
        this.transition('floor_cleared', { ambush: this.ambush });
        if (minibossAt(this.floor)) this.openShop(true);
        else {
          this.phase = 'cleared';
          if (this.ambush) {
            this.shrine = {
              kind: 2, voting: false, resolved: true, ack: [], options: {},
              answers: Object.fromEntries([...this.players].map(([id, p]) => [id, grant(p.run)])),
            };
            this.deadline = 15000;
            this.progress();
          } else this.entrance = secretAt(this.roomId, this.floor,[...this.players.values()].map(p=>p.run));
          this.publish();
        }
      }
    } else if (this.phase === 'cleared') {
      combat.time += dt;
      for (const p of this.connected()) {
        const input = p.input;
        if (p.run.hp <= 0 || !input || combat.time - input.at > 250) continue;
        combat.movePlayer(p, input, dt);
        if (this.entrance >= 0 && touchesStairs(p)) {
          const kind = this.entrance;
          this.entrance = -1;
          this.trialMs=0;
          for(const p of this.players.values()) remember(p.run,kind);
          this.shrine = {
            costs:Object.fromEntries([...this.players].map(([id,p])=>[id,offering(p.run,kind)])),
            kind,
            voting: kind === 2 || kind===27,
            answers: {},
            options: Object.fromEntries([...this.players].map(([id, player]) => [id, choices(player.run, kind)])),
          };
          this.deadline = this.shrine.voting ? 12000 : category(kind)===2 && !trial(kind)?3000:30000;
          this.transition('shrine_opened', { kind });
          this.publish();
          return;
        }
        if (touchesStairs(p)) {
          if (this.floor < MAX_FLOOR) this.openFloor(this.floor + 1);
          return;
        }
      }
    }
    this.snapshotElapsed += dt;
    if (this.snapshotElapsed >= 50 && (this.phase === 'playing' || this.phase === 'cleared')) {
      this.snapshotElapsed -= 50;
      this.publish();
    }
  }

  private finish(phase: 'closed' | 'won' | 'defeated', reason?: string) {
    if (this.floor) this.progress(phase === 'won' ? 'won' : phase === 'defeated' ? 'lost' : 'abandoned');
    this.phase = phase;
    this.transition('run_ended', { outcome: phase });
    this.reason = reason;
    this.revision++;
    this.combat = undefined;
    void this.lock();
    this.publish();
    this.setSimulationInterval();
    this.clock.setTimeout(() => void this.disconnect(), 5000);
  }

  private snapshot(): CampaignState {
    const combat = this.combat;
    const boss = combat?.boss;
    return {
      diagnosticsId: this.diagnosticsId,
      shrine: this.shrine,
      introMs: this.introMs,
      phase: this.phase,
      host: this.host,
      floor: this.floor,
      revision: this.revision,
      players: Object.fromEntries(
        [...this.players].map(([id, player]) => [
          id,
          {
            ...fighterView(player, player.name, combat?.time ?? 0),
            slot: player.slot,
            lobbyStatus: this.phase !== 'lobby' ? undefined : !player.connected ? 'offline' : player.ready ? 'ready' : 'choosing',
            score: this.terminal()
              ? {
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
      entities: this.combat?.entities() ?? [],
      ambush: this.ambush,
      waveSeconds: combat?.waveSeconds,
      boss: boss && {
        name: (minibossAt(this.floor) ?? finalBoss).name,
        hp: boss.hp,
        maxHp: boss.def.hp,
        color: (minibossAt(this.floor) ?? finalBoss).color,
      },
      reason: this.reason,
      sounds: this.combat ? [...this.combat.sounds] : [],
    };
  }

  private publish() {
    const snapshot = this.snapshot();
    snapshot.effects = this.combat?.drainEffects();
    this.broadcast('snapshot', snapshot);
    this.combat?.sounds.clear();
  }

  private sendShop(client: Client) {
    const player = this.players.get(client.sessionId);
    if (this.phase !== 'shop' || !player?.shop) return;
    const { sold, ...stock } = player.shop;
    const view: ShopView = {
      revision: player.shopRevision,
      floor: this.floor,
      run: player.run,
      stock,
      sold: stock.offers.flatMap((offer, i) => (sold.has(offer) ? [i] : [])),
      team: this.connected().map((p) => ({
        name: p.name,
        slot: p.slot,
        ready: p.ready,
        purchases: Object.values(p.run.purchases).reduce((total, n) => total + n, 0),
      })),
      ready: player.ready,
      waiting: this.connected().filter((p) => !p.ready).length,
    };
    client.send('shop', view);
  }

  private publishShop() {
    for (const client of this.clients) this.sendShop(client);
  }
}
