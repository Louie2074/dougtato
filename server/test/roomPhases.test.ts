import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Client } from 'colyseus';
import { CoopRoom } from '../coopRoom';
import { COMBAT_STEP } from '../../client/src/game/combat';
import { SECRET_START_MS } from '../../client/src/game/secrets';

function party() {
  const room = new CoopRoom();
  const a = { sessionId: 'a' } as Client;
  const b = { sessionId: 'b' } as Client;
  room.onJoin(a);
  room.onJoin(b);
  room['openFloor'](1);
  const host = room['players'].get('a')!;
  const guest = room['players'].get('b')!;
  return { room, a, b, host, guest };
}

test('a reserved seat cannot run out the wave clock while the only connected player is down', () => {
  const {room, host, guest, a} = party();
  const fight = room['combat']!;
  host.connected = guest.connected = false;
  room['step'](COMBAT_STEP);
  assert.equal(fight.time, 0);
  guest.connected = true;
  guest.run.hp = 0;
  assert.equal(room['snapshot']().partyState, 'reconnecting');
  room['step'](COMBAT_STEP);
  assert.equal(fight.time, 0);
  room.onReconnect(a);
  room['step'](COMBAT_STEP);
  assert.equal(fight.time, COMBAT_STEP);
  guest.run.hp = 10;
  host.connected = false;
  room['step'](COMBAT_STEP);
  assert.equal(fight.time, 2 * COMBAT_STEP, 'a connected survivor keeps playing');
});

test('an empty room preserves the secret trial clock and results', () => {
  const {room, a, host, guest} = party();
  room['phase'] = 'cleared';
  room['openShrine'](30);
  host.connected = guest.connected = false;
  room['step'](SECRET_START_MS + 100);
  assert.equal(room['snapshot']().shrine?.trials, undefined);
  room.onReconnect(a);
  room['step'](SECRET_START_MS + 100);
  assert.ok(room['shrine']?.trials?.a);
  host.connected = false;
  const before = structuredClone(room['shrine']);
  room['step'](45000);
  assert.deepEqual(room['shrine'], before);
  room.onReconnect(a);
  room['step'](18000);
  assert.ok(room['shrine']?.resolved);
  host.connected = false;
  room['step'](16000);
  assert.equal(room['phase'], 'cleared');
  room.onReconnect(a);
  room['step'](16000);
  assert.equal(room['floor'], 2);
});

test('only a permanent departure opens Continue to downed teammates on a cleared floor', () => {
  const {room, a, b, host, guest} = party();
  const revision = room['revision'];
  const takeStairs = room.messages.takeStairs as (client: Client, revision: number) => void;
  const advance = () => takeStairs.call(room, b, revision);
  guest.run.hp = 0;
  advance();
  assert.equal(room['floor'], 1);
  room['phase'] = 'cleared';
  room['entrance'] = -1;
  advance();
  host.connected = false;
  advance();
  assert.equal(room['floor'], 1);
  room.onLeave(a);
  assert.equal(room['snapshot']().partyState, 'stranded');
  advance();
  advance();
  assert.equal(room['floor'], 2);
  assert.equal(guest.run.hp, Math.ceil(guest.run.maxHp * .2));
  assert.equal(guest.run.autoReturnUsed, true);
  assert.equal(room['snapshot']().partyState, undefined);
});

test('a returning ready player cannot get stuck alone in a completed boss shop', () => {
  const {room, a, host, guest} = party();
  room['floor'] = 10;
  room['openShop'](true);
  host.ready = true;
  host.connected = guest.connected = false;
  room.onReconnect(a);
  assert.equal(room['phase'], 'playing');
  assert.equal(room['floor'], 11);
});
