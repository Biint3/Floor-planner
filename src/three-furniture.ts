import * as THREE from 'three';
import { buildDetailed } from './three-detail';
import { isBike, specFor } from './bikes';
import { DEF, defaultColor } from './furniture';
import { buildMyItem, myItem } from './myitems';
import type { Furniture } from './model';
import { fittedModel } from './models';
import { buildBike, buildBikeGear } from './three-bikes';
import { applyPbr, metreUV } from './pbr';
import { buildShopItem } from './three-shops';

// Low-poly furniture built from primitives. Local frame: origin at floor centre,
// x = width, z = depth (back at -d/2), y up.

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: string, rough = 0.8, metal = 0): THREE.MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    // the palette's wood and upholstery colours get the photo-scanned veneers and linen
    const photo = metal ? undefined : PHOTO[color];
    if (photo) applyPbr(m, photo.key, { color: photo.tint });
    matCache.set(k, m);
  }
  return m;
}

const C = {
  wood: '#b07a4f', woodDark: '#7e4a2c', woodLight: '#d2ad84', white: '#f2f0eb', offwhite: '#e7e3dc',
  fabric: '#e4e0d8', green: '#6f8f68', terracotta: '#c1603f', sage: '#8ea58a', grey: '#8b8e92',
  dark: '#2c2d30', steel: '#b9bcc0', black: '#1d1e20', leaf: '#4f7d3c', pot: '#d9d2c6', ceramic: '#fbfbfa',
};

const PHOTO: Record<string, { key: string; tint?: string }> = {
  [C.wood]: { key: 'veneer-oak' }, [C.woodDark]: { key: 'veneer-walnut' }, [C.woodLight]: { key: 'veneer-light' },
  [C.fabric]: { key: 'linen', tint: C.fabric }, [C.green]: { key: 'linen', tint: C.green },
  [C.terracotta]: { key: 'linen', tint: C.terracotta }, [C.sage]: { key: 'linen', tint: C.sage },
};

export function box(g: THREE.Object3D, w: number, h: number, d: number, color: string, x = 0, y = 0, z = 0, rough = 0.8, metal = 0) {
  const m = new THREE.Mesh(metreUV(new THREE.BoxGeometry(w, h, d)), mat(color, rough, metal));
  m.position.set(x, y + h / 2, z);
  m.castShadow = true; m.receiveShadow = true;
  g.add(m);
  return m;
}

export function cyl(g: THREE.Object3D, rt: number, rb: number, h: number, color: string, x = 0, y = 0, z = 0, seg = 24, rough = 0.8) {
  const m = new THREE.Mesh(metreUV(new THREE.CylinderGeometry(rt, rb, h, seg)), mat(color, rough));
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

function buildBuiltIn(f: Furniture, floorHeight: number): THREE.Group {
  const g = new THREE.Group();
  const { w, d } = f;
  const def = DEF[f.kind];
  const H = def?.h ?? 0.8;
  const accent = [C.terracotta, C.sage, '#6c86a6', '#d0a24b'][hash(f.id) % 4];
  switch (f.kind) {
    case 'sofa':
    case 'sofa-bed': {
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
    case 'utility-counter':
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
        if (f.kind === 'kitchen-run') box(g, 0.6, 0.01, 0.5, C.black, w / 2 - w * 0.3, 0.9, 0.0, 0.2);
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
    case 'dryer':
      box(g, w, 0.85, d, C.ceramic, 0, 0, 0, 0.3);
      if (f.kind === 'dryer') box(g, w - 0.04, 0.08, 0.01, '#d5d8db', 0, 0.72, d / 2);
      { const door = cyl(g, 0.18, 0.18, 0.03, '#9aa3ab', 0, 0.42, d / 2, 24, 0.2); door.rotation.x = Math.PI / 2; door.position.y = 0.42; }
      break;
    case 'sideboard':
      box(g, w, 0.55, d, C.woodLight, 0, 0.2, 0);
      for (let i = 1; i < 3; i++) box(g, 0.005, 0.5, 0.01, C.woodDark, -w / 2 + (w / 3) * i, 0.22, d / 2);
      legs(g, w, d, 0.2, 0.06, C.woodDark, 0.018);
      break;
    case 'wood-stove': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.04, 0.12, 0.04, C.black, sx * (w / 2 - 0.05), 0, sz * (d / 2 - 0.05));
      box(g, w, 0.85, d, C.black, 0, 0.12, 0, 0.6, 0.3);
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.62, 0.36), new THREE.MeshStandardMaterial({ color: '#2a1408', emissive: '#ff7a1a', emissiveIntensity: 0.9, roughness: 0.3 }));
      glass.position.set(0, 0.62, d / 2 + 0.002);
      g.add(glass);
      box(g, w * 0.7, 0.02, 0.02, C.steel, 0, 0.42, d / 2 + 0.01, 0.3, 0.8);
      cyl(g, 0.075, 0.075, Math.max(0.2, floorHeight - 0.97), C.black, 0, 0.97, -0.03, 20, 0.6);
      box(g, w + 0.3, 0.01, 0.5, '#4a4c50', 0, 0, d / 2 + 0.2, 0.4);
      break;
    }
    case 'radiator': {
      const z0 = f.z ?? 0.15, h = 0.6;
      for (let x = -w / 2 + 0.025; x < w / 2; x += 0.05) box(g, 0.035, h, d * 0.7, C.white, x, z0, 0.01, 0.4, 0.2);
      box(g, w, 0.03, d * 0.4, C.white, 0, z0 + h - 0.03, 0.01, 0.4, 0.2);
      cyl(g, 0.015, 0.015, z0, C.steel, -w / 2 + 0.04, 0, 0, 8);
      break;
    }
    case 'floor-lamp':
      cyl(g, w * 0.4, w * 0.45, 0.03, C.dark, 0, 0, 0, 20, 0.4);
      cyl(g, 0.012, 0.012, 1.35, C.dark, 0, 0.03, 0, 8, 0.4);
      cyl(g, 0.08, w * 0.45, 0.25, '#f3ead8', 0, 1.35, 0, 24, 0.9);
      break;
    case 'projector':
    case 'projector-ceiling': {
      const ceil = f.kind === 'projector-ceiling';
      const z0 = elevation(f), bh = Math.min(0.12, H);
      if (ceil) {
        // rod and plate up to the ceiling
        cyl(g, 0.02, 0.02, Math.max(0.02, floorHeight - z0 - bh), C.dark, 0, z0 + bh, 0, 10, 0.5);
        cyl(g, 0.07, 0.07, 0.015, C.dark, 0, floorHeight - 0.015, 0, 20, 0.5);
      } else for (const sx of [-1, 1]) for (const sz of [-1, 1]) cyl(g, 0.012, 0.012, 0.015, C.dark, sx * (w / 2 - 0.04), z0, sz * (d / 2 - 0.04), 8);
      const body = box(g, w, bh - 0.015, d, ceil ? '#ece9e4' : '#2b2c30', 0, z0 + (ceil ? 0 : 0.015), 0, 0.45);
      void body;
      const lx = -w * 0.22, ly = z0 + (ceil ? 0 : 0.015) + (bh - 0.015) / 2;
      const ring = cyl(g, 0.045, 0.045, 0.03, '#1a1a1c', lx, 0, d / 2 + 0.015, 24, 0.3);
      ring.rotation.x = Math.PI / 2; ring.position.y = ly;
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.035, 24), new THREE.MeshStandardMaterial({ color: '#223', roughness: 0.1, metalness: 0.3, emissive: '#cfe0ff', emissiveIntensity: 0.6 }));
      glass.position.set(lx, ly, d / 2 + 0.031);
      g.add(glass);
      for (let i = 0; i < 5; i++) box(g, 0.006, bh * 0.5, 0.006, '#555', w / 2 - 0.05 - i * 0.015, ly - bh * 0.25, d / 2 + 0.001, 0.6);
      break;
    }
    case 'projector-screen': {
      // the case hangs on the wall at z; pulled down, the fabric drops from it (black border, white face)
      const z0 = elevation(f), cd = Math.min(d, 0.1);
      const caseMesh = cyl(g, cd / 2, cd / 2, w, '#2b2b2b', 0, 0, -d / 2 + cd / 2, 20, 0.5);
      caseMesh.rotation.z = Math.PI / 2; caseMesh.position.y = z0 + cd / 2;
      if (f.down !== false) {
        const drop = Math.min(H, Math.max(0.3, z0 - 0.5));
        const fw = w - 0.08;
        const cloth = new THREE.Mesh(new THREE.PlaneGeometry(fw, drop), new THREE.MeshStandardMaterial({ color: '#f7f7f5', roughness: 0.95, side: THREE.DoubleSide }));
        cloth.position.set(0, z0 - drop / 2, -d / 2 + cd / 2 + 0.002);
        cloth.receiveShadow = true;
        g.add(cloth);
        const blk = (bw: number, bh: number, x: number, y: number) => {
          const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshStandardMaterial({ color: '#151515', roughness: 0.9, side: THREE.DoubleSide }));
          m.position.set(x, y, -d / 2 + cd / 2 + 0.003);
          g.add(m);
        };
        // black drop at the top, borders round the picture
        blk(fw, Math.min(0.3, drop * 0.25), 0, z0 - Math.min(0.3, drop * 0.25) / 2);
        blk(fw, 0.04, 0, z0 - drop + 0.02);
        blk(0.04, drop, -fw / 2 + 0.02, z0 - drop / 2);
        blk(0.04, drop, fw / 2 - 0.02, z0 - drop / 2);
        box(g, fw + 0.02, 0.02, 0.025, '#2b2b2b', 0, z0 - drop - 0.02, -d / 2 + cd / 2, 0.5);
      }
      break;
    }
    case 'pendant': {
      const z0 = f.z ?? 1.45;
      cyl(g, 0.004, 0.004, Math.max(0.05, floorHeight - z0 - 0.25), C.dark, 0, z0 + 0.25, 0, 6);
      const shade = (rt: number, rb: number, hh: number, y: number) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, hh, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#f2f0eb', roughness: 0.4, side: THREE.DoubleSide, emissive: '#fff2d6', emissiveIntensity: 0.25 }));
        m.position.set(0, y, 0);
        g.add(m);
      };
      const R = Math.min(w, d) / 2;
      shade(R * 0.3, R * 0.55, 0.1, z0 + 0.22);
      shade(R * 0.5, R * 0.8, 0.08, z0 + 0.12);
      shade(R * 0.75, R, 0.06, z0 + 0.03);
      break;
    }
    case 'dining-bench':
      box(g, w, 0.04, d, C.wood, 0, 0.41, 0);
      for (const sx of [-1, 1]) box(g, 0.04, 0.41, d - 0.06, C.woodDark, sx * (w / 2 - 0.1), 0, 0);
      break;
    case 'stove':
      box(g, w, 0.86, d, C.white, 0, 0, 0, 0.35, 0.2);
      box(g, w, 0.03, d, C.black, 0, 0.86, 0, 0.2, 0.3);
      for (const [x, z, r] of [[-0.14, -0.13, 0.09], [0.14, -0.13, 0.07], [-0.14, 0.13, 0.07], [0.14, 0.13, 0.09]]) cyl(g, r, r, 0.003, '#4b4d52', x * w / 0.6, 0.89, z * d / 0.6, 24, 0.4);
      box(g, w - 0.08, 0.38, 0.01, '#202226', 0, 0.2, d / 2, 0.2, 0.3);
      box(g, w - 0.12, 0.02, 0.03, C.steel, 0, 0.62, d / 2 + 0.02, 0.3, 0.8);
      break;
    case 'dishwasher':
      box(g, w, 0.85, d, C.white, 0, 0, 0, 0.3, 0.2);
      box(g, w - 0.04, 0.1, 0.01, '#cfd2d6', 0, 0.72, d / 2);
      box(g, w - 0.2, 0.02, 0.03, C.steel, 0, 0.68, d / 2 + 0.02, 0.3, 0.8);
      break;
    case 'bunk-bed': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.06, 1.6, 0.06, C.woodLight, sx * (w / 2 - 0.03), 0, sz * (d / 2 - 0.03));
      for (const y of [0.18, 1.12]) {
        box(g, w, 0.12, d, C.woodLight, 0, y, 0);
        rounded(g, w - 0.08, 0.14, d - 0.1, 0.04, C.white, 0, y + 0.12, 0);
        rounded(g, w - 0.25, 0.1, 0.32, 0.04, C.ceramic, 0, y + 0.26, -d / 2 + 0.25);
        rounded(g, w - 0.06, 0.04, d * 0.45, 0.02, accent, 0, y + 0.26, d / 2 - d * 0.23);
      }
      box(g, w, 0.18, 0.03, C.woodLight, 0, 1.36, d / 2 - 0.015);
      for (let y = 0.35; y < 1.2; y += 0.25) box(g, 0.03, 0.03, 0.4, C.woodLight, w / 2 + 0.02, y, d / 2 - 0.45);
      for (const z of [d / 2 - 0.65, d / 2 - 0.25]) box(g, 0.04, 1.35, 0.04, C.woodLight, w / 2 + 0.02, 0, z);
      break;
    }
    case 'office-chair': {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const leg = box(g, 0.03, 0.03, w * 0.45, C.dark, Math.sin(a) * w * 0.22, 0.04, Math.cos(a) * w * 0.22);
        leg.rotation.y = a;
      }
      cyl(g, 0.025, 0.025, 0.38, C.steel, 0, 0.06, 0, 10, 0.3);
      rounded(g, 0.48, 0.07, 0.46, 0.06, C.dark, 0, 0.44, 0.02);
      rounded(g, 0.44, 0.48, 0.06, 0.05, C.dark, 0, 0.55, -0.24);
      break;
    }
    case 'drying-rack': {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const leg = box(g, 0.02, 0.95, 0.02, C.steel, sx * (w / 2 - 0.05), 0, sz * 0.2, 0.3, 0.7);
        leg.rotation.x = sz * 0.22;
      }
      for (let z = -d / 2 + 0.05; z <= d / 2 - 0.05 + 1e-6; z += 0.06) box(g, w - 0.1, 0.006, 0.006, C.steel, 0, 0.9, z, 0.3, 0.7);
      box(g, 0.5, 0.3, 0.01, accent, -w / 4, 0.62, 0, 0.9);
      box(g, 0.35, 0.25, 0.01, C.offwhite, w / 5, 0.66, 0.06, 0.9);
      break;
    }
    case 'shoe-rack': {
      for (const y of [0.0, 0.24, 0.48]) box(g, w, 0.02, d, C.woodLight, 0, y, 0);
      for (const sx of [-1, 1]) box(g, 0.02, 0.5, d, C.woodLight, sx * (w / 2 - 0.01), 0, 0);
      const cols = ['#3a2a20', C.dark, '#c9b79c', accent];
      for (let i = 0; i < Math.floor(w / 0.2); i++) {
        box(g, 0.09, 0.08, d - 0.04, cols[i % 4], -w / 2 + 0.12 + i * 0.2, 0.02, 0, 0.8);
        box(g, 0.09, 0.07, d - 0.04, cols[(i + 2) % 4], -w / 2 + 0.12 + i * 0.2, 0.26, 0, 0.8);
      }
      break;
    }
    case 'coat-hooks': {
      const z0 = f.z ?? 0.85;
      box(g, w, 0.1, 0.02, C.woodLight, 0, z0 + 0.8, -d / 2 + 0.01);
      const n = Math.max(2, Math.round(w / 0.18));
      const cols = [accent, '#2c3e57', '#7d6a55', C.dark];
      for (let i = 0; i < n; i++) {
        const x = -w / 2 + (w / n) * (i + 0.5);
        const k = cyl(g, 0.015, 0.015, 0.08, C.woodDark, x, z0 + 0.85, -d / 2 + 0.06, 8);
        k.rotation.x = Math.PI / 2;
        if (i % 2 === 0) rounded(g, 0.3, 0.75, 0.12, 0.05, cols[i % 4], x, z0 + 0.06, -d / 2 + 0.1);
      }
      break;
    }
    case 'pram': {
      for (const sx of [-w / 2 + 0.2, w / 2 - 0.35]) for (const sz of [-1, 1]) {
        const wh = cyl(g, 0.14, 0.14, 0.03, C.black, sx, 0.14, sz * (d / 2 - 0.03), 20);
        wh.rotation.x = Math.PI / 2; wh.position.y = 0.14;
      }
      tube3(g, -w / 2 + 0.2, w / 2 - 0.35, d);
      rounded(g, w * 0.66, 0.32, d - 0.16, 0.12, '#2c3e57', -w / 2 + w * 0.36, 0.38, 0);
      const hood = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 10, 0, Math.PI, 0, Math.PI / 2), mat('#2c3e57', 0.8));
      hood.rotation.y = Math.PI / 2;
      hood.scale.set(1, 0.9, 0.95);
      hood.position.set(-w / 2 + 0.26, 0.68, 0);
      g.add(hood);
      for (const sz of [-1, 1]) box(g, 0.02, 0.02, 0.02, C.steel, w / 2 - 0.05, 0.98, sz * (d / 2 - 0.05));
      box(g, 0.03, 0.03, d - 0.1, C.dark, w / 2 - 0.05, 1.0, 0);
      for (const sz of [-1, 1]) {
        const bar = box(g, 0.02, 0.8, 0.02, C.steel, w / 2 - 0.2, 0.25, sz * (d / 2 - 0.05), 0.3, 0.8);
        bar.rotation.z = 0.35;
      }
      break;
    }
    case 'balcony-bbq': {
      // compact gas grill on a cart (front at +z): legs and lower shelf with a gas bottle,
      // firebox with a domed lid, fold-out side shelves and three knobs
      const fw = Math.min(w, Math.max(0.35, w * 0.55)), sw = (w - fw) / 2, top = 0.78;
      const lid = f.color ?? defaultColor(f.kind);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(g, 0.025, top - 0.2, 0.025, C.dark, sx * (fw / 2 - 0.04), 0.02, sz * (d / 2 - 0.06), 0.5, 0.4);
      for (const sx of [-1, 1]) {
        const wh = cyl(g, 0.05, 0.05, 0.03, C.black, sx * (fw / 2 - 0.04), 0, -d / 2 + 0.06, 16);
        wh.rotation.x = Math.PI / 2; wh.position.y = 0.05;
      }
      box(g, fw - 0.06, 0.02, d - 0.1, C.dark, 0, 0.14, 0, 0.6, 0.3);
      cyl(g, 0.11, 0.11, 0.32, '#5f6f7d', -fw * 0.12, 0.16, 0, 20, 0.4);
      cyl(g, 0.03, 0.03, 0.05, C.steel, -fw * 0.12, 0.48, 0, 10, 0.3);
      // firebox and front control panel
      box(g, fw, 0.2, d - 0.04, C.dark, 0, top - 0.2, 0, 0.5, 0.3);
      box(g, fw - 0.04, 0.08, 0.02, '#3a3c40', 0, top - 0.17, d / 2 - 0.02, 0.5, 0.3);
      for (const kx of [-fw * 0.25, 0, fw * 0.25]) {
        const k = cyl(g, 0.018, 0.018, 0.025, C.steel, kx, 0, d / 2 + 0.002, 12, 0.3);
        k.rotation.x = Math.PI / 2; k.position.y = top - 0.13;
      }
      // domed lid (half cylinder along x) with a steel handle and a thermometer
      const lh = Math.max(0.08, Math.min((d - 0.04) / 2, H - top - 0.02));
      const dome = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, fw, 24, 1, false, 0, Math.PI), mat(lid, 0.35, 0.3));
      dome.rotation.z = Math.PI / 2;
      dome.scale.set(lh, 1, (d - 0.04) / 2);
      dome.position.set(0, top, 0);
      dome.castShadow = true; dome.receiveShadow = true;
      g.add(dome);
      for (const sx of [-1, 1]) box(g, 0.015, 0.04, 0.04, C.steel, sx * fw * 0.3, top + lh * 0.25, (d - 0.04) / 2 * 0.9, 0.3, 0.8);
      box(g, fw * 0.62, 0.02, 0.02, C.steel, 0, top + lh * 0.25 + 0.03, (d - 0.04) / 2 * 0.9 + 0.03, 0.3, 0.8);
      cyl(g, 0.025, 0.025, 0.005, '#f2f0eb', 0, top + lh - 0.004, 0, 16, 0.3);
      // fold-out side shelves
      if (sw > 0.03) for (const sx of [-1, 1]) {
        box(g, sw, 0.018, d - 0.12, C.steel, sx * (fw / 2 + sw / 2), top - 0.03, 0, 0.4, 0.6);
        const brace = box(g, 0.012, 0.18, 0.012, C.dark, sx * (fw / 2 + sw * 0.45), top - 0.2, 0, 0.5, 0.4);
        brace.rotation.z = sx * 0.7;
      }
      break;
    }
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
  return g;
}

function tube3(g: THREE.Group, x0: number, x1: number, d: number) {
  for (const sz of [-1, 1]) box(g, x1 - x0, 0.02, 0.02, C.steel, (x0 + x1) / 2, 0.15, sz * (d / 2 - 0.05), 0.3, 0.8);
}

/** Height of the underside of a wall/ceiling item above the floor. */
export function elevation(f: Furniture): number {
  return f.z ?? DEF[f.kind]?.z ?? 0;
}

/**
 * The 3D object for a furniture item: a real model (GLB) when one has been added
 * for its kind, otherwise the built-in procedural model.
 */
function myItem3D(f: Furniture, h: number, floorHeight: number): THREE.Group | null {
  const it = myItem(f.kind);
  if (it?.like && DEF[it.like]) {
    // drawn as the built-in piece it is, in its own size and colour
    const like: Furniture = { ...f, kind: it.like, color: f.color ?? it.color };
    const inner = buildDetailed(like, floorHeight) ?? buildBuiltIn(like, floorHeight);
    inner.position.set(0, 0, 0); inner.rotation.set(0, 0, 0);
    const box = new THREE.Box3().setFromObject(inner);
    const bh = box.max.y - box.min.y;
    if (bh > 0.05 && Math.abs(bh - it.h) > 0.02) inner.scale.y = it.h / box.max.y;
    const outer = new THREE.Group();
    outer.add(inner);
    if (DEF[f.kind]?.wall) inner.position.y = elevation(f);
    return outer;
  }
  const g = buildMyItem(f.kind, f.w, f.d, h, f.color ?? defaultColor(f.kind));
  if (g && DEF[f.kind]?.wall) g.position.y = elevation(f);
  if (!g) return null;
  const outer = new THREE.Group();
  outer.add(g);
  return outer;
}

export function buildFurniture(f: Furniture, floorHeight: number): THREE.Group {
  let g: THREE.Group | null = null;
  const def = DEF[f.kind];
  if (isBike(f.kind)) {
    const b = specFor(f.kind, f.bikeId);
    g = buildBike(f, floorHeight, fittedModel(f.kind, b.len, b.bar, b.h));
  } else {
    const h = def?.h ?? 0.8;
    const custom = fittedModel(f.kind, f.w, f.d, h);
    if (custom) {
      custom.position.y = f.kind === 'bike-hoist' ? floorHeight - h : def?.wall || def?.ceiling || def?.onTop ? elevation(f) : 0;
      g = new THREE.Group();
      g.add(custom);
    } else g = buildShopItem(f.kind, { w: f.w, d: f.d, h }) ?? buildBikeGear(f, floorHeight) ?? buildDetailed(f, floorHeight) ?? myItem3D(f, h, floorHeight) ?? buildBuiltIn(f, floorHeight);
  }
  g.position.set(f.x, 0, f.y);
  g.rotation.y = (-f.rot * Math.PI) / 180;
  return g;
}
