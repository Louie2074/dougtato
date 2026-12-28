import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import type { Server } from 'node:http';
import { createHistogram, monitorEventLoopDelay } from 'node:perf_hooks';
import { ErrorCode } from 'colyseus';
import express, { type Application } from 'express';

type Level = 'info' | 'warn' | 'error';
const releaseFile = new URL('../.build-release', import.meta.url);
const release = existsSync(releaseFile) ? readFileSync(releaseFile, 'utf8').trim() : process.env.FLY_IMAGE_REF ?? 'local';
const region = process.env.FLY_REGION ?? 'local';
const rooms = new Map<string, { id: string; running: () => boolean }>();
const requests = new Map<string, { roomId?: string }>();
const intervalMs = 60_000;
const timing = createHistogram();
const clientRtt = createHistogram();
const clientGap = createHistogram();
let cappedTicks = 0;
const rejected = { invalid: 0, stale: 0, queueFull: 0 };
let clientReportsDropped = 0;
let frameworkErrors = 0;
let matchmakingLogs = 0;
let matchmakingLogsDropped = 0;
const recentErrors = new Set<string>();
let repeatedErrors = 0;

export function log(event: string, fields: Record<string, unknown> = {}, level: Level = 'info') {
  console.log(JSON.stringify({ timestamp: new Date().toISOString(), level, event, release, region, ...fields }));
}

export function diagnosticId(value: unknown): string | undefined {
  return typeof value === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(value)
    ? value : undefined;
}

export function registerRoom(code: string, id: string, running: () => boolean, requestId?: string) {
  rooms.set(code, { id, running });
  const pending = requestId && requests.get(requestId);
  if (pending) pending.roomId = id;
}

export function unregisterRoom(code: string) { rooms.delete(code); }

export function logShutdown() {
  log('server_shutdown', { activeRooms: rooms.size, activeRuns: [...rooms.values()].filter(room => room.running()).length });
}

function matchmakingReason(status: number, knownRoom: boolean) {
  if (status === ErrorCode.MATCHMAKE_INVALID_ROOM_ID) return knownRoom ? 'room_locked_or_full' : 'room_not_found';
  if (status === ErrorCode.MATCHMAKE_INVALID_CRITERIA) return 'no_matching_room';
  if (status === ErrorCode.MATCHMAKE_EXPIRED) return 'reservation_expired';
  if (status === ErrorCode.MATCHMAKE_NO_HANDLER) return 'unknown_operation';
  if (status === ErrorCode.AUTH_FAILED) return 'authorization_failed';
  if (status === 503) return 'service_unavailable';
  return status < 400 ? undefined : 'matchmaking_error';
}

export function observeMatchmaking(server: Server) {
  // Colyseus routes matchmaking before Express. Observe only the request lifecycle and status.
  server.prependListener('request', (req, res) => {
    if (req.method !== 'POST') return;
    const route = /^\/matchmake\/(create|joinById|joinOrCreate|join|reconnect)\/([^/?]+)(?:\?|$)/.exec(req.url ?? '');
    if (!route) return;
    const [, operation, target] = route;
    const room = operation === 'joinById' || operation === 'reconnect' ? rooms.get(target) : undefined;
    const requestId = diagnosticId(req.headers['x-dougtato-request-id']) ?? randomUUID();
    res.setHeader('X-Dougtato-Request-Id', requestId);
    const correlation = { roomId: room?.id };
    // Keep in-flight create correlations bounded and ignore collisions between supplied IDs.
    if (operation === 'create' && requests.size < 256 && !requests.has(requestId)) requests.set(requestId, correlation);
    const start = performance.now();
    res.once('close', () => {
      if (requests.get(requestId) === correlation) requests.delete(requestId);
      if (++matchmakingLogs > 300) {
        matchmakingLogsDropped++;
        return;
      }
      const status = res.writableFinished ? res.statusCode : undefined;
      const reason = status === undefined ? 'connection_closed' : matchmakingReason(status, !!room);
      log('matchmaking', { requestId, roomId: correlation.roomId, operation, status, reason,
        outcome: reason ? 'rejected' : 'accepted', durationMs: Math.round(performance.now() - start) },
      reason === 'matchmaking_error' ? 'warn' : 'info');
    });
  });
}

export function logError(error: unknown, fields: Record<string, unknown>) {
  const cause = error instanceof Error && error.cause instanceof Error ? error.cause : error;
  // Record code locations only. Error messages and exception objects can contain client data.
  const frames = cause instanceof Error ? cause.stack?.split('\n').slice(1)
    .flatMap(line => /\b([\w.-]+\.[cm]?[jt]s:\d+:\d+)\)?$/.exec(line.trim())?.[1] ?? []).slice(0, 6) : undefined;
  const fingerprint = JSON.stringify([fields.operation, frames]);
  if (recentErrors.has(fingerprint) || recentErrors.size >= 32) {
    repeatedErrors++;
    return;
  }
  recentErrors.add(fingerprint);
  log('server_error', { ...fields, frames }, 'error');
}

function ms(ns: number) { return Math.round(ns / 10_000) / 100; }
function sample(histogram: ReturnType<typeof createHistogram>, millis: number) {
  histogram.record(Math.max(1, Math.round(millis * 1e6)));
}

export function tickSample(durationMs: number, elapsedMs: number) {
  sample(timing, durationMs);
  if (elapsedMs > 100) cappedTicks++;
}

export function invalidCommand(reason: keyof typeof rejected) { rejected[reason]++; }
export function frameworkError() { frameworkErrors++; }

export function startMetrics(periodMs = intervalMs) {
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  let started = performance.now();
  let previousCpu = process.cpuUsage();
  const timer = setInterval(() => {
    const now = performance.now();
    const cpu = process.cpuUsage(previousCpu);
    previousCpu = process.cpuUsage();
    if (rooms.size || timing.count || clientRtt.count || frameworkErrors || repeatedErrors || clientReportsDropped || matchmakingLogsDropped || rejected.invalid || rejected.stale || rejected.queueFull) {
      const p95 = (histogram: ReturnType<typeof createHistogram>) => histogram.count ? ms(histogram.percentile(95)) : undefined;
      log('runtime_summary', {
        windowMs: Math.round(now - started), rooms: rooms.size,
        activeRuns: [...rooms.values()].filter(room => room.running()).length,
        rssMb: Math.round(process.memoryUsage.rss() / 1048576),
        cpuPct: Math.round((cpu.user + cpu.system) / (now - started) / 10),
        eventLoopP95Ms: loop.count ? ms(loop.percentile(95)) : undefined,
        tickCallbacks: timing.count, tickP95Ms: p95(timing), tickMaxMs: timing.count ? ms(timing.max) : undefined,
        cappedTicks, rejectedCommands: rejected,
        clientSamples: clientRtt.count, clientRttP95Ms: p95(clientRtt), clientSnapshotGapP95Ms: p95(clientGap),
        clientReportsDropped, matchmakingLogsDropped, repeatedErrors, frameworkErrors,
      });
    }
    started = now;
    timing.reset(); clientRtt.reset(); clientGap.reset(); loop.reset();
    cappedTicks = clientReportsDropped = matchmakingLogs = matchmakingLogsDropped = repeatedErrors = frameworkErrors = 0;
    rejected.invalid = rejected.stale = rejected.queueFull = 0;
    recentErrors.clear();
  }, periodMs).unref();
  return () => { clearInterval(timer); loop.disable(); };
}

const failures: Record<string, readonly string[]> = {
  boot: ['initialization', 'bundle_load', 'runtime'],
  matchmaking: ['network', 'socket'],
  connection: ['closed', 'reconnect_failed'],
};

export function installBrowserReports(app: Application) {
  let windowStart = 0;
  let accepted = 0;
  const delivered = new Set<string>();
  const parse = express.json({ limit: '1kb' });
  app.post('/api/client-report', (req, res) => {
    const now = performance.now();
    if (now - windowStart >= intervalMs) {
      windowStart = now;
      accepted = 0;
      delivered.clear();
    }
    if (accepted >= 120) {
      clientReportsDropped++;
      res.sendStatus(429);
      return;
    }
    // Browser reports go to the origin that served the game. Reject cross-site form submissions.
    if (req.get('sec-fetch-site') === 'cross-site' || !req.is('application/json')) {
      res.sendStatus(400);
      return;
    }
    parse(req, res, (error) => {
      const body = req.body;
      const id = diagnosticId(body?.id);
      if (error || !id || typeof body?.stage !== 'string') {
        res.sendStatus(400);
        return;
      }
      if (delivered.has(id)) {
        res.sendStatus(204);
        return;
      }
      if (accepted >= 120) {
        clientReportsDropped++;
        res.sendStatus(429);
        return;
      }
      if (body.stage === 'network_sample') {
        if (![body.rttMs, body.snapshotGapMs].every(value => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 30_000)) {
          res.sendStatus(400);
          return;
        }
        sample(clientRtt, body.rttMs);
        sample(clientGap, body.snapshotGapMs);
      } else {
        if (!Object.hasOwn(failures, body.stage) || !failures[body.stage].includes(body.reason)) {
          res.sendStatus(400);
          return;
        }
        const closeCode = Number.isInteger(body.closeCode) && body.closeCode >= 1000 && body.closeCode <= 4999
          ? body.closeCode : undefined;
        const clientRelease = typeof body.clientRelease === 'string' && /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/.test(body.clientRelease)
          ? body.clientRelease : undefined;
        log('client_failure', { reportId: id, clientRelease, requestId: diagnosticId(body.requestId), roomId: diagnosticId(body.roomId),
          stage: body.stage, reason: body.reason, closeCode }, 'warn');
      }
      accepted++;
      delivered.add(id);
      res.sendStatus(204);
    });
  });
}
