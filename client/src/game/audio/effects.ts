import type { ModifierId } from '../data/modifiers';
import { signatures, techniques } from '../data/signatures';
import type { EnemyId } from '../data/enemies';

// Milliseconds, start/end Hz, gain, oscillator, delay, vibrato depth in Hz.
type Layer = [number, number, number, number, ('pulse' | 'dust' | 'sine' | 'triangle')?, number?, number?];
type Patch = Layer[];
const snap: Layer = [22, 5200, 1200, 0.21, 'dust'];
const bolt: Layer = [36, 620, 145, 0.16, 'pulse', 38];
const rifle: Patch = [[96, 228, 47, 0.47], [43, 3100, 360, 0.33, 'dust'], snap, bolt];
const ice: Patch = [[140, 1730, 1360, 0.21, 'sine'], [118, 2290, 2170, 0.12, 'sine', 28], snap];
const acid: Patch = [
  [110, 170, 640, 0.27, 'sine'],
  [88, 315, 95, 0.26, 'triangle', 57],
  [144, 900, 340, 0.1, 'dust'],
];
const zap: Patch = [
  [86, 1260, 114, 0.19, 'pulse', 0, 220],
  [54, 3200, 720, 0.2, 'dust'],
];
const voidPull: Patch = [
  [246, 484, 45, 0.27, 'triangle', 0, 58],
  [196, 119, 47, 0.26, 'sine', 20],
];
const smash: Patch = [
  [230, 135, 37, 0.48, 'sine'],
  [193, 2300, 115, 0.31, 'dust'],
  [89, 181, 43, 0.19, 'pulse'],
];
const coin: Patch = [
  [99, 1170, 1180, 0.22, 'sine'],
  [143, 1730, 1760, 0.2, 'triangle', 46],
];
const metal: Patch = [[84, 810, 310, 0.23], [104, 1670, 1460, 0.15, 'sine'], snap];
const wing: Patch = [
  [132, 289, 154, 0.16, 'pulse', 0, 66],
  [106, 498, 238, 0.14, 'triangle', 23, 84],
];
const wind: Patch = [
  [176, 420, 3600, 0.21, 'dust'],
  [140, 135, 710, 0.14, 'triangle'],
];
const lock: Patch = [snap, [43, 432, 117, 0.23, 'pulse', 12]];
const click: Patch = [
  [46, 730, 377, 0.2],
  [13, 4600, 600, 0.09, 'dust'],
];
const heal: Patch = [
  [155, 375, 945, 0.23, 'sine'],
  [145, 777, 1260, 0.17, 'triangle', 50],
];
const gun: Record<ModifierId, Patch> = {
  side: [snap, [46, 770, 245, 0.19]],
  accelerate: [[90, 188, 910, 0.2]],
  return: [
    [83, 709, 198, 0.19],
    [68, 213, 700, 0.15, 'triangle', 68],
  ],
  shrapnel: [snap, [95, 4200, 160, 0.23, 'dust', 20]],
  spiral: [[117, 455, 701, 0.18, 'triangle', 0, 204]],
  redirect: [[46, 413, 1120, 0.16, 'pulse']],
  drill: [[126, 235, 115, 0.18, 'pulse', 0, 120]],
  orbit: [[166, 540, 273, 0.22, 'sine', 0, 98]],
  sidecar: [bolt, [76, 250, 70, 0.14, 'triangle', 12]],
  spark: [...zap, [80, 291, 76, 0.14, 'triangle', 12]],
  dart: [snap, [84, 332, 82, 0.14, 'triangle', 12]],
  pocket: [...smash, [88, 373, 88, 0.14, 'triangle', 12]],
  scatter: [snap, [92, 414, 94, 0.14, 'triangle', 12]],
  acid: [...acid, [96, 455, 100, 0.14, 'triangle', 12]],
  wavegun: [...smash, [100, 496, 106, 0.14, 'triangle', 12]],
  cryo: [...ice, [104, 537, 112, 0.14, 'triangle', 12]],
  tesla: [...zap, [108, 578, 118, 0.14, 'triangle', 12]],
  missile: [...wind, [112, 619, 124, 0.14, 'triangle', 12]],
  mortar: [...smash, [116, 660, 130, 0.14, 'triangle', 12]],
  plasma: [[100, 245, 1380, 0.15, 'triangle'], [165, 1500, 92, 0.23, 'pulse', 100], [180, 340, 55, 0.28, 'sine', 100]],
  tracer: [snap, [124, 742, 142, 0.14, 'triangle', 12]],
  lead: [bolt, [128, 783, 148, 0.14, 'triangle', 12]],
  hollow: [snap, [132, 824, 154, 0.14, 'triangle', 12]],
  tips: [...zap, [136, 865, 160, 0.14, 'triangle', 12]],
  serrated: [snap, [140, 906, 166, 0.14, 'triangle', 12]],
  barrel: [bolt, [144, 947, 172, 0.14, 'triangle', 12]],
  double: [bolt, [148, 988, 178, 0.14, 'triangle', 12]],
  wobble: [...wind, [152, 1029, 184, 0.14, 'triangle', 12]],
  execution: [...smash, [156, 1070, 190, 0.14, 'triangle', 12]],
  shred: [snap, [160, 1111, 196, 0.14, 'triangle', 12]],
  cluster: [...smash, [164, 1152, 202, 0.14, 'triangle', 12]],
  leech: [...heal, [168, 1193, 208, 0.14, 'triangle', 12]],
  volatile: [...smash, [172, 1234, 214, 0.14, 'triangle', 12]],
  momentum: [...wind, [176, 1275, 220, 0.14, 'triangle', 12]],
  flamethrower: [[205, 1320, 215, 0.46, 'dust'], [145, 122, 66, 0.17, 'triangle', 0, 16], [92, 2700, 720, 0.21, 'dust', 63]],
  scorch: [
    [122, 850, 110, 0.29, 'dust'],
    [76, 300, 80, 0.16],
  ],
  grow: [[126, 214, 83, 0.29, 'sine']],
  grenade: [[148, 203, 48, 0.39, 'sine'], [70, 730, 180, 0.32, 'dust'], bolt],
  rail: [
    [172, 1630, 71, 0.25, 'triangle'],
    [74, 3800, 250, 0.15, 'dust'],
  ],
  replicate: [
    [46, 576, 322, 0.18],
    [55, 769, 466, 0.15, 'triangle', 42],
  ],
  storm: [...zap, [92, 280, 70, 0.19, 'triangle', 39]],
  singularity: [...voidPull, [196, 114, 52, 0.2, 'sine']],
  fractal: [[94, 1120, 326, 0.15, 'triangle', 0, 212], snap],
  rear: [bolt, snap],
  burst: [bolt, [40, 431, 109, 0.19, 'pulse']],
  wide: [[93, 149, 58, 0.31], snap],
  bounce: [[81, 661, 1370, 0.19]],
  explode: smash,
  poison: acid,
  pierce: [[69, 1470, 421, 0.18, 'triangle'], snap],
  split: [
    [70, 560, 88, 0.21],
    [65, 692, 130, 0.18, 'triangle', 16],
  ],
  knockback: [[105, 180, 49, 0.31], bolt],
  freeze: ice,
  chain: zap,
  blackhole: voidPull,
};
const powers: Record<string, Patch> = {
  blink: [...zap, [93, 125, 1110, 0.2, 'sine', 50]],
  shield: [...metal, [250, 272, 534, 0.22, 'sine']],
  heal,
  pulse: [...smash, [178, 263, 855, 0.18]],
  frost: ice,
  dash: [...wind, [224, 1300, 112, 0.26, 'dust', 44]],
  guard: [...lock, bolt],
  purge: [...wind, ...metal],
  sprint: wind,
};
export const deaths: Record<EnemyId, string> = {
  swordsman: 'clang', spearman: 'clatter', mauler: 'thud', archer: 'squeak',
  rifleman: 'shortout', grenadier: 'clatter', flanker: 'vanish', mason: 'crumble',
  shambler: 'crumble',
  runner: 'squeak',
  brute: 'thud',
  spitter: 'splat',
  bomber: 'blast',
  nest: 'crumble',
  plated: 'clang',
  splitter: 'splat',
  charger: 'thud',
  mender: 'spirit',
  bulwark: 'clang',
  blinker: 'vanish',
  swarmling: 'squeak',
  bloater: 'blast',
  mirror:'clang', commander:'thud', magnet:'shortout',
  warlord: 'thud',
  shield: 'clang',
  digger: 'crumble',
  sniper: 'shortout',
  mimic: 'clatter',
  caller: 'spirit',
  shade: 'vanish',
  lich: 'spirit',
};
const regional: Record<string, Patch> = {
  leviathan: [...wind,[520,153,47,.33,'sine',38,7]],
  roc: [...zap,[341,1770,784,.13,'triangle',51,8]],
  pharaoh: [...lock,[420,312,395,.22,'pulse',25,13]],
  treant: [...wind,[270,97,60,.18,'dust',84]],
  automaton: [...metal,...lock,[82,1510,1080,.2,'pulse',223]],
  bishop: [...heal,[370,232,145,.25,'triangle',110,4]],
  lichKing: [...voidPull,[630,750,130,.17,'sine',71,9]],
  butcher: metal,
  hive: wing,
  warden: ice,
  plague: acid,
  void: voidPull,
  boss: zap,
};
const patches: Record<string, Patch> = {
  click,
  step: [[58, 163, 72, .19], [32, 1550, 340, .14, 'dust']],
  phase: [...voidPull, [310, 183, 548, .16, 'pulse', 91], [233, 366, 1096, .095, 'sine', 126]],
  clear: [[105, 588, 588, .19], [138, 880, 880, .2, 'triangle', 65], [218, 1175, 1175, .18, 'sine', 118]],
  hurt: [[131, 230, 63, .32, 'pulse'], [94, 3200, 150, .29, 'dust'], [188, 125, 44, .31, 'sine']],
  chain: zap,
  win: [[220, 294, 294, .24], [248, 440, 440, .21, 'triangle', 78],
    [420, 587, 587, .23, 'triangle', 156], [565, 880, 880, .16, 'sine', 232]],
  lose: [[318, 392, 380, .21], [320, 311, 296, .23, 'triangle', 192],
    [710, 196, 144, .25, 'triangle', 393], [800, 98, 72, .26, 'sine', 393]],
  epicBuy: [[180, 850, 1260, 0.21, 'sine'], [210, 1670, 1690, 0.19, 'triangle', 85]],
  legendBuy: [[320, 390, 1170, 0.25, 'triangle'], [430, 1560, 1570, 0.22, 'sine', 140], [105, 2800, 610, 0.13, 'dust']],
  readyQ: [[115, 740, 740, 0.23, 'sine'], [140, 1110, 1110, 0.19, 'triangle', 48]],
  readyE: [[120, 990, 990, 0.22, 'sine'], [160, 660, 660, 0.2, 'triangle', 55]],
  tick: [[14, 5200, 1300, 0.2, 'dust'], [57, 1730, 1490, 0.29, 'sine'], [32, 820, 580, 0.17]],
  tock: [[16, 4100, 910, 0.2, 'dust'], [63, 1090, 890, 0.28, 'sine'], [38, 610, 440, 0.19]],
  hover: [[28, 708, 803, 0.12, 'sine']],
  confirm: [...click, [84, 560, 973, 0.18, 'triangle', 23]],
  buy: coin,
  lock,
  undo: [[98, 969, 392, 0.19]],
  reroll: [snap, bolt, [35, 520, 340, 0.14, 'pulse', 88]],
  equip: [...lock, [54, 910, 218, 0.17, 'triangle', 44]],
  deny: [[110, 140, 94, 0.18, 'pulse']],
  secret: [...voidPull, ...coin],
  reward: [...coin, [205, 2100, 1780, 0.12, 'sine', 96]],
  rifle,
  'weapon-revolver': [snap, [140, 282, 43, .46], [69, 1800, 120, .31, 'dust'], [66, 733, 130, .19, 'pulse', 85]],
  'weapon-smg': [[46, 315, 78, .42], [34, 2750, 530, .28, 'dust']],
  'weapon-shotgun': [...smash, [62, 2800, 870, .17, 'dust', 19], bolt],
  'weapon-sniper': [snap, [146, 177, 38, .44], [222, 3500, 210, .27, 'dust'], [142, 660, 251, .13, 'triangle', 77]],
  'weapon-crossbow': [[70, 510, 1580, .18, 'dust'], [154, 218, 136, .29, 'triangle', 10, 35], bolt],
  'weapon-arcRifle': [...zap, [67, 385, 1540, .2, 'triangle', 23]],
  'weapon-minigun': [[56, 222, 60, .37], [47, 1400, 405, .31, 'dust'], [33, 450, 90, .15, 'pulse', 18]],
  'weapon-plasmaRifle': [[156, 1200, 96, .39, 'sine', 0, 134], [76, 355, 1210, .16, 'pulse']],
  'weapon-sawblade': [[201, 185, 612, .19, 'pulse', 0, 38], [135, 5900, 210, .27, 'dust']],
  'weapon-sword': [...wind, [154, 1346, 965, .16, 'sine', 44]],
  'weapon-daggers': [[80, 2600, 440, .37, 'dust'], [63, 2080, 990, .11, 'sine']],
  'weapon-hammer': [[291, 90, 440, .25, 'dust'], [210, 156, 61, .3, 'sine', 20]],
  'weapon-spear': [[98, 370, 3200, .3, 'dust'], [87, 836, 407, .12, 'pulse', 41]],
  'weapon-battleaxe': [[201, 182, 1520, .29, 'dust'], [175, 361, 97, .21, 'triangle', 33]],
  'weapon-whip': [...wind, [35, 4380, 120, .44, 'dust', 87]],
  'melee-impact': [snap, [113, 197, 51, .42], [83, 1310, 1147, .17, 'sine']],
  graze: [[115, 2900, 480, 0.35, 'dust']],
  hit: [[34, 860, 175, 0.16], snap],
  crit: [...metal, [76, 1608, 950, 0.11, 'pulse']],
  revive: heal,
  pickup: [[68,450,940,0.18,'sine'], [85,1120,1480,0.12,'triangle',35]],
  level: [[125,510,1050,0.17,'triangle'], [174,1450,1820,0.13,'sine',65], [90,2300,2000,0.08,'dust',110]],
  stinger: [...wing, [94, 1430, 425, 0.2, 'triangle', 0, 64]],
  spore: [[120, 190, 655, 0.25, 'sine'], [98, 930, 170, 0.2, 'dust', 44]],
  enemyShot: [[82, 375, 97, 0.24, 'triangle', 0, 40]],
  block: metal,
  laser: [
    [180, 720, 1460, 0.18, 'sine'],
    [130, 946, 1650, 0.12, 'pulse', 160],
  ],
  veil: [
    [170, 2100, 133, 0.21, 'dust'],
    [175, 716, 106, 0.18],
  ],
  buried: [[284, 341, 93, 0.34, 'dust', 0, 88]],
  summon: [[221, 176, 382, 0.23, 'triangle', 0, 49]],
  pounce: [...lock, ...wing],
  crumble: [[99, 1350, 99, 0.28, 'dust']],
  squeak: [[65, 646, 94, 0.18]],
  thud: [[122, 148, 38, 0.36], snap],
  splat: acid,
  detonate: [...smash, [320, 105, 37, 0.26, 'sine', 38]],
  blast: smash,
  clang: metal,
  spirit: [[213, 749, 171, 0.21, 'sine', 0, 55]],
  vanish: voidPull,
  shortout: zap,
  clatter: [...lock, ...coin],
};
for (const [id, p] of Object.entries(gun)) patches['mod-' + id] = p;
// Hero material, then a short individual flourish. Related abilities keep
// the same sonic identity even when a technique is shared across heroes.
const shadow: Patch = [...voidPull, [320, 233, 259, .16, 'sine', 70, 16]];
const ward: Patch = [...metal, [227, 327, 657, .19, 'sine', 40]];
const fortune: Patch = [...coin, [164, 2340, 2337, .15, 'sine', 92]];
const beast: Patch = [[294, 310, 714, .18, 'triangle', 0, 32], [196, 412, 980, .13, 'sine', 71, 18]];
const clock: Patch = [...wind, ...lock, [43, 1330, 965, .21, 'sine', 132]];
const voices: Record<string, Patch> = {
  Doug: ward, Tank: [...lock, ...metal], Golem: [...smash, ...lock],
  Scout: wind, Chronomancer: clock, Monk: [...wind, ...heal],
  Engineer: [bolt, ...zap], Gunsmith: [bolt, ...rifle], Gunslinger: rifle,
  Frostborn: ice, Alchemist: acid, Demolitionist: smash, Summoner: beast,
  Medic: heal, Pacifist: [...heal, ...wind], Scavenger: [...metal, ...coin],
  Merchant: fortune, Gambler: [...lock, ...fortune], 'Cursed Knight': [...lock, ...shadow],
  Vampire: [...wing, ...shadow], Necromancer: shadow, Berserker: [...smash, ...wing],
};
for (const id of Object.keys(techniques)) {
  const family = voices[signatures[id]?.hero] ?? zap;
  const pitch = 200 + Array.from(id).reduce((n,c)=> (n*31+c.charCodeAt(0))%440,0);
  powers[id] = [...family, [138, pitch, pitch*1.6, .14, 'triangle', 26],
    [147, pitch*1.5, pitch*1.51, .11, 'sine', 80+pitch%51]];
}
for (const [id, p] of Object.entries(powers)) patches['cast-' + id] = p;
for (const [id, p] of Object.entries(regional)) {
  patches['boss-' + id] = [...smash, ...p, [500, 124, 46, 0.28, 'triangle', 85, 12]];
  patches['attack-' + id] = p;
}

// The tell and the release are separate events. Slowing or interrupting
// an enemy therefore cannot play an impact early.
const enemyCues = {
  brute: [
    [[310,110,340,.28,'dust',0,55],[100,690,580,.18,'triangle',190]],
    [[240,1500,64,.34,'dust'],[185,167,43,.38,'triangle']],
  ],
  charger: [
    [[355,76,226,.34,'pulse',0,10],[175,94,330,.18,'dust',180]],
    [[165,484,66,.42,'triangle'],[140,1840,110,.42,'dust']],
  ],
  blinker: [
    [[235,363,890,.28,'sine'],[240,720,1700,.2,'triangle',110]],
    [[165,1290,189,.33,'pulse'],[155,640,91,.3,'sine',65]],
  ],
  warlord: [
    [[265,96,137,.34,'triangle'],[185,142,233,.28,'pulse',140]],
    [[184,680,220,.31,'dust'],[110,340,107,.32,'triangle'],[105,490,166,.25,'triangle',70]],
  ],
  swordsman: [
    [metal[1], [176,320,910,.25,'triangle',12]],
    [[117,4200,190,.31,'dust'], [74,680,78,.36], [145,1380,860,.13,'sine',40]],
  ],
  spearman: [
    [[63,185,92,.26], [104,234,153,.27,'pulse',80], [92,4800,1030,.17,'dust',65]],
    [[97,311,1260,.22,'pulse'], [122,2400,130,.29,'dust'], [92,265,73,.26,'triangle',43]],
  ],
  mauler: [
    [[290,77,240,.37,'pulse',0,13], [211,175,416,.27,'sine'], [142,1130,314,.21,'dust']],
    [...smash, [193,65,39,.23,'sine',82]],
  ],
  archer: [
    [[270,199,620,.32,'triangle',0,20], [184,720,2150,.16,'dust',44]],
    [[92,1550,184,.38,'triangle',0,160], [120,1380,218,.12,'sine'], [69,2600,488,.18,'dust']],
  ],
  rifleman: [
    [...lock, [26,2700,480,.24,'dust',87], [58,395,526,.24,'pulse',93]],
    [[114,204,55,.39,'pulse'], [80,4680,120,.27,'dust'], [64,112,48,.2,'sine',24]],
  ],
  grenadier: [
    [[220,1450,4900,.26,'dust'], [44,780,805,.26,'sine'], [56,1050,1100,.25,'sine',135]],
    [[310,178,32,.44,'triangle'], [275,4670,69,.41,'dust'], [114,142,41,.16,'pulse',37]],
  ],
  flanker: [
    [[86,810,960,.25,'sine'], [125,1120,1590,.19,'triangle',48], [125,230,1577,.2,'dust']],
    [[104,1000,112,.29,'dust'], [70,770,231,.26,'pulse',0,49]],
  ],
  mason: [
    [[93,276,92,.26,'triangle'], [59,1150,90,.27,'dust'], [82,366,97,.35,'triangle',108]],
    [[175,121,60,.29], [89,2180,105,.34,'dust'], [167,880,152,.26,'dust',62], [102,179,71,.28,'triangle',110]],
  ],
} satisfies Partial<Record<EnemyId,[Patch, Patch]>>;
for (const [id, [windup, release]] of Object.entries(enemyCues)) {
  patches['windup-' + id] = windup;
  patches['release-' + id] = release;
}

// Short transients leave room for enemy windups. The three streak calls use
// one voice at increasing pitch, just like the two feet alternate their pitch.
const accents = {
  absorb: [[146, 290, 175, .32, 'sine'], [165, 1280, 1050, .21], [105, 1920, 1840, .16, 'sine', 24], snap],
  shatter: [snap, [96, 340, 56, .39], [164, 4800, 610, .22, 'dust'], [132, 2060, 900, .19, 'sine', 20],
    [155, 1390, 580, .19, 'triangle', 66], [128, 2530, 1760, .1, 'sine', 110]],
  evade: [[112, 380, 3300, .27, 'dust'], [116, 1800, 210, .19, 'dust', 54], [128, 960, 241, .2, 'sine', 16]],
  vent: [[68, 380, 146, .25, 'pulse', 24], [365, 3300, 180, .36, 'dust', 52],
    [270, 1370, 185, .15, 'triangle', 60, 60], [60, 560, 197, .2, 'pulse', 414], [99, 921, 987, .15, 'sine', 443]],
  spin: [[172, 145, 440, .22, 'pulse', 0, 17], [144, 800, 2500, .15, 'dust'], [87, 860, 430, .2, 'triangle', 108]],
  phoenix: [[448, 120, 1940, .28, 'dust'], [265, 104, 520, .33], [277, 411, 828, .21, 'pulse', 115],
    [404, 1240, 1250, .19, 'sine', 242], [310, 2480, 2510, .1, 'sine', 275]],
  streak: [[55, 320, 125, .25, 'pulse'], [124, 510, 990, .2, 'triangle', 15],
    [204, 1470, 1490, .19, 'sine', 87], [99, 2940, 2970, .1, 'sine', 98]],
  stepGrass: [[84, 2300, 570, .2, 'dust'], [48, 168, 86, .19], [38, 3100, 890, .15, 'dust', 31]],
  stepSnow: [[114, 1380, 220, .3, 'dust'], [65, 750, 3200, .18, 'dust', 23], [48, 220, 106, .16]],
  stepWater: [[99, 1770, 420, .21, 'dust'], [63, 270, 660, .19, 'sine'], [72, 460, 960, .13, 'sine', 44]],
  stepIce: [[125, 2600, 720, .19, 'dust'], [102, 1470, 1650, .14, 'sine'], [45, 298, 140, .21]],
  stepMud: [[69, 156, 68, .24], [92, 123, 420, .17, 'pulse', 22], [109, 1120, 244, .23, 'dust']],
  stepMetal: [[60, 238, 88, .28], [96, 847, 790, .14, 'triangle'], [51, 1650, 1410, .12, 'sine', 9], snap],
  stepDust: [[69, 168, 69, .25], [102, 1530, 340, .28, 'dust'], [50, 3480, 840, .1, 'dust', 31]],
  stepVoid: [[124, 330, 102, .2, 'sine'], [122, 540, 1030, .14, 'triangle', 26], [60, 1900, 840, .14, 'dust']],
} satisfies Record<string, Patch>;
Object.assign(patches, accents, {
  parry: [snap,[77,460,920,.24],[226,2210,2070,.18,'sine'],[173,3280,3010,.12,'sine',26]],
  flyby: [[162,1390,355,.22,'sine',0,19],[168,3800,320,.31,'dust']],
  hitArmor: [snap,[72,750,422,.27],[92,1850,1790,.13,'sine']],
  hitBone: [[32,981,417,.26],[34,672,288,.2,'pulse',26],[45,1400,630,.19,'dust',39]],
  hitSoft: [[68,215,55,.33],[45,1200,200,.23,'dust']],
  breakWood: [[80,290,72,.29],[124,1840,85,.32,'dust'],[48,380,119,.22,'pulse',44]],
  breakGlass: [...ice,[202,3460,1805,.16,'sine',32],[147,2040,790,.2,'dust',6]],
  breakWax: [[130,165,455,.28,'sine'],[110,240,58,.3,'triangle',32],[60,510,180,.22,'sine',96]],
  breakClay: [snap,[97,530,148,.3],[104,1750,1375,.13,'sine',41],[94,1310,725,.18,'dust',87]],
  breakMetal: [...metal,[164,213,90,.32],[82,921,701,.16,'pulse',72]],
  unlock: [[42,285,720,.2,'pulse'],[28,2500,1500,.19,'dust',37],[72,680,852,.15,'sine',48]],
  downed: [[152,730,720,.26],[205,466,447,.26,'triangle',128],[276,232,209,.15,'sine',124]],
  aid: [[155,504,551,.21,'sine'],[80,1010,1100,.13]],
  aidLost: [[153,493,190,.21,'triangle'],[88,720,160,.14,'dust']],
} satisfies Record<string, Patch>);

// Quiet, intermittent textures in district order. No extra downloads or persistent loops.
const habitats: Patch[] = [
  [[580,1530,1290,.26,'sine'],[370,735,670,.22],[450,118,45,.27,'dust'],[187,201,84,.17,'sine',379]],
  [[1060,193,237,.24,'pulse',0,9],[96,360,725,.23,'sine',576],[112,282,463,.19,'sine',696]],
  [[1370,830,179,.36,'dust'],[317,2190,1330,.15,'sine',448],[89,1440,105,.2,'dust',451]],
  [[162,2460,1880,.21,'sine'],[151,2120,3120,.21,'sine',151],[677,575,191,.26,'dust',311]],
  [[1210,88,43,.42,'sine',0,3],[910,425,1440,.22,'dust',50],[649,1390,274,.17,'dust',434]],
  [[1040,876,881,.2,'sine'],[951,1750,1729,.16,'sine',101],[630,890,860,.13,'sine',223]],
  [[1420,222,92,.32,'sine',0,3],[1270,130,52,.31,'dust'],[151,301,704,.19,'sine',626]],
  [[1230,288,66,.38,'dust'],[526,97,44,.27,'sine',171,13],[820,441,152,.19,'dust',404]],
  [[1190,1470,311,.31,'dust'],[854,540,1290,.15,'dust',309]],
  [[180,1760,3030,.24,'sine'],[128,2400,1740,.21,'sine',188],[610,1300,290,.22,'dust',263]],
  [[57,672,320,.28,'pulse'],[148,1180,875,.19],[58,520,190,.19,'pulse',311],[310,3600,541,.26,'dust',330]],
  [[1450,349,342,.3,'sine'],[1040,739,711,.16,'sine'],[830,130,87,.24,'dust',309]],
  [[1020,208,83,.32,'dust'],[95,936,606,.17,'triangle',302],[99,781,354,.21,'triangle',427]],
];
habitats.forEach((patch,i) => patches['habitat-' + i] = patch);
Object.entries(voices).forEach(([name, patch], i) =>
  patches['hero-' + name] = [...patch, [132, 380+i*26, 647+i*31, .13, 'triangle', 52]]);

// Independent noise generator so loading effects never changes gameplay randomness.
export function effects(rate: number) {
  let seed = 173;
  return Object.fromEntries(
    Object.entries(patches).map(([key, layers]) => {
      const frames = (ms: number) => Math.ceil((ms * rate) / 1000);
      const out = new Float32Array(frames(Math.max(...layers.map((l) => l[0] + (l[5] ?? 0))) + 1));
      for (const [ms, start, end, gain, wave = 'triangle', delay = 0, vibrato = 0] of layers) {
        const offset = frames(delay),
          length = frames(ms);
        let phase = 0,
          noise = 0;
        for (let i = 0; i < length; i++) {
          const t = i / length;
          const hz = Math.max(30, start * (end / start) ** t + vibrato * Math.sin((2 * Math.PI * i * 31) / rate));
          phase = (phase + hz / rate) % 1;
          noise +=
            (2 * ((seed = (seed * 16807) % 2147483647) / 2147483647) - 1 - noise) * Math.min(1, (6 * hz) / rate);
          const sample =
            wave === 'dust'
              ? noise
              : wave === 'pulse'
                ? phase < 0.3
                  ? 0.7
                  : -0.3
                : wave === 'sine'
                  ? Math.sin(phase * 2 * Math.PI)
                  : 1 - 4 * Math.abs(phase - 0.5);
          out[offset + i] += sample * gain * Math.min(1, (i * 900) / rate) * (1 - t) ** 1.6;
        }
      }
      if (key.startsWith('boss-')) {
        for (let i = 0; i < out.length; i++) out[i] *= 0.8;
      }
      return [key, out];
    }),
  );
}
