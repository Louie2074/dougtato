import Phaser from 'phaser';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#1a1a1a');

    this.add
      .text(this.scale.width / 2, this.scale.height / 2, 'Dougtato', {
        fontFamily: 'sans-serif',
        fontSize: 48,
        color: '#ffffff',
      })
      .setOrigin(0.5);
  }
}
