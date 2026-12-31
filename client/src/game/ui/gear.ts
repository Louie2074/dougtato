import { itemLimit } from '../data/eligibility';
import { itemEffect } from '../data/weapons';
import { signatures } from '../data/signatures';
import { icon } from '../art/icons';
import { abilityPreview, preview } from '../preview';
import Phaser from 'phaser';
import type { ShopAction } from '../data/shopActions';
import { isCurse, abilities, abilityIds, gearColors, itemCount, itemIds, items } from '../data/gear';
import { heroName, equipAbility, refreshMaxHp, type RunState } from '../run';
import { button, fitLabel, gold, label, muted } from './style';

export function gearPanel(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  run: RunState,
  kind: 'items' | 'abilities',
  free: boolean,
  back: () => void,
  addedItem?: () => void,
  send?: (action: ShopAction) => void,
) {
  const panel = scene.add.container(0, 0);
  parent.add(panel);
  const passive = kind === 'items';
  const color = gearColors[passive ? 1 : 2];
  let heroOnly = false;
  const personal = (id: string) => !heroOnly || signatures[id]?.hero === heroName(run);
  const owner = (id: string) => signatures[id] ? '  ·  ' + (signatures[id].evolution ?? signatures[id].hero) : '';
  function render(index: number) {
    panel.removeAll(true);
    const title = passive ? 'ITEMS   /   ' + itemCount(run.items) + ' owned' : 'ABILITIES   /   Q + E';
    panel.add([
      scene.add.rectangle(240, 135, 480, 270, 0x151226).setInteractive(),
      label(scene, 15, 16, title, 12, color).setOrigin(0, 0.5).setFontStyle('bold'),
      free ? button(scene, 421, 15, 94, heroOnly ? 'Show all' : 'Hero gear', () => {
        heroOnly = !heroOnly;
        render(0);
      }, heroOnly) : label(scene, 465, 16, run.gold + ' GOLD', 11, gold).setOrigin(1, 0.5),
    ]);
    const itemList = free ? itemIds.filter(personal) : itemIds.filter((id) => run.items[id]);
    const powerList = free ? abilityIds.filter(personal) : run.abilities;
    const entries = passive ? itemList.map((id) => items[id][0]) : powerList.map((id) => abilities[id][0]);
    panel.add(
      button(scene, 68, 243, 108, '< Back', () => {
        panel.destroy();
        back();
      }),
    );
    if (!entries.length) {
      panel.add(label(scene, 240, 132, passive ? 'No items yet' : 'No abilities yet', 12, muted));
      return;
    }
    const size = passive ? 25 : 10;
    const page = Math.floor(index / size);
    const pages = Math.ceil(entries.length / size);
    const start = page * size;
    if (pages > 1) panel.add([
      button(scene, 215, 15, 60, '< Prev', () => render(((page + pages - 1) % pages) * size)),
      label(scene, 277, 15, (page + 1) + ' / ' + pages, 10, color),
      button(scene, 339, 15, 60, 'Next >', () => render(((page + 1) % pages) * size)),
    ]);
    entries.slice(start, start + size).forEach((name, i) => {
      const entry = start + i;
      const cols = 5;
      const x = 240 + ((i % cols) - (cols - 1) / 2) * 93;
      const y = (passive ? 42 : 48) + Math.floor(i / cols) * (passive ? 26 : 32);
      const selected = index === entry;
      const owned = passive ? run.items[itemList[entry]] : run.abilities.includes(powerList[entry]);
      const bg = scene.add
        .rectangle(x, y, 88, 22, selected ? 0x46395e : 0x28223e)
        .setStrokeStyle(1, selected ? parseInt(color.slice(1), 16) : 0x524662)
        .setInteractive({ useHandCursor: true })
        .on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => render(entry));
      const caption = label(
        scene,
        x,
        y,
        name + (passive && owned ? ' x' + owned : ''),
        9,
        passive && isCurse(itemList[entry]) ? '#ff829c' : owned || selected ? color : muted,
      );
      fitLabel(caption, 82);
      panel.add([bg, caption]);
    });
    if (passive) {
      const id = itemList[index];
      const [name] = items[id];
      const desc = itemEffect(id, run);
      const count = run.items[id] ?? 0;
      const cursed = isCurse(id);
      const limit = itemLimit(id);
      const accent = cursed ? '#ff829c' : color;
      const change = cursed ? '' : preview(id, run);
      const detail = cursed ? 'CURSED   /   Once per run' : count >= limit ? 'Maximum copies   /   ' + limit
        : limit === 1 ? 'Unique   /   ' + change : change && change !== desc
        ? 'Next copy   /   ' + change : 'Passive   /   Stackable';
      panel.add([
        icon(scene, id, 41, 193, accent).setScale(2.4),
        fitLabel(label(scene, 260, 175, name + '   /   x' + count + owner(id), 11, accent), 388),
        fitLabel(label(scene, 260, 193, desc, 10), 388),
        fitLabel(label(scene, 260, 212, detail, 9, cursed ? accent : muted), 388),
      ]);
      if (free) {
        panel.add([
          button(scene, 349, 243, 220, cursed ? 'Take curse' : 'Add copy', () => {
            run.items[id] = count + 1;
            refreshMaxHp(run);
            addedItem?.();
            render(index);
          }, true, count < limit),
          button(scene, 177, 243, 96, 'Remove 1', () => {
            run.items[id] = count - 1;
            refreshMaxHp(run);
            render(index);
          }, false, count > 0),
        ]);
      }
    } else {
      const id = powerList[index];
      const [name] = abilities[id];
      const { desc, cooldown } = abilityPreview(id, run);
      const owned = run.abilities.includes(id);
      panel.add([
        icon(scene, id, 41, 121, color).setScale(2.4),
        fitLabel(label(scene, 260, 110, name + '   /   ' + cooldown + owner(id), 11, color), 388),
        fitLabel(label(scene, 260, 131, desc, 10), 388),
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
              if (!owned) run.abilities.push(id);
              if (equipAbility(run, id, i)) render(index);
            },
            true,
          ),
        ]);
      });
    }
  }
  render(0);
}
