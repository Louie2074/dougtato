import type Phaser from 'phaser';
import { readCollection } from './collection';
import { progressFromTotals, type Progress } from './unlocks';

export function progress():Progress {
  return progressFromTotals(readCollection().totals);
}

// Only a browser opening the panel needs its stylesheet and sprite previews.
export async function openMastery(scene:Phaser.Scene, close:()=>void) {
  const {showMastery}=await import('./ui/masteryPanel');
  if(scene.sys.isActive())showMastery(scene,close);
  else close();
}
