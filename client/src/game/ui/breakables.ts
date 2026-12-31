import type Phaser from 'phaser';
import type { ObjectKind } from '../breakables';
import type { EntityView } from '../campaign';
import { flame } from './fire';

// Highlight, midtone and shadow share the same keyline across regions.
const art: Record<ObjectKind, [number, number, number, string]> = {
  pearl: [0x20b3cd,0x367ab7,0xffefe4,
    '.....##...../...##**##.../..#**++++#../.#**+++++=#./.#*++++++=#./#.#+++++==##/#*=######=*#/#++*+##+*++#/.#+++==+++#./..#===+==#../...##==##.../.....##.....'],
  rod: [0xab8bfb,0x6253a9,0xfff28f,
    '.....**...../....#**#..../..##++++##../.#*#+==+#*#./..##++++##../....#**#..../...#=++=#.../....#++#..../...#=++=#.../...##**##.../..#++++++#../..########..'],
  urn: [0xe69842,0x814234,0xfff6c9,
    '...######.../..#**++++#../...#++==#.../...#+++=#.../..#*++++=#../.#**+++++=#./.#=+*==*+=#./.#++=**=+=#./.#=+*==*+=#./..#=++++=#../...#====#.../...######...'],
  seed: [0x8dc24a,0x276743,0xf6ff85,
    '...##......./...#+##..##./....#*+##+#./.....##+#.../...###++##../..#*+#+#++#./.#*+#*+#+=#./.#++#**#==#./.#=+#++#==#./..#==++==#../...#====#.../....####....'],
  flywheel: [0xfb9956,0x7a4455,0xffe78a,
    '.....##...../..####*###../..#+*+++*#../.##+#==#+##./.#*#=**=#*#./##+=#..#=+##/#*=+#..#+=*#/.#+#=++=#+#./.##=#==#=##./..#==++==#../..####=###../.....##.....'],
  chalice: [0xe53766,0x86294b,0xffe489,
    '.#..#**#..#./.##.####.##./.#*######*#./#=#++++++#=#/#=#=++++=#=#/.##=++++=##./...#=**=#.../....#++#..../....#**#..../....#++#..../..##*++*##../..########..'],
  ossuary: [0x8de6ce,0x498495,0xfff2cb,
    '...######.../..#**++++#../.#**+++++=#./.#*+####+=#./.#++#**#+=#./.#==#++#==#./..###==###../.#**####**#./..#++==++#../..#=++++=#../.##++**++##./.##########.'],
  barrel: [
    0xff6634,
    0x84283b,
    0xffcf59,
    '..########../.#==****==#./.#++====++#./.#*++++++=#./.#*++**++=#./.#==****==#./.#+++**++=#./.#*+****+=#./.#++****+=#./.#==++++==#./.#========#./..########..',
  ],
  furnace: [
    0xff7729,
    0x62506a,
    0xffee92,
    '..###..###../..#*#..#=#../.##########./#**========#/#==######==#/#=#..+...#=#/#=#+.+..+#=#/#=#++*+++#=#/#=#+***+*#=#/#==######==#/#*=========#/.###....###.',
  ],
  comb: [
    0xffbc27,
    0xb55c28,
    0xfff6a8,
    '....####..../...#*+++#../..#*++++=#../.##======##./#**+++++++##/.#=######=#./#**++##+++=#/#*++####++=#/.#==####==#./#**+++++++=#/.#========#./..########..',
  ],
  frost: [
    0x60dfff,
    0x436eeb,
    0xe5ffff,
    '.....*....../....#*#...../...#**+#..*./...#**+#.#+#/.#.#*++#.*+#/#*+#*+=##*+#/#*+#*+=#*+=#/#*+=*+=#*+=#/.#*++==*+=#./..#*+++==#../.#**++++==#./..########..',
  ],
  fungus: [
    0xa1ed49,
    0x62359d,
    0xffeba6,
    '...######.../..#**+++=#../.#**++**+=#./.#++**+++=#./#++*++++**=#/#==++++++==#/.###====###./....#**#..../..+.#*=#.+../..#=#*==#.../...#**==#.../..#######...',
  ],
  riftstone: [
    0xc380ff,
    0x5736aa,
    0xf9ceff,
    '.....**...../....#*+#..../...#*++=#.../..#*++==##../.#*++##==+#./.#*+####+=#./.#*+####+=#./..#++##==#../...#++==#.../....#==#..../..##++++##../.##########.',
  ],
  crate: [
    0xd28b46,
    0x885036,
    0xffda80,
    '############/#**********#/#++======++#/#=++====++=#/#==++==++==#/#===++++===#/#===++++===#/#==++==++==#/#=++====++=#/#++======++#/#++++++++++#/############',
  ],
};

// Compare consecutive snapshots locally so solo and co-op share hit feedback.
const impacts = new WeakMap<Phaser.GameObjects.Graphics, { hp: number; at: number }>();

export function drawObject(g: Phaser.GameObjects.Graphics, e: Omit<EntityView, 'id'>, calm: boolean) {
  const k = e.objectKind!,
    t = e.phase!,
    r = e.radius!;
  const now = g.scene.time.now;
  const hp = e.state === 'idle' ? t : 0;
  let hit = impacts.get(g);
  if (!hit || hit.hp !== hp) {
    hit = { hp, at: hit && hp < hit.hp ? now : -Infinity };
    impacts.set(g, hit);
  }
  const step = Math.min(6, Math.floor((now - hit.at) / 30));
  const frame = k + e.state + String(e.state === 'idle' ? t : Math.floor(t * 12)) + ':' + step + calm;
  if (g.name === frame) return;
  g.name = frame;
  g.clear();
  const [light, shade, shine, rows] = art[k];
  if (!calm && step < 6) {
    for (let i = 0; i < 6; i++) {
      const angle = i * Math.PI / 3 + 0.35;
      const d = 11 + step * (i % 2 ? 2 : 3);
      const x = Math.round(Math.cos(angle) * d);
      const y = Math.round(Math.sin(angle) * d - step * (5 - step));
      g.fillStyle(i % 2 ? light : shine, 1 - step / 6).fillRect(x, y, 3, 2);
    }
  }
  if (e.state === 'idle') {
    g.fillStyle(0x100e21, 0.62).fillEllipse(0, 11, 30, 9);
    rows.split('/').forEach((row, y) =>
      [...row].forEach((c, x) => {
        if (c !== '.')
          g.fillStyle(c === '#' ? 0x191327 : step < 2 ? shine : c === '*' ? shine : c === '+' ? light : shade).fillRect(
            x * 2 - 12,
            y * 2 - 12,
            2,
            2,
          );
      }),
    );
    if (e.tell === 'chest') {
      g.fillStyle(0x39212a).fillRect(-5, -6, 10, 3);
      g.fillStyle(0xffaf46).fillRect(-4, -6, 2, 2).fillRect(2, -6, 2, 2);
    }
    if (t < 1)
      g.fillStyle(0x160e21)
        .fillRect(-11, -17, 22, 4)
        .fillStyle(shine)
        .fillRect(-10, -16, 20 * t, 2);
    return;
  }
  if (e.state === 'warning') {
    g.fillStyle(light, 0.19)
      .fillCircle(0, 0, r)
      .lineStyle(2, shine)
      .strokeCircle(0, 0, r)
      .lineStyle(1, light)
      .strokeCircle(0, 0, r * (1 + t))
      .fillStyle(0xfff7ca)
      .fillRect(-2, -9, 4, 11)
      .fillRect(-2, 5, 4, 4);
    return;
  }
  if (k === 'comb' || k === 'barrel') return;
  const time = calm ? 0 : t;
  g.fillStyle(shade, 0.26).fillCircle(0, 0, r).lineStyle(1, light, 0.88).strokeCircle(0, 0, r);
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4 + time * (k === 'riftstone' ? 2 : 0.42),
      d = Math.sqrt((i + 1) / 19) * (r - 7);
    const x = Math.round(Math.cos(a) * d),
      y = Math.round(Math.sin(a) * d);
    if(k==='rod')g.lineStyle(1,shine).lineBetween(x,y,x+6,y-10);
    else if(k==='flywheel')g.fillStyle(light,.8).fillRect(x-3,y-3,6,6).fillStyle(shade).fillRect(x-1,y-1,2,2);
    else if(k==='pearl')g.lineStyle(1,shine,.8).strokeCircle(x,y,3);
    else if(k==='seed')g.fillStyle(light).fillTriangle(x-3,y,x+4,y-6,x+2,y+3);
    else if(k==='urn')g.fillStyle(shine).fillRect(x-4,y,8,1);
    else if (k === 'furnace') flame(g, x, y + 3, 11, i * 3 + time * 9, calm);
    else if (k === 'riftstone') g.fillStyle(light, 0.8).fillRect(x, y, 4, 3);
    else {
      g.fillStyle(light, 0.15).fillCircle(x, y, 13 + 3 * Math.sin(i + time * 4));
      g.fillStyle(shine, 0.85).fillRect(x - 1, y - 2, 2, 5);
      if (k === 'frost') g.fillRect(x - 3, y, 6, 1);
    }
  }
  if (k === 'riftstone') g.fillStyle(0x100a17).fillCircle(0, 0, 11).lineStyle(2, shine).strokeCircle(0, 0, 11);
}
