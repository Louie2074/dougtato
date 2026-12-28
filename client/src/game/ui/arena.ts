import { weather } from './weather';
import { LEFT, TOP, WIDTH, HEIGHT, ART_HEIGHT } from '../field';
import Phaser from 'phaser';
import { heroTexture } from '../run';
import { mapForFloor } from '../data/maps';
import { paintArena } from '../art/arena';
import { paintTerrace } from '../art/terraces';
import { label, gold } from './style';

type Theme = ReturnType<typeof mapForFloor>;

// The ascent is cosmetic. The server and clients never wait for a cutscene.
function ascend(scene: Phaser.Scene, floor: number, theme: Theme, hero: number) {
  const tower = scene.add.graphics();
  const band = parseInt(theme.boss.color.slice(1), 16);
  tower.fillStyle(0x100d20, 0.94).fillRect(-83, -18, 166, 36);
  tower.fillStyle(band).fillRect(-83, -18, 2, 36);
  tower.fillStyle(0x73627e).fillRect(-72, -11, 22, 26);
  for (let i = 0; i < 4; i++) tower.fillRect(-74 + 7 * i, -15, 5, 5);
  for (let i = 0; i < 3; i++) {
    tower.fillStyle(0x27233c).fillRect(-70, -9 + i * 8, 18, 6);
    tower.fillStyle(i === 1 ? band : 0x514960).fillRect(-74, -11 + i * 8, 26, 2);
  }
  const marker = scene.add.image(-61, 9, heroTexture(hero)).setScale(0.7);
  const panel = scene.add.container(240, 68, [
    tower, marker,
    label(scene, 16, -7, floor > 60 ? 'ENDLESS  ' + floor : 'FLOOR ' + floor + ' / 60', 9, gold),
    label(scene, 16, 6, theme.name, 11).setFontStyle('bold'),
  ]).setDepth(35).setScrollFactor(0);
  const entry = scene.add.image(240, 146, 'stairs').setAlpha(0.62).setDepth(0.5);
  scene.tweens.add({ targets: marker, y: 0, duration: 420, ease: 'Sine.easeInOut' });
  scene.tweens.add({ targets: [panel, entry], y: '-=8', alpha: 0, delay: 680, duration: 340,
    onComplete: () => { panel.destroy(); entry.destroy(); } });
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
  const sky = air ? weather(index, rng) : undefined;
  function tick(time: number) {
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
  hero: number | undefined,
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
  const air = ambience(scene, theme, rng).setDepth(-1).setPosition(LEFT, TOP);
  ground?.add([image, air]);
  if (hero !== undefined) ascend(scene, floor, theme, hero);
}
