import type Phaser from 'phaser';
import { WIDTH, HEIGHT, WINDOW_HEIGHT } from '../field';
import { reducedEffects } from '../preferences';

// Weighted by biome. A clear roll keeps the terrace's normal ambient motes.
const skies = [
  ['leaves', 'rain', 'sand', 'leaves'],
  ['fireflies', 'leaves', 'rain', 'fireflies'],
  ['snow', 'snow', 'stars', 'snow'],
  ['rain', 'fireflies', 'rain', 'leaves'],
  ['stars', 'fireflies', 'stars', 'snow'],
  ['sand', 'stars', 'rain', 'sand'],
] as const;

// One short pressure wave, sampled by the existing motes instead of spawning a second particle system.
export class Gust {
  x = 0; y = 0; radius = 0; strength = 0; at = -Infinity;
  start(x:number, y:number, radius:number, time:number) {
    if (time - this.at < 115) return;
    this.x=x; this.y=y; this.radius=Math.min(94, radius + 44); this.at=time;
  }
  tick(time:number) {
    const t = (time-this.at)/420;
    this.strength = t >= 0 && t < 1 ? 1.8 * Math.sin(Math.PI*t) * (1-t) : 0;
  }
  push(x:number, y:number) {
    if (!this.strength) return 0;
    const dx=x-this.x, dy=y-this.y;
    return this.strength * Math.max(0, 1 - (dx*dx + dy*dy)/(this.radius*this.radius));
  }
}

export function weather(index: number, rng: Phaser.Math.RandomDataGenerator, stage = 1, gust?: Gust) {
  const roll = skies[index][rng.between(0, 4)];
  const sky = index === 0 && stage <= 3 && roll === "sand" ? "rain" : index === 5 && stage === 3 && roll === "sand" ? "snow" : roll;
  if (!sky) return;
  const particles = Array.from({ length: sky === 'rain' ? 148 : sky === 'snow' ? 108 : 54 }, () => ({
    x: rng.between(0, WIDTH - 1),
    y: rng.between(0, HEIGHT - 1),
    speed: rng.realInRange(0.55, 1.35),
  }));
  let last = -Infinity;
  return (g: Phaser.GameObjects.Graphics, time: number) => {
    if (time - last < 32) return;
    last = time;
    g.clear();
    if (reducedEffects()) return;
    const t = time / 1000;
    const wind = Math.sin(t * 0.79 + index) + 0.35 * Math.sin(t * 2.1);
    const drift = 24 * wind;
    const density = 0.74 + 0.23 * Math.sin(t * 0.44 + index);
    const night = sky === 'stars' || sky === 'fireflies';
    const flash = sky === 'rain' ? Math.max(0, 1 - (t % 10.8) / 0.28) : 0;
    const tint = night ? 0x101444 : sky === 'sand' ? 0xe89740 : 0x789ccc;
    g.fillStyle(tint, night ? 0.27 : sky === 'leaves' ? 0 : 0.09).fillRect(0, 0, WIDTH, HEIGHT);
    if (flash) g.fillStyle(0xc4ecff, 0.15 * flash).fillRect(0, 0, WIDTH, HEIGHT);
    if (flash > 0.6) {
      const x = 90 + (Math.floor(t / 10.8) * 173) % (WIDTH - 180);
      g.lineStyle(2, 0xe5faff, flash * 0.7).beginPath().moveTo(x,0)
        .lineTo(x-16,19).lineTo(x-5,19).lineTo(x-22,WINDOW_HEIGHT).strokePath();
    }
    for (let i = 0; i < particles.length * density; i++) {
      const { x, y, speed } = particles[i];
      const u = t * speed,
        wave = Math.sin(u * 2 + i);
      if (sky === 'rain') {
        if (i < 14) {
          const h = WINDOW_HEIGHT + 12 + (y % (HEIGHT - WINDOW_HEIGHT - 24));
          const ripple = (u + i) % 1;
          g.fillStyle(0x7ec4ff, 0.21)
            .fillRect(x - 10, h, 20, 3)
            .fillRect(x - 6, h - 2, 14, 7);
          g.lineStyle(1, 0xd1ecff, 0.65 * (1 - ripple)).strokeEllipse(x, h, 16 * ripple, 5 * ripple);
        } else {
          const px = Math.floor((x + 2 * WIDTH + drift - ((72 * u) % WIDTH)) % WIDTH),
            py = Math.floor((y + 240 * u) % HEIGHT);
          g.fillStyle(0xbbe7ff, 0.46)
            .fillRect(px, py, 1, 4)
            .fillRect(px - 1, py + 4, 1, 3);
        }
      } else if (sky === 'sand') {
        let px = Math.floor((x + u * 150 + 16 * wave + drift + 2 * WIDTH) % WIDTH),
          py = Math.round(y + 5 * wave);
        if (gust?.strength) {
          const push=gust.push(px,py);
          px+=Math.round((px-gust.x)*push);
          py+=Math.round((py-gust.y)*push);
        }
        g.fillStyle(0xffce74, 0.22)
          .fillRect(px, py, Math.round(16 * speed), 2)
          .fillRect(px - 6, py + 3, 4, 1);
        if (i < 5) g.fillStyle(0xe99841, 0.055).fillEllipse(px, py, 195, 37);
      } else if (sky === 'leaves' || sky === 'snow') {
        let px = Math.floor((x + 14 * u + 10 * wave + drift + 2 * WIDTH) % WIDTH),
          py = Math.floor((y + 28 * u) % HEIGHT);
        if (gust?.strength) {
          const push = gust.push(px,py);
          px += Math.round((px-gust.x)*push);
          py += Math.round((py-gust.y)*push);
        }
        if (py > HEIGHT - 12) {
          g.fillStyle(sky === 'snow' ? 0xe5faff : 0xffbc55, 0.32).fillEllipse(px, py, 7, 2);
        } else if (sky === 'snow') {
          g.fillStyle(0xe5faff, 0.6).fillRect(px, py, 2, 2);
          if (i % 6 === 0) g.fillRect(px - 1, py, 4, 1).fillRect(px, py - 1, 1, 4);
        } else {
          g.fillStyle([0xff933a, 0xffcf59, 0xd9542f][i % 3], 0.83).fillRect(
            px,
            py,
            4,
            1 + Math.round(Math.abs(wave) * 2),
          );
          g.fillStyle(0xffde88, 0.7).fillRect(px + Math.round(2 * wave), py - 1, 2, 2);
        }
      } else if (sky === 'fireflies') {
        const px = Math.round(x + 11 * wave),
          py = Math.round(y + 7 * Math.cos(u + i)),
          light = (1 + Math.sin(u * 3 + i)) * 0.5;
        g.fillStyle(0xd9ff62, 0.13 * light)
          .fillCircle(px, py, 6)
          .fillCircle(px, py, 3);
        g.fillStyle(0xffffac, light).fillRect(px - 1, py - 1, 2, 2);
      } else {
        g.fillStyle(0xd8eaff, 0.48 + 0.4 * wave).fillRect(x, y, 1, 1);
        if (i >= 5) continue;
        const age = (t + i * 1.65) % 8.25;
        if (age > 0.85) continue;
        for (let j = 0; j < 13; j++) {
          const px = Math.round(x + 120 - age * 240 + j * 4),
            py = Math.round(5 + (y % 155) + age * 120 - j * 2);
          g.fillStyle(0xbbe5ff, (1 - j / 13) * Math.sin((age * Math.PI) / 0.85)).fillRect(px, py, j ? 4 : 3, j ? 1 : 3);
        }
      }
    }
  };
}
