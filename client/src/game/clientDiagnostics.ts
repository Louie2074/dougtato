import type { Room } from '@colyseus/sdk';
import type { CampaignState } from './campaign';

type Failure =
  | { stage: 'boot'; reason: 'initialization' | 'runtime' }
  | { stage: 'matchmaking'; reason: 'network' | 'socket'; requestId?: string }
  | { stage: 'connection'; reason: 'closed' | 'reconnect_failed'; requestId?: string; roomId?: string; closeCode: number };
type Report = Failure | { stage: 'network_sample'; rttMs: number; snapshotGapMs: number };

let retries = 0;
export function reportClient(report: Report) {
  const id = globalThis.crypto?.randomUUID?.();
  if (!id) return;
  const body = JSON.stringify({ id, clientRelease: import.meta.env.VITE_APP_RELEASE, ...report });
  const send = () => fetch('/api/client-report', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true, credentials: 'omit',
  });
  void send().catch(() => {
    if (report.stage === 'network_sample' || retries >= 8) return;
    retries++;
    setTimeout(() => {
      retries--;
      void send().catch(() => {});
    }, 10_000);
  });
}

const samples = new WeakMap<Room<CampaignState>, { last: number; rtt: number }>();

export function connectionDelay(room: Room<CampaignState>, now: number) {
  const sample = samples.get(room);
  if (!sample) return 0;
  // During a stall there may be no ping reply to display.
  return now - sample.last >= 1000 ? -1 : sample.rtt;
}

export function observeConnection(room: Room<CampaignState>, requestId?: string) {
  let roomId: string | undefined;
  let playing = false;
  const sample = { last: 0, rtt: 0 };
  let lastReport = performance.now();
  let maxGap = 0;
  let pingSent = false;
  const reset = () => {
    samples.delete(room);
    sample.rtt = sample.last = maxGap = 0;
    playing = false;
  };
  const unsubscribe = room.onMessage('snapshot', (state: CampaignState) => {
    roomId = state.diagnosticsId;
    playing = state.phase === 'playing' && !state.shrine && !state.introMs && !document.hidden;
    if (!playing) return reset();
    const now = performance.now();
    if (sample.last) maxGap = Math.max(maxGap, now - sample.last);
    sample.last = now;
    samples.set(room, sample);
  });
  document.addEventListener('visibilitychange', reset);
  room.onDrop(reset);
  room.onReconnect(reset);
  const timer = setInterval(() => {
    if (!playing || document.hidden || !room.connection.isOpen || pingSent || !maxGap) return;
    pingSent = true;
    room.ping((rttMs) => {
      pingSent = false;
      if (playing && !document.hidden && maxGap && rttMs >= 0 && rttMs <= 30_000) {
        sample.rtt = Math.round(rttMs);
        if (performance.now() - lastReport < 30_000) return;
        lastReport = performance.now();
        reportClient({ stage: 'network_sample', rttMs: Math.round(rttMs), snapshotGapMs: Math.min(30_000, Math.round(maxGap)) });
      }
      maxGap = 0;
    });
  }, 2000);
  room.onDrop(() => { pingSent = false; });
  room.onLeave((closeCode) => {
    reset();
    clearInterval(timer);
    unsubscribe();
    document.removeEventListener('visibilitychange', reset);
    if (closeCode === 4000 || closeCode === 1000) return;
    reportClient({ stage: 'connection', reason: closeCode === 4003 ? 'reconnect_failed' : 'closed',
      requestId, roomId, closeCode });
  });
}
