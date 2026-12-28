import { landscape } from './atmosphere';
import { quality, reducedEffects } from '../preferences';
import { weather } from './weather';
import { LEFT, TOP, WIDTH, HEIGHT, ART_HEIGHT } from '../field';
import Phaser from 'phaser';
import { mapForFloor } from '../data/maps';
import { paintArena } from '../art/arena';
import { paintTerrace } from '../art/terraces';
import { label, gold } from './style';

type Theme = ReturnType<typeof mapForFloor>;

function announceFloor(scene: Phaser.Scene, floor: number, theme: Theme) {
  const title = floor > 60 ? 'Endless Floor ' : 'Floor ';
  const notice = label(scene, 240, 28, title + floor + '  •  ' + theme.name, 10, gold)
    .setPadding(7, 3).setBackgroundColor('#100d20').setDepth(35).setScrollFactor(0);
  scene.tweens.add({ targets: notice, alpha: 0, delay: 700, duration: 200, onComplete: () => notice.destroy() });
}

function ambience(scene: Phaser.Scene, theme: Theme, rng: Phaser.Math.RandomDataGenerator) {
  const g = scene.add.graphics();
  const { stage, index } = theme;
  const air = stage <= 5;
  const snow = index === 2;
  const water = air && ((index === 3 && stage === 4) || stage === 3 || (stage === 2 && (snow || index === 3)));
  const color = air ? [0xe5c75c, 0xffdd83, 0xe9fcff, 0xb9f579, 0xf9adff, 0xa4eaff][index]
    : parseInt(theme.boss.color.slice(1), 16);
  const motes = Array.from({ length: 44 }, () => ({
    x: rng.between(0, WIDTH - 1), y: rng.between(0, HEIGHT - 1), speed: rng.between(6, 19),
  }));
  const sky = air ? weather(index, rng, stage) : undefined;
  function tick(time: number) {
    if (reducedEffects()) {g.clear();return}
    if (sky) return sky(g, time);
    const t = time / 1000;
    g.clear();
    motes.forEach((m, i) => {
      const wave = Math.sin(t * 2 + i);
      const x = Math.round(m.x + 5 * wave);
      const fall = snow || (air && index === 0);
      const y = Math.floor((m.y + (fall ? 1 : -1) * m.speed * t % HEIGHT + HEIGHT) % HEIGHT);
      g.fillStyle(color, 0.36 + 0.22 * wave);
      if (air && index >= 2 && i >= 40) {
        const side = i % 2 ? WIDTH - 18 : 16;
        g.fillStyle(color, 0.45 + wave * 0.4).fillRect(side - 2, 71 + (i % 3) * 62, 6, 2);
      } else if (air && index === 1 && i < 5) {
        const h = 2 + Math.round(1.5 * Math.sin(t * 14 + i));
        g.fillRect(x - 3, y, 2, h).fillRect(x, y, 2, h);
      } else if (water && i < 8) {
        g.fillRect((i % 2 ? 262 : 458) + i - 4, 28 + Math.floor((t * 50 + i * 7) % 33), 2, 4);
      } else if (index >= 4 && i < 6) {
        g.fillRect(x - 2, y, 5, 1).fillRect(x, y - 2, 1, 5);
      } else g.fillRect(x, y, fall && !snow ? 4 : 2, 2);
    });
  }
  scene.events.on('update', tick);
  g.once('destroy', () => scene.events.off('update', tick));
  return g;
}

export function drawArena(
  scene: Phaser.Scene,
  floor: number,
  announce: boolean,
  ground?: Phaser.GameObjects.Container,
  seed = String(Math.random()),
) {
  const theme = mapForFloor(floor);
  // A room seed keeps scenery aligned across clients and redraws.
  const rng = new Phaser.Math.RandomDataGenerator([seed, String(floor)]);
  const key = 'arena-ground';
  const texture = scene.textures.exists(key)
    ? (scene.textures.get(key) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(key, WIDTH / 2, ART_HEIGHT)!;
  const paint = theme.stage <= 5 ? paintTerrace : paintArena;
  paint(texture.context, theme, rng);
  texture.refresh();
  const image = scene.add.image(LEFT, TOP, key).setOrigin(0).setDisplaySize(WIDTH, HEIGHT).setDepth(-2);
  // Carry the scenery through the gutters of ultrawide and phone displays.
  const frame = scene.game.canvas.parentElement!;
  frame.style.setProperty('--vista', 'url(' + texture.canvas.toDataURL() + ')');
  image.once('destroy', () => frame.style.removeProperty('--vista'));
  const detail=scene.add.graphics().setDepth(-.8).setPosition(LEFT,TOP);
  let due=0;
  const paintDetail=(time:number)=>{if(time>=due){due=time+(quality===2?60:140);landscape(detail.clear(),theme,time)}};
  scene.events.on("update",paintDetail);detail.once("destroy",()=>scene.events.off("update",paintDetail));
  ground?.add(detail);
  const air = ambience(scene, theme, rng).setDepth(-1).setPosition(LEFT, TOP);
  ground?.add([image, air]);
  if (announce) announceFloor(scene, floor, theme);
}
