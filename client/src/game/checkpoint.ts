import { normalizeRules, ruleId, canEndless, advanceFloor } from './modes';
import { validRoute, portalOptions } from './route';
import { readStored, writeStored } from './playerStorage';
import { slotConflict, MODIFIER_BY_ID } from './data/modifiers';
import { heroes, modLimit, type RunState } from './run';
import { cleanLocks, rollStock, rerollCost, type Stock } from './data/stock';
import { abilities, items, isCurse } from './data/gear';
import { gearRules, knownOffer, validOffer } from './data/eligibility';
import { paths } from './evolutions';
import { isWeapon } from './data/weapons';

const version = 5;
const key = 'dougtato.checkpoint.v1';
export type Resume = { portal?: boolean; shopped?: boolean; reward?: boolean; cleared?: boolean; ambush?: boolean; stock?: Stock };
export function checkpoint(run: RunState, stage: Resume) {
  if (run.testing) return;
  try {
    writeStored(
      key,
      JSON.stringify({ version, run, stage, sold: stage.stock?.offers.map((o) => stage.stock!.sold.has(o)) }),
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
    const { version: savedVersion = 1, run: r, stage, sold } = JSON.parse(readStored(key) ?? 'null') ?? {};
    if (
      !Number.isInteger(savedVersion) || savedVersion < 1 || savedVersion > version ||
      !r ||
      !stage ||
      !Number.isInteger(r.hero) || !heroes[r.hero] ||
      !r.runId ||
      r.testing ||
      !(r.hp > 0 && r.hp <= r.maxHp) ||
      !Number.isSafeInteger(r.floor) ||
      (r.floor < 1 && !(r.floor === 0 && savedVersion >= 4 && r.route && stage.stock && !stage.stock.reward))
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
    const run = r as RunState;
    if (savedVersion < 4 || run.route === undefined) run.route = undefined;
    if (savedVersion < 4 && run.floor > 60) {
      // Old Endless used raw depth for flags now reserved for distinct guardians.
      run.flags = run.flags.map(flag => flag.replace(/^boss(70|80|90|100|110|120|130)$/, 'endless$1'));
    }
    if (run.route !== undefined && !validRoute(run.route,run.floor)) return;
    if (savedVersion < 5) run.rules = undefined;
    if (run.rules !== undefined) {
      // Restore the challenge that was actually started, including across
      // midnight. Local resumes can never submit a verified score.
      const {day} = run.rules;
      if (day !== undefined && (typeof day !== 'string' || !/^\d{4}-\d\d-\d\d$/.test(day))) return;
      const rules = normalizeRules(run.rules,day ? Date.parse(day) : undefined);
      if (!rules || !run.route || rules.day !== day || rules.tier !== run.rules.tier ||
          rules.rule !== run.rules.rule || (rules.weapon && run.weapon !== rules.weapon) ||
          (rules.mode === 'daily' && run.hero !== 0) ||
          (day && run.route.seed !== ruleId(rules))) return;
      run.rules = rules;
      if ((run.floor > 60 && !canEndless(run)) ||
          (run.floor > 0 && advanceFloor({floor:run.floor-1,rules}) !== run.floor && rules.mode !== 'rush') ||
          (rules.mode === 'rush' && run.floor % 10 !== 0)) return;
    }
    if (!!run.rules?.classic !== !!run.route?.classic) return;
    if (stage.portal && (!portalOptions(run) || stage.stock || stage.cleared || stage.reward || stage.ambush)) return;
    if (
      (run.weapon !== undefined && !isWeapon(run.weapon)) ||
      !Array.isArray(run.modifiers) || run.modifiers.some((id,i) => slotConflict(run.modifiers.slice(0,i),id,run)) ||
      run.modifiers.length > modLimit(run) || new Set(run.modifiers).size !== run.modifiers.length ||
      !run.modifiers.every(id => typeof id === 'string' && Object.hasOwn(MODIFIER_BY_ID, id)) ||
      !Array.isArray(run.abilities) || !run.abilities.every(id => typeof id === 'string' && Object.hasOwn(abilities, id)) ||
      !Array.isArray(run.equipped) || run.equipped.length !== 2 ||
      !run.equipped.every(id => id === null || run.abilities.includes(id)) ||
      (run.equipped[0] && run.equipped[0] === run.equipped[1]) ||
      !Object.entries(run.items).every(([id, count]) => Object.hasOwn(items, id) &&
        Number.isSafeInteger(count) && count >= 0 && (!isCurse(id) || count <= 1)) ||
      (run.evolution && !paths[heroes[run.hero].name].some(path => path === run.evolution)) ||
      !Array.isArray(run.flags) || !Array.isArray(run.locks) || run.locks.length !== 4 ||
      !run.base || !Number.isFinite(run.gold) || !Number.isFinite(run.base.hp) ||
      !run.encounters || !run.defeats || !run.casts || !run.purchases
    ) return;
    // Carry forward specific offers from before a gear restriction, never an
    // exemption for later draws. Ownership alone already allows re-equipping.
    const stock = stage.stock as Stock | undefined;
    if (savedVersion < 3) {
      for (const card of [...run.locks, ...(stock?.offers ?? [])]) {
        if (card && gearRules[card.id]) card.legacy = true;
      }
    }
    cleanLocks(run);
    if (stock) {
      if (!Array.isArray(sold) || !Array.isArray(stock.offers) || sold.length !== stock.offers.length ||
          typeof stock.reward !== 'boolean' || stock.offers.length > (stock.reward ? 3 : 4) ||
          !Number.isSafeInteger(stock.refreshes) || stock.refreshes < 0) return;
      stock.sold = new Set(stock.offers.filter((_, i) => sold[i]));
      const stale = new Set(stock.offers.filter(card => !knownOffer(card, stock.reward) ||
        (!stock.sold.has(card) && !validOffer(run, card, stock.reward))));
      if (stale.size) {
        const fresh = rollStock(run, stock.refreshes, stock.reward).offers.filter(o =>
          !stock.offers.some(card => !stale.has(card) && card.id === o.id));
        stock.offers = stock.offers.flatMap(card => {
          if (!stale.has(card)) return card;
          const next = fresh.shift();
          if (!next) return [];
          if (stock.sold.delete(card)) stock.sold.add(next);
          return next;
        });
      }
      stock.refreshCost = rerollCost(run, stock.refreshes);
      stock.canUndo = false;
      if (!stock.reward) run.locks = run.locks.map((o, i) =>
        o && o.id === stock.offers[i]?.id && !stock.sold.has(stock.offers[i]) ? stock.offers[i] : null);
    }
    return { run, stage: stage as Resume };
  } catch {
    return;
  }
}
