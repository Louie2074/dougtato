import { textStyle } from '../display';
import { drawPatch } from './terrain';
import { enemyTexture } from '../art/enemies';
import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import type { CombatEffect, EntityView, PlayerView } from '../campaign';
import { heroTexture } from '../run';

type Shape = Phaser.GameObjects.Image | Phaser.GameObjects.Arc | Phaser.GameObjects.Graphics;

export function createCombatView(scene: Phaser.Scene, floor: () => number, localId = 'solo') {
  const walks = new Map<string, { x: number; y: number; distance: number; lastMove: number }>();

  function stride(id: string, player: PlayerView) {
    const { x, y } = player;
    const now = scene.time.now;
    const walk = walks.get(id) ?? { x, y, distance: 0, lastMove: now };
    const delta = Math.hypot(x - walk.x, y - walk.y);
    // Ignore teleports and allow a brief gap between network snapshots.
    if (player.down || delta > 24 || now - walk.lastMove > 110) {
      walk.distance = 0;
    } else if (delta > 0) {
      const before = walk.distance;
      walk.distance = (before + delta) % 36;
      if (id === localId && Math.floor(before / 18) !== Math.floor((before + delta) / 18)) {
        playSfx(scene, 'step', 0.08);
      }
    }
    if (delta > 0) walk.lastMove = now;
    walk.x = x;
    walk.y = y;
    walks.set(id, walk);
    const lift = walk.distance % 18 >= 8;
    const foot = walk.distance < 18 ? '-left' : '-right';
    return { key: heroTexture(player.hero) + (lift ? foot : ''), y: y - Number(lift) };
  }

  const views = new Map<string, Shape>();
  const trail = scene.add.graphics().setDepth(6);
  const warning = scene.add.graphics().setDepth(17);
  const sparks = scene.add.particles(0, 0, 'bullet', {
    emitting: false, maxAliveParticles: 120, speed: { min: 28, max: 85 },
    lifespan: 320, scale: { start: 0.9, end: 0 }, gravityY: 110, tint: [0xff7445, 0xffce51, 0xfff2bf],
  }).setDepth(16);
  if (!scene.anims.exists('boom')) {
    scene.anims.create({
      key: 'boom', frames: scene.anims.generateFrameNumbers('boom', { start: 0, end: 3 }),
      frameRate: 14, repeat: 0,
    });
  }
  let lastEffect = -1;

  function animate(effect: CombatEffect) {
    if (effect.id <= lastEffect) return;
    lastEffect = effect.id;
    const { x, y, kind, color, radius, text, to } = effect;
    if (kind === 'kill') sparks.explode(9, x, y);
    if (kind === 'blast') {
      const blast = scene.add.sprite(x, y, 'boom').setDepth(15).setScale(1.5);
      blast.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => blast.destroy()).play('boom');
    }
    if (to && kind === 'kill') {
      const coin = scene.add.circle(x, y, 3, 0xffc42b).setStrokeStyle(1, 0xfff4a5).setDepth(16);
      scene.tweens.add({ targets: coin, x: to.x, y: to.y, scale: 0.35, duration: 350,
        ease: 'Quad.in', onComplete: () => coin.destroy() });
    }
    if (to && kind === 'chain') {
      const line = scene.add.graphics().setDepth(14).lineStyle(2, color ?? 0x9fafff, 0.9).lineBetween(x, y, to.x, to.y);
      scene.time.delayedCall(140, () => line.destroy());
    }
    if (radius) {
      const ring = scene.add.circle(x, y, radius, color ?? 0xff7445, 0.16)
        .setStrokeStyle(1, color ?? 0xff7445).setDepth(14);
      scene.tweens.add({ targets: ring, alpha: 0, duration: kind === 'revive' ? 700 : 240,
        onComplete: () => ring.destroy() });
    }
    if (text) {
      const caption = scene.add.text(x, y + (kind === 'kill' ? 11 : -8), text, {
        ...textStyle, fontSize: kind === 'revive' ? '12px' : '8px',
        color: '#' + (color ?? 0xffdb86).toString(16).padStart(6, '0'),
      }).setOrigin(0.5).setDepth(17);
      scene.tweens.add({ targets: caption, y: caption.y - 17, alpha: 0, duration: 620,
        onComplete: () => caption.destroy() });
    }
  }

  function renderEntity(id: string, entity: Omit<EntityView, 'id'>) {
    const hostile = entity.key === 'ebullet' || entity.key === 'stinger';
    let view = views.get(id);
    if (!view) {
      view = entity.terrain ? scene.add.graphics().setDepth(1)
        : entity.key === 'hazard' ? scene.add.circle(0, 0, entity.radius!, entity.tint).setDepth(2)
        : entity.key === 'charge' || entity.key === 'trail' ? scene.add.graphics().setDepth(3)
          : scene.add.image(0, 0, enemyTexture(scene, floor(), entity.key)).setDepth(hostile ? 18 : id[0] === 'p' ? 10 : id[0] === 'g' ? 11 : 8);
      views.set(id, view);
    }
    view.setPosition(entity.x, entity.y);
    if (view instanceof Phaser.GameObjects.Graphics) {
      const angle = entity.angle ?? 0;
      if (entity.terrain) {
        const frame = entity.terrain === 'ice' ? 'ice' : entity.state + String(Math.floor(entity.phase! * 20));
        view.setAlpha(entity.alpha ?? 1);
        if (view.name !== frame) {
          drawPatch(view, entity);
          view.name = frame;
        }
        return;
      }
      const flame = entity.key === 'trail';
      const length = flame ? entity.scale : 122;
      view.clear().lineStyle(flame ? 12 : 4, flame ? 0xff7842 : 0xff5349, 0.65)
        .lineBetween(0, 0, Math.cos(angle) * length, Math.sin(angle) * length);
    } else if (view instanceof Phaser.GameObjects.Image) {
      if (id[0] === 'p' && view.texture.key !== entity.key) view.setTexture(entity.key);
      view.setFlipY(entity.key === 'gun' && Math.cos(entity.angle ?? 0) < 0);
      view.setRotation(entity.angle ?? 0).setScale(entity.scale).setTint(entity.tint ?? 0xffffff)
        .setFlipX(entity.flip ?? false).setAlpha(entity.alpha ?? 1);
    } else {
      view.setAlpha(entity.alpha ?? 1);
    }
    if (hostile) {
      const { x, y, angle = 0 } = entity;
      const color = entity.key === 'stinger' ? 0xffbf33 : 0xff305d;
      warning.fillStyle(color, 0.28).fillCircle(x, y, 7);
      for (const [width, alpha, length] of [[5, 0.45, 14], [2, 1, 10]]) {
        warning.lineStyle(width, color, alpha).lineBetween(x, y, x - Math.cos(angle) * length, y - Math.sin(angle) * length);
      }
    }
    if (entity.key === 'bullet' && entity.speed) {
      const angle = entity.angle ?? 0, color = entity.trailColor ?? 0xffd672;
      for (const [width, alpha, length] of [[2, 0.38, 0.065], [1, 0.95, 0.035]]) {
        trail.lineStyle(width, color, alpha).lineBetween(entity.x, entity.y,
          entity.x - Math.cos(angle) * entity.speed * length, entity.y - Math.sin(angle) * entity.speed * length);
      }
    }
  }

  function play(sounds: readonly string[] = [], effects: readonly CombatEffect[] = []) {
    for (const sound of sounds) playSfx(scene, sound, 0.24);
    for (const effect of effects) animate(effect);
  }

  return {
    play,
    render(players: Record<string, PlayerView>, entities: EntityView[], cleared: boolean,
      sounds: readonly string[] = [], effects: readonly CombatEffect[] = []) {
      const entries: [string, Omit<EntityView, 'id'>][] = entities.map(entity => ['e' + entity.id, entity]);
      for (const [id, player] of Object.entries(players)) {
        const pose = stride(id, player);
        entries.push(['p' + id, { ...player, ...pose, scale: 1.6, flip: Math.cos(player.aim) < 0,
          tint: player.down ? 0x646077 : player.hurt ? 0xff6666 : 0xffffff,
          alpha: player.down ? 0.55 : 1 }]);
        if (!player.down) entries.push(['g' + id, { ...player, y: pose.y, key: 'gun', angle: player.aim, scale: 1 }]);
      }
      if (cleared) entries.push(['stairs', { x: 240, y: 155, key: 'stairs', scale: 1 }]);
      const present = new Set(entries.map(([id]) => id));
      for (const [id, view] of views) if (!present.has(id)) { view.destroy(); views.delete(id); }
      trail.clear();
      warning.clear();
      for (const [id, entry] of entries) renderEntity(id, entry);
      play(sounds, effects);
    },
    clear() {
      for (const view of views.values()) view.destroy();
      views.clear();
      walks.clear();
      trail.clear();
      warning.clear();
      sparks.killAll();
      lastEffect = -1;
    },
  };
}
