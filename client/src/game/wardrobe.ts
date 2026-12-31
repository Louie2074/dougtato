export const slots={hero:'Hero skin',weapon:'Weapon finish',pet:'Pet variant',border:'Profile border',sky:'Menu backdrop'};
export type StyleSlot=keyof typeof slots;
export type Wardrobe=Partial<Record<StyleSlot,string>>;
type Counts=Record<string,number>;
export type Cosmetic={
  slot:StyleSlot; id:string; name:string; goal:string; earned:(t:Counts)=>boolean; palette:readonly string[];
};
const reach=(floor:number)=> (t:Counts)=> t['max:floor']>=floor;
const victory=(t:Counts)=>t.wins>=1;
const gem=['#2a1946','#754399','#d088fa','#ffeabe','#fc6588'];
const ice=['#132854','#296ea0','#6bd6fa','#e4ffff','#55ffc5'];
const gold=['#411d3b','#a1423c','#ffae3c','#fff5ac','#5be5c7'];
const grove=['#17243a','#1c685d','#7ee693','#ecffb6','#ff9f93'];
export const cosmetics:readonly Cosmetic[]=[
  {slot:'hero',id:'glade',name:'Briar scout',goal:'Reach floor 10',earned:reach(10),palette:grove},
  {slot:'hero',id:'nova',name:'Nova guard',goal:'Reach floor 40',earned:reach(40),palette:gem},
  {slot:'hero',id:'solar',name:'Sun sovereign',goal:'Win a run',earned:victory,palette:gold},
  {slot:'weapon',id:'tidal',name:'Tideglass',goal:'Reach floor 10',earned:reach(10),palette:ice},
  {slot:'weapon',id:'gilded',name:'Dragonfire',goal:'Reach floor 30',earned:reach(30),palette:gold},
  {slot:'weapon',id:'arcane',name:'Wild magic',goal:'Win a run',earned:victory,palette:gem},
  {slot:'pet',id:'polar',name:'Snowcap',goal:'Reach floor 20',earned:reach(20),palette:ice},
  {slot:'pet',id:'fairy',name:'Sprite wings',goal:'Reach floor 50',earned:reach(50),palette:gem},
  {slot:'pet',id:'royal',name:'Royal crest',goal:'Win a run',earned:victory,palette:gold},
  {slot:'border',id:'thorn',name:'Thorn wreath',goal:'Reach floor 10',earned:reach(10),palette:grove},
  {slot:'border',id:'frost',name:'Ice crystals',goal:'Reach floor 30',earned:reach(30),palette:ice},
  {slot:'border',id:'crown',name:'Laurel crown',goal:'Win a run',earned:victory,palette:gold},
  {slot:'sky',id:'lights',name:'Northern lights',goal:'Reach floor 20',earned:reach(20),palette:ice},
  {slot:'sky',id:'lunar',name:'Violet eclipse',goal:'Reach floor 50',earned:reach(50),palette:gem},
  {slot:'sky',id:'dawn',name:'Golden dawn',goal:'Win a run',earned:victory,palette:gold},
];
