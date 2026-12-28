import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRun,heroes,healPlayer,gunStats} from '../../client/src/game/run';
import {paths,evolutions,statusEffects} from '../../client/src/game/evolutions';
import {rollStock} from '../../client/src/game/data/stock';
import {applyShopAction} from '../../client/src/game/data/shopActions';
import {Combat,createFighter,fighterView} from '../../client/src/game/combat';
import {watchTarget} from '../../client/src/game/ui/tracking';

test('all paths are exclusive to the floor 30 reward and preserve all three cards',()=>{
  const seen=new Set();
  heroes.forEach(({name},hero)=>{
    for(const index of [0,1]){
      const r=createRun(hero);
      const evolve={type:'evolve' as const,index};
      r.floor=20;
      assert.equal(applyShopAction(r,rollStock(r,0,true),evolve),undefined);
      r.floor=30;
      const stock=rollStock(r,0,true);
      assert.equal(applyShopAction(r,stock,{type:'buy',index:0}),undefined);
      assert.equal(applyShopAction(r,stock,evolve),stock);
      assert.equal(r.evolution,paths[name][index]);
      assert.ok(evolutions[r.evolution!]);
      seen.add(r.evolution);
      assert.ok(Number.isFinite(gunStats(r).fireDelay));
      assert.equal(stock.sold.size,0);
      assert.equal(stock.offers.length,3);
      assert.equal(applyShopAction(r,stock,evolve),undefined);
    }
  });
  assert.equal(seen.size,18);
});

test('overhealing respects shield cap and a blocked hit consumes shield',()=>{
  const r=createRun(4);
  r.evolution='Blood Lord';
  healPlayer(80,r);
  assert.equal(r.shield,20);
  const p=createFighter(r);
  const fight=new Combat(31,()=>[p]);
  fight['hurt'](p,12);
  assert.equal(r.hp,r.maxHp);
  assert.equal(r.shield,8);
  assert.equal(statusEffects(r),'Shield 8');
});

test('spectating cycles through living teammates, skips disconnects and exits on revival',()=>{
  const view=()=>fighterView(createFighter(createRun()),'friend',0);
  const team={local:{...view(),down:true},a:view(),b:{...view(),connected:false},c:view()};
  assert.equal(watchTarget(team,'local',''),'a');
  assert.equal(watchTarget(team,'local','a',true),'c');
  team.c.down=true;
  assert.equal(watchTarget(team,'local','c'),'a');
  team.local.down=false;
  assert.equal(watchTarget(team,'local','a'),'');
});
