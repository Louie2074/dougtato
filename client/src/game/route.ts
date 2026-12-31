import type { RunState } from './run';
import type { Item } from './data/gear';

export const biomes = [10,20,30,40,50,70,80,90,100,110,120,130] as const;
export type Biome = typeof biomes[number];
export const isBiome = (id: unknown): id is Biome => biomes.some(value => id === value);
const starters = [10,20,70] as const;
type Stream = 'routes' | 'shops' | 'events' | 'encounters';
export type Route = {
  version: 1;
  classic?: true;
  seed: string;
  slot: number;
  states: Record<Stream,number>;
  visited: Biome[];
};

type Routed = Pick<RunState,'floor'|'route'|'practiceBiome'|'testing'>;
export function biomeAt(run: Routed, depth = run.floor): Biome | 60 {
  if(depth>60 && run.route)return endlessBiome(depth);
  if (depth > 50) return 60;
  if (run.testing && run.practiceBiome) return run.practiceBiome;
  const slot = Math.max(0,Math.ceil(depth/10)-1);
  return run.route?.visited[slot] ?? biomes[slot];
}

// Only art, bosses and thematic rules use this number. Timers, progression,
// prices and eligibility always use the actual depth, including in Endless.
export function themeFloor(run: Routed, depth = run.floor) {
  if (depth < 1 || (depth > 50 && (depth<=60 || !run.route))) return depth;
  const theme = biomeAt(run,depth);
  return (theme > 60 ? 1000 : 0) + theme - 9 + (depth - 1) % 10;
}

// Twelve distinct districts per Endless cycle. Partner selection is shared
// with the UI, so recovery and spectator snapshots need no extra seed.
export function endlessBiome(depth:number){
  return biomes[((Math.floor((depth-61)/10)*5+6)%12+12)%12];
}

function initial(key: string) {
  let value = 2166136261;
  for (const ch of key) value = Math.imul(value ^ ch.charCodeAt(0), 16777619);
  return value >>> 0;
}

// One saved 32-bit position per Mulberry32 stream. Never advance the route
// from a preview, a reconnect, an idle vote, or a shop action.
function next(states: Route['states'], stream: Stream) {
  let n = states[stream] = (states[stream] + 0x6d2b79f5) >>> 0;
  n = Math.imul(n ^ (n >>> 15), n | 1);
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
  return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
}
export function random(run: Pick<RunState,'route'>, stream: Exclude<Stream,'routes'>) {
  return run.route ? next(run.route.states,stream) : Math.random();
}

function newRoute(seed: string, slot: number): Route {
  const key = 'tower/1/' + seed;
  const states = {
    routes: initial(key+'/routes'), encounters: initial(key+'/encounters'),
    events: initial(key+'/events/'+slot), shops: initial(key+'/shops/'+slot),
  };
  const first = starters[Math.floor(next(states,'routes')*starters.length)];
  return {version:1, seed, slot, states, visited:[first]};
}

export function startRoute(run: RunState, seed = run.runId, slot = 0) {
  run.route = newRoute(seed,slot);
  if(run.rules?.mode==='daily')run.route.states.shops=initial('tower/1/'+seed+'/shops/0');
  if(run.rules?.mode==='custom' && run.rules.classic){
    run.route.classic=true;
    run.route.visited=[10,20,30,40,50];
  }
  run.waveSeed = 'tower/1/' + seed + '/waves';
}

function drawPair(route: Route, states: Route['states']): [Biome,Biome] {
  const pool = biomes.filter(id => !route.visited.includes(id));
  const draw = () => pool.splice(Math.floor(next(states,'routes') * pool.length),1)[0];
  return [draw(),draw()];
}
export function portalOptions(run: Routed) {
  const route = run.route;
  if (!route || route.visited.length >= 5 || run.floor !== route.visited.length * 10) return;
  return drawPair(route,{...route.states});
}
export function choosePortal(run: Routed, index: number) {
  const route = run.route;
  if (!route || (index !== 0 && index !== 1) || !portalOptions(run)) return false;
  route.visited.push(drawPair(route,route.states)[index]);
  return true;
}
export function portalWinner(route: Route, votes: number[]) {
  const margin = votes.reduce((n,v) => n + Number(v === 1) - Number(v === 0),0);
  if (margin) return margin > 0 ? 1 : 0;
  const states = {...route.states};
  drawPair(route,states);
  return next(states,'routes') < .5 ? 0 : 1;
}

// Replaying at most four choices validates both the order and the future
// route cursor without trusting a serialized portal list.
export function validRoute(route: Route, floor: number) {
  if (!route || route.version !== 1 || typeof route.seed !== 'string' || !route.seed || route.seed.length > 128 ||
    !Number.isInteger(route.slot) || route.slot < 0 || route.slot > 3 ||
    !Array.isArray(route.visited) || route.visited.length !== (route.classic?5:Math.min(5,Math.max(1,Math.ceil(floor/10)))) ||
    !route.states) return false;
  const replay = newRoute(route.seed,route.slot);
  if(route.classic!==undefined){
    if(route.classic!==true||route.visited.some((x,i)=>x!==biomes[i]))return false;
  }else{
  if (replay.visited[0] !== route.visited[0]) return false;
  for (const choice of route.visited.slice(1)) {
    if (!drawPair(replay,replay.states).includes(choice)) return false;
    replay.visited.push(choice);
  }
  }
  return replay.states.routes === route.states.routes &&
    (Object.keys(replay.states) as Stream[]).every(k=> Number.isInteger(route.states[k]) &&
      route.states[k] >= 0 && route.states[k] <= 0xffffffff);
}

const lean: Record<Biome,[string,Item[]]> = {
  10:['Armor', ['plating','stoneSkin','vest','leadBoots']],
  20:['Food', ['lunch','rations','fertilizer','fork','spareBattery']],
  30:['Protection', ['charm','goggles','ghostBoots','emergencyBubble']],
  40:['Regeneration', ['herbs','kit','bandage','ironRoot','secondWind']],
  50:['Abilities', ['battery','clock','spellInk','tuningFork','reactor']],
  70:['Pickup range', ['magnet','horse','lodestone']],
  80:['Speed', ['socks','boots','newboots','ultraboots','windSail']],
  90:['Gold', ['purse','penny','charmLuck','piggyBank','bounty']],
  100:['Health', ['vitality','carrot','vest','reserve','serum']],
  110:['Attack rate', ['spring','drink','trigger','adrenaline','flywheel']],
  120:['Lifesteal', ['parasite','vial','batFang','vampire']],
  130:['Critical hits', ['clover','fang','starChart','executionersBell','ricochetCoin']],
};

export const lootLean = (id: Biome) => lean[id][0] + ' items +25% shop weight';
export function favoredItems(run: Routed) {
  const id = biomeAt(run);
  return id !== 60 && (run.route || run.testing && run.practiceBiome) ? lean[id][1] : [];
}
