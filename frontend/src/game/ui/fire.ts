import type Phaser from 'phaser';
import type { PlayerView } from '../campaign';
import { FLAME_RANGE, FLAME_SPREAD } from '../data/modifiers';

type Brush = Phaser.GameObjects.Graphics;

// Stepped scan lines keep the silhouette pixel sharp as the tip curls and splits.
export function flame(g: Brush, x: number, y: number, size: number, phase: number, calm: boolean) {
  const h = Math.round(size * (1 + 0.19 * Math.sin(phase)));
  const sway = Math.sin(phase * 0.7);
  const width = Math.ceil(size * 0.34);
  g.fillStyle(0xff5412, 0.18).fillCircle(x, y - width, width * 1.8);
  for (let j = 0; j < h; j += 2) {
    const t = j / h;
    const center = x + Math.round(width * t * (0.65 * sway + 0.5 * Math.sin(phase + t * 6)));
    const r = Math.max(1, Math.round(width * (1 - t) * (0.72 + 0.6 * Math.sin(t * 5))));
    g.fillStyle(t > 0.7 ? 0xff7621 : 0xf43e13).fillRect(center - r, y - j, r * 2, 2);
    if (r > 1) g.fillStyle(0xff9816).fillRect(center - r + 1, y - j, 2 * r - 2, 2);
    if (t < 0.54) {
      const core = Math.ceil(width * (0.54 - t));
      g.fillStyle(t < 0.2 ? 0xfff4b0 : 0xffdc44).fillRect(center - core, y - j, core * 2, 2);
    }
    if (t > 0.22 && t < 0.57 + sway * 0.17)
      g.fillStyle(0xff6413).fillRect(x + Math.round(width * (sway < 0 ? -1 : 1) * (0.55 + t)) - 1, y - j, 2, 2);
  }
  if (!calm) {
    const rise = (phase / 5) % 1;
    g.fillStyle(0xffdb61, 1 - rise).fillRect(x + Math.round(sway * width), y - Math.round(size * (0.8 + rise)), 2, 2);
  }
}

export function fireTrail(g: Brush, length: number, angle: number, time: number, calm: boolean) {
  const dx = Math.cos(angle), dy = Math.sin(angle);
  const frame = calm ? 0 : Math.floor(time / 75);
  const key = [length, angle, frame, calm].join('/');
  if (g.name === key) return;
  g.name = key;
  g.clear().setRotation(0);
  g.lineStyle(9, 0xff5216, 0.28).lineBetween(0, 0, dx * length, dy * length);
  const count = Math.max(1, Math.ceil(length / (calm ? 12 : 8)));
  for (let i = 0; i < count; i++) {
    const d = length * (i + 0.5) / count;
    flame(g, Math.round(dx * d), Math.round(dy * d) + 3, length < 30 ? 8 : 13, frame * 0.72 + i * 3.7 + Math.abs(g.x), calm);
  }
}

export function flameJet(g: Brush, p: PlayerView, time: number, calm: boolean) {
  const dx = Math.cos(p.aim), dy = Math.sin(p.aim);
  const phase = calm ? 0 : Math.floor(time / 50) * 0.72;
  // Paint outside-in so the hot center stays continuous across all streams.
  for (let layer = 0; layer < 3; layer++) {
    for (let i = -2; i <= 2; i++) {
      const end = FLAME_RANGE - Math.abs(i) * 4 - 4 * Math.sin(phase + i * 4) - layer * 9;
      if ((layer === 2 && i !== 0) || (calm && Math.abs(i) === 1)) continue;
      for (let d = 12; d < end; d += layer === 2 ? 3 : 5) {
        const t = d / end;
        const cross = d * FLAME_SPREAD * (i * 0.39 + 0.17 * Math.sin(phase - d / 6 + i));
        const x = Math.round(p.x + d * dx - cross * dy);
        const y = Math.round(p.y + d * dy + cross * dx);
        const r = Math.max(1, Math.round((4 + 4 * Math.sin(t * Math.PI) - layer * 2) * Math.min(1, (end - d) / 12)));
        const color = layer === 0 ? 0xf33b13 : layer === 1 ? (t < 0.55 ? 0xffce32 : 0xff8216) : 0xfff6bd;
        g.fillStyle(color, layer === 0 ? 0.54 : 0.88).fillCircle(x, y, r);
      }
      if (!calm && !layer) {
        const d = end + 5 + 4 * Math.cos(phase + i);
        const cross = i * d * FLAME_SPREAD * 0.4;
        g.fillStyle(0xffcf52).fillRect(Math.round(p.x + d * dx - cross * dy), Math.round(p.y + d * dy + cross * dx), 2, 2);
      }
    }
  }
}
