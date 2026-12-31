import { random } from '../route';
import { MODIFIER_BY_ID } from './modifiers';
import type { Ability, Item } from './gear';
import { itemLimit, rewardItems, validOffer } from './eligibility';
import { rerollCost, upgrades, levelCost, applyLevelBonus, rollStock, type Stock, type Offer } from './stock';
import { heroName, modLimit, buyModifier, equipAbility, refreshMaxHp, spendGold, type RunState } from '../run';

import { applyPathBonus, paths } from '../evolutions';
export type ShopAction =
  | {type:'evolve';index:number}
  | { type: 'level'; index: number }
  | { type: 'redraw' }
  | { type: 'buy'; index: number; slot?: number }
  | { type: 'sell'; index: number }
  | { type: 'lock'; index: number }
  | { type: 'equip'; id: Ability; slot: number }
  | { type: 'reroll' | 'ready' | 'undo' };

// Keep random grants tied to the original card, even through undo and locks.
const grants = new WeakMap<Offer, Item[]>();
function legendaryPool(run: RunState, row: Offer[] = []) {
  // Keep limited offers buyable after a random grant, even across held cards.
  return rewardItems(run, 4).filter(id => !Number.isFinite(itemLimit(id)) ||
    !(row.some(card => card.id === id) || run.locks.some(card => card?.id === id)));
}
export function grantLegendaries(run: RunState, offer?: Offer, row?: Offer[]) {
  const pool = legendaryPool(run, row);
  if (pool.length < 2) return;
  const saved = offer && grants.get(offer);
  const rolls = offer?.id === 'broken' ? offer.grantRolls : undefined;
  const rewards = saved?.every(id => pool.includes(id))
    ? saved
    : [0, 1].map(i => pool.splice(Math.floor((rolls?.[i] ?? random(run,'shops')) * pool.length), 1)[0]);
  if (offer) grants.set(offer, rewards);
  for (const id of rewards) {
    run.items[id] = (run.items[id] ?? 0) + 1;
  }
}

// Calculate before purchase, including the copy on the third card itself.
export function stampRefund(run: RunState, stock: Stock, offer: Offer) {
  if (stock.reward || stock.sold.size !== 2) return 0;
  const copies = (run.items.tradingStamp ?? 0) + Number(offer.id === 'tradingStamp');
  return Math.min(offer.cost, 6 * copies);
}

function credit(run: RunState, amount: number) {
  run.gold += amount;
  run.earned += amount;
}

// Settle once on actual departure. A co-op player can toggle ready while
// waiting, and paid refreshes must still count after the row is replaced.
export function leaveShop(run: RunState, stock: Stock) {
  if (stock.reward || stock.spentAtEntry === -1) return;
  const interest = Math.min(5, Math.floor(run.gold / 50)) * (run.items.investmentPortfolio ?? 0);
  credit(run, interest + (stock.spentAtEntry === run.spent ? 4 * (run.items.piggyBank ?? 0) : 0));
  stock.spentAtEntry = -1;
  const held = run.locks.find(card => card);
  if (held && !held.reserved && heroName(run) === 'Merchant') {
    held.cost = Math.max(1, Math.round(held.cost * .9));
    held.reserved = true;
    held.name = '◆ ' + held.name;
  }
}

export function applyShopAction(run: RunState, stock: Stock, action: ShopAction): Stock | undefined {
  if (stock.reward && run.floor===30 && !run.evolution && !run.choices) {
    if(action.type!=='evolve' || (action.index!==0 && action.index!==1)) return;
    run.evolution=paths[heroName(run)][action.index];
    applyPathBonus(run, run.evolution);
    refreshMaxHp(run);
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
    run.choices = undefined;
    applyLevelBonus(run, card);
    credit(run, 3 * (run.items.studyGrant ?? 0));
    return rollStock(run, 0, stock.reward, stock.spentAtEntry);
  }
  if (action.type === 'level' || action.type === 'redraw') return;
  if (stock.reward && !stock.offers.length && action.type === 'ready') return stock;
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
      if (!run.locks.every(Boolean) && spendGold(stock.refreshCost, run)) {
        if (run.freeRolls) {
          run.freeRolls--;
          return rollStock(run, stock.refreshes, false, stock.spentAtEntry);
        }
        return rollStock(run, stock.refreshes + 1, false, stock.spentAtEntry);
      }
      return;
    case 'sell': {
      const id = run.modifiers[action.index];
      if (!Number.isInteger(action.index) || !id) return;
      run.modifiers.splice(action.index, 1);
      run.gold += Math.floor(MODIFIER_BY_ID[id].cost / 2);
      return stock;
    }
    case 'equip': return equipAbility(run, action.id, action.slot) ? stock : undefined;
    case 'lock':
    case 'buy': {
      if (!Number.isInteger(action.index) || action.index < 0 || action.index >= stock.offers.length) return;
      const offer = stock.offers[action.index];
      if (!offer || stock.sold.has(offer) || !validOffer(run, offer, stock.reward)) return;
      if (action.type === 'lock') {
        run.locks[action.index] = run.locks[action.index] ? null : offer;
        return stock;
      }
      if (action.slot !== undefined && (!Number.isInteger(action.slot) || action.slot < 0 || action.slot >= modLimit(run))) return;
      const refund = stampRefund(run, stock, offer);
      if (offer.kind === 'mod') {
        if (!buyModifier(offer.id, action.slot, offer.cost, run, offer.legacy)) return;
      } else if (offer.kind === 'ability') {
        if ((action.slot !== 0 && action.slot !== 1) ||
            !spendGold(offer.cost, run)) return;
        run.abilities.push(offer.id);
        run.equipped[action.slot] = offer.id;
      } else {
        if (offer.id === 'broken' && legendaryPool(run, stock.offers).length < 2) return;
        const sacrifice = offer.id === 'broken' && run.modifiers.length >= modLimit(run);
        if (sacrifice && (action.slot === undefined || !run.modifiers[action.slot])) return;
        if (!spendGold(offer.cost, run)) return;
        if (sacrifice) run.modifiers.splice(action.slot!, 1);
        if (offer.id === 'broken') grantLegendaries(run, offer, stock.offers);
        run.items[offer.id] = (run.items[offer.id] ?? 0) + 1;
        refreshMaxHp(run);
      }
      if (!stock.reward) {
        if (refund) credit(run, refund);
        run.locks[action.index] = null;
        run.purchases[offer.id] = (run.purchases[offer.id] ?? 0) + 1;
      }
      stock.refreshCost = rerollCost(run, stock.refreshes);
      stock.sold.add(offer);
      return stock;
    }
  }
}
