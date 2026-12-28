import type Phaser from 'phaser';
import { quality, reducedEffects } from '../preferences';
import { WIDTH, HEIGHT } from '../field';
import { mapForFloor } from '../data/maps';
import type { PlayerView } from '../campaign';

type Ink = Phaser.GameObjects.Graphics;
export function glow(g: Ink, x: number, y: number, c: number, r: number, intensity = 0.1) {
  for (let n = 3; n > 0; n--) g.fillStyle(c, (intensity * (4 - n)) / 3).fillCircle(x, y, (r * n) / 3);
}
export function landscape(g: Ink, theme: ReturnType<typeof mapForFloor>, time: number) {
  if (reducedEffects()) return;
  const t = time / 1000,
    { index, stage } = theme;
  if (stage <= 5) {
    for (let i = 0; i < 6; i++) glow(g, 60 + i * 120, 22, 0xffd892, 32, 0.055);
    return;
  }
  const color = parseInt(theme.boss.color.slice(1), 16);
  for (const x of [17, WIDTH - 17]) {
    for (let y = 34; y < HEIGHT; y += 72) {
      const pulse = Math.sin(y + 12 * t + x);
      glow(g, x, y, color, 26 + pulse * 3, 0.13);
      g.fillStyle(0xffedac, 0.88).fillRect(x - 1, y - 4, 3, 7);
      if (index === 0) {
        g.fillStyle(0xff7c24, 0.95)
          .fillRect(x - 3, y - 10, 7, 8)
          .fillRect(x - 1, y - 14 + Math.round(pulse * 3), 4, 9);
        g.fillStyle(0xfff397).fillRect(x - 1, y - 8, 3, 6);
      }
    }
  }
  if (quality < 2) return;
  if (index === 0)
    for (const x of [38, WIDTH - 38]) {
      g.fillStyle(0x170f22, 0.76).fillRect(x - 8, 0, 17, HEIGHT);
      for (let i = 0; i < 31; i++) {
        const y = Math.floor((i * 12 + t * 13) % HEIGHT);
        g.fillStyle(0x765064)
          .fillRect(x - 6, y, 13, 9)
          .fillStyle(0xb77758)
          .fillRect(x - 6, y, 13, 2);
        g.fillStyle(0x372437)
          .fillRect(x - 4, y + 3, 2, 3)
          .fillRect(x + 3, y + 3, 2, 3);
      }
    }
  if (index === 1)
    for (let i = 0; i < 20; i++) {
      const x = 32 + i * 35,
        h = 8 + ((17 * i) % 25),
        y = h + Math.floor(47 * ((t * 0.48 + i * 0.27) % 1) ** 3);
      g.fillStyle(0xe4881c, 0.84)
        .fillRect(x - 2, 0, 5, h)
        .fillCircle(x, h, 4)
        .fillCircle(x, y, 3);
      g.fillStyle(0xffdd63)
        .fillRect(x - 1, 1, 2, h - 2)
        .fillRect(x - 1, y - 1, 2, 2);
    }
  if (index === 4)
    for (let i = 0; i < 12; i++) {
      const blink = Math.max(0, Math.sin(t * 1.6 + i * 17) - 0.55);
      if (!blink) continue;
      const x = i % 2 ? 36 : WIDTH - 36,
        y = 45 + (i % 6) * 48;
      g.fillStyle(0x09091b, 0.68).fillEllipse(x, y, 29, 13);
      for (const d of [-6, 6]) g.fillStyle(0xef9cff).fillEllipse(x + d, y, 6, 9 * blink);
    }
}
export function tracks(scene: Phaser.Scene) {
  const marks = scene.add.graphics().setDepth(0.4);
  const last = new Map<string, { x: number; y: number; foot: number }>();
  const prints: { x: number; y: number; at: number; kind: number }[] = [];
  return (floor: number, players: Record<string, PlayerView>) => {
    marks.clear();
    const { index, stage } = mapForFloor(floor);
    if (stage > 5 || reducedEffects()) {
      prints.length = 0;
      last.clear();
      return;
    }
    const now = scene.time.now;
    const kind = index === 2 ? 1 : stage === 3 || (index === 3 && stage === 2) ? 2 : index <= 1 || index === 3 ? 3 : 0;
    if (!kind) return;
    for (const [id, p] of Object.entries(players)) {
      const prev = last.get(id);
      if (p.down || (prev && Math.hypot(p.x - prev.x, p.y - prev.y) < 11)) continue;
      const foot = -(prev?.foot ?? 3);
      last.set(id, { x: p.x, y: p.y, foot });
      prints.push({ x: Math.round(p.x + foot), y: Math.round(p.y + 9), at: now, kind });
    }
    while (prints.length > (quality === 1 ? 14 : 40) || (prints.length && now - prints[0].at > 1800)) prints.shift();
    for (const m of prints) {
      const { x, y } = m,
        a = (now - m.at) / (kind === 1 ? 1800 : 550);
      if (a >= 1 || m.kind !== kind) continue;
      if (kind === 1)
        marks
          .fillStyle(0x254777, 0.5 * (1 - a))
          .fillRect(x - 2, y, 4, 5)
          .fillStyle(0xe2faff, 1 - a)
          .fillRect(x - 2, y + 5, 4, 1);
      else if (kind === 2) marks.lineStyle(1, 0xc0f6ff, 0.7 * (1 - a)).strokeEllipse(x, y, 6 + a * 28, 3 + a * 12);
      else
        for (let i = -1; i <= 1; i++)
          marks
            .lineStyle(2, i ? 0x9cbf54 : 0x71a44d, 0.78 * (1 - a))
            .lineBetween(x + i * 3, y, x + 6 * i + 4 * Math.sin(a * 6), y - 6);
    }
  };
}
