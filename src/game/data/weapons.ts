export const weapons = {
  pistol: { name: 'Pistol', damage: 10, delay: 280, speed: 180, tint: 0xffffff },
  smg: { name: 'SMG', damage: 5, delay: 100, speed: 210, tint: 0x75ffaf },
  shotgun: { name: 'Shotgun', damage: 7, delay: 620, speed: 165, tint: 0xff985e },
  rifle: { name: 'Rifle', damage: 38, delay: 710, speed: 360, tint: 0x89dfff },
};

export type Weapon = keyof typeof weapons;
