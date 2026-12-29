import type Phaser from 'phaser';
import { resolution } from '../display';
import { heroTexture } from '../run';
import { rooms } from '../secrets';
import type { Trial } from '../trials';
import { label, gold } from './style';
import { playSfx } from '../audio/sfx';

export function trialView(s: Phaser.Scene, t: Trial, send: (x: number, y: number, fire: boolean) => void) {
  const root = s.add.container(0, 0).setDepth(95).setScrollFactor(0);
  const g = s.add.graphics();
  const gallery = t.k === 30;
  const touch = [8, 31].includes(t.k);
  const color = t.k < 18 ? 0xff5677 : 0xffcf62;
  const bg = s.add.rectangle(240, 135, 480, 270, 0x110e21).setScrollFactor(0).setInteractive();
  const status = label(s, 240, 16, '', 11, gold);
  const intro = label(s, 240, 130, '', 11);
  const hero = s.add.image(0, 0, heroTexture(t.hero)).setScale(1.6).setVisible(!touch);
  const gun = gallery ? s.add.image(0, 0, 'gun').setScale(1.4) : undefined;
  const clone = s.add
    .image(0, 0, heroTexture(t.hero))
    .setTint(0xaa55ff)
    .setScale(1.8)
    .setVisible(t.k === 16);
  root.add([
    bg,
    g,
    hero,
    ...(gun ? [gun] : []),
    clone,
    status,
    intro,
    label(
      s,
      240,
      255,
      gallery ? 'Hold to fire • Drag to aim • Lead the target for bonus gold' : touch
        ? 'Tap the moving target'
        : t.k === 28
          ? 'Drag or move to collect coins'
          : 'WASD or drag • Auto-fire • Each hit costs 4% HP • Max 5 hits',
      10,
    ),
  ]);
  const point = (p: Phaser.Input.Pointer, fire: boolean) => send(p.x / resolution, p.y / resolution, fire);
  let trigger: Phaser.Input.Pointer | undefined;
  bg.on('pointerdown', (p: Phaser.Input.Pointer) => {
    trigger = p;
    point(p, true);
  });
  let last = 0;
  bg.on('pointermove', (p: Phaser.Input.Pointer) => {
    if (!gallery && !touch && s.time.now - last >= 32) {
      point(p, false);
      last = s.time.now;
    }
  });
  const keys = s.input.keyboard?.addKeys('W,A,S,D') as Record<string, Phaser.Input.Keyboard.Key> | undefined;
  let lastShot = 0;
  let hits = 0,
    score = 0;
  function draw(v: Trial) {
    if (!root.active) return;
    if (gallery && trigger?.isDown && s.time.now - last >= 70) {
      point(trigger, true);
      last = s.time.now;
    }
    if (!gallery && !touch && keys) {
      const x = Number(keys.D.isDown) - Number(keys.A.isDown);
      const y = Number(keys.S.isDown) - Number(keys.W.isDown);
      if (x || y) send(v.player.x + 14 * x, v.player.y + 14 * y, false);
    }
    if (v.hits > hits) playSfx(s, 'hurt');
    if (v.score > score) playSfx(s, 'clear', 0.1);
    hits = v.hits;
    score = v.score;
    const i = v.inset;
    g.clear()
      .fillStyle(0x241c34)
      .fillRect(10 + 2 * i, 40 + i, 460 - 4 * i, 192 - 2 * i);
    for (let x = 16; x < 470; x += 16)
      for (let y = 48; y < 232; y += 16) g.fillStyle(0x625681, 0.3).fillRect(x, y, 2, 2);
    g.lineStyle(2, color, 0.8).strokeRect(10 + 2 * i, 40 + i, 460 - 4 * i, 192 - 2 * i);
    const stat = gallery ? 'Hits ' + score + '  Misses ' + v.misses : touch || v.k === 28 ? 'Score ' + score : v.k === 16 ? 'Shadow ' + v.hp + ' HP' : 'Hits ' + hits + '/5';
    status.setText(rooms[v.k] + '   ' + Math.ceil((v.duration - Math.max(0, v.tick)) / 20) + 's   ' + stat);
    intro.setText(v.tick < 0 ? 'Get ready  ' + Math.ceil(-v.tick / 20) : '');
    hero.setPosition(v.player.x, v.player.y).setAlpha(v.immune > v.tick && v.tick > 0 ? 0.45 : 1);
    const { x, y } = v.target;
    clone.setPosition(x, y);
    if (gun) {
      const angle = Math.atan2(Math.min(-1, v.aim.y - v.player.y), v.aim.x - v.player.x);
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const grip = v.tick < v.next - v.rate + 2 && v.next ? 6 : 10;
      hero.setFlipX(dx < 0);
      gun.setPosition(v.player.x + dx * grip, v.player.y + dy * grip).setRotation(angle).setFlipY(dx < 0);
      if (v.next > lastShot) playSfx(s, 'rifle', .28);
      lastShot = v.next;
      for (let lane = 0; lane < 3; lane++) {
        const y = 69 + lane * 40;
        g.fillStyle(0x110e21).fillRect(20, y - 3, 440, 7)
          .fillStyle(0x736086).fillRect(20, y - 3, 440, 2);
      }
      for (let d = 30; d < 85; d += 10)
        g.fillStyle(0xffdc84, .55).fillRect(v.player.x + dx * d, v.player.y + dy * d, 2, 2);
    }
    if ((touch || gallery) && v.tick >= 0) {
      g.fillStyle(0xff526d)
        .fillCircle(x, y, 21)
        .fillStyle(0xfff4cd)
        .fillCircle(x, y, 15)
        .fillStyle(0xe24961)
        .fillCircle(x, y, 8);
      if (v.k !== 30)
        g.fillStyle(0x8ad653)
          .fillRect(x - 11, y - 9, 22, 18)
          .fillRect(x - 17, y - 9, 34, 7)
          .fillStyle(0x201932)
          .fillRect(x - 8, y - 3, 5, 4)
          .fillRect(x + 3, y - 3, 5, 4)
          .fillRect(x - 3, y + 5, 6, 2);
    }
    for (const e of v.tokens) {
      const { x, y } = e;
      if (e.type === 'blast')
        g.lineStyle(2, 0xff5666)
          .strokeCircle(x, y, 37)
          .fillStyle(0xff512b, e.age >= 22 ? 0.95 : 0.35)
          .fillCircle(x, y, Math.min(37, e.age * 1.7));
      else if (e.type === 'coin')
        g.fillStyle(0xffac35)
          .fillRect(x - 5, y - 6, 10, 12)
          .fillStyle(0xfff991)
          .fillRect(x - 3, y - 5, 4, 8);
      else if (e.type === 'chest')
        g.fillStyle(0xbb5345)
          .fillRect(x - 10, y - 8, 20, 16)
          .fillStyle(0xffcd49)
          .fillRect(x - 10, y - 2, 20, 4)
          .fillStyle(0xffffff)
          .fillRect(x - 6, y, 3, 6)
          .fillRect(x + 3, y, 3, 6);
      else if (e.type === 'bug')
        g.fillStyle(0xe466ff)
          .fillRect(x - 4, y - 4, 8, 8)
          .fillRect(x - 7, y - 2, 14, 3);
      else if (e.type === 'bolt')
        g.fillStyle(0xf477ff)
          .fillCircle(x, y, v.mods.includes('wide') ? 7 : 4)
          .fillStyle(0xffffff)
          .fillCircle(x, y, 2);
      else if (gallery) g.lineStyle(3, 0xffb135).lineBetween(x, y, x - e.dx * .55, y - e.dy * .55)
        .fillStyle(0xfff9ce).fillCircle(x, y, 3);
      else g.fillStyle(0xffed8c).fillRect(x - 2, y - 2, 5, 5);
    }
  }
  draw(t);
  return { root, draw };
}
