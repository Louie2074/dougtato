import assert from 'node:assert/strict';
import { test } from 'node:test';
import { itemIcons, itemPalette } from '../../client/src/game/art/itemIcons';
import { gearIcons } from '../../client/src/game/art/icons';
import { itemIds, items } from '../../client/src/game/data/gear';

test('color item icons are distinct, renderable and available through the shared gear lookup', () => {
  const silhouettes = new Set<string>();
  for (const [id, rows] of Object.entries(itemIcons)) {
    assert.ok(Object.hasOwn(items, id), id);
    assert.equal(gearIcons[id as keyof typeof itemIcons], rows, id);
    assert.equal(rows.length, 14, id);
    for (const row of rows) {
      assert.equal(row.length, 14, id);
      for (const pixel of row) assert.ok(pixel === '.' || Object.hasOwn(itemPalette, pixel), id);
    }
    const silhouette = rows.join('').replace(/[^.]/g, '#');
    assert.ok(silhouette.includes('#') && !silhouettes.has(silhouette), id);
    silhouettes.add(silhouette);
  }
  for (const id of itemIds) {
    const art = gearIcons[id];
    if (typeof art === 'string') assert.match(art, /^[0-9a-f]{16}$/, id);
    else assert.ok(Object.hasOwn(itemIcons, id), id);
  }
});
