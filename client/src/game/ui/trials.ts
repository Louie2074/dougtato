import { weaponKey, weaponOf } from '../data/weapons';
import { enemyTexture } from '../art/enemies';
import Phaser from 'phaser';
import { paintArena } from '../art/arena';
import { paintTerrace } from '../art/terraces';
import { mapForFloor } from '../data/maps';
import { resolution } from '../display';
import { heroTexture } from '../run';
import { rooms } from '../secrets';
import type { Trial } from '../trials';
import { label, gold } from './style';
import { playSfx } from '../audio/sfx';

export function trialView(s: Phaser.Scene, t: Trial, send: (x: number, y: number) => void) {
  const root = s.add.container(0, 0).setDepth(95).setScrollFactor(0);
  const g = s.add.graphics();
  const chase = t.k === 8 || t.k === 31;
  const sentry = t.k === 30;
  const color = t.k < 18 ? 0xff5677 : 0xffcf62;
  const theme = mapForFloor(Math.max(1, t.floor));
  const key = 'trial-floor';
  const board = s.textures.createCanvas(key, 360, 203)!;
  const paint = theme.stage <= 5 ? paintTerrace : paintArena;
  paint(board.context, theme, new Phaser.Math.RandomDataGenerator(['trial', String(t.floor), String(t.k)]));
  board.refresh();
  const bg = s.add.rectangle(240, 135, 480, 270, 0x110e21).setInteractive();
  const map = s.add.image(240, 135, key).setDisplaySize(480, 214);
  root.once('destroy', () => s.textures.remove(key));
  const status = label(s, 240, 16, '', 11, gold);
  const intro = label(s, 240, 130, '', 11);
  const skin = t.evolution ?? heroTexture(t.hero);
  const hero = s.add.image(0, 0, skin).setScale(1.6);
  const foes: Phaser.GameObjects.Image[] = [];
  const gun = s.add.image(0, 0, weaponKey(t)).setScale(1.25).setVisible(![14, 28].includes(t.k));
  const quarry = s.add.image(0, 0, sentry ? 'trialSentry' : t.k === 8 ? 'trialThief' : 'trialGoblin').setScale(2);
  const clone = s.add
    .image(0, 0, skin)
    .setTint(0xaa55ff)
    .setScale(1.8)
    .setVisible(t.k === 16);
  root.add([
    bg,
    map,
    g,
    quarry,
    hero,
    gun,
    clone,
    status,
    intro,
    label(
      s,
      240,
      255,
      t.k === 31
        ? 'Chase • Auto-attack in range • Pick up coins for 3g each'
        : t.k === 8
          ? 'Chase • Auto-attack in range • Land 5 hits on the thief'
          : sentry
            ? 'Hunt sentries • Bolts interrupt attacks • 8g per sentry'
            : t.k === 28
              ? 'Collect the coins before they fall away'
              : 'Dodge • Each hit costs 4% HP • Max 5 hits',
      10,
    ),
  ]);
  let trigger: Phaser.Input.Pointer | undefined;
  bg.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer: Phaser.Input.Pointer) => {
    trigger = pointer;
    send(pointer.x / resolution, pointer.y / resolution);
  });
  const keys = s.input.keyboard?.addKeys('W,A,S,D,UP,LEFT,DOWN,RIGHT') as
    Record<string, Phaser.Input.Keyboard.Key> | undefined;
  let lastShot = 0,
    last = -100,
    hits = 0,
    score = 0,
    hp = t.hp,
    flashUntil = -1;
  function draw(v: Trial) {
    if (!root.active) return;
    if (s.time.now - last >= 45) {
      const x = keys ? Number(keys.D.isDown || keys.RIGHT.isDown) - Number(keys.A.isDown || keys.LEFT.isDown) : 0;
      const y = keys ? Number(keys.S.isDown || keys.DOWN.isDown) - Number(keys.W.isDown || keys.UP.isDown) : 0;
      if (x || y) send(v.player.x + 18 * x, v.player.y + 18 * y);
      else if (trigger?.isDown) send(trigger.x / resolution, trigger.y / resolution);
      last = s.time.now;
    }
    if (v.hits > hits) playSfx(s, 'hurt');
    if (v.score > score) playSfx(s, 'clear', 0.1);
    if (v.hp < hp) flashUntil = v.tick + 2;
    if (v.k === 31) flashUntil = v.lastDrop + 2;
    quarry.setAlpha(v.tick >= 0 && v.tick < flashUntil ? .55 : 1);
    hp = v.hp;
    hits = v.hits;
    score = v.score;
    const i = v.inset;
    g.clear();
    if (i) g.lineStyle(2, color).strokeRect(10 + 2 * i, 40 + i, 460 - 4 * i, 192 - 2 * i);
    const stat = sentry
      ? Math.min(72, score * 8) + 'g'
      : v.k === 8
        ? score + '/5 hits'
        : v.k === 31 || v.k === 28
          ? 'Coins ' + score
          : v.k === 16
            ? 'Shadow ' + v.hp + ' HP'
            : 'Hits ' + hits + '/5';
    status.setText(rooms[v.k] + '   ' + Math.ceil((v.duration - Math.max(0, v.tick)) / 20) + 's   ' + stat);
    intro.setText(
      v.tick < 0
        ? 'WASD or drag to move  •  ' + Math.ceil(-v.tick / 20)
        : sentry && v.tick < v.immune
          ? 'Attack interrupted'
          : '',
    );
    const { x, y } = v.target,
      p = v.player;
    const dx = Math.cos(v.facing),
      dy = Math.sin(v.facing);
    const walking = Math.hypot(v.aim.x - p.x, v.aim.y - p.y) > 1 && v.tick >= 0;
    const foot = walking && v.tick % 6 < 3 ? (v.tick % 12 < 6 ? '-left' : '-right') : '';
    hero
      .setTexture(skin + foot)
      .setPosition(p.x, p.y)
      .setFlipX(dx < 0)
      .setAlpha(v.immune > v.tick && v.tick > 0 ? 0.45 : 1);
    const grip = v.next && v.tick < v.next - v.rate + 2 ? 6 : 10;
    gun
      .setPosition(p.x + dx * grip, p.y + dy * grip)
      .setRotation(v.facing)
      .setFlipY(dx < 0);
    if (v.arc && v.next && v.tick < v.next) {
      const progress = Math.min(1, 1 - (v.next - v.tick) / v.rate);
      const angle = v.facing + (progress - .5) * v.arc;
      gun.setRotation(angle).setPosition(p.x + Math.cos(angle) * v.range/2, p.y + Math.sin(angle) * v.range/2)
        .setDisplaySize(v.range, gun.height * 1.4);
      g.lineStyle(2, weaponOf(v).color, .8).beginPath().arc(p.x, p.y, v.range, v.facing - v.arc/2, angle).strokePath();
    } else gun.setScale(1.25);
    if (v.next > lastShot) playSfx(s, v.weapon && v.weapon !== 'rifle' ? 'weapon-' + v.weapon : 'rifle', 0.23);
    lastShot = v.next;
    clone.setPosition(x, y);
    quarry
      .setVisible((chase || sentry) && v.tick >= 0)
      .setPosition(x, y)
      .setFlipX(p.x > x);
    g.fillStyle(0x080717, 0.45).fillEllipse(p.x, p.y + 11, 23, 6);
    if (chase || sentry) {
      g.lineStyle(1, 0xffedb4, 0.36).strokeCircle(p.x, p.y, v.range);
      if (v.tick >= 0) {
        g.fillStyle(0x110e21, 0.65).fillEllipse(x, y + 12, 30, 8);
        if (sentry || v.k === 8)
          g.fillStyle(0x160e21)
            .fillRect(x - 15, y - 22, 30, 5)
            .fillStyle(color)
            .fillRect(x - 14, y - 21, (28 * v.hp) / (sentry ? 3 : 5), 3);
      }
    }
    let used = 0;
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
      else if (e.type === 'chest' || e.type === 'bug') {
        if (!foes[used]) {
          const key = enemyTexture(s, t.floor, e.type === 'chest' ? 'mimic' : 'swarmling');
          foes[used] = s.add.image(0, 0, key).setScale(e.type === 'chest' ? 2 : 1.35);
          root.addAt(foes[used], root.getIndex(hero));
        }
        foes[used++]
          .setPosition(x, y)
          .setFlipX(x > p.x)
          .setVisible(true);
      } else if (e.type === 'bolt')
        g.fillStyle(sentry ? 0xff4358 : 0xf477ff)
          .fillCircle(x, y, !sentry && v.mods.includes('wide') ? 7 : 4)
          .fillStyle(0xffffff)
          .fillCircle(x, y, 2);
      else if (sentry || chase)
        g.lineStyle(3, 0xffb135)
          .lineBetween(x, y, x - e.dx * 0.55, y - e.dy * 0.55)
          .fillStyle(0xfff9ce)
          .fillCircle(x, y, v.mods.includes('wide') ? 5 : 3);
      else g.fillStyle(0xffed8c).fillRect(x - 2, y - 2, 5, 5);
    }
    for (; used < foes.length; used++) foes[used].setVisible(false);
  }
  draw(t);
  return { root, draw };
}
