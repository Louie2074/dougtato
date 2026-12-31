// Right-facing silhouettes share a hot rim and a white core, even in low FX.
export const hostileRounds = {
  arrowHead: [0xff8e46, ['......k....','..k...krk..','.krkkkkrwk.','kwwwwwwwwwk','.krkkkkrwk.','..k...krk..','......k....']],
  rifleSlug: [0xff485a, ['.kkkkkkk..','krrccccck.','krwwwwwwwk','krrccccck.','.kkkkkkk..']],
  warAxe: [0xff7943, ['...kkkk..','..kwwwwk.','..krccrwk','...kkcrwk','..kcwkkrk','.kcwk..k.','kcwk.....','krk......','.k.......']],
  venomGlob: [0xbef953, ['..kkk..','.kccrk.','kkcwwck','krcwwck','.krccrk','..krrk.','...kk..']],
  butcher: [0xff683d, ['..k......','.krkkkk..','.kccwwrk.','kwwwwwwrk','.kccwwrk.','.krkkkk..','..k......']],
  leviathan: [0x6aeaff, ['...kkkk..','..kcwwwk.','.kcwwkkk.','kcwwk..kk','krcwwwwwk','.krcccrk.','..kkkkk..']],
  roc: [0xffed54, ['...kk....','..kcwk.kk','.kcwkkcwk','kcwwwwwk.','kkckkwk..','..kkck...','...kk....']],
  pharaoh: [0xffb13f, ['....k....','...kck...','..krwrk..','kkcwwwckk','kcwwwwwck','kkcwwwckk','..krwrk..','...kck...','....k....']],
  treant: [0x9fff68, ['...k.....','.k.krkk..','kckkccwk.','krcwwwwwk','kckkccwk.','.k.krkk..','...k.....']],
  automaton: [0xff953e, ['...kkk...','.kkcwckk.','.kcwwwck.','kcwkkkwck','kwwkckwwk','kcwkkkwck','.kcwwwck.','.kkcwckk.','...kkk...']],
  bishop: [0xff3757, ['....k....','..kkrkk..','.krcccrk.','kcwwwwwck','kcwwwwwck','.krcccrk.','..kkrkk..','....k....']],
  lichKing: [0xc987ff, ['..kkkkk..','.kcwwwck.','kcwwwwwwk','kwwkkwkkk','kcwkkwkkk','.kccwwwk.','..kkckck.','...kkkkk.']],
} as const;
export type HostileRound = keyof typeof hostileRounds;
export function roundColor(key:string) {
  return Object.hasOwn(hostileRounds,key) ? hostileRounds[key as HostileRound][0] : undefined;
}
