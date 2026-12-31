import {endlessBiome} from '../route';
import { guardianArt } from '../art/guardians';
// Each row is the left half of a 20-pixel sprite, mirrored at texture creation.
export const minibosses = {
  10: {
    key: 'butcher', name: 'The Butcher', color: '#ff5349', shade: '#922936', light: '#ffab61',
    hp: 1350, cooldown: 2150,
    art: [
      '..k.......',
      '..kwk..kkk',
      '..kwwkklll',
      '...kwlkscc',
      '...ksscccs',
      'kk..kkckkk',
      'klkkkkkllk',
      'kwwcckskkk',
      'kwscclkwww',
      'kwskccklsl',
      'klskksksss',
      '.kkkcksccc',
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

export const guardians = {
  ...minibosses,
  70: {key:'leviathan',name:'Leviathan',color:'#39dcce',shade:'#16638d',light:'#cafff5',
    hp:1350,cooldown:2900,art:guardianArt.leviathan},
  80: {key:'roc',name:'Thunder Roc',color:'#ad9bff',shade:'#604ba0',light:'#fff38a',
    hp:2400,cooldown:3100,art:guardianArt.roc},
  90: {key:'pharaoh',name:'Pharaoh',color:'#ffd465',shade:'#a34924',light:'#92ffe3',
    hp:3900,cooldown:3000,art:guardianArt.pharaoh},
  100: {key:'treant',name:'Elder Treant',color:'#93df69',shade:'#568049',light:'#ffcca2',
    hp:5600,cooldown:3250,art:guardianArt.treant},
  110: {key:'automaton',name:'Automaton',color:'#ffa563',shade:'#9c5956',light:'#95efff',
    hp:7600,cooldown:2800,art:guardianArt.automaton},
  120: {key:'bishop',name:'Blood Bishop',color:'#ff406f',shade:'#95204e',light:'#ffd08d',
    hp:7600,cooldown:3060,art:guardianArt.bishop},
  130: {key:'lichKing',name:'Lich King',color:'#68eaaa',shade:'#327366',light:'#ffe2ba',
    hp:7600,cooldown:3220,art:guardianArt.lichKing},
} as const;

export function guardianAt(theme:number,depth:number){
  const boss=minibossAt(theme);
  if(!boss)return;
  const slot=minibossAt(depth);
  if(!slot || depth>60 || slot===boss)return boss;
  return {...boss,hp:slot.hp,cooldown:Math.round(boss.cooldown*(1+(30-depth)*.005))};
}

export function bossSpeed(floor: number) {
  return floor === 10 ? 56 : floor === 20 || floor === 60 ? 39 : 43;
}

export function minibossAt(floor: number) {
  if (floor>=1061 && floor<=1130 && floor%10===0)return guardians[(floor-1000) as keyof typeof guardians];
  if (floor > 60 && floor % 10 === 0) return minibosses[10];
  return Object.hasOwn(minibosses, floor) ? minibosses[floor as keyof typeof minibosses] : undefined;
}

export const finalBoss = {
  key: 'boss', name: 'The Convergence', color: '#ffcf62',
  hp: 2 * Object.values(minibosses).reduce((total, boss) => total + boss.hp, 0),
} as const;

// Exclude the primary and the Butcher (whose charge is anchored to the lead).
export function partnerAt(floor: number) {
  if (floor <= 60 || floor % 10) return;
  const pool=Object.values(guardians).filter(g=>g.key!=='butcher' && g!==guardians[endlessBiome(floor)]);
  return pool[(floor/10-7)%pool.length];
}
