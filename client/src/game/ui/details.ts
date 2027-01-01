import { fusionTexture, components } from '../art/fusion';
import { haptic } from '../mobile';
import type Phaser from 'phaser';
import type { CombatEffect, EntityView, PlayerView, Position } from '../campaign';
import { LEFT, RIGHT, TOP, BOTTOM, WINDOW_HEIGHT, HEIGHT, ART_HEIGHT } from '../field';
import { mapForFloor } from '../data/maps';
import { quality, reducedEffects, preference } from '../preferences';
import { surfaces, flecks } from './atmosphere';
import { drawReaction, type Reaction } from './reactions';

type Kind = Reaction | 'chips' | 'case' | 'blast' | 'mark' | 'heal' | 'star' | 'spawn' | 'dust';
type Dot = Position & { kind: Kind; at: number; life: number; color: number; size: number };
const materials = [0xf6974b, 0xffc748, 0xabebff, 0x9bda67, 0xc392ff, 0xffdf85, 0x39dcce, 0xad9bff, 0xffd465, 0x93df69, 0xffa563, 0xff406f, 0x68eaaa];
const residue = {
  pearl:0x008884, rod:0x7a5aca, urn:0xb37346, seed:0x3a7e4b,
  flywheel:0x814e37, chalice:0x992451, ossuary:0x62c89d,
  barrel: 0x28191c,
  furnace: 0x291928,
  comb: 0xe99916,
  fungus: 0x698d32,
  riftstone: 0x64489b,
  frost: 0x90d9ff,
  crate: 0xb97d4d,
};
const round = (n: number) => Math.round(n);

// Shared world layers and one screen-edge frost overlay. Never create a GameObject or timer per chip.
export function battleDetails(scene: Phaser.Scene, floor: () => number, keys: () => readonly string[] = () => []) {
  let facets:number[]=[];
  const ground = scene.add.graphics().setDepth(0.45),
    air = scene.add.graphics().setDepth(13);
  const frost = scene.add.graphics().setDepth(19).setScrollFactor(0);
  const dots: Dot[] = [],
    previous = new Map<number, EntityView>();
  const present = new Set<number>();
  const steps = new Map<string, Position & { dx: number; dy: number; at: number }>();
  let level = 0,
    now = 0,
    light: Position | undefined,
    litUntil = 0,
    stride = 0,
    heat = 0;
  let theme = mapForFloor(1),
    hue = materials[0],
    wall = hue;
  function reset() {
    previous.clear();
    steps.clear();
    dots.length = 0;
    ground.clear();
    air.clear();
    frost.clear();
    light = undefined;
    stride = heat = 0;
    level = 0;
  }
  function add(kind: Kind, p: Position, color: number, life = 260, size = 12) {
    const max = quality === 2 ? 88 : 36;
    if (dots.length >= max) {
      if (kind === 'dust') return;
      dots.shift();
    }
    dots.push({ kind, x: p.x, y: p.y, color, life, size, at: scene.time.now });
  }
  function event(e: CombatEffect) {
    if (reducedEffects()) return;
    if (e.kind === 'blast' || e.kind === 'muzzle') {
      light = e;
      litUntil = scene.time.now + 150;
    }
    if (e.kind === 'blast') {
      const r = Math.min(78, e.radius ?? 34);
      add('blast', e, e.color ?? 0xffcf94, 340, r);
      add('mark', e, 0x150f22, 23000, r * 0.42);
      for (const d of dots) {
        if (d.kind !== 'chips' && d.kind !== 'case' && d.kind !== 'dust') continue;
        const dx = d.x - e.x,
          dy = d.y - e.y,
          dist = Math.hypot(dx, dy);
        if (dist < r && dist > 0) {
          d.x += (dx / dist) * 9;
          d.y += (dy / dist) * 9;
        }
      }
    }
    if (e.kind === 'spark') {
      add('chips', e, wall);
      add('mark', e, 0x130f20, 15000, 4);
    }
    if (e.kind === 'muzzle' && e.to) add('case', e.to, 0xffd16b, 8500, e.x >= e.to.x ? -1 : 1);
    if (e.kind === 'damage' && e.color === 0xff667a) {
      add('star', e, 0xffdf55, 245, 21);
      add('chips', e, 0xfff4bc, 260, 13);
    }
    if (e.kind === 'revive') add(e.cue ?? 'rescue', e, 0, 680);
    else if (e.cue) add(e.cue, e, 0, e.cue === 'vent' ? 550 : e.cue === 'shatter' ? 380 : 255);
    if (e.heal) {
      const drain = e.heal === 'Leech' || e.heal === 'Lifesteal';
      add(
        'heal',
        e,
        drain ? 0xff6584 : e.heal === 'Food' ? 0x85ff69 : 0x48e8bc,
        520,
        e.heal === 'Food' ? 3 : drain ? 2 : 1,
      );
    }
  }
  function paint(d: Dot) {
    const t = (now - d.at) / d.life,
      fade = 1 - t,
      { x, y, color, size: r } = d;
    if (d.kind === 'mark') {
      ground.fillStyle(color, 0.48 * fade).fillEllipse(x, y, r * 2, r);
      for (let i = 0; i < 6; i++)
        ground.fillRect(round(x + r * Math.cos(4 * i)), round(y + r * 0.6 * Math.sin(4 * i)), 3, 2);
    } else if (d.kind === 'case') {
      const u = Math.min(1, (now - d.at) / 390),
        px = round(x + r * (5 + u * 13));
      const py = round(y + 9 * u - 10 * Math.abs(Math.sin(u * 6.28)) * (1 - u));
      ground
        .fillStyle(0x120b22, fade)
        .fillRect(px - 1, py - 1, 5, 4)
        .fillStyle(color, fade)
        .fillRect(px, py, 3, 2);
    } else if (d.kind === 'blast' || d.kind === 'spawn') {
      const spawn = d.kind === 'spawn',
        radius = r * (spawn ? fade : 1 - fade * fade);
      ground.lineStyle(2, color, 0.65 * fade).strokeEllipse(x, y, 2 * radius, radius * (spawn ? 0.64 : 1.8));
    } else if (d.kind === 'star') {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4,
          n = (i % 2 ? 0.56 : 1) * r;
        air
          .lineStyle(2, color, fade)
          .lineBetween(x + n * t * Math.cos(a), y + n * t * Math.sin(a), x + n * Math.cos(a), y + n * Math.sin(a));
      }
    } else if (d.kind === 'heal') {
      for (let i = 0; i < r; i++) {
        const a = x + 9 - i * 9,
          b = y - 9 - 15 * t + 4 * (i % 2);
        air
          .fillStyle(color, fade)
          .fillRect(a - 3, b, 7, 2)
          .fillRect(a, b - 3, 2, 8);
      }
    } else if (d.kind === 'chips' || d.kind === 'dust') {
      const ink = d.kind === 'dust' ? ground : air;
      for (let i = 0; i < (quality === 2 ? 5 : 3); i++)
        ink
          .fillStyle(color, 0.84 * fade)
          .fillRect(
            round(x + Math.cos(i * 4) * r * t),
            round(y + Math.sin(i * 4) * r * t - 5 * Math.sin(t * Math.PI)),
            3,
            2,
          );
    } else drawReaction(air, d.kind, x, y, t);
  }
  function shadow(p: Position, w: number) {
    const offset =
      light && now < litUntil
        ? ((p.x - light.x) *
            0.12 *
            Math.max(0, 1 - Math.hypot(p.x - light.x, p.y - light.y) / 128) *
            (litUntil - now)) /
          150
        : Math.sin(now / 900 + p.x / 90) * 1.5;
    ground.fillStyle(0x100b22, 0.27).fillEllipse(p.x + offset, p.y + 9, w, 6);
  }
  function frame(players: Record<string, PlayerView>, entities: EntityView[], clear: boolean) {
    if (reducedEffects()) {
      if (level) reset();
      return;
    }
    if (level !== floor()) {
      reset();
      level = floor();
      theme = mapForFloor(level);
      hue = materials[theme.index];
      if (theme.index===5) facets=components(keys()).map(g=>parseInt(g.color.slice(1),16));
      wall = theme.stage <= 5 ? (theme.stage <= 2 && [0, 1, 3].includes(theme.index) ? 0xc39058 : 0xb2a1a5) : hue;
    }
    now = scene.time.now;
    ground.clear();
    air.clear();
    frost.clear();
    if (quality === 1 && dots.length > 36) dots.splice(0, dots.length - 36);
    const { index, stage } = theme,
      top = TOP + (stage <= 5 ? WINDOW_HEIGHT : 0);
    const surface = stage <= 5 ? surfaces[index][stage - 1] : undefined;
    const dust =
      surface === 'grass'
        ? 0x94b864
        : surface === 'snow' || surface === 'water'
          ? 0xb5eeff
          : surface
            ? flecks[surface]
            : hue;
    let boss: EntityView | undefined;
    present.clear();
    for (const e of entities) {
      const old = previous.get(e.id);
      if (e.objectKind) {
        if (e.state === 'idle') shadow(e, 27);
        if (old?.state === 'idle' && e.state !== 'idle') add('mark', e, residue[e.objectKind], 20000, 16);
      } else if (e.flash !== undefined || e.wear !== undefined || e.boosted !== undefined) {
        if (e.alpha === 0 || e.tell === 'chest') continue;
        const { x, y } = e,
          bob = Math.sin(now / 90 + e.id);
        shadow(e, e.wear !== undefined ? 27 : 18);
        if (!old) add('spawn', e, hue, 340, 19);
        if (e.flash && !old?.flash) add('chips', e, e.wear !== undefined ? 0xced7e3 : hue);
        if (e.casting) air.lineStyle(2, 0xff9474, 0.75 + 0.2 * bob).strokeCircle(x, y, 12 + bob);
        if (e.poisoned) air.lineStyle(1, 0xb7ff48).strokeCircle(x + 7, y - 9 + bob * 3, 2);
        if (e.burning)
          air
            .fillStyle(0xff812a)
            .fillRect(x - 6, y - 12 + bob * 4, 3, 4)
            .fillStyle(0xffed80)
            .fillRect(x + 4, y - 10 - bob * 4, 2, 3);
        if (e.charged)
          air
            .lineStyle(2, 0x6fffff)
            .lineBetween(x - 9, y - 8, x + bob * 5, y)
            .lineBetween(x + bob * 5, y, x + 10, y - 5);
        if (e.tint === 0x88ccee)
          for (const n of [-1, 1])
            air.fillStyle(0xbaffff, 0.85).fillTriangle(x + n * 7, y + 6, x + n * 12, y + 5, x + n * 11, y - 6);
        if (e.key === theme.boss.key) {
          boss = e;
          if (old && now > stride && Math.hypot(x - old.x, y - old.y) > 0.01) {
            stride = now + 520;
            add('dust', { x, y: y + 20 }, dust, 390, 23);
            if (
              quality === 2 &&
              preference('shake') !== 'off' &&
              Object.values(players).some((p) => Math.hypot(x - p.x, y - p.y) < 85)
            )
              scene.cameras.main.shake(50, 0.001, false);
          }
        }
      } else if (e.speed === undefined) continue;
      previous.set(e.id, e);
      present.add(e.id);
    }
    for (const [id, e] of previous)
      if (!present.has(id)) {
        previous.delete(id);
        if (e.speed === undefined) continue;
        const x = Math.min(RIGHT, Math.max(LEFT, e.x)),
          y = Math.min(BOTTOM, Math.max(top, e.y));
        const edge = !clear && Math.min(x - LEFT, RIGHT - x, y - top, BOTTOM - y) < 10;
        add('chips', { x, y }, edge ? wall : clear ? 0x97eaff : (e.trailColor ?? 0xffb17a), 210, 8);
        if (edge) add('mark', { x, y }, 0x1b1322, 18000, 4);
      }
    for (const [id, p] of Object.entries(players)) {
      const old = steps.get(id),
        dx = p.x - (old?.x ?? p.x),
        dy = p.y - (old?.y ?? p.y);
      let at = old?.at ?? 0;
      if (old && now > at && Math.hypot(old.dx, old.dy) > 0.4 && dx * old.dx + dy * old.dy <= 0 && !p.down) {
        add('dust', { x: p.x, y: p.y + 9 }, dust, 230, 8);
        at = now + 260;
      }
      steps.set(id, { x: p.x, y: p.y, dx, dy, at });
      shadow(p, 18);
      if (p.revive) {
        let best = 27,
          helper: PlayerView | undefined;
        for (const h of Object.values(players)) {
          const d = Math.hypot(h.x - p.x, h.y - p.y);
          if (!h.down && h.connected !== false && d < best) {
            best = d;
            helper = h;
          }
        }
        if (helper) {
          const t = (now % 500) / 500;
          air
            .lineStyle(2, 0x70ffce, 0.75)
            .lineBetween(helper.x, helper.y, p.x, p.y)
            .fillStyle(0xffffff)
            .fillRect(helper.x + (p.x - helper.x) * t, helper.y + (p.y - helper.y) * t, 3, 3);
        }
      }
      if (!p.down && p.hp <= p.maxHp * 0.25) {
        const b = round(Math.sin(now / 180));
        air
          .fillStyle(0x401f31)
          .fillRect(p.x - 8, p.y + 2 + b, 3, 4)
          .fillRect(p.x - 6, p.y + 6 + b, 2, 3)
          .fillStyle(0xffad88, 0.7)
          .fillRect(p.x - 7, p.y + 3 + b, 2, 1);
      }
    }
    if (surface === 'grass') foliage(players, entities);
    if (stage === 10) reaction(index, boss, clear);
    for (let i = dots.length - 1; i >= 0; i--) {
      if (now - dots[i].at >= dots[i].life) dots.splice(i, 1);
      else paint(dots[i]);
    }
  }
  function foliage(players: Record<string, PlayerView>, entities: EntityView[]) {
    const actors: Position[] = Object.values(players);
    for (const e of entities) if (e.flash !== undefined && e.alpha !== 0) actors.push(e);
    for (let i = 0; i < (quality === 2 ? 42 : 22); i++) {
      const x = LEFT + 12 + ((i * 163) % 690),
        y = TOP + 74 + ((i * 97) % 270);
      const touch = actors.find((p) => Math.abs(p.x - x) < 16 && Math.abs(p.y + 9 - y) < 12);
      const lean = touch ? (touch.x > x ? -5 : 5) : round(Math.sin(now / 580 + i));
      for (let j = -1; j <= 1; j++)
        ground
          .lineStyle(2, j ? 0x50864c : 0x8cae57, 0.72)
          .lineBetween(x + j, y, x + j * 4 + lean, y - 5 + Math.abs(j));
      if (i % 3 === 0) ground.fillStyle(0xffcb80, 0.75).fillRect(x + lean - 1, y - 7, 3, 3);
      if (i % 4 === 0) ground.fillStyle(0x49834d, 0.6).fillEllipse(x + lean, y - 3, 13, 6);
    }
  }
  function reaction(index: number, boss: EntityView | undefined, clear: boolean) {
    const target = clear || !boss ? 0 : (boss.wear ?? 100) <= 25 ? 1 : (boss.wear ?? 100) <= 50 ? 0.7 : 0.3;
    heat += Math.min(1, scene.game.loop.delta / 500) * (target - heat);
    if (heat < 0.01) return;
    if (index===5){
      if (boss) facets.forEach((c,i)=>{
        const a=now/1200+i*Math.PI*2/5;
        const r=30+heat*7;
        ground.fillStyle(c,.54).fillRect(boss.x+r*Math.cos(a),boss.y+r*.65*Math.sin(a),4,4);
      });
      return;
    }
    const count = quality === 2 ? 24 : 12;
    for (let i = 0; i < count; i++) {
      const x = LEFT + 12 + (i * 690) / count,
        y = TOP + 14 + ((i * 79) % 335);
      const side = i % 2 ? LEFT + 12 : RIGHT - 12;
      const t = (now / 1800 + i * 0.618) % 1;
      // Four fixtures painted by paintArena in half-resolution artwork coordinates.
      const fx = LEFT + 2 * (i % 2 ? 85 : 275),
        fy = TOP + (HEIGHT * (i % 4 < 2 ? 63 : 139)) / ART_HEIGHT;
      ground.fillStyle(hue, heat * (1 - t));
      if (index >= 6) {
        const intensity = heat * (1-t);
        if (index===6) ground.lineStyle(1,hue,intensity).strokeEllipse(fx,fy,12+30*t,5+18*t);
        if (index===7) ground.lineStyle(1,hue,intensity).lineBetween(fx,fy,fx-5,fy-12*t)
          .lineBetween(fx-5,fy-12*t,fx+3,fy-17*t).lineBetween(fx+3,fy-17*t,fx-4,fy-32*t);
        if (index===8) ground.fillRect(x+(i%2?1:-1)*t*36,y,8,1);
        if (index===9) ground.fillEllipse(fx+Math.sin(i+t*8)*12,fy-t*30,4,7);
        if (index===10) ground.lineStyle(1,hue,intensity).lineBetween(fx,fy,fx+18*t*Math.cos(i),fy+18*t*Math.sin(i));
        if (index===11) ground.fillEllipse(fx+Math.sin(i)*10,fy-30+30*t,3,6);
        if (index===12) ground.fillStyle(hue,intensity*.42).fillCircle(fx+Math.sin(i+t*4)*10,fy-t*21,3+t*3);
      } else if (index === 0) {
        ground.fillRect(fx + 10 * Math.sin(i + 8 * t), fy - t * 34, 2, 4);
        if (i < 4) ground.fillStyle(hue, 0.3 * heat).fillCircle(fx, fy, 21);
      } else if (index === 1) {
        const f = (now / (2300 - 1300 * heat) + i * 0.63) % 1;
        if (i < 8) ground.fillRect(fx + i - 3, fy + 11, 2, 12 * f).fillCircle(fx + i - 3, fy + 11 + 12 * f, 2);
        const bx = side + 8 * Math.sin(now / 230 + i),
          by = y + 13 * Math.cos(now / 180 + i);
        ground
          .fillStyle(0xffcc44, heat)
          .fillRect(bx, by, 6, 3)
          .fillStyle(0x24162a, heat)
          .fillRect(bx + 2, by, 2, 3);
      } else if (index === 2) {
        for (const sign of [-1, 1]) {
          const edge = sign === 1 ? 15 : 255,
            px = round((i * 480) / count);
          frost
            .fillStyle(hue, heat * 0.38)
            .fillTriangle(px - 10, edge, px + 10, edge, px, edge + sign * (4 + (i % 5) * 3) * heat);
        }
      } else if (index === 3)
        ground.lineStyle(1, hue, heat * (1 - t)).strokeCircle(fx + Math.sin(i) * 10, fy - t * 23, 2 + t * 6);
      else if (index === 4) {
        if (i < 4) ground.fillStyle(0x0d0820, 0.8 * heat).fillCircle(fx, fy, 15);
        ground
          .fillStyle(hue, 0.44 * heat)
          .fillRect(fx - 6 + 6 * Math.sin(now / 240 + i), fy - 9 + (i % 17), 13, 1);
        ground.fillStyle(0xf2d9ff, 1 - heat).fillRect(x, y, 2, 2);
      }
    }
  }
  function dissipate() {
    scene.tweens.add({targets:[air,ground,frost],alpha:0,duration:520});
  }
  return { frame, event, reset, dissipate };
}

// Keep the last guardian visible through the reward handoff. Online the server
// can already be in the shop, so this layer has no interactive objects.
export function bossAftermath(
  scene: Phaser.Scene,
  floor: number,
  entities: readonly (Position & { key: string })[],
  done?: () => void,
  keys: readonly string[] = [],
) {
  haptic('boss');
  if (reducedEffects()) {
    done?.();
    return;
  }
  const boss = mapForFloor(floor).boss,
    ink = parseInt(boss.color.slice(1), 16);
  const at = entities.find((e) => e.key === boss.key);
  const camera = scene.cameras.main;
  const x = at ? Math.min(434, Math.max(46, at.x - camera.scrollX)) : 240;
  const y = at ? Math.min(211, Math.max(60, at.y - camera.scrollY)) : 130;
  const root = scene.add.container(x, y).setScrollFactor(0).setDepth(125);
  const face = boss.key==='boss' ? fusionTexture(scene,keys,2) : boss.key;
  const glyph = scene.add.image(0, 0, face).setScale(2);
  const palette = boss.key==='boss' ? components(keys).map(g=>parseInt(g.color.slice(1),16)) : [ink];
  const ring = scene.add.graphics().lineStyle(2, ink).strokeEllipse(0, 0, 60, 30);
  root.add([ring, glyph]);
  const shards = Array.from({ length: 12 }, (_, i) =>
    scene.add.rectangle(0, 0, 3 + i % 3, 3, i % 2 ? palette[i%palette.length] : 0xffefd2));
  root.add(shards);
  // Stretch the first 60 ms of impact over 300 ms, without slowing the co-op clock.
  scene.tweens.addCounter({
    from: 0, to: 650, duration: 650,
    onUpdate: tween => {
      const ms = tween.getValue() ?? 0;
      const t = (ms < 300 ? ms * .2 : ms - 240) / 410;
      ring.setScale(1 + 2 * t).setAlpha(1 - t);
      glyph.setScale(2 + Math.sin(t * Math.PI) * .3, 2 - t * 1.9).setY(t * 12);
      shards.forEach((part, i) => {
        const a = i * Math.PI / 6;
        const r = 9 + (36 + i % 3 * 9) * t;
        part.setPosition(r * Math.cos(a), r * Math.sin(a) + t * t * 14);
      });
      root.setAlpha(Math.min(1, (1 - t) * 1.8));
    },
    onComplete: () => {
      root.destroy();
      done?.();
    },
  });
}
