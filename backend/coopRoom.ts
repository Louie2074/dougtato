import { Room, Client } from 'colyseus';

type Player = { x: number; y: number; hp: number; down: boolean; name: string };
type Enemy = { x: number; y: number; hp: number };
type State = { phase: 'lobby' | 'playing' | 'cleared' | 'defeated'; host: string; players: Record<string, Player>; enemies: Enemy[] };
const W = 480, H = 270;

export class CoopRoom extends Room {
  maxClients = 4;
  seatReservationTimeout = 30;
  state: State = { phase: 'lobby', host: '', players: {}, enemies: [] };
  private input = new Map<string, { x: number; y: number; aim: number; fire: boolean; at: number }>();
  private inputAt = new Map<string, number>();

  onCreate() {
    this.setState({ phase: 'lobby', host: '', players: {}, enemies: [] });
    this.onMessage('snapshot', (client) => client.send('snapshot', this.state));
    this.onMessage('start', (client) => {
      if (client.sessionId !== this.state.host || this.state.phase !== 'lobby' || this.clients.length < 2) return;
      this.state.phase = 'playing';
      void this.lock();
      for (const [i, player] of Object.values(this.state.players).entries()) {
        player.x = 100 + i * 70;
        player.y = 130;
      }
      this.state.enemies = Array.from({ length: 6 }, (_, i) => ({ x: 120 + (i % 3) * 110, y: 55 + Math.floor(i / 3) * 130, hp: 18 }));
      this.broadcast('snapshot', this.state);
      this.setSimulationInterval((dt) => this.step(dt), 33);
    });
    this.onMessage('input', (client, raw) => {
      if (this.state.phase !== 'playing' || !this.state.players[client.sessionId]) return;
      if (Date.now() - (this.inputAt.get(client.sessionId) ?? 0) < 40) return;
      const { x, y, aim, fire } = raw ?? {};
      if (![x, y, aim].every(Number.isFinite) || typeof fire !== 'boolean') return;
      this.inputAt.set(client.sessionId, Date.now());
      this.input.set(client.sessionId, { x: Math.max(-1, Math.min(1, x)), y: Math.max(-1, Math.min(1, y)), aim, fire, at: Date.now() });
    });
  }
  onJoin(client: Client) {
    if (this.state.phase !== 'lobby') { client.leave(4000, 'Run already started'); return; }
    if (!this.state.host) this.state.host = client.sessionId;
    this.state.players[client.sessionId] = { x: 0, y: 0, hp: 40, down: false, name: `P${this.clients.length}` };
    this.broadcast('snapshot', this.state);
  }
  onDrop(client: Client) {
    this.input.delete(client.sessionId);
    this.allowReconnection(client, 30);
  }

  onLeave(client: Client) {
    delete this.state.players[client.sessionId]; this.input.delete(client.sessionId); this.inputAt.delete(client.sessionId);
    if (this.state.host === client.sessionId) this.state.host = this.clients[0]?.sessionId ?? '';
    this.broadcast('snapshot', this.state);
    if (this.state.phase === 'playing' && !Object.keys(this.state.players).length) void this.disconnect();
  }
  private step(dt: number) {
    if (this.state.phase !== 'playing') return;
    const seconds = Math.min(dt, 100) / 1000;
    for (const [id, p] of Object.entries(this.state.players)) {
      if (p.down) continue;
      const saved = this.input.get(id);
      const i = saved && Date.now() - saved.at < 250 ? saved : { x: 0, y: 0, aim: 0, fire: false, at: 0 };
      const mag = Math.hypot(i.x, i.y) || 1;
      p.x = Math.max(12, Math.min(W - 12, p.x + i.x / mag * 78 * seconds));
      p.y = Math.max(24, Math.min(H - 12, p.y + i.y / mag * 78 * seconds));
      if (i.fire && this.state.enemies.length) {
        let target = this.state.enemies[0], best = Infinity;
        for (const e of this.state.enemies) { const d = Math.abs(Math.atan2(e.y-p.y,e.x-p.x)-i.aim); if(d<best){best=d;target=e;} }
        const dx=target.x-p.x,dy=target.y-p.y; const along=dx*Math.cos(i.aim)+dy*Math.sin(i.aim); const across=Math.abs(dx*Math.sin(i.aim)-dy*Math.cos(i.aim));
        if (along > 0 && along < 220 && across < 7) target.hp -= 10;
      }
    }
    for (const e of this.state.enemies) {
      const living = Object.values(this.state.players).filter(p => !p.down);
      if (!living.length) break;
      const p = living.reduce((a,b) => Math.hypot(a.x-e.x,a.y-e.y) < Math.hypot(b.x-e.x,b.y-e.y) ? a : b);
      const dx=p.x-e.x, dy=p.y-e.y, d=Math.hypot(dx,dy)||1;
      if (d < 9) { p.hp -= 8 * seconds; if (p.hp <= 0) { p.hp=0; p.down=true; } }
      else { e.x += dx/d*28*seconds; e.y += dy/d*28*seconds; }
    }
    this.state.enemies = this.state.enemies.filter(e => e.hp > 0);
    if (!Object.values(this.state.players).some(p => !p.down)) this.state.phase='defeated';
    else if (!this.state.enemies.length) this.state.phase='cleared';
    if (this.state.phase !== 'playing') this.setSimulationInterval();
    this.broadcast('snapshot', this.state);
  }
}
