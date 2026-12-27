import { WIDTH, HEIGHT } from '../field';
import type Phaser from 'phaser';
import type { EntityView } from '../campaign';

const colors = { lava: 0xff6438, honey: 0xffb723, ice: 0x80e6ff, poison: 0x9aef52, gravity: 0xc481ff };

export function drawPatch(g: Phaser.GameObjects.Graphics, patch: Omit<EntityView, 'id'>) {
  const kind = patch.terrain!;
  const color = patch.tint ?? colors[kind];
  const r = patch.radius!;
  const t = patch.phase!;
  const warning = patch.state === 'warning';
  g.clear();
  if (kind === 'ice') {
    g.fillStyle(color, 0.16).fillRect(-WIDTH / 2, -HEIGHT / 2, WIDTH, HEIGHT);
    for (let i = 0; i < 80; i++) {
      const x = (i * 133 % 688) - 344, y = (i * 79 % 340) - 170;
      g.lineStyle(1, 0xdbfbff, 0.4).lineBetween(x - 10, y + 12, x + 10, y - 12)
        .lineBetween(x, y + 7, x + 9, y - 4);
    }
    return;
  }
  g.fillStyle(0x100c24, 0.5).fillCircle(0, 0, r);
  g.fillStyle(color, warning ? 0.12 : 0.38).fillCircle(0, 0, r);
  g.lineStyle(warning ? 2 : 1, warning ? 0xffef95 : color).strokeCircle(0, 0, r);
  if (kind === 'gravity') {
    const size = Math.min(1, 1 + t);
    for (let arm = 0; arm < 3; arm++) {
      for (let i = 0; i < 28; i++) {
        const a = arm * 2.094 + t * 4 + i * 0.15;
        const d = (r - 4 - i * 2) * size;
        g.fillStyle(i > 20 ? 0xffcfff : color, 0.25 + i / 40)
          .fillRect(Math.cos(a) * d - 1, Math.sin(a) * d - 1, 3, 3);
      }
    }
    g.fillStyle(0x090418).fillCircle(0, 0, 9 * size).lineStyle(1, color).strokeCircle(0, 0, 9 * size);
  }
  if (warning) {
    g.lineStyle(1, 0xffef95, 0.8).strokeCircle(0, 0, r * (1 + t));
    g.fillStyle(0xffef95).fillRect(-2, -8, 4, 10).fillRect(-2, 5, 4, 4);
    return;
  }
  switch (kind) {
    case 'lava':
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4, d = Math.sqrt(i / 15) * (r - 11);
        const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
        const h = 8 + Math.round(4 * Math.sin(t * 13 + i));
        g.fillStyle(0xe73820).fillRect(x - 5, y - 2, 10, 8);
        g.fillStyle(0xff8629).fillRect(x - 3, y - h + 3, 6, h + 2)
          .fillRect(x + (i % 2 ? -3 : 1), y - h, 2, 4).fillRect(x - 5, y - 6, 2, 6);
        g.fillStyle(0xffed79).fillRect(x - 2, y, 4, 5).fillRect(x, y - 3, 2, 4);
      }
      break;
    case 'honey':
      for (const [x, y] of [[-9, -5], [9, -5], [0, 10]]) {
        g.beginPath().moveTo(x, y - 9).lineTo(x + 8, y - 5).lineTo(x + 8, y + 5)
          .lineTo(x, y + 9).lineTo(x - 8, y + 5).lineTo(x - 8, y - 5).closePath().strokePath();
      }
      break;
    case 'poison':
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const d = r * i / 12;
        g.fillStyle(color, 0.55).fillCircle(Math.cos(a) * d, Math.sin(a) * d, r * (0.14 + 0.06 * Math.sin(t * 6 + i)));
      }
  }
}
