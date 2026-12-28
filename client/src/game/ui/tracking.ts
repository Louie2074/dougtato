import type Phaser from 'phaser';
import type { PlayerView } from '../campaign';
import { cameraOffset } from '../field';

export function trackPlayer(scene: Phaser.Scene, player: PlayerView) {
  const { x, y } = cameraOffset(player.x, player.y);
  scene.cameras.main.setScroll(x, y);
}

// Markers are drawn in world space so they follow interpolated co-op poses.
export function health(g: Phaser.GameObjects.Graphics, player: PlayerView, color: number, scrollY: number) {
  const x = Math.round(player.x);
  const y = Math.max(scrollY + 15, Math.round(player.y) - 18);
  g.fillStyle(0x110e20).fillRect(x - 9, y, 18, 4);
  g.fillStyle(0x54263b).fillRect(x - 8, y + 1, 16, 2);
  g.fillStyle(color).fillRect(x - 8, y + 1, Math.ceil(16 * player.hp / player.maxHp), 2);
}

export function edgeArrow(g: Phaser.GameObjects.Graphics, camera: Phaser.Cameras.Scene2D.Camera,
  player: PlayerView, color: number, placed: { x: number; y: number }[]) {
  const cx = camera.scrollX + 240, cy = camera.scrollY + 135;
  const dx = player.x - cx, dy = player.y - cy;
  if (Math.abs(dx) <= 234 && Math.abs(dy) <= 115) return false;
  const scale = Math.min(224 / Math.abs(dx), 105 / Math.abs(dy));
  const edgeX = Math.round(cx + dx * scale), edgeY = Math.round(cy + dy * scale);
  // Separate squadmates travelling together while preserving the arrow bearings.
  const vertical = Math.abs(dx) * 105 >= Math.abs(dy) * 224;
  let x = edgeX, y = edgeY;
  for (const offset of [0, 22, -22, 44, -44]) {
    const nx = edgeX + (vertical ? 0 : offset);
    const ny = edgeY + (vertical ? offset : 0);
    if (Math.abs(nx - cx) <= 224 && Math.abs(ny - cy) <= 105 &&
        placed.every(p => Math.hypot(p.x - nx, p.y - ny) >= 20)) {
      x = nx;
      y = ny;
      break;
    }
  }
  placed.push({ x, y });
  const length = Math.hypot(dx, dy);
  const u = dx / length, v = dy / length;
  g.fillStyle(0x110e20, 0.95).fillCircle(x, y, 9);
  g.fillStyle(color).fillTriangle(x + u * 7, y + v * 7,
    x - u * 4 + v * 5, y - v * 4 - u * 5, x - u * 4 - v * 5, y - v * 4 + u * 5);
  if (player.down) {
    g.fillStyle(0x110e20).fillCircle(x - 7, y + 6, 5);
    g.fillStyle(player.revive === undefined ? 0xff7165 : 0x78e4b4)
      .fillRect(x - 10, y + 5, 7, 2).fillRect(x - 8, y + 3, 2, 7);
  }
  return true;
}

// Keep the camera on the same teammate until they go down or the viewer switches.
export function watchTarget(players:Record<string,PlayerView>, local:string, current:string, cycle=false){
  if(!players[local]?.down)return '';
  const ids=Object.keys(players).filter(id=>!players[id].down && players[id].connected!==false);
  if(!ids.length)return '';
  const index=ids.indexOf(current);
  return index<0?ids[0]:ids[(index+Number(cycle))%ids.length];
}
