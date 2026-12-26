import Phaser from 'phaser';
import { rollShop, type Modifier } from '../data/modifiers';
import { drawShop } from '../ui/shop';
import { getRun } from '../run';

export class BazaarScene extends Phaser.Scene {
  private shop?: Phaser.GameObjects.Container;
  private offers: Modifier[] = [];

  constructor() {
    super('BazaarScene');
  }

  create(): void {
    const { width, height } = this.scale;
    this.cameras.main.setBackgroundColor('#2a2118');
    this.drawBazaar();

    this.add.image(width / 2 + 90, height / 2 + 10, 'tower').setScale(3);
    this.add.image(width / 2 - 90, height / 2 + 18, 'stall').setScale(3);
    this.add.image(width / 2 - 20, height / 2 + 28, 'player').setScale(2);
    this.add.image(width / 2 - 8, height / 2 + 26, 'gun').setScale(2);

    this.add
      .text(width / 2, 16, 'Dougtato Bazaar', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#f4f0e6',
      })
      .setOrigin(0.5);

    this.add
      .text(width / 2, height - 18, 'Buy gun modifiers, then enter the tower', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#e8d2a8',
      })
      .setOrigin(0.5);

    this.offers = rollShop(0, getRun().modifiers);
    this.refreshShop();

    const enter = this.add
      .text(width / 2 + 90, height / 2 + 52, 'Enter Tower', {
        fontFamily: 'monospace',
        fontSize: '10px',
        color: '#1a1210',
        backgroundColor: '#f0d060',
        padding: { x: 6, y: 3 },
      })
      .setOrigin(0.5)
      .setDepth(80)
      .setInteractive({ useHandCursor: true });

    enter.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      getRun().floor = 1;
      this.scene.start('TowerScene');
    });
  }

  private refreshShop(): void {
    this.shop?.destroy();
    this.shop = drawShop(
      this,
      0,
      'Bazaar Wares',
      this.offers,
      (bought) => {
        this.offers = this.offers.filter((offer) => offer.id !== bought.id);
        this.refreshShop();
      },
      () => {
        this.offers = rollShop(0, getRun().modifiers);
        this.refreshShop();
      },
      () => this.refreshShop(),
    );
  }

  private drawBazaar(): void {
    const { width, height } = this.scale;
    for (let y = 0; y < height; y += 16) {
      for (let x = 0; x < width; x += 16) {
        this.add.image(x, y, 'tile-bazaar').setOrigin(0).setScale(1);
      }
    }
  }
}
