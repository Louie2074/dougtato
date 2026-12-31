import Phaser from 'phaser';
import { mapForFloor } from '../data/maps';
import { rooms, category, descriptions, prepareSecretTest } from '../secrets';
import { MAX_FLOOR, shopBefore } from '../data/floors';
import { minibosses, finalBoss } from '../data/minibosses';
import { MODIFIERS, attachmentCount, attachmentFull, isAttachment } from '../data/modifiers';
import { gearColors, itemCount } from '../data/gear';
import { gearPanel } from './gear';
import { grantLegendaries } from '../data/shopActions';
import { modLimit, getRun, refreshMaxHp } from '../run';
import { button, gold, label, fitLabel } from './style';

export function playtest(scene: Phaser.Scene, back: () => void, jump: (options: { shopped: boolean; secret?: number; ambush?: boolean; training?: boolean }) => void) {
  const run = getRun();
  const draft = structuredClone(run);
  draft.gold = 1000;
  draft.hp = draft.maxHp;
  const mods = draft.modifiers;
  const root = scene.add.container(0, 0);
  const start = (floor: number, direct: boolean, secret?: number, ambush = false, training = false) => {
    run.testing = true;
    run.locks.fill(null);
    if (draft.items.broken && !run.items.broken) grantLegendaries(draft);
    run.items = draft.items;
    run.equipped = draft.equipped;
    run.abilities = draft.abilities;
    run.modifiers = mods;
    refreshMaxHp();
    run.floor = floor;
    run.gold = draft.gold;
    run.hp = run.maxHp;
    if (secret !== undefined) prepareSecretTest(run, secret);
    jump({ shopped: direct, secret, ambush, training });
  };

  const groups = ['Rewards', 'Trades', 'Dangers'].map((name, i) => ({
    name, color: ['#85edaf', gold, '#ff8b83'][i],
    ids: rooms.map((_, k) => k).filter(k => category(k) === i),
  }));
  let group = groups[0];
  let selected = group.ids[0];
  const floors = Array.from({ length: MAX_FLOOR }, (_, i) => i + 1).filter(f => f % 10);
  let index = Math.max(0, floors.indexOf(run.floor));
  let page = 0;
  const pages = Math.ceil(MODIFIERS.length / 16);
  function show(tab: string) {
    root.removeAll(true);
    root.add(scene.add.rectangle(240, 135, 480, 270, 0x151226).setInteractive());
    ['BOSSES', 'FLOORS', 'SECRET ROOMS', 'LOADOUT'].forEach((name, i) => {
      root.add(button(scene, 66 + i * 116, 18, 110, name, () => show(name), name === tab));
    });
    root.add(button(scene, 65, 248, 90, 'BACK', back));
    const summary =
      '1000g    Mods ' +
      mods.length +
      '/' + modLimit(draft) + '   Items x' +
      itemCount(draft.items) +
      '   Abilities ' +
      draft.equipped.filter(Boolean).length +
      '/2';
    root.add(fitLabel(label(scene, 231, 248, summary, 9, gold), 226));
    root.add(button(scene, 410, 248, 120, 'Training room', () => start(1, true, undefined, false, true), false, true, '#7ce9ce'));

    if (tab === 'FLOORS') {
      root.add([
        label(scene, 198, 43, 'OUTDOORS', 9),
        label(scene, 360, 43, 'DUNGEON', 9),
        label(scene, 450, 43, 'BOSS', 9, gold),
        label(scene, 240, 226, 'Gold underline = shop before combat', 9, gold),
      ]);
      const colors = ['#ff8970', '#ffcd54', '#7edfff', '#8beb83', '#d593ff', '#ffaddd'];
      for (let i = 0; i < MAX_FLOOR; i++) {
        const row = Math.floor(i / 10);
        const x = 126 + (i % 10) * 36, y = 64 + row * 28;
        const color = colors[row];
        if (i % 10 === 0) {
          root.add(fitLabel(label(scene, 57, y, mapForFloor(i + 6).name, 10, color), 94));
        }
        const floor = i + 1;
        root.add(button(scene, x, y, 32, String(floor), () => start(floor, false), false, true, color));
        if (shopBefore(floor)) root.add(scene.add.rectangle(x, y + 10, 24, 2, 0xffcf54));
      }
    } else if (tab === 'SECRET ROOMS') {
      groups.forEach((g, i) => {
        root.add(button(scene, 86 + i * 154, 46, 146, g.name, () => {
          group = g;
          selected = g.ids[0];
          show(tab);
        }, g === group, true, g.color));
      });
      group.ids.forEach((k, i) => {
        root.add(button(scene, 86 + (i % 3) * 154, 73 + Math.floor(i / 3) * 25, 146, rooms[k], () => {
          selected = k;
          show(tab);
        }, selected === k, true, group.color));
      });
      const step = (delta: number) => {
        index = (index + delta + floors.length) % floors.length;
        show(tab);
      };
      root.add([
        fitLabel(label(scene, 240, 195, descriptions[selected], 10), 454),
        button(scene, 30, 218, 34, '<', () => step(-1)),
        label(scene, 85, 218, 'Floor ' + floors[index], 10),
        button(scene, 140, 218, 34, '>', () => step(1)),
        button(scene, 240, 218, 144, 'Enter room', () => start(floors[index], true, selected), true),
        button(scene, 395, 218, 144, 'Ambush now', () => start(floors[index], true, undefined, true), false, true, '#ff8b83'),
      ]);
    } else if (tab === 'BOSSES') {
      root.add(label(scene, 240, 54, 'Choose a boss to start immediately. Shops are skipped.', 10));
      const fights = [...Object.values(minibosses), finalBoss];
      fights.forEach((boss, i) => {
        const x = 130 + (i % 2) * 220,
          y = 93 + Math.floor(i / 2) * 53;
        const floor = (i + 1) * 10;
        root.add([
          scene.add.image(x - 82, y, boss.key).setScale(i === 5 ? 1.15 : 1.8),
          label(scene, x + 22, y - 14, 'Floor ' + floor + '   /   ' + boss.hp + ' HP', 9, boss.color),
          button(scene, x + 22, y + 7, 154, boss.name, () => start(floor, true)),
        ]);
      });
    } else {
      root.add([
        label(scene, 82, 54, 'WEAPON MODS', 10, gearColors[0]),
        button(scene, 240, 54, 140, 'ITEMS', () => gearPanel(scene, root, draft, 'items', true,
          () => show(tab), () => { mods.splice(modLimit(draft)); }), false, true, gearColors[1]),
        button(scene, 398, 54, 140, 'ABILITIES', () => gearPanel(scene, root, draft, 'abilities', true,
          () => show(tab)), false, true, gearColors[2]),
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
