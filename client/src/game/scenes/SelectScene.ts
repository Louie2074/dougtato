import { heroGate } from '../unlocks';
import { progress } from '../mastery';
import { type Rules, modeNames } from '../modes';
import { weapons, type WeaponId } from '../data/weapons';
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

  create({rules={mode:'tower',tier:1}}:{rules?:Rules}={}) {
    const access=rules.mode==='custom'?undefined:progress();
    const back=()=>this.scene.start('MenuScene',{choose:rules});
    setActivity('menu');
    playMusic(this, 'music-menu');
    skyline(this);
    let hero = Math.max(0, heroes.findIndex(h => h.name === preference('hero')));
    if(access && !access.heroes.includes(hero))hero=0;
    const footer=this.add.container();
    const pick = (next: number) => {
      hero = next;
      grid.setSelected(hero);
      showAction();
    };
    const grid = characterGrid(this, hero, pick, access?.heroes);
    const begin = (id:WeaponId) => {
      if(access && !access.weapons.includes(id))return;
      savePreference('hero', heroes[hero].name);
      discard();
      resetRun(hero,rules).weapon = id;
      this.scene.start('TowerScene', {});
    };
    const start = () => {
      if(access && !access.heroes.includes(hero))return;
      if(rules.weapon)return begin(rules.weapon);
      grid.root.setVisible(false);
      weaponPicker(this, 'rifle', begin, () => grid.root.setVisible(true),access?.weapons);
    };
    function showAction(){
      const active=!access || access.heroes.includes(hero);
      const action=rules.weapon?'Start with '+weapons[rules.weapon].name:'Choose weapon  >';
      footer.removeAll(true);
      footer.add(button(footer.scene,325,246,287,active?action:'Reach floor '+heroGate(hero)+' to unlock',start,active,active));
    }
    grid.root.add([
      label(this,240,13,modeNames[rules.mode].toUpperCase()+'  /  CHOOSE YOUR HERO',12,gold),
      button(this,91,246,160,'< Change mode',back),footer,
    ]);
    showAction();
    const keydown = (event: KeyboardEvent) => {
      if (event.repeat || !grid.root.visible) return;
      const d = ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -heroColumns, ArrowDown: heroColumns } as Record<string, number>)[event.key];
      if (d) pick((hero + d + heroes.length) % heroes.length);
      if (event.key === 'Escape') back();
      if (event.key === 'Enter') start();
      if (event.key.toLowerCase() === 'g') grid.toggleGear();
    };
    window.addEventListener('keydown', keydown);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('keydown', keydown));
  }
}
