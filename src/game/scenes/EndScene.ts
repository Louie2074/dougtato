import Phaser from 'phaser';
import { resetRun } from '../run';

export class EndScene extends Phaser.Scene {
  constructor() {
    super('EndScene');
  }

  create(data: { won?: boolean }): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#1a1210');
    const won = Boolean(data.won);
    this.add
      .text(width / 2, height / 2 - 16, won ? 'The tower is yours' : 'You fell in the tower', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: won ? '#f0d060' : '#d4543c',
      })
      .setOrigin(0.5);
    const again = this.add
      .text(width / 2, height / 2 + 16, 'Return to the bazaar', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#f4f0e6',
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    again.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      resetRun();
      this.scene.start('BazaarScene');
    });
  }
}
