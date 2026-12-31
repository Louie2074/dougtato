import { floorNumber, isAssisted, modeNames, score, tierNames, type Mode } from './modes';
import { cosmetics, type StyleSlot, type Wardrobe } from './wardrobe';
import { isBiome, type Biome } from './route';
import { regionEnd } from './journey';
import { type WeaponId, isWeapon } from './data/weapons';
import { pets } from './pets';
import { readStored, writeStored } from './playerStorage';
import { heroName, heroes, gunStats, type RunState } from './run';
import { abilityIds, isCurse, itemCount, itemIds } from './data/gear';
import { MODIFIERS } from './data/modifiers';
import { ENEMY_IDS } from './data/enemies';
import { mapForFloor } from './data/maps';
import { abilityOffer, itemOffer, type Offer } from './data/stock';
import { bests } from './records';

type Counts = Record<string, number>;
type Outcome = 'won' | 'lost' | 'abandoned';
const metrics = ['kills','damage','time','revives','healing','spent','earned','taken','bosses'] as const;
type Result = {
  weapon?: WeaponId; visited?:Biome[];
  mode?:Mode; tier?:number; day?:string; points?:number;
  date: number; floor: number; hero: string; party: number; cause: string; won: boolean;
  stats: Counts; build: Counts; equipped: string[];
};
export type Collection = {
  wardrobe?:Wardrobe;
  hidePets?: boolean; pet?: number; version: 1; totals: Counts; badges: Counts; history: Result[];
  // Keep high-water marks across reconnects and page reloads.
  active: { id: string; counted: Counts }[]; finished: string[];
};
const key = 'dougtato.collection.v1';
const empty = (): Collection => ({version: 1, totals: {}, badges: {}, history: [], active: [], finished: []});
const validText = (s: unknown) => typeof s === 'string' && s.length <= 160;
const validNumber = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= Number.MAX_SAFE_INTEGER;
const validCounts = (obj: Counts) => !!obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.entries(obj).every(([k,v]) => validText(k) && !Object.hasOwn(Object.prototype,k) && validNumber(v));

export function parseCollection(raw: string): Collection {
  if (raw.length > 500000) throw Error('File too large');
  const p = JSON.parse(raw);
  if (!p || p.version !== 1 || !validCounts(p.totals) || !validCounts(p.badges)) throw Error('Invalid collection');
  const { totals, badges, history = [], active = [], finished = [] } = p as Collection;
  if (!Array.isArray(history) || history.length > 10 || !history.every(r =>
    r && validNumber(r.date) && Number.isInteger(r.floor) && r.floor >= 1 && r.floor <= 60 &&
    Number.isInteger(r.party) && r.party >= 1 && r.party <= 4 && typeof r.won === 'boolean' &&
    (r.visited===undefined || Array.isArray(r.visited) && r.visited.length>=1 &&
      r.visited.length<=5 && r.visited.every(isBiome) && new Set(r.visited).size===r.visited.length) &&
    (r.mode===undefined || (typeof r.mode==='string' && Object.hasOwn(modeNames,r.mode) && r.mode!=='custom')) &&
    (r.day===undefined || typeof r.day==='string' && /^\d{4}-\d{2}-\d{2}$/.test(r.day)) &&
    (r.points===undefined || validNumber(r.points)) &&
    (r.tier===undefined || Number.isInteger(r.tier) && r.tier>=0 && r.tier<=5) &&
    (r.weapon === undefined || isWeapon(r.weapon)) && validText(r.cause) && heroes.some(h => h.name === r.hero) && validCounts(r.stats) && validCounts(r.build) &&
    Array.isArray(r.equipped) && r.equipped.every(validText)) ||
    !Array.isArray(active) || active.length > 8 || !active.every(a => a && validText(a.id) && validCounts(a.counted)) ||
    !Array.isArray(finished) || finished.length > 100 || !finished.every(validText)) throw Error('Invalid history');
  const result: Collection = {version: 1, totals, badges, history, active, finished};
  if (totals.wins || totals.soloRuns || totals.coopRuns || heroes.some(h=>totals['win:'+h.name])) migrateMastery(totals);
  const {pet, hidePets, wardrobe} = p as Collection;
  for(const {id,slot,earned} of cosmetics) {
    if(wardrobe?.[slot]===id && earned(totals)) (result.wardrobe??={})[slot]=id;
  }
  if (pets.some(choice => choice.floor === pet)) result.pet = pet;
  if (hidePets === true) result.hidePets = true;
  return result;
}

// Legacy campaigns used the Veteran rules. Keep their trophies, without
// promoting a newer Adventurer or challenge win when reloading.
function migrateMastery(t:Counts) {
  if (t['mastery:v1']) return;
  t['mastery:v1']=1;
  if(t.wins) t['towerWins:1']=t.wins;
  for(const h of heroes){
    if(t['win:'+h.name]) t['trophy:1:'+h.name]=t['win:'+h.name];
  }
  t['towerWins:1'] ||= heroes.reduce((sum,h)=>sum+(t['win:'+h.name]??0),0);
  const runs=(t.soloRuns??0)+(t.coopRuns??0);
  if(runs || t['towerWins:1']){
    t['runs:tower:1']=Math.max(runs,t['towerWins:1']);
    t['wins:tower:1']=t['towerWins:1'];
    if(t.fastest)t['fastest:tower:1']=t.fastest;
    if(t['max:floor'])t['best:tower:1']=t['max:floor'];
  }
}
let session: Collection | undefined;
export function readCollection() {
  if(session) return session;
  try {
    const data = readStored(key);
    if (data) {
      const p=parseCollection(data);
      const legacy=bests().floor;
      if(legacy>(p.totals['max:floor']??0))p.totals['max:floor']=legacy;
      return p;
    }
  } catch { /* Fall back to legacy maxima. */ }
  const p = empty();
  // Legacy bests are maxima. Never turn them into victories or cumulative counters.
  for (const [k,v] of Object.entries(bests())) p.totals['max:'+k] = Math.max(0,v);
  return p;
}
export function equipStyle(slot:StyleSlot,id?:string) {
  const p=readCollection();
  if(id&&!cosmetics.some(c=>c.slot===slot && c.id===id && c.earned(p.totals)))return false;
  (p.wardrobe??={})[slot]=id;
  save(p);
  return true;
}

function save(p: Collection) {
  try { writeStored(key, JSON.stringify(p)); session = undefined; }
  catch { session = p; }
}
export function restoreCollection(raw?: string) {
  const p = parseCollection(raw ?? readStored(key+'.backup') ?? '');
  writeStored(key+'.backup', JSON.stringify(readCollection()));
  writeStored(key, JSON.stringify(p));
  session = undefined;
}

export const catalog: (Offer & {category: string})[] = [
  ...MODIFIERS.map(m => ({...m, kind:'mod' as const, category:'Mods'})),
  ...itemIds.map(id => ({ ...itemOffer(id), category: isCurse(id) ? 'Curses' : 'Items' })),
  ...abilityIds.map(id => ({ ...abilityOffer(id), category: 'Abilities' })),
];
// Keep the original six indexes stable in encounter IDs and saved badges.
export const regions = [10,20,30,40,50,60,70,80,90,100,110,120,130].map(floor=>({
  floor, boss:mapForFloor(regionEnd(floor)).boss, name:mapForFloor(regionEnd(floor)-1).name
}));
export const foes = regions.flatMap(({floor},index)=>ENEMY_IDS
  .map(id=>({id:id+':'+index, species:id, floor:regionEnd(floor)})));

export function achievements(p: Collection) {
  const t = p.totals;
  const list: {id:string; name:string; hint:string; category:string; progress:number; goal:number}[] = [];
  function add(category:string,id:string,name:string,hint:string,goal=1,progress=t[id]??0) {
    list.push({category,id,name,hint,goal,progress:Math.min(goal,progress)});
  }
  add('Tower','first','First steps','Clear the first floor');
  for(const {floor,boss} of regions) add('Tower','boss'+floor,boss.name,'Defeat '+boss.name);
  add('Tower','wins','Old hand','Win five campaigns',5);
  add('Tower','goldenDoug','Golden Doug','Win ten campaigns',10,t.wins??0);
  for(const [n,name] of [[100,'Centurion'],[1000,'Exterminator'],[10000,'Last one standing']] as const)
    add('Combat','kills'+n,name,'Defeat '+n.toLocaleString()+' enemies',n,t.kills??0);
  add('Combat','clean','Untouched','Clear a floor without taking damage');
  add('Combat','cleanBoss','Flawless','Defeat a boss without taking damage');
  add('Combat','hit','Heavy hitter','Deal 100 damage in one hit',100);
  add('Combat','rate','Full auto','Reach 10 shots per second',10);
  add('Combat','close','By a thread','Clear a floor with 1 to 5 HP');
  add('Combat','hundred','Hot streak','Defeat 100 enemies in one run',100,t['max:kills']??0);
  add('Combat','bosses','Kingslayer','Defeat 100 bosses',100);
  add('Builds','mods','Fully loaded','Equip six weapon mods',6);
  add('Builds','seven','Overengineered','Equip seven weapon mods',7,t.mods??0);
  add('Builds','items','Pack rat','Carry 25 items',25);
  add('Builds','fifty','Deep pockets','Carry 50 items',50,t.items??0);
  add('Builds','curses','Temptation','Take a curse');
  add('Builds','three','Triple trouble','Carry three curses',3,t.curses??0);
  add('Builds','stack','One more','Stack one item ten times',10);
  add('Builds','slots','Both hands','Equip two abilities',2);
  add('Trade','gold','Nest egg','Hold 500 gold',500);
  add('Trade','earned','Prospector','Earn 5,000 gold',5000);
  add('Trade','buys','Regular','Purchase 100 cards',100);
  add('Trade','spent','Big spender','Spend 10,000 gold',10000);
  for(const h of heroes) add('Heroes','win:'+h.name,h.name+' mastery','Win as '+h.name);
  add('Co-op','coopWins','Better together','Win a co-op campaign');
  add('Co-op','revives','Helping hand','Revive a teammate');
  add('Co-op','medic','Field medic','Revive ten teammates',10,t.revives??0);
  add('Co-op','four','Full house','Beat a boss with four players');
  add('Co-op','alive','No one left','Beat a co-op boss with everyone standing');
  const discoveries = [
    ['Enemies',[...ENEMY_IDS,'rush','volley']],['Bosses',regions.map(r=>'boss'+r.floor)],
    ...['Mods','Items','Abilities','Curses'].map(c=>[c,catalog.filter(g=>g.category===c).map(g=>g.id)] as const)
  ] as const;
  let complete = 0;
  for(const [category,ids] of discoveries){
    const found = ids.filter(id=>t['found:'+id]).length;
    if(found===ids.length) complete++;
    add('Discovery','all'+category,category+' expert','Encounter or collect every entry in '+category,ids.length,found);
  }
  add('Discovery','complete','Archivist','Finish all six discovery sets',6,complete);
  return list;
}

export type Badge = ReturnType<typeof achievements>[number];
function markSeen(p: Collection, offers: readonly Offer[]) {
  if (offers.every(o => p.totals['seen:' + o.id])) return false;
  for (const { id } of offers) p.totals['seen:' + id] = 1;
  return true;
}

export function see(offers: readonly Offer[], run: RunState) {
  if (isAssisted(run) || !offers.length) return;
  const p = readCollection();
  if (markSeen(p, offers)) save(p);
}

export function track(run: RunState, party = 1, outcome?: Outcome, offers: readonly Offer[] = []) {
  if (isAssisted(run) || !run.runId) return;
  if (!run.floor) return see(offers, run);
  const p = readCollection();
  const discovered = markSeen(p, offers);
  const hero = heroName(run), heroKey = 'floor:' + hero;
  const game=run.rules?.mode??'tower',tier=run.rules?.tier??1,group=game+':'+tier;
  const reached=floorNumber(run);
  migrateMastery(p.totals);
  // The win and its elapsed time are final at 60, even after an Endless defeat.
  if (run.floor > 60) {
    if (run.floor > (p.totals[heroKey] ?? 0) || run.floor > (p.totals['best:'+group] ?? 0)) {
      p.totals['best:'+group] = Math.max(p.totals['best:'+group]??0,run.floor);
      p.totals[heroKey] = Math.max(p.totals[heroKey]??0,run.floor);
      p.totals['max:floor'] = Math.max(run.floor, p.totals['max:floor'] ?? 0);
      save(p);
    } else if (discovered) save(p);
    return;
  }
  if (p.finished.includes(run.runId)) {
    if (discovered) save(p);
    return;
  }
  const t = p.totals, mode = party>1?'coop':'solo';
  const priorFloor=t['max:floor']??0;
  const priorWins=t.wins??0;
  let current = p.active.find(a=>a.id===run.runId);
  if (!current) {
    current = {id:run.runId,counted:{}};
    p.active.unshift(current);
    p.active.length = Math.min(8,p.active.length);
  }
  const counted = current.counted;
  function count(id:string,value=1) {
    const added = value - (counted[id]??0);
    if(added>0) {
      counted[id]=value;
      t[id]=(t[id]??0)+added;
    }
  }
  function peak(id:string,n:number){t[id]=Math.max(t[id]??0,n);}
  count(mode+'Starts');
  count('hero:'+hero);
  const stats: Counts = {};
  for(const id of metrics){
    stats[id]=run[id];
    count(id,run[id]);
    peak('max:'+id,run[id]);
  }
  peak('max:floor',reached);
  peak('best:'+group,reached);
  peak('used:'+(run.weapon??'rifle'),1);
  peak(heroKey,reached);
  peak('hit',run.maxHit);
  peak('rate',Math.floor(1000/gunStats(run).fireDelay));
  peak('gold',run.gold);
  peak('items',itemCount(run.items));
  peak('curses',itemIds.filter(id=>isCurse(id)&&run.items[id]).length);
  peak('mods',run.modifiers.length);
  peak('slots',run.equipped.filter(Boolean).length);
  for(const id of run.flags) peak(id,1);
  for(const [k,source] of Object.entries({seen:run.encounters,defeat:run.defeats,buy:run.purchases,cast:run.casts})){
    for(const [id,n] of Object.entries(source)){
      if(!n) continue;
      count(k+':'+id,n);
      if(k==='seen') peak('found:'+id.split(':')[0],1);
    }
  }
  count('buys',Object.values(run.purchases).reduce((a,b)=>a+b,0));
  const build: Counts = {...run.items};
  for(const id of [...run.modifiers,...run.abilities]) build[id]=1;
  for(const [id,n] of Object.entries(build)){
    if(n>0){
      peak('stack',n);
      peak('stack:'+id,n);
      count('owned:'+id);
    }
  }
  for(const {id} of catalog) if(build[id] || run.purchases[id]) {
    peak('seen:'+id,1);
    peak('found:'+id,1);
  }
  if(outcome){
    p.finished.unshift(run.runId);
    p.finished = p.finished.slice(0,100);
    p.active = p.active.filter(a=>a!==current);
    if(outcome!=='abandoned'){
      count(mode+'Runs');
      count('runs:'+group);
      if(game==='daily')peak('score:'+group+':'+party,score(run));
      count('weapon:' + (run.weapon ?? 'rifle'));
      const won = outcome==='won';
      if(won){
        count(mode+'Wins');
        count('wins');
        count('win:'+hero);
        count('wins:'+group);
        if(game==='tower'){
          count('towerWins:'+tier);
          count('trophy:'+tier+':'+hero);
        }
        if(run.time>0)t['fastest:'+group]=Math.min(t['fastest:'+group]??Infinity,run.time);
        if(run.time>0) t.fastest=Math.min(t.fastest??Infinity,run.time);
      } else if(run.cause) count('death:'+run.cause);
      p.history.unshift({date:Date.now(),hero,party,mode:game,tier,day:run.rules?.day,
        points:game==='daily' ? score(run) : undefined,visited:run.route?.visited.slice(),weapon:run.weapon ?? 'rifle',floor:run.floor,cause:won?'':run.cause,won,stats,build,
        equipped:run.equipped.map(a=>a??'')});
      p.history = p.history.slice(0,10);
    }
  }
  const unlocked = achievements(p).filter(b=>!p.badges[b.id] && b.progress>=b.goal);
  for(const badge of unlocked) p.badges[badge.id]=Date.now();
  save(p);
  // A single announcement links each milestone to its reward list. These
  // reminders never change completion percentages or the legacy badge IDs.
  const milestone=Math.min(6,Math.floor(reached/10));
  let reminder=milestone*10>priorFloor ? 'Floor '+milestone*10+' rewards' : '';
  if(outcome==='won'){
    if(game==='tower'&&tier>0&&tier<5&&t['towerWins:'+tier]===1)reminder=tierNames[tier+1]+' unlocked';
    else if(!priorWins)reminder='Victory styles unlocked';
  }
  if(reminder)unlocked.unshift({category:'Mastery',id:'mastery',name:reminder,hint:'',goal:1,progress:1});
  if(unlocked.length && typeof window!=='undefined')
    window.dispatchEvent(new CustomEvent('dougtato-unlock',{detail:unlocked}));
}

// Zero explicitly hides pets. An absent preference equips the first earned pet.
export function earnedPets(p: Collection) {
  return pets.filter(({floor}) => p.totals['boss'+floor] || p.badges['boss'+floor]);
}
export function selectedPet(p = readCollection()) {
  const earned = earnedPets(p);
  return p.hidePets ? undefined : earned.find(pet => pet.floor === p.pet) ?? earned[0];
}
export function choosePet(floor?: number) {
  const p = readCollection();
  if (floor && !earnedPets(p).some(pet => pet.floor === floor)) return;
  save({...p, pet: floor || p.pet, hidePets: floor === 0});
}
