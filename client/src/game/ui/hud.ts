import { advanceFloor, floorCount, floorNumber } from '../modes';
import { fusionTexture } from '../art/fusion';
import { signaturesFor, guardianKeys } from '../journey';
import type { Biome } from '../route';
import { specialWaveHud } from './specialWave';
import { waveRules, type WaveView } from '../waves';
import { reducedEffects, touchControls } from '../preferences';
import { playSfx, setBossMusicHealth } from '../audio/sfx';
import { icon } from '../art/icons';
import { levelCost } from '../data/stock';
import { textStyle } from '../display';
import Phaser from 'phaser';
import { MAX_FLOOR } from '../data/floors';
import { mapForFloor } from '../data/maps';
import { getRun, type RunState } from '../run';
import { abilities } from '../data/gear';
import { finalBoss, minibossAt, partnerAt } from '../data/minibosses';
import { fitLabel, label, onTap } from './style';
import type { PlayerView } from '../campaign';

const BAR_W = 64;
const BAR_H = 7;

type HudStats = Pick<RunState, 'rules' | 'hp' | 'maxHp' | 'floor' | 'gold' | 'xp' | 'level' | 'clock' | 'shield' | 'hexes'>;
type CombatHudState = {
  theme?:number;visited?:Biome[];
  wave?:WaveView;
  waveSeconds?: number;
  loadout?: PlayerView['loadout'];
  cleared?: boolean;
  stranded?: boolean;
  boss?: { hp: number; maxHp: number; guard?: number; partnerHp?: number };
};

export function createHud(scene: Phaser.Scene, read: () => HudStats = getRun, proceed: () => void) {
  const root = scene.add.container(0, 0).setDepth(40).setScrollFactor(0);
  const frame = scene.add.graphics();
  frame.fillStyle(0x151124).fillRect(0, 0, 480, 14).fillRect(0, 256, 480, 14);
  frame.fillStyle(0x28203c).fillRect(0, 0, 480, 3).fillRect(0, 257, 480, 2);
  frame.fillStyle(0x655476).fillRect(0, 256, 480, 1);
  for (const x of [139, 189, 266, 301]) frame.fillStyle(0x514467).fillRect(x, 3, 1, 8);
  frame.fillStyle(0x433451).fillRect(270, 10, 28, 2);
  const xp = scene.add.rectangle(270, 10, 1, 2, 0x5ec9ff).setOrigin(0);
  const level = label(scene, 284, 5, '', 8, '#97e2ff').setFontStyle('bold');
  const border = scene.add.rectangle(240, 13, 480, 1, 0x655476);
  const heart = scene.add.image(10, 7, 'hud-heart');
  frame.fillStyle(0x080716).fillRect(18, 2, BAR_W + 2, BAR_H + 2);
  const barBack = scene.add.rectangle(19, 3, BAR_W, BAR_H, 0x422137).setOrigin(0);
  const loss = scene.add.rectangle(19, 3, BAR_W, BAR_H, 0xffe5af).setOrigin(0);
  const barFill = scene.add.rectangle(19, 3, BAR_W, BAR_H, 0xd4543c).setOrigin(0);
  const glass = scene.add.graphics();
  glass.fillStyle(0xffffff, 0.3).fillRect(19, 3, BAR_W, 1);
  glass.fillStyle(0x120c20, 0.32).fillRect(19, 8, BAR_W, 2);
  for (let x = 26; x < 83; x += 8) glass.fillRect(x, 3, 1, BAR_H);
  const hpText = label(scene, 88, 7, '', 9).setOrigin(0, 0.5).setFontStyle('bold');
  const goldText = label(scene, 156, 7, '', 9, '#ffd56b').setOrigin(0, 0.5).setFontStyle('bold');
  const floorText = label(scene, 204, 7, '', 9, '#b8dfff').setOrigin(0, 0.5);
  const alert = label(scene, 133, 7, '', 8).setFontStyle('bold');
  const location = label(scene, 7, 263, '', 9, '#b9e5ff').setOrigin(0, 0.5).setFontStyle('bold');
  const route = scene.add.graphics();
  const nextBoss = scene.add.image(174, 263, finalBoss.key);
  root.add(nextBoss);
  const dial = scene.add.graphics({ x: 366, y: 7 });
  const clock = label(scene, 473, 7, '', 12).setFontStyle('bold').setOrigin(1, 0.5);
  const objective = label(scene, 404, 7, '', 9).setFontStyle('bold');
  const band = scene.add.rectangle(418, 6, 124, 13, 0x34243a);
  const wave = scene.add.container(0, 0, [band, dial, objective, clock]);
  root.add([
    frame, border, xp, level, heart, barBack, loss, barFill, glass, hpText,
    scene.add.image(148, 7, 'hud-coin'), goldText,
    scene.add.image(197, 7, 'hud-floor'), floorText, wave, alert, location, route,
  ]);
  const rim = scene.add.graphics().setDepth(38).setScrollFactor(0);
  for (let i = 0; i < 16; i++) {
    rim
      .lineStyle(2, 0xff223d, 0.52 * (1 - i / 16) ** 2)
      .strokeRect(1 + i * 2, 1 + i * 2, 478 - i * 4, 268 - i * 4);
  }
  let previous = 1;
  let priorXp = 0;
  let coins = -1;
  let flashUntil = 0;
  let hitAt = -Infinity;
  let lostFrom = 0;
  let lastFloor = -1, lastTheme=-1, lastVisited='';
  let lastSecond: number | undefined;
  const gear = createLoadoutHud(scene);
  const next = scene.add.container(240, 215).setDepth(62).setScrollFactor(0).setVisible(false);
  const box = scene.add.rectangle(0, 0, 142, 25, 0xffcf62).setStrokeStyle(1, 0xffedac).setScrollFactor(0).setInteractive({ useHandCursor: true });
  next.add([scene.add.rectangle(0, 3, 142, 25, 0xb65d38), box,
    label(scene, 0, 0, touchControls() ? 'CONTINUE  >' : 'CONTINUE  [ENTER]', 11, '#241633').setFontStyle('bold')]);
  const go = () => { if (next.visible) proceed(); };
  onTap(box, go);
  scene.input.keyboard?.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER).on(Phaser.Input.Keyboard.Events.DOWN, go);
  let bossHud: ReturnType<typeof createBossHud> | undefined;
  const event=specialWaveHud(scene);
  const refresh = ({ theme,visited,wave:special, waveSeconds, loadout, cleared = false, stranded = false, boss }: CombatHudState = {}): void => {
    event(waveSeconds && !cleared ? special : undefined);
    if (loadout) {
      gear.refresh(loadout);
      scene.events.emit('ability-pads',loadout);
    }
    gear.setVisible(!!loadout);
    const run = read();
    next.setVisible(cleared && (run.hp > 0 || stranded));
    if (lastFloor !== run.floor || waveSeconds !== lastSecond) {
      wave.setVisible(waveSeconds !== undefined);
      if (waveSeconds !== undefined) {
        const urgent = waveSeconds > 0 && waveSeconds <= 5;
        const color = !waveSeconds ? '#81edc1' : urgent ? '#ff967d' : '#ffcf62';
        const ink = parseInt(color.slice(1), 16);
        band.setFillStyle(!waveSeconds ? 0x16373a : urgent ? 0x522337 : 0x33263c);
        const warning = advanceFloor(run) % 10 === 0;
        const name=special && waveSeconds ? waveRules[special.id].name.toUpperCase() : undefined;
        objective.setText(name ?? (warning ? 'BOSS NEXT' : waveSeconds ? 'SURVIVE' : 'SURVIVED'))
          .setColor(warning ? '#ffaf83' : color);
        fitLabel(objective,60);
        clock.setText(Math.floor(waveSeconds / 60) + ':' + String(waveSeconds % 60).padStart(2, '0'))
          .setColor(urgent ? '#fff0d2' : color);
        dial.clear().fillStyle(ink).fillRect(-3, -5, 7, 11).fillRect(-5, -3, 11, 7);
        dial.fillStyle(0x211629).fillRect(-2, -4, 5, 9).fillRect(-4, -2, 9, 5).fillRect(-3, -3, 7, 7);
        dial.fillStyle(ink).fillRect(0, -3, 1, 4).fillRect(waveSeconds % 2 ? -2 : 0, 0, 3, 1);
        if (urgent && root.visible && (lastSecond === undefined || waveSeconds < lastSecond)) {
          playSfx(scene, waveSeconds % 2 ? 'tick' : 'tock', 0.37);
          if (!reducedEffects()) scene.tweens.add({ targets: clock, scale: 1.12, duration: 85, yoyo: true });
        }
      }
      lastSecond = waveSeconds;
    }
    if (boss) {
      bossHud ??= createBossHud(scene,run.floor,theme??run.floor,visited);
      setBossMusicHealth(boss.hp/boss.maxHp);
      bossHud.refresh(boss.hp, boss.maxHp, boss.partnerHp, boss.guard);
    } else if (bossHud) {
      bossHud.destroy();
      bossHud = undefined;
    }
    const fraction = (run.xp ?? 0)/levelCost(run);
    if (priorXp < 1 && fraction >= 1) flashUntil = scene.time.now + 850;
    priorXp = fraction;
    xp.setAlpha(scene.time.now < flashUntil ? 0.72+0.28*Math.sin(scene.time.now/55) : 1);
    xp.width = 28 * Math.min(1, fraction);
    xp.setFillStyle(fraction>=1 ? 0xffcf62 : 0x5ec9ff);
    level.setText('Lv ' + (run.level ?? 1) + (fraction >= 1 ? '+' : ''));
    fitLabel(level, 30);
    if (lastFloor!==run.floor || lastTheme!==(theme??run.floor) || lastVisited!==(visited?.join()??'')) {
      lastFloor=run.floor;
      lastTheme=theme??run.floor;
      lastVisited=visited?.join()??'';
      const map = mapForFloor(theme??run.floor);
      const perRegion=floorCount(run)/6;
      const stage=(floorNumber(run)-1)%perRegion+1;
      location.setText(map.name+(perRegion>1?' '+stage+'/'+perRegion:''));
      fitLabel(location, 104);
      const boss = map.boss;
      nextBoss.setTexture(boss===finalBoss?fusionTexture(scene,guardianKeys(visited)):boss.key).setScale(12 / Math.max(nextBoss.width, nextBoss.height));
      root.bringToTop(nextBoss);
      route.clear().fillStyle(0x514467).fillRect(120, 263, 54, 1);
      for (let i = 1; i <= perRegion; i++) {
        const x = 120 + (i-1) * 54 / Math.max(1,perRegion-1);
        if (i === stage) {
          route.fillStyle(0xffcf62).fillRect(x - 2, 260, 5, 7).fillRect(x - 3, 261, 7, 5);
          route.fillStyle(0xfff3d5).fillRect(x - 1, 262, 3, 3);
        } else {
          route.fillStyle(i < stage ? 0x80d7d2 : 0x68577e).fillRect(x - 1, 262, 3, 3);
        }
      }
    }
    const hp = Math.max(0, Math.ceil(run.hp));
    const ratio = run.maxHp > 0 ? Phaser.Math.Clamp(run.hp / run.maxHp, 0, 1) : 0;
    const now = scene.time.now;
    const critical = ratio <= 0.15;
    const low = ratio <= 0.35;
    const beat = Math.pow((1 + Math.cos((now * 2 * Math.PI) / (critical ? 570 : 940))) / 2, 4);
    if (ratio < previous) {
      hitAt = now;
      lostFrom = previous;
    }
    previous = ratio;
    const elapsed = now - hitAt;
    const fade = Phaser.Math.Clamp(1 - (elapsed - 140) / 400, 0, 1);
    loss.width = BAR_W * (ratio + Math.max(0, lostFrom - ratio) * fade);
    loss.setVisible(fade > 0 && lostFrom > ratio);
    heart.setScale(1 + (low && !reducedEffects() ? beat * (critical ? 0.48 : 0.28) : 0));
    const danger = critical ? 0.64 + 0.36 * beat : low ? 0.22 + 0.21 * beat : 0;
    rim.setAlpha(Math.max(danger, 0.75 * (1 - elapsed / 190)));
    const accent = critical ? 0xff465d : low ? 0xff9354 : 0xc4a574;
    border.setFillStyle(low ? accent : 0x655476);
    alert.setVisible(low && ratio > 0);
    if (low) {
      alert.setText(critical ? '!!' : '!');
      alert.setColor(critical ? '#ff8491' : '#ffc37a').setAlpha(0.8 + beat * 0.2);
    }
    barFill.width = Math.max(1, Math.round(BAR_W * ratio));
    barFill.setVisible(ratio > 0);
    barFill.setFillStyle(low ? accent : ratio > 0.55 ? 0x64ce91 : 0xe0b040);
    hpText.setText(`${hp}/${run.maxHp}`);
    fitLabel(hpText, 42);
    if(coins>=0&&run.gold!==coins&&!reducedEffects())scene.tweens.add({targets:goldText,scale:1.16,yoyo:true,duration:94});
    coins=run.gold;
    goldText.setText(run.gold < 0 ? '-' : String(run.gold));
    floorText.setText(run.floor > MAX_FLOOR ? `∞ ${run.floor}` : `${run.rules?.mode==='rush'?'Boss':'Floor'} ${floorNumber(run)}/${floorCount(run)}`);
  };

  refresh();
  return {
    refresh,
    hideContinue: () => next.setVisible(false),
    reset(visible: boolean) {
      event();
      root.setVisible(visible);
      rim.setVisible(visible);
      gear.setVisible(false);
      next.setVisible(false);
      bossHud?.destroy();
      bossHud = undefined;
    },
  };
}


function createLoadoutHud(scene: Phaser.Scene) {
  const active=label(scene,240,36,'',9,'#94ffe2').setStroke('#130e23',3).setScrollFactor(0).setDepth(41);
  const cooling = [false, false];
  const slots = ['Q', 'E'].map((key, i) => {
    const x = 265 + 109 * i;
    const artwork = scene.add.container(x + 15, 263);
    const keycap = scene.add.rectangle(x, 263, 12, 10, 0x473660);
    const name = label(scene, x + 22, 263, '', 9).setOrigin(0, 0.5);
    const timer = label(scene, x + 101, 263, '', 8, '#85ebc5').setOrigin(1, 0.5);
    const group = scene.add.container(0, 0, [
      keycap, artwork,
      label(scene, x, 263, key, 9, '#f2cfff').setFontStyle('bold'), name, timer,
    ]).setDepth(41).setScrollFactor(0);
    return { group, name, timer, artwork, keycap };
  });
  return {
    refresh({ equipped, buffs, cooldowns }: NonNullable<PlayerView['loadout']>) {
      active.setText(buffs??"");
      slots.forEach(({ group, name, timer, artwork, keycap }, i) => {
        const id = equipped[i];
        const ms = cooldowns[i] ?? 0;
        if (cooling[i] && id && artwork.name === id && ms === 0 && group.visible) {
          playSfx(scene, i === 0 ? 'readyQ' : 'readyE', 0.28);
        }
        cooling[i] = !!id && ms > 0;
        group.setAlpha(id ? 1 : 0.55);
        if (artwork.name !== (id ?? '')) {
          artwork.removeAll(true).setName(id ?? '');
          if (id) artwork.add(icon(scene, id, 0, 0, '#caa0ff').setScale(0.5));
        }
        name.setText(id ? abilities[id][0] : 'Empty');
        fitLabel(name, 48);
        keycap.setFillStyle(id && ms <= 0 ? 0x28504c : 0x473660);
        const color = ms > 0 ? '#ffcf62' : '#85ebc5';
        const text = !id ? '' : ms > 0 ? Math.ceil(ms / 1000) + 's' : 'READY';
        if (timer.text !== text) timer.setText(text).setColor(color);
      });
    },
    setVisible(visible: boolean) { active.setVisible(visible);slots.forEach(slot => slot.group.setVisible(visible)); },
  };
}

function createBossHud(scene: Phaser.Scene, floor: number, theme:number, visited?:Biome[]) {
  const mini = minibossAt(theme);
  const { name, hp: max } = mini ?? finalBoss;
  const root = scene.add.container(0, 0).setDepth(42).setScrollFactor(0);
  function cracks(x:number,width:number){
    const marks=scene.add.graphics();
    root.add(marks);
    let count=0;
    return (ratio:number)=>{
      const next=ratio<=.25?2:ratio<=.5?1:0;
      if(next===count)return;
      count=next;
      marks.clear();
      root.bringToTop(marks);
      for(let i=0;i<count;i++){
        const a=x+width*(i?.76:.24);
        marks.lineStyle(2,0x1e1025).beginPath().moveTo(a,8).lineTo(a-3,11).lineTo(a,11).lineTo(a-2,14).strokePath()
          .lineStyle(1,0xffddad).lineBetween(a+1,8,a-1,10);
      }
    };
  }
  const partner = partnerAt(floor);
  if (mini && partner) {
    const wear=[cracks(323,73),cracks(400,73)];
    const meters = [mini, partner].map((guardian, i) => {
      const x = 323 + 77 * i;
      const caption = label(scene, x + 36, 5, guardian.name.replace('The ', ''), 8, guardian.color);
      fitLabel(caption, 72);
      const bar = scene.add.rectangle(x, 11, 73, 3, parseInt(guardian.color.slice(1), 16)).setOrigin(0, .5);
      root.add([caption, scene.add.rectangle(x, 11, 73, 3, 0x43354c).setOrigin(0, .5), bar]);
      return bar;
    });
    return {
      refresh(health: number, total = max, other = 0) {
        // The two guardians each start with half the encounter's total HP.
        wear[0](2*(health-other)/total);wear[1](2*other/total);
        meters[0].displayWidth = 146 * (health - other) / total;
        meters[1].displayWidth = 146 * other / total;
      },
      destroy: () => root.destroy(),
    };
  }
  const fracture=cracks(323,150);
  const keys=guardianKeys(visited);
  const portrait=scene.add.image(312,7,mini?.key??fusionTexture(scene,keys));portrait.setScale(13/Math.max(portrait.width,portrait.height));
  let ink=parseInt((mini??finalBoss).color.slice(1),16);
  const frame=scene.add.rectangle(398,10,154,6,0x161027).setStrokeStyle(1,ink);
  root.add([portrait,frame]);
  let last=1,lag=1;
  const title = scene.add.text(398, 5, '', { ...textStyle, fontSize: '8px', color: '#ffe5cb' }).setOrigin(0.5);
  root.add([
    scene.add.rectangle(398, 11, 150, 3, 0x43354c),
    title,
  ]);
  const loss=scene.add.rectangle(323,11,150,3,0xd64b58).setOrigin(0,.5);root.add(loss);
  const trim=scene.add.graphics();root.add(trim);
  const points=mini?Math.floor(floor/10):6;
  for(let i=0;i<points;i++)for(const side of [-1,1]){const x=398+side*(75-i*4);trim.fillStyle(ink).fillTriangle(x-2,8,x+2,8,x,4+i%2*2)}
  let left = 323;
  const parts = mini ? [mini] : signaturesFor(visited).reverse();
  const totalWeight=parts.length;
  const bars = parts.map(part => {
    const width=150/totalWeight;
    const bar = scene.add.rectangle(left, 11, width, 3, parseInt(part.color.slice(1), 16)).setOrigin(0, 0.5);
    root.add(bar);
    if(!mini && left>323)root.add(scene.add.rectangle(left,11,1,6,0xfff8dc));
    left += width;
    return bar;
  });
  if(mini)for(const fraction of mini.key==='plague'?[.3,.5]:[.5])
    root.add(scene.add.rectangle(323+150*fraction,11,1,6,0xfff8dc));
  return {
    refresh(health: number, total = max, _other?: number, guard = 0) {
      const hp = Math.max(0, Math.ceil(health));
      if(!mini){
        const phase=health<=total*.25?2:health<=total*.5?1:0;
        portrait.setTexture(fusionTexture(scene,keys,phase));
        const focus=parts[Phaser.Math.Clamp(Math.ceil(health*parts.length/total)-1,0,parts.length-1)];
        ink=parseInt(focus.color.slice(1),16);
        loss.setFillStyle(parseInt(focus.light.slice(1),16));
      }
      fitLabel(title.setText(`${guard ? 'Guard ' + guard + '%' : name}   ${hp}/${Math.ceil(total)}`),150);
      frame.setStrokeStyle(1, guard ? 0x96d9ff : ink);
      const ratio=Math.max(0,Math.min(1,health/total));
      fracture(ratio);
      if(!reducedEffects()&&[.5,.25].some(c=>last>c&&ratio<=c))scene.tweens.add({targets:portrait,angle:15,yoyo:true,repeat:2,duration:90});
      last=ratio;lag=reducedEffects()?ratio:Math.max(ratio,lag-(lag-ratio)*.055);loss.displayWidth=lag*150;
      let remaining = 150 * ratio;
      for (const bar of bars) {
        bar.displayWidth = Phaser.Math.Clamp(remaining, 0, bar.width);
        remaining -= bar.width;
      }
    },
    destroy: () => root.destroy(),
  };
}
