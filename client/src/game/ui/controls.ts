import { icon } from '../art/icons';
import type { PlayerView } from '../campaign';
import { assistedTarget } from '../assist';
import { touchLayout } from '../mobile';
import { statsOpen } from './stats';
import { resolution } from '../display';
import { touchControls, reducedEffects } from '../preferences';
import Phaser from 'phaser';
import { label } from './style';

export function combatControls(scene: Phaser.Scene, menu: () => void) {
  const keys = scene.input.keyboard!.addKeys('W,A,S,D,Q,E') as Record<string, Phaser.Input.Keyboard.Key>;
  const mobile = touchControls();
  const layout = touchLayout();
  const panel = scene.add.container(0, 0).setDepth(65).setScrollFactor(0).setVisible(mobile).setAlpha(layout.alpha);
  const reticle = mobile ? scene.add.graphics().setDepth(14).setVisible(false) : undefined;
  if (reticle) {
    for (const x of [-1,1]) for (const y of [-1,1]) {
      reticle.fillStyle(0x142538,.85).fillRect(x*10-1,y*10-1,3,3)
        .lineStyle(1,0xaaffea).lineBetween(x*10,y*10,x*6,y*10).lineBetween(x*10,y*10,x*10,y*6);
    }
  }
  const pending = [false, false];
  let angle = 0;

  function stick(x: number, caption: string) {
    const base = scene.add.circle(0, 0, 24, 0x171328, 0.32).setStrokeStyle(1, 0xffefd0, 0.55);
    const knob = scene.add.circle(0, 0, 10, 0xffcf62, 0.65).setVisible(false);
    const hint = label(scene, 0, 0, caption, 9);
    const pad = scene.add.container(x, 190, [base, knob, hint]).setScale(layout.scale);
    panel.add(pad);
    let finger: Phaser.Input.Pointer | undefined;
    function reset() {
      finger = undefined;
      pad.setPosition(x, 190);
      knob.setVisible(false);
      hint.setVisible(true);
    }
    const release = (p: Phaser.Input.Pointer) => { if (finger === p) reset(); };
    // A recycled pointer may have belonged to the other stick before an interruption.
    scene.input.on(Phaser.Input.Events.POINTER_DOWN, release);
    scene.input.on(Phaser.Input.Events.POINTER_UP, release);
    scene.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, release);
    return {
      reset,
      start(p: Phaser.Input.Pointer) {
        if (finger?.isDown) return;
        finger = p;
        pad.setPosition(p.x / resolution, p.y / resolution);
        hint.setVisible(false);
        knob.setVisible(true);
      },
      read() {
        if (!finger?.isDown) {
          if (finger) reset();
          return;
        }
        const dx = finger.x / resolution - pad.x, dy = finger.y / resolution - pad.y;
        const distance = Math.hypot(dx, dy);
        const scale = distance < 3 ? 0 : 1 / Math.max(18 * layout.scale, distance);
        knob.setPosition(dx * scale * 18, dy * scale * 18);
        return { x: dx * scale, y: dy * scale };
      },
    };
  }
  const move = stick(58, 'MOVE');
  const shoot = stick(420, 'FIRE');
  const buttons = [
    { x: layout.x, y: layout.y, text: 'Q', press: () => pending[0] = true },
    { x: layout.x + 46, y: layout.y, text: 'E', press: () => pending[1] = true },
    { x: 24, y: 54, text: 'II', press: menu },
  ];
  const pads = buttons.map(({x,y,text}) => {
    const disc = scene.add.circle(x,y,17,0x171328,.78).setStrokeStyle(1,0xffcf62);
    const art = scene.add.container(x,y);
    const hint = label(scene,x,y,text,12).setStroke('#171328',2);
    panel.add([disc,art,hint]);
    return {disc,art,hint,peak:0,spark:0};
  });
  const arcs = mobile ? scene.add.graphics() : undefined;
  if (arcs) panel.add(arcs);
  const refresh = ({equipped,cooldowns}:NonNullable<PlayerView['loadout']>) => {
    arcs?.clear();
    equipped.forEach((id,i)=>{
      const {disc,art,hint} = pads[i];
      if (art.name !== (id ?? '')) {
        pads[i].peak = pads[i].spark = 0;
        art.removeAll(true).setName(id ?? '');
        if(id) art.add(icon(scene,id,0,0,'#caa0ff'));
      }
      const seconds = Math.ceil((cooldowns[i] ?? 0)/1000);
      const x = buttons[i].x, y = buttons[i].y;
      const pad = pads[i], ms = cooldowns[i] ?? 0;
      if (ms > 0) {
        pad.peak = Math.max(ms, pad.peak);
        const end = Math.PI * (2 * (1 - ms / pad.peak) - .5);
        if (ms < pad.peak) arcs?.lineStyle(2,0x89efd9).beginPath().arc(x,y,17,-Math.PI/2,end).strokePath();
      } else if (pad.peak) {
        pad.peak = 0;
        pad.spark = scene.time.now + 240;
      }
      if (id && !ms && pad.spark > scene.time.now && !reducedEffects()) {
        arcs?.fillStyle(0xfff8bb,(pad.spark-scene.time.now)/240).fillRect(x+8,y-13,9,1).fillRect(x+12,y-17,1,9);
      }
      disc.setStrokeStyle(1,id && !seconds ? 0xffcf62 : 0x9983b1).setAlpha(id ? 1 : .52);
      art.setAlpha(seconds ? .25 : 1);
      hint.setText(id && seconds ? seconds+'s' : buttons[i].text)
        .setPosition(x+(id && !seconds ? 11 : 0),y+(id && !seconds ? 11 : 0))
        .setAlpha(id ? 1 : .6);
    });
  };
  if(mobile) scene.events.on('ability-pads',refresh);
  scene.input.on(Phaser.Input.Events.POINTER_DOWN, (p: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
    if (!p.wasTouch || !panel.visible || statsOpen(scene) || over.length || p.y / resolution >= 256) return;
    const button = buttons.find(b => Math.hypot(p.x / resolution - b.x, p.y / resolution - b.y) <= 21);
    if (button) button.press();
    else (p.x / resolution < 240 ? move : shoot).start(p);
  });
  function reset() {
    reticle?.setVisible(false);
    move.reset();
    shoot.reset();
    pending.fill(false);
  }
  scene.events.on(Phaser.Scenes.Events.PAUSE, reset);
  scene.game.events.on(Phaser.Core.Events.BLUR, reset);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.events.off('ability-pads',refresh);
    scene.game.events.off(Phaser.Core.Events.BLUR, reset);
    scene.events.off(Phaser.Scenes.Events.PAUSE, reset);
  });
  return {
    show(enabled: boolean) {
      reset();
      panel.setVisible(mobile && enabled);
    },
    read(player: { x: number; y: number }, targets: Parameters<typeof assistedTarget>[1] = []) {
      const movement = move.read();
      const aim = shoot.read();
      if (aim && (aim.x || aim.y)) angle = Math.atan2(aim.y, aim.x);
      const mouse = scene.input.mousePointer;
      const touch = mobile && (scene.input.activePointer.wasTouch || aim || movement);
      const manual = touch
        ? { x: player.x + 120 * Math.cos(angle), y: player.y + 120 * Math.sin(angle) }
        : { x: mouse.x / resolution + scene.cameras.main.scrollX, y: mouse.y / resolution + scene.cameras.main.scrollY };
      const centered = touch ? aim && !aim.x && !aim.y :
        mouse.isDown && Math.hypot(manual.x-player.x,manual.y-player.y)<=16;
      const assisted = centered ? assistedTarget(player, targets) : undefined;
      reticle?.setVisible(!!(touch && aim && assisted && panel.visible && !statsOpen(scene)));
      if (assisted && reticle?.visible) reticle.setPosition(Math.round(assisted.x), Math.round(assisted.y));
      const target = assisted ?? manual;
      const casting = [keys.Q, keys.E].map((key, i) => Phaser.Input.Keyboard.JustDown(key) || pending[i]);
      pending.fill(false);
      return {
        x: movement?.x ?? Number(keys.D.isDown) - Number(keys.A.isDown),
        y: movement?.y ?? Number(keys.S.isDown) - Number(keys.W.isDown),
        fire: !!aim || mouse.isDown, target, casting,
      };
    },
  };
}
