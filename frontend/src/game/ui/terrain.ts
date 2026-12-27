import type Phaser from 'phaser';
import type { EntityView } from '../campaign';

const colors = { lava: 0xff6438, honey: 0xffb723, ice: 0x80e6ff, poison: 0x9aef52, gravity: 0xc481ff };

export function drawPatch(g: Phaser.GameObjects.Graphics, patch: Omit<EntityView, 'id'>) {
  const kind = patch.terrain!;
  const color = colors[kind];
  const r = patch.radius!;
  const active = patch.state === 'active';
  const warning = patch.state === 'warning';
  g.clear().fillStyle(0x100c24, 0.55).fillCircle(0, 0, r + 1);
  g.fillStyle(color, active ? 0.36 : 0.1).fillCircle(0, 0, r);
  g.lineStyle(warning ? 2 : 1, warning ? 0xffef95 : color, active || warning ? 1 : 0.45).strokeCircle(0, 0, r);
  if (warning) {
    g.fillStyle(0xffef95).fillRect(-2, -8, 4, 10).fillRect(-2, 5, 4, 4);
    return;
  }
  switch (kind) {
    case 'lava':
      for (const x of [-10, 0, 10]) {
        g.fillStyle(0x381323).fillRect(x - 3, -5, 6, 11);
        if (active) {
          g.fillStyle(color).fillTriangle(x - 5, 9, x, x ? -12 : -19, x + 5, 9);
          g.fillStyle(0xffed79).fillTriangle(x - 3, 9, x, -4, x + 3, 9);
        }
      }
      break;
    case 'honey':
      for (const [x, y] of [[-9, -5], [9, -5], [0, 10]]) {
        g.beginPath().moveTo(x, y - 9).lineTo(x + 8, y - 5).lineTo(x + 8, y + 5)
          .lineTo(x, y + 9).lineTo(x - 8, y + 5).lineTo(x - 8, y - 5).closePath().strokePath();
      }
      break;
    case 'ice':
      for (const x of [-9, -3, 9]) g.lineStyle(2, 0xdbfbff, 0.85).lineBetween(x - 10, 12, x + 10, -12);
      break;
    case 'poison':
      for (const [x, y, size] of [[-11, 5, 10], [1, -3, 13], [13, 6, 8], [-13, -14, 3]]) {
        g.fillStyle(color, active ? 0.65 : 0.13).fillCircle(x, y, size);
      }
      break;
    case 'gravity':
      g.strokeCircle(0, 0, 9).fillStyle(0x100820).fillCircle(0, 0, 8);
      for (let i = 0; i < 4; i++) {
        g.save().rotateCanvas(i * Math.PI / 2).fillStyle(color).fillTriangle(-4, -29, 4, -29, 0, -21).restore();
      }
  }
}
