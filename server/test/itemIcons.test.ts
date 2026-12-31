import assert from 'node:assert/strict';
import { test } from 'node:test';
import { itemPalette } from '../../client/src/game/art/itemIcons';
import { gearIcons, colorIcons } from '../../client/src/game/art/icons';
import { signatures } from '../../client/src/game/data/signatures';
import { abilityIds, abilities, itemIds, items } from '../../client/src/game/data/gear';

test('item and ability icons are distinct, renderable and available through the shared gear lookup', () => {
  const silhouettes = new Set<string>();
  for (const [id, rows] of Object.entries(colorIcons)) {
    assert.ok(Object.hasOwn(items, id) || Object.hasOwn(abilities, id), id);
    assert.equal(gearIcons[id as keyof typeof colorIcons], rows, id);
    assert.equal(rows.length, 14, id);
    for (const row of rows) {
      assert.equal(row.length, 14, id);
      for (const pixel of row) assert.ok(pixel === '.' || Object.hasOwn(itemPalette, pixel), id);
    }
    const silhouette = rows.join('').replace(/[^.]/g, '#');
    assert.ok(silhouette.includes('#') && !silhouettes.has(silhouette), id);
    silhouettes.add(silhouette);
  }
  for (const id of Object.keys(signatures)) assert.ok(Object.hasOwn(colorIcons, id), id);
  for (const id of [...itemIds, ...abilityIds]) {
    const art = gearIcons[id];
    if (typeof art === 'string') assert.match(art, /^[0-9a-f]{16}$/, id);
    else assert.ok(Object.hasOwn(colorIcons, id), id);
  }
});

test('legendary signatures can be distinguished without class badges or color', () => {
  const seen = new Set<string>();
  for (const id of Object.keys(signatures)) {
    if (items[id]?.[3] !== 4) continue;
    const icon = colorIcons[id as keyof typeof colorIcons];
    // Ignore the hero stamp in the lower right and the evolution spark in the upper right.
    const shape = icon.slice(1, 11).map((row, y) => row.slice(1, y < 8 ? 11 : 9)).join('').replace(/[^.]/g, '#');
    assert.ok(!seen.has(shape), id);
    seen.add(shape);
  }
  assert.equal(seen.size, new Set(Object.values(signatures).map(entry => entry.hero)).size);
});
