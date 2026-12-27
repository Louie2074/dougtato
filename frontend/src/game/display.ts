import Phaser from 'phaser';

// Keep a 480×270 viewport. Match the backing canvas to the display, capped
// at 1080p so dense screens don't require a full 4K render every frame.
const pixels = Math.min(window.innerWidth / 480, window.innerHeight / 270) * window.devicePixelRatio;
export const resolution = Math.min(4, Math.max(2, Math.ceil(pixels)));

export const textStyle = { resolution, fontFamily: '"Courier New", monospace' };

export class GameScene extends Phaser.Scene {
  init(_data?: unknown) {
    this.cameras.main.setOrigin(0, 0).setScroll(0, 0).setZoom(resolution);
  }
}
