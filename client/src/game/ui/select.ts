import { dressed } from '../art/wardrobe';
import { floorNumber } from '../modes';
import { heroGate } from '../unlocks';
import Phaser from 'phaser';
import { icon } from '../art/icons';
import { playSfx } from '../audio/sfx';
import { catalog, readCollection } from '../collection';
import { signatures } from '../data/signatures';
import { paths, evolutions } from '../evolutions';
import { reducedEffects } from '../preferences';
import { heroes, heroTexture } from '../run';
import { button, fitLabel, gold, label, muted, onTap } from './style';

export const evolutionPrompt = 'Evolve after the third guardian';
export const heroColumns = 4;
const accents = [
  0xffc05d, 0x68e5a2, 0x83bdff, 0xff8c51, 0xfa617e, 0xffda73, 0x84e5ee, 0xff7161, 0xc398fc,
  0x7cf4c8, 0xd3a1ff, 0xbcf574, 0x8ce990, 0x7bf5fe, 0xffbb75, 0xfd9974, 0xff765e, 0xaff1db,
  0xf593e8, 0xffdb76, 0x87c5fc, 0xa6ef81,
];

export function heroLine(hero: number) {
  const h = heroes[hero];
  return {
    name: h.name,
    desc: h.desc,
    stats: h.name === 'Gambler' ? '75–125 HP · 63–93 speed · 7–13 dmg'
      : h.hp + ' HP · ' + h.speed + ' speed · ' + h.damage + ' base damage',
  };
}

export function biography(index: number) {
  const name = heroes[index].name;
  const book = readCollection();
  const high = Math.max(book.totals['floor:' + name] ?? 0, ...book.history.filter(r => r.hero === name).map(r => floorNumber({floor:r.floor,rules:{mode:r.mode??'tower',tier:r.tier??1}})));
  const wins = book.totals['win:' + name] ?? 0;
  const record = high ? `Best Floor ${high}  •  ${wins} ${wins === 1 ? 'win' : 'wins'}` : 'No runs yet';
  const gear = catalog.filter(card => signatures[card.id]?.hero === name);
  return { record, paths: paths[name], gear };
}

export function characterGrid(scene: Phaser.Scene, selected: number, onPick: (hero: number) => void, unlocked?:readonly number[]) {
  const root = scene.add.container();
  const details = scene.add.container();
  const style=readCollection().wardrobe?.hero;
  const portrait = scene.add.image(217, 69, dressed(scene,heroTexture(selected),style)).setScale(4);
  root.add([
    scene.add.rectangle(240, 135, 480, 270, 0x0d0c1c, .85).setInteractive(),
    scene.add.rectangle(325, 68, 288, 83, 0x211b35),
    details, portrait,
  ]);
  if (!reducedEffects()) {
    const sway = scene.tweens.add({ targets: portrait, y: 65, duration: 780, ease: 'Sine.inOut', yoyo: true, repeat: -1 });
    root.once(Phaser.GameObjects.Events.DESTROY, () => sway.remove());
  }
  const boxes = heroes.map((_, i) => {
    const x = 30 + i % heroColumns * 41, y = 41 + Math.floor(i / heroColumns) * 33;
    const box = scene.add.rectangle(x, y, 37, 29, 0x28233c).setInteractive({ useHandCursor: true });
    onTap(box, () => {
      onPick(i);
    });
    root.add([box, scene.add.image(x, y, heroTexture(i) + '-head').setScale(2)]);
    if(unlocked && !unlocked.includes(i)){
      root.add([scene.add.rectangle(x,y,35,27,0x150f27,.6),
        scene.add.rectangle(x,y+8,35,11,0x160f27,.94),
        label(scene,x,y+8,'Floor '+heroGate(i),7,'#ffdc93').setFontStyle('bold')]);
    }
    return box;
  });
  const counter = label(scene, 132, 206, '', 10, muted);
  root.add(counter);
  const line = (x: number, y: number, text: string, size: number, color: string, width: number) =>
    details.add(fitLabel(label(scene, x, y, text, size, color), width));
  let gearOpen = false;
  let activeFlair: Phaser.GameObjects.Container | undefined;
  function setSelected(i: number, card?: number, preview = true) {
    const h = heroLine(i), bio = biography(i), ink = accents[i], color = '#' + ink.toString(16);
    activeFlair?.destroy();
    activeFlair = undefined;
    selected = i;
    counter.setText((i + 1) + ' / ' + heroes.length);
    portrait.setTexture(dressed(scene,heroTexture(i),style));
    details.removeAll(true);
    boxes.forEach((b, n) => b.setStrokeStyle(n === i ? 2 : 1, n === i ? ink : 0x554969)
      .setFillStyle(n === i ? 0x50384e : 0x28233c));
    details.add(scene.add.circle(217, 67, 34, ink, .17));
    line(360, 39, h.name, 14, color, 208);
    line(360, 55, h.stats, 10, '#fff3d5', 208);
    const [perk, ...rest] = h.desc.split(' / ');
    line(360, rest.length ? 71 : 77, perk, 10, '#91edca', 208);
    line(360, 84, rest.join(' • '), 9, muted, 208);
    line(360, 100, bio.record, 9, gold, 208);
    const tab = (gear: boolean) => button(scene, gear ? 398 : 252, 126, 141,
      gear ? 'Signature gear' : 'Evolve after boss 3', () => { gearOpen = gear; setSelected(i,undefined,false); }, gear === gearOpen);
    details.add([tab(false), tab(true)]);
    if (preview && card === undefined) {
      playSfx(scene, 'hero-' + h.name, .24);
      if (!reducedEffects()) {
        const vampire = h.name === 'Vampire', gun = h.name === 'Gunslinger';
        const flair = scene.add.container(217,70);
        root.add(flair);
        if (vampire) {
          for (const x of [-21,0,21]) flair.add(scene.add.image(x, x ? -8 : -19,'petBat').setScale(1.25));
          portrait.setAlpha(.2);
        } else if (gun) flair.add(scene.add.image(0,0,'weapon-revolver').setScale(1.7));
        else flair.add(icon(scene,h.name === 'Doug' ? 'shield' : bio.gear[0]?.id ?? 'guard',0,0,color).setScale(1.25));
        if (!vampire) flair.setPosition(236,85);
        const anim = scene.tweens.add({targets:flair, y:flair.y-16, angle:gun?360:0,
          scale:{from:vampire ? .5 : .8,to:1.2}, duration:390,ease:'Quad.out',
          onUpdate:t => {flair.alpha=Math.min(1,(1-t.progress)*4); if (vampire) portrait.alpha=.2+.8*t.progress;},
          onComplete:()=>flair.destroy()});
        flair.once('destroy',()=>{anim.remove(); if (portrait.active) portrait.setAlpha(1);});
        activeFlair = flair;
      }
    }
    if (!gearOpen) {
      bio.paths.forEach((id, j) => {
        const y = 164 + j * 41, [c, a, b] = evolutions[id];
        details.add([scene.add.rectangle(325, y, 288, 38, 0x211b35), scene.add.image(204, y, dressed(scene,id,style)).setScale(2)]);
        line(345, y - 11, id, 11, c, 238);
        line(345, y + 1, a, 9, muted, 238);
        line(345, y + 12, b, 9, muted, 238);
      });
      return;
    }
    details.add(scene.add.rectangle(391,184,155,78,0x211b35));
    const current = card ?? Math.max(0, bio.gear.findIndex(g => g.tier === 4 && !signatures[g.id].evolution));
    bio.gear.forEach((entry, j) => {
      const x = 194 + j % 5 * 26, y = 157 + Math.floor(j / 5) * 27;
      const box = scene.add.rectangle(x, y, 24, 24, 0x28233c)
        .setStrokeStyle(1, j === current ? 0xffcf62 : 0x554969)
        .setInteractive({ useHandCursor: true });
      onTap(box, () => setSelected(i, j));
      details.add([box, icon(scene, entry.id, x, y, color).setScale(1.3)]);
    });
    const entry = bio.gear[current];
    if (entry) {
      const source = signatures[entry.id].evolution ?? h.name;
      line(391, 152, source + ' • ' + (entry.kind === 'ability' ? 'Ability' : entry.tier === 4 ? 'Legendary' : 'Item'), 9, muted, 150);
      line(391, 167, entry.name, 11, gold, 150);
      const desc = label(scene, 391, 198, entry.desc, 9).setWordWrapWidth(147);
      details.add(desc.setScale(Math.min(1, 48 / desc.height)));
    }
  }
  setSelected(selected,undefined,false);
  return { root, setSelected, toggleGear: () => { gearOpen = !gearOpen; setSelected(selected,undefined,false); } };
}
