import { setActivity } from '../../playerAuth';
import { GameScene } from '../display';
import Phaser from 'phaser';
import { playMusic } from '../audio/sfx';
import { skyline } from '../art/skyline';
import { heroes, resetRun } from '../run';
import { preference, savePreference } from '../preferences';
import { discard } from '../checkpoint';
import { button, gold, label } from '../ui/style';
import { characterGrid, heroColumns } from '../ui/select';
import { weaponPicker } from '../ui/weaponPicker';

export class SelectScene extends GameScene {
  constructor() {
    super('SelectScene');
  }

  create() {
    setActivity('menu');
    playMusic(this, 'music-menu');
    skyline(this);
    let hero = Math.max(0, heroes.findIndex(h => h.name === preference('hero')));
    const pick = (next: number) => {
      hero = next;
      grid.setSelected(hero);
      savePreference('hero', heroes[hero].name);
    };
    const grid = characterGrid(this, hero, pick);
    const start = () => {
      grid.root.setVisible(false);
      weaponPicker(this, 'rifle', id => {
        savePreference('hero', heroes[hero].name);
        discard();
        resetRun(hero).weapon = id;
        this.scene.start('TowerScene', {});
      }, () => grid.root.setVisible(true));
    };
    grid.root.add([
      label(this, 240, 13, 'CHOOSE YOUR HERO', 13, gold),
      button(this, 91, 246, 160, '< Back', () => this.scene.start('MenuScene')),
      button(this, 325, 246, 287, 'Choose weapon  >', start, true),
    ]);
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || !grid.root.visible) return;
      const d = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -heroColumns, ArrowDown: heroColumns } as Record<string, number>)[event.key];
      if (d) pick((hero + d + heroes.length) % heroes.length);
      if (event.key === 'Escape') this.scene.start('MenuScene');
      if (event.key === 'Enter') start();
      if (event.key.toLowerCase() === 'g') grid.toggleGear();
    };
    window.addEventListener('keydown', keydown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', keydown));
  }
}
