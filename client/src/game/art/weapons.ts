import type { WeaponId } from '../data/weapons';

// One pixel per cell. The copper handle, dark steel and highlights share a palette.
// A is the weapon's own metal or energy accent.
export const silhouettes: Record<Exclude<WeaponId, 'rifle'>, string[]> = {
  revolver: [
    '     U       UA   ', '    dAUwwwwwwwwwwU', '   oyUUAUAUUUUUUUU',
    '  okuuAyAyuddddddu', ' okohUuUuUdd      ', 'oyohdd uu d       ',
    'ohhd    dd        ', 'odd               ',
  ],
  smg: [
    '           U   U   ', '       AwwwUUUUu   ', ' uU   dUUUUUuuud U ',
    'uUuuddUuuuAwwwwwwUA', 'd dduUuuuUUUUuudduA', 'd    huudd uA  d   ',
    '     oh    uA      ', '    dhd     uA     ', '            dd     ',
  ],
  shotgun: [
    '         U          y   ', '        duUwwwUwwwwwwwUA', '   dUUUUUuUuuuuuuuuuuuUd',
    ' doohhhAUUAAUUwwwwwwwwUA', 'ohhoyoodUuddduuuuuuuuuud', 'ohoh   hh  doohhohoood  ',
    'odd    dd    ohhho      ',
  ],
  sniper: [
    '        AUU  uUUA        ', '        AwwwwwUwA        ', '       dAUudduUuA        ',
    '   dduuUud  d      U  dU ', 'dUuuuUUwwwwwwwwUUUUuuuAwA', 'duuhhoooAAAuuddddddduuuUA',
    'dh    dh ud d  uh        ', 'd    dd  dd   U  U       ', '             d    d      ',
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
    '   oy             ', '    yowwwwwwwwww  ', 'ohtoyAAAUUUUAAAAAw',
    '    ohuuuUUUuudd  ', '   do   u         ', '         oy            ',
    '          yowwwwwwwww  ', '      ohtoyAAAUUUUAAAAAw', '          ohuuUUUUuudd  ',
    '         do             ',
  ],
  hammer: [
    '             yywwwwUyy', '             AoUUUUUoA', '              uUUAUUu',
    '              uUAyAUu', 'yooohhhhoooohhyAwAwAy', 'ooodoodddooddduUAyAUu',
    '              uUUAUUu', '             AoUuuuuoA', '             yyUUUUuyy',
  ],
  spear: [
    '             A            ', '              AA     w    ', '               AA UAwwww  ',
    'yhooooooohhhhooyAwwUAAAAAw', 'oddddhhhhhddddyoAUUuuuAAAw', '              AA  dUuUu  ',
    '            AA       u    ', '           A             ',
  ],
  battleaxe: [
    '           Awwwww     w', '            wAAUUwwwAAw', '             UuUAAUAAw',
    '              duUuUUu', 'yhhhoooohhhhoooyAyUyyAw', 'odddoodddddddduoUouuu',
    '             uUAAAUAAw', '            uAuuuUUUAAw', '           Uwuuuu     w',
  ],
  whip: [
    '           ww     AU    ', '          UuuU   UwuU   ', '          w  U   U  u   ',
    '         U    U U   U   ', 'y     owwU    wwU   U  w ', 'oooohoyA       u    UAAwA',
    'y     o              AAwA', '                      AA  ', '                       w  ',
  ],
};

export const projectiles: Partial<Record<WeaponId, string[]>> = {
  revolver:[' AAA ', 'AwwwA', ' AAA '], smg:['AwwwA',' AAA '], shotgun:[' A ','AwA',' A '],
  sniper:['    AAA  ','AAAAwwwww','    AAA  '], crossbow:['A       U', 'oohhhAAwwA', 'A       U'],
  arcRifle:['    w  ','  AwAAw','AwA A  ',' A     '], minigun:[' AAA ', 'oAwww', ' AAA '],
  plasmaRifle:['  AA  ',' AwwA ','AwwwwA',' AwwA ','  AA  '],
  sawblade:['  w  A ',' AUUAw ','wUAAAUw',' UAwAU ','wUAAAUw',' wAUUA ',' A  w  '],
};
