import Phaser from 'phaser';
import type { EntityView } from '../campaign';
import { mapForFloor } from '../data/maps';
import { TOP, LEFT, WIDTH, BOTTOM } from '../field';
import { heroTexture } from '../run';
import { reducedEffects } from '../preferences';

export function scenery(scene: Phaser.Scene) {
  const root = scene.add.container(0, 0).setDepth(-.35);
  const props: Phaser.GameObjects.Image[] = [];
  let level = 0;
  let silhouette: Phaser.GameObjects.Image | undefined;
  function clear() {
    props.length = 0;
    level = 0;
    silhouette = undefined;
    root.removeAll(true);
  }
  function build(floor: number) {
    clear();
    level = floor;
    const map = mapForFloor(floor);
    const outside = map.stage <= 5;
    const rng = new Phaser.Math.RandomDataGenerator(['relics', String(floor)]);
    if (map.stage === 4 || map.stage === 5 || map.stage === 9) {
      silhouette = scene.add.image(240, TOP + 25, map.boss.key).setTint(0x140f28).setTintMode(Phaser.TintModes.FILL);
      silhouette.setScale((map.stage === 4 ? 21 : 32) / silhouette.height);
      root.add(silhouette);
    }
    if (map.stage === 10) return;
    for (let i = 0; i < 4; i++) {
      const x = LEFT + 86 + i * (WIDTH - 172) / 3;
      const y = (i % 2 ? BOTTOM - 55 : TOP + 104) + rng.between(-16, 16);
      if (!outside && i % 2) {
        const bones = scene.add.image(x + 32, y, 'remains').setScale(1.7).setAngle(rng.between(-30,30)).setAlpha(.75);
        const helm = scene.add.image(x + 21, y - 6, heroTexture(rng.between(0, 8)));
        helm.setCrop(0,0,helm.width,Math.floor(helm.height*.38)).setAngle(-24).setAlpha(.82);
        root.add([bones, helm, scene.add.image(x+40,y+8,'gun').setAngle(-18).setAlpha(.6)]);
      }
      const key = outside ? (map.index === 3 || map.index === 0 ? 'fungi' : 'lamp') : i % 2 ? 'lamp' : 'pennon';
      if (key !== 'fungi') {
        const post = scene.add.graphics();
        const h = key === 'pennon' ? 25 : 20;
        post.fillStyle(0x100d21,.5).fillEllipse(x-5,y+h,18,5)
          .fillStyle(0x342334).fillRect(x-10,y-3,4,h+3).fillRect(x-10,y-3,17,3)
          .fillStyle(0x947055).fillRect(x-10,y-3,1,h+3).fillRect(x-10,y-3,17,1);
        root.add(post);
      }
      const prop = scene.add.image(x, y, key).setOrigin(.5, key === 'fungi' ? 1 : 0).setScale(1.55).setAlpha(.8);
      if (key === 'pennon') prop.setTint(parseInt(map.boss.color.slice(1), 16));
      props.push(prop);
      root.add(prop);
    }
  }
  function frame(floor: number, entities: EntityView[]) {
    if (level !== floor) build(floor);
    const calm = reducedEffects();
    if (silhouette) {
      const t = calm ? 0 : scene.time.now / 1200;
      silhouette.setX(240 + Math.sin(t) * 36).setAlpha(.4 + .28 * Math.cos(t));
    }
    for (const prop of props) {
      const last = prop.getData('last') ?? -1000;
      const age = scene.time.now - last;
      if (age >= 400 && entities.some(e => e.trailColor !== undefined && Math.abs(e.x - prop.x) < 11 &&
        Math.abs(e.y - prop.y - (prop.originY ? -6 : 8)) < 12)) {
        prop.setData('last',scene.time.now);
      }
      prop.setAlpha(age < 140 ? 1 : .78);
      prop.setAngle(calm || age > 400 ? 0 : Math.sin(age / 45) * (1 - age / 400) * 30);
    }
  }
  return { clear, frame };
}
