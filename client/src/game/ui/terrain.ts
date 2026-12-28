import { flame } from './fire';
import { WIDTH, HEIGHT } from '../field';
import type Phaser from 'phaser';
import type { EntityView } from '../campaign';

const colors = { lava: 0xff6438, honey: 0xffb723, ice: 0x80e6ff, poison: 0x9aef52, gravity: 0xc481ff };

export function drawPatch(g: Phaser.GameObjects.Graphics, patch: Omit<EntityView, 'id'>, calm = false) {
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
    case 'lava': {
      const count = Math.round(r * (calm ? 0.26 : 0.48));
      for (let i = 0; i < count; i++) {
        const a = i * 2.4, d = Math.sqrt(i / count) * (r - 10);
        const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
        const phase = i * 4.2 + Math.abs(patch.x) % 7 + (calm ? 0 : t * 16);
        flame(g, x, y + 5, Math.min(13 + i % 6, r + y + 2), phase, calm);
      }
      break;
    }
    case 'honey': {
      g.fillStyle(0xf59213,.36).fillCircle(0,0,r-2);
      for(let i=0;i<7;i++){
        const a=i*Math.PI/3;
        const x=i?Math.round(Math.cos(a)*20):0,y=i?Math.round(Math.sin(a)*20):0;
        g.lineStyle(2,0xffde63,.82).beginPath().moveTo(x,y-11).lineTo(x+10,y-6)
          .lineTo(x+10,y+6).lineTo(x,y+11).lineTo(x-10,y+6).lineTo(x-10,y-6).closePath().strokePath();
        const rise=calm?0:Math.sin(t*6+i)*3;
        g.fillStyle(0xffef94,.88).fillRect(x-4,y-4+Math.round(rise),5,2);
      }
      break;
    }
    case 'poison':
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4;
        const d = r * i / 12;
        g.fillStyle(color, 0.55).fillCircle(Math.cos(a) * d, Math.sin(a) * d, r * (0.14 + 0.06 * Math.sin(t * 6 + i)));
      }
  }
}
