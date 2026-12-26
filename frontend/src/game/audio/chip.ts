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
    shot: tone(880, 0.07, 'square', 0.28, -520),
    split: tone(660, 0.06, 'square', 0.22, -280),
    explode: mix(tone(140, 0.18, 'noise', 0.34, -80), tone(90, 0.16, 'square', 0.18, -40)),
    poison: concat(tone(420, 0.05, 'square', 0.2), tone(300, 0.07, 'square', 0.18, -80)),
    freeze: tone(1280, 0.1, 'square', 0.2, -700),
    bounce: tone(520, 0.05, 'square', 0.2, 260),
    pierce: tone(1480, 0.04, 'square', 0.16, -200),
    knockback: tone(180, 0.08, 'square', 0.24, -60),
    homing: tone(740, 0.08, 'triangle', 0.2, 180),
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
    'music-combat': renderLoop(132, [
      melody([69, 72, 76, 72, 67, 71, 74, 71, 65, 69, 72, 69, 64, 67, 71, 74], 0.25, 'square', 0.12),
      melody([45, 45, 45, 52, 43, 43, 43, 50, 41, 41, 41, 48, 40, 40, 47, 47], 0.25, 'triangle', 0.13),
      melody([0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], 0.25, 'noise', 0.05),
    ]),
    'music-boss': renderLoop(144, [
      melody([64, 67, 70, 67, 63, 66, 69, 66, 62, 65, 68, 65, 61, 64, 67, 70], 0.25, 'square', 0.13),
      melody([40, 40, 47, 40, 39, 39, 46, 39, 38, 38, 45, 38, 37, 37, 44, 43], 0.25, 'triangle', 0.14),
      melody([1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1], 0.25, 'noise', 0.06),
    ]),
  };

  return Object.entries(clips).map(([key, samples]) => ({ key, data: encodeWav(samples) }));
}
