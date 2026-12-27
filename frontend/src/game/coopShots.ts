import type { EntityView, PlayerView, Position, RifleView } from './campaign';
import { COMBAT_STEP, RIFLE_MUZZLE, type MoveCommand } from './combat';

const FADE_MS = 65;
type Preview = {
  x: number; y: number; angle: number; speed: number; scale: number; trailColor: number;
  seq: number; created: number; fadeAt: number;
};

export class CoopShots {
  private previews = new Map<number, Preview>();
  private nextShot?: number;

  reset() {
    this.previews.clear();
    this.nextShot = undefined;
  }

  has(volley: number) {
    return this.previews.has(volley);
  }

  predict(rifle: RifleView, command: MoveCommand, pose: Position, now: number) {
    this.nextShot ??= now + rifle.readyIn;
    if (!command.fire || now < this.nextShot) return;
    let volley = rifle.volley + 1;
    for (const [number, preview] of this.previews) {
      if (preview.fadeAt > now) volley = Math.max(volley, number + 1);
    }
    const { aim, seq } = command;
    const preview = {
      x: pose.x + Math.cos(aim) * RIFLE_MUZZLE, y: pose.y + Math.sin(aim) * RIFLE_MUZZLE,
      angle: aim, speed: rifle.speed, scale: rifle.scale, trailColor: rifle.color,
      // shortcut: expire unmatched visuals after 500 ms, revisit for sustained higher latency.
      seq, created: now, fadeAt: now + 500 - FADE_MS,
    };
    this.previews.set(volley, preview);
    const late = now - this.nextShot;
    this.nextShot = (late < COMBAT_STEP ? this.nextShot : now) + rifle.delay;
    return preview;
  }

  reconcile(player: PlayerView, previousVolley: number | undefined, entities: EntityView[],
    from: Map<number, EntityView>, now: number) {
    const rifle = player.rifle;
    if (!rifle || player.down) return this.reset();
    let adjust = rifle.volley !== (previousVolley ?? rifle.volley) && !this.has(rifle.volley);
    for (const entity of entities) {
      if (entity.shot?.owner !== player.name || from.has(entity.id)) continue;
      const volley = entity.shot.volley;
      const preview = this.previews.get(volley);
      if (preview && now < preview.fadeAt + FADE_MS) from.set(entity.id, this.project(volley, preview, now));
    }
    let pending = false;
    for (const [volley, preview] of this.previews) {
      if (volley <= rifle.volley) this.previews.delete(volley);
      else if (preview.seq <= (player.movement?.ack ?? 0)) {
        if (preview.fadeAt > now) adjust = true;
        preview.fadeAt = Math.min(now, preview.fadeAt);
      } else if (preview.fadeAt > now) pending = true;
    }
    if (this.nextShot === undefined || (!pending && (adjust || rifle.readyIn === 0))) this.nextShot = now + rifle.readyIn;
  }

  visible(now: number): EntityView[] {
    const bullets: EntityView[] = [];
    for (const [volley, preview] of this.previews) {
      const alpha = Math.min(1, 1 - (now - preview.fadeAt) / FADE_MS);
      if (alpha <= 0) this.previews.delete(volley);
      else bullets.push({ ...this.project(volley, preview, now), alpha });
    }
    return bullets;
  }

  private project(volley: number, preview: Preview, now: number): EntityView {
    const { x, y, angle, speed, scale, trailColor, created } = preview;
    const distance = speed * (now - created) / 1000;
    // Terrain and warning markers also use negative IDs near zero.
    return { id: Number.MIN_SAFE_INTEGER + volley, key: 'bullet', angle, speed, scale, trailColor,
      x: x + Math.cos(angle) * distance, y: y + Math.sin(angle) * distance };
  }
}
