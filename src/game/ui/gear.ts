import type { Stock } from '../data/stock';
import Phaser from 'phaser';
import { abilities, abilityIds, gearColors, itemCount, itemIds, items } from '../data/gear';
import { type RunState } from '../run';
import { button, gold, label, muted } from './style';

export function gearPanel(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  run: RunState,
  kind: 'items' | 'abilities',
  stock: Stock | true,
  back: () => void,
  changed: () => void,
) {
  const free = stock === true;
  let inventory = !free && !stock.abilities.length && kind === 'abilities';
  const rarity = ['', 'BASIC', 'RARE', 'EPIC'];
  const colors = ['', '#fff0d5', '#75d5ff', '#eba1ff'];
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
    const sale = !free && !inventory;
    const itemList = free ? itemIds : inventory ? itemIds.filter((id) => run.items[id]) : stock.items;
    const powerList = free ? abilityIds : inventory ? run.abilities : stock.abilities;
    const entries = passive ? itemList.map((id) => items[id][0]) : powerList.map((id) => abilities[id][0]);
    panel.add(
      button(scene, 68, 243, 108, '< Back', () => {
        panel.destroy();
        back();
      }),
    );
    if (!free) {
      const count = passive ? Object.values(run.items).filter(Boolean).length : run.abilities.length;
      panel.add(
        button(
          scene,
          240,
          16,
          132,
          inventory ? 'Shop offers' : 'Owned (' + count + ')',
          () => {
            inventory = !inventory;
            render(0);
          },
          false,
          inventory ? passive || stock.abilities.length > 0 : count > 0,
        ),
      );
    }
    if (sale) {
      entries.forEach((name, i) => {
        const item = itemList[i],
          power = powerList[i];
        const [cost, tier] = passive
          ? [items[item][2], items[item][3]]
          : [abilities[power][3], abilities[power][4]];
        const sold = passive ? stock.sold.has(item) : run.abilities.includes(power);
        const x = passive ? 69 + i * 114 : 129 + i * 222;
        const y = passive ? 88 : 65;
        const bg = scene.add
          .rectangle(x, y, passive ? 106 : 208, passive ? 102 : 64, index === i ? 0x46395e : 0x28223e)
          .setStrokeStyle(index === i ? 2 : 1, index === i ? parseInt(color.slice(1), 16) : 0x524662)
          .setInteractive({ useHandCursor: true })
          .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => render(i));
        panel.add([
          bg,
          label(scene, x, y - (passive ? 39 : 19), rarity[tier], 8, colors[tier]),
          label(scene, x, y - (passive ? 24 : 2), name, 10, color).setFontStyle('bold'),
          label(
            scene,
            x,
            y + (passive ? 39 : 17),
            sold ? (passive ? 'SOLD' : 'OWNED') : cost + 'g',
            10,
            sold ? muted : run.gold >= cost ? gold : '#ff958f',
          ),
        ]);
        if (passive) panel.add(label(scene, x, y + 6, items[item][1], 9, muted).setWordWrapWidth(96));
      });
      if (passive)
        panel.add(
          label(scene, 240, 153, 'One copy per offer   /   Roll all in the main shop to restock', 9, muted),
        );
    } else {
      entries.forEach((name, i) => {
        const cols = passive ? 4 : 5;
        const x = 240 + ((i % cols) - (cols - 1) / 2) * (passive ? 115 : 93);
        const y = (passive ? 42 : 48) + Math.floor(i / cols) * (passive ? 26 : 32);
        const selected = index === i;
        const owned = passive ? run.items[itemList[i]] : run.abilities.includes(powerList[i]);
        const bg = scene.add
          .rectangle(x, y, passive ? 110 : 88, 22, selected ? 0x46395e : 0x28223e)
          .setStrokeStyle(1, selected ? parseInt(color.slice(1), 16) : 0x524662)
          .setInteractive({ useHandCursor: true })
          .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => render(i));
        const caption = label(
          scene,
          x,
          y,
          name + (passive && owned ? ' x' + owned : ''),
          9,
          owned || selected ? color : muted,
        );
        caption.setScale(Math.min(1, (passive ? 104 : 82) / caption.width));
        panel.add([bg, caption]);
      });
    }
    if (passive) {
      const id = itemList[index];
      const sold = !free && stock.sold.has(id);
      const [name, desc, cost] = items[id];
      const count = run.items[id] ?? 0;
      panel.add([
        label(scene, 240, 175, name + '   /   x' + count, 11, color),
        label(scene, 240, 193, desc + ' per copy', 10),
        label(scene, 240, 212, 'Passive   /   Unlimited stacks   /   No pistol slots used', 9, muted),
      ]);
      if (!inventory)
        panel.add(
          button(
            scene,
            349,
            243,
            220,
            free ? 'Add copy' : sold ? 'Sold out' : 'Buy +1   ' + cost + 'g',
            () => {
              if (!free) {
                if (sold || run.gold < cost) return;
                run.gold -= cost;
                stock.sold.add(id);
              }
              run.items[id] = count + 1;
              changed();
              render(index);
            },
            true,
            free || (!sold && run.gold >= cost),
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
      const [name, desc, seconds, cost] = abilities[id];
      const owned = run.abilities.includes(id);
      panel.add([
        label(scene, 240, 110, name + '   /   ' + seconds + 's base cooldown', 11, color),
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
            (active === id ? 'Unequip ' : owned || free ? 'Equip ' : 'Buy ' + cost + 'g + equip ') + key,
            () => {
              if (!owned) {
                if (!free && run.gold < cost) return;
                if (!free) run.gold -= cost;
                run.abilities.push(id);
              }
              const previous = run.equipped.indexOf(id);
              if (previous >= 0) run.equipped[previous] = null;
              run.equipped[i] = active === id ? null : id;
              changed();
              render(index);
            },
            true,
            free || owned || run.gold >= cost,
          ),
        ]);
      });
    }
  }
  render(0);
}
