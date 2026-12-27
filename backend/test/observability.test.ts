import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import type { AddressInfo } from 'node:net';
import { Client } from '@colyseus/sdk';
import { Server, WebSocketTransport } from 'colyseus';
import { CoopRoom } from '../coopRoom';
import { installBrowserReports, logError, logShutdown, observeMatchmaking, startMetrics, tickSample } from '../observability';
import type { CampaignState } from '../../frontend/src/game/campaign';

test('structured co-op logs correlate requests and rooms without exposing join or reconnect credentials', async (t) => {
  const lines: Record<string, unknown>[] = [];
  t.mock.method(console, 'log', (line: string) => lines.push(JSON.parse(line)));
  const transport = new WebSocketTransport();
  const game = new Server({
    transport, gracefullyShutdown: false, greet: false, express: installBrowserReports,
  });
  game.define('coop', CoopRoom);
  await game.listen(0, '127.0.0.1');
  observeMatchmaking(transport.server!);
  const url = 'http://127.0.0.1:' + (transport.server!.address() as AddressInfo).port;
  const createId = randomUUID();
  const joinId = randomUUID();
  const reportId = randomUUID();
  const creator = new Client(url, { headers: { 'X-Dougtato-Request-Id': createId } });
  const joiner = new Client(url, { headers: { 'X-Dougtato-Request-Id': joinId } });
  const host = await creator.create<CampaignState>('coop', { requestId: createId });
  host.onMessage('snapshot', () => {});
  const guest = await joiner.joinById<CampaignState>(host.roomId, { requestId: joinId });
  guest.onMessage('snapshot', () => {});
  t.after(async () => {
    await Promise.all([host, guest].filter(room => room.connection.isOpen).map(room => room.leave()));
    await game.gracefullyShutdown(false);
  });

  const created = lines.find(line => line.event === 'room_created');
  assert.equal(created?.requestId, createId);
  const roomId = created?.roomId;
  assert.ok(typeof roomId === 'string' && roomId !== host.roomId);
  for (const requestId of [createId, joinId]) {
    assert.ok(lines.some(line => line.event === 'matchmaking' && line.requestId === requestId &&
      line.roomId === roomId && line.status === 200 && line.outcome === 'accepted'));
    assert.ok(lines.some(line => line.event === 'player_joined' && line.requestId === requestId && line.roomId === roomId));
  }
  const missing = await fetch(url + '/matchmake/joinById/missing-lobby-code', { method: 'POST' });
  assert.equal(missing.status, 522);
  assert.ok(lines.some(line => line.event === 'matchmaking' && line.reason === 'room_not_found'));
  const report = (body: object) => fetch(url + '/api/client-report', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const failure = { id: reportId, requestId: joinId, roomId, stage: 'connection', reason: 'reconnect_failed',
    closeCode: 4003, token: 'sensitive-payload', endpoint: host.roomId };
  assert.equal((await report(failure)).status, 204);
  assert.equal((await report(failure)).status, 204);
  assert.equal(lines.filter(line => line.event === 'client_failure' && line.reportId === reportId).length, 1);
  assert.equal((await report({ ...failure, id: randomUUID(), reason: 'sensitive-payload' })).status, 400);
  assert.equal((await report({ id: randomUUID(), stage: 'network_sample', rttMs: 90, snapshotGapMs: 195 })).status, 204);

  tickSample(4, 120);
  const stop = startMetrics(35);
  t.after(stop);
  for (let i = 0; i < 40 && !lines.some(line => line.event === 'runtime_summary'); i++) await delay(10);
  stop();
  const summary = lines.find(line => line.event === 'runtime_summary');
  assert.equal(summary?.cappedTicks, 1);
  assert.ok(Math.abs(Number(summary?.clientRttP95Ms) - 90) < 0.25);
  assert.ok(Math.abs(Number(summary?.clientSnapshotGapP95Ms) - 195) < 0.25);
  assert.ok(Number(summary?.tickP95Ms) >= 4);

  await host.leave();
  for (let i = 0; i < 40 && !lines.some(line => line.event === 'host_transferred'); i++) await delay(10);
  assert.ok(lines.some(line => line.event === 'host_transferred' && line.roomId === roomId));
  logShutdown();
  assert.equal(lines.find(line => line.event === 'server_shutdown')?.activeRooms, 1);
  logError(new Error('sensitive-payload'), { operation: 'test' });
  const serialized = JSON.stringify(lines);
  for (const sensitive of [host.roomId, host.sessionId, host.reconnectionToken, 'missing-lobby-code', 'sensitive-payload']) {
    assert.ok(!serialized.includes(sensitive));
  }
});
