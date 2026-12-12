import * as THREE from 'three';
import { DEF } from './furniture';
import type { Furniture } from './model';

// Low-poly furniture built from primitives. Local frame: origin at floor centre,
// x = width, z = depth (back at -d/2), y up.

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.8, metal = 0): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}`;
  let m = matCache.get(k);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); matCache.set(k, m); }
  return m;
}

const C = {
  wood: '#b07a4f', woodDark: '#7e4a2c', woodLight: '#d2ad84', white: '#f2f0eb', offwhite: '#e7e3dc',
  fabric: '#e4e0d8', green: '#6f8f68', terracotta: '#c1603f', sage: '#8ea58a', grey: '#8b8e92',
  dark: '#2c2d30', steel: '#b9bcc0', black: '#1d1e20', leaf: '#4f7d3c', pot: '#d9d2c6', ceramic: '#fbfbfa',
};

function box(g: THREE.Group, w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, rough = 0.8, metal = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, rough, metal));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return m;
}

function cyl(g: THREE.Group, rt: number, rb: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 24, rough = 0.8) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color, rough));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return m;
}

function rounded(g: THREE.Group, w: number, h: number, d: number, r: number, color: string, x = 0, y = 0, z = 0) {
  const shape = new THREE.Shape();
  const hw = w / 2 - r, hd = d / 2 - r;
  shape.absarc(hw, hd, r, 0, Math.PI / 2, false);
  shape.absarc(-hw, hd, r, Math.PI / 2, Math.PI, false);
  shape.absarc(-hw, -hd, r, Math.PI, Math.PI * 1.5, false);
  shape.absarc(hw, -hd, r, Math.PI * 1.5, Math.PI * 2, false);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: true, bevelSize: Math.min(0.02, r / 2), bevelThickness: Math.min(0.02, h / 4), bevelSegments: 2, curveSegments: 6 });
  geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, mat(color, 0.95));
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return m;
}

function legs(g: THREE.Group, w: number, d: number, h: number, inset = 0.05, color = C.woodDark, r = 0.02) {
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, r, r, h, color, sx * (w / 2 - inset), 0, sz * (d / 2 - inset), 8);
}

function hash(s: string) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); }

function chair(g: THREE.Group, x: number, z: number, rotY: number, color = C.woodLight) {
  const c = new THREE.Group();
  legs(c, 0.4, 0.4, 0.44, 0.04, C.woodDark, 0.015);
  box(c, 0.42, 0.04, 0.42, color, 0, 0.44, 0);
  box(c, 0.42, 0.4, 0.03, color, 0, 0.48, -0.2);
  c.position.set(x, 0, z);
  c.rotation.y = rotY;
  g.add(c);
}

function plant(g: THREE.Group, w: number, h: number) {
  cyl(g, w * 0.32, w * 0.24, h * 0.3, C.pot, 0, 0, 0, 16);
  const leaf = mat(C.leaf, 0.9);
  const n = 7;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.IcosahedronGeometry(w * (0.22 + (i % 3) * 0.05), 0), leaf);
    const a = (i / n) * Math.PI * 2;
    const rr = i === 0 ? 0 : w * 0.18;
    s.position.set(Math.cos(a) * rr, h * (0.45 + (i % 4) * 0.13), Math.sin(a) * rr);
    s.castShadow = true;
    g.add(s);
  }
}

export function buildFurniture(f: Furniture, floorHeight: number): THREE.Group {
  const g = new THREE.Group();
  const { w, d } = f;
  const def = DEF[f.kind];
  const H = def?.h ?? 0.8;
  const accent = [C.terracotta, C.sage, '#6c86a6', '#d0a24b'][hash(f.id) % 4];
  switch (f.kind) {
    case 'sofa': {
      box(g, w, 0.12, d, C.dark, 0, 0.05, 0);
      rounded(g, w, 0.28, d, 0.06, C.fabric, 0, 0.12, 0);
      rounded(g, w, 0.4, 0.22, 0.06, C.fabric, 0, 0.36, -d / 2 + 0.11);
      rounded(g, 0.2, 0.25, d - 0.1, 0.06, C.fabric, -w / 2 + 0.1, 0.36, 0.03);
      rounded(g, 0.2, 0.25, d - 0.1, 0.06, C.fabric, w / 2 - 0.1, 0.36, 0.03);
      const n = Math.max(2, Math.round((w - 0.4) / 0.75));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + 0.2 + ((w - 0.4) / n) * (i + 0.5);
        rounded(g, (w - 0.4) / n - 0.03, 0.12, d - 0.32, 0.05, C.offwhite, x, 0.4, 0.06);
      }
      rounded(g, 0.38, 0.36, 0.12, 0.05, accent, -w / 2 + 0.45, 0.48, -d / 2 + 0.3).rotation.x = -0.2;
      break;
    }
    case 'armchair': {
      legs(g, w - 0.1, d - 0.1, 0.12, 0.05);
      rounded(g, w, 0.25, d, 0.08, C.green, 0, 0.12, 0);
      rounded(g, w, 0.45, 0.18, 0.08, C.green, 0, 0.32, -d / 2 + 0.09);
      rounded(g, 0.14, 0.22, d - 0.1, 0.06, C.green, -w / 2 + 0.07, 0.32, 0.03);
      rounded(g, 0.14, 0.22, d - 0.1, 0.06, C.green, w / 2 - 0.07, 0.32, 0.03);
      break;
    }
    case 'coffee-round':
      cyl(g, w / 2, w / 2, 0.04, C.white, 0, 0.38, 0, 32, 0.4);
      cyl(g, 0.04, 0.12, 0.38, C.dark, 0, 0, 0, 16);
      { const vase = cyl(g, 0.05, 0.04, 0.14, C.terracotta, 0.1, 0.42, 0.05, 12); void vase; }
      break;
    case 'coffee-table':
      box(g, w, 0.04, d, C.woodLight, 0, 0.38, 0);
      legs(g, w, d, 0.38, 0.06);
      box(g, 0.25, 0.04, 0.18, accent, -w * 0.2, 0.42, 0);
      break;
    case 'rug-round':
      cyl(g, w / 2, w / 2, 0.012, C.offwhite, 0, 0, 0, 48, 1);
      break;
    case 'rug':
      box(g, w, 0.012, d, '#d9d3c7', 0, 0, 0, 1);
      box(g, w - 0.2, 0.013, d - 0.2, '#cfc6b6', 0, 0, 0, 1);
      break;
    case 'tv-unit':
      box(g, w, 0.45, d, C.woodDark, 0, 0.05, 0);
      box(g, w * 0.7, w * 0.7 * 0.56, 0.04, C.black, 0, 0.55, -d / 2 + 0.12, 0.3);
      break;
    case 'bookshelf': {
      box(g, w, H, d, C.woodDark, 0, 0, 0);
      const shelves = 5;
      for (let i = 0; i < shelves; i++) {
        const y = 0.1 + (i * (H - 0.2)) / shelves;
        box(g, w - 0.06, (H - 0.3) / shelves - 0.06, d - 0.04, C.offwhite, 0, y + 0.04, 0.03);
        let x = -w / 2 + 0.08;
        let k = i;
        while (x < w / 2 - 0.12) {
          const bw = 0.03 + ((k * 7) % 5) * 0.01;
          const bh = 0.18 + ((k * 3) % 4) * 0.03;
          box(g, bw, bh, d * 0.7, [C.terracotta, '#4f6b8a', C.sage, '#d8c39a', C.dark][k % 5], x + bw / 2, y + 0.05, 0.04);
          x += bw + 0.005; k++;
          if (k % 9 === 0) x += 0.12;
        }
      }
      break;
    }
    case 'plant':
      plant(g, w, H);
      break;
    case 'dining-table': {
      box(g, w, 0.04, d, C.woodLight, 0, 0.71, 0, 0.6);
      legs(g, w, d, 0.71, 0.08, C.woodDark, 0.025);
      const n = Math.max(1, Math.round((w - 0.2) / 0.6));
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        chair(g, x, -d / 2 - 0.18, 0);
        chair(g, x, d / 2 + 0.18, Math.PI);
      }
      if (w > 1.5) { chair(g, -w / 2 - 0.18, 0, Math.PI / 2); chair(g, w / 2 + 0.18, 0, -Math.PI / 2); }
      cyl(g, 0.05, 0.04, 0.2, C.ceramic, 0, 0.75, 0, 12);
      break;
    }
    case 'dining-round': {
      cyl(g, w / 2, w / 2, 0.04, C.woodLight, 0, 0.71, 0, 32, 0.6);
      cyl(g, 0.05, 0.25, 0.71, C.woodDark, 0, 0, 0, 16);
      const n = w > 1.3 ? 6 : 4;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.PI / 4;
        const R = w / 2 + 0.15;
        chair(g, Math.cos(a) * R, Math.sin(a) * R, -a - Math.PI / 2);
      }
      break;
    }
    case 'chair':
      chair(g, 0, 0, 0);
      break;
    case 'stool':
      cyl(g, 0.17, 0.17, 0.05, C.woodLight, 0, 0.65, 0, 16);
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = cyl(g, 0.012, 0.015, 0.66, C.dark, Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1, 6);
        leg.rotation.z = Math.cos(a) * 0.08; leg.rotation.x = -Math.sin(a) * 0.08;
      }
      break;
    case 'kitchen-run': {
      box(g, w, 0.1, d - 0.05, C.dark, 0, 0, 0.0);
      box(g, w, 0.76, d - 0.02, C.woodDark, 0, 0.1, -0.01);
      box(g, w + 0.01, 0.04, d, C.offwhite, 0, 0.86, 0, 0.35);
      // doors
      const n = Math.max(1, Math.round(w / 0.6));
      for (let i = 0; i < n; i++) box(g, w / n - 0.008, 0.7, 0.01, C.wood, -w / 2 + (w / n) * (i + 0.5), 0.13, d / 2 - 0.01);
      // sink + tap + hob
      if (w >= 1.2) {
        box(g, 0.5, 0.01, 0.38, C.steel, -w / 2 + w * 0.18 + 0.25, 0.9, 0.0, 0.3, 0.8);
        cyl(g, 0.015, 0.015, 0.28, C.steel, -w / 2 + w * 0.18 + 0.25, 0.9, -d / 2 + 0.1, 8);
        box(g, 0.6, 0.01, 0.5, C.black, w / 2 - w * 0.3, 0.9, 0.0, 0.2);
      }
      // wall cabinets
      if (floorHeight > 2.3) {
        box(g, w, 0.7, 0.35, C.woodDark, 0, 1.45, -d / 2 + 0.175);
        for (let i = 0; i < n; i++) box(g, w / n - 0.008, 0.66, 0.01, C.wood, -w / 2 + (w / n) * (i + 0.5), 1.47, -d / 2 + 0.355);
      }
      break;
    }
    case 'kitchen-tall': {
      box(g, w, Math.min(H, floorHeight - 0.1), d, C.woodDark, 0, 0, 0);
      const n = Math.max(1, Math.round(w / 0.6));
      for (let i = 0; i < n; i++) box(g, w / n - 0.008, Math.min(H, floorHeight - 0.1) - 0.08, 0.01, C.wood, -w / 2 + (w / n) * (i + 0.5), 0.04, d / 2);
      break;
    }
    case 'island': {
      box(g, w - 0.1, 0.86, d - 0.3, C.woodDark, 0, 0, -0.1);
      box(g, w, 0.04, d, C.offwhite, 0, 0.86, 0, 0.35);
      cyl(g, 0.05, 0.05, 0.22, C.ceramic, -w * 0.25, 0.9, -0.1, 14);
      box(g, 0.3, 0.06, 0.22, C.woodLight, w * 0.2, 0.9, -0.12);
      break;
    }
    case 'fridge':
      box(g, w, H, d, '#dcdcdc', 0, 0, 0, 0.3, 0.2);
      box(g, 0.02, 0.5, 0.03, C.steel, w / 2 - 0.08, 1.2, d / 2 + 0.01, 0.3, 0.8);
      box(g, w - 0.02, 0.005, 0.01, '#b9b9b9', 0, 1.05, d / 2);
      break;
    case 'bed-double':
    case 'bed-single': {
      box(g, w, 0.28, d, C.woodLight, 0, 0.05, 0);
      box(g, w + 0.04, 0.9, 0.06, C.woodLight, 0, 0, -d / 2 + 0.03);
      rounded(g, w - 0.06, 0.2, d - 0.1, 0.04, C.white, 0, 0.33, 0.02);
      const pw = f.kind === 'bed-double' ? (w - 0.3) / 2 : w - 0.25;
      if (f.kind === 'bed-double') {
        rounded(g, pw, 0.12, 0.35, 0.05, C.ceramic, -pw / 2 - 0.05, 0.53, -d / 2 + 0.3);
        rounded(g, pw, 0.12, 0.35, 0.05, C.ceramic, pw / 2 + 0.05, 0.53, -d / 2 + 0.3);
      } else rounded(g, pw, 0.12, 0.35, 0.05, C.ceramic, 0, 0.53, -d / 2 + 0.3);
      rounded(g, w - 0.02, 0.05, d * 0.42, 0.02, accent, 0, 0.5, d / 2 - d * 0.21);
      break;
    }
    case 'nightstand':
      box(g, w, 0.45, d, C.woodLight, 0, 0.05, 0);
      legs(g, w, d, 0.05, 0.03);
      cyl(g, 0.06, 0.08, 0.04, C.dark, 0, 0.5, 0, 12);
      cyl(g, 0.01, 0.01, 0.25, C.dark, 0, 0.54, 0, 6);
      cyl(g, 0.06, 0.11, 0.14, C.offwhite, 0, 0.74, 0, 16);
      break;
    case 'wardrobe': {
      const h = Math.min(H, floorHeight - 0.1);
      box(g, w, h, d, C.woodDark, 0, 0, 0);
      const n = Math.max(1, Math.round(w / 0.5));
      for (let i = 0; i < n; i++) {
        box(g, w / n - 0.01, h - 0.06, 0.01, C.wood, -w / 2 + (w / n) * (i + 0.5), 0.03, d / 2);
        box(g, 0.015, 0.25, 0.02, C.dark, -w / 2 + (w / n) * (i + 0.5) + (i % 2 ? -1 : 1) * (w / n / 2 - 0.05), h / 2, d / 2 + 0.01);
      }
      break;
    }
    case 'dresser':
      box(g, w, 0.75, d, C.woodLight, 0, 0.1, 0);
      legs(g, w, d, 0.1, 0.04);
      for (let i = 0; i < 3; i++) box(g, w - 0.04, 0.005, 0.01, C.woodDark, 0, 0.35 + i * 0.22, d / 2 + 0.001);
      break;
    case 'desk':
      box(g, w, 0.03, d, C.woodLight, 0, 0.72, 0);
      legs(g, w, d, 0.72, 0.04, C.dark, 0.015);
      box(g, 0.5, 0.3, 0.02, C.black, 0, 0.85, -d / 2 + 0.15, 0.3);
      chair(g, 0, d / 2 + 0.1, Math.PI, C.dark);
      break;
    case 'toilet':
      box(g, w - 0.04, 0.38, 0.16, C.ceramic, 0, 0.42, -d / 2 + 0.08, 0.2);
      cyl(g, 0.17, 0.13, 0.4, C.ceramic, 0, 0, 0.06, 20, 0.2).scale.set(1, 1, 1.25);
      cyl(g, 0.19, 0.19, 0.03, C.ceramic, 0, 0.4, 0.06, 20, 0.2).scale.set(1, 1, 1.25);
      break;
    case 'vanity':
      box(g, w, 0.5, d, C.woodLight, 0, 0.3, 0);
      box(g, w, 0.04, d, C.ceramic, 0, 0.8, 0, 0.2);
      cyl(g, 0.16, 0.12, 0.1, C.ceramic, 0, 0.84, 0.02, 20, 0.2);
      box(g, w * 0.8, 0.6, 0.02, '#cfd8dc', 0, 1.15, -d / 2 + 0.01, 0.05, 0.9);
      break;
    case 'shower': {
      box(g, w, 0.04, d, C.ceramic, 0, 0, 0, 0.3);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(0.01, 1.95, d), new THREE.MeshPhysicalMaterial({ color: '#dff1f5', transparent: true, opacity: 0.28, roughness: 0.05 }));
      glass.position.set(-w / 2 + 0.005, 1.0, 0);
      g.add(glass);
      cyl(g, 0.012, 0.012, 1.9, C.steel, w / 2 - 0.1, 0.04, -d / 2 + 0.08, 8);
      cyl(g, 0.1, 0.1, 0.02, C.steel, w / 2 - 0.2, 1.95, -d / 2 + 0.15, 16);
      break;
    }
    case 'bathtub':
      rounded(g, w, 0.52, d, 0.1, C.ceramic, 0, 0, 0);
      rounded(g, w - 0.14, 0.02, d - 0.14, 0.15, '#cfe3ea', 0, 0.51, 0);
      break;
    case 'washer':
      box(g, w, 0.85, d, C.ceramic, 0, 0, 0, 0.3);
      { const door = cyl(g, 0.18, 0.18, 0.03, '#9aa3ab', 0, 0.42, d / 2, 24, 0.2); door.rotation.x = Math.PI / 2; door.position.y = 0.42; }
      break;
    case 'stairs': {
      const steps = Math.max(3, Math.round(floorHeight / 0.18));
      const run = d / steps;
      const rise = floorHeight / steps;
      for (let i = 0; i < steps; i++) {
        // ascending toward the back of the piece (-z)
        box(g, w, rise * (i + 1), run, i % 2 ? C.wood : C.woodLight, 0, 0, d / 2 - run * (i + 0.5));
      }
      box(g, 0.04, 0.9, d, C.dark, w / 2 - 0.02, floorHeight / 2, 0).rotation.x = Math.atan2(floorHeight, d);
      break;
    }
    case 'car': {
      rounded(g, w, 0.6, d, 0.3, '#5b6e80', 0, 0.25, 0);
      rounded(g, w - 0.2, 0.45, d * 0.5, 0.25, '#38434e', 0, 0.85, 0.1);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const wh = cyl(g, 0.32, 0.32, 0.22, C.black, sx * (w / 2 - 0.1), 0, sz * (d / 2 - 0.8), 16);
        wh.rotation.z = Math.PI / 2; wh.position.y = 0.32;
      }
      break;
    }
    default:
      box(g, w, H, d, C.grey, 0, 0, 0);
  }
  g.position.set(f.x, 0, f.y);
  g.rotation.y = (-f.rot * Math.PI) / 180;
  return g;
}
