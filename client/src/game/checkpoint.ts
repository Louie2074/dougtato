import { readStored, writeStored } from './playerStorage';
import { attachmentCount } from './data/modifiers';
import { heroes, type RunState } from './run';
import { rollStock, rerollCost, type Stock } from './data/stock';
import { catalog } from './collection';
const key = 'dougtato.checkpoint.v1';
export type Resume = { shopped?: boolean; reward?: boolean; cleared?: boolean; ambush?: boolean; stock?: Stock };
export function checkpoint(run: RunState, stage: Resume) {
  if (run.testing) return;
  try {
    writeStored(
      key,
      JSON.stringify({ run, stage, sold: stage.stock?.offers.map((o) => stage.stock!.sold.has(o)) }),
    );
  } catch {
    /* Storage disabled. */
  }
}
export function discard() {
  try {
    writeStored(key, null);
  } catch {}
}
export function resume() {
  try {
    const { run: r, stage, sold } = JSON.parse(readStored(key) ?? 'null') ?? {};
    if (
      !r ||
      !stage ||
      !heroes[r.hero] ||
      !r.runId ||
      r.testing ||
      !(r.hp > 0 && r.hp <= r.maxHp) ||
      !Number.isSafeInteger(r.floor) ||
      r.floor < 1
    )
      return;
    // Retire legacy HP payments without discarding the rest of a saved run.
    delete r.items.bloodMoney;
    // Existing Renew owners keep one Mend, including their preferred slot.
    if (r.abilities.includes('renew')) {
      r.abilities = [...new Set(r.abilities.map((id: string) => id === 'renew' ? 'heal' : id))];
      const hasMend = r.equipped.includes('heal');
      r.equipped = r.equipped.map((id: string | null) => id === 'renew' ? (hasMend ? null : 'heal') : id);
    }
    const retired = (id?: string) => id === 'bloodMoney' || id === 'renew';
    r.locks = r.locks.map((o?: {id:string}) => retired(o?.id) ? null : o);
    const valid = (id: string) => catalog.some((o) => o.id === id);
    if (
      attachmentCount(r.modifiers) > 3 ||
      ![...r.modifiers, ...r.abilities, ...Object.keys(r.items)].every(valid) ||
      !Array.isArray(r.flags) ||
      r.locks.length !== 4
    )
      return;
    if (
      !r.base ||
      !Number.isFinite(r.gold) ||
      !Number.isFinite(r.base.hp) ||
      !Array.isArray(r.equipped) ||
      !r.encounters ||
      !r.defeats ||
      !r.casts ||
      !r.purchases
    )
      return;
    const stock = stage.stock as Stock | undefined;
    if (stock) {
      if (stock.offers.some(o => retired(o.id))) {
        const fresh = rollStock(r, stock.refreshes, stock.reward);
        stock.offers = stock.offers.map((o,i) => retired(o.id) ? fresh.offers[i] : o);
      }
      if (!Array.isArray(sold) || !stock.offers.every((o) => valid(o.id))) return;
      stock.refreshCost = rerollCost(r, stock.refreshes);
      stock.sold = new Set(stock.offers.filter((_, i) => sold[i]));
      stock.canUndo = false;
      if (!stock.reward) r.locks = r.locks.map((o: unknown, i: number) => (o ? stock.offers[i] : null));
    }
    return { run: r as RunState, stage: stage as Resume };
  } catch {
    return;
  }
}
