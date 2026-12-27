import { shopCue } from '../frontend/src/game/audio/mix';
import { choices, deal, grant, inDoor, secretAt } from '../frontend/src/game/secrets';
import { Room, type Client } from 'colyseus';
import { COMBAT_STEP, Combat, createFighter, returnTeammate, fighterView, moveSpeed, touchesStairs, type Fighter, type MoveCommand, type MoveInput } from '../frontend/src/game/combat';
import { shopBefore, MAX_FLOOR } from '../frontend/src/game/data/floors';
import { finalBoss, minibossAt } from '../frontend/src/game/data/minibosses';
import { rollStock, type Stock } from '../frontend/src/game/data/stock';
import { applyShopAction, type ShopAction } from '../frontend/src/game/data/shopActions';
import { createRun, healPlayer, heroes } from '../frontend/src/game/run';
import type { CampaignState, ShopView } from '../frontend/src/game/campaign';

type Player = Fighter & { name: string; ready: boolean; shop?: Stock; shopRevision: number; ack: number; moves?: MoveCommand[] };

function readMove(input: MoveInput | undefined): MoveInput | undefined {
  if (!input || ![input.x, input.y, input.aim].every(Number.isFinite) || typeof input.fire !== 'boolean') return;
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  return { x: clamp(input.x), y: clamp(input.y), aim: input.aim % (2 * Math.PI), fire: input.fire };
}

export class CoopRoom extends Room {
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

  private loot?: Record<string, string>;
  private entrance = -1;
  private shrine?: CampaignState['shrine'];
  private deadline = 0;
  private ambush = false;
  private introMs = 0;

  onCreate() {
    this.onMessage('shrine', (client, msg) => {
      const room = this.shrine,
        p = this.players.get(client.sessionId);
      if (
        !room ||
        !p?.connected ||
        msg?.revision !== this.revision ||
        msg.voting !== room.voting ||
        room.answers[client.sessionId] ||
        !Number.isInteger(msg.index)
      )
        return;
      const i = msg.index;
      const result = i === -1 ? 'Skip' : room.voting ? (i === 0 ? 'Enter' : '') : deal(p.run, room.kind, i);
      if (result) room.answers[client.sessionId] = result;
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
      if (move) player.input = { ...move, at };
    });
    this.onMessage('moves', (client, packet) => {
      const player = this.players.get(client.sessionId);
      if (
        !player?.connected ||
        !this.acceptsMovement(packet?.revision) ||
        !Array.isArray(packet.commands) ||
        !packet.commands.length ||
        packet.commands.length > 6
      )
        return;
      for (const command of packet.commands) {
        const move = readMove(command);
        const last = player.moves?.at(-1)?.seq ?? player.ack;
        if (!move || !Number.isSafeInteger(command.seq) || command.seq <= last) continue;
        const queue = (player.moves ??= []);
        // A delayed burst may lose old input, but it cannot buy extra server ticks.
        if (queue.length === 12) queue.shift();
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
      if (!stock) return;
      client.send('shopCue', shopCue(action.type,stock.reward));
      player.shop = stock;
      player.shopRevision++;
      if (action.type === 'ready' || (stock.reward && action.type === 'buy')) player.ready = true;
      this.publishShop();
      this.advanceShop();
    });
    this.setSimulationInterval((dt) => {
      this.elapsed += Math.min(dt, 100);
      while (this.elapsed >= COMBAT_STEP) {
        this.step(COMBAT_STEP);
        this.elapsed -= COMBAT_STEP;
      }
    }, COMBAT_STEP);
  }

  onJoin(client: Client) {
    if (this.phase !== 'lobby') {
      client.leave(4000, 'Run already started');
      return;
    }
    if (!this.host) this.host = client.sessionId;
    const slots = new Set([...this.players.values()].map((player) => player.name));
    const name = ['P1', 'P2', 'P3', 'P4'].find((slot) => !slots.has(slot))!;
    this.players.set(client.sessionId, {
      name,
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
      bandage: 4000,
      renew: 0,
      healTicks: 0,
    });
    this.publish();
  }

  onDrop(client: Client) {
    const player = this.players.get(client.sessionId);
    if (!player || this.terminal()) return;
    player.connected = false;
    if (this.phase === 'lobby') player.ready = false;
    player.input = undefined;
    if (player.moves) player.moves.length = 0;
    this.allowReconnection(client, 30);
    this.publish();
    this.publishShop();
    this.advanceShop();
  }

  onReconnect(client: Client) {
    const player = this.players.get(client.sessionId);
    if (player) {
      player.connected = true;
      this.host ||= client.sessionId;
    }
    this.publish();
    this.publishShop();
  }

  onLeave(client: Client) {
    this.players.delete(client.sessionId);
    if (this.terminal()) return;
    if (client.sessionId === this.host) {
      // Map order is join order. If all seats are reserved, the first reconnect takes over.
      this.host = [...this.players].find(([, player]) => player.connected)?.[0] ?? '';
    }
    this.publish();
    this.publishShop();
    this.advanceShop();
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
    this.loot = undefined;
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
      if (this.deadline <= 0 || ids.every((id) => room.answers[id])) {
        const enter = ids.filter((id) => room.answers[id] === 'Enter').length > ids.length / 2;
        if (room.voting && enter) {
          if (room.kind === 2) {
            this.openFloor(this.floor, true, true);
            return;
          }
          room.voting = false;
          room.answers = {};
          this.deadline = 30000;
        } else {
          this.progress();
          this.openFloor(this.floor + 1);
          return;
        }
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
        if (minibossAt(this.floor)) this.openShop(true);
        else {
          this.phase = 'cleared';
          if (this.ambush) {
            this.loot = Object.fromEntries([...this.players].map(([id, p]) => [id, grant(p.run)]));
            this.progress();
          } else this.entrance = secretAt(this.roomId, this.floor);
          this.publish();
        }
      }
    } else if (this.phase === 'cleared') {
      combat.time += dt;
      for (const p of this.connected()) {
        const input = p.input;
        if (p.run.hp <= 0 || !input || combat.time - input.at > 250) continue;
        combat.movePlayer(p, input, dt);
        if (this.entrance >= 0 && inDoor(p)) {
          const kind = this.entrance;
          this.entrance = -1;
          this.shrine = {
            kind,
            voting: true,
            answers: {},
            options: Object.fromEntries([...this.players].map(([id, player]) => [id, choices(player.run, kind)])),
          };
          this.deadline = 12000;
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
      loot: this.loot,
      entrance: this.entrance,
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
