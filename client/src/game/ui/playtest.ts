import Phaser from 'phaser';
import { MAX_FLOOR } from '../data/floors';
import { minibosses, finalBoss } from '../data/minibosses';
import { MODIFIERS, attachmentCount, attachmentFull, isAttachment } from '../data/modifiers';
import { gearColors, itemCount } from '../data/gear';
import { gearPanel } from './gear';
import { grantLegendaries } from '../data/shopActions';
import { modLimit, getRun, refreshMaxHp } from '../run';
import { button, gold, label } from './style';

export function playtest(scene: Phaser.Scene, back: () => void, jump: (direct: boolean) => void) {
  const run = getRun();
  const draft = structuredClone(run);
  const mods = [...run.modifiers];
  const root = scene.add.container(0, 0);
  const start = (floor: number, direct: boolean) => {
    run.testing = true;
    run.locks.fill(null);
    if (draft.items.broken && !run.items.broken) grantLegendaries(draft);
    run.items = draft.items;
    run.equipped = draft.equipped;
    run.abilities = draft.abilities;
    run.modifiers = mods;
    refreshMaxHp();
    run.floor = floor;
    run.gold = 1000;
    run.hp = run.maxHp;
    jump(direct);
  };

  let page = 0;
  const pages = Math.ceil(MODIFIERS.length / 16);
  function show(tab: string) {
    root.removeAll(true);
    root.add(scene.add.rectangle(240, 135, 480, 270, 0x151226).setInteractive());
    ['BOSSES', 'FLOORS', 'LOADOUT'].forEach((name, i) => {
      root.add(button(scene, 91 + i * 149, 20, 140, name, () => show(name), name === tab));
    });
    root.add(button(scene, 65, 248, 90, 'BACK', back));
    const summary =
      'Rifle ' +
      mods.length +
      '/' + modLimit(draft) + '   Items x' +
      itemCount(draft.items) +
      '   Abilities ' +
      draft.equipped.filter(Boolean).length +
      '/2';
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
      root.add([
        label(scene, 82, 54, 'WEAPON MODS', 10, gearColors[0]),
        button(
          scene,
          240,
          54,
          140,
          'ITEMS',
          () =>
            gearPanel(
              scene,
              root,
              draft,
              'items',
              true,
              () => show(tab),
              () => { mods.splice(modLimit(draft)); },
            ),
          false,
          true,
          gearColors[1],
        ),
        button(
          scene,
          398,
          54,
          140,
          'ABILITIES',
          () =>
            gearPanel(
              scene,
              root,
              draft,
              'abilities',
              true,
              () => show(tab),
              () => {},
            ),
          false,
          true,
          gearColors[2],
        ),
        label(scene, 240, 81, 'Weapon mods ' + mods.length + '/' + modLimit(draft) + '    Attachments ' + attachmentCount(mods) + '/3', 9),
      ]);
      root.add(button(scene, 100, 208, 176, 'Mods   ' + (page + 1) + ' / ' + pages + '  >', () => {
        page = (page + 1) % pages;
        show(tab);
      }));
      MODIFIERS.slice(page * 16, page * 16 + 16).forEach(({ id, name }, i) => {
        const owned = mods.includes(id);
        root.add(
          button(
            scene,
            66 + (i % 4) * 116,
            104 + Math.floor(i / 4) * 26,
            112,
            name,
            () => {
              if (owned) mods.splice(mods.indexOf(id), 1);
              else mods.push(id);
              show(tab);
            },
            owned,
            owned || (mods.length < modLimit(draft) && !attachmentFull(mods, id)),
            isAttachment(id) ? '#ff975b' : gold,
          ),
        );
      });
      root.add(
        button(scene, 298, 208, 112, 'Clear mods', () => {
          mods.length = 0;
          show(tab);
        }),
      );
      root.add(button(scene, 414, 208, 112, 'Bosses >', () => show('BOSSES'), true));
    }
  }
  show('BOSSES');
  return root;
}
