import { effects } from './effects';
const RATE = 22050;

type Wave = 'square' | 'triangle' | 'noise';

type Note = {
  freq: number;
  beats: number;
  wave?: Wave;
  vol?: number;
};

function midi(n: number): number {
  return 440 * 2 ** ((n - 69) / 12);
}

function encodeWav(samples: Float32Array): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) => {
    for (let i = 0; i < text.length; i += 1) {
      view.setUint8(offset + i, text.charCodeAt(i));
    }
  };
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const clipped = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, clipped * 32767, true);
  }
  return buffer;
}

function osc(wave: Wave, phase: number): number {
  if (wave === 'noise') {
    return Math.random() * 2 - 1;
  }
  const t = phase - Math.floor(phase);
  if (wave === 'triangle') {
    return t < 0.5 ? t * 4 - 1 : 3 - t * 4;
  }
  return t < 0.5 ? 1 : -1;
}

function tone(
  freq: number,
  seconds: number,
  wave: Wave = 'square',
  vol = 0.4,
  slide = 0,
): Float32Array {
  const length = Math.max(1, Math.floor(RATE * seconds));
  const out = new Float32Array(length);
  let phase = 0;
  for (let i = 0; i < length; i += 1) {
    const t = i / length;
    const env = t < 0.04 ? t / 0.04 : (1 - t) ** 1.4;
    const f = Math.max(30, freq + slide * t);
    phase += f / RATE;
    out[i] = osc(wave, phase) * vol * env;
  }
  return out;
}

function mix(...parts: Float32Array[]): Float32Array {
  const length = Math.max(...parts.map((part) => part.length));
  const out = new Float32Array(length);
  for (const part of parts) {
    for (let i = 0; i < part.length; i += 1) {
      out[i] += part[i];
    }
  }
  return out;
}

function concat(...parts: Float32Array[]): Float32Array {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

function renderLoop(bpm: number, tracks: Note[][]): Float32Array {
  const beat = 60 / bpm;
  const beats = Math.max(...tracks.map((track) => track.reduce((sum, note) => sum + note.beats, 0)));
  const out = new Float32Array(Math.floor(RATE * beat * beats));
  for (const track of tracks) {
    let cursor = 0;
    for (const note of track) {
      if (note.freq > 0) {
        const start = Math.floor(cursor * beat * RATE);
        const samples = tone(note.freq, note.beats * beat * 0.92, note.wave ?? 'square', note.vol ?? 0.16);
        for (let i = 0; i < samples.length && start + i < out.length; i += 1) {
          out[start + i] += samples[i];
        }
      }
      cursor += note.beats;
    }
  }
  return out;
}

function melody(notes: Array<number | 0>, beats = 0.5, wave: Wave = 'square', vol = 0.14): Note[] {
  return notes.map((n) => ({ freq: n ? midi(n) : 0, beats, wave, vol: n ? vol : 0 }));
}

export function buildChipAudio(): Array<{ key: string; data: ArrayBuffer }> {
  const clips: Record<string, Float32Array> = {
    ...effects(RATE),
    step: mix(tone(155, 0.065, 'triangle', 0.16, -85), tone(100, 0.035, 'noise', 0.04)),
    phase: tone(170, 0.24, 'square', 0.19, -95),
    clear: tone(460, 0.17, 'square', 0.14, 510),
    shot: tone(880, 0.07, 'square', 0.28, -520),
    split: tone(660, 0.06, 'square', 0.22, -280),
    explode: mix(tone(140, 0.18, 'noise', 0.34, -80), tone(90, 0.16, 'square', 0.18, -40)),
    poison: concat(tone(420, 0.05, 'square', 0.2), tone(300, 0.07, 'square', 0.18, -80)),
    freeze: tone(1280, 0.1, 'square', 0.2, -700),
    bounce: tone(520, 0.05, 'square', 0.2, 260),
    pierce: tone(1480, 0.04, 'square', 0.16, -200),
    knockback: tone(180, 0.08, 'square', 0.24, -60),
    chain: concat(tone(980, 0.04, 'square', 0.2), tone(1320, 0.05, 'square', 0.18)),
    nova: tone(220, 0.16, 'square', 0.26, 640),
    blackhole: tone(360, 0.18, 'triangle', 0.24, -240),
    vampire: concat(tone(520, 0.05, 'triangle', 0.2), tone(780, 0.07, 'triangle', 0.18)),
    hurt: mix(tone(160, 0.12, 'square', 0.26, -80), tone(90, 0.1, 'noise', 0.18)),
    kill: tone(240, 0.08, 'noise', 0.2, -120),
    win: concat(tone(523, 0.1, 'square', 0.22), tone(659, 0.1, 'square', 0.22), tone(784, 0.18, 'square', 0.24)),
    lose: concat(tone(392, 0.12, 'square', 0.22), tone(311, 0.12, 'square', 0.2), tone(247, 0.2, 'square', 0.18)),
    'music-menu': renderLoop(108, [
      melody([60, 0, 64, 0, 67, 0, 64, 0, 62, 0, 65, 0, 69, 0, 65, 0], 0.5, 'square', 0.11),
      melody([48, 48, 55, 55, 50, 50, 53, 53], 1, 'triangle', 0.12),
    ]),
    'music-shop': renderLoop(96, [
      melody([65, 69, 72, 69, 64, 67, 71, 67, 62, 65, 69, 65, 60, 64, 67, 64], 0.5, 'triangle', 0.12),
      melody([41, 48, 40, 47, 38, 45, 36, 43], 1, 'square', 0.08),
    ]),
    'music-foundry': renderLoop(104, [
      melody([51, 0, 54, 0, 51, 46, 0, 49, 51, 0, 58, 54, 51, 0, 46, 0], 0.5, 'square', 0.11),
      melody([36, 36, 0, 43, 36, 36, 41, 0, 36, 36, 0, 43, 34, 34, 41, 43], 0.5, 'triangle', 0.15),
      melody([1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1], 0.5, 'noise', 0.07),
    ]),
    'music-foundry-boss': renderLoop(118, [
      melody([51, 54, 58, 54, 51, 46, 49, 46, 51, 54, 61, 58, 54, 51, 49, 46], 0.25, 'square', 0.12),
      melody([36, 36, 43, 36, 36, 36, 41, 36, 34, 34, 41, 34, 36, 43, 41, 36], 0.25, 'triangle', 0.16),
      melody([1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1], 0.25, 'noise', 0.08),
    ]),
    'music-hive': renderLoop(112, [
      melody([
        69, 73, 76, 73, 78, 76, 73, 71, 69, 71, 73, 76, 73, 71, 69, 0,
        76, 78, 81, 78, 76, 73, 71, 69, 73, 76, 78, 81, 83, 81, 78, 76,
        81, 0, 85, 0, 81, 78, 76, 0, 78, 76, 73, 76, 78, 81, 78, 73,
        69, 73, 76, 78, 76, 73, 71, 69, 73, 0, 76, 78, 81, 0, 78, 69,
      ], 0.5, 'square', 0.1),
      melody([
        45, 52, 45, 52, 47, 54, 45, 52, 45, 52, 45, 52, 43, 50, 45, 52,
        45, 52, 47, 54, 45, 52, 47, 54, 43, 50, 45, 52, 47, 54, 45, 52,
        45, 52, 45, 52, 47, 54, 45, 52, 43, 50, 45, 52, 47, 54, 43, 50,
        45, 52, 47, 54, 45, 52, 43, 50, 45, 52, 47, 54, 45, 52, 45, 45,
      ], 0.5, 'triangle', 0.12),
      melody([
        0, 85, 0, 0, 0, 81, 0, 88, 0, 0, 85, 0, 0, 0, 81, 0,
        0, 85, 0, 88, 0, 0, 81, 0, 0, 0, 85, 0, 81, 0, 0, 85,
      ], 1, 'triangle', 0.07),
      melody([
        1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1,
        1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0,
        1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0,
        1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1, 0, 1,
      ], 0.5, 'noise', 0.04),
    ]),
    'music-hive-boss': renderLoop(124, [
      melody([
        72, 76, 78, 76, 81, 78, 76, 73, 72, 73, 76, 78, 76, 73, 72, 69,
        78, 81, 83, 81, 78, 76, 73, 76, 78, 81, 85, 81, 78, 76, 73, 72,
        81, 0, 85, 83, 81, 78, 76, 0, 78, 81, 78, 76, 73, 76, 78, 81,
        72, 76, 78, 81, 78, 76, 73, 72, 76, 78, 81, 85, 81, 78, 76, 72,
      ], 0.5, 'square', 0.11),
      melody([
        48, 48, 55, 48, 50, 50, 57, 50, 48, 48, 55, 48, 46, 53, 50, 57,
        48, 55, 48, 55, 50, 57, 48, 55, 46, 53, 48, 55, 50, 57, 48, 55,
        48, 48, 55, 48, 50, 57, 48, 55, 46, 53, 48, 55, 50, 57, 46, 53,
        48, 55, 50, 57, 48, 55, 46, 53, 48, 55, 50, 57, 48, 55, 48, 48,
      ], 0.5, 'triangle', 0.13),
      melody([
        0, 88, 0, 85, 0, 0, 81, 0, 0, 85, 0, 88, 0, 0, 85, 0,
        0, 88, 0, 0, 85, 0, 81, 0, 0, 0, 88, 0, 85, 0, 81, 85,
      ], 1, 'triangle', 0.075),
      melody([
        1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0,
        1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1,
        1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1,
        1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1,
      ], 0.5, 'noise', 0.045),
    ]),
    'music-citadel': renderLoop(80, [
      melody([76, 0, 79, 0, 83, 0, 79, 0, 74, 0, 78, 0, 81, 0, 78, 76], 0.5, 'triangle', 0.12),
      melody([52, 0, 59, 0, 50, 0, 57, 0, 48, 0, 55, 0, 52, 0, 59, 0], 0.5, 'triangle', 0.1),
    ]),
    'music-citadel-boss': renderLoop(92, [
      melody([76, 79, 83, 79, 81, 84, 83, 79, 74, 78, 81, 78, 76, 79, 83, 86], 0.5, 'triangle', 0.12),
      melody([52, 59, 52, 59, 50, 57, 50, 57, 48, 55, 48, 55, 52, 59, 55, 59], 0.5, 'square', 0.07),
    ]),
    'music-marsh': renderLoop(110, [
      melody([62, 0, 65, 67, 0, 65, 62, 0, 60, 62, 0, 67, 65, 0, 62, 60], 0.25, 'square', 0.11),
      melody([38, 0, 38, 45, 0, 38, 41, 0, 36, 0, 36, 43, 0, 41, 38, 0], 0.25, 'triangle', 0.13),
      melody([1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 1, 0], 0.25, 'noise', 0.055),
    ]),
    'music-marsh-boss': renderLoop(124, [
      melody([62, 65, 67, 65, 70, 67, 65, 62, 60, 62, 65, 67, 70, 67, 65, 62], 0.25, 'square', 0.12),
      melody([38, 38, 45, 38, 41, 38, 45, 41, 36, 36, 43, 36, 41, 38, 36, 38], 0.25, 'triangle', 0.14),
      melody([1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0], 0.25, 'noise', 0.06),
    ]),
    'music-rift': renderLoop(68, [
      melody([58, 0, 0, 61, 0, 57, 0, 0, 56, 0, 59, 0, 0, 54, 0, 58], 0.5, 'triangle', 0.11),
      melody([34, 34, 34, 34, 33, 33, 33, 33, 32, 32, 32, 32, 33, 33, 34, 34], 0.5, 'square', 0.07),
      melody([0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 1, 0], 0.5, 'noise', 0.035),
    ]),
    'music-rift-boss': renderLoop(78, [
      melody([58, 61, 0, 57, 56, 0, 59, 54, 58, 0, 61, 57, 56, 54, 0, 58], 0.5, 'triangle', 0.12),
      melody([34, 34, 41, 34, 33, 33, 40, 33, 32, 32, 39, 32, 33, 33, 40, 34], 0.5, 'square', 0.08),
      melody([1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1], 0.5, 'noise', 0.04),
    ]),
    'music-sanctum': renderLoop(96, [
      melody([
        60, 0, 67, 0, 72, 70, 68, 67, 63, 0, 67, 0, 70, 68, 67, 63,
        60, 63, 67, 72, 71, 67, 66, 60, 55, 60, 63, 67, 66, 63, 60, 55,
        72, 0, 75, 0, 79, 75, 72, 70, 68, 67, 63, 60, 58, 60, 63, 67,
        60, 0, 66, 0, 67, 0, 63, 60, 55, 58, 60, 63, 60, 58, 55, 48,
      ], 0.5, 'square', 0.12),
      melody([
        36, 36, 43, 36, 32, 32, 39, 32, 31, 31, 38, 31, 36, 43, 42, 36,
        36, 36, 43, 36, 34, 34, 41, 34, 32, 32, 39, 32, 31, 31, 30, 31,
      ], 1, 'triangle', 0.16),
      melody([48, 55, 51, 54, 48, 55, 47, 48, 48, 51, 54, 55, 51, 47, 46, 48], 2, 'triangle', 0.08),
      melody([
        1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 0, 1, 1,
        1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1,
        1, 0, 1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1,
        1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 1, 0,
      ], 0.5, 'noise', 0.055),
    ]),
    'music-sanctum-boss': renderLoop(108, [
      melody([
        60, 63, 67, 72, 70, 67, 66, 63, 60, 0, 66, 67, 72, 70, 68, 67,
        63, 67, 70, 75, 72, 70, 67, 63, 60, 63, 66, 67, 63, 60, 58, 55,
        72, 75, 79, 75, 72, 70, 68, 67, 66, 67, 70, 72, 70, 67, 63, 60,
        67, 0, 66, 0, 63, 60, 58, 55, 60, 63, 67, 66, 63, 60, 55, 48,
      ], 0.5, 'square', 0.13),
      melody([
        36, 36, 43, 36, 36, 42, 43, 36, 32, 32, 39, 32, 31, 31, 38, 30,
        36, 43, 36, 42, 34, 41, 34, 40, 32, 39, 31, 38, 30, 31, 36, 36,
      ], 1, 'triangle', 0.17),
      melody([48, 51, 54, 55, 48, 54, 47, 48, 51, 54, 55, 58, 54, 51, 47, 48], 2, 'triangle', 0.09),
      melody([
        1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1,
        1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1,
        1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1,
        1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0,
      ], 0.5, 'noise', 0.06),
    ]),
  };

  // Short environmental loops use a low-pass noise bed, periodic mechanical
  // transients and two moving resonances. The envelope joins at zero.
  const ambiences = [
    ['leviathan',77,1,6],['roc',132,5,3],['pharaoh',160,3,8],['treant',62,2,13],
    ['automaton',86,16,5],['bishop',190,4,9],['lichKing',105,7,14],
  ] as const;
  for(const [id,base,pulses,cycles] of ambiences) for (const boss of [false,true]){
    const data=new Float32Array(RATE*6);
    let low=0,state=base;
    for(let i=0;i<data.length;i++){
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      low=.93*low+.07*(state/2147483648-1);
      const t=i/RATE, u=t/6, wave=u*Math.PI*2;
      const beat=u*(pulses+(boss?4:0))%1;
      const accent=Math.exp(-beat*(id==='automaton'?34:9));
      const swell=.58+.31*Math.sin(wave*cycles+Math.sin(wave));
      const air=low*(id==='roc'||id==='leviathan'?.67:.38)*swell;
      const ring=Math.sin(base*2*Math.PI*t+Math.sin(wave*cycles)*3);
      const echo=Math.sin((base*(id==='pharaoh'?2.54:1.5))*2*Math.PI*t+Math.cos(wave*4));
      data[i]=Math.min(1,30*u,30*(1-u))*(air+.1*ring*swell+accent*(.13*echo+(boss?.37:.12)*low));
    }
    clips['music-'+id+(boss?'-boss':'')]=data;
  }
  return Object.entries(clips).map(([key, samples]) => ({ key, data: encodeWav(samples) }));
}
