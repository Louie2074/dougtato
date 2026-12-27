import { MODIFIER_BY_ID } from './modifiers';
import { items, itemIds, isCurse, type Ability } from './gear';
import { rollStock, type Stock } from './stock';
import { heroName, modLimit, shopPrice, payCard, buyModifier, healPlayer, refreshMaxHp, spendGold, type RunState } from '../run';

export type ShopAction =
  | { type: 'buy'; index: number; slot?: number }
  | { type: 'sell'; index: number }
  | { type: 'lock'; index: number }
  | { type: 'equip'; id: Ability; slot: number }
  | { type: 'reroll' | 'heal' | 'ready' };

export function grantLegendaries(run: RunState) {
  const pool = itemIds.filter(id => items[id][3] === 4 && !isCurse(id));
  for (let i = 0; i < 2; i++) {
    const [id] = pool.splice(Math.floor(Math.random() * pool.length), 1);
    run.items[id] = (run.items[id] ?? 0) + 1;
  }
}

export function applyShopAction(run: RunState, stock: Stock, action: ShopAction): Stock | undefined {
  switch (action.type) {
    case 'ready': return stock;
    case 'reroll':
      if (!stock.reward && !run.locks.every(Boolean) && spendGold(stock.refreshCost, run))
        return rollStock(run, stock.refreshes + 1);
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
            !payCard(offer.cost, run)) return;
        run.abilities.push(offer.id);
        run.equipped[action.slot] = offer.id;
      } else {
        if (isCurse(offer.id) && run.items[offer.id]) return;
        const sacrifice = offer.id === 'broken' && run.modifiers.length >= modLimit(run);
        if (sacrifice && (action.slot === undefined || !run.modifiers[action.slot])) return;
        if (!payCard(offer.cost, run)) return;
        if (sacrifice) run.modifiers.splice(action.slot!, 1);
        if (offer.id === 'broken') grantLegendaries(run);
        run.items[offer.id] = (run.items[offer.id] ?? 0) + 1;
        refreshMaxHp(run);
      }
      if (!stock.reward) run.locks[action.index] = null;
      stock.sold.add(offer);
      return stock;
    }
  }
}
