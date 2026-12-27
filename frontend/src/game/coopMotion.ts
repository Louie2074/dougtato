import type { PlayerView, Position } from './campaign';
import { COMBAT_STEP, movePosition, type MoveCommand, type MoveInput } from './combat';

export class CoopMotion {
  private drift = { x: 0, y: 0 };
  private pending: MoveCommand[] = [];
  private batch: MoveCommand[] = [];
  private elapsed = 0;
  private seq = 0;
  private position?: Position;
  private offset = { x: 0, y: 0 };

  reset() {
    this.pending = [];
    this.batch = [];
    this.elapsed = 0;
    this.position = undefined;
    this.offset = { x: 0, y: 0 };
  }

  reconcile(player: PlayerView) {
    const { x, y, movement, down } = player;
    if (!movement || down) return this.reset();
    this.pending = this.pending.filter(command => command.seq > movement.ack);
    this.drift = movement.drift ? { ...movement.drift } : { x: 0, y: 0 };
    const corrected = { x, y };
    if (!movement.dashing) {
      for (const command of this.pending) movePosition(corrected, command, movement.speed, COMBAT_STEP, movement.ground, this.drift, movement.top);
    }
    if (this.position && !movement.dashing) {
      const dx = this.position.x + this.offset.x - corrected.x;
      const dy = this.position.y + this.offset.y - corrected.y;
      this.offset = Math.hypot(dx, dy) < 24 ? { x: dx, y: dy } : { x: 0, y: 0 };
    } else this.offset = { x: 0, y: 0 };
    this.position = corrected;
  }

  advance(player: PlayerView, input: MoveInput, delta: number,
    onStep?: (command: MoveCommand, pose: Position) => void) {
    const movement = player.movement;
    if (!movement || player.down) return;
    this.position ??= { x: player.x, y: player.y };
    this.elapsed += Math.min(delta, 100);
    const decay = Math.exp(-delta / 60);
    this.offset.x *= decay;
    this.offset.y *= decay;
    while (this.elapsed + 1e-6 >= COMBAT_STEP) {
      this.elapsed -= COMBAT_STEP;
      const command = { ...input, seq: ++this.seq };
      this.batch.push(command);
      this.pending.push(command);
      if (!movement.dashing) movePosition(this.position, command, movement.speed, COMBAT_STEP, movement.ground, this.drift, movement.top);
      if (onStep) onStep(command, this.pose(player));
    }
    // shortcut: cap replay at 500 ms, revisit if sustained connections need a larger window.
    if (this.pending.length > 30) {
      this.pending.splice(0, this.pending.length - 30);
      this.reconcile(player);
    }
    if (this.batch.length < 2) return;
    return this.batch.splice(0, 6);
  }

  pose(player: PlayerView): Position {
    return this.position ? { x: this.position.x + this.offset.x, y: this.position.y + this.offset.y } : player;
  }
}

export function interpolatePosition<T extends Position>(from: Position | undefined, to: T, progress: number): T {
  if (!from || Math.hypot(to.x - from.x, to.y - from.y) > 48) return to;
  return { ...to, x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
}
