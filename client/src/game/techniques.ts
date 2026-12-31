import type { Combat, Enemy, Fighter } from './combat';
import type { Position } from './campaign';
import { GRENADE_MS } from './data/modifiers';
import { techniques } from './data/signatures';
import { BOTTOM, LEFT, RIGHT } from './field';
import { abilityPower, criticalMultiplier, curses, healingFactor, heroName, hex, salvagePower, spendGold } from './run';
import { blastRadius } from './stats';

const source = 'Abilities';
const distance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.y - b.y);
const heading = (a: Position, b: Position) => Math.atan2(b.y - a.y, b.x - a.x);
const point = ({ x, y }: Position) => ({ x, y });
const offset = (a: Position, angle: number, length: number) =>
  ({ x: a.x + Math.cos(angle) * length, y: a.y + Math.sin(angle) * length });
const visible = (e: Enemy) => e.hp > 0 && e.tell !== 'buried';
const active = (p: Fighter) => p.run.hp > 0 && p.connected;

// Cast accounting, cooldowns and the common cue are owned by Combat.cast.
// Secondary hits use fixed payloads, never a new primary attack or another cast.
export function castTechnique(c: Combat, p: Fighter, id: keyof typeof techniques, aim: number, target?: Position) {
  const r = p.run, origin = point(p), power = abilityPower(r);
  const kind = techniques[id];
  const live = () => c.players().filter(active);
  const near = (radius: number, at: Position = p) =>
    c.enemies.filter(e => visible(e) && distance(e, at) <= radius + c.enemyRadius(e));
  const closest = (count: number) => near(260).sort((a,b) => distance(a,p) - distance(b,p)).slice(0,count);
  const strongest = () => c.enemies.filter(visible).sort((a,b) => b.hp - a.hp || distance(a,p)-distance(b,p))[0];
  const bound = ({ x, y }: Position) =>
    ({ x: Math.min(RIGHT - 12, Math.max(LEFT + 12, x)), y: Math.min(BOTTOM - 13, Math.max(c.top + 13, y)) });
  const destination = (range: number) => bound(offset(origin, aim, target ? Math.min(distance(origin, target), range) : range));
  const ring = (at: Position, radius: number, color = 0x83deff, text?: string) =>
    c.effect(at, { kind: 'aura', radius, color, text });
  const beam = (from: Position, to: Position, color = 0xffda85) =>
    c.effect(from, { kind: 'rail', to: point(to), color });
  const hit = (e: Enemy, damage: number, crit = false) =>
    c.damage(e, damage * (crit ? criticalMultiplier(r) : 1), p, true, crit, source);
  const blast = (at: Position, radius: number, damage: number) => {
    const bomb = ['coins','line','mines','detonate','nuke','bombs','spend','meteor'].includes(kind);
    const size = radius + (bomb ? Math.max(0, blastRadius(r) - 22) : 0);
    c.effect(at, {kind:'blast', radius:size, color:0xffb869});
    c.sounds.add('detonate');
    c.splash(at, size, damage, p, true, source, bomb);
  };
  const later = (ms: number, action: () => void) => c.later(ms, () => {
    if (active(p) && c.players().includes(p)) action();
  });
  const repeat = (count: number, delay: number, action: (i: number) => void) => {
    action(0);
    for (let i = 1; i < count; i++) later(delay * i, () => action(i));
  };
  const buff = (key: string, ms: number, ally = p) => {
    ally.buffs[key] = Math.max(ally.buffs[key] ?? 0, c.time + ms);
  };
  const immune = (ms: number) => { p.invuln = Math.max(p.invuln, c.time + ms); };
  const shield = (amount: number, ally = p) => {
    const hp = ally.run, before = hp.shield ?? 0;
    hp.shield = Math.max(before, Math.min(Math.ceil(hp.maxHp * .3), before + Math.round(amount)));
    ring(ally, 18, 0x8be4ff, hp.shield > before ? '+' + (hp.shield - before) + ' shield' : undefined);
  };
  const restore = (ally: Fighter, amount: number) => {
    if ((ally.buffs.firstAid ?? 0) > c.time) return;
    buff('firstAid', 2000, ally);
    c.healing(ally, amount, source);
  };
  const repel = (e: Enemy, ms = 440) => {
    if (e.def.id !== 'boss') e.knockback = { angle: heading(p, e), until: c.time + ms };
  };
  const stun = (e: Enemy, ms: number) => {
    if (e.def.id !== 'boss') e.frozen = Math.max(e.frozen, c.time + ms);
  };
  const expose = (e: Enemy, ms: number) => { e.shred = Math.max(e.shred ?? 0, c.time + ms); };
  const duration = (ms: number) => ms * (heroName(r) === 'Alchemist' ? 1.5 : 1);
  const chill = (e: Enemy, ms: number) => {
    e.chilled = Math.max(e.chilled ?? 0, c.time + duration(ms) * (1 + .3 * (r.items.blueFlask ?? 0)));
  };
  const poison = (e: Enemy, ms: number) => {
    const until = c.time + duration(ms);
    if ((e.poison?.until ?? 0) < until) e.poison = { player:p, until, source };
  };
  const purge = (radius: number) => {
    for (const shot of c.shots) if (!shot.player && distance(p,shot) <= radius) shot.expires = 0;
    ring(p, radius);
  };
  const fire = (angle: number, damage: number, payload: 'missile' | 'dart' | 'sidecar' | 'scatter' = 'sidecar', pierce = 1) =>
    c.launchShot(p, { key: payload, payload, source, player:p, angle, damage, pierce,
      speed: payload === 'missile' ? 228 : 315, expires: c.time + 1400 });
  const volley = (count: number, width: number, damage: number, missile = false) => {
    for (let i=0; i<count; i++) fire(aim + width * (i / (count - 1) - .5), damage, missile ? 'missile' : 'scatter');
  };
  const radial = (count: number, damage: number, turn = 0, pierce = 1) => {
    for (let i=0; i<count; i++) fire(aim + turn + i * Math.PI * 2 / count, damage, 'dart', pierce);
  };
  const lane = (from: Position, to: Position, width: number, damage: number, shove = false) => {
    const dx = to.x - from.x, dy = to.y - from.y;
    beam(from, to, shove ? 0xffd387 : 0x93f6ff);
    for (const e of c.enemies.filter(visible)) {
      const t = Math.max(0, Math.min(1, ((e.x-from.x)*dx + (e.y-from.y)*dy) / (dx*dx + dy*dy || 1)));
      if (Math.hypot(from.x + dx*t - e.x, from.y + dy*t - e.y) > width + c.enemyRadius(e)) continue;
      if (shove) repel(e);
      hit(e, damage);
    }
  };
  const charge = (range: number, damage: number) => {
    const from = point(p), to = bound(offset(p, aim, Math.min(range, target ? distance(p,target) : range)));
    p.dash = {from, to, start:c.time};
    immune(260);
    lane(from, to, 15, damage, true);
  };
  const palm = (damage: number) => {
    c.effect(p, {kind:'cryo', to:offset(p, aim, 85)});
    for (const e of near(85)) if (Math.cos(heading(p,e) - aim) >= .75) {
      repel(e, 650);
      hit(e, damage);
    }
  };
  const falling = (at: Position, delay: number, radius: number, damage: number, color: number) => {
    ring(at, radius, color);
    later(delay, () => {
      beam({x:at.x,y:c.top}, at, color);
      blast(at, radius, damage);
    });
  };

  switch (kind) {
    case 'burst':
      ring(p, 82, 0xffed82);
      for (const e of near(82)) { stun(e, 1100); hit(e, 45 + power); }
      break;
    case 'rain':
    case 'rocks':
      for (const [i,e] of closest(kind === 'rain' ? 5 : 3).entries())
        falling(point(e), 220 + 75*i, kind === 'rain' ? 24 : 35, (kind === 'rain' ? 47 : 68) + power*.6, kind === 'rain' ? 0xffed82 : 0xffb873);
      break;
    case 'sanctum':
    case 'fort':
      for (const ally of live()) {
        if (kind === 'sanctum') shield(18, ally);
        else ally.guard = Math.max(ally.guard, c.time + 4500);
        ring(ally, 70);
        for (const e of near(70, ally)) if (e.def.id !== 'boss') e.knockback = {angle:heading(ally,e),until:c.time+510};
      }
      break;
    case 'nova':
      repeat(3, 380, i => {
        const radius = 60 + i*26;
        ring(p, radius, 0xbb92ff);
        for (const e of near(radius)) hit(e, 26 + power/3);
      });
      break;
    case 'clone': c.companions.summon(p,'clone',6000); break;
    case 'slow': buff('slow',5000); break;
    case 'phantom':
      c.companions.summon(p,'decoy',4500);
      buff('phase',3000);
      break;
    case 'run':
      repeat(2, 220, () => {
        charge(85, 25 + power/2);
        c.effect(p, {kind:'chain',to:p.dash!.to,color:0x75f9ff});
      });
      break;
    case 'ram':
      charge(id === 'shieldCharge' ? 95 : 130, (id === 'shieldCharge' ? 42 : 78) + power);
      break;
    case 'taunt':
      buff('taunt',5000);
      p.guard = Math.max(p.guard, c.time+5000);
      break;
    case 'turret': c.companions.summon(p,'turret',9000,1,destination(90)); break;
    case 'boost': case 'overload': case 'frenzy': case 'lucky': buff(kind,6000); break;
    case 'emp':
      purge(130);
      for (const e of near(130)) { stun(e, 2100); expose(e, 2800); }
      break;
    case 'swarm': c.companions.summon(p,'drone',6000,4); break;
    case 'sacrifice': {
      const cost = Math.max(0, Math.min(10, r.hp - 1));
      r.hp -= cost;
      buff('fury',6000);
      ring(p, 32, 0xff7190, '−' + cost + ' HP');
      break;
    }
    case 'phase': buff('phase',2000); break;
    case 'mark':
      ring(p, 142, 0xff7692);
      for (const e of near(142)) {
        e.markUntil = Math.max(e.markUntil ?? 0, c.time + 6000);
        ring(e, 9, 0xff7595);
      }
      break;
    case 'drain': {
      const blood = id === 'sanguineRite';
      const targets = near(blood ? 85 : 125).slice(0, 12);
      for (const e of targets) {
        beam(e,p,0xed658a);
        hit(e, (blood ? 40 : 28) + power*.5);
      }
      if (targets.length) {
        const rate = healingFactor(r) * (hex(r,10) ? .5 : 1);
        c.healing(p, Math.min(8, 2*targets.length, (8-r.healCredit+1e-8)/rate), source);
        if (blood) shield(Math.min(18, 4*targets.length));
      }
      break;
    }
    case 'reap':
      ring(p, 115, 0xb975ff);
      for (const e of near(115)) {
        const execute = e.def.id !== 'boss' && e.hp <= c.maxHealth(e) * .35;
        hit(e, execute ? e.hp * 4 : (e.def.id === 'boss' ? 125 : 50) + power);
      }
      break;
    case 'coins':
      for (let i = -1; i <= 1; i++) {
        const at = bound(offset(destination(145), aim + Math.PI/2, 32*i));
        c.effect(p,{kind:'grenade',to:at,color:0xffd65b});
        later(GRENADE_MS, () => blast(at,28,29 + power/3));
      }
      break;
    case 'convert': {
      const foe = closest(30).find(e => e.def.id !== 'boss' && !e.elite && !e.charge && e.key !== 'pod');
      if (foe) {
        foe.hp = 0; // Converted foes grant no kill, gold, XP or death reactions.
        c.companions.summon(p,'bribe',8500,1,point(foe));
        ring(foe, 20, 0xffda63, 'HIRED');
      } else {
        const enemy = strongest();
        if (enemy) { expose(enemy, 6500); chill(enemy, 3000); ring(enemy,26,0xffcd65); }
      }
      break;
    }
    case 'spend': {
      const cost = Math.min(10, Math.floor(r.gold));
      if (spendGold(cost,r)) blast(p, 88, 45 + 6*cost + power);
      break;
    }
    case 'audit':
      repeat(3, 280, i => radial(10, 9 + Math.min(20, Math.floor(r.gold/10)) + power/5, i*.22));
      break;
    case 'stash':
      volley(7, 1, 20 + power/5);
      p.vanished = Math.max(p.vanished ?? 0, c.time + 2200);
      break;
    case 'fan': repeat(7, 65, i => fire(aim+(i-3)*.08, 16+power/6)); break;
    case 'focus': buff('focus',5000); break;
    case 'duel': {
      const crit = id === 'midnightDuel';
      repeat(crit ? 4 : 6, crit ? 100 : 145, () => {
        const e = strongest();
        if (e) { beam(p,e); hit(e,(crit ? 15 : 20) + power/6,crit); }
      });
      break;
    }
    case 'marksman': lane(p, offset(p,aim,820),6,102+power); break;
    case 'line':
      repeat(5, 125, i => blast(bound(offset(origin,aim,40+i*36)),30,37+power/3));
      break;
    case 'mines':
      for (let i=0; i<4; i++) {
        const at = bound(offset(p,aim + i*Math.PI/2,55));
        const check = (ticks: number) => {
          if (near(21,at).length) blast(at, 41, 62+power/2);
          else if (ticks) {
            if (ticks%4 === 0) ring(at, 12, 0xffdc73);
            later(150, () => check(ticks-1));
          }
        };
        check(40);
      }
      break;
    case 'detonate':
    case 'smash': {
      const radius = kind === 'smash' ? 140 : 105;
      for (const obj of c.objects) if (obj.hp > 0 && distance(p,obj) <= radius && (kind === 'smash' || obj.kind !== 'crate'))
        c.breakObject(obj,p);
      if (kind === 'detonate') blast(p,radius,57+power);
      else {
        ring(p,radius,0xffc977);
        for (const e of near(radius)) { stun(e,1500); repel(e); }
      }
      break;
    }
    case 'nuke': falling(destination(180),580,74,140+power,0xff9147); break;
    case 'bombs':
      repeat(8, 90, i => blast(offset(p,aim+i*Math.PI/4,65),30,31+power/4));
      break;
    case 'random': {
      const boon = ['haste','lucky','fury','focus'][Math.floor(Math.random()*4)];
      buff(boon,5000);
      ring(p, 28, 0xffcf58, boon.toUpperCase());
      break;
    }
    case 'risk': {
      const e = strongest();
      if (e && Math.random() < 5/6) { beam(p,e,0xff8f79); hit(e,135+power); }
      else ring(p,18,0xffc680,'MISFIRE');
      break;
    }
    case 'luckRoll': buff('lucky',4500); shield(18); break;
    case 'bet': repeat(4 + Math.floor(Math.random()*9),70,i => fire(aim+Math.sin(i)*.14,19+power/7)); break;
    case 'beacon':
      c.companions.summon(p,'beacon',10000,1,target ? destination(85) : origin);
      break;
    case 'rush':
      for (const ally of live()) {
        ally.sprint = Math.max(ally.sprint,c.time+4000);
        ally.guard = Math.max(ally.guard,c.time+4000);
        buff('haste',4000,ally);
        ring(ally,24,0x7affbf);
      }
      break;
    case 'triage': {
      const weak = live().sort((a,b) => a.run.hp/a.run.maxHp - b.run.hp/b.run.maxHp)[0];
      if (weak) { beam(p,weak,0x85efc0); restore(weak,24); }
      break;
    }
    case 'rescue':
      for (const ally of live()) { restore(ally,8); buff('haste',3000,ally); }
      break;
    case 'raise': c.companions.summon(p,'spirit',8000,2); break;
    case 'cage':
      ring(p,110,0xc885ff);
      for (const e of near(110)) { stun(e,2500); hit(e,32+power); }
      break;
    case 'dead': c.companions.summon(p,'archer',7000,4); break;
    case 'grave':
      shield(22);
      c.companions.summon(p,'guardian',8000);
      break;
    case 'pack': case 'hunt':
      c.companions.summon(p,'wolf',6000,3);
      if (kind === 'hunt') buff('frenzy',4000);
      break;
    case 'recall':
      c.companions.recall(p);
      shield(20);
      break;
    case 'spirits':
      for (const ally of live()) shield(5 * Math.min(6,c.companions.count(p)),ally);
      break;
    case 'acid':
    case 'snow': {
      const at = target ? destination(170) : point(closest(1)[0] ?? destination(95));
      const acid = kind === 'acid', radius = acid ? 58 : 80;
      c.effect(p,{kind:'grenade',to:at,color:acid ? 0xc2ff6a : 0x9fcfff});
      later(GRENADE_MS, () => repeat(10,500, () => {
        ring(at,radius,acid ? 0xb6ef59 : 0x8deaff);
        for (const e of near(radius,at)) {
          if (acid) poison(e,1200);
          else chill(e,1500);
          hit(e,(acid ? 5 : 6)+power/10);
        }
      }));
      break;
    }
    case 'distill':
      for (const e of c.enemies.filter(visible)) if ((e.poison?.until ?? 0) > c.time) {
        e.poison = undefined;
        ring(e,19,0xaff565);
        hit(e,66+power);
      }
      break;
    case 'flash': case 'toxin': case 'net':
      ring(p,115,kind === 'toxin' ? 0xb2ff68 : 0xccdcff);
      for (const e of near(115)) {
        expose(e,kind === 'toxin' ? 6500 : 3800);
        if (kind === 'flash') stun(e,1800);
        else if (kind === 'net') chill(e,3800);
        else poison(e,5500);
      }
      break;
    case 'alchemy': {
      const at = closest(1)[0] ?? p;
      ring(at,75,0xff8b55);
      for (const e of near(75,at)) {
        chill(e,3800);
        const until = c.time + duration(3800);
        e.embers = {owner:p,until,dps:9+power/4,source};
        e.burningUntil = until;
      }
      break;
    }
    case 'wall': case 'dome':
      buff('wall',kind === 'wall' ? 3000 : 4000);
      if (kind === 'dome') for (const e of near(110)) chill(e,4600);
      break;
    case 'shatter': case 'blizzard':
      ring(p,122,0x92edff);
      for (const e of near(122)) {
        if (kind === 'blizzard') {
          stun(e,2300);
          chill(e,3200);
          hit(e,45+power);
        } else if (e.frozen > c.time || (e.chilled ?? 0) > c.time) hit(e,85+power);
        else chill(e,4200);
      }
      break;
    case 'palm': palm(61+power); break;
    case 'meditate': buff('meditate',4000); break;
    case 'step':
      charge(78,22+power/3);
      later(175, () => repeat(2,220, () => blast(p,46,30+power/3)));
      break;
    case 'zen': immune(1800); buff('haste',5000); break;
    case 'fists': repeat(3,150,() => palm(39+power/3)); break;
    case 'rockets': {
      const count = id === 'testFire' ? 3 : 5;
      volley(count,(count-1)*.13,30+power/count,true);
      break;
    }
    case 'tune': buff('boost',5000); buff('haste',5000); break;
    case 'scatter': volley(9,1.24,12+power/6); break;
    case 'ring': repeat(2,290,i => radial(16,21+power/3,i*Math.PI/16)); break;
    case 'roar':
      ring(p,105,0xff8968);
      for (const e of near(105)) stun(e,1400);
      buff('fury',4000);
      break;
    case 'rampage':
      charge(92,40+power/2);
      later(165,() => radial(14,24+power/3));
      break;
    case 'endure': buff('endure',3000); break;
    case 'rage': buff('fury',5000); buff('rage',5000); break;
    case 'last':
      buff('endure',4000);
      for (const e of near(115)) repel(e,690);
      break;
    case 'quake': blast(p,90,r.maxHp*.5+power); break;
    case 'granite': shield(r.maxHp*.15); break;
    case 'fault':
      lane(p,destination(185),22,72+power);
      for (let i=1; i<=5; i++) ring(destination(37*i),20,0xe5b893);
      break;
    case 'boulder': blast(p,110,50+power+r.maxHp*.18); shield(19); break;
    case 'hex':
      ring(p,126,0xd395ff);
      for (const e of near(126)) expose(e,5000);
      break;
    case 'offering': blast(p,98,35+23*curses(r)+power); break;
    case 'veil':
      immune(1600);
      ring(p,100,0xb9ff8c);
      for (const e of near(100)) { poison(e,4800); hit(e,19+power/2); }
      break;
    case 'curse':
      for (const e of near(122)) expose(e,2000+1250*curses(r));
      blast(p,122,32+16*curses(r)+power);
      break;
    case 'absolve': purge(130); shield(8+7*curses(r)); break;
    case 'stasis': buff('stasis',2000); break;
    case 'rewind':
      if (p.rewind) {
        const to = bound(p.rewind);
        beam(p,to,0x9e96ff);
        p.dash = undefined;
        Object.assign(p,to);
      }
      immune(450);
      break;
    case 'haste': p.sprint = Math.max(p.sprint,c.time+5000); buff('haste',5000); break;
    case 'time':
      buff('stasis',3000);
      for (const e of near(140)) stun(e,2300);
      break;
    case 'twin': c.companions.summon(p,'clone',9000); break;
    case 'recycle': shield(10+2*salvagePower(r)); break;
    case 'nails': radial(16,30+power*.4,0,3); break;
    case 'metal': radial(12+salvagePower(r),22+salvagePower(r)*2+power/3); break;
    case 'gild':
      for (const [i,e] of closest(8).entries()) falling(point(e),155+i*45,21,44+power*.5,0xffda62);
      break;
    case 'disarm':
      purge(115);
      for (const e of near(115)) chill(e,3500);
      break;
    case 'pass':
      buff('phase',3000);
      p.sprint = Math.max(p.sprint,c.time+3000);
      break;
    case 'verdict':
      for (const e of c.enemies.filter(visible)) {
        if (e.def.id === 'boss') { beam(p,e); hit(e,132+power); }
        else if (distance(p,e) <= 125) { repel(e,830); stun(e,900); }
      }
      break;
    case 'peace':
      purge(160);
      for (const e of near(160)) {
        stun(e,1800);
        if (e.def.id !== 'boss') e.shot = Math.max(e.shot,c.time+3000);
      }
      for (const ally of live()) { buff('haste',4000,ally); ally.sprint = Math.max(ally.sprint,c.time+4000); }
      break;
    case 'intervene': {
      shield(22);
      const e = strongest();
      if (e) { beam(p,e,0x94f3cb); hit(e,108+power); }
      break;
    }
    case 'repel':
      ring(p,96);
      for (const e of near(96)) { repel(e,710); hit(e,18+power/2); }
      break;
    case 'lure': c.companions.summon(p,'decoy',4000,1,target ? destination(100) : origin); break;
    case 'meteor': falling(destination(195),520,54,92+power,0xffad60); break;
    default: kind satisfies never;
  }
}
