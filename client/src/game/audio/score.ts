// Original score. Eight cells per bar, scale degrees from the bass upward.
// '-' sustains, '.' breathes. The guardian answers its region's call with
// a different hook, countermelody, bass rhythm and percussion.
export const sampleRate = 22050;
const minor = [0,2,3,5,7,8,10], major = [0,2,4,5,7,9,11], dorian = [0,2,3,5,7,9,10];
const phrygian = [0,1,3,5,7,8,10], harmonic = [0,2,3,5,7,8,11];
type Voice = 'reed'|'bell'|'lute'|'flute'|'organ'|'steel'|'pulse'|'bass'|'glass';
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
  foundry: [114,48,minor,'steel','pulse','00530341','k.thsk.t',
    '0.02-4.3 2-0..10. 0.02-6.5 4---3-2.','4--.5.42 3-0..21. 2.36-5.4 1-..0-..','047.6472 0.420.21 024.6579 874.210.'],
  hive: [122,45,major,'pulse','lute','01430534','k.hsk.ht',
    '0242.454 214.2-1. 0242.757 642.1-..','7579.875 424.51.2 4575.434 210.2-..','2479.875 457.4241 2579.b97 8542.1.0'],
  citadel: [88,52,minor,'glass','bell','06530254','k..h.t..',
    '7---.946 5---.4.. 2--.467- 4---3-..','9--.b-97 8--.6-42 3-.54-21 0----...','7-469.87 5-2.467. 9-b-9786 4.32-10.'],
  marsh: [102,50,dorian,'reed','lute','03061503','k..tk.ht',
    '.02.3-2. 0--..6.4 .03.5-3. 2-1.0-..','.46.7-5. 3.2..0.3 .21.6-4. 1--.0...','03.25.32 06.47-64 23.56.75 3-2.1.0.'],
  rift: [82,46,phrygian,'glass','reed','01065014','k...t..h',
    '0--.16.. 4--..31. 0--.15.. 3-1-....','7-.8..64 5--.41.. 6-5-1-3. 0----...','0.1.64.1 0-387.64 0.1.85.1 641.0-..'],
  sanctum: [110,48,harmonic,'organ','glass','05032461','k.htksh.',
    '0-4-7.65 4--.2-34 6-7-9-86 7----...','b-97.64. 5--.3-21 4-6.71.2 0----...','0476.475 2.469-87 6479.ba9 7-64.210'],
  // Tide bells, summit winds, desert strings, wooden flutes, escapement,
  // cathedral pipes and a bone marimba.
  leviathan: [90,50,dorian,'bell','glass','03650312','k..h..th',
    '0.24--.. 5.74--.2 3.56--.. 4--.21..','7.9b--.9 8.75--.4 2.34--.1 0----...','0.247.95 4-52.301 3.569.b7 4-32.10.'],
  roc: [124,47,minor,'flute','pulse','06530264','k.ht.ksh',
    '04.67--. 9.76.421 03.56--. 7--.4-..','b.9.78.9 7-42.03. 5-76.42. 1-0-....','047.9b97 647.2104 356.89b9 74.6.420'],
  pharaoh: [107,50,[0,1,4,5,7,8,10],'lute','reed','01030410','k.tk.ht.',
    '012-31.0 .4.5-421 012-54.2 1--.0-..','7-657.54 3231.02. 4-531.21 0----...','012.4321 0.457651 234.5787 5.42.310'],
  treant: [100,48,major,'flute','lute','03510243','k..th.t.',
    '24.5-420 3--.204. 57.9-754 2-..0-..','7--.45.7 8-754.20 3-52.401 2---0-..','024.57.9 754.2-03 357.98.7 542.310.'],
  automaton: [119,49,harmonic,'steel','bell','04050361','kht.skth',
    '0.4.2.40 .6.4.12. 0.4.7.64 .5.3.21.','7.9.6.74 .2.3.45. 4.6.3.41 .2.10-..','04.20476 14.61432 04.70497 65.43120'],
  bishop: [94,45,harmonic,'organ','reed','05430164','k...t.h.',
    '7---6-4. 5-4-2--- 3---5-6. 4----...','2-4-7-9. 8-6-5--- 4--.31.2 0----...','7-67.942 5-45.321 4-67.986 4-3-210.'],
  lichKing: [109,47,phrygian,'lute','steel','01035416','k.tk.t.h',
    '0..10.4. .6.51-.. 0..13.5. .4.31-..','6..87.4. .1.34-.. 5..41.3. .1.00-..','01.40.61 31.54.21 67.81.64 31.4.10.'],
};

// Wavetables keep the polyphonic mix inexpensive even on phones. The partials
// leave space at the top of the mix for shot cues and hostile windups.
const cycle = 2048;
function timbre(...partials:number[]) {
  return Float32Array.from({length:cycle}, (_,i) =>
    partials.reduce((v,a,n)=>v+a*Math.sin(i*2*Math.PI*(n+1)/cycle),0));
}
const waves = {
  bass:timbre(.74,.23,.11), bell:timbre(.78,.1,0,.11,0,.08),
  reed:timbre(.67,.08,.21,0,.09), flute:timbre(.87,.14,.05),
  lute:timbre(.67,.26,.13,.06), steel:timbre(.58,0,.17,.14,0,.12),
  pulse:timbre(.67,.29,.04,-.12,-.08), organ:timbre(.55,.29,0,.17,.04),
  glass:timbre(.78,0,.06,0,.13),
};
const decay:Record<Voice,number> = {bass:1, bell:3, reed:1, flute:1, lute:5, steel:4, pulse:2, organ:.6, glass:2};

export function arrangement(key:string) {
  const boss = key.endsWith('-boss');
  const song = scores[key.slice(6, boss ? -5 : undefined)];
  if (!song) return;
  const [tempo, root, scale, lead, reply, chords, beat, call, answer, fight] = song;
  const bpm = boss ? tempo+24 : tempo;
  const barLength = Math.round(sampleRate*240/bpm);
  const a = call.split(' '), b = answer.split(' '), c = fight?.split(' ') ?? a;
  const bars = boss ? [...c,...a,...b,...c] : [...a,...b,...a,...b];
  return { barLength, render(bar:number) {
    const index = bar%16, turn = index%4===3, high = index>=8;
    const chord = Number(chords[index%8]);
    const step = barLength/16;
    // Leave a tail for the last pick and its two echoes to spill over the bar line.
    const out = new Float32Array(Math.ceil(barLength+step*8));
    function play(voice:Voice, degree:number, start:number, duration:number, level:number) {
      const pitch = root + scale[(degree%7+7)%7] + 12*Math.floor(degree/7);
      const increment = cycle * 440 * 2**((pitch-69)/12)/sampleRate;
      const offset = Math.round(start*step), frames = Math.floor(duration*step);
      const wave = waves[voice], fall = decay[voice];
      const attack = sampleRate * (voice==='flute'||voice==='glass'||voice==='organ' ? .032 : .004);
      let phase=0, env=1;
      for (let i=0;i<frames;i++) {
        phase+=increment;
        const amp = level*env*Math.min(1,i/attack,(frames-i)/440);
        let value = wave[phase & (cycle-1)];
        if (voice==='glass'||voice==='bell'||voice==='steel')
          value += .22*waves.flute[(phase*(voice==='bell'?2.76:voice==='steel'?3.43:2.013)) & (cycle-1)];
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
      if(i%4===0 || (boss && i%2===0) || (i===7 && turn))
        play('bass', chord-7+(i===4? -3:0),at,boss?3.65:i===7?1.8:6.8,i===0?.22:.17);
      if(i%2===1 || boss) {
        const arp=(high?[4,2,7,4,2,0,4,2]:[0,4,2,7,4,2,0,4])[i];
        play(reply, chord+arp,at,1.89,i%2===1?.079:.044);
      }
      drum(at,boss && i%4===2?'s':boss && i===4?'k':beat[i]);
      if(boss && i%2===1)drum(at+1,turn&&i>=5?'t':'h');
    }
    if(high || boss) {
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
