import assert from 'node:assert/strict';
import {test} from 'node:test';
import {components, fusionArt} from '../../client/src/game/art/fusion';
import {muralPoint} from '../../client/src/game/art/arena';
import {fieldFamilies, vaultFamilies} from '../../client/src/game/art/families';
import {guardianArt} from '../../client/src/game/art/guardians';
import {guardians} from '../../client/src/game/data/minibosses';
import {keepsakes} from '../../client/src/game/art/keepsakes';
import {pets} from '../../client/src/game/pets';

test('new guardian, pet and terrace and dungeon families fit their pixel masks', () => {
  for (const [id,rows] of Object.entries(guardianArt)) {
    assert.equal(rows.length,20,id);
    for(const row of rows)assert.match(row,/^[.kwcls]{10}$/,id);
    const key=id as keyof typeof fieldFamilies;
    assert.notDeepEqual(fieldFamilies[key],vaultFamilies[key]);
    for(const art of [fieldFamilies[key],vaultFamilies[key]]) {
      assert.equal(art.length,16,id);
      for(const row of art)assert.match(row,/^[.kwaclsroy]{8}$/,id);
    }
  }
  for(const pet of pets.filter(p=>p.floor>60)){
    const art=keepsakes[pet.key as keyof typeof keepsakes];
    assert.ok(art?.every(row=>row.length===art[0].length),pet.key);
  }
});

test('the five route murals fit the inner ring including their outer bezels',()=>{
  for(let i=0;i<5;i++){
    const {dx,dy}=muralPoint(i);
    for(const [x,y] of [[-17,0],[17,0],[0,-17],[0,17]])
      assert.ok(((dx+x)/101)**2+((dy+y)/(101*.56))**2 < 1);
  }
});

test('every five-guardian set leaves visible contributions to the Convergence and changes with route order',()=>{
  const all=Object.values(guardians);
  const seen=new Set<string>();
  function visit(start:number,keys:string[]){
    if(keys.length<5){
      for(let i=start;i<all.length;i++)visit(i+1,[...keys,all[i].key]);
      return;
    }
    const parts=components(keys);
    assert.deepEqual(parts.map(p=>p.key),keys);
    const art=fusionArt(keys);
    const palette=new Set(art.flat());
    for(const g of parts)assert.ok(palette.has(g.color),g.key+' in '+keys);
    // The order determines the helm, paired fists, tail and heart.
    const reversed=fusionArt(keys.slice().reverse());
    assert.notDeepEqual(art,reversed);
    assert.notDeepEqual(art,fusionArt(keys,1));
    assert.notDeepEqual(art,fusionArt(keys,2));
    seen.add([...palette].sort().join('-'));
  }
  visit(0,[]);
  assert.equal(seen.size,792);
});
