import { setActivity } from '../../playerAuth';
import { see, track } from '../collection';
import { GameScene } from '../display';
import Phaser from 'phaser';
import { playMusic } from '../audio/sfx';
import { rollStock, type Stock } from '../data/stock';
import { drawShop } from '../ui/shop';
import { button } from '../ui/style';
import { getRun } from '../run';
import { bindPause } from './PauseScene';

export class BazaarScene extends GameScene {
  private pause!: () => void;
  private shop?: Phaser.GameObjects.Container;
  private offers!: Stock;

  constructor() {
    super('BazaarScene');
  }

  create(): void {
    setActivity(0);
    playMusic(this, 'music-shop');
    this.pause = bindPause(this);
    this.offers = rollStock(getRun());
    this.refreshShop();
  }

  private refreshShop(): void {
    this.shop?.destroy();
    see(this.offers.offers,getRun());
    this.shop = drawShop(
      this,
      0,
      this.offers,
      stock => {
        this.offers = stock;
        this.refreshShop();
      },
      () => this.refreshShop(),
      () => {
        getRun().floor = 1;
        track(getRun());
        this.scene.start('TowerScene');
      },
      this.pause,
    );
    this.shop.add(button(this, 207, 17, 76, 'Back to menu', () => this.scene.start('MenuScene')));
  }
}
