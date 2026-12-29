// Each row is the left half of a 20-pixel sprite, mirrored at texture creation.
export const minibosses = {
  10: {
    key: 'butcher', name: 'The Butcher', color: '#ff5349', shade: '#922936', light: '#ffab61',
    hp: 1350, cooldown: 2150,
    art: [
      '..k.......',
      '..kwk..kkk',
      '..kwwkklll',
      '...kwlkrcc',
      '...ksscccs',
      'kk..kkckkk',
      'klkkkkkllk',
      'kwwcckskkk',
      'kwscclkwww',
      'kwskccklsl',
      'klskksksss',
      '.kkkckrccc',
      '..kllkccss',
      '..kskkklll',
      '..kk.ksskk',
      '.....kccsk',
      '....kssssk',
      '....kkkkkk',
    ],
  },
  20: {
    key: 'hive', name: 'Hive Mother', color: '#ffb324', shade: '#9b4e23', light: '#fff47a',
    hp: 2400, cooldown: 3100,
    art: [
      '.....kk..k',
      '......ckkl',
      'kk....kclc',
      'kwwkk..kss',
      'kwllwkkccc',
      '.kwllkkwwk',
      '..kwlkklwk',
      '...kkkkscc',
      '.kkwwkckkk',
      'kwllkclllc',
      'kwkkksskkk',
      'kk..kcllcc',
      '...kkkssss',
      '..k...kllc',
      '.......kss',
      '........kc',
      '.........k',
    ],
  },
  30: {
    key: 'warden', name: 'The Warden', color: '#49caff', shade: '#36519b', light: '#9ffaff',
    hp: 3900, cooldown: 2200,
    art: [
      '....kk...k',
      '....klk.kc',
      '....kclklw',
      '.kk.kssccl',
      '.klkkcccss',
      'kclckkkkkk',
      'klcckkllww',
      'kssskkskkc',
      'kkkksksssk',
      'kccckkckkl',
      'klcskkcklw',
      'kccskkskkl',
      'kssskksskk',
      '.kkk.kcccl',
      '.....klssk',
      '.....ksck.',
      '......ksk.',
      '.......k..',
    ],
  },
  40: {
    key: 'plague', name: 'The Plagueheart', color: '#91ec50', shade: '#356142', light: '#ddff7d',
    hp: 5600, cooldown: 2800,
    art: [
      '...k...k..',
      '...kl.kck.',
      'k..kckklck',
      'kl.kcskslc',
      '.kcksskksk',
      '.ksckklwwl',
      '..kksklwcc',
      'k.kkkkscck',
      'klkscckskk',
      'kclksckllw',
      '.kcsksklwc',
      '..kcksklcc',
      '.kkksccksc',
      'kckkcskcks',
      'klkkskkksc',
      'k.kck.kcks',
      '..kl..ksk.',
      '.kk..kk..k',
    ],
  },
  50: {
    key: 'void', name: 'Void Walker', color: '#ce76ff', shade: '#592886', light: '#ffacf9',
    hp: 7600, cooldown: 2400,
    art: [
      '.........l',
      '..c.....lc',
      '.......lsk',
      '.k....lskk',
      '.ck..lsckk',
      '.lck.ksklw',
      '..cskskkkc',
      '...kkkckkk',
      'l...kssclc',
      '.c.kcckskk',
      '..ksskklww',
      '.klck.ksll',
      '.ksk..kccs',
      '.c.k.ksskc',
      '....kskk.s',
      '...kc..s.k',
      '...l..c...',
      '.....l...c',
    ],
  },
} as const;

export function bossSpeed(floor: number) {
  return floor === 10 ? 56 : floor === 20 || floor === 60 ? 39 : 43;
}

export function minibossAt(floor: number) {
  if (floor > 60 && floor % 10 === 0) return minibosses[10];
  return Object.hasOwn(minibosses, floor) ? minibosses[floor as keyof typeof minibosses] : undefined;
}

export const finalBoss = {
  key: 'boss', name: 'The Convergence', color: '#ffcf62',
  hp: 2 * Object.values(minibosses).reduce((total, boss) => total + boss.hp, 0),
} as const;

// Endless pairs the charging Butcher with a rotating ranged guardian.
export function partnerAt(floor: number) {
  if (floor <= 60 || floor % 10) return;
  return minibossAt(20 + ((floor / 10 - 7) % 4) * 10);
}
