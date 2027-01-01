import { scenery } from './scenery';
import { paintLands } from './newLands';
import type Phaser from 'phaser';
import type { mapForFloor } from '../data/maps';
import { components } from './fusion';

// Pixel silhouettes for the fixtures lining each district.
const fixtures = {
  butcher: [
    '..ss..ss..',
    '..ss..ss..',
    '..ss..ss..',
    '.ssssssss.',
    'ssllllllss',
    'sccccccccs',
    'slsccsccss',
    'ssllllllss',
    '.ssssssss.',
    '..s....s..',
  ],
  hive: [
    '...cccc...',
    '..cllllc..',
    '.clcccccc.',
    'clcccccccs',
    'sccccccccs',
    '.ssccccss.',
    '...ssss...',
    '...c..c...',
    '...l......',
  ],
  warden: [
    '....ll....',
    '...lclc...',
    '..lccclc..',
    '.lccscccs.',
    '..ccsccs..',
    '...cscs...',
    '....ss....',
    '..ssssss..',
    '.scllllcs.',
    'ssssssssss',
  ],
  plague: [
    '...cccc...',
    '.cclcccc..',
    'clcccsclc.',
    'cccccccccc',
    'ssssssssss',
    '...slls...',
    '...sccs...',
    '..ssccss..',
  ],
  void: [
    '....l.....',
    '...lcc....',
    '..lccs..c.',
    '..lccs.cls',
    'c.lcss.css',
    'lcsccscss.',
    'sccscssss.',
    '.sssssss..',
  ],
  boss: [
    '....cc....',
    '...cllc...',
    '..clsslc..',
    '.clsccslc.',
    'clscllcslc',
    '.clsccslc.',
    '..clsslc..',
    '...cllc...',
    '....cc....',
  ],
};

// Canvas coordinates shared with the combat overlay. Leave room for each
// 17px diamond and its lit outline inside the 101 x 56 inner ellipse.
export function muralPoint(i: number, final = true) {
  const angle = (i * 2 * Math.PI) / 5 - Math.PI / 2;
  return { dx: (final ? 71 : 83) * Math.cos(angle), dy: (final ? 35 : 46) * Math.sin(angle) };
}

export function paintArena(
  ctx: CanvasRenderingContext2D,
  theme: ReturnType<typeof mapForFloor>,
  rng: Phaser.Math.RandomDataGenerator,
  keys: readonly string[] = [],
) {
  if (theme.index >= 6) return paintLands(ctx,theme,rng);
  const seals = components(keys);
  const spectrum = seals.map(g => g.color);
  const { boss, base, tile, edge, stage } = theme;
  const { key, color } = boss;
  const rand = (max: number) => rng.between(0, max);
  const rect = (x: number, y: number, w: number, h: number, ink: string) => {
    ctx.fillStyle = ink;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const gem = (x: number, y: number, r: number, ink: string) => {
    for (let i = -r; i <= r; i++) {
      const half = r - Math.abs(i);
      rect(x - half, y + i, 2 * half + 1, 1, ink);
    }
  };
  rect(0, 0, 360, 203, base);
  const crest = (
    art: readonly string[],
    x: number,
    y: number,
    size: number,
    ink: string,
    opacity: number,
  ) => {
    ctx.globalAlpha = opacity;
    art.forEach((row, j) =>
      [...row].forEach((p, i) => {
        if (p === '.') return;
        for (const dx of [i, 19 - i])
          rect(x + (dx - 10) * size, y + (j - 9) * size, size, size, p === 'k' ? '#100c18' : ink);
      }),
    );
    ctx.globalAlpha = 1;
  };
  if (key === 'hive') {
    // Flat-topped interlocking combs, with more honey-filled cells near the queen.
    for (let col = 0; col <= 30; col++)
      for (let row = -1; row <= 15; row++) {
        const x = col * 12,
          y = row * 14 + (col % 2) * 7;
        // Rivers of nectar, vaults, wax diamonds, then the queen's spiral.
        const dx = x - 180, dy = y - 100;
        const honey = stage === 6 ? Math.abs(dy - 41 * Math.sin(x / 38)) < 16 :
          stage === 7 ? Math.hypot(Math.abs(dx) - 88, Math.abs(dy) - 43) < 34 :
          stage === 8 ? (Math.abs(dx) + Math.abs(dy)) % 78 < 18 :
          stage === 9 ? Math.cos(Math.hypot(dx, dy) / 9 + 3 * Math.atan2(dy, dx)) > .5 :
          rand(50) < stage + 2;
        for (let j = -6; j <= 6; j++) {
          const span = 7 - Math.floor(Math.abs(j) * 0.55);
          rect(x - span, y + j, 2 * span + 1, 1, edge);
          if (Math.abs(j) < 6) rect(x - span + 1, y + j, 2 * span - 1, 1, honey ? '#894816' : tile);
        }
        if (honey) rect(x - 3, y - 4, 4, 1, '#a86521');
      }
  } else if (key === 'void' || key === 'boss') {
    for (let i = 0; i < 990; i++) rect(rand(359), rand(202), 1, 1, rand(4) ? tile : edge);
    if (key === 'boss') {
      // Converging spectral beams frame the seals of the five conquered bosses.
      if (stage < 10) {
        ctx.globalAlpha = .23;
        for (let i = 0; i < 5; i++) for (let x = 0; x < 360; x++) {
          const y = 100 + (stage === 6 ? 72 * Math.sin(x/47 + i) :
            stage === 7 ? (i-2) * Math.abs(x-180) * .42 :
            stage === 8 ? (i-2)*36 + 14*Math.sin(x/14) : (i-2)*17 + 60*Math.cos(x/50));
          rect(x,y,1,3,spectrum[i]);
        }
        ctx.globalAlpha = 1;
      }
      seals.forEach((mini, i) => {
        const { dx, dy } = muralPoint(i, stage === 10);
        const lit = stage > 2 * i;
        ctx.globalAlpha = lit ? 0.22 : 0.08;
        for (let step = 0; step < 80; step++) {
          rect(180 + (dx * step) / 100, 101 + (dy * step) / 100, 2, 2, mini.color);
        }
        ctx.globalAlpha = 1;
        gem(180 + dx, 101 + dy, 17, tile);
        gem(180 + dx, 101 + dy, 15, base);
        crest(mini.art, 180 + dx, 101 + dy, 1, mini.color, lit ? 0.64 : 0.14);
      });
      gem(180, 101, 11, edge);
      gem(180, 101, 9, tile);
      gem(180, 101, 4, '#705638');
    } else {
      const orbit = stage === 10;
      const lobes = [2, 3, 5, 8][stage - 6];
      for (let ring = 1; ring <= 4; ring++) {
        const radius = ring * 20;
        for (let i = 0; i < radius * 7; i++) {
          const a = (2 * Math.PI * i) / (radius * 7);
          if (Math.sin(8 * a) < -0.75) continue;
          const r = orbit ? radius : radius * (1 + .44 * Math.sin(lobes * a + ring * .55));
          rect(180 + Math.cos(a) * r * (orbit ? 1 : 1.5), 101 + Math.sin(a) * r, 1, 1, ring % 2 ? tile : edge);
        }
      }
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        const ink = color;
        ctx.globalAlpha = i < stage ? 0.44 : 0.12;
        gem(180 + 60 * Math.cos(a), 101 + 60 * Math.sin(a), 3, ink);
        ctx.globalAlpha = 1;
      }
    }
  } else {
    const size = key === 'warden' ? 16 : 12;
    for (let y = 0; y < 203; y += size)
      for (let x = key === 'warden' ? 0 : -((y / size) % 2) * 12; x < 360; x += size === 16 ? 16 : 24) {
        const w = size === 16 ? 15 : 23;
        if (key === 'plague' && rand(6) < 2) continue;
        rect(x, y, w, size - 1, tile);
        rect(x + 1, y, w - 2, 1, edge);
        if (key === 'warden') {
          rect(x, y + 1, 1, 13, edge);
          gem(x + 7, y + 7, 1, base);
        } else if (key === 'butcher') {
          for (const dx of [2, 20]) rect(x + dx, y + 2, 1, 1, base);
        } else for (let j = 0; j < 6; j++) rect(x + rand(20), y + rand(10), 2, 1, edge);
      }
  }
  // Inlays are baked once. Keep silhouette contrast below live threats.
  if (stage < 10 && key === 'butcher') {
    for (let y = 0; y < 203; y += 6) for (let x = 0; x < 360; x += 6) {
      const u = Math.abs(x - 180), v = Math.abs(y - 102);
      const grate = stage === 6 ? u % 90 < 18 : stage === 7 ? Math.abs(u - 2*v) < 20 :
        stage === 8 ? Math.hypot(u - 88, v - 44) < 35 : v % 60 < 13;
      if (!grate) continue;
      rect(x,y,6,6,base);
      rect(x+1,y,4,5,'#702d29');
      rect(x+2,y,2,4,'#ad4831');
      rect(x,y+5,6,1,edge);
    }
  }
  if (stage < 10 && key === 'warden') {
    const centers = stage === 6 ? [[96,104],[264,104]] :
      stage === 7 ? [[74,54],[180,140],[286,54]] :
      stage === 8 ? [[72,48],[72,155],[288,48],[288,155]] : [[180,101]];
    ctx.globalAlpha = .35;
    for (const [x,y] of centers) for (let i = 0; i < 6; i++) {
      const angle = (i + stage / 4) * Math.PI / 3;
      const r = stage === 9 ? 98 : 48;
      for (let j = 0; j < r; j++) {
        const u = x + j * Math.cos(angle), v = y + j * Math.sin(angle);
        rect(u,v,2,2,color);
        if (j % 16 === 9) for (const side of [-1,1]) {
          for (let d = 0; d < 12; d++) rect(u + d*Math.cos(angle+side),v + d*Math.sin(angle+side),1,1,color);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  if (stage < 10 && key === 'plague') {
    for (let x = 0; x < 360; x++) for (const dir of [-1,1]) {
      const y = 102 + dir * (stage === 6 ? 42 + 18*Math.sin(x/32) : stage === 7 ? 72*Math.sin(x/56) :
        stage === 8 ? 25 + Math.abs(x-180)*.36 : 66*Math.cos(x/25));
      rect(x,y-10,1,21,base);
      rect(x,y-8,1,16,'#154343');
      if (rand(4) === 0) rect(x,y+rand(12)-6,rand(5)+1,1,edge);
      if (x % 14 === 0) gem(x,y+dir*7,rand(3)+2,'#406134');
    }
  }
  for (let i = 0; i < 2025; i++) rect(rand(359), rand(202), 1, 1, rand(1) ? '#ffffff09' : '#06051422');

  // Keep bright features at the perimeter, away from combat telegraphs.
  for (let side = 0; side < 2; side++) {
    for (let x = 0; x < 360; x++) {
      const depth = rand(3) + 2 + Math.floor(stage / 3);
      const y = side ? 203 - depth : 0;
      rect(x, y, 1, depth, edge);
      if (key === 'hive' && !side && rand(16) === 0) rect(x, 0, 2, depth + rand(7), color);
      rect(x, side ? 201 : 0, 1, 2, key === 'boss' ? spectrum[Math.floor(x / 72)] : color);
    }
    const x = side ? 351 : 8;
    rect(x - 2, 0, 5, 203, base);
    if (key === 'hive') {
      for (let y = 0; y < 203; y += 14) {
        const w = rand(6) + 3;
        rect(side ? 360 - w : 0, y, w, 14, '#9a5016');
        rect(side ? 359 : 0, y, 1, 14, color);
      }
    } else
      for (let y = 0; y < 203; y += 6) {
        rect(x - 1, y, 3, 5, edge);
        rect(x, y + 1, 1, 3, base);
      }
    for (let i = 0; i < 5; i++) {
      const y = 18 + i * 40 + rand(4);
      const ink = key === 'boss' ? spectrum[i] : color;
      const light = 'light' in boss ? boss.light : '#fff4c1';
      const palette: Record<string, string> = { s: edge, c: ink, l: light };
      if (key === 'plague') {
        for (let k = 0; k < 18; k++) rect(x + rand(21) - 10, y + rand(14) - 7, rand(4) + 1, 2, '#487735');
      }
      if (key === 'void' || key === 'boss') gem(x, y, 8, tile);
      fixtures[key as keyof typeof fixtures].forEach((line, j) =>
        [...line].forEach((p, k) => {
          if (p !== '.') rect(x + k - 5, y + j - 5, 1, 1, palette[p]);
        }),
      );
    }
  }
  if (key === 'plague') {
    // The roots eat through more of the masonry on each floor of the marsh.
    for (let i = 0; i < stage; i++) {
      let x = 26 + i * 34;
      for (let j = 0; j < (stage - 5) * 6; j++) {
        const y = i % 2 ? 199 - j : 4 + j;
        x += rand(2) - 1;
        rect(x - 1, y, 4, 1, '#0b241d');
        rect(x, y, 1, 1, '#49632e');
        if (!(j % 6)) {
          rect(x - 4, y, 5, 2, '#487338');
          rect(x - 5, y - 1, 2, 1, '#8dad44');
        }
      }
    }
  }
  // The boss chamber has a recessed dais, lit seals and paired shrines.
  if (stage === 10) {
    const stone = '#171325';
    const final = key === 'boss';
    for (const radius of final ? [105, 101] : [86, 82, 57]) {
      ctx.globalAlpha = radius === (final ? 101 : 82) ? 0.34 : 0.16;
      for (let i = 0; i < 720; i++) {
        const a = i * Math.PI / 360;
        rect(180 + radius * Math.cos(a), (final ? 101 : 102) + radius * (final ? 0.56 : 0.66) * Math.sin(a), 1, 1, color);
      }
    }
    ctx.globalAlpha = 1;
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, x = 180 + (final ? 103 : 84) * Math.cos(a), y = (final ? 101 : 102) + (final ? 58 : 55) * Math.sin(a);
      gem(x, y, 4, stone);
      gem(x, y, 2, key === 'boss' ? spectrum[i % 5] : edge);
    }
    for (const x of final ? [82, 278] : [85, 275]) for (const y of final ? [53, 149] : [63, 139]) {
      rect(x - 9, y - 8, 19, 20, stone);
      rect(x - 8, y - 8, 17, 16, edge);
      rect(x - 7, y - 8, 15, 15, base);
      for (let j = 0; j < 3; j++) {
        rect(x - 9 - j, y + 8 + j * 2, 19 + j * 2, 2, stone);
        rect(x - 8 - j, y + 8 + j * 2, 17 + j * 2, 1, edge);
      }
      if (key === 'butcher') {
        for (let j = -6; j <= 6; j++) {
          const h = rand(6) + 5;
          rect(x + j, y + 6 - h, 1, h, '#d8462b');
          rect(x + j, y + 3, 1, 3, '#ffb241');
        }
        for (let j = -6; j <= 6; j += 3) rect(x + j, y - 9, 1, 16, stone);
      } else if (key === 'hive') {
        for (const dx of [-4, 0, 4]) for (const dy of [-8, -2, 4]) {
          gem(x + dx, y + dy + (dx ? 0 : 3), 3, stone);
          gem(x + dx, y + dy + (dx ? 0 : 3), 2, dx ? '#db8123' : '#ffcf58');
        }
      } else if (key === 'plague') {
        for (let j = -6; j <= 6; j += 3) rect(x + j, y - 12, 2, rand(11) + 5, '#508342');
        rect(x - 7, y + 4, 15, 3, '#8bc843');
        gem(x, y - 3, 3, '#c7ec57');
      } else if (key === 'void') {
        for (let j = 0; j < 120; j++) {
          rect(x + Math.cos(j / 8) * j / 13, y + Math.sin(j / 8) * j / 13, 2, 2, color);
        }
        gem(x, y, 4, stone);
      } else {
        for (let j = -2; j <= 2; j++) {
          const h = 14 - 3 * Math.abs(j);
          rect(x + j * 3 - 1, y - h, 3, h + 6, key === 'boss' ? spectrum[j + 2] : color);
          rect(x + j * 3 - 1, y - h, 1, h, '#ecffff');
          rect(x + j * 3 + 1, y - h, 1, h + 6, edge);
        }
      }
    }
  }
  if (stage === 10 && 'art' in boss) crest(boss.art, 180, 101, 3, color, .16);
  scenery(ctx,theme);
}
