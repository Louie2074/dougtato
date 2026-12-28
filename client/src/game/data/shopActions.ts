import { MODIFIER_BY_ID } from './modifiers';
import { items, itemIds, isCurse, type Ability } from './gear';
import { rerollCost, upgrades, levelCost, rollStock, type Stock, type Offer } from './stock';
import { heroName, modLimit, shopPrice, buyModifier, healPlayer, refreshMaxHp, spendGold, type RunState } from '../run';

import { paths } from '../evolutions';
export type ShopAction =
  | {type:'evolve';index:number}
  | { type: 'level'; index: number }
  | { type: 'redraw' }
  | { type: 'buy'; index: number; slot?: number }
  | { type: 'sell'; index: number }
  | { type: 'lock'; index: number }
  | { type: 'equip'; id: Ability; slot: number }
  | { type: 'reroll' | 'heal' | 'ready' | 'undo' };

// Keep random grants tied to the original card, even through undo and locks.
const grants = new WeakMap<Offer, ReturnType<typeof pickLegendaries>>();
function pickLegendaries() {
  const pool = itemIds.filter(id => items[id][3] === 4 && !isCurse(id));
  return [0, 1].map(() => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
}
export function grantLegendaries(run: RunState, offer?: Offer) {
  const rewards = (offer && grants.get(offer)) ?? pickLegendaries();
  if (offer) grants.set(offer, rewards);
  for (const id of rewards) {
    run.items[id] = (run.items[id] ?? 0) + 1;
  }
}

export function applyShopAction(run: RunState, stock: Stock, action: ShopAction): Stock | undefined {
  if (stock.reward && run.floor===30 && !run.evolution && !run.choices) {
    if(action.type!=='evolve' || (action.index!==0 && action.index!==1)) return;
    run.evolution=paths[heroName(run)][action.index];
    if(run.evolution==='Lucky Star'){
      const b=run.bonuses??={};
      b.luck=(b.luck??0)+25;
    }
    return stock;
  }
  if(action.type==='evolve')return;
  if (run.choices) {
    if (action.type === 'redraw' && spendGold(15, run)) {
      run.choices = upgrades(run);
      return stock;
    }
    if (action.type !== 'level' || !Number.isInteger(action.index)) return;
    const card = run.choices[action.index];
    if (!card || (run.xp ?? 0) < levelCost(run)) return;
    run.xp = run.xp! - levelCost(run);
    run.level = (run.level ?? 1) + 1;
    const b = run.bonuses ??= {};
    b[card.stat] = (b[card.stat] ?? 0) + card.amount;
    b.hp = (b.hp ?? 0) + 2*(run.items.serum ?? 0);
    run.choices = undefined;
    refreshMaxHp(run);
    return rollStock(run, 0, stock.reward);
  }
  if (action.type === 'level' || action.type === 'redraw') return;
  if (stock.reward && (action.type !== 'buy' || stock.sold.size)) return;
  const history = undoHistory.get(stock) ?? [];
  if (action.type === 'undo') {
    const previous = history.at(-1);
    if (!previous || previous.owner !== run || previous.state.floor !== run.floor) return;
    history.pop();
    Object.assign(run, previous.state);
    if (!previous.state.healingSources) delete run.healingSources;
    stock.refreshCost = rerollCost(run, stock.refreshes);
    stock.sold = previous.sold;
    stock.canUndo = history.length > 0;
    return stock;
  }
  // The server owns the snapshots. Never accept inventory or prices from a client.
  let snapshot;
  if (!stock.reward && action.type !== 'ready' && action.type !== 'reroll') {
    const { locks, ...state } = run;
    snapshot = { owner: run, state: { ...structuredClone(state), locks: [...locks] }, sold: new Set(stock.sold) };
  }
  const result = execute(run, stock, action);
  if (!result) return;
  if (snapshot) {
    history.push(snapshot);
    if (history.length > 16) history.shift();
    undoHistory.set(stock, history);
    stock.canUndo = true;
  } else {
    undoHistory.delete(stock);
    stock.canUndo = false;
  }
  return result;
}

const undoHistory = new WeakMap<Stock, { owner: RunState; state: RunState; sold: Set<Offer> }[]>();

function execute(run: RunState, stock: Stock, action: ShopAction): Stock | undefined {
  switch (action.type) {
    case 'ready': return stock;
    case 'reroll':
      if (!stock.reward && !run.locks.every(Boolean) && spendGold(stock.refreshCost, run)) {
        if (run.freeRolls) {
          run.freeRolls--;
          return rollStock(run,stock.refreshes);
        }
        return rollStock(run, stock.refreshes + 1);
      }
      return;
    case 'heal':
      if (stock.reward || heroName(run) === 'Vampire' || run.hp >= run.maxHp || !spendGold(shopPrice(run, 15), run)) return;
      healPlayer(20, run);
      return stock;
    case 'sell': {
      const id = run.modifiers[action.index];
      if (stock.reward || !Number.isInteger(action.index) || !id) return;
      run.modifiers.splice(action.index, 1);
      run.gold += Math.floor(MODIFIER_BY_ID[id].cost / 2);
      return stock;
    }
    case 'equip': {
      if (stock.reward || !run.abilities.includes(action.id) || (action.slot !== 0 && action.slot !== 1)) return;
      const active = run.equipped[action.slot] === action.id;
      const previous = run.equipped.indexOf(action.id);
      if (previous >= 0) run.equipped[previous] = null;
      run.equipped[action.slot] = active ? null : action.id;
      return stock;
    }
    case 'lock':
    case 'buy': {
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= stock.offers.length) return;
      const offer = stock.offers[action.index];
      if (!offer || stock.sold.has(offer)) return;
      if (action.type === 'lock') {
        if (stock.reward) return;
        run.locks[action.index] = run.locks[action.index] ? null : offer;
        return stock;
      }
      if (action.slot !== undefined && !Number.isInteger(action.slot)) return;
      if (offer.kind === 'mod') {
        if (!buyModifier(offer.id, action.slot, offer.cost, run)) return;
      } else if (offer.kind === 'ability') {
        if ((action.slot !== 0 && action.slot !== 1) || run.abilities.includes(offer.id) ||
            !spendGold(offer.cost, run)) return;
        run.abilities.push(offer.id);
        run.equipped[action.slot] = offer.id;
      } else {
        if (isCurse(offer.id) && run.items[offer.id]) return;
        const sacrifice = offer.id === 'broken' && run.modifiers.length >= modLimit(run);
        if (sacrifice && (action.slot === undefined || !run.modifiers[action.slot])) return;
        if (!spendGold(offer.cost, run)) return;
        if (sacrifice) run.modifiers.splice(action.slot!, 1);
        if (offer.id === 'broken') grantLegendaries(run, offer);
        run.items[offer.id] = (run.items[offer.id] ?? 0) + 1;
        refreshMaxHp(run);
      }
      if (!stock.reward) {
        run.locks[action.index] = null;
        run.purchases[offer.id] = (run.purchases[offer.id] ?? 0) + 1;
      }
      stock.refreshCost = rerollCost(run, stock.refreshes);
      stock.sold.add(offer);
      return stock;
    }
  }
}
