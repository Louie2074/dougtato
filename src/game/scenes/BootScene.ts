import Phaser from 'phaser';
import { createPixelTextures } from '../art/pixels';
import { resetRun } from '../run';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    createPixelTextures(this);
    resetRun();
    this.scene.start('BazaarScene');
  }
}
