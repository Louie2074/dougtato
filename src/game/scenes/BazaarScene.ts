import Phaser from 'phaser';
import { playMusic } from '../audio/sfx';
import { rollShop, type Modifier } from '../data/modifiers';
import { drawShop } from '../ui/shop';
import { getRun } from '../run';
import { bindPause } from './PauseScene';

export class BazaarScene extends Phaser.Scene {
  private shop?: Phaser.GameObjects.Container;
  private offers: Modifier[] = [];

  constructor() {
    super('BazaarScene');
  }

  create(): void {
    playMusic(this, 'music-shop');
    bindPause(this);
    this.offers = rollShop(0, getRun().modifiers);
    this.refreshShop();
  }

  private refreshShop(): void {
    this.shop?.destroy();
    this.shop = drawShop(
      this,
      0,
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
      () => {
        getRun().floor = 1;
        this.scene.start('TowerScene');
      },
    );
  }
}
