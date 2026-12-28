import { abilityPreview } from '../preview';
import Phaser from 'phaser';
import type { ShopAction } from '../data/shopActions';
import { isCurse, abilities, abilityIds, gearColors, itemCount, itemIds, items } from '../data/gear';
import { type RunState } from '../run';
import { button, gold, label, muted } from './style';

export function gearPanel(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  run: RunState,
  kind: 'items' | 'abilities',
  free: boolean,
  back: () => void,
  changed: () => void,
  send?: (action: ShopAction) => void,
) {
  const panel = scene.add.container(0, 0);
  parent.add(panel);
  const passive = kind === 'items';
  const color = gearColors[passive ? 1 : 2];
  function render(index: number) {
    panel.removeAll(true);
    const title = passive ? 'ITEMS   /   ' + itemCount(run.items) + ' owned' : 'ABILITIES   /   Q + E';
    panel.add([
      scene.add.rectangle(240, 135, 480, 270, 0x151226).setInteractive(),
      label(scene, 15, 16, title, 12, color).setOrigin(0, 0.5).setFontStyle('bold'),
      label(scene, 465, 16, free ? 'PLAYTEST' : run.gold + ' GOLD', 11, gold).setOrigin(1, 0.5),
    ]);
    const itemList = free ? itemIds : itemIds.filter((id) => run.items[id]);
    const powerList = free ? abilityIds : run.abilities;
    const entries = passive ? itemList.map((id) => items[id][0]) : powerList.map((id) => abilities[id][0]);
    panel.add(
      button(scene, 68, 243, 108, '< Back', () => {
        panel.destroy();
        back();
      }),
    );
    const page = Math.floor(index / 25);
    if (entries.length > 25) panel.add(button(scene, 277, 16, 136,
      page ? '< Items  2 / 2' : 'Items  1 / 2 >', () => render(page ? 0 : 25)));
    entries.slice(page * 25, page * 25 + 25).forEach((name, i) => {
      const cols = 5;
      const x = 240 + ((i % cols) - (cols - 1) / 2) * 93;
      const y = (passive ? 42 : 48) + Math.floor(i / cols) * (passive ? 26 : 32);
      const selected = index === i + page * 25;
      const owned = passive ? run.items[itemList[i + page * 25]] : run.abilities.includes(powerList[i]);
      const bg = scene.add
        .rectangle(x, y, 88, 22, selected ? 0x46395e : 0x28223e)
        .setStrokeStyle(1, selected ? parseInt(color.slice(1), 16) : 0x524662)
        .setInteractive({ useHandCursor: true })
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => render(i + page * 25));
      const caption = label(
        scene,
        x,
        y,
        name + (passive && owned ? ' x' + owned : ''),
        9,
        passive && isCurse(itemList[i + page * 25]) ? '#ff829c' : owned || selected ? color : muted,
      );
      caption.setScale(Math.min(1, 82 / caption.width));
      panel.add([bg, caption]);
    });
    if (passive) {
      const id = itemList[index];
      const [name, desc] = items[id];
      const count = run.items[id] ?? 0;
      const cursed = isCurse(id);
      panel.add([
        label(scene, 240, 175, name + '   /   x' + count, 11, color),
        label(scene, 240, 193, cursed ? desc : desc + ' per copy', 10),
        label(scene, 240, 212, cursed ? 'CURSED   /   Once per run' : 'Passive   /   Unlimited stacks   /   No rifle slots used', 9, cursed ? '#ff829c' : muted),
      ]);
      if (free)
        panel.add(
          button(
            scene,
            349,
            243,
            220,
            cursed ? 'Take curse' : 'Add copy',
            () => {
              run.items[id] = count + 1;
              changed();
              render(index);
            },
            true, !cursed || !count,
          ),
        );
      if (free)
        panel.add(
          button(
            scene,
            177,
            243,
            96,
            'Remove 1',
            () => {
              run.items[id] = count - 1;
              render(index);
            },
            false,
            count > 0,
          ),
        );
    } else {
      const id = powerList[index];
      const [name] = abilities[id];
      const { desc, cooldown } = abilityPreview(id, run);
      const owned = run.abilities.includes(id);
      panel.add([
        label(scene, 240, 110, name + '   /   ' + cooldown, 11, color),
        label(scene, 240, 131, desc, 10),
        label(
          scene,
          240,
          156,
          owned
            ? 'Choose a slot to equip or remove. You keep all purchases.'
            : 'Choose a slot to equip. Replacing an ability keeps it unlocked.',
          9,
          muted,
        ),
      ]);
      run.equipped.forEach((active, i) => {
        const key = i === 0 ? 'Q' : 'E';
        const x = 129 + 222 * i;
        panel.add([
          label(scene, x, 180, key + '   /   ' + (active ? abilities[active][0] : 'Empty'), 10, color),
          button(
            scene,
            x,
            204,
            208,
            (active === id ? 'Unequip ' : 'Equip ') + key,
            () => {
              if (send) return send({ type: 'equip', id, slot: i });
              if (!owned) {
                run.abilities.push(id);
              }
              const previous = run.equipped.indexOf(id);
              if (previous >= 0) run.equipped[previous] = null;
              run.equipped[i] = active === id ? null : id;
              changed();
              render(index);
            },
            true,
          ),
        ]);
      });
    }
  }
  render(0);
}
