import type { DailyScore } from '../client/src/game/coopFriends';
import { score, isAssisted } from '../client/src/game/modes';
import type { RunState } from '../client/src/game/run';

type Entry = Omit<DailyScore,'self'|'rank'>;
type Seat = { accountId?: string; name: string; connected: boolean; run: RunState };
const best = new Map<string,Map<number,Entry>>();
let day = '';

function today(now: number) {
  const utc = new Date(now).toISOString().slice(0,10);
  if (day !== utc) {
    day = utc;
    best.clear();
  }
  return day;
}

// Only the room's terminal transition calls this. No client-supplied score,
// account ID, timer, victory flag or lobby history contributes to a result.
export function bankDaily(seats: Seat[], party: number, ms: number, won: boolean, now = Date.now()) {
  const utc = today(now);
  if (!party || seats.length !== party || !Number.isFinite(ms) || ms <= 0 ||
      seats.some(p => !p.accountId || !p.connected || p.run.rules?.mode !== 'daily' ||
        p.run.rules.day !== utc || isAssisted(p.run) || p.run.hero !== 0 ||
        (p.run.weapon ?? 'rifle') !== 'rifle')) return false;
  const run = seats[0].run;
  const points = score({...run,time:ms});
  for (const p of seats) {
    const byParty = best.get(p.accountId!) ?? new Map<number,Entry>();
    const previous = byParty.get(party);
    if (!previous || previous.score < points)
      byParty.set(party,{username:p.name,score:points,party,floor:run.floor,won,day:utc});
    best.set(p.accountId!,byParty);
  }
  return true;
}

// Compute ranks only within the current accepted-friend list. Blocked,
// pending and unrelated accounts have no effect on places or visible counts.
export function dailyBoard(me: string, accepted: Set<string>, now = Date.now()): DailyScore[] {
  today(now);
  const rows: DailyScore[] = [];
  for (const id of new Set([me,...accepted])) {
    for (const entry of best.get(id)?.values() ?? []) rows.push({...entry,self:id===me,rank:0});
  }
  rows.sort((a,b) => a.party-b.party || b.score-a.score || a.username.localeCompare(b.username));
  let place = 0;
  for (const [i,row] of rows.entries()) {
    const previous = rows[i-1];
    if (previous?.party !== row.party) place = 0;
    place++;
    row.rank = place > 1 && previous.score === row.score ? previous.rank : place;
  }
  return rows;
}
