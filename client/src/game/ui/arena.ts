import { landscape } from './atmosphere';
import { quality, reducedEffects } from '../preferences';
import { playSfx } from '../audio/sfx';
import { Gust, weather } from './weather';
import { LEFT, TOP, WIDTH, HEIGHT, ART_HEIGHT } from '../field';
import Phaser from 'phaser';
import { districts, mapForFloor } from '../data/maps';
import { paintArena } from '../art/arena';
import { paintTerrace } from '../art/terraces';
import { label, gold } from './style';

type Theme = ReturnType<typeof mapForFloor>;

function announceFloor(scene: Phaser.Scene, floor: number, theme: Theme) {
  const title = floor > 60 ? 'Endless Floor ' : 'Floor ';
  const district = districts[theme.index].name;
  const place = district === theme.name ? district : district + '  /  ' + theme.name;
  const notice = label(scene, 240, 28, title + floor + '  •  ' + place, 10, gold)
    .setPadding(7, 3).setBackgroundColor('#100d20').setDepth(35).setScrollFactor(0);
  scene.tweens.add({ targets: notice, alpha: 0, delay: 1300, duration: 300, onComplete: () => notice.destroy() });
}

function ambience(scene: Phaser.Scene, theme: Theme, rng: Phaser.Math.RandomDataGenerator) {
  const g = scene.add.graphics();
  const { stage, index } = theme;
  const air = stage <= 5;
  const snow = index === 2;
  const water = theme.waterfalls;
  const color = air && index < 6 ? [0xe5c75c, 0xffdd83, 0xe9fcff, 0xb9f579, 0xf9adff, 0xa4eaff][index]
    : parseInt(theme.boss.color.slice(1), 16);
  const motes = Array.from({ length: 44 }, () => ({
    x: rng.between(0, WIDTH - 1), y: rng.between(0, HEIGHT - 1), speed: rng.between(6, 19),
  }));
  const gust = new Gust();
  const blast = (x:number, y:number, radius:number) => gust.start(x-LEFT,y-TOP,radius,scene.time.now);
  scene.events.on('blast-wind',blast);
  g.once('destroy',()=>scene.events.off('blast-wind',blast));
  const sky = air && index < 6 ? weather(index, rng, stage, gust) : undefined;
  let nextSound = scene.time.now + 1100, cycle = stage;
  function tick(time: number) {
    if (time >= nextSound && g.visible) {
      cycle++;
      nextSound = time + 4300 + (cycle * 1051 % 2700);
      playSfx(scene,'habitat-'+index,stage===10 ? .12 : .22,.91 + (cycle%5)*.045,Math.sin(cycle*2)*.33);
    }
    if (reducedEffects()) {g.clear();return}
    gust.tick(time);
    if (sky) return sky(g, time);
    const t = time / 1000;
    g.clear();
    motes.forEach((m, i) => {
      const wave = Math.sin(t * 2 + i);
      let x = Math.round(m.x + 5 * wave);
      const fall = snow || (air && index === 0);
      let y = Math.floor((m.y + (fall ? 1 : -1) * m.speed * t % HEIGHT + HEIGHT) % HEIGHT);
      if (gust.strength) {
        const push = gust.push(x,index===9 ? HEIGHT-y : y);
        x += Math.round((x-gust.x)*push);
        y += Math.round((y-(index===9 ? HEIGHT-gust.y : gust.y))*push);
      }
      g.fillStyle(color, 0.36 + 0.22 * wave);
      if (index >= 6) {
        const across = Math.floor((m.x + t*m.speed*2) % WIDTH);
        if (index===6) g.lineStyle(1,color,.33).strokeCircle(x,y,1+i%3);
        if (index===7) g.lineStyle(1,color,.33).lineBetween(across,y,across+7,y+4);
        if (index===8) g.fillRect(across,m.y+wave*3,3+i%7,1);
        if (index===9) g.fillRect(x,HEIGHT-y,2,4).fillRect(x+wave*2,HEIGHT-y+2,2,2);
        if (index===10) g.fillRect(x,y,2,2).fillRect(x,y+4,1,3);
        if (index===11) g.fillRect(x,HEIGHT-y,2,3).fillRect(x+1,HEIGHT-y,2,1);
        if (index===12) g.fillRect(x,y,2,2).fillStyle(color,.12).fillCircle(x,y,4);
      } else if (air && index >= 2 && i >= 40) {
        const side = i % 2 ? WIDTH - 18 : 16;
        g.fillStyle(color, 0.45 + wave * 0.4).fillRect(side - 2, 71 + (i % 3) * 62, 6, 2);
      } else if (air && index === 1 && !water.length && i < 5) {
        const h = 2 + Math.round(1.5 * Math.sin(t * 14 + i));
        g.fillRect(x - 3, y, 2, h).fillRect(x, y, 2, h);
      } else if (water.length && i < 8) {
        g.fillRect(water[i % water.length] * 2 + i - 4, 29 + Math.floor((t * 50 + i * 7) % 27), 2, 4);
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
  keys: readonly string[] = [],
  depth = floor,
  display = depth,
) {
  const theme = mapForFloor(floor);
  // A room seed keeps scenery aligned across clients and redraws.
  const rng = new Phaser.Math.RandomDataGenerator([seed, String(floor)]);
  const key = 'arena-ground';
  const texture = scene.textures.exists(key)
    ? (scene.textures.get(key) as Phaser.Textures.CanvasTexture)
    : scene.textures.createCanvas(key, WIDTH / 2, ART_HEIGHT)!;
  const paint = theme.stage <= 5 ? paintTerrace : paintArena;
  paint(texture.context, theme, rng, keys);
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
  if (announce) announceFloor(scene, display, theme);
}
