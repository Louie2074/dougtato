import { floorNumber, floorCount, isAssisted } from '../modes';
import { biomeAt, themeFloor } from '../route';
import { sourceName, guardianKeys } from '../journey';
import { fusionTexture } from '../art/fusion';
import { weaponKey, weaponMod, weaponOf } from '../data/weapons';
import type Phaser from 'phaser';
import { breakdown, clock, valuable } from '../records';
import { heroName, type RunState } from '../run';
import { MODIFIER_BY_ID, type ModifierId, isAttachment } from '../data/modifiers';
import { abilities, itemIds, items, isCurse } from '../data/gear';
import { mapForFloor } from '../data/maps';
import { icon } from '../art/icons';
import { label, button, gold, muted } from './style';
import { showStats, statsOpen, closeStats } from './stats';

export function report(s: Phaser.Scene, r: RunState, records: readonly string[]) {
  const root = s.add.container(0, 0).setDepth(115).setScrollFactor(0);
  const mint = '#80efbf',
    ice = '#8cdcff';
  const hits = r.deathRecap;
  const tabs = ['Climb', 'Damage & HP', 'Final build'];
  if (hits?.length) tabs.push('Death recap');
  const spacing = 462 / tabs.length;
  let tab = hits?.length && r.hp <= 0 ? 3 : 0,
    page = 0;
  function text(x: number, y: number, t: string, size = 10, color = muted, w = 460) {
    const l = label(s, x, y, t, size, color);
    root.add(l.setScale(Math.min(1, w / Math.max(1, l.width))));
  }
  function box(x: number, y: number, w: number, h: number, c = 0x29243f) {
    const bg = s.add.rectangle(x, y, w, h, c);
    root.add(bg);
    return bg;
  }
  const list = itemIds.filter((id) => r.items[id]);
  const damage = breakdown(r.damageSources, r.damage),
    healing = breakdown(r.healingSources, r.healing);
  function draw() {
    root.removeAll(true);
    box(240, 135, 480, 270, 0x100f21).setInteractive();
    root.add(s.add.image(23, 18, r.evolution ?? heroName(r)).setDisplaySize(26, 26));
    text(106, 17, r.evolution ?? heroName(r), 13, gold, 130);
    text(275, 17, 'F' + floorNumber(r) + '   /   LV ' + r.level + '   /   ' + clock(r.time), 11, ice, 193);
    root.add(button(s, 430, 17, 76, 'Back', () => root.destroy()));
    tabs.forEach((t, i) =>
      root.add(
        button(
          s,
          9 + spacing * (i + 0.5),
          47,
          spacing - 8,
          t,
          () => {
            tab = i;
            page = 0;
            draw();
          },
          i === tab,
        ),
      ),
    );
    function pages(n: number) {
      if (n > 1)
        root.add(
          button(s, 396, 250, 142, 'Page ' + (page + 1) + ' / ' + n + '   ›', () => {
            page = (page + 1) % n;
            draw();
          }),
        );
    }
    if (tab === 3 && hits?.length) {
      const last = hits[hits.length - 1];
      const source=sourceName;
      text(240, 77, 'Last down  •  ' + source(last.source), 13, '#ff927f');
      text(240, 96, 'Final 5 seconds  •  ' + hits.reduce((n,h) => n + h.amount, 0) + ' HP lost', 10, gold);
      hits.slice().reverse().slice(page * 6, page * 6 + 6).forEach((hit, i) => {
        const y = 119 + i * 21;
        box(240,y,438,19,i % 2 ? 0x231c34 : 0x32263e);
        text(76,y,hit === last ? 'FINAL HIT' : '−' + ((last.at-hit.at)/1000).toFixed(1) + 's',9,ice);
        text(240,y,source(hit.source),10,'#fff3d5',210);
        text(408,y,'−' + hit.amount + ' HP',10,'#ff927f');
      });
      pages(Math.ceil(hits.length / 6));
    } else if (tab === 0) {
      const ink = s.add.graphics();
      root.add(ink);
      for (let i = 0; i < 6; i++) {
        const f = 10 * (i + 1),
          known = !r.route || (i===5?r.route.visited.length===5:!!r.route.visited[i]),
          boss = mapForFloor(themeFloor(r,f)).boss,
          done = known && (r.flags.includes('boss'+biomeAt(r,f)) || (!r.testing && r.floor > f)),
          y = 77 + i * 21;
        const color = parseInt(boss.color.slice(1), 16);
        const key=i===5?fusionTexture(s,guardianKeys(r.route?.visited)):boss.key;
        const head = s.add.image(24, y, key).setVisible(known);
        root.add(head.setScale(17 / Math.max(head.width, head.height)).setAlpha(done ? 1 : 0.4));
        text(99, y, known?boss.name:'Uncharted', 9, done ? boss.color : muted, 116);
        const count=floorCount(r)/6;
        const width=220/count;
        for (let j = 0; j < count; j++) {
          const n = i * count + j + 1,
            x = 173 + j * width;
          ink.fillStyle(n < floorNumber(r) || done ? color : n === floorNumber(r) ? 0xffffff : 0x37314a).fillRect(x, y - 6, width-3, 12);
          text(x+(width-3)/2, y, String(n), 8, n <= floorNumber(r) ? '#151324' : '#948cab', width-3);
        }
        text(
          432,
          y,
          done ? 'CLEARED' : r.floor > f ? 'SKIPPED' : r.floor > f - 10 ? 'REACHED' : '—',
          9,
          done ? mint : muted,
        );
      }
      const m = valuable(r);
      text(
        240,
        207,
        m
          ? 'Top item by base value   •   ' + m.name + ' ×' + m.count + '   /   ' + m.value + 'g'
          : 'No items collected',
        10,
        gold,
      );
      ['floor', 'kills', 'damage'].forEach((k, i) => {
        const newBest = records.includes(k);
        text(
          86 + 154 * i,
          232,
          String(k==='floor'?floorNumber(r):Math.floor(r[k as 'kills' | 'damage'])) + ' ' + k,
          12,
          newBest ? gold : ice,
          140,
        );
        text(86 + 154 * i, 250, newBest ? 'NEW BEST' : isAssisted(r) ? 'PRACTICE' : 'THIS RUN', 8, newBest ? gold : muted);
      });
    } else if (tab === 1) {
      [damage, healing].forEach((rows, col) => {
        const x = 124 + col * 232,
          total = col ? r.healing : r.damage;
        text(x, 76, (col ? 'HEALED  ' : 'DAMAGE  ') + Math.round(total), 11, col ? mint : ice);
        if (!rows.length) text(x, 125, 'None this run');
        rows.slice(page * 8, page * 8 + 8).forEach(([key, n], i) => {
          const y = 97 + i * 17;
          const mod = MODIFIER_BY_ID[key as ModifierId];
          box(x, y, 218, 15);
          const width = (218 * n) / Math.max(1, total);
          box(x - 109 + width / 2, y, width, 15, col ? 0x205049 : 0x294773);
          const source = mod ? weaponMod(mod.id,r).name : key==='Rifle & mods' ? weaponOf(r).name+' & mods' : key;
          text(x - 40, y, source, 9, '#fff2db', 134);
          text(x + 68, y, Number(n.toFixed(1)).toLocaleString(), 9, col ? mint : ice, 77);
        });
      });
      text(146, 251, 'Actual damage dealt and HP restored', 9);
      pages(Math.ceil(Math.max(damage.length, healing.length) / 8));
    } else {
      box(240, 83, 454, 35);
      root.add(s.add.image(48, 77, weaponKey(r)).setScale(1.7));
      text(48, 93, weaponOf(r).name, 8, gold, 65);
      r.modifiers.forEach((id, i) => {
        const x = 107 + i * 55;
        root.add(icon(s, id, x, 77, isAttachment(id) ? '#ff9654' : ice));
        text(x, 93, weaponMod(id, r).name, 8, isAttachment(id) ? '#ff9654' : ice, 53);
      });
      text(
        240,
        112,
        r.equipped.map((id, i) => (i ? 'E   ' : 'Q   ') + (id ? abilities[id][0] : '—')).join('        /        '),
        10,
        mint,
      );
      if (!list.length) text(240, 175, 'No items collected');
      list.slice(page * 15, page * 15 + 15).forEach((id, i) => {
        const x = 86 + (i % 3) * 154,
          y = 133 + Math.floor(i / 3) * 22,
          c = isCurse(id) ? '#ff8099' : gold;
        box(x, y, 148, 20);
        root.add(icon(s, id, x - 61, y, c));
        text(x + 9, y, items[id][0] + ' ×' + r.items[id], 9, c, 118);
      });
      root.add(button(s, 86, 250, 144, 'Full stats', () => showStats(s, r)));
      pages(Math.ceil(list.length / 15));
    }
  }
  const key = (e: KeyboardEvent) => {
    if (statsOpen(s)) {
      if (e.key === 'Escape') closeStats(s);
      return;
    }
    if (e.key === 'Escape') return root.destroy();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      tab = (tab + (e.key === 'ArrowLeft' ? 2 : 1)) % 3;
      page = 0;
      draw();
    }
  };
  window.addEventListener('keydown', key);
  root.once('destroy', () => window.removeEventListener('keydown', key));
  draw();
}
