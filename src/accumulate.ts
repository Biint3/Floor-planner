// Photo-like stills: while nothing moves, the scene is drawn again and again, each time with the sun and the
// sky light coming from a slightly different direction, and the pictures are averaged. That gives soft
// shadows that sharpen towards contact, real shade in corners and under furniture, and clean edges.

import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import type { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { TexturePass } from 'three/examples/jsm/postprocessing/TexturePass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';

const halton = (i: number, b: number) => { let f = 1, r = 0; for (; i > 0; i = Math.floor(i / b)) { f /= b; r += f * (i % b); } return r; };

export class Accumulator {
  /** Pictures averaged for a finished still. */
  samples = 36;
  /** Brightens the still: with real shade it comes out a little darker than the plain frames. */
  gain = 1;
  /** In the rooms the even light is worked out ahead (roomlight.ts): no light from the sky here, but shade in the corners from this pass. */
  shade: GTAOPass | null = null;
  private shaded = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private n = 0;
  private sky = new THREE.DirectionalLight('#fffaf2', 1);
  private one = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  private sum = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  private mean = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
  private post: EffectComposer;
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  private flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private add: THREE.ShaderMaterial;
  private div: THREE.ShaderMaterial;

  constructor(private r: THREE.WebGLRenderer, private scene: THREE.Scene, private cam: THREE.PerspectiveCamera, private sun: THREE.DirectionalLight) {
    // adding into a full-float target needs blending support for it; half floats hold 36 pictures fine otherwise
    if (!r.extensions.has('EXT_float_blend') || !r.extensions.has('EXT_color_buffer_float')) this.sum.texture.type = THREE.HalfFloatType;
    const base = { uniforms: { t: { value: null as THREE.Texture | null }, k: { value: 1 } }, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 u; void main(){ gl_FragColor = vec4(min(texture2D(t, u).rgb * k, vec3(60.)), 1.); }' };
    this.add = new THREE.ShaderMaterial({ ...base, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this.div = new THREE.ShaderMaterial({ ...base, uniforms: { t: { value: null }, k: { value: 1 } }, blending: THREE.NoBlending });
    this.quad.frustumCulled = false;
    this.sky.castShadow = true;
    this.sky.shadow.mapSize.set(2048, 2048); this.sky.shadow.bias = -0.0005; this.sky.shadow.normalBias = 0.03;
    scene.add(this.sky, this.sky.target);
    this.post = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType }));
    this.post.setPixelRatio(1);
    this.post.addPass(new TexturePass(this.mean.texture));
    this.post.addPass(new UnrealBloomPass(new THREE.Vector2(512, 512), 0.14, 0.45, 1.6));
    this.post.addPass(new OutputPass());
  }

  /** Hands most of the even light over to the sky light, which casts shadows. Call after setting the hour. */
  light(hemi: THREE.HemisphereLight, indoors = false) {
    this.sky.visible = !indoors;
    if (indoors) return;
    this.sky.intensity = hemi.intensity * 0.72 + this.scene.environmentIntensity * 2;
    hemi.intensity *= 0.4; this.scene.environmentIntensity *= 0.45;
    this.sky.target.position.copy(this.sun.target.position);
    const c = this.sky.shadow.camera, R = this.sun.shadow.camera.right;
    c.left = c.bottom = -R; c.right = c.top = R; c.near = R * 0.3; c.far = R * 5; c.updateProjectionMatrix();
    this.rest();
  }
  private aim(x: number, z: number) {
    const R = this.sun.shadow.camera.right * 2.5;
    this.sky.position.set(x * R, Math.sqrt(Math.max(0, 1 - x * x - z * z)) * R, z * R).add(this.sky.target.position);
  }
  /** For plain frames: the sky from one place, with faint shadows. */
  private rest() { this.aim(0.3, 0.35); this.sky.shadow.intensity = 0.3; }

  /** Another grain in the shade for every picture, so that it evens out as they are averaged. */
  private stir(p: GTAOPass, i: number) {
    for (const m of [p.gtaoMaterial, p.pdMaterial]) {
      const now = m.uniforms.tNoise.value as THREE.DataTexture, all: THREE.DataTexture[] = (m.userData.grains ??= [now]);
      const k = i % 12;
      if (!all[k]) {
        const { data, width, height } = all[0].image as { data: Uint8Array; width: number; height: number }, turned = new Uint8Array(data.length), by = 4 * Math.round((k * width * height) / 12 + k * 7);
        for (let j = 0; j < data.length; j++) turned[j] = data[(j + by) % data.length];
        const t = new THREE.DataTexture(turned, width, height); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; all[k] = t;
      }
      m.uniforms.tNoise.value = all[k];
    }
  }

  get done() { return this.n >= this.samples; }
  /** Something moved: start over. The next plain frame casts the sun's shadows from its true place again. */
  reset() { if (this.n) this.r.shadowMap.needsUpdate = true; this.n = 0; }
  setSize(w: number, h: number) { for (const t of [this.one, this.sum, this.mean, this.shaded]) t.setSize(w, h); this.post.setSize(w, h); this.n = 0; }

  /** Draws one more picture and shows the average so far. False when the still is finished. */
  step(): boolean {
    if (this.done) return false;
    const { r, scene, cam, sun, sky } = this, i = ++this.n, w = this.one.width, h = this.one.height;
    const from = sun.position.clone();
    // the sun: a small disc, so shadows are crisp at the foot and soft further away
    const dir = from.clone().sub(sun.target.position), len = dir.length();
    const a = halton(i, 5) * Math.PI * 2, q = Math.sqrt(halton(i, 7)) * 0.022 * len;
    const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), up = side.clone().cross(dir).normalize();
    sun.position.addScaledVector(side, Math.cos(a) * q).addScaledVector(up, Math.sin(a) * q);
    // the sky: from a new direction every time
    const b = halton(i, 2) * Math.PI * 2, sin = Math.sqrt(halton(i, 3)) * 0.97;
    this.aim(Math.cos(b) * sin, Math.sin(b) * sin);
    sky.shadow.intensity = 1;
    cam.setViewOffset(w, h, halton(i, 2) - 0.5, halton(i, 3) - 0.5, w, h);
    r.shadowMap.needsUpdate = true;
    const clear = r.autoClear;
    r.setRenderTarget(this.one); r.clear(); r.render(scene, cam);
    const seen = this.shade ? this.shaded : this.one;
    if (this.shade) { this.stir(this.shade, i); this.shade.render(r, this.shaded, this.one, 0, false); }
    cam.clearViewOffset();
    sun.position.copy(from); sun.updateMatrixWorld();
    this.rest();

    r.autoClear = false;
    r.setRenderTarget(this.sum); if (i === 1) { r.setClearColor(0, 1); r.clear(); }
    this.add.uniforms.t.value = seen.texture; this.quad.material = this.add; r.render(this.quad, this.flat);
    // the first few are still patchy: leave the plain picture up until they even out
    // and each one after changes little: show every fourth
    if (i === this.samples || (i >= 8 && i % 4 === 0)) {
      this.div.uniforms.t.value = this.sum.texture; this.div.uniforms.k.value = this.gain / i; this.quad.material = this.div;
      r.setRenderTarget(this.mean); r.render(this.quad, this.flat);
      r.setRenderTarget(null);
      this.post.render();
    }
    r.setRenderTarget(null); r.autoClear = clear;
    return true;
  }
  /** Finishes the still at once (for saving it as a picture). */
  finish() { while (this.step()); }
}
