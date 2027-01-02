import type { ShopAction } from '../data/shopActions';
import { isAttachment, type ModifierId } from '../data/modifiers';

export function shopCue(action: ShopAction['type'], reward: boolean) {
  if (action === 'evolve' || action === 'level') return 'level';
  if (action === 'redraw') return 'reroll';
  if (reward && action === 'buy') return 'reward';
  if (action === 'sell') return 'buy';
  return action === 'ready' ? 'confirm' : action;
}

// These cues follow world events instead of the trigger pull.
const onImpact = new Set<ModifierId>([
  'bounce',
  'explode',
  'poison',
  'freeze',
  'knockback',
  'chain',
  'blackhole',
  'pierce',
  'drill',
  'storm',
  'flamethrower',
  'singularity',
  'grenade',
  'rail',
  'sidecar', 'spark', 'dart', 'pocket', 'scatter', 'acid', 'wavegun', 'cryo', 'tesla', 'missile', 'mortar', 'plasma', 'tracer', 'tips', 'serrated', 'double', 'shred', 'cluster', 'leech', 'volatile',
]);
export function accent(mods: readonly ModifierId[], volley: number) {
  const voices = mods.filter((id) => !onImpact.has(id));
  return voices.length ? 'mod-' + voices[volley % voices.length] : undefined;
}

// One voice per family per cooldown across all four players. Telegraphs
// have their own lanes and can't be crowded out by projectiles.
function channel(key: string): [string, number, number] {
  if (key === 'rifle' || key.startsWith('weapon-')) return ['rifle', 52, 0.32];
  if (key === 'mod-flamethrower') return ['flame', 72, 0.32];
  if (key === 'detonate' || key === 'mod-grenade') return [key, 100, 0.36];
  if (key === 'mod-rail') return ['beam', 90, 0.25];
  if (key === 'stinger' || key === 'spore') return ['salvo', 155, 0.32];
  if (key.startsWith('mod-') && isAttachment(key.slice(4) as ModifierId)) return [key, 110, 0.23];
  if (key.startsWith('mod-')) return [onImpact.has(key.slice(4) as ModifierId) ? 'contact' : 'mod', 90, 0.25];
  if (key.startsWith('cast-')) return ['ability', 90, 0.39];
  if (key.startsWith('windup-')) return ['windup', 115, 0.41];
  if (key.startsWith('release-')) return ['release', 80, 0.34];
  if (key.startsWith('attack-')) return ['attack', 170, 0.36];
  if (['laser', 'buried', 'veil', 'hurt', 'revive', 'block'].includes(key)) return [key, 120, 0.42];
  if (key === 'absorb' || key === 'shatter' || key === 'evade') return ['defense', 105, .39];
  if (key === 'spin' || key === 'vent') return [key, 320, .31];
  if (key === 'phoenix') return [key, 420, .42];
  if (key === 'crit') return ['crit', 125, 0.28];
  if (key === 'melee-impact') return ['impact', 77, .34];
  if (key === 'parry') return [key, 120, .39];
  if (key.startsWith('break')) return ['break', 110, .32];
  if (key.startsWith('hit')) return ['impact', 77, .19];
  if (['enemyShot', 'pounce', 'summon'].includes(key)) return ['foe', 155, 0.23];
  if (key === 'pickup') return [key, 180, 0.31];
  if (key === 'phase') return [key, 300, 0.38];
  return ['death', 88, 0.23];
}
export function mixer() {
  const last = new Map<string, number>();
  let rotation = 0;
  return (keys: readonly string[], now: number, play: (key: string, volume: number) => void) => {
    if (!keys.length) return;
    const start = rotation++ % keys.length;
    for (let i = 0; i < keys.length; i++) {
      const key = keys[(start + i) % keys.length];
      const [lane, ms, gain] = channel(key);
      if (now - (last.get(lane) ?? -Infinity) < ms) continue;
      last.set(lane, now);
      play(key, gain);
    }
  };
}
