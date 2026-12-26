import * as THREE from 'three';

// Small procedural canvas textures, so the app works offline without image assets.

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, metres: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1 / metres, 1 / metres);
  return t;
}

function rand(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

const cache = new Map<string, THREE.Texture>();
function cached(key: string, make: () => THREE.Texture) {
  let t = cache.get(key);
  if (!t) { t = make(); cache.set(key, t); }
  return t;
}

/** Oak planks, 2 m tile. */
export function woodTexture(base = '#c89b6d') {
  return cached('wood' + base, () => canvasTex(512, (g, s) => {
    const r = rand(7);
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    const plankW = s / 11; // ~18 cm planks
    for (let i = 0; i < 11; i++) {
      const x = i * plankW;
      let y = -r() * s;
      while (y < s) {
        const len = s * (0.35 + r() * 0.5);
        const shade = (r() - 0.5) * 26;
        g.fillStyle = `rgba(${shade > 0 ? 255 : 60},${shade > 0 ? 235 : 35},${shade > 0 ? 200 : 10},${Math.abs(shade) / 255})`;
        g.fillRect(x, y, plankW, len);
        for (let k = 0; k < 6; k++) {
          g.strokeStyle = `rgba(90,55,25,${0.05 + r() * 0.06})`;
          g.lineWidth = 1;
          g.beginPath();
          const gx = x + r() * plankW;
          g.moveTo(gx, y); g.bezierCurveTo(gx + 3, y + len * 0.3, gx - 3, y + len * 0.6, gx + 1, y + len);
          g.stroke();
        }
        g.fillStyle = 'rgba(70,45,25,0.35)';
        g.fillRect(x, y, plankW, 1.5);
        y += len;
      }
      g.fillStyle = 'rgba(70,45,25,0.4)';
      g.fillRect(x, 0, 1.5, s);
    }
  }, 2));
}

export function tileTexture(base = '#e9eaec', sizeM = 0.3) {
  return cached('tile' + base + sizeM, () => canvasTex(256, (g, s) => {
    const r = rand(3);
    const n = Math.round(1.2 / sizeM);
    const step = s / n;
    g.fillStyle = '#c9cbcf'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = (r() - 0.5) * 8;
      g.fillStyle = shade(base, v);
      g.fillRect(i * step + 1, j * step + 1, step - 2, step - 2);
    }
  }, 1.2));
}

export function deckTexture() {
  return cached('deck', () => canvasTex(512, (g, s) => {
    const r = rand(11);
    g.fillStyle = '#8f7a63'; g.fillRect(0, 0, s, s);
    const n = 14;
    const bw = s / n;
    for (let i = 0; i < n; i++) {
      g.fillStyle = shade('#a48b70', (r() - 0.5) * 20);
      g.fillRect(i * bw + 1.5, 0, bw - 3, s);
    }
  }, 2));
}

export function brickTexture(kind: 'red' | 'yellow') {
  return cached('brick' + kind, () => canvasTex(512, (g, s) => {
    const r = rand(kind === 'red' ? 5 : 9);
    const base = kind === 'red' ? '#9c4a33' : '#d6bf8c';
    g.fillStyle = kind === 'red' ? '#cfc6bb' : '#ece4d4'; g.fillRect(0, 0, s, s);
    // 2 m tile: Danish format brick 228 × 54 mm + 12 mm joints → ~30 courses per 2 m
    const rows = 30, cols = 8;
    const rh = s / rows, cw = s / cols;
    for (let j = 0; j < rows; j++) for (let i = -1; i < cols; i++) {
      const off = j % 2 ? cw / 2 : 0;
      g.fillStyle = shade(base, (r() - 0.5) * 34);
      g.fillRect(i * cw + off + 1.5, j * rh + 1.5, cw - 3, rh - 3);
    }
  }, 2));
}

export function boardTexture() {
  return cached('boards', () => canvasTex(256, (g, s) => {
    const r = rand(13);
    g.fillStyle = '#1f2021'; g.fillRect(0, 0, s, s);
    const n = 10;
    for (let i = 0; i < n; i++) {
      g.fillStyle = shade('#2b2c2e', (r() - 0.5) * 10);
      g.fillRect(i * (s / n) + 1, 0, s / n - 4, s);
    }
  }, 2));
}

/** Wide stained logs with a dark joint between them, 28 cm each. */
export function logTexture() {
  return cached('logs', () => canvasTex(512, (g, s) => {
    const r = rand(29), n = 8, h = s / n;
    for (let i = 0; i < n; i++) {
      const y = i * h;
      g.fillStyle = shade('#a96b40', (r() - 0.5) * 16); g.fillRect(0, y, s, h);
      g.fillStyle = 'rgba(80,45,28,.7)'; g.fillRect(0, y + h * (0.25 + r() * 0.15), s, h * 0.28);
      for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(70,38,22,${0.08 + r() * 0.12})`; g.fillRect(0, y + r() * h * 0.8, s, 1); }
      g.fillStyle = '#9c5426'; g.fillRect(0, y + h * 0.81, s, h * 0.07);
      g.fillStyle = '#4c3524'; g.fillRect(0, y + h * 0.88, s, h * 0.12);
    }
  }, 2.2));
}

export function grassTexture() {
  return cached('grass', () => canvasTex(256, (g, s) => {
    const r = rand(17);
    g.fillStyle = '#7d9a5b'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2500; i++) {
      g.fillStyle = shade('#7d9a5b', (r() - 0.5) * 40);
      g.fillRect(r() * s, r() * s, 2, 2);
    }
  }, 3));
}

export function roofTexture() {
  return cached('roof', () => canvasTex(256, (g, s) => {
    const r = rand(19);
    g.fillStyle = '#2e3033'; g.fillRect(0, 0, s, s);
    const rows = 8;
    for (let j = 0; j < rows; j++) {
      g.fillStyle = shade('#3a3d41', (r() - 0.5) * 12);
      g.fillRect(0, j * (s / rows) + 2, s, s / rows - 4);
    }
  }, 1.6));
}

function shade(hex: string, amt: number): string {
  const n = parseInt(hex.slice(1), 16);
  const cl = (v: number) => Math.max(0, Math.min(255, Math.round(v + amt)));
  return `rgb(${cl(n >> 16)},${cl((n >> 8) & 255)},${cl(n & 255)})`;
}

function speckleTexture(key: string, base: string, metres: number, dots: number, colors: string[], rad: [number, number], seed: number) {
  return cached(key, () => canvasTex(512, (g, s) => {
    const r = rand(seed);
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < dots; i++) {
      g.fillStyle = colors[Math.floor(r() * colors.length)];
      g.beginPath(); g.arc(r() * s, r() * s, (rad[0] + r() * (rad[1] - rad[0])) * (s / metres), 0, 7); g.fill();
    }
  }, metres));
}

export function parquetTexture() {
  return cached('parquet', () => canvasTex(512, (g, s) => {
    const r = rand(21);
    g.fillStyle = '#8a6440'; g.fillRect(0, 0, s, s);
    const n = 4, q = s / n, st = q / 4;
    for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) for (let k = 0; k < 4; k++) {
      g.fillStyle = shade('#c99a68', (r() - 0.5) * 26);
      if ((a + b) % 2 === 0) g.fillRect(a * q + k * st + 1, b * q + 1, st - 2, q - 2);
      else g.fillRect(a * q + 1, b * q + k * st + 1, q - 2, st - 2);
    }
  }, 0.96));
}

/** 3D texture for a floor finish (see floors.ts). */
export function floorTexture(kind: string): THREE.Texture {
  switch (kind) {
    case 'light-oak': return woodTexture('#e8d2ae');
    case 'walnut': return woodTexture('#8d5d3e');
    case 'parquet': return parquetTexture();
    case 'white-tile': return tileTexture('#f1f1ef', 0.3);
    case 'grey-tile': return tileTexture('#a9a6a1', 0.6);
    case 'terrazzo': return speckleTexture('terrazzo', '#e8e2d8', 1, 900, ['#b9a690', '#8f9aa1', '#d7b9a3', '#6f6a64', '#fff'], [0.004, 0.016], 13);
    case 'concrete': return speckleTexture('concrete', '#bab8b3', 2, 120, ['rgba(255,255,255,.10)', 'rgba(0,0,0,.05)', 'rgba(90,85,80,.07)'], [0.06, 0.25], 15);
    case 'lino': return speckleTexture('lino', '#786c63', 2, 120, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.05)'], [0.06, 0.25], 16);
    case 'carpet': return speckleTexture('carpet', '#b4a89a', 1, 6000, ['rgba(255,255,255,.18)', 'rgba(60,45,30,.12)'], [0.002, 0.005], 17);
    case 'vinyl': return woodTexture('#d9d4cb');
    case 'deck': case 'hardwood-deck': case 'grey-deck': return deckTexture();
    case 'pine': return woodTexture('#d6a263');
    case 'pine-light': return woodTexture('#dbbd98');
    case 'strip-dark': return woodTexture('#a5704a');
    case 'herringbone': return woodTexture('#c9ad8c');
    case 'dark-tile': return tileTexture('#4b4e52', 0.6);
    case 'rock-tile': return tileTexture('#797873', 0.6);
    case 'hex-tile': return tileTexture('#e9e8e5', 0.2);
    case 'terracotta': return tileTexture('#bd9067', 0.15);
    case 'mosaic-white': return tileTexture('#dedddb', 0.05);
    case 'mosaic-blue': return tileTexture('#33587f', 0.05);
    case 'pebble': return tileTexture('#b3aca1', 0.05);
    case 'mat': return speckleTexture('mat', '#3b3a39', 1, 3000, ['rgba(255,255,255,.08)', 'rgba(0,0,0,.2)'], [0.002, 0.005], 45);
    default: return woodTexture();
  }
}

/** Paper grid like the plan view: 1 m lines and fainter 25 cm lines, on a 4 m tile. */
export function gridTexture() {
  return cached('grid', () => canvasTex(1024, (g, s) => {
    g.fillStyle = '#efece6'; g.fillRect(0, 0, s, s);
    const m = s / 4;
    g.fillStyle = 'rgba(120,112,98,.10)';
    for (let i = 0; i < 16; i++) { g.fillRect(i * m / 4, 0, 1.5, s); g.fillRect(0, i * m / 4, s, 1.5); }
    g.fillStyle = 'rgba(120,112,98,.22)';
    for (let i = 0; i < 4; i++) { g.fillRect(i * m, 0, 2.5, s); g.fillRect(0, i * m, s, 2.5); }
  }, 4));
}

/** Neutral woven fabric (near white, so a material colour tints it). */
export function fabricTexture() {
  return cached('fabric', () => {
    const t = canvasTex(256, (g, s) => {
      const r = rand(31);
      g.fillStyle = '#f1f1f1'; g.fillRect(0, 0, s, s);
      for (let y = 0; y < s; y += 2) for (let x = 0; x < s; x += 2) {
        const v = 228 + Math.floor(r() * 27) - ((x + y) % 4 === 0 ? 10 : 0);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect(x, y, 2, 2);
      }
    }, 1);
    t.repeat.set(3, 3);
    return t;
  });
}

/** Fine wood grain without plank joints, for furniture. */
export function grainTexture(base = '#c69462', vertical = false) {
  return cached(`grain${base}${vertical}`, () => {
    const t = canvasTex(512, (g, s) => {
      const r = rand(41);
      g.fillStyle = base; g.fillRect(0, 0, s, s);
      if (vertical) { g.translate(s, 0); g.rotate(Math.PI / 2); }
      for (let i = 0; i < 260; i++) {
        const y = r() * s, amp = 0.4 + r() * 1.6, dark = r() < 0.65, wl = 90 + r() * 160, ph = r() * 7;
        g.strokeStyle = dark ? `rgba(70,40,15,${0.03 + r() * 0.07})` : `rgba(255,240,210,${0.03 + r() * 0.06})`;
        g.lineWidth = 0.5 + r() * 1.4;
        g.beginPath();
        for (let x = -8; x <= s + 8; x += 8) g.lineTo(x, y + Math.sin(x / wl + ph) * amp);
        g.stroke();
      }
    }, 1);
    t.repeat.set(1, 1);
    return t;
  });
}

/** Light stone / quartz worktop. */
export function stoneTexture(base = '#e7e5e0') {
  return cached('stone' + base, () => canvasTex(512, (g, s) => {
    const r = rand(53);
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(120,115,108,.10)' : 'rgba(255,255,255,.25)';
      g.fillRect(r() * s, r() * s, 1 + r() * 2, 1 + r() * 2);
    }
    for (let i = 0; i < 6; i++) {
      g.strokeStyle = 'rgba(150,145,138,.18)'; g.lineWidth = 1;
      g.beginPath(); let x = r() * s, y = r() * s; g.moveTo(x, y);
      for (let k = 0; k < 12; k++) { x += (r() - 0.3) * 60; y += (r() - 0.5) * 40; g.lineTo(x, y); }
      g.stroke();
    }
  }, 1));
}
