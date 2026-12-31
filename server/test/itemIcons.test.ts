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
