import { guardians } from './data/minibosses';
import type { Biome } from './route';

export const originalRoute: readonly Biome[]=[10,20,30,40,50];
export const regionEnd = (id:number) => id>60?id+1000:id;
export const signaturesFor = (visited?:readonly Biome[]) =>
  (visited?.length===5?visited:originalRoute).map(id=>guardians[id]);
export const guardianKeys = (visited?:readonly Biome[]) => signaturesFor(visited).map(g=>g.key);
export const threat:Record<Biome | 60,string>={
  10:'Dodge charges and lava',
  20:'Avoid honey and stinger fans',
  30:'Brake early on slick ice',
  40:'Break pods and dodge poison',
  50:'Steer clear of gravity wells',
  60:'Watch the five seals',
  70:'Watch tides and ride currents',
  80:'Leave charged ground early',
  90:'Keep sight of gaps in sandstorms',
  100:'Move before roots close in',
  110:'Cross the moving belts',
  120:'Lure foes out of blood pools',
  130:'Interrupt the raising of the dead',
};

export function sourceName(source:string) {
  const key=source.replace(/:\d+$/,'');
  const match=/^boss(\d+)$/.exec(key);
  if(!match)return key;
  const id=Number(match[1]);
  return id===60?'The Convergence':guardians[id as Biome]?.name??key;
}
