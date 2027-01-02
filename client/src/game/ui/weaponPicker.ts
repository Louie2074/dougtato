import { dressed } from '../art/wardrobe';
import { touchControls, reducedEffects } from '../preferences';
import { readCollection } from '../collection';
import { weaponGate } from '../unlocks';
import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import { weaponIds, weaponKey, weapons, weaponStats, type WeaponId } from '../data/weapons';
import { button, fitLabel, gold, label, muted, onTap } from './style';

export function weaponPicker(scene: Phaser.Scene, current: WeaponId, select: (id: WeaponId) => void, back: () => void, unlocked?:readonly WeaponId[]) {
  const root = scene.add.container(0, 0).setDepth(140).setScrollFactor(0);
  const style=readCollection().wardrobe?.weapon;
  const details = scene.add.container(0, 0);
  let index = weaponIds.indexOf(current);
  const cancel = () => { root.destroy(); back(); };
  const owned=(id:WeaponId)=>!unlocked || unlocked.includes(id);
  const confirm = () => {
    if(!owned(weaponIds[index]))return;
    root.destroy();
    select(weaponIds[index]);
  };
  root.add([
    scene.add.rectangle(240, 135, 480, 270, 0x100f21).setInteractive(),
    label(scene, 240, 15, 'CHOOSE YOUR WEAPON', 14, gold).setFontStyle('bold'),
    scene.add.rectangle(370, 127, 198, 192, 0x231d38),
    details, button(scene, 60, 246, 98, 'Back', cancel),
    label(scene, 188, 240, 'AUTO-AIM', 9, gold),
    label(scene, 188, 252, touchControls() ? 'Hold FIRE without dragging' : 'Hold click on your hero', 9, muted),

  ]);
  const slots = weaponIds.map((weapon, i) => {
    const x = 40 + i % 4 * 64, y = 54 + Math.floor(i / 4) * 49;
    const w = weapons[weapon];
    const box = scene.add.rectangle(x, y, 60, 45, 0x25213b).setInteractive({ useHandCursor: true });
    onTap(box, () => inspect(i));
    const name = w.name.replace('Assault ', '').replace("Knight's ", '').replace(' Launcher', '');
    root.add([box, scene.add.image(x, y - 5, weaponKey({ weapon })).setScale(1.9),
      fitLabel(label(scene, x, y + 13, name, 9, w.reach ? '#ffac88' : '#96dcff'), 56)]);
    if(!owned(weapon)){
      root.add([scene.add.rectangle(x,y-6,57,30,0x160f27,.6),
        label(scene,x,y-6,'Floor '+weaponGate(weapon),9,'#ffdf88').setFontStyle('bold').setStroke('#160f27',2)]);
    }
    return box;
  });
  function inspect(i: number, sound = true) {
    index = (i + weaponIds.length) % weaponIds.length;
    const weapon = weaponIds[index], w = weapons[weapon];
    const accent = '#' + w.color.toString(16);
    if (sound) playSfx(scene, weapon === 'rifle' ? weapon : 'weapon-' + weapon, .21);
    slots.forEach((box, j) => box.setFillStyle(j === index ? 0x45334d : 0x25213b)
      .setStrokeStyle(j === index ? 2 : 1, j === index ? w.color : 0x504965));
    details.removeAll(true);
    const preview = scene.add.image(370,83,dressed(scene,weaponKey({weapon}),style)).setScale(4.6).setAngle(-10);
    if (sound && !reducedEffects()) {
      const move = scene.tweens.add({ targets:preview, angle:{from:w.reach ? -52 : -17,to:-10},
        x:{from: w.reach ? 354 : 370-Math.min(12,4+w.damage/3),to:370}, duration:w.reach ? 210 : 145,ease:'Quad.out' });
      preview.once('destroy',()=>move.remove());
      const glint = scene.add.graphics().setPosition(370,83);
      if (w.reach) glint.lineStyle(3,w.color,.85).beginPath().arc(0,0,38,-.95,.38).strokePath();
      else for (let i=0;i<Math.min(w.pellets,5);i++) {
        const dy = (i-(w.pellets-1)/2)*4;
        glint.lineStyle(2,w.color).lineBetween(39,-6,65+5*(i%2),-9+dy);
        glint.fillStyle(0xfff5ce).fillRect(36,-8,7,4);
      }
      details.add(glint);
      const fade = scene.tweens.add({targets:glint,alpha:0,x:384,duration:215});
      glint.once('destroy',()=>fade.remove());
    }
    const stats = weaponStats(weapon).split(' · ');
    details.add([
      button(scene,370,246,198,owned(weapon)?'Equip weapon':'Reach floor '+weaponGate(weapon)+' to unlock',confirm,owned(weapon),owned(weapon)),
      label(scene, 370, 45, w.reach ? 'MELEE' : 'RANGED', 10, accent),
      preview,
      fitLabel(label(scene, 370, 119, w.name, 14, gold).setFontStyle('bold'), 188),
      label(scene, 370, 145, w.desc, 10).setWordWrapWidth(180),
      scene.add.rectangle(370, 165, 162, 1, 0x493f62),
      label(scene, 370, 181, stats.slice(0, 2).join(' · '), 11, accent),
      fitLabel(label(scene, 370, 202, stats.slice(2).join(' · '), 10, muted), 184),
    ]);
  }
  inspect(index, false);
  const navigate = (e: KeyboardEvent) => {
    const step = ({ ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 } as Record<string, number>)[e.key];
    if (!step && e.key !== 'Escape' && e.key !== 'Enter') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (step) inspect(index + step);
    else if (!e.repeat) e.key === 'Escape' ? cancel() : confirm();
  };
  window.addEventListener('keydown', navigate, true);
  root.once(Phaser.GameObjects.Events.DESTROY, () => window.removeEventListener('keydown', navigate, true));
  return root;
}
