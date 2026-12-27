import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createPlayerCache } from '../../frontend/src/game/playerStorage';

function storage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() { return values.size; },
    clear: () => values.clear(),
    key: index => [...values.keys()][index] ?? null,
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: key => { values.delete(key); },
  };
}

test('cloud saves import legacy data once, retain failed writes, and isolate accounts', async () => {
  const browser = storage();
  browser.setItem('dougtato.music', 'off');
  browser.setItem('dougtato.sfx', 'off');
  const cloud: Record<string, string | null> = { 'dougtato.sfx': 'on' };
  let offline = true;
  const remote = {
    async read() { return { ...cloud }; },
    async write(batch: Record<string, string | null>) {
      if (offline) throw new Error('offline');
      Object.assign(cloud, batch);
    },
  };
  const first = createPlayerCache(browser, 'first', remote);
  await first.load();
  assert.equal(first.get('dougtato.music'), 'off');
  assert.equal(first.get('dougtato.sfx'), 'on');
  first.set('dougtato.checkpoint.v1', '{"floor":2}');
  await assert.rejects(first.flush(), /offline/);

  const reopened = createPlayerCache(browser, 'first', remote);
  await reopened.load();
  assert.equal(reopened.get('dougtato.checkpoint.v1'), '{"floor":2}');
  offline = false;
  await reopened.flush();
  reopened.set('dougtato.checkpoint.v1', null);
  await reopened.flush();
  assert.deepEqual(cloud, { 'dougtato.music': 'off', 'dougtato.sfx': 'on', 'dougtato.checkpoint.v1': null });

  const second = createPlayerCache(browser, 'second', { async read() { return {}; }, write: remote.write });
  await second.load();
  assert.equal(second.get('dougtato.music'), null);
});

test('a cache write made during a cloud request is also flushed', async () => {
  const received: string[] = [];
  let release!: () => void;
  const pause = new Promise<void>(resolve => { release = resolve; });
  const cache = createPlayerCache(storage(), 'first', {
    async read() { return {}; },
    async write(values) {
      received.push(values['dougtato.music']!);
      if (received.length === 1) await pause;
    },
  });
  await cache.load();
  cache.set('dougtato.music', 'off');
  const writing = cache.flush();
  cache.set('dougtato.music', 'on');
  release();
  await writing;
  assert.deepEqual(received, ['off', 'on']);
});
