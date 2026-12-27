import assert from 'node:assert/strict';
import { test } from 'node:test';
import { effects, deaths } from '../../frontend/src/game/audio/effects';
import { accent, mixer, shopCue } from '../../frontend/src/game/audio/mix';
import { MODIFIERS } from '../../frontend/src/game/data/modifiers';
import { abilityIds } from '../../frontend/src/game/data/gear';

test('every rifle mod, ability and enemy family has a playable sound', () => {
  const clips = effects(22050);
  for (const id of [
    ...MODIFIERS.map((m) => 'mod-' + m.id),
    ...abilityIds.map((a) => 'cast-' + a),
    ...Object.values(deaths),
    shopCue('buy', true),
    shopCue('ready', false),
  ])
    assert.ok(clips[id], id);
  for (const [id, data] of Object.entries(clips)) {
    assert.ok(
      data.some((n) => Math.abs(n) > 0.01),
      id,
    );
    assert.ok(
      data.every((n) => Math.abs(n) <= 1),
      id,
    );
    assert.equal(data[0], 0);
    assert.equal(data.at(-1), 0);
  }
});
test('volley accents rotate and reserve collision cues for impact', () => {
  assert.equal(accent(['bounce', 'explode'], 1), undefined);
  assert.equal(accent(['rail', 'freeze', 'spiral'], 1), 'mod-spiral');
});
test('four rapid shooters share voice limits while enemy warnings cut through', () => {
  const mix = mixer(),
    counts = new Map<string, number>();
  for (let t = 0; t < 1000; t += 10)
    for (let i = 0; i < 4; i++) {
      mix(['rifle', 'mod-rail', 'mod-chain', 'mod-freeze', ...(t === 100 ? ['laser'] : [])], t, (key) =>
        counts.set(key, (counts.get(key) ?? 0) + 1),
      );
    }
  assert.equal(counts.get('laser'), 1);
  assert.equal(counts.get('rifle'), 17);
  assert.equal(counts.get('mod-rail'), 12);
  assert.equal((counts.get('mod-chain') ?? 0) + (counts.get('mod-freeze') ?? 0), 12);
});
