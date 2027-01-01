// Original score. Eight cells per bar, scale degrees from the bass upward.
// '-' sustains, '.' breathes. The guardian answers its region's call with
// a different hook, countermelody, bass rhythm and percussion.
export const sampleRate = 22050;
const minor = [0,2,3,5,7,8,10], major = [0,2,4,5,7,9,11], dorian = [0,2,3,5,7,9,10];
const phrygian = [0,1,3,5,7,8,10], harmonic = [0,2,3,5,7,8,11];
type Voice = 'reed'|'bell'|'lute'|'flute'|'organ'|'steel'|'pulse'|'bass'|'glass'|'horn'|'choir'|'strings'|'buzz'|'anvil'|'bone'|'pipe'|'sub'|'oud'|'accordion'|'chug'|'wind';
type Score = [
  bpm:number, root:number, scale:number[], lead:Voice, reply:Voice, chords:string, beat:string,
  call:string, answer:string, guardian?:string,
];
export const scores: Record<string, Score> = {
  // Campfire, market, hidden stair and the summit.
  menu: [96,50,major,'lute','flute','03405043','k..h..t.',
    '0-4.5-42 3---.210 1-2.4-76 5---4-..','7-9-8.74 5-32..34 2-41.012 0----...'],
  shop: [106,48,dorian,'lute','bell','03140531','k.ht.h.t',
    '2.43.102 .4.5-42. 3-21.0.2 .3.45-..','4.67.942 3-4.2.0. 6.54.320 1-2.0-..'],
  secret: [84,47,harmonic,'glass','lute','05140064','k..t...h',
    '4--.12.. 6--.7-.. 4-5-..21 0---..1.','7-.64..3 2--.156. 7--.4-.. 1-0-....'],
  summit: [104,50,major,'organ','bell','03405341','k.htk.ht',
    '0-247--. 9--.8-74 5-7-4-23 4----...','7-9-b-98 7--.5-34 2-4-5-67 7-----..'],
  // Iron hammers, wings, frozen chimes, bog pipes, hollow space and prism choir.
  foundry: [114,48,minor,'chug','steel','00530341','k.thsk.t',
    '0.02-4.3 2-0..10. 0.02-6.5 4---3-2.','4--.5.42 3-0..21. 2.36-5.4 1-..0-..','047.6472 0.420.21 024.6579 874.210.'],
  hive: [122,45,major,'buzz','lute','01430534','k.hsk.ht',
    '0242.454 214.2-1. 0242.757 642.1-..','7579.875 424.51.2 4575.434 210.2-..','2479.875 457.4241 2579.b97 8542.1.0'],
  citadel: [88,52,minor,'glass','bell','06530254','k..h.t..',
    '7---.946 5---.4.. 2--.467- 4---3-..','9--.b-97 8--.6-42 3-.54-21 0----...','7-469.87 5-2.467. 9-b-9786 4.32-10.'],
  marsh: [102,50,dorian,'reed','lute','03061503','k..tk.ht',
    '.02.3-2. 0--..6.4 .03.5-3. 2-1.0-..','.46.7-5. 3.2..0.3 .21.6-4. 1--.0...','03.25.32 06.47-64 23.56.75 3-2.1.0.'],
  rift: [82,46,phrygian,'sub','glass','01065014','k...t..h',
    '0--.16.. 4--..31. 0--.15.. 3-1-....','7-.8..64 5--.41.. 6-5-1-3. 0----...','0.1.64.1 0-387.64 0.1.85.1 641.0-..'],
  sanctum: [110,48,harmonic,'organ','glass','05032461','k.htksh.',
    '0-4-7.65 4--.2-34 6-7-9-86 7----...','b-97.64. 5--.3-21 4-6.71.2 0----...','0476.475 2.469-87 6479.ba9 7-64.210'],
  // Tide bells, summit winds, desert strings, wooden flutes, escapement,
  // cathedral pipes and a bone marimba.
  leviathan: [90,50,dorian,'accordion','bell','03650312','k..h..th',
    '0.24--.. 5.74--.2 3.56--.. 4--.21..','7.9b--.9 8.75--.4 2.34--.1 0----...','0.247.95 4-52.301 3.569.b7 4-32.10.'],
  roc: [124,47,minor,'wind','horn','06530264','k.ht.ksh',
    '04.67--. 9.76.421 03.56--. 7--.4-..','b.9.78.9 7-42.03. 5-76.42. 1-0-....','047.9b97 647.2104 356.89b9 74.6.420'],
  pharaoh: [107,50,[0,1,4,5,7,8,10],'oud','pipe','01030410','k.tk.ht.',
    '012-31.0 .4.5-421 012-54.2 1--.0-..','7-657.54 3231.02. 4-531.21 0----...','012.4321 0.457651 234.5787 5.42.310'],
  treant: [100,48,major,'flute','bone','03510243','k..th.t.',
    '24.5-420 3--.204. 57.9-754 2-..0-..','7--.45.7 8-754.20 3-52.401 2---0-..','024.57.9 754.2-03 357.98.7 542.310.'],
  automaton: [119,49,harmonic,'steel','bell','04050361','kht.skth',
    '0.4.2.40 .6.4.12. 0.4.7.64 .5.3.21.','7.9.6.74 .2.3.45. 4.6.3.41 .2.10-..','04.20476 14.61432 04.70497 65.43120'],
  bishop: [94,45,harmonic,'organ','reed','05430164','k...t.h.',
    '7---6-4. 5-4-2--- 3---5-6. 4----...','2-4-7-9. 8-6-5--- 4--.31.2 0----...','7-67.942 5-45.321 4-67.986 4-3-210.'],
  lichKing: [109,47,phrygian,'bone','choir','01035416','k.tk.t.h',
    '0..10.4. .6.51-.. 0..13.5. .4.31-..','6..87.4. .1.34-.. 5..41.3. .1.00-..','01.40.61 31.54.21 67.81.64 31.4.10.'],
};

// Bass cells are relative to the chord. Swing is measured in sixteenths.
// Each guardian has a second four-bar phrase, its own kit pattern and tempo.
type Band = [bass:Voice, figure:string, pad:Voice, swing:number];
const camp:Record<string,Band> = {
  menu:['lute','0--.4-..','strings',.18], shop:['bass','0.4.2.45','accordion',.54],
  secret:['sub','0---..1.','choir',0], summit:['horn','0-427--.','strings',0],
};
type Battle = [bpm:number, solo:Voice, kit:string, response:string];
const regions:Record<string,[Band,Battle]> = {
  foundry:[['chug','00.40.02','horn',0],
    [172,'horn','kk..s..kk.k.s.kt','0-0-4-65 3.20.020 5-5-9-87 6420.00.']],
  hive:[['buzz','0.742.74','lute',.48],
    [186,'buzz','k.hhsk.hk.hhs.hh','b979b979 8642.464 5798.579 87424120']],
  citadel:[['strings','0---4-7.','glass',0],
    [154,'strings','k..t..k.s..th.tt','b--97642 5-7-64.5 9--86432 4-67.74.']],
  marsh:[['bass','0..4.06.','reed',.62],
    [148,'reed','k..tsh.kt..ks.th','6.03.65. 4.02.43. 6.75.854 2-30.60.']],
  rift:[['sub','0----.10','sub',0],
    [176,'pulse','k...s..h.hktshk.','01.01.01 84-..610 13.13.13 5864.10.']],
  sanctum:[['organ','0-4.7-24','choir',0],
    [180,'choir','k.ktshkkk.tkshst','b-9-7642 3-5-789b a-97.642 4679b---']],
  leviathan:[['accordion','0-.4-.2.','wind',.38],
    [158,'accordion','k.ht..k.ht..s.th','742.742. 853.853. 974.974. 5-43210.']],
  roc:[['horn','0.47-4.2','wind',0],
    [184,'horn','k.t.ks.tk.t.ksht','b--9.764 97.642.4 b--a.986 7-467---']],
  pharaoh:[['oud','0.104.10','strings',.14],
    [166,'oud','k..th.kt..khst.t','65424542 3101.210 76546754 23210-..']],
  treant:[['bone','0..4.2.4','flute',.45],
    [152,'wind','k.thk.htk.hts.tt','975.42.5 874.32.4 742.0245 9-75420.']],
  automaton:[['pulse','04070402','steel',0],
    [178,'steel','k.h.s.khkkh.s.hh','07060402 17161413 27262423 46432100']],
  bishop:[['organ','0---2-4-','choir',0],
    [150,'organ','k...tk..s.k.t.st','2-4-6754 3-5-7876 4-6-9897 64210---']],
  lichKing:[['bone','01.0.410','strings',.23],
    [170,'bone','k.kksh.t.k.ks.th','8.67.864 5.34.531 4.13.410 1.0.10..']],
};

// A detuned pair, breath noise or a struck overtone gives each instrument
// its own articulation. Tables keep the audio thread free of synthesis.
const cycle = 2048;
function timbre(...partials:number[]) {
  return Float32Array.from({length:cycle}, (_,i) =>
    partials.reduce((v,a,n)=>v+a*Math.sin(i*2*Math.PI*(n+1)/cycle),0));
}
const waves = {
  bass:timbre(.74,.23,.11), bell:timbre(.78,.1,0,.11,0,.08),
  reed:timbre(.62,.06,.33,0,.18,0,.08), flute:timbre(.87,.14,.05),
  lute:timbre(.67,.26,.13,.06), steel:timbre(.58,0,.17,.14,0,.12),
  pulse:timbre(.67,.29,.04,-.12,-.08), organ:timbre(.55,.29,0,.17,.04,0,0,.1),
  glass:timbre(.78,0,.06,0,.13), sub:timbre(.86,.06,.08),
  horn:timbre(.46,.36,.26,.19,.13,.07,.03), choir:timbre(.49,.06,.2,.27,.08,.035),
  strings:timbre(.52,.24,.19,.08,.11,.09,.05,.04,.06),
  buzz:timbre(.52,0,.24,0,.19,0,.11,0,.065), anvil:timbre(.56,.08,0,.16,0,0,.1),
  pipe:timbre(.63,.08,.17,.05,.13), bone:timbre(.85,0,0,.17),
  oud:timbre(.63,.27,-.18,-.19,.03,.12), accordion:timbre(.51,.29,.19,.19,.06,.09),
  chug:timbre(.61,.23,.31,.14,.2,0,.1), wind:timbre(.71,.1,.14,.06),
};
// Attack (ms), falloff, secondary partial ratio, depth, vibrato/bend.
const articulation:Record<Voice,number[]> = {
  bass:[4,1], bell:[2,3,2.76,.27], reed:[15,.9,1.009,.22,.016],
  flute:[21,.65,2.002,.07,.007], lute:[2,5,1.999,.19], steel:[2,4,3.43,.43],
  pulse:[3,2,1.008,.17], organ:[9,.25,.5,.3], glass:[20,1.9,2.013,.34],
  horn:[21,.52,.994,.48,.006], choir:[49,.45,1.011,.56,.006], strings:[18,.64,.991,.52,.005],
  buzz:[4,1.55,1.021,.37,.026], anvil:[1,5,4.87,.54], bone:[1,6,3.92,.42],
  pipe:[11,.75,1.005,.27,.02], sub:[13,.45,.995,.34,.01], oud:[1,4,1.012,.35,.012],
  accordion:[8,.61,1.016,.41], chug:[2,3,.985,.42], wind:[28,.73,2.006,.14,.011],
};

const trim:Record<string,number>={rift:.74,bishop:.77,sanctum:.85,summit:.78,roc:.86,
  hive:1.13,pharaoh:1.12,lichKing:1.14,menu:1.21,shop:1.12};

export function musicPhase(fraction:number) {
  return fraction<=.25?2:fraction<=.5?1:0;
}

export function arrangement(key:string) {
  if (key==='music-warden-boss') return wardenTheme();
  const boss=key.endsWith('-boss');
  const id=key.slice(6,boss?-5:undefined);
  const song=scores[id];
  if (!song || (boss && !regions[id])) return;
  const [tempo,root,scale,lead,reply,chords,beat,call,answer,fight]=song;
  const [bass,figure,pad,lilt]=camp[id]??regions[id][0];
  const battle=regions[id]?.[1];
  const bpm=boss?battle[0]:tempo;
  const swing=boss?lilt*.45:lilt;
  const barLength=Math.round(sampleRate*240/bpm);
  const bars=boss?32:16;
  const phrases=(boss?[fight!,battle[3]]:[call,answer]).map(line=>line.split(' '));
  return {barLength,bars,render(bar:number,phase=0) {
    const index=bar%bars, turn=index%4===3, section=Math.floor(index/4);
    const lift=section%4>=2, drop=boss && index===16;
    const chord=Number(chords[index%8]), step=barLength/16;
    const intensity=boss?phase:0;
    const out=new Float32Array(Math.ceil(barLength+step*8));
    let seed=(index+1)*root;
    const random=()=> (seed=Math.imul(seed,1664525)+1013904223|0)/2147483648;
    function play(voice:Voice,degree:number,start:number,duration:number,level:number) {
      const pitch=root+scale[(degree%7+7)%7]+12*Math.floor(degree/7);
      const increment=cycle*440*2**((pitch-69)/12)/sampleRate;
      const offset=Math.round(start*step), frames=Math.min(out.length-offset-1,Math.floor(duration*step));
      const wave=waves[voice];
      const [rise,fall,ratio,depth,vibrato]=articulation[voice];
      const attack=sampleRate*rise/1000;
      const speed=cycle*(voice==='buzz'?13:5.4)/sampleRate;
      const breath=voice==='wind'||voice==='flute'||voice==='pipe';
      const bent=voice==='reed'||voice==='oud'||voice==='pipe';
      let pos=0,env=1,air=0;
      for (let i=0;i<frames;i++) {
        const onset=Math.min(1,i/attack);
        const mod=vibrato?vibrato*(waves.flute[(i*speed)&2047]-(bent?3*(1-onset):0)):0;
        pos+=increment*(1+mod);
        let value=wave[pos&2047];
        if(ratio)value+=depth*wave[(pos*ratio)&2047];
        if(breath) {
          air+=.32*(random()-air);
          value+=air*(voice==='wind'?.32:.14);
        }
        out[offset+i]+=value*level*env*Math.min(onset,(frames-i)/520);
        env*=1-fall/frames;
      }
    }
    // Wooden and skin drums have a short resonant strike, while the factory
    // and the clockwork city use a brittle metallic backbeat.
    const wood=id==='treant'||id==='marsh'||id==='pharaoh'||id==='lichKing';
    const metal=id==='foundry'||id==='automaton';
    function drum(at:number,type:string) {
      if(type==='.')return;
      const kick=type==='k',hat=type==='h',snare=type==='s',crash=type==='c';
      const length=Math.floor(sampleRate*(kick?.22:hat?.047:crash?.62:snare?.155:.19));
      const offset=Math.round(at*step);
      let noise=0,pos=0;
      for(let i=0;i<length;i++) {
        const env=1-i/length, n=random();
        noise+=(n-noise)*.48;
        const cube=env*env*env;
        const freq=kick?48+135*cube*cube*cube:snare?182:(wood?196:102)+(16-at)*6+57*cube;
        pos+=cycle*freq/sampleRate;
        const body=waves.flute[pos&2047];
        const sample=kick?.35*body:hat||crash?(crash?.165:.103)*(n-noise)
          :wood?.29*body+.12*waves.bone[(pos*2.65)&2047]+.035*noise
          :metal?.17*waves.anvil[(pos*3.53)&2047]+.21*noise
          :snare?.25*noise+.105*body:.21*body+.069*noise;
        out[offset+i]+=sample*env*env*Math.min(1,i/14);
      }
    }
    const phrase=section%2, line=phrases[phrase][index%4];
    const solo=boss?battle[1]:lead;
    // The second half trades the theme between soloist and orchestra.
    const instrument=section>=4 && !lift?reply:solo;
    if(boss && index%4===0) {
      drum(0,'c');
      play('sub',-14,0,7,.21);
    }
    if(boss || lift || id==='rift' || id==='bishop' || id==='citadel') {
      play(pad,chord,0,15.9,.079);
      play(pad,chord+4,0,15.9,.058);
    }
    for(let i=0;i<8;i++) {
      const at=i*2+(i%2)*swing, next=i*2+2+((i+1)%2)*swing;
      const note=parseInt(line[i],16);
      if(Number.isFinite(note)) {
        let end=i+1;
        while(line[end]==='-')end++;
        const length=end*2+(end%2)*swing-at;
        const octave=section===7 && note<5?7:0;
        play(instrument,note+octave,at,length*.96,.197);
        if(boss && (lift || intensity || i%4===0)) {
          play(phrase?'strings':'horn',note-7,at,length*.85,.117);
          if(intensity===2 || section===7)play('strings',note+4,at,length*.86,.064);
        }
      }
      const low=parseInt(figure[i],10);
      if(Number.isFinite(low)) {
        let end=i+1;
        while(figure[end]==='-')end++;
        play(bass,chord+low-7,at,end*2-at-.07,i===0?.224:.166);
      }
      if(boss && !drop) {
        // Short repeated bows under the solo, then a double-time final stand.
        play('strings',chord-7+(i%4===3?4:0),at,1.46,i%2?.077:.12);
        if(intensity===2 || (lift && turn))play('strings',chord-3,at+.95,.87,.088);
      }
      if(i%2 && (!drop || i>=5)) {
        const arp=[4,2,7,4][(i>>1)^(phrase?1:0)];
        play(reply,chord+arp,at,next-at,.083);
      }
      if(!boss)drum(at,beat[i]);
      else if(!drop || i===0 || i>=6) {
        drum(at,battle[2][i*2]);
        drum(at+1,battle[2][i*2+1]);
        if(intensity && i%2===0)drum(at+.95,'h');
        if(intensity===2 && i%4===3)drum(at,'k');
        if(turn && i>=5) drum(at+.97,i===7?'s':'t');
      }
    }
    // Crescendo into the next phrase. All tails stay on the same bar clock.
    if(boss && turn){
      let low=0;
      for(let i=Math.floor(10*step);i<barLength;i++) {
        low+=.19*(random()-low);
        const rise=(i/step-10)/6;
        out[i]+=low*rise*rise*.26;
      }
    }
    if(metal) {
      for(const at of id==='foundry'?[4,12]:[2,6,10,14])play('anvil',at===4?4:7,at,3,.13);
    }
    if(id==='bishop'&&index%2===0)play('bell',-7,0,19,.17);
    const delay=Math.round(step*(id==='rift'?5:3));
    for(let i=out.length-2;i>=delay;i--) {
      out[i]+=(id==='rift'||id==='citadel'?.26:.12)*out[i-delay];
      if(i>=2*delay)out[i]+=.057*out[i-2*delay];
    }
    // Soften only the transients. Fade the far end of the reverb tail.
    const gain=(boss?.87-.041*intensity:1)*(trim[id]??1);
    for(let i=0;i<out.length;i++){
      const x=out[i]*gain;
      out[i]=x/(1+.54*Math.abs(x))*Math.min(1,(out.length-1-i)/450);
    }
    return out;
  }};
}

// Preserve the original Ice Throne timing, envelopes and echo at every HP level.
function wardenTheme() {
  const organ=timbre(.55,.29,0,.17,.04);
  const decay={bass:1,bell:3,glass:2,organ:.6};
  const [tempo, root, scale, , , chords, beat, call, answer, fight] = scores.citadel;
  const lead="glass", reply="bell";
  const bpm = tempo+24;
  const barLength = Math.round(sampleRate*240/bpm);
  const a = call.split(' '), b = answer.split(' '), c = fight?.split(' ') ?? a;
  const bars = [...c,...a,...b,...c];
  return { barLength, bars:16, render(bar:number, _phase=0) {
    const index = bar%16, turn = index%4===3, high = index>=8;
    const chord = Number(chords[index%8]);
    const step = barLength/16;
    // Leave a tail for the last pick and its two echoes to spill over the bar line.
    const out = new Float32Array(Math.ceil(barLength+step*8));
    function play(voice:keyof typeof decay, degree:number, start:number, duration:number, level:number) {
      const pitch = root + scale[(degree%7+7)%7] + 12*Math.floor(degree/7);
      const increment = cycle * 440 * 2**((pitch-69)/12)/sampleRate;
      const offset = Math.round(start*step), frames = Math.floor(duration*step);
      const wave = voice==='organ'?organ:waves[voice], fall = decay[voice];
      const attack = sampleRate * (voice==='glass'||voice==='organ' ? .032 : .004);
      let phase=0, env=1;
      for (let i=0;i<frames;i++) {
        phase+=increment;
        const amp = level*env*Math.min(1,i/attack,(frames-i)/440);
        let value = wave[phase & (cycle-1)];
        if (voice==='glass'||voice==='bell')
          value += .22*waves.flute[(phase*(voice==='bell'?2.76:2.013)) & (cycle-1)];
        out[offset+i]+=value*amp;
        env*=1-fall/frames;
      }
    }
    let seed = (index+1)*root;
    function drum(at:number,type:string) {
      if(type==='.')return;
      const kick=type==='k', hat=type==='h', snare=type==='s';
      const length=Math.floor(sampleRate*(kick?.18:hat?.044:.104));
      let noise=0,phase=0;
      for(let i=0;i<length;i++) {
        const env=1-i/length;
        const n=(seed=seed*16807%2147483647)/1073741824-1;
        noise+=(n-noise)*.47;
        phase+=cycle*(kick?51+124*env**8:snare?167:270)/sampleRate;
        const body=waves.flute[phase & (cycle-1)];
        const sample=kick?.28*body:hat?.079*(n-noise):snare?.17*noise+.07*body:.103*body+.052*noise;
        out[Math.round(at*step)+i]+=sample*env*env*Math.min(1,i/16);
      }
    }
    const line=bars[index];
    for(let i=0;i<8;i++) {
      const at=i*2;
      const note=parseInt(line[i],16);
      if(Number.isFinite(note)) {
        let end=i+1;
        while(line[end]==='-')end++;
        const change=high && (i===0||turn);
        play(change?reply:lead, note+(change && note<3?7:0),at,(end-i)*1.94,.18);
      }
      if(i%2===0 || (i===7 && turn))
        play('bass', chord-7+(i===4? -3:0),at,3.65,i===0?.22:.17);
      {
        const arp=(high?[4,2,7,4,2,0,4,2]:[0,4,2,7,4,2,0,4])[i];
        play(reply, chord+arp,at,1.89,i%2===1?.079:.044);
      }
      drum(at,i%4===2?'s':i===4?'k':beat[i]);
      if(i%2===1)drum(at+1,turn&&i>=5?'t':'h');
    }
    {
      play('organ',chord,0,15.8,.046);
      play('organ',chord+2,0,15.8,.039);
    }
    const delay=Math.round(step*3);
    for(let i=out.length-1;i>=delay;i--) {
      out[i]+=.17*out[i-delay];
      if(i>=2*delay)out[i]+=.065*out[i-2*delay];
    }
    return out;
  }};
}
