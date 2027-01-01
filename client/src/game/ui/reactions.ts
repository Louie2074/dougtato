import type Phaser from 'phaser';
import type { CombatEffect } from '../campaign';

export type Reaction = NonNullable<CombatEffect['cue']> | 'rescue';

// Draw into the shared, capped detail layer. Keep the player's face and
// the ground beneath their feet open for enemy telegraphs.
export function drawReaction(g: Phaser.GameObjects.Graphics, kind: Reaction, x: number, y: number, t: number) {
  const a = Math.min(1, (1 - t) * 1.8);
  const pixel = (dx: number, dy: number, w: number, h: number, color: number, alpha = 1) =>
    g.fillStyle(color, alpha * a).fillRect(Math.round(x + dx), Math.round(y + dy), w, h);

  if (kind === 'absorb' || kind === 'shatter') {
    const split = kind === 'shatter' ? Math.max(0, (t - .18) / .82) : 0;
    for (const side of [-1, 1]) {
      // A beveled buckler that parts down the centre on the last shield point.
      const offset = side * (split * 14 + (side < 0 ? -1 : 0));
      const drop = 4 - Math.sin(t * Math.PI) * 3 + split * split * 12;
      for (let row = 0; row < 6; row++) {
        const width = row < 3 ? 7 : 7 - 2 * (row - 2);
        const px = offset - (side < 0 ? width : 0), py = drop + row * 2;
        pixel(px - 1, py - 1, width + 2, 4, 0x13254a);
        pixel(px, py, width, 2, side < 0 ? 0x308fc9 : 0x2758a3);
        pixel(px + (side > 0 ? width - 2 : 0), py, 2, 2, 0xa1faff);
      }
      pixel(offset - (side < 0 ? 7 : 0), drop, 7, 2, 0xdfffff);
      for (let i = 0; i < 3; i++) {
        const d = side * (9 + t * (10 + 3 * i));
        pixel(d - 1, 6 + (i - 1) * (4 + 9 * t), split ? 3 : 2, 2, i === 1 ? 0xffffff : 0x69eaff);
      }
    }
    if (!split) {
      pixel(-1, 5 - t * 3, 2, 6, 0xffffff);
      pixel(-3, 7 - t * 3, 6, 2, 0xffffff);
    }
  } else if (kind === 'evade') {
    for (let i = 0; i < 3; i++) {
      const dx = (i === 1 ? -1 : 1) * (t * 42 - 21) - i * 2, dy = i * 7 - 5;
      pixel(dx - 10, dy, 20, 2, 0x22bcab, .65);
      pixel(dx - 6, dy - 1, 12, 1, 0xdcfff0);
      pixel(dx - 15, dy + 1, 3, 1, 0x7bffdb);
    }
  } else if (kind === 'vent') {
    for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
      const u = t * 1.5 - i * .13;
      if (u < 0 || u > 1) continue;
      const dx = side * (8 + u * 9 + Math.sin(u * 8 + i) * 2);
      const dy = 4 - u * 24, w = 2 + Math.round(3 * u);
      pixel(dx - w, dy, 2 * w, 4, 0x9f60f8, .65 * (1 - u));
      pixel(dx - 1, dy, 3, 3, 0xffdfff, 1 - u);
    }
  } else if (kind === 'spin') {
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + t * 2.4, r = 4 + 9 * t;
      pixel(r * Math.cos(angle), r * Math.sin(angle), 2, 2, i % 2 ? 0xffa339 : 0xfff7bf);
    }
  } else {
    const fire = kind === 'phoenix', spread = Math.min(1, t * 4);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const length = 9 - i;
        for (let j = 0; j < length; j++) {
          const dx = side * (9 + 2 * j * spread) - 2;
          const dy = 3 + i * 3 - t * 10 - j * j * spread * .24;
          pixel(dx, dy + 1, 4, 3, fire ? 0xe94d27 : 0x178f94);
          pixel(dx, dy, 4, 2, j === length - 1 || !i ? 0xfff6cd : fire ? 0xffbd38 : 0x77ffe0);
        }
      }
      for (let i = 0; i < 4; i++)
        pixel(side * (10 + i * 5), 12 - ((t * 36 + i * 11) % 35), 2, 3, fire ? 0xffbf53 : 0xbafff0);
    }
  }
}
