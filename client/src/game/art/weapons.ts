import type { WeaponId } from '../data/weapons';

// One pixel per cell. The copper handle, dark steel and highlights share a palette.
// A is the weapon's own metal or energy accent.
export const silhouettes: Record<Exclude<WeaponId, 'rifle'>, string[]> = {
  revolver: [
    '     A          A', '   dUwwwUUUUUUUUUu', '   oAUAUAuuuuuuuud',
    '  ooUUAUAUdd', ' oho ddUu d', 'ohoo   ddd', 'odd',
  ],
  smg: [
    '       U    U', '       dUUUUUud', 'du  duuAwwwwwUuAA',
    'dUuuuuUuuuuUud', 'd   duudddUd', '     ho   uA', '    dhd    uA', '           dd',
  ],
  shotgun: [
    '        AUUwwwwwwwwwwwA', '     duUuUuuuuuuuuuuuud', '    ooAAAUUUUUUUUUUUUUA',
    ' hoohooUuddohhhoooooddd', 'ohoo   dd  dooood', 'ood',
  ],
  sniper: [
    '       AUUd  UUA', '       AwwwwwwUA', '         u  u        U', '   dduUUUUUUUUUUUuuuuuUA',
    'dUuuhhoooAAAUuuddddddddA', 'du    h   uu    d', 'd    dd   dd   d',
  ],
  crossbow: [
    '           U', '          d U', '         d   w', '        d    Uw', '       d  hhhooU    A',
    '  UUUUUAAAAAAAAAAAAAAw', 'dohohoUUUuUUUooU    A', 'oho   hd d   Uw', 'oo       d  Uw',
    '          d U', '           U',
  ],
  arcRifle: [
    '         AAA   AwwU', '        A  A  A', '  Uu UdUUwwUuU  AA',
    '  uUuUAwAwAwAwAAAAw', 'dduuuUuuAuAuUu  AA', 'd   ho    Ad  A', '   dh     A    AwwU',
  ],
  minigun: [
    '      uUUUu', '      u   u     u   u', '    UUUUUUUUuuUwwwwwUA', '   uUAAUAUAUduuuUuuuuA',
    ' duUUUuUuUuUuuUUwUUUwA', 'duudduUuuuuuduuuUuuuuA', 'd   hudUoAoAuuUUwUUUwA',
    '    d   ooA     u   u', '        oAo',
  ],
  plasmaRifle: [
    '         uUUUu   dwUU', '     dUUUAAAAAUdUw', '  UuUuuAAwwwwAAAUA', 'duuuuuAwwAAwwwwwwwwA',
    'du uUdUAAAAAAAUuUA', '  dou  uuUUUuu  Uw', '  dh     duu     dwUU',
  ],
  sawblade: [
    '             w   U', '            UAwUUwU', '          wUAAwwwAAwU', '  uUuu    dUwAUUAwUU',
    'duuuUwwwwUUAwwodUwAAw', 'doodAAUUUUUAwUUUAwU', 'do  uuuuddUAAwwwAAwU',
    '    oh     dUwAAwU', '   dd       U   U',
  ],
  sword: [
    '      y', '      yo  wwwwwwwwwww', 'y    oyowwAAAAAAAAAAAAw',
    'ohhhhyAyoAAUUUUUUUUUAAAww', 'y    oyouuuuuuuuuuuuuuU', '      yo', '      y',
  ],
  daggers: [
    '    y', 'o   yowwwwwwwwwA', 'ohhhyAAUUUUUUAAww', '    odduUUUUuu',
    '         y', '     o   yowwwwwwwwwA', '     ohhhyAAUUUUUUAAww', '         odduUUUUuu',
  ],
  hammer: [
    '             yywwwwUyy', '             AoUUUUUoA', '              uUUAUUu',
    '              uUAyAUu', 'yooohhhhoooohhyAwAwAy', 'ooodoodddooddduUAyAUu',
    '              uUUAUUu', '             AoUuuuuoA', '             yyUUUUuyy',
  ],
  spear: [
    '               A', '                AA  www', 'yhooooooohhhhoooAAUwAAAw',
    'odddddddddddddddAouuUUUAAw', '              AA    uuu', '             A',
  ],
  battleaxe: [
    '           Awwwww     w', '            wAAUUwwwAAw', '             UuUAAUAAw',
    '              duUuUUu', 'yhhhoooohhhhoooyAyUyyAw', 'odddoodddddddduoUouuu',
    '             uUAAAUAAw', '            uAuuuUUUAAw', '           Uwuuuu     w',
  ],
  whip: [
    '          UU     UA', '         w  w   w  U', '        U UU U U AU U',
    'y      w      U     U  w', 'ohhhooyA            UAwwA', 'y     o              UAA', '                       w',
  ],
};

export const projectiles: Partial<Record<WeaponId, string[]>> = {
  revolver:[' AAA ', 'AwwwA', ' AAA '], smg:['AwwwA',' AAA '], shotgun:[' A ','AwA',' A '],
  sniper:['    AAA  ','AAAAwwwww','    AAA  '], crossbow:['A       U', 'oohhhAAwwA', 'A       U'],
  arcRifle:['    w  ','  AwAAw','AwA A  ',' A     '], minigun:[' AAA ', 'oAwww', ' AAA '],
  plasmaRifle:['  AA  ',' AwwA ','AwwwwA',' AwwA ','  AA  '],
  sawblade:['  w  A ',' AUUAw ','wUAAAUw',' UAwAU ','wUAAAUw',' wAUUA ',' A  w  '],
};
