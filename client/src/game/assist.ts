import type { Position, EntityView } from './campaign';
import type { Enemy } from './combat';

// Enemy views carry flash (even when false). Do not track terrain, pets or projectiles.
export function assistedTarget(player:Position, targets:readonly (EntityView|Enemy)[]) {
  let nearest:Position|undefined, best=Infinity;
  for (const e of targets) {
    if (e.tell==='buried' || e.tell==='chest') continue;
    if ('def' in e ? e.hp<=0 || (e.key==='mimic' && !e.awake) : e.flash===undefined) continue;
    const d=Math.hypot(e.x-player.x,e.y-player.y);
    if (d<best) { best=d; nearest=e; }
  }
  return nearest && {x:nearest.x,y:nearest.y};
}
