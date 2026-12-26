import Phaser from 'phaser';
import { createPixelTextures } from '../art/pixels';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    createPixelTextures(this);
    this.scene.start('MenuScene');
  }
}
