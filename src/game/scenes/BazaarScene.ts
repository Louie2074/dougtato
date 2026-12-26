import Phaser from 'phaser';
import { playMusic } from '../audio/sfx';
import { rollStock, type Stock } from '../data/stock';
import { drawShop } from '../ui/shop';
import { getRun } from '../run';
import { bindPause } from './PauseScene';

export class BazaarScene extends Phaser.Scene {
  private shop?: Phaser.GameObjects.Container;
  private offers!: Stock;

  constructor() {
    super('BazaarScene');
  }

  create(): void {
    playMusic(this, 'music-shop');
    bindPause(this);
    this.offers = rollStock(getRun());
    this.refreshShop();
  }

  private refreshShop(): void {
    this.shop?.destroy();
    this.shop = drawShop(
      this,
      0,
      this.offers,
      (bought) => {
        this.offers.mods = this.offers.mods.filter((offer) => offer.id !== bought.id);
        this.refreshShop();
      },
      () => {
        this.offers = rollStock(getRun(), this.offers.refreshes + 1);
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
