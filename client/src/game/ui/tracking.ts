import type Phaser from 'phaser';
import type { PlayerView } from '../campaign';
import { cameraOffset } from '../field';

export function trackPlayer(scene: Phaser.Scene, player: PlayerView) {
  const { x, y } = cameraOffset(player.x, player.y);
  scene.cameras.main.setScroll(x, y);
}

// Markers are drawn in world space so they follow interpolated co-op poses.
export function health(g: Phaser.GameObjects.Graphics, player: PlayerView, color: number, scrollY: number) {
  healthBar(g, player, color, Math.round(player.x), Math.max(scrollY + 15, Math.round(player.y) - 18));
}

export function healthBar(g: Phaser.GameObjects.Graphics, player: PlayerView, color: number, x: number, y: number) {
  g.fillStyle(0x110e20).fillRect(x - 9, y, 18, 4);
  g.fillStyle(0x54263b).fillRect(x - 8, y + 1, 16, 2);
  g.fillStyle(color).fillRect(x - 8, y + 1, Math.ceil(16 * player.hp / player.maxHp), 2);
}

export type Tag = { x: number; y: number; half: number };

// Keep each name and its health or rescue bar together, even against the HUD.
// Seat the camera target first so its tag stays anchored when allies pass by.
export function placeTag(player: {x:number; y:number}, width: number,
  camera: {scrollX:number; scrollY:number}, placed: Tag[]) {
  const half = Math.max(15, Math.ceil(width / 2) + 1);
  const x = Math.round(Math.max(camera.scrollX + half, Math.min(camera.scrollX + 480 - half, player.x)));
  const top = camera.scrollY + 21, bottom = camera.scrollY + 243;
  for (let lane = 0; lane <= 7; lane++) {
    for (const offset of [-26 - lane * 18, 18 + lane * 18]) {
      const y = Math.round(player.y) + offset;
      if (y < top || y > bottom) continue;
      if (placed.every(t => Math.abs(t.x - x) >= half + t.half || Math.abs(t.y - y) >= 18)) {
        const tag = { x, y, half };
        placed.push(tag);
        return tag;
      }
    }
  }
  return { x, y: top, half };
}

export function edgeArrow(g: Phaser.GameObjects.Graphics, camera: Phaser.Cameras.Scene2D.Camera,
  player: PlayerView, color: number, placed: { x: number; y: number }[], pulse = 0) {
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
  if (pulse) g.lineStyle(2,0x91ffde,pulse).strokeCircle(x,y,14-4*pulse);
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
