// The head and shoulders share attachment points with the original enemy equipment.
// Each line encodes the left half of a tile, from top to bottom.
const tiles = (rows:string) => rows.split('/');
export const fieldFamilies = {
  // Moss imp, brass sparrow, crimson moth and ghost pup.
  treant: tiles('......../....a.../....laaa/..lacccl/.laacccc/.cllllal/..ckssks/...ckwwk/..cckkko/..scccll/...ssccc/....sccl/....sccs/....ls.s/...ls.../........'),
  automaton: tiles('......../.....l../.....lls/..w..ccl/..lc.ksc/...lslll/..ssakkk/.lcslkwk/.lllckaa/..clsccl/...cslsl/....sscc/.....a.s/.....a../....aa../........'),
  bishop: tiles('......../.....c../.l....c./.cl..s.l/.lcllccc/.clcclll/..ccskkk/.llcckwk/.acsskkk/..laslcl/..scsccs/..s.scll/....k.c./......s./......../........'),
  lichKing: tiles('......../..w...../..lw..../..alw..l/..llalll/...lkkll/..slkkkl/..slcckl/...lllkc/...sslsl/...ccscc/..lsccss/..l.slls/....sc../....lw../........'),
  // Pearl crab, kite chick and sand viper.
  leviathan: tiles('......../......../..l...ll/.lc..kkk/.ll..kwk/..cs.kkk/...cccll/.cslcccl/.lcsckwk/.sscsckk/..scccal/.sc.sscc/.c.s..ss/..s.c.../......../........'),
  roc: tiles('....a.../.....a../......ll/..a..llc/..laaccc/...lcckk/..sclkkw/.llclkkw/.acccsll/..accclc/...scscl/....sccs/.....scs/.....al./....a.../........'),
  pharaoh: tiles('......../...l..../....lc../...lcccl/..lclllc/..scccss/...skkkk/...ckrwk/...ckrkk/....lccc/.....ssl/..c...cc/..slccll/...ssccc/.....sss/........'),
};
export const vaultFamilies = {
  // Briar mask, sentry, hooded acolyte and bone revenant.
  treant: tiles('......../..a....c/..sa..sc/..clslcc/...laccl/.l.csacs/..csskkk/.c.sclyy/.ssckkos/..cscsll/...scskk/..cslcsc/..s.cssl/.c..s.ca/....s.../........'),
  automaton: tiles('......../.....w../...cklks/..lcllll/..slccac/..csscss/.cllkkll/.sckkwkk/.llckwll/..sscacc/..llssss/.scslccc/...sscll/...cc.kk/...sa.../........'),
  bishop: tiles('......../.......y/......yy/.....yll/....kclc/....ckss/...cskkk/...clkwk/..sskkwk/..llsksk/...ccclc/..csclcl/..scsccs/.ccsclss/..s.cs../........'),
  lichKing: tiles('......../....l.../..l.sccl/..llccsl/..sllwll/...llwwl/...lkkkl/...lcckl/...lkkkl/....lwkw/..lwkskl/...lslls/...slksl/..sscs.s/....s.../........'),
  // Angler, thunder sprite and scarab.
  leviathan: tiles('......ll/.....l../..lwwl../..lwl..c/...l..cc/....cccl/..c.ckkk/.slcckwk/..ccckwk/...sckkk/...sawkw/..scskkk/....sccc/...ls..s/..l...../........'),
  roc: tiles('......../.l.....l/..ll..la/...laacc/..llcllc/....sccs/..clskkk/...ccklw/....sckk/..csascc/....sccl/.....ccl/.....scs/....ac../.....a../........'),
  pharaoh: tiles('......../...a..../...ac..c/....clcc/..c.laal/.c.lsscc/..lckkkk/.llckwwk/.csskkrk/...sccll/.lccsaal/..slcccs/..c.sscs/.c..ss../...s..../........'),
};
