import Phaser from 'phaser';

// Draw the title landscape once at the game's native pixel resolution.
export function skyline(scene: Phaser.Scene) {
  if (!scene.textures.exists('skyline')) {
    const texture = scene.textures.createCanvas('skyline', 480, 270)!;
    const ctx = texture.context;
    const rect = (color: string, x: number, y: number, w: number, h: number) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), w, h);
    };
    const ink = '#110f25';
    const gradient = ctx.createLinearGradient(50, 0, 125, 185);
    ['#181430', '#473368', '#a44e7a', '#ff8361', '#ffcc78'].forEach((c, i) =>
      gradient.addColorStop(i / 4, c),
    );
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 480, 270);
    const rng = new Phaser.Math.RandomDataGenerator(['sunset']);
    const rand = (a: number, b: number) => rng.between(a, b);
    for (let i = 0; i < 150; i++) {
      const x = rand(0, 480),
        y = rand(0, 105);
      rect('#ffddb2', x, y, 1, 1);
      if (i % 12 === 0) {
        rect('#fff1ce', x - 1, y, 3, 1);
        rect('#fff1ce', x, y - 2, 1, 5);
      }
    }
    for (let y = -65; y <= 65; y++) {
      const r = Math.round(Math.sqrt(65 * 65 - y * y));
      if (y < 16 || y % 7 !== 0) rect(y < 10 ? '#ffedac' : '#ffd57e', 357 - r, 112 + y, 2 * r, 1);
    }
    for (let i = 0; i < 25; i++) {
      const x = rand(0, 480),
        y = rand(69, 162);
      rect('#ffb67e', x, y, rand(15, 65), 1);
      rect('#ffb67e', x + 9, y - 2, rand(6, 23), 2);
    }
    ['#985174', '#623862', '#392958'].forEach((c, i) => {
      for (let x = 0; x < 480; x += 2) {
        const y = 160 + i * 21 + 16 * Math.sin(x / 36 + i) + 8 * Math.sin(x / 11) + rand(-2, 2);
        rect(c, x, y, 2, 120);
      }
    });
    // Stepped battlements, masonry, windows and a pennant.
    function tower(x: number, y: number, w: number, levels: number) {
      rect(ink, x - w / 2, y, w, 240 - y);
      rect('#322343', x - w / 2, y, Math.floor(w * 0.6), 240 - y);
      for (let i = 0; i < levels; i++) {
        const top = y + i * 29;
        rect(ink, x - w / 2 - 4, top, w + 8, 6);
        rect('#804059', x - w / 2 - 4, top, w + 5, 1);
        for (let j = 0; j < 10; j++) rect('#493051', x - w / 2 + rand(0, w / 2 - 4), top + rand(7, 25), 4, 2);
        for (let j = -1; j <= 1; j++) {
          rect(ink, x + j * 9 - 2, top + 11, 5, 10);
          rect(j === 1 ? '#f77848' : '#ffcf66', x + j * 9 - 1, top + 12, 2, 7);
        }
      }
      for (let j = 0; j < w + 6; j += 8) rect(ink, x - w / 2 - 4 + j, y - 6, 5, 7);
    }
    tower(316, 129, 28, 3);
    tower(398, 108, 28, 4);
    tower(357, 52, 46, 6);
    rect(ink, 356, 15, 2, 37);
    for (let i = 0; i < 33; i++)
      rect('#f8474d', 358 + i, 17 + 2 * Math.sin(i / 5), 1, 12 - Math.floor(i / 4));
    for (let x = 0; x < 480; x++) {
      const y = 229 - 31 * Math.exp(-(((x - 358) / 65) ** 2)) + 5 * Math.sin(x / 18) + rand(-2, 2);
      rect(ink, x, y, 1, 90);
      if (x % 5 === 0) rect('#33213d', x, y + rand(4, 16), rand(2, 8), 2);
    }
    for (const x of [4, 22, 45, 245, 258, 426, 442, 465, 479]) {
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 16; j++)
          rect(
            ink,
            x - Math.floor(j * 0.75),
            169 + 14 * Math.sin(x) + i * 12 + j,
            1 + 2 * Math.floor(j * 0.75),
            6,
          );
    }
    const shade = ctx.createLinearGradient(0, 0, 290, 0);
    shade.addColorStop(0, '#110f25fa');
    shade.addColorStop(0.68, '#19122ace');
    shade.addColorStop(1, '#19122a00');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 290, 270);
    texture.refresh();
  }
  scene.add.image(240, 135, 'skyline');
}
