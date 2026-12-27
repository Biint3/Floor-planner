// Development page: every catalogue item in 3D (?v=3d) or as the plan sees it (?v=top); &looks shows each finish, &w= and &d= set a size, &down opens or lowers it, &drape={…} sets the options of curtains. Not part of the build.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { CATALOG } from '../src/furniture';
import { looksFor } from '../src/looks';
import { pbrReady } from '../src/pbr';
import { buildModel } from '../src/three-furniture';
import type { Furniture } from '../src/model';

const q = new URLSearchParams(location.search), top = q.get('v') === 'top', want = q.get('k')?.split(','), S = +(q.get('s') ?? 300), cols = +(q.get('c') ?? 5);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(S, S); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1;
const sc = new THREE.Scene(); sc.background = new THREE.Color('#e9e6e0');
sc.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.03).texture; sc.environmentIntensity = 0.55;
const sun = new THREE.DirectionalLight('#fff3e0', 2.6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.01; sc.add(sun, sun.target);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshStandardMaterial({ color: '#cfc9be', roughness: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
const g = document.getElementById('g')!; g.style.gridTemplateColumns = `repeat(${cols},${S}px)`;
const items = CATALOG.filter((c) => !want || want.includes(c.kind)).flatMap((c) => (q.has('looks') ? looksFor(c.kind).map((look) => ({ ...c, look })) : [{ ...c, look: undefined }])), models: [string, THREE.Group][] = [];
let ms = 0;
for (const c of items) {
  const f = { id: 'x', kind: c.kind, x: 0, y: 0, rot: 0, w: +(q.get('w') ?? c.w), d: +(q.get('d') ?? c.d), finish: q.get('finish') ?? undefined, color: c.look?.color ?? q.get('color') ?? undefined, mat: c.look?.mat, drape: q.has('drape') ? JSON.parse(q.get('drape')!) : undefined, cushions: q.has('cushions') || undefined, down: q.has('down') || undefined } as unknown as Furniture;
  const t = performance.now(); try { models.push([c.look ? `${c.kind}: ${c.look.name}` : c.kind, buildModel(f, 2.5, top)]); } catch (e) { console.error(c.kind, (e as Error).stack); } const dt = performance.now() - t; ms += dt; if (dt > 150) console.log('slow', c.kind, dt | 0);
}
console.log('build ms', ms | 0);
await pbrReady();
for (const [k, m] of models) {
  sc.add(m); m.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3()), o = b.getCenter(new THREE.Vector3()), R = s.length() / 2;
  sun.target.position.copy(o); sun.position.copy(o).add(new THREE.Vector3(-0.5, 1.1, 0.55).multiplyScalar(R * 2.2)); const sh = sun.shadow.camera; sh.left = sh.bottom = -R * 1.2; sh.right = sh.top = R * 1.2; sh.near = 0.01; sh.far = R * 6; sh.updateProjectionMatrix();
  let cam: THREE.Camera;
  if (top) { const e = Math.max(s.x, s.z) * 0.56; cam = new THREE.OrthographicCamera(-e, e, e, -e, 0.01, 20); cam.position.set(o.x, 10, o.z); cam.up.set(0, 0, -1); cam.lookAt(o.x, 0, o.z); }
  else { cam = new THREE.PerspectiveCamera(26, 1, 0.05, 60); const yaw = +(q.get('yaw') ?? 0.6), el = +(q.get('el') ?? 0.42), D = R / Math.sin(0.227) * 0.93; cam.position.set(o.x + Math.sin(yaw) * Math.cos(el) * D, o.y + Math.sin(el) * D, o.z + Math.cos(yaw) * Math.cos(el) * D); cam.lookAt(o); }
  r.render(sc, cam);
  let tri = 0; m.traverse((x) => { const h = x as THREE.Mesh; if (h.isMesh) tri += (h.geometry.index?.count ?? h.geometry.getAttribute('position').count) / 3; });
  const fig = document.createElement('figure'), im = new Image(); im.src = r.domElement.toDataURL('image/jpeg', 0.9); im.width = S; fig.append(im); const cap = document.createElement('figcaption'); cap.textContent = `${k} ${(tri / 1000).toFixed(0)}k h${s.y.toFixed(2)}`; fig.append(cap); g.append(fig); sc.remove(m);
}
(window as any).done = true;
