import { GameScene } from '../display';
import Phaser from 'phaser';
import { playMusic } from '../audio/sfx';
import { skyline } from '../art/skyline';
import { heroes, resetRun } from '../run';
import { preference, savePreference } from '../preferences';
import { discard } from '../checkpoint';
import { button, gold, label } from '../ui/style';
import { characterGrid } from '../ui/select';

export class SelectScene extends GameScene {
  constructor() {
    super('SelectScene');
  }

  create() {
    playMusic(this, 'music-menu');
    skyline(this);
    label(this, 240, 14, 'CHOOSE CHARACTER', 14, gold);
    let hero = Math.max(0, heroes.findIndex(h => h.name === preference('hero')));
    const grid = characterGrid(this, hero, next => {
      hero = next;
      grid.setSelected(hero);
      savePreference('hero', heroes[hero].name);
    }, 48, 158);
    const start = () => {
      savePreference('hero', heroes[hero].name);
      discard();
      resetRun(hero);
      this.scene.start('BazaarScene');
    };
    button(this, 240, 222, 140, 'START', start, true);
    button(this, 240, 250, 100, 'BACK', () => this.scene.start('MenuScene'));
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat) return;
      if (event.key === 'Escape') this.scene.start('MenuScene');
      if (event.key === 'Enter') start();
    };
    window.addEventListener('keydown', keydown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', keydown));
  }
}
