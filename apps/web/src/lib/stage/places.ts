import { dice, disc, fade, glow, line, mix, rect, ring, STAGE_H, STAGE_W, stamp, type Ctx } from './pixels'; // prettier-ignore
import { floor, HORIZON, skyline, still, type Scene } from './set';

/** Places away from the night out: a pub, a flat, a beach, a campsite, a field and a big arena. */

/** Flames that lick upwards from a point. */
function fire(c: Ctx, ms: number, x: number, y: number, size: number): void {
  const colours = ['#d8381c', '#f0702c', '#ffb43c', '#fff0a0'];
  colours.forEach((colour, layer) => {
    const share = 1 - layer * 0.24;
    for (let i = -2; i <= 2; i++) {
      const lick = 0.7 + 0.3 * Math.sin(ms / 90 + i * 2.1 + layer);
      const tall = size * share * lick * (1 - Math.abs(i) * 0.22);
      const wide = Math.max(1, size * 0.28 * share);
      for (let k = 0; k < tall; k++) {
        const w = wide * (1 - k / tall) + 1;
        const sway = Math.sin(ms / 130 + k / 3 + i) * (k / size) * 2;
        rect(c, colour, x + i * size * 0.2 * share + sway - w / 2, y - k, w, 1);
      }
    }
  });
}

export function pub(bottom: number): Scene {
  const back = still((c) => {
    fade(c, ['#4a2430', '#6a3438', '#7c4038'], 0, 0, STAGE_W, HORIZON);
    // Striped wallpaper above dark panelling.
    for (let x = 0; x < STAGE_W; x += 10) rect(c, '#5c2c36', x, 0, 4, 90);
    rect(c, '#2c1620', 0, 0, STAGE_W, 7);
    for (let x = 20; x < STAGE_W; x += 50) rect(c, '#2c1620', x, 0, 8, 14);
    rect(c, '#3c2020', 0, 90, STAGE_W, 38);
    rect(c, '#8a5434', 0, 89, STAGE_W, 2);
    for (let x = 2; x < STAGE_W; x += 20) {
      rect(c, '#54302a', x, 95, 16, 29);
      rect(c, '#2c1620', x + 2, 97, 12, 25);
      rect(c, '#482824', x + 3, 98, 11, 24);
    }
    // A window on the night, with leaded panes.
    rect(c, '#2c1620', 8, 46, 42, 42);
    fade(c, ['#16204a', '#2c3c74', '#5a5a8c'], 11, 49, 36, 36);
    disc(c, '#fff4c8', 38, 57, 4);
    for (let k = -3; k < 9; k++) {
      for (let i = 0; i < 36; i++) {
        const y = 49 + ((i + k * 9 + 90) % 36);
        rect(c, '#2c1620', 11 + i, y, 1, 1);
        rect(c, '#2c1620', 46 - i, y, 1, 1);
      }
    }
    rect(c, '#8a5434', 6, 87, 46, 3);
    // Shelves of bottles behind the bar, and a mirror to double them.
    rect(c, '#2c1620', 66, 44, 104, 60);
    fade(c, ['#6a5a70', '#8c7480', '#a88a80'], 69, 47, 98, 54);
    const roll = dice(41);
    for (const y of [64, 82, 100]) {
      for (let x = 71; x < 164; x += 6) {
        const tall = 8 + Math.floor(roll() * 5);
        const colour = ['#3f8a5c', '#c05a34', '#e0b048', '#7a3a8a', '#d8e4e8', '#8a2c3c'][
          Math.floor(roll() * 6)
        ];
        rect(c, colour, x, y - tall + 3, 4, tall - 3);
        rect(c, colour, x + 1, y - tall, 2, 4);
        rect(c, mix(colour, '#ffffff', 0.6), x, y - tall + 4, 1, tall - 6);
        rect(c, '#f4e8c8', x + 1, y - 5, 3, 2);
      }
      rect(c, '#5c3424', 68, y, 100, 2);
      rect(c, '#a86c40', 68, y, 100, 1);
    }
    // A dartboard and some old frames.
    disc(c, '#1c1018', 192, 60, 13);
    disc(c, '#e8d8b0', 192, 60, 11);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      line(
        c,
        '#1c1018',
        { x: 192, y: 60 },
        { x: 192 + Math.cos(a) * 10, y: 60 + Math.sin(a) * 10 },
      );
    }
    ring(c, '#c03838', 192, 60, 10, 1);
    ring(c, '#3f8a5c', 192, 60, 6, 1);
    disc(c, '#c03838', 192, 60, 2);
    line(c, '#f4f0d8', { x: 195, y: 57 }, { x: 201, y: 53 });
    for (const [x, y, w, h, colour] of [
      [212, 46, 20, 15, '#5a8a7a'],
      [214, 66, 16, 19, '#a87848'],
      [54, 52, 9, 12, '#7a8ab0'],
    ] as const) {
      rect(c, '#c89848', x, y, w, h);
      rect(c, colour, x + 2, y + 2, w - 4, h - 4);
      rect(c, mix(colour, '#ffffff', 0.4), x + 3, y + 3, (w - 4) / 2, 1);
    }
    // The fireplace.
    rect(c, '#6c4840', 182, 92, 54, 36);
    for (let y = 94; y < 128; y += 5) {
      for (let x = 183 + (y % 2) * 4; x < 234; x += 9) rect(c, '#8a5c4c', x, y, 7, 3);
    }
    rect(c, '#3c2020', 178, 88, 62, 5);
    rect(c, '#a86c40', 178, 88, 62, 1);
    rect(c, '#140a10', 194, 102, 30, 26);
    rect(c, '#e0b048', 186, 81, 5, 7);
    rect(c, '#d8e4e8', 226, 80, 4, 8);
    // The bar itself.
    rect(c, '#4c2820', 60, 108, 116, 20);
    for (let x = 64; x < 172; x += 18) {
      rect(c, '#643828', x, 112, 14, 14);
      rect(c, '#3c2020', x + 2, 114, 10, 10);
    }
    rect(c, '#b87844', 57, 104, 122, 4);
    rect(c, '#e8b070', 57, 104, 122, 1);
    // Pumps, and a rail for your feet.
    for (const [x, colour] of [
      [96, '#c03838'],
      [110, '#3f8a5c'],
      [124, '#3a5ca8'],
    ] as const) {
      rect(c, '#1c1018', x, 92, 3, 12);
      rect(c, colour, x - 2, 88, 7, 7);
      rect(c, '#ffffff', x - 1, 89, 2, 1);
      rect(c, '#c8c8d8', x + 3, 98, 4, 2);
    }
    rect(c, '#e0b048', 60, 126, 116, 1);
    floor(c, ['#6c4030', '#54302a', '#402424'], '#381e20', 11, bottom);
  });
  const lamps = [48, 88, 150, 206];
  return {
    light: '#ffb45c',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      const flicker = 0.42 + 0.1 * Math.sin(ms / 110) + 0.06 * Math.sin(ms / 47);
      glow(c, '#ff8a3c', 209, 118, 42, flicker);
      fire(c, ms, 209, 127, 18);
      rect(c, '#3c2020', 198, 126, 22, 3);
      for (const [i, x] of lamps.entries()) {
        const sway = Math.sin(ms / 1500 + i) * 1.4;
        line(c, '#1c1018', { x, y: 0 }, { x: x + sway, y: 26 });
        for (let k = 0; k < 7; k++) rect(c, '#2f7a56', x + sway - 3 - k, 26 + k, 7 + k * 2, 1);
        rect(c, '#fff4c0', x + sway - 6, 33, 13, 2);
        glow(c, '#ffc860', x + sway, 38, 26, 0.38);
      }
      // Somebody's pint, settling.
      rect(c, '#f0a030', 142, 95, 6, 9);
      rect(c, '#fff8e0', 142, 93, 6, 3);
      for (let k = 0; k < 3; k++) {
        rect(c, '#ffd880', 143 + ((k * 2) % 5), 103 - (((ms / 160 + k * 3) % 7) | 0), 1, 1);
      }
      // Firelight on the boards.
      c.globalAlpha = 0.16 + 0.05 * Math.sin(ms / 110);
      for (let y = HORIZON; y < bottom; y += 2) {
        const wide = 22 + (y - HORIZON) * 1.1;
        rect(c, '#ff9a4c', 209 - wide, y, wide * 2, 1);
      }
      c.globalAlpha = 1;
    },
    front(c, ms) {
      // Dust in the lamplight.
      const roll = dice(77);
      for (let i = 0; i < 18; i++) {
        const x = (roll() * STAGE_W + Math.sin(ms / 1800 + i) * 9 + STAGE_W) % STAGE_W;
        const y = (roll() * 150 + ms / 190) % 160;
        if (Math.sin(ms / 700 + i * 2) > 0.2) rect(c, '#ffe0a0', x, y, 1, 1);
      }
    },
  };
}

export function flat(bottom: number): Scene {
  let lit: { x: number; y: number; colour: string }[] = [];
  const back = still((c) => {
    fade(c, ['#3a3568', '#4c4480', '#5c5090'], 0, 0, STAGE_W, HORIZON);
    for (let x = 6; x < STAGE_W; x += 14) {
      for (let y = 8 + (x % 4) * 2; y < 120; y += 14) rect(c, '#544a8a', x, y, 2, 2);
    }
    rect(c, '#2a2650', 0, 120, STAGE_W, 8);
    rect(c, '#766cb0', 0, 120, STAGE_W, 1);
    // A big window over the town.
    rect(c, '#e8dcd0', 76, 30, 92, 64);
    fade(c, ['#0c1234', '#1c2a5c', '#3c4c88', '#7a6a9c'], 80, 34, 84, 56);
    c.save();
    c.beginPath();
    c.rect(80, 34, 84, 56);
    c.clip();
    const roll = dice(8);
    for (let i = 0; i < 22; i++) rect(c, '#dce4ff', 80 + roll() * 84, 34 + roll() * 30, 1, 1);
    disc(c, '#fff4d0', 146, 48, 8);
    disc(c, '#e8d8a8', 143, 46, 2);
    disc(c, '#e8d8a8', 149, 51, 1.5);
    lit =
      skyline(c, 15, { base: 92, low: 10, high: 32, colour: '#1a2048', edge: '#2c3668', lit: ['#ffd878', '#ff9e6c', '#8ad8ff'] }) // prettier-ignore
        .filter((w) => w.x > 80 && w.x < 162);
    c.restore();
    rect(c, '#e8dcd0', 121, 34, 2, 56);
    rect(c, '#e8dcd0', 80, 60, 84, 2);
    rect(c, '#c8b8b0', 72, 93, 100, 4);
    // Curtains.
    rect(c, '#c89848', 62, 25, 120, 2);
    for (const [x, way] of [
      [64, 1],
      [180, -1],
    ]) {
      for (let k = 0; k < 16; k++) {
        const colour = k % 4 < 2 ? '#d8607c' : '#b84468';
        rect(c, colour, x + way * k - (way < 0 ? 1 : 0), 27, 1, 72 - Math.round(k * 0.6));
      }
    }
    // Bookshelves.
    rect(c, '#6c4434', 6, 40, 44, 88);
    for (const y of [42, 63, 84, 105]) {
      rect(c, '#2c1c30', 9, y, 38, 18);
      let x = 10;
      while (x < 42) {
        const w = 2 + Math.floor(roll() * 3);
        const h = 10 + Math.floor(roll() * 6);
        const colour = ['#e0604c', '#f0b848', '#58a8c0', '#78b868', '#e898b0', '#e8e0d0'][
          Math.floor(roll() * 6)
        ];
        rect(c, colour, x, y + 18 - h, w, h);
        rect(c, mix(colour, '#000000', 0.3), x + w - 1, y + 18 - h, 1, h);
        x += w + (roll() > 0.85 ? 4 : 0);
      }
    }
    // Fairy-light photos on a string.
    for (let i = 0; i < 4; i++) {
      rect(c, '#f8f4e8', 188 + i * 12, 44 + (i % 2) * 3, 9, 11);
      rect(
        c,
        ['#7ab0e0', '#e8a060', '#90c878', '#d880b0'][i],
        189 + i * 12,
        45 + (i % 2) * 3,
        7,
        7,
      );
    }
    // The sofa everyone wants.
    for (const [colour, y, h, x, w] of [
      ['#2c5c70', 90, 38, 80, 84],
      ['#3c8094', 92, 20, 83, 78],
      ['#2c5c70', 110, 18, 70, 104],
      ['#4c9cac', 108, 12, 86, 35],
      ['#4c9cac', 108, 12, 123, 35],
      ['#3c8094', 100, 26, 71, 13],
      ['#3c8094', 100, 26, 160, 13],
    ] as const) {
      rect(c, colour, x, y, w, h);
      rect(c, mix(colour, '#ffffff', 0.25), x + 1, y, w - 2, 1);
    }
    rect(c, '#f0b848', 90, 97, 13, 12);
    rect(c, '#ffd878', 91, 98, 11, 1);
    rect(c, '#e0604c', 142, 98, 12, 11);
    rect(c, '#2a1c30', 74, 127, 4, 4);
    rect(c, '#2a1c30', 166, 127, 4, 4);
    // A plant that's doing well, considering.
    rect(c, '#e8e0d0', 55, 114, 12, 14);
    rect(c, '#c8b8b0', 55, 114, 12, 2);
    for (let i = 0; i < 13; i++) {
      const tip = { x: 61 + (roll() - 0.5) * 24, y: 88 + roll() * 18 };
      line(c, i % 2 ? '#3f8a5c' : '#5cb070', { x: 61, y: 114 }, tip, i % 3 ? 1 : 2);
    }
    // The telly.
    rect(c, '#54342c', 186, 112, 50, 16);
    rect(c, '#84543c', 186, 112, 50, 2);
    rect(c, '#100c1c', 190, 78, 42, 30);
    rect(c, '#100c1c', 206, 108, 10, 4);
    floor(c, ['#a8744c', '#8a5c40', '#6c4434'], '#7a5038', 10, bottom);
    // A rug.
    for (let y = 0; y < 34; y++) {
      const half = 62 * Math.sqrt(1 - ((y - 17) / 17.5) ** 2);
      const edge = y < 3 || y > 30;
      rect(c, edge ? '#f0e0c8' : y % 8 < 4 ? '#c04c64' : '#d8687c', 120 - half, 144 + y, half * 2, 1); // prettier-ignore
      rect(c, '#f0e0c8', 120 - half, 144 + y, 3, 1);
      rect(c, '#f0e0c8', 117 + half, 144 + y, 3, 1);
    }
  });
  return {
    light: '#ffc890',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      lit.forEach((w, i) => {
        if (Math.sin(ms / 1100 + i * 2) > 0.4) rect(c, '#1a2048', w.x, w.y, 2, 2);
      });
      // Whatever's on, it's colourful.
      const show = Math.floor(ms / 1700) % 4;
      const [a, b] = [
        ['#5cc0e8', '#f0e0a0'],
        ['#e87898', '#483070'],
        ['#78c878', '#f8f0d0'],
        ['#f0a048', '#a03c58'],
      ][show];
      rect(c, a, 192, 80, 38, 26);
      rect(c, b, 192, 98, 38, 8);
      disc(c, b, 204 + ((ms / 90) % 16), 90, 4);
      glow(c, a, 211, 96, 34, 0.28);
      // A standing lamp.
      rect(c, '#2a1c30', 178, 76, 2, 52);
      rect(c, '#2a1c30', 173, 127, 12, 2);
      for (let k = 0; k < 12; k++) rect(c, '#ffdc90', 175 - k / 2, 64 + k, 8 + k, 1);
      glow(c, '#ffd080', 179, 74, 40, 0.42 + 0.02 * Math.sin(ms / 900));
      // Fairy lights.
      for (let i = 0; i < 12; i++) {
        const x = 186 + i * 5;
        const y = 40 + Math.sin(i * 1.05) * 3;
        const on = Math.sin(ms / 500 + i * 1.9) > -0.3;
        rect(c, on ? ['#ffe28a', '#ff9ea8', '#8fe0ff'][i % 3] : '#6a6098', x, y, 2, 2);
      }
    },
  };
}

export function beach(bottom: number): Scene {
  const sky = still((c) => {
    fade(c, ['#38a0e8', '#64bcf4', '#98dcfc', '#d4f4fc', '#fff4d8'], 0, 0, STAGE_W, 98);
    disc(c, '#fff8d8', 60, 58, 15);
    disc(c, '#ffffff', 60, 58, 11);
  });
  const clouds = still((c) => {
    const roll = dice(23);
    for (let i = 0; i < 6; i++) {
      const x = roll() * STAGE_W;
      const y = 50 + i * 6;
      const w = 24 + roll() * 34;
      for (const dx of [0, -STAGE_W]) {
        rect(c, '#ffffff', x + dx, y, w, 3);
        rect(c, '#ffffff', x + dx + 5, y - 3, w * 0.5, 3);
        rect(c, '#c8e8f8', x + dx + 2, y + 3, w - 4, 1);
      }
    }
  });
  const land = still((c) => {
    // A pier, a long way off.
    rect(c, '#5c6c94', 134, 86, 106, 3);
    for (let x = 138; x < STAGE_W; x += 8) rect(c, '#5c6c94', x, 89, 1, 11);
    rect(c, '#6c7ca4', 186, 72, 42, 14);
    for (let k = 0; k < 9; k++) rect(c, '#e06858', 190 + k * 2, 71 - k, 34 - k * 4, 1);
    for (let x = 189; x < 226; x += 5) rect(c, '#ffe8a0', x, 77, 3, 5);
    ring(c, '#e8ecf8', 158, 70, 13, 1);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI;
      line(c, '#e8ecf8', { x: 158 - Math.cos(a) * 13, y: 70 - Math.sin(a) * 13 }, { x: 158 + Math.cos(a) * 13, y: 70 + Math.sin(a) * 13 }); // prettier-ignore
    }
    fade(c, ['#f8e4a8', '#f4d48c', '#e8bc70'], 0, HORIZON - 4, STAGE_W, bottom - HORIZON + 4);
    // Beach huts.
    [
      ['#e8604c', '#f8f4e8'],
      ['#4c9cd8', '#f8f4e8'],
      ['#f0b83c', '#f8f4e8'],
      ['#58b088', '#f8f4e8'],
    ].forEach(([wall, trim], i) => {
      const x = 4 + i * 25;
      for (let k = 0; k < 22; k++) rect(c, k % 4 < 2 ? wall : trim, x + k, 94, 1, 34);
      for (let k = 0; k < 11; k++) rect(c, wall, x + 11 - k, 83 + k, k * 2, 1);
      for (let k = 0; k <= 12; k++) {
        rect(c, trim, x + 11 - k, 82 + k, 2, 1);
        rect(c, trim, x + 9 + k, 82 + k, 2, 1);
      }
      rect(c, trim, x + 6, 104, 10, 24);
      rect(c, mix(wall, '#000000', 0.2), x + 7, 105, 8, 23);
      rect(c, '#ffe8a0', x + 13, 116, 1, 2);
    });
    const roll = dice(52);
    for (let i = 0; i < 170; i++) {
      const y = HORIZON + roll() * (bottom - HORIZON);
      rect(c, roll() > 0.5 ? '#fff4cc' : '#d0a058', roll() * STAGE_W, y, 1 + roll() * 2, 1);
    }
    for (const [x, y] of [
      [30, 178],
      [196, 186],
      [130, 142],
    ]) {
      disc(c, '#f8b0a0', x, y, 3, 0.8);
      rect(c, '#e88878', x - 1, y - 2, 1, 4);
      rect(c, '#e88878', x + 1, y - 2, 1, 4);
    }
    // A deckchair and a parasol.
    line(c, '#8a5c3c', { x: 207, y: 128 }, { x: 226, y: 108 }, 2);
    line(c, '#8a5c3c', { x: 224, y: 129 }, { x: 210, y: 112 }, 2);
    for (let k = 0; k < 15; k++) rect(c, k % 4 < 2 ? '#4c9cd8' : '#f8f4e8', 210 + k, 124 - k, 5, 3);
    rect(c, '#e8e0d0', 196, 84, 2, 46);
    for (let k = 0; k < 13; k++) {
      const half = 4 + k * 1.7;
      for (let x = -half; x < half; x++) {
        const stripe = Math.floor(((x / half + 1) / 2) * 6) % 2;
        rect(c, stripe ? '#e8604c' : '#fff8e8', 197 + x, 78 + k, 1, 1);
      }
    }
  });
  const gull = ['a...a', '.a.a.', '..a..'];
  return {
    light: '#fff0c0',
    draw(c, ms) {
      c.drawImage(sky, 0, 0);
      const drift = Math.floor((ms / 230) % STAGE_W);
      c.drawImage(clouds, drift, 0);
      c.drawImage(clouds, drift - STAGE_W, 0);
      fade(c, ['#58b8d8', '#3c98c8', '#58c0c8', '#98e4d8'], 0, 98, STAGE_W, 28);
      const roll = dice(3);
      for (let i = 0; i < 70; i++) {
        const y = 99 + roll() * 22;
        const x = (roll() * STAGE_W + ms / 400) % STAGE_W;
        const near = Math.abs(x - 60) < 26;
        if (Math.sin(ms / 420 + i * 1.9) > (near ? -0.2 : 0.5)) {
          rect(c, near ? '#fffbe0' : '#b8f0f4', x, y, 2 + roll() * 5, 1);
        }
      }
      c.drawImage(land, 0, 0);
      // The tide comes in and out along the sand.
      for (let x = 100; x < STAGE_W; x++) {
        const reach = Math.sin(ms / 1400 + x / 34) * 2 + Math.sin(ms / 900 + x / 13);
        rect(c, '#98e4d8', x, 122, 1, 3 + reach);
        rect(c, '#ffffff', x, 125 + reach, 1, 1.4);
      }
      for (let i = 0; i < 3; i++) {
        const x = ((ms / (34 + i * 9) + i * 90) % 280) - 20;
        const y = 54 + i * 9 + Math.sin(ms / 600 + i * 2) * 3;
        const flap = Math.sin(ms / 170 + i) > 0;
        stamp(c, flap ? gull : [...gull].reverse(), { a: '#ffffff' }, x, y);
      }
    },
  };
}

export function campsite(bottom: number): Scene {
  const pine = (c: Ctx, x: number, base: number, tall: number, colour: string, light: string) => {
    rect(c, '#2a1c28', x - 1, base - 5, 3, 6);
    for (let k = 0; k < tall; k++) {
      const tier = (k % 9) / 9;
      const half = (k / tall) * tall * 0.27 * (0.62 + tier * 0.5) + 1;
      rect(c, colour, x - half, base - tall - 4 + k, half * 2 + 1, 1);
      if (k % 9 > 5) rect(c, light, x - half, base - tall - 4 + k, 2, 1);
    }
  };
  const back = still((c) => {
    fade(c, ['#0a1030', '#141c4c', '#243468', '#3c5080', '#6c7494'], 0, 0, STAGE_W, HORIZON);
    const roll = dice(61);
    // The Milky Way, thicker along a slant.
    for (let i = 0; i < 420; i++) {
      const x = roll() * STAGE_W;
      const y = 78 - x * 0.24 + (roll() + roll() - 1) * 26;
      rect(c, ['#5c6ca8', '#8088c0', '#a89cd0'][Math.floor(roll() * 3)], x, y, 1, 1);
    }
    for (let i = 0; i < 70; i++) rect(c, '#e8ecff', roll() * STAGE_W, roll() * 90, 1, 1);
    disc(c, '#f8f0d0', 196, 58, 9);
    disc(c, '#1c2858', 192, 55, 8);
    for (let x = 0; x < STAGE_W; x++) {
      const top = 98 + Math.sin(x / 31) * 9 + Math.sin(x / 11) * 3;
      rect(c, '#2c3c68', x, top, 1, HORIZON - top);
      if (top < 95) rect(c, '#8894b8', x, top, 1, 2);
    }
    for (let x = 0; x < STAGE_W + 8; x += 9) {
      pine(c, x + roll() * 5, 124, 26 + roll() * 14, '#1c3450', '#2c4c68');
    }
    for (const [x, tall] of [
      [6, 84],
      [28, 62],
      [212, 66],
      [234, 90],
    ]) {
      pine(c, x, 131, tall, '#10243c', '#1c4058');
    }
    fade(c, ['#2c4c44', '#203c3c', '#182c34'], 0, HORIZON, STAGE_W, bottom - HORIZON);
    for (let i = 0; i < 260; i++) {
      const y = HORIZON + 2 + roll() * (bottom - HORIZON - 2);
      rect(c, roll() > 0.6 ? '#4c7850' : '#142830', roll() * STAGE_W, y, 1, 1 + ((y - HORIZON) / 66) * 4); // prettier-ignore
    }
    // A trodden patch round the fire.
    disc(c, '#4c4038', 120, 137, 44, 0.2);
    disc(c, '#5c4c40', 120, 137, 36, 0.17);
    for (const [x, y] of [
      [80, 138],
      [160, 138],
    ]) {
      rect(c, '#54342c', x - 13, y - 5, 26, 7);
      rect(c, '#84543c', x - 13, y - 5, 26, 2);
      disc(c, '#c89868', x + 13, y - 2, 3);
      disc(c, '#84543c', x + 13, y - 2, 1);
    }
  });
  const tents = [
    { x: 56, w: 25, colour: '#e87848' },
    { x: 186, w: 28, colour: '#48a0b8' },
  ];
  return {
    light: '#ff9a4c',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      const roll = dice(19);
      for (let i = 0; i < 30; i++) {
        const x = roll() * STAGE_W;
        const y = roll() * 84;
        if (Math.sin(ms / 500 + i * 2.3) > 0.3) rect(c, '#ffffff', x, y, 1, 1);
      }
      // One shooting star every so often.
      const shot = ms % 7000;
      if (shot < 420) {
        const x = 40 + shot / 3;
        line(c, '#ffffff', { x, y: 48 + shot / 11 }, { x: x - 13, y: 44 + shot / 11 });
      }
      // Tents, lit from inside.
      for (const [i, t] of tents.entries()) {
        const on = 0.24 + 0.04 * Math.sin(ms / 800 + i * 2);
        for (let k = 0; k < 27; k++) {
          const half = (k / 27) * t.w;
          rect(c, mix(t.colour, '#ffe0a0', 0.2 + k / 90), t.x - half, 102 + k, half * 2, 1);
          rect(c, mix(t.colour, '#101830', 0.45), t.x + half * 0.45, 102 + k, half * 0.55, 1);
        }
        for (let k = 0; k < 17; k++) rect(c, '#ffe8a8', t.x - 6 - k / 4, 112 + k, k / 2 + 1, 1);
        glow(c, '#ffd080', t.x - 6, 120, 28, on);
      }
      // The fire, and its light on the ground.
      c.globalAlpha = 0.2 + 0.05 * Math.sin(ms / 100);
      disc(c, '#ff9a4c', 120, 141, 76, 0.36);
      disc(c, '#ffc060', 120, 139, 44, 0.3);
      c.globalAlpha = 1;
      glow(c, '#ff8a3c', 120, 122, 46, 0.42 + 0.08 * Math.sin(ms / 120));
      line(c, '#54342c', { x: 108, y: 137 }, { x: 132, y: 132 }, 3);
      line(c, '#3c2020', { x: 132, y: 137 }, { x: 108, y: 132 }, 3);
      fire(c, ms, 120, 135, 25);
      for (let i = 0; i < 9; i++) {
        const rise = (ms / 26 + i * 17) % 90;
        const x = 120 + Math.sin(rise / 11 + i * 2) * (4 + rise / 9);
        if (rise > 14) rect(c, rise > 60 ? '#c8502c' : '#ffc860', x, 132 - rise, 1, 1);
      }
    },
    front(c, ms) {
      // Fireflies.
      for (let i = 0; i < 11; i++) {
        const x = 120 + Math.sin(ms / 2300 + i * 2.2) * 116;
        const y = 132 + Math.cos(ms / 1700 + i * 1.4) * 34;
        if (Math.sin(ms / 520 + i * 1.7) < 0.1) continue;
        rect(c, '#e8ff90', x, y, 2, 2);
        glow(c, '#c8f060', x + 1, y + 1, 5, 0.35);
      }
    },
  };
}

/** A field by a country road, on a day with nothing wrong with it. */
export function meadow(bottom: number): Scene {
  const sky = still((c) => {
    fade(c, ['#3c9cf0', '#64b8f8', '#94d4fc', '#c8ecfc', '#f0fcf4'], 0, 0, STAGE_W, HORIZON);
  });
  const clouds = still((c) => {
    for (const [x, y, s] of [
      [44, 56, 1.1],
      [128, 48, 0.7],
      [204, 62, 1],
    ]) {
      for (const dx of [0, -STAGE_W]) {
        for (const [colour, lift] of [
          ['#b8dcf4', 2],
          ['#ffffff', 0],
        ] as const) {
          for (const [ox, oy, r] of [
            [-15, 3, 6],
            [-5, -2, 10],
            [8, 0, 8],
            [18, 4, 5],
          ]) {
            disc(c, colour, x + dx + ox * s, y + oy * s + lift, r * s);
          }
        }
      }
    }
  });
  const land = still((c) => {
    // Mountains, then hills, back to front.
    for (const [peak, tall, wide] of [
      [30, 40, 52],
      [92, 26, 44],
      [204, 46, 60],
      [150, 30, 46],
    ]) {
      for (let y = 0; y < tall; y++) {
        const half = (wide * y) / tall;
        const top = HORIZON - 14 - tall + y;
        const snow = y < tall * 0.34 - (y % 3);
        rect(c, snow ? '#f4faff' : '#8cb0d8', peak - half, top, half, 1);
        rect(c, snow ? '#c4d8f0' : '#7094c4', peak, top, half, 1);
      }
    }
    for (const [colour, light, base, size, step] of [
      ['#5cb088', '#80cc98', 114, 6, 0.03],
      ['#48a058', '#74c464', 121, 4, 0.045],
    ] as const) {
      for (let x = 0; x < STAGE_W; x++) {
        const top = Math.round(base + Math.sin(x * step + base) * size);
        rect(c, colour, x, top, 1, HORIZON - top + 2);
        rect(c, light, x, top, 1, 2);
      }
    }
    // A line of trees either side of the way through.
    const roll = dice(27);
    for (let i = 0; i < 18; i++) {
      const x = i < 9 ? i * 9 + roll() * 4 : 158 + (i - 9) * 10 + roll() * 4;
      const y = 112 + roll() * 6;
      const r = 8 + roll() * 3;
      rect(c, '#6c4830', x - 1, y + r - 1, 3, HORIZON + 2 - y - r);
      disc(c, '#1c5c40', x, y + 1, r);
      disc(c, '#2c8450', x - 1, y - 1, r - 2);
      disc(c, '#54b060', x - 2, y - 3, r - 5);
    }
    fade(c, ['#90d860', '#74c44c', '#58ac40', '#449838'], 0, HORIZON, STAGE_W, bottom - HORIZON);
    // Mown stripes, so the ground lies flat.
    for (let y = HORIZON; y < bottom; y++) {
      const depth = (y - HORIZON) / (bottom - HORIZON);
      if (Math.floor(Math.sqrt(depth) * 7) % 2) {
        c.globalAlpha = 0.14;
        rect(c, '#ffffb0', 0, y, STAGE_W, 1);
        c.globalAlpha = 1;
      }
    }
    const blades = dice(61);
    for (let i = 0; i < 210; i++) {
      const y = HORIZON + 4 + blades() * (bottom - HORIZON - 4);
      const tall = 1 + ((y - HORIZON) / 68) * 4;
      rect(c, blades() > 0.5 ? '#b4ec70' : '#388430', blades() * STAGE_W, y, 1, tall);
    }
    for (let i = 0; i < 30; i++) {
      const [x, y] = [blades() * STAGE_W, HORIZON + 8 + blades() * (bottom - HORIZON - 8)];
      const colour = ['#ffffff', '#ffd848', '#f890b8'][i % 3];
      rect(c, colour, x - 1, y, 3, 1);
      rect(c, colour, x, y - 1, 1, 3);
      rect(c, '#f0a030', x, y, 1, 1);
    }
  });
  return {
    light: '#fff2b0',
    draw(c, ms) {
      c.drawImage(sky, 0, 0);
      const drift = Math.floor((ms / 210) % STAGE_W);
      c.drawImage(clouds, drift, 0);
      c.drawImage(clouds, drift - STAGE_W, 0);
      c.drawImage(land, 0, 0);
      // Two butterflies who are also having a nice day.
      for (const [i, colour] of ['#ffffff', '#ffd848'].entries()) {
        const x = 60 + i * 110 + Math.sin(ms / 1300 + i * 2) * 34;
        const y = 122 + Math.sin(ms / 700 + i) * 9;
        const open = Math.floor(ms / 130 + i) % 2 ? 2 : 1;
        rect(c, colour, x - open, y - 1, open, 3);
        rect(c, colour, x + 1, y - 1, open, 3);
        rect(c, '#403050', x, y - 1, 1, 3);
      }
    },
    front(c, ms) {
      // Long grass along the front, leaning with the wind.
      const roll = dice(88);
      for (let x = -4; x < STAGE_W + 4; x += 5) {
        const tall = 6 + roll() * 9;
        const lean = Math.sin(ms / 800 + x / 34) * 3;
        const foot = { x: x + roll() * 4, y: bottom };
        line(
          c,
          roll() > 0.5 ? '#2c7434' : '#3c8c3c',
          foot,
          { x: foot.x + lean, y: foot.y - tall },
          2,
        );
      }
    },
  };
}

/** A big hall with a lit floor and every seat taken. */
export function arena(bottom: number): Scene {
  const colours = ['#f0604c', '#ffc83c', '#4c8cf0', '#58c070', '#f088c0', '#e8ecf8'];
  const back = still((c) => {
    fade(c, ['#0c1030', '#18204c', '#28346c'], 0, 0, STAGE_W, HORIZON);
    // Tiers of seats, each a bit nearer.
    for (let t = 0; t < 4; t++) {
      rect(c, ['#1c2450', '#222c60', '#283470', '#303e80'][t], 0, 66 + t * 14, STAGE_W, 15);
      rect(c, '#4c5ca8', 0, 66 + t * 14, STAGE_W, 1);
    }
    rect(c, '#101430', 0, 120, STAGE_W, 8);
    rect(c, '#ffc83c', 0, 120, STAGE_W, 1);
    // The big screen over the floor.
    rect(c, '#080a1c', 78, 44, 84, 32);
    rect(c, '#5c6cb8', 78, 44, 84, 1);
    fade(c, ['#3458c0', '#5c8cf0', '#94c8ff'], 81, 47, 78, 26);
    fade(c, ['#5870b8', '#40549c', '#2c3c7c', '#202c60'], 0, HORIZON, STAGE_W, bottom - HORIZON);
    // Boards running away from you.
    for (let k = -14; k <= 14; k++) {
      line(c, '#344484', { x: 120 + k * 10, y: HORIZON }, { x: 120 + k * 27, y: bottom });
    }
    for (const r of [30, 29]) ring(c, r === 30 ? '#ffffff' : '#b8c8f8', 120, HORIZON + 34, r, 1);
    rect(c, '#e8f0ff', 0, HORIZON + 33, 90, 2);
    rect(c, '#e8f0ff', 150, HORIZON + 33, 90, 2);
  });
  return {
    light: '#8ab4ff',
    draw(c, ms) {
      c.drawImage(back, 0, 0);
      const roll = dice(19);
      for (let t = 0; t < 4; t++) {
        for (let x = 3; x < STAGE_W; x += 8 - (t % 2)) {
          const colour = mix(
            colours[Math.floor(roll() * colours.length)],
            '#182050',
            0.5 - t * 0.1,
          );
          // A wave goes round now and then.
          const up = Math.max(0, Math.sin(ms / 420 - x / 26)) * 3 * roll();
          const y = 72 + t * 14 - up;
          if (x > 74 && x < 166 && t === 0) continue;
          rect(c, mix(['#f0c8a0', '#a86c44', '#704830'][Math.floor(roll() * 3)], '#182050', 0.35), x, y - 2, 4, 4); // prettier-ignore
          rect(c, colour, x - 1, y + 2, 6, 5);
        }
      }
      // The screen shows a star, because it always does.
      const spin = Math.sin(ms / 500);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        line(c, '#ffe88a', { x: 120, y: 60 }, { x: 120 + Math.cos(a) * 10 * spin, y: 60 + Math.sin(a) * 10 }, 4); // prettier-ignore
      }
      for (let i = 0; i < 6; i++) {
        const x = 20 + i * 40;
        rect(c, '#080a1c', x - 5, 40, 10, 4);
        glow(c, '#cfe0ff', x, 45, 13, 0.5);
        rect(c, '#ffffff', x - 3, 44, 6, 2);
      }
      const flash = dice(Math.floor(ms / 170));
      for (let i = 0; i < 2; i++) {
        const [x, y] = [flash() * STAGE_W, 72 + flash() * 44];
        rect(c, '#ffffff', x - 2, y, 5, 1);
        rect(c, '#ffffff', x, y - 2, 1, 5);
      }
    },
  };
}
