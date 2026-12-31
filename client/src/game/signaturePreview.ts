import { pathBonuses, signatureItems } from './data/signatures';
import { meleeWeapon } from './data/weapons';
import { abilityPower, criticalMultiplier, curses, fittings, healingFactor, heroName, lifestealPercent, pathItem, stacks, type RunState } from './run';
import { blastRadius, dodge, goldPercent, luck, meleeReach, reach, regen, rifle } from './stats';

type Signature = keyof typeof signatureItems;
type Weapon = ReturnType<typeof rifle>;

// Some bonuses only apply in combat. Show their own contribution rather than
// counting a temporary buff or a summon as part of the permanent weapon stats.
export function signaturePreview(id: Signature, run: RunState, next: RunState, before: Weapon, after: Weapon) {
  const n = stacks(id, run);
  const path = Object.hasOwn(pathBonuses, id) ? pathBonuses[id as keyof typeof pathBonuses] : undefined;
  if (path && !run.evolution) return 'Choose a path';
  const delta = (label: string, a: number, b: number) =>
    label + ' ' + Number(a.toFixed(a >= 10 ? 1 : 2)) + ' > ' + Number(b.toFixed(b >= 10 ? 1 : 2));
  const stat = (label: string, value: (r: RunState) => number) => delta(label, value(run), value(next));
  const bonus = (label: string, step: number, base = 0) => delta(label, base + n * step, base + (n + 1) * step);
  const chance = (label: string, a: number, b: number, cap = 100) =>
    a >= cap ? label + ' capped' : delta(label + '%', a, Math.min(cap, b));
  const once = (label: string) => n ? 'Already active' : label;
  const low = (r: RunState) => ({ ...r, hp: Math.floor(r.maxHp * .25) });
  switch (path?.[0] ?? id) {
    case 'hp': case 'knightsCrest': case 'fortressCore': case 'boneRing': case 'toolBelt': case 'ironJaw': case 'basalt':
      return delta('HP', run.maxHp, next.maxHp);
    case 'armor': case 'steelPlating': case 'quietMind': case 'marblePlate': case 'darkPlate': case 'salvagePlate':
      return delta('Armor', before.armor, after.armor);
    case 'regen': case 'sterileBandages': case 'incense': case 'oliveBranch':
      return heroName(run) === 'Golem' ? 'No regen' : stat('HP/16s', regen);
    case 'heal': case 'medicalLicense': return stat('Heal %', r => healingFactor(r) * 100);
    case 'emergencyKit': return stat('Low HP %', r => healingFactor(low(r)) * 100);
    case 'drain': case 'bloodChalice': return stat('Drain %', lifestealPercent);
    case 'ward': return stat('Shield', r => Math.round(pathItem(r, 'ward') * (1 + .25 * stacks('sacredPendant',r))));
    case 'dodge': case 'hexMirror': case 'windbreaker': case 'quietSandals': {
      const extra = id === 'windbreaker' || id === 'quietSandals' ? 6 : 0;
      const a = dodge(run) + extra * n, b = dodge(next) + extra * (n + 1);
      return a === b && a > 0 && (id !== 'hexMirror' || curses(run)) ? 'Dodge capped' : chance('Dodge', a, b, 90);
    }
    case 'attack': case 'heavyAmmunition': case 'barePalm': case 'denseCore': case 'pactBlade': case 'gearbox':
      return delta('Hit', before.hit, after.hit);
    case 'speed': case 'featherweight': case 'snowBoots': case 'silkRobe':
      return delta('Speed', before.moveSpeed, after.moveSpeed);
    case 'rate': case 'lightweightAmmo': case 'brassRivets': case 'blackCandle':
      if ((id === 'brassRivets' && !fittings(run)) || (id === 'blackCandle' && !curses(run))) return delta('Rate', before.rate, after.rate);
      return before.rate === after.rate ? 'Rate capped' : delta('Rate', before.rate, after.rate);
    case 'crit': case 'coldSteel': case 'futureSight': return chance('Crit', before.critPercent, after.critPercent);
    case 'critPower': case 'silverBullets': return stat('Crit x', criticalMultiplier);
    case 'power': case 'catalyst': return stat('Power', abilityPower);
    case 'charge': case 'prayerBeads': case 'clockworkLens': return delta('Charge %', before.rechargePercent, after.rechargePercent);
    case 'gold': return stat('Gold %', goldPercent);
    case 'luck': case 'luckyDice': return luck(run) >= 100 ? 'Luck capped' : stat('Luck', luck);
    case 'blast': return stat('Blast %', r => 100 + pathItem(r, 'blast') + 25 * stacks('nitroPowder',r));
    case 'construct': return stat('Ally %', r => 100 + pathItem(r, 'construct'));
    case 'attachment': case 'spareParts': case 'workbench':
      return stat('Mod %', r => (100 + 20 * stacks('spareParts', r) + 18 * stacks('workbench', r) +
        pathItem(r, 'attachment')) * .85 ** stacks('unstableCapacitor', r));
    case 'overclock': case 'coolingSystem': case 'oiledGears':
      return stat('Rate %', r => 100 + 16 * stacks('coolingSystem', r) + 20 * stacks('oiledGears', r) + 40 * stacks('unstableCapacitor', r));
    case 'assembly': return n >= 12 ? 'Drones capped' : bonus('Drones', 1);
    case 'runningShoes': return bonus('Bonus %', Math.floor(before.moveSpeed / 10));
    case 'huntersLens': return stat('Crit x', r => criticalMultiplier(r) + .5 * stacks('huntersLens',r));
    case 'mechanicalArmy': return once('Drones 0 > 2');
    case 'precisionTools': return bonus('Bonus %', 7 * fittings(run));
    case 'draculasHeart': return once('Bats 0 > 2');
    case 'membershipCard': return n >= 5 ? 'Reroll capped' : bonus('Save %', 10);
    case 'goldenPockets': case 'rustyHook': return stat('Pickup %', reach);
    case 'couponBook': case 'pokerChip':
      return stat('Sale %', r => 100 * (1 - .9 ** stacks('couponBook',r) * .85 ** stacks('pokerChip',r)));
    case 'goldPlatedBullets': return stat('Bonus %', r => Math.min(25, Math.floor(r.spent / 75)) * stacks(id,r));
    case 'deadMansHand': return chance('6th crit', before.critPercent + 45 * n, after.critPercent + 45 * (n + 1));
    case 'extraFuse': return stat('Blast px', blastRadius);
    case 'fourLeafClover': return stat('Roll %', r => 100 * (1 - .9 ** stacks(id,r)));
    case 'doubleorNothing': return once('Odds 50 / 50');
    case 'fieldHospital': return once('Pool 0 > 30 HP');
    case 'boneDragon': return once('Dragon 0 > 1');
    case 'alphaWolf': return once('Wolf 0 > 1');
    case 'philosopherStone': return once('On crit 2 effects');
    case 'iceShard': return delta('Chill ms', n ? 1200 + 360 * n : 0, 1560 + 360 * n);
    case 'rangefinder': return meleeWeapon(run) ? stat('Reach px', meleeReach) : delta('Speed', before.bulletSpeed, after.bulletSpeed);
    case 'furyKnot': return stat('Low rate', r => rifle(low(r)).rate);
    case 'redLeather': return stat('Low armor', r => rifle(low(r)).armor);
    case 'mountainSoul': return bonus('Quake', run.maxHp * .24);
    case 'ashSeal': return bonus('Bonus %', 8 * curses(run));
    case 'abyssCrown': return bonus('Blast', 28 + 15 * curses(run));
    case 'timeLoop': return once('Reset / 7 casts');
  }
  const [label, step, base = 0] = contributions[id as keyof typeof contributions];
  return bonus(label, step, base);
}

// Per-copy combat effects. The optional third column gives a nonzero baseline.
const contributions = {
  holyWater: ['Elite +%',25], royalArmor: ['Block',2], sacredPendant: ['Shield %',25,100],
  battleStandard: ['Bonus %',18], excalibur: ['Blade',36], phantomCloak: ['Decoy s',3],
  reinforcedSkull: ['Block',3], spikedArmor: ['Return x',2], walkingFortress: ['Max ward',30],
  targetingChip: ['Range %',35,100], powerSupply: ['Power %',25,100],
  ancientFang: ['Bonus %',18], crimsonRing: ['Bonus %',36], batWings: ['Speed +',25], bloodReservoir: ['Bonus %',20],
  investmentPortfolio: ['Max gold',5], midasTouch: ['Blast',28],
  quickdrawHolster: ['Rate +%',40], bandolier: ['Rate +%',18], sharpshootersBadge: ['Bonus %',30], highNoon: ['Hit',32],
  nitroPowder: ['Blast +%',25], fragmentationCasing: ['Shard',8], blastShield: ['Block',4],
  chainReaction: ['Wave',20], nuclearWarhead: ['Blast',85], wildCard: ['Boon %',14], jackpotMachine: ['Blast',62],
  defibrillator: ['Shield',12], adrenalineSyringe: ['Rate +%',25],
  graveDust: ['Bonus %',20], paleRobe: ['Armor +',3], graveWax: ['Time +s',2], soulUrn: ['%/ally',4],
  feedBag: ['Bonus %',22], tamingRod: ['Rate +%',20], loyalCollar: ['Armor/pet',1],
  sharedTeeth: ['Hit/ally',1], beastWhistle: ['Range +%',40],
  redFlask: ['Burn +%',30], greenFlask: ['Poison +%',40], blueFlask: ['Chill +%',30], crucible: ['Bonus %',20],
  glacierChip: ['Bonus %',15], sleetMantle: ['Block',2], winterCrown: ['Spike',10], emptyVessel: ['Wave',12],
  prototype: ['Rocket',35], warPaint: ['Bonus %',15], painEngine: ['Refund s',1], wrathEngine: ['Quake',40],
  runeHeart: ['Food +%',25], stoneSole: ['Block',3], pendulum: ['Bonus %',60],
  blueSand: ['Radius',15,100], splitSecond: ['Guard ms',80,500],
  pryBar: ['Object x',1,1], oldCoin: ['Gold',3], junkCannon: ['Scrap',22],
  whiteFlag: ['Speed +%',8], truceCharm: ['Boss +%',15], peaceTreaty: ['Max gold',5], sanctuaryBell: ['Boss hit',65],
} as const;
