import Phaser from 'phaser';
import { MAX_FLOOR, MAX_MODIFIERS } from '../data/floors';
import { minibosses, finalBoss } from '../data/minibosses';
import { MODIFIERS } from '../data/modifiers';
import { weapons, type Weapon } from '../data/weapons';
import { getRun, refreshMaxHp } from '../run';
import { button, gold, label } from './style';

export function playtest(scene: Phaser.Scene, back: () => void, jump: (direct: boolean) => void) {
  const run = getRun();
  let weapon = run.weapon;
  const mods = [...run.modifiers];
  const root = scene.add.container(0, 0);
  const start = (floor: number, direct: boolean) => {
    run.weapon = weapon;
    run.modifiers = mods;
    refreshMaxHp();
    run.floor = floor;
    run.gold = 1000;
    run.hp = run.maxHp;
    jump(direct);
  };

  function show(tab: string) {
    root.removeAll(true);
    root.add(scene.add.rectangle(240, 135, 480, 270, 0x151226).setInteractive());
    ['BOSSES', 'FLOORS', 'LOADOUT'].forEach((name, i) => {
      root.add(button(scene, 91 + i * 149, 20, 140, name, () => show(name), name === tab));
    });
    root.add(button(scene, 65, 248, 90, 'BACK', back));
    const summary = weapons[weapon].name + '  /  ' + mods.length + ' of 6 mods  /  Full HP  /  1,000g';
    root.add(label(scene, 297, 248, summary, 10, gold));

    if (tab === 'FLOORS') {
      for (let i = 0; i < MAX_FLOOR; i++) {
        root.add(
          button(
            scene,
            42 + (i % 10) * 44,
            58 + Math.floor(i / 10) * 31,
            38,
            String(i + 1),
            () => start(i + 1, false),
            (i + 1) % 10 === 0,
          ),
        );
      }
    } else if (tab === 'BOSSES') {
      root.add(label(scene, 240, 54, 'Choose a boss to start immediately. Shops are skipped.', 10));
      const fights = [...Object.values(minibosses), finalBoss];
      fights.forEach((boss, i) => {
        const x = 130 + (i % 2) * 220,
          y = 93 + Math.floor(i / 2) * 53;
        const floor = (i + 1) * 10;
        root.add([
          scene.add.image(x - 82, y, boss.key).setScale(i === 5 ? 1.15 : 1.8),
          label(scene, x + 22, y - 14, 'F' + floor + '   /   ' + boss.hp + ' HP', 9, boss.color),
          button(scene, x + 22, y + 7, 154, boss.name, () => start(floor, true)),
        ]);
      });
    } else {
      (Object.keys(weapons) as Weapon[]).forEach((key, i) => {
        root.add(
          button(
            scene,
            72 + i * 112,
            55,
            106,
            weapons[key].name,
            () => {
              weapon = key;
              show(tab);
            },
            weapon === key,
          ),
        );
      });
      const selected = weapons[weapon];
      root.add(
        label(
          scene,
          240,
          83,
          selected.damage +
            ' damage' +
            (weapon === 'shotgun' ? ' x 5 pellets' : '') +
            '  /  ' +
            selected.delay +
            ' ms per shot  /  Choose up to six mods',
          9,
        ),
      );
      MODIFIERS.forEach(({ id, name }, i) => {
        const owned = mods.includes(id);
        root.add(
          button(
            scene,
            54 + (i % 5) * 93,
            109 + Math.floor(i / 5) * 32,
            89,
            name,
            () => {
              if (owned) mods.splice(mods.indexOf(id), 1);
              else mods.push(id);
              show(tab);
            },
            owned,
            owned || mods.length < MAX_MODIFIERS,
          ),
        );
      });
      root.add(
        button(scene, 333, 205, 89, 'Clear mods', () => {
          mods.length = 0;
          show(tab);
        }),
      );
      root.add(button(scene, 426, 205, 89, 'Bosses >', () => show('BOSSES'), true));
    }
  }
  show('BOSSES');
  return root;
}
