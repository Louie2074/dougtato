import Phaser from 'phaser';
import type { MapTheme } from '../data/maps';

export function drawArena(scene: Phaser.Scene, theme: MapTheme, boss: boolean, ground?: Phaser.GameObjects.Container) {
  const { width, height } = scene.scale;
  for (let y = 0; y < height; y += 16) {
    for (let x = 0; x < width; x += 16) {
      const tile = scene.add.image(x, y, theme.tile).setOrigin(0).setTint(theme.tint);
      ground?.add(tile);
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = i % 2 === 0 ? Phaser.Math.Between(8, 40) : Phaser.Math.Between(width - 40, width - 8);
    const prop = scene.add.image(x, Phaser.Math.Between(24, height - 16), theme.prop).setDepth(1);
    ground?.add(prop);
  }
  const title = scene.add.text(width - 8, boss ? height - 15 : 5, theme.name, {
    fontFamily: 'monospace', fontSize: '8px', color: '#f4f0e6',
  }).setOrigin(1, 0).setDepth(40);
  return title;
}
