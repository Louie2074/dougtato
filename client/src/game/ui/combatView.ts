import { roundColor } from '../art/hostileRounds';
import { dressed } from '../art/wardrobe';
import { fusionTexture } from '../art/fusion';
import { guardianKeys } from '../journey';
import { drawSealStrike, drawBarrier, enemyArms, mutationMark } from './enemyTells';
import { castFx } from './castFx';
import { meleePoses } from './strikes';
import { meleeWeapon, weaponKey, weapons } from '../data/weapons';
import { pets } from '../pets';
import { selectedPet, readCollection } from '../collection';
import { scenery } from './scenery';
import { haptic } from '../mobile';
import { battleDetails } from './details';
import {footstep, glow, tracks} from './atmosphere';
import {quality} from '../preferences';
import {isAttachment} from '../data/modifiers';
import { LEFT, WIDTH, TOP, BOTTOM, HEIGHT, ART_HEIGHT } from '../field';
import { fireTrail, flameJet } from './fire';
import { GRENADE_MS } from '../data/modifiers';
import { mixer } from '../audio/mix';
import { ENEMY_IDS, type EnemyId } from '../data/enemies';
import { muralPoint } from '../art/arena';
import { districtFor } from '../data/floors';
import { finalBoss, guardians } from '../data/minibosses';
import { preference, reducedEffects as minimal } from '../preferences';
import { textStyle } from '../display';
import {drawObject} from './breakables';
import { drawPatch } from './terrain';
import { enemyTexture } from '../art/enemies';
import Phaser from 'phaser';
import { playSfx } from '../audio/sfx';
import type { CombatEffect, EntityView, PlayerView } from '../campaign';
import { evolutions } from '../evolutions';
import { heroTexture } from '../run';

// Give each biome a pitch range without duplicating decoded audio.
const enemyPitch = [.94,1.08,1.14,.88,.99,1.04,.83,1.19,.91,.89,1.07,.93,.86];
const bossSeals = Object.values(guardians);
const warnings = new Set(['arrival', 'root', 'breath', 'blight', 'bloom', 'seal']);
const graphicsDepth = new Map([
  ['icicle', 18], ['umbra', 18], ['rift', 4.5], ['iceGate', 4.5], ['frost', 4.5],
  ['arrival', 4.5], ['root', 4.5], ['breath', 4.5], ['blight', 4.5], ['bloom', 4.5], ['seal', 0],
  ['sealRing', 8.5], ['sealLine', 8.5], ['charge', 4.5], ['trail', 4.5], ['barrier', 5],
]);


// Advect staggered pixel clusters along the aim vector, behind enemy silhouettes.
function paintWarning(g: Phaser.GameObjects.Graphics, entity: Omit<EntityView, 'id'>, pulse: number, keys:readonly string[]) {
  g.clear();
  const { key, radius = 0, angle = 0, phase = 0 } = entity;
  const active = entity.state === 'active';
  const color = active ? 0xc5ff40 : 0xffbe4a;
  if (key === 'arrival') {
    g.lineStyle(1, 0xff864a).strokeCircle(0, 0, 6 + 8 * phase);
    g.fillStyle(0xffcd71).fillRect(-1, -5, 2, 6).fillRect(-1, 3, 2, 2);
  } else if (key === 'seal') {
    const { dx, dy } = muralPoint(phase);
    const ink = parseInt((bossSeals.find(b=>b.key===keys[phase])??bossSeals[phase]).color.slice(1), 16);
    g.setPosition(2 * (120 + dx), TOP + HEIGHT * (101 + dy) / ART_HEIGHT);
    g.lineStyle(2, ink, 0.7 + pulse * 0.2).fillStyle(ink, 0.12 + pulse * 0.06)
      .beginPath().moveTo(0, -30).lineTo(34, 0).lineTo(0, 30).lineTo(-34, 0).closePath().fillPath().strokePath();
  } else if (key === 'breath') {
    const wedge = (start: number, end: number, opacity: number) => {
      g.fillStyle(color, opacity).lineStyle(1, color, 0.85).beginPath().moveTo(0, 0)
        .arc(0, 0, radius, start, end).closePath().fillPath().strokePath();
    };
    if (!active) wedge(angle - 0.23, angle + 1.73, 0.09);
    wedge(angle - 0.23, angle + 0.23, active ? 0.44 : 0.17);
  } else {
    g.lineStyle(1, color).strokeCircle(0, 0, radius);
    g.fillStyle(color, active ? 0.38 : 0.14).fillCircle(0, 0, radius);
    if (key === 'root' && active) {
      for (const x of [-9, 0, 9]) {
        const tip = x ? -10 : -19;
        g.fillStyle(0x236a37).fillTriangle(x - 5, 9, x + 5, 9, x + 2, tip);
        g.fillStyle(0xdeff81).fillTriangle(x - 4, 8, x, 8, x + 2, tip);
      }
    } else if (key === 'bloom') {
      for (let j = 0; j < 4; j++) {
        const a = angle + j * Math.PI / 2;
        g.lineStyle(3, 0x78ffff).lineBetween(23 * Math.cos(a), 23 * Math.sin(a), 36 * Math.cos(a), 36 * Math.sin(a));
      }
    }
  }
}

type Shape = Phaser.GameObjects.Image | Phaser.GameObjects.Arc | Phaser.GameObjects.Graphics;

export function createCombatView(scene: Phaser.Scene, floor: () => number, localId = 'solo', ambush = () => false,
  keys:()=>readonly string[]=guardianKeys,depth:()=>number=floor) {
  const faceKey=(e:Pick<EntityView,'key'|'wear'>)=>e.key===finalBoss.key?
    fusionTexture(scene,keys(),(e.wear??100)<=25?2:(e.wear??100)<=50?1:0):e.key;
  // Shade only the scenery, beneath terrain warnings, players and shots.
  const traces=tracks(scene);
  const details=battleDetails(scene,floor,keys);
  const props = scenery(scene);
  const arms = enemyArms(scene);
  const kit=scene.add.graphics().setDepth(11.5);
  const hues:Record<string,number>={sidecar:0xffd978,spark:0x45ffff,dart:0x99ff69,pocket:0xc57dff,scatter:0xff9558,acid:0xadff22,wavegun:0xff8ed5,cryo:0x8dedff,tesla:0x51bcff,missile:0xff4233,mortar:0xa99887,plasma:0xe46eff,flamethrower:0xff7821,grenade:0x97c947,rail:0x4ef4f4};
  let lights=0,bursts=0;
  const strikes = meleePoses();
  function fittings(p:PlayerView,y:number,aim:number){
    let slot=0;
    const dx=Math.cos(aim),dy=Math.sin(aim),flip=dx<0?-1:1;
    for(const id of p.loadout?.modifiers??[]){
      if(!isAttachment(id))continue;
      const side=[4,-4,0,5][slot]*flip;
      const length=id==='rail'?12:['mortar','grenade','missile'].includes(id)?8:6;
      const width=length===8?5:3;
      const base=[4,6,10,-4][slot++]-(p.firing&&!lowFX?3:0);
      if (meleeWeapon(p)) {
        const a = p.x + (base+2)*dx - side*dy, b = y + (base+2)*dy + side*dx;
        kit.fillStyle(0x100b23).fillRect(a-2,b-2,5,5).fillStyle(hues[id]).fillRect(a-1,b-1,3,3);
        continue;
      }
      const x=p.x+base*dx-side*dy,b=y+base*dy+side*dx;
      kit.lineStyle(width+2,0x100b23).lineBetween(x,b,x+dx*length,b+dy*length)
       .lineStyle(width,0x71647c).lineBetween(x,b,x+dx*length,b+dy*length)
       .lineStyle(width,hues[id]).lineBetween(x+dx*(length-3),b+dy*(length-3),x+dx*length,b+dy*length);
    }
  }
  const dark=scene.add.graphics().setDepth(12);
  const dusk = scene.add.rectangle(0, 0, 480, 270, 0x150525, 0.46)
    .setOrigin(0).setScrollFactor(0).setDepth(0).setVisible(false);
  const walks = new Map<string, { x: number; y: number; distance: number; lastMove: number }>();

  function stride(id: string, player: PlayerView) {
    const { x, y } = player;
    const now = scene.time.now;
    const walk = walks.get(id) ?? { x, y, distance: 0, lastMove: now };
    const delta = Math.hypot(x - walk.x, y - walk.y);
    // Ignore teleports and allow a brief gap between network snapshots.
    if (player.down || delta > 24 || now - walk.lastMove > 110) {
      walk.distance = 0;
    } else if (delta > 0) {
      const before = walk.distance;
      walk.distance = (before + delta) % 36;
      if (id === localId && Math.floor(before / 18) !== Math.floor((before + delta) / 18)) {
        playSfx(scene, footstep(floor()), .1, walk.distance < 18 ? .94 : 1.04);
      }
    }
    if (delta > 0) walk.lastMove = now;
    walk.x = x;
    walk.y = y;
    walks.set(id, walk);
    const lift = walk.distance % 18 >= 8;
    const foot = walk.distance < 18 ? '-left' : '-right';
    const rest = !lowFX && !player.down && !player.firing && now - walk.lastMove > 500;
    const phase = (now + player.hero * 271) % 3600;
    const idle = rest && phase < 125 ? '-blink' : rest && phase % 1200 < 510 ? '-idle' : '';
    return { key: (player.loadout?.evolution ?? heroTexture(player.hero)) + (lift ? foot : idle),
      y: y - Number(lift), grip: idle ? 1 : 0 };
  }

  const collection = readCollection();
  const own = selectedPet(collection);
  const outfit = collection.wardrobe;
  const companions = new Map<string, Phaser.GameObjects.Image>();
  function follow(id: string, player: PlayerView) {
    if (collection.hidePets || player.down || player.vanished || player.connected === false) return;
    const pet = id === localId ? own ?? pets.find(p => p.floor === player.pet)
      : pets.find(p => p.floor === player.pet);
    if (!pet) return;
    let sprite = companions.get(id);
    if (!sprite) {
      sprite = scene.add.image(player.x - 18, player.y, id===localId ? dressed(scene,pet.key,outfit?.pet) : pet.key).setDepth(7);
      companions.set(id, sprite);
    }
    const dx = player.x - sprite.x, dy = player.y - sprite.y;
    const distance = Math.hypot(dx,dy);
    const flying = [20,50,60,70,80,120,130].includes(pet.floor);
    const beat = lowFX ? 0 : Math.sin(scene.time.now / (flying ? 155 : 85));
    if (distance > 20) {
      const step = (1 - 20 / distance) * (distance > 90 ? 1 : 1 - Math.exp(-scene.game.loop.delta / 70));
      sprite.x += dx * step;
      sprite.y += dy * step;
    }
    if (Math.abs(dx) > 3) sprite.setFlipX(dx > 0);
    // Keep the extra motion out of firefights. Use the follower sprite itself.
    const still = scene.time.now - (walks.get(id)?.lastMove ?? scene.time.now);
    const u = !lowFX && !player.firing && still > 1800 ? ((still-1800) % 8000) / 1100 : 0;
    if (u > 0 && u < 1) {
      const pose = Math.sin(Math.PI*u);
      if (pet.floor === 10) sprite.setScale(1 + pose*.2, 1 - pose*.15);
      else if (pet.floor === 30) sprite.setAngle(9*pose*Math.sin(u*10*Math.PI));
      else if (flying) sprite.setAngle(16*pose*Math.sin(u*2*Math.PI));
      else sprite.setScale(1,1+pose*.14);
    } else if (sprite.angle || sprite.scaleX !== 1 || sprite.scaleY !== 1) sprite.setScale(1).setAngle(0);
    sprite.setVisible(true).setAlpha(id === localId ? 1 : .75);
    sprite.setDisplayOrigin(9, Math.round(flying ? 11 + beat * 2 : 1 + (distance > 21 ? Math.abs(beat)*3 : 0)));
    shadows.fillStyle(0x100b1e,.33).fillEllipse(sprite.x,sprite.y+10,12,4);
  }
  const views = new Map<string, Shape>();
  let localHurt = false, wasClear = false;
  const shadows = scene.add.graphics().setDepth(4);
  const trail = scene.add.graphics().setDepth(6);
  const edge = scene.add.graphics().setDepth(29).setScrollFactor(0);
  const faces = [0,1].map(() => scene.add.image(0,0,finalBoss.key).setVisible(false).setScrollFactor(0).setDepth(30));
  function pointToBoss(entity: EntityView, index: number) {
    const camera = scene.cameras.main;
    const dx = entity.x - camera.scrollX - 240, dy = entity.y - camera.scrollY - 135;
    const distance = Math.hypot(dx,dy);
    const t = Math.min(219 / Math.abs(dx), 100 / Math.abs(dy));
    const x = Math.round(240 + dx*t), y = Math.round(135 + dy*t);
    const u = dx/distance, v = dy/distance;
    edge.fillStyle(0x171022).fillCircle(x,y,10).lineStyle(1,0xffce71).strokeCircle(x,y,10);
    edge.fillStyle(0xffce71).fillTriangle(x+u*18,y+v*18,x+u*10-v*4,y+v*10+u*4,x+u*10+v*4,y+v*10-u*4);
    const face = faces[index].setTexture(faceKey(entity)).setPosition(x,y).setVisible(true);
    face.setScale(15/Math.max(face.width,face.height));
  }
  const warning = scene.add.graphics().setDepth(17);
  const sparks = scene.add.particles(0, 0, 'bullet', {
    emitting: false, maxAliveParticles: 120, speed: { min: 28, max: 85 },
    lifespan: 320, scale: { start: 0.9, end: 0 }, gravityY: 110, tint: [0xff7445, 0xffce51, 0xfff2bf],
  }).setDepth(16);
  if (!scene.anims.exists('boom')) {
    scene.anims.create({
      key: 'boom', frames: scene.anims.generateFrameNumbers('boom', { start: 0, end: 3 }),
      frameRate: 14, repeat: 0,
    });
  }
  const chips = scene.add.particles(0, 0, 'fleck', {
    emitting: false, maxAliveParticles: 80, speed: { min: 40, max: 100 },
    lifespan: 145, scale: { start: 1, end: 0 }, tint: [0xff9942, 0xffec8c, 0xffffff],
  }).setDepth(15);
  let lastEffect = -1;
  let localRun: string | undefined;
  const message = scene.add.text(240, 47, '', { ...textStyle, fontSize: '11px', stroke: '#171226', strokeThickness: 3 })
    .setOrigin(.5).setDepth(39).setScrollFactor(0).setVisible(false);
  let messageUntil = 0, streakTier = 0;
  function announce(text: string, color: string, duration = 1100) {
    streakTier = 0;
    message.setY(47).setText(text).setColor(color).setVisible(true);
    messageUntil = scene.time.now + duration;
  }
  const lanes = scene.add.graphics().setDepth(4.5);
  let lanesUntil = 0;

  function finishTween(target: Phaser.GameObjects.GameObject, config: Omit<Phaser.Types.Tweens.TweenBuilderConfig, 'targets'>) {
    scene.tweens.add({ ...config, targets: target, onComplete: () => target.destroy() });
  }

  let injuryUntil = 0, bearing = 0;
  let listenerX = 240;
  const pan = (x: number) => (x - listenerX) / 260;
  let auraLabels=0;
  function animate(effect: CombatEffect) {
    if (effect.id <= lastEffect) return;
    lastEffect = effect.id;
    details.event(effect);
    const { x, y, kind, color, radius, text, to } = effect;
    const calm = minimal();
    if (effect.cue) mix([effect.cue], scene.time.now, (key, gain) => playSfx(scene, key, gain));
    if (kind === 'damage' && effect.aim !== undefined && effect.owner && effect.owner === localRun) {
      bearing = effect.aim;
      injuryUntil = scene.time.now + 310;
    }
    if (kind === 'blast' && !calm) scene.events.emit('blast-wind',x,y,radius ?? 32);
    if (effect.parry && !calm) {
      const slash = scene.add.graphics().setPosition(x,y).setDepth(16).setRotation((effect.aim ?? 0) + 1.1);
      slash.fillStyle(0x82efff,.7).fillTriangle(-15,1,3,-3,15,0)
        .fillStyle(0xffffff).fillRect(-13,-1,29,2).fillRect(-1,-6,2,12);
      finishTween(slash, { alpha:0, scaleX:1.5, scaleY:.2, duration:165 });
    }
    if (effect.ability) return castFx(scene, effect.ability, effect, calm);
    if (kind === 'swing') return strikes.begin(effect, scene.time.now);
    if (kind === 'stampede') {
      const dir = x === LEFT ? 1 : -1;
      if (!lanesUntil) {
        announce(dir > 0 ? 'STAMPEDE  >>>' : '<<<  STAMPEDE', '#ffb973', 1800);
        playSfx(scene, 'phase', .25);
      }
      lanesUntil = scene.time.now + 1750;
      lanes.fillStyle(0xff7840, .17).fillRect(LEFT, y - 10, WIDTH, 20);
      for (let i = LEFT + 24; i < LEFT + WIDTH; i += 68)
        lanes.lineStyle(2, 0xffb06a, .85).lineBetween(i, y - 4, i + dir * 6, y).lineBetween(i, y + 4, i + dir * 6, y);
      return;
    }
    if (kind === 'graze') {
      if (to && effect.owner === localRun) {
        playSfx(scene, effect.heavy ? 'flyby' : 'graze', effect.heavy ? .31 : .18, 1,
          effect.heavy ? Math.sign(x-to.x) * .48 : pan(x));
        if (!calm) {
          const angle = Math.atan2(y - to.y, x - to.x);
          const line = scene.add.rectangle(x, y, 22, 1, 0xffffff).setRotation(angle).setDepth(16);
          finishTween(line, { alpha: 0, scaleX: .1, duration: 155 });
        }
      }
      return;
    }
    if (!wasClear && effect.streak && effect.owner === localRun && !lanesUntil) {
      announce(effect.streak + ' KILL STREAK', '#ffdc70');
      streakTier = effect.streak === 10 ? 1 : effect.streak === 25 ? 2 : 3;
      playSfx(scene, 'streak', .32, [1, 1.2, 1.5][streakTier - 1]);
    }
    if (kind === 'pool') {
      const pool = scene.add.graphics().setDepth(3);
      pool.fillStyle(0xa8ff39, 0.24).fillCircle(x,y,25).lineStyle(1,0xb0ff4a,0.75).strokeCircle(x,y,25);
      if (!calm) for(let i=0;i<10;i++) pool.fillStyle(0xd7ff79,0.65)
        .fillRect(x+Math.round(Math.sin(i*4)*i*2), y+Math.round(Math.cos(i*4)*i*2),3,2);
      finishTween(pool, { alpha: 0, delay: 2500, duration: 500 });
    }
    if (kind === 'cryo' && to) {
      const jet = scene.add.graphics().setDepth(7);
      const aim = Math.atan2(to.y-y,to.x-x);
      for(let i=-4;i<=4;i++){
        const a = aim+i*0.12;
        const tx=x+Math.cos(a)*92, ty=y+Math.sin(a)*92;
        jet.lineStyle(calm ? 1 : 4,0x54cfff,0.4).lineBetween(x,y,tx,ty);
        jet.fillStyle(0xe0ffff).fillRect(tx,ty,3,3);
      }
      finishTween(jet, { alpha: 0, duration: 290 });
    }
    if (kind === 'grenade' && to) {
      const shell = scene.add.graphics().setDepth(13);
      const mark = scene.add.graphics().setDepth(5);
      const draw = (t: number) => {
        const px = Math.round(x + (to.x - x) * t), py = Math.round(y + (to.y - y) * t);
        const lift = calm ? 0 : Math.round(88 * t * (1 - t));
        mark.clear().lineStyle(1, color ?? 0xffbd55, 0.8).strokeCircle(to.x, to.y, 6)
          .fillStyle(0x150e21, 0.55).fillEllipse(px, py, 10, 4);
        shell.setPosition(px, py - lift).clear()
          .fillStyle(0x1b1224).fillRect(-4, -5, 8, 10).fillRect(-5, -3, 10, 6)
          .fillStyle(color ?? 0xb8c54f).fillRect(-3, -3, 6, 6)
          .fillStyle(0x415234).fillRect(-3, 1, 6, 2)
          .fillStyle(0xffef92).fillRect(-2, -3, 2, 2)
          .fillStyle(0xff7b22).fillRect(-2, -6, 4, 2);
        if (!calm) shell.fillStyle(0xffdb52).fillRect(1, -8, 2, 2).fillRect(-3, -10, 1, 1);
      };
      draw(0);
      scene.tweens.addCounter({ from: 0, to: 1, duration: GRENADE_MS,
        onUpdate: tween => draw(tween.getValue() ?? 0),
        onComplete: () => { shell.destroy(); mark.destroy(); } });
    }
    if (!calm && kind === 'muzzle' && to) {
      const flash = scene.add.image(x, y, 'flash').setDepth(12).setRotation(Math.atan2(y - to.y, x - to.x));
      const w=weapons[effect.weapon ?? 'rifle'];
      const width=Math.min(1.85, Math.max(.55,w.damage/12));
      const height=w.pellets>1?1.6:w.pierce>1?.42:Math.min(1,w.delay/280);
      const energy = effect.charge ?? 0;
      flash.setTint(energy === 1 ? 0xfff4db : w.color).setScale(width + energy * .45, height + energy * .42);
      finishTween(flash, { scaleX: 0.35, scaleY: 0.15, alpha: 0, duration: Math.min(110,50+w.damage*2) });
    }
    if (!calm && (kind === 'spark' || (kind === 'damage' && !effect.cue && color !== 0xff5484))) {
      const w=effect.weapon && weapons[effect.weapon];
      const burst=kind==='spark' || color===0xff667a ? 6 : w ? Math.min(7,Math.ceil(w.damage/4)) : 3;
      chips.setParticleTint(w?.color ?? (kind==='spark'?color:undefined) ?? 0xffce85);
      chips.explode(burst, x, y);
    }
    if (kind === 'kill') {
      if (!calm) sparks.explode(4, x, y);
      if (!calm && effect.species) {
        const key = effect.species;
        const n = ENEMY_IDS.indexOf(key as EnemyId);
        const ghost = scene.add
          .image(x, y, enemyTexture(scene, floor(), key))
          .setScale(1.4)
          .setDepth(12);
        const sink = ['digger', 'shield', 'brute', 'bulwark', 'mauler', 'mason'].includes(key);
        const rise = ['lich', 'caller', 'mender', 'shade'].includes(key);
        const burst = ['bomber', 'bloater', 'splitter', 'nest'].includes(key);
        const slide = ['runner', 'charger', 'swarmling', 'flanker', 'spearman'].includes(key);
        const vanish = key === 'blinker' || key === 'shade';
        const armor = ['shield', 'plated', 'bulwark', 'warlord', 'swordsman', 'mauler', 'rifleman'].includes(key);
        if (key === 'lich') ghost.setTint(0x91ffad);
        if (key === 'mimic') ghost.setTint(0xffdd77);
        if (key === 'sniper' || key === 'spitter') {
          const ray = scene.add.rectangle(x, y, 32, 2, key === 'sniper' ? 0xff4a58 : 0x92ed60).setDepth(13);
          finishTween(ray, { scaleX: 0, angle: 90, duration: 180 });
        }
        const shards = [0xff8a45, 0xffc53d, 0x84edff, 0xb5fc55, 0xa775ff, 0xff83bc, 0x76e8ff, 0xf3ff82, 0xffc471, 0xbaff84, 0xffbc5b, 0xff7283, 0x76ffe3][
          districtFor(floor())
        ];
        finishTween(ghost, {
          angle: sink ? 0 : ((n % 7) - 3) * 28,
          y: y + (rise ? -23 : sink ? 10 : -4),
          x: x + (slide ? 15 : 0),
          scaleY: rise ? 2.5 : burst ? 2 : 0.05,
          scaleX: vanish ? 0.02 : burst ? 2 : sink ? 1.55 : 0.15,
          alpha: 0,
          duration: 230 + n * 4,
        });
        const pieces = effect.overkill ? (quality === 2 ? 10 : 6) : 4;
        for (let i = 0; i < pieces; i++) {
          const a = n * .72 + i * 2 * Math.PI / pieces;
          const bit = scene.add
            .rectangle(x, y, armor ? 7 : 3, armor ? 5 : 3, key === 'mimic' ? 0xffcf42 : armor ? 0xbbcde2 : shards)
            .setDepth(14);
          finishTween(bit, {
            x: x + Math.cos(a) * (effect.overkill ? 32 : burst ? 25 : 17),
            y: y + (rise ? -27 : sink ? 11 : Math.sin(a) * (effect.overkill ? 29 : burst ? 24 : 15)),
            angle: n * 24,
            alpha: 0,
            duration: 290,
          });
        }
      }
    }
    if (!calm && quality===2 && ['muzzle','blast','chain','rail'].includes(kind) && bursts++<12){
      const light=scene.add.graphics().setDepth(.6).setPosition(x,y);
      glow(light,0,0,color??(kind==='chain'?0x63cbff:0xff9e46),kind==='blast'?65:32,.23);
      scene.tweens.add({targets:light,alpha:0,duration:180,onComplete:()=>light.destroy()});
    }
    if (!calm && kind === 'blast') {
      const blast = scene.add.sprite(x, y, 'boom').setDepth(15).setScale(1.5);
      blast.once(Phaser.Animations.Events.ANIMATION_COMPLETE, () => blast.destroy()).play('boom');
    }
    if (!calm && to && kind === 'kill') {
      if (effect.xp && !lowFX) {
        const mote = scene.add.rectangle(x+4,y-6,4,4,0x66d6ff).setAngle(45).setDepth(16);
        finishTween(mote, { x: to.x, y: to.y, angle: 225, scale: 0.5, duration: 460, ease: 'Quad.in' });
      }
      if (!text) return;

      const coin = scene.add.circle(x, y, 3, 0xffc42b).setStrokeStyle(1, 0xfff4a5).setDepth(16);
      scene.tweens.add({targets:coin,y:y-14,scaleX:.35,duration:115,ease:'Quad.out',yoyo:true});
      finishTween(coin, { x: to.x, y: to.y, scale: 0.35, delay: 235, duration: 350, ease: 'Quad.in' });
    }
    if (to && (kind === 'chain' || kind === 'rail')) {
      const beam = scene.add.graphics().setDepth(14);
      const rail = kind === 'rail', hue = color ?? 0x998aff;
      const dx = to.x - x, dy = to.y - y;
      const steps = rail || calm ? 1 : Math.ceil(Math.hypot(dx, dy) / 9);
      let px = x, py = y;
      for (let i = 1; i <= steps; i++) {
        const bend = i === steps ? 0 : ((i + effect.id) % 2 ? 1 : -1) * (2 + i % 3);
        const nx = x + dx * i / steps + (Math.abs(dy) > Math.abs(dx) ? bend : 0);
        const ny = y + dy * i / steps + (Math.abs(dy) <= Math.abs(dx) ? bend : 0);
        if (!calm) {
          beam.lineStyle(rail ? 5 : 3, hue, 0.32).lineBetween(px, py, nx, ny);
          if (bend && i % 3 === 0) beam.lineStyle(1, hue).lineBetween(nx, ny, nx - bend, ny + 2 * bend);
        }
        beam.lineStyle(1, calm ? hue : 0xeaffff).lineBetween(px, py, nx, ny);
        px = nx;
        py = ny;
      }
      if (rail && !calm) chips.explode(5, to.x, to.y);
      finishTween(beam, { alpha: 0, duration: rail ? 145 : 110 });
    }
    if (radius) {
      const ring = scene.add.circle(x, y, radius, color ?? 0xff7445, calm ? .04 : .12)
        .setStrokeStyle(1, color ?? 0xff7445).setDepth(14);
      finishTween(ring, { alpha: 0, duration: kind === 'revive' ? 700 : 240 });
    }
    if (text && ((!effect.heal && kind !== 'damage') || preference('numbers') !== 'off')) {
      const crit=kind==='damage' && color===0xff667a;
      const caption = scene.add.text(x, y + (kind === 'kill' ? 11 : -8), crit?'CRIT '+text:text, {
        ...textStyle, fontSize: kind === 'revive' ? '12px' : crit ? '12px' : '8px',
        color: '#' + (color ?? 0xffdb86).toString(16).padStart(6, '0'),
      }).setOrigin(0.5).setDepth(17);
      if (kind==='aura' && radius && radius>=36) {
        // A borrowed guardian move can coincide with the seal name and Crossfire.
        const offset=10+13*(auraLabels++%3);
        caption.setFontStyle('bold').setStroke('#140e26',3).setY(y-offset);
      }
      const reaction = effect.cue || kind === 'revive';
      const below = reaction && y - scene.cameras.main.scrollY < 57;
      if (reaction) caption.setStroke('#171226', 2).setY(y + (below ? 22 : localId === 'solo' ? -27 : -36));
      if (effect.heal) caption.setStroke('#102237', 2).setY(y - 20);
      if(crit){
        caption.setColor('#ffdb65').setFontStyle('bold').setStroke('#671735',2);
        if(!calm)scene.tweens.add({targets:caption,scale:{from:1.45,to:1},duration:160});
      }
      finishTween(caption, { y: caption.y + (below ? 17 : -17), alpha: 0, duration: 620 });
    }
  }

  let pulse = 0, lowFX = false;
  function renderEntity(id: string, entity: Omit<EntityView, 'id'>) {
    const shard = entity.key === 'icicle' || entity.key === 'umbra';
    const mark = entity.key === 'rift' || entity.key === 'iceGate' || entity.key === 'frost';
    const hue = entity.key.startsWith('danger-') ? roundColor(entity.key.slice(7)) : undefined;
    const hostile = !!hue || entity.key === 'spore' || entity.key === 'ebullet' || entity.key === 'stinger';
    if ((shard || hostile) && entity.speed) {
      // Plot the first viewport crossing, even for diagonal shots from a corner.
      const {scrollX,scrollY} = scene.cameras.main;
      const x = entity.x - scrollX, y = entity.y - scrollY;
      if (x<0 || x>480 || y<15 || y>255) {
        const dx = Math.cos(entity.angle ?? 0), dy = Math.sin(entity.angle ?? 0);
        const distance = Math.max(x<6 ? (6-x)/dx : x>474 ? (474-x)/dx : 0,
          y<21 ? (21-y)/dy : y>249 ? (249-y)/dy : 0);
        const tx = Math.round(x + distance*dx), ty = Math.round(y + distance*dy);
        if (distance>0 && distance<=entity.speed*.5 && tx>=6 && tx<=474 && ty>=21 && ty<=249) {
          const px=scrollX+tx, py=scrollY+ty;
          warning.fillStyle(0x210c26).fillTriangle(px+dx*7,py+dy*7,px-dx*5-dy*6,py-dy*5+dx*6,px-dx*5+dy*6,py-dy*5-dx*6)
            .fillStyle(0xff5639).fillTriangle(px+dx*5,py+dy*5,px-dx*4-dy*4,py-dy*4+dx*4,px-dx*4+dy*4,py-dy*4-dx*4)
            .fillStyle(0xfff3ac).fillRect(px-1,py-1,2,2);
        }
      }
    }
    const round = entity.key === 'bullet' && entity.trailColor !== undefined;
    let view = views.get(id);
    if (!view) {
      const depth = entity.objectKind ? 2 : graphicsDepth.get(entity.key) ?? (entity.terrain ? 1 : undefined);
      if (entity.key === 'food') view = scene.add.image(0, 0, 'food-' + (entity.food ?? 0)).setDepth(6);
      else if (depth !== undefined) view = scene.add.graphics().setDepth(depth);
      else if (entity.key === 'hazard') view = scene.add.circle(0, 0, entity.radius!, entity.tint).setDepth(4.5);
      else {
        const texture = round && entity.weapon && entity.weapon !== 'rifle' && !meleeWeapon(entity) ? 'shot-' + entity.weapon : round ? 'round-' + entity.trailColor : enemyTexture(scene, floor(), entity.key, entity.golden);
        // Keep the local silhouette and weapon readable when the party stacks for a revive.
        const depth = id[0] === 'p' ? 10 : id[0] === 'g' ? 11 : 8;
        view = scene.add.image(0, 0, texture).setDepth(hostile ? 18 : depth + (depth > 8 && id.slice(1) === localId ? 1.5 : 0));
      }
      if (!lowFX && entity.boosted !== undefined && entity.wear === undefined && entity.alpha !== 0) {
        view.setData('arrival', scene.time.now);
      }
      views.set(id, view);
    }
    view.setPosition(entity.x, entity.y);
    if(entity.objectKind && entity.state==='idle')shadows.fillStyle(0x090724,.3).fillEllipse(entity.x+2,entity.y+10,24,7);
    if (view instanceof Phaser.GameObjects.Graphics) {
      if (entity.key==='sealRing' || entity.key==='sealLine') return drawSealStrike(view,entity);
      if (entity.key==='barrier') return drawBarrier(view,entity);
      if(entity.objectKind)return drawObject(view,entity,lowFX);
      if (shard || mark) {
        const ice = entity.key !== 'rift' && entity.key !== 'umbra';
        const bright = ice ? 0x85faff : 0xff80ff;
        const dark = ice ? 0x10286b : 0x200a40;
        view.clear().setRotation(entity.angle ?? 0);
        if (shard) {
          if (!lowFX) view.fillStyle(bright, 0.38).fillRect(-17, -1, 14, 3);
          if (ice) {
            view.fillStyle(dark).fillTriangle(9, 0, -6, -6, -6, 6)
              .fillStyle(bright).fillTriangle(7, 0, -5, -4, -5, 4)
              .fillStyle(0xffffff).fillTriangle(6, 0, -4, -3, -4, 0);
          } else {
            view.fillStyle(dark).fillCircle(0, 0, 6)
              .lineStyle(2, bright).strokeCircle(0, 0, 4)
              .fillStyle(0xffffff).fillRect(2, -1, 3, 2);
          }
        } else {
          const r = entity.radius!;
          const active = entity.state === 'active';
          view.fillStyle(active ? bright : dark, active ? 0.84 : 0.52).fillCircle(0, 0, r)
            .lineStyle(3, dark).strokeCircle(0, 0, r)
            .lineStyle(1.5, bright).strokeCircle(0, 0, r);
          if (entity.key === 'iceGate' && !active) {
            // The top wall may be outside the camera. Carry each lane into view.
            const length = BOTTOM - entity.y;
            view.lineStyle(2, bright, 0.32).lineBetween(r, 0, length, 0);
            for (let x = 32; x < length; x += 56)
              view.lineStyle(2, dark, 0.75).lineBetween(x - 4, -4, x, 0).lineBetween(x, 0, x - 4, 4);
          }
          if (entity.key === 'frost') {
            for (let i = 0; i < 6; i++) {
              const a = i * Math.PI / 3;
              view.lineStyle(2, 0xffffff).lineBetween(0, 0, Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7);
            }
          } else {
            view.lineStyle(2, 0xffffff).lineBetween(r - 4, -4, r + 1, 0).lineBetween(r + 1, 0, r - 4, 4)
              .lineStyle(1, bright).strokeCircle(0, 0, r * 0.5 + pulse);
          }
        }
        return;
      }
      if (warnings.has(entity.key)) return paintWarning(view,entity,pulse,keys());
      const angle = entity.angle ?? 0;
      if (entity.terrain) {
        const frame = lowFX && entity.terrain === 'lava' && entity.state === 'active' ? 'still' : entity.terrain === 'ice' ? 'ice' : entity.state + String(Math.floor(entity.phase! * 20));
        view.setAlpha(entity.alpha ?? 1);
        if (view.name !== frame) {
          drawPatch(view, entity, lowFX);
          view.name = frame;
        }
        return;
      }
      const length = entity.scale;
      if (entity.key === 'trail') {
        fireTrail(view, length, angle, scene.time.now, lowFX);
      } else {
        view.clear().setRotation(angle);
        const r = entity.radius!;
        view.fillStyle(0xff3828, 0.18).fillRect(0, -r, length, r * 2)
          .fillCircle(length, 0, 68).lineStyle(2, 0xff7152, 0.85)
          .lineBetween(0, -r, length, -r).lineBetween(0, r, length, r)
          .strokeCircle(length, 0, 68);
        for (let x = 28; x < length; x += 32)
          view.lineStyle(3, 0xffcf62, 0.9).lineBetween(x - 7, -7, x, 0).lineBetween(x, 0, x - 7, 7);
      }
    } else if (view instanceof Phaser.GameObjects.Image) {
      if (entity.key===finalBoss.key) {
        const key=faceKey(entity);
        if(view.texture.key!==key)view.setTexture(key);
      }
      if (id[0] === 'p' && view.texture.key !== entity.key) view.setTexture(entity.key);
      view.setFlipY(id[0] === 'g' && Math.cos(entity.angle ?? 0) < 0);
      view.setRotation(entity.angle ?? 0).setScale(entity.scale).setTint(entity.tint ?? 0xffffff)
        .setFlipX(entity.flip ?? false).setAlpha(entity.alpha ?? 1);
      if (id[0] === 'g' && entity.radius) view.setDisplaySize(entity.radius, view.height * Math.min(1.7, entity.radius / view.width));
      if ((entity.key==='danger-warAxe' || entity.key==='danger-automaton' || (round && entity.weapon==='sawblade')) && !lowFX) view.setRotation(scene.time.now * .025);
      // Animate only the sprite, keeping the hitbox and hostile shots readable.
      const arrival = view.data?.get('arrival');
      if (arrival !== undefined && !lowFX) {
        const t = Math.min(1, (scene.time.now - arrival) / 300);
        const left = 1 - t;
        const biome = districtFor(floor());
        if (biome === 1) {
          view.y -= 10 * left;
          view.x += Math.sin(t * 12) * left * 6;
        } else if (biome === 4 || biome === 5) {
          view.scaleX *= 1 - left * .65;
          view.scaleY *= 1 + left * .4;
          view.alpha *= .55 + t * .45;
        } else if (biome === 2) {
          view.x -= 10 * left * left;
          view.rotation += Math.sin(t * Math.PI) * .28;
        } else {
          view.scaleY *= 1 - left * .55;
          view.y += 7 * left;
          view.rotation += Math.sin(t * 12) * left * .35;
        }
        if (t === 1) view.data.remove('arrival');
      }
      // Keep the pointed nose on small rounds, but grow toward the circular hitbox.
      view.setBlendMode(entity.flash && !lowFX ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
      if(!lowFX && quality===2 && (round || entity.key==='plasma') && lights++<20)
        glow(shadows,entity.x,entity.y,entity.trailColor??0xcb52ff,entity.key==='plasma'?29:12);
      if(!lowFX && entity.impact!==undefined){
        view.x+=Math.cos(entity.impact)*2;view.y+=Math.sin(entity.impact)*2;
        view.setScale(view.scaleX*1.08,view.scaleY*.91);
      }
      if (entity.golden && entity.alpha !== 0) {
        const x = entity.x, y = entity.y - 16;
        kit.fillStyle(0x713014).fillRect(x-6,y,12,5).fillStyle(0xffd348).fillRect(x-5,y,10,4);
        for (const d of [-4,0,4]) kit.fillRect(x+d-1,y-3,2,4);
        kit.fillStyle(0xfffee5).fillRect(x-1,y,2,2);
        if (!lowFX) glow(shadows, x, entity.y, 0xffc337, 20 + pulse * 3, .22);
      }
      if(entity.wear!==undefined && entity.wear<=50 && entity.alpha!==0 &&
        entity.key !== finalBoss.key && !bossSeals.some(b => b.key === entity.key)){
        const size=entity.scale;
        for(const sign of entity.wear<=25?[-1,1]:[-1]){
          const x=view.x+sign*size*3,y=view.y-size*3;
          kit.lineStyle(Math.max(1,size*.8),0x22182a).lineBetween(x,y,x-sign*size*2,y+size*3).lineBetween(x-sign*size*2,y+size*3,x,y+size*4).lineBetween(x,y+size*4,x-sign*size,y+size*6);
          kit.lineStyle(1,0xffb663).lineBetween(x+1,y,x-sign*size*2+1,y+size*3);
        }
      }
      if (round && entity.scale > 1) view.setScale(1 + (entity.scale - 1) * 0.4, entity.scale * 0.85);
    } else {
      view.setAlpha(entity.alpha ?? 1);
    }
    if (entity.ally) {
      const {x,y}=entity;
      shadows.fillStyle(0x66ffda,.95).fillTriangle(x-3,y-10,x+3,y-10,x,y-7);
      if (entity.radius) shadows.lineStyle(1,0x66ffda,.62).strokeCircle(x,y,entity.radius);
    }
    if (entity.mutation) mutationMark(warning,entity);
    arms.draw(warning,shadows,entity,floor());
    if(entity.boosted)shadows.lineStyle(2,0xffcc52,.85).strokeEllipse(entity.x,entity.y+9,22,6);
    if(entity.key==='commander')shadows.lineStyle(1,0xffcc52,.5).strokeCircle(entity.x,entity.y,90);
    if (entity.tell) {
      const { x, y, facing = 0, tell } = entity;
      const dx = Math.cos(facing),
        dy = Math.sin(facing);
      if(tell==='reflect'||tell==='mirrorWindup'){
        const active=tell==='reflect';
        warning.lineStyle(active?3:1,active?0x71faff:0xffe087).strokeCircle(x,y,16);
        if(active)warning.lineStyle(2,0xffffff).lineBetween(x-6,y+4,x+4,y-6).lineBetween(x+1,y+6,x+6,y+1);
      }
      if(tell==='pull'||tell==='magnetWindup'){
        const active=tell==='pull';
        shadows.lineStyle(2,active?0xff5473:0xffda77,.75).strokeCircle(x,y,116);
        const size=active&&!lowFX?105-(scene.time.now%720)/9:96;
        for(let i=0;i<8;i++){
          const u=Math.cos(i*Math.PI/4),v=Math.sin(i*Math.PI/4);
          shadows.lineStyle(2,0xff8090).lineBetween(x+size*u,y+size*v,x+(size+7)*u-5*v,y+(size+7)*v+5*u)
            .lineBetween(x+size*u,y+size*v,x+(size+7)*u+5*v,y+(size+7)*v-5*u);
        }
      }
      if (tell === 'guard')
        warning
          .lineStyle(4, 0xffda72)
          .beginPath()
          .arc(x, y, 14, facing - 1.1, facing + 1.1)
          .strokePath();
      if (tell === 'laser' || tell === 'veil') {
        const range = tell === 'laser' ? 820 : 82;
        warning
          .lineStyle(1, tell === 'laser' ? 0xff4848 : 0xe99cff, 0.85)
          .lineBetween(x, y, x + range * dx, y + range * dy);
      }
      if (tell === 'buried') warning.lineStyle(2, 0xffab55).strokeCircle(x, y, 12 + pulse * 3);

    }
    if (entity.key === 'plague' || entity.key === 'pod') {
      view.setScale(entity.scale * (1 - 0.03 * pulse), entity.scale * (1 + 0.05 * pulse));
      warning.fillStyle(0xd5ff67, 0.14 + 0.09 * pulse).fillCircle(entity.x, entity.y, 7 + pulse);
    }
    if (entity.key === 'plasma' || entity.key === 'missile') {
      const orb = entity.key === 'plasma';
      const hue = orb ? 0xd478ff : 0xff8e37;
      const a = entity.angle ?? 0;
      trail.fillStyle(hue,0.33).fillCircle(entity.x,entity.y,orb ? 10 + pulse : 5);
      if (!lowFX) {
        const dx = Math.cos(a), dy = Math.sin(a);
        const { x, y } = entity;
        if (orb) {
          trail.lineStyle(6, 0x953aff, 0.42).lineBetween(x, y, x - dx * 31, y - dy * 31)
            .lineStyle(2, 0x8dfaff, 0.95).lineBetween(x, y, x - dx * 23, y - dy * 23);
          const wave = Math.sin(scene.time.now / 45) * 5;
          for (const offset of [wave, -wave]) {
            trail.lineStyle(1, 0xf9b4ff, 0.9).beginPath().moveTo(x, y)
              .lineTo(x - dx * 15 - dy * offset, y - dy * 15 + dx * offset)
              .lineTo(x - dx * 34, y - dy * 34).strokePath();
          }
        } else trail.lineStyle(3,hue,0.62).lineBetween(x,y,x-dx*18,y-dy*18);
      }
    }
    if (hostile || round) {
      const { x, y, angle = 0 } = entity;
      const color = !hostile ? entity.trailColor! :
        entity.key === 'spore' ? 0xeeff54 : entity.key === 'stinger' ? 0xffbf33 : hue ?? 0xff305d;
      const g = hostile ? warning : trail;
      const dx = Math.cos(angle), dy = Math.sin(angle);
      const length = hostile ? 13 : Math.min(30, (entity.speed ?? 0) * 0.066);
      if (hostile) {
        if (!lowFX) g.fillStyle(color, .22 + pulse*.06).fillCircle(x,y,8);
        g.fillStyle(0x210c26,.94).fillCircle(x,y,5)
          .lineStyle(1,color).strokeCircle(x,y,5);
      }
      if (!lowFX) {
        g.lineStyle(hostile ? 5 : 3, color, 0.26).lineBetween(x, y, x - dx * length, y - dy * length);
        const tail = length + 2 + (Number(id.slice(1)) + 3 * pulse) % 5;
        g.fillStyle(color, 0.58).fillRect(Math.round(x - dx * tail), Math.round(y - dy * tail), 2, 2);
      }
      g.lineStyle(hostile ? 2 : 1, color, 0.95).lineBetween(x, y, x - dx * length * 0.72, y - dy * length * 0.72);
    }
  }

  const mix = mixer();
  function play(sounds: readonly string[] = [], effects: readonly CombatEffect[] = [], entities: readonly EntityView[] = []) {
    mix(sounds, scene.time.now, (key, gain) => {
      const hostile = key.startsWith('windup-') || key.startsWith('release-');
      // A snapshot can coalesce several identical warnings. Pan to the closest source.
      let offset = 0, best = Infinity;
      const bossAttack = key.startsWith('attack-');
      if (hostile || bossAttack || key === 'laser' || key === 'buried' || key === 'veil') {
        const id = key.slice(key.indexOf('-')+1);
        for (const e of entities) {
          if (e.key !== id && e.tell !== id && !(bossAttack && e.key === finalBoss.key)) continue;
          const d = Math.abs(e.x-listenerX);
          if (d < best) { best = d; offset = pan(e.x); }
        }
      }
      playSfx(scene, key, gain, hostile ? enemyPitch[districtFor(floor())] : 1, offset);
    });
    auraLabels=0;
    for (const effect of effects) animate(effect);
  }

  return {
    play,
    dissipate: details.dissipate,
    render(players: Record<string, PlayerView>, entities: EntityView[], cleared: boolean,
      sounds: readonly string[] = [], effects: readonly CombatEffect[] = []) {
      edge.clear();
      faces.forEach(face => face.setVisible(false));
      if (!cleared && floor() % 10 === 0) {
        let n = 0;
        const camera = scene.cameras.main;
        for (const e of entities) {
          if (e.wear === undefined || (e.key !== finalBoss.key && !bossSeals.some(b => b.key === e.key))) continue;
          if (Math.abs(e.x-camera.scrollX-240) > 240 || Math.abs(e.y-camera.scrollY-135) > 121) {
            pointToBoss(e,n++);
            if (n === faces.length) break;
          }
        }
      }
      kit.clear();lights=bursts=0;dark.clear();
      traces(floor(),players);
      const me=players[localId];
      localRun = me?.loadout?.runId;
      if (me) listenerX = me.x;
      if (scene.time.now < injuryUntil && !cleared && me && !me.down) {
        const dx = Math.cos(bearing), dy = Math.sin(bearing);
        const radius = 1 / Math.max(Math.abs(dx)/221, Math.abs(dy)/104);
        const x = 240 + dx*radius, y = 135 + dy*radius;
        const alpha = .82 * (injuryUntil-scene.time.now)/310;
        for (let i=-4;i<=4;i++) {
          const bend = i*i*.39, w = 5 - Math.abs(i);
          edge.fillStyle(0xff5161,alpha).fillRect(Math.round(x-dy*i*4-dx*bend)-2,Math.round(y+dx*i*4-dy*bend)-2,
            Math.abs(dx)>.7 ? w : 5, Math.abs(dx)>.7 ? 5 : w);
        }
      }
      if (message.visible && scene.time.now >= messageUntil) message.setVisible(false);
      if (message.visible && streakTier && !lowFX) {
        const age = 1100 + scene.time.now - messageUntil;
        for (let i = 0; i < streakTier; i++) {
          const u = Math.min(1, Math.max(0, (age - 65 * i) / 170));
          const gap = message.width / 2 + 8 + i * 7 + 10 * (1 - u) ** 2;
          edge.fillStyle(i ? 0xffab46 : 0xffe386, u);
          for (const side of [-1, 1]) for (let row = -2; row <= 2; row++)
            edge.fillRect(Math.round(239 + side * (gap + Math.abs(row) * 2)), 46 + row * 2, 3, 2);
        }
      }
      if (lanesUntil && scene.time.now >= lanesUntil) { lanes.clear(); lanesUntil = 0; }
      if (cleared && !wasClear && me && me.hp > 0 && me.hp < me.maxHp * .05) {
        announce('BARELY ALIVE', '#ff9280', 1700);
        message.setY(me.y - scene.cameras.main.scrollY > 155 ? 52 : 188);
      }
      if(cleared&&!wasClear&&me&&!minimal()){
        for(let i=0;i<8;i++){
          const a=i*2.4;
          const gem=scene.add.rectangle(me.x+42*Math.cos(a),me.y+32*Math.sin(a),3,3,i%2?0xffce5c:0x66d6ff).setDepth(15);
          scene.tweens.add({targets:gem,x:me.x,y:me.y,alpha:0,duration:320,delay:i*37,ease:'Quad.in',onComplete:()=>gem.destroy()});
        }
      }

      if(!cleared && me?.loadout?.hexes?.some(h=>h.k===12 && depth()===h.start)){
        for(let dy=-300;dy<300;dy+=4){
          const w=Math.sqrt(Math.max(0,10000-dy*dy));
          dark.fillStyle(0x09051c,.88).fillRect(me.x-520,me.y+dy,520-w,4).fillRect(me.x+w,me.y+dy,520-w,4);
        }
      }
      dusk.setVisible(!cleared && ambush());
      lowFX = minimal();
      props.frame(floor(), entities);
      details.frame(players,entities,cleared);
      pulse = lowFX ? 0 : Math.sin(scene.time.now / 180);
      const entries: [string, Omit<EntityView, 'id'>][] = entities.map(entity =>
        // A separate view ID swaps the crate graphics for the enemy sprite on wake.
        entity.tell === 'chest'
          ? ['disguise' + entity.id, { ...entity, objectKind: 'crate', state: 'idle', phase: 1 }]
          : ['e' + entity.id, entity]);
      shadows.clear();
      trail.clear();
      if (cleared && !wasClear) playSfx(scene, 'clear');
      wasClear = cleared;
      for (const [id, sprite] of companions) {
        if (!players[id]) { sprite.destroy(); companions.delete(id); }
        else sprite.setVisible(false);
      }
      for (const [id, player] of Object.entries(players)) {
        follow(id, player);
        if (id === localId) {
          if (player.hurt && !localHurt) haptic('damage');
          if (player.hurt && !localHurt && !lowFX && preference('shake') !== 'off')
            scene.cameras.main.shake(75, 0.003, false);
          localHurt = !!player.hurt;
        }
        shadows.fillStyle(0x100b1e, 0.42).fillEllipse(player.x, player.y + 10, 21, 6);
        const pose = stride(id, player);
        if(id===localId)pose.key=dressed(scene,pose.key,outfit?.hero);
        entries.push(['p' + id, { ...player, ...pose, scale: 1.6, flip: Math.cos(player.aim) < 0,
          tint: player.down ? 0x646077 : player.hurt ? 0xff6666 : 0xffffff,
          alpha: player.down ? 0.55 : player.vanished?.25:1 }]);
        if (!player.down) {
          const path=player.loadout?.evolution;
          if(path){
            const color=parseInt(evolutions[path][0].slice(1),16);
            shadows.lineStyle(1,color,.72).strokeEllipse(player.x,player.y+10,24,8);
            if(player.loadout?.shield)shadows.lineStyle(1,color,.76).strokeCircle(player.x,player.y,16);
            if(!lowFX)for(let i=0;i<3;i++){
              const phase=(scene.time.now/960+i/3)%1;
              trail.fillStyle(color,1-phase).fillRect(Math.round(player.x+Math.sin(i*2+phase*3)*13),Math.round(player.y+9-phase*24),2,2);
            }
          }
          const attack = meleeWeapon(player) ? strikes.pose(player, scene.time.now, trail, lowFX) : undefined;
          const angle = attack?.angle ?? player.aim;
          fittings(player, pose.y + pose.grip, angle);
          if(player.flaming&&!lowFX&&quality===2)glow(shadows,player.x+36*Math.cos(player.aim),player.y+36*Math.sin(player.aim),0xff7316,44,.17);
          if (player.flaming) flameJet(trail, player, scene.time.now, lowFX);
          const recoil = !lowFX && player.firing ? (player.loadout?.modifiers.some(isAttachment) ? 3 : 2) : 0;
          const offset = attack ? attack.length / 2 : -recoil;
          entries.push(['g' + id, { ...player, x: player.x + Math.cos(angle) * offset,
            y: pose.y + pose.grip + Math.sin(angle) * offset, key: id===localId ? dressed(scene,weaponKey(player),outfit?.weapon) : weaponKey(player), angle, radius: attack?.length, scale: 1 }]);
        }
      }
      if (cleared) entries.push(['stairs', { x: 240, y: 155, key: 'stairs', scale: 1 }]);
      const present = new Set(entries.map(([id]) => id));
      for (const [id, view] of views) if (!present.has(id)) { view.destroy(); views.delete(id); }
      warning.clear();
      arms.reset();
      for (const [id, entry] of entries) renderEntity(id, entry);
      play(sounds, effects, entities);
    },
    clear(preserveFloor = false) {
      if (!preserveFloor) { details.reset(); props.clear(); }
      injuryUntil = 0;
      message.setVisible(false);
      lanes.clear();
      lanesUntil = 0;
      edge.clear();
      faces.forEach(face => face.setVisible(false));
      for (const view of views.values()) view.destroy();
      kit.clear();lights=bursts=0;dark.clear();
      dusk.setVisible(false);
      views.clear();
      for (const pet of companions.values()) pet.destroy();
      companions.clear();
      strikes.clear(); walks.clear(); traces(1,{});wasClear=false;
      shadows.clear();
      localHurt = wasClear = false;
      trail.clear();
      warning.clear();
      arms.reset();
      sparks.killAll();
      chips.killAll();
      lastEffect = -1;
    },
  };
}
