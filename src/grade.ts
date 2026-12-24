// The last step of every 3D picture: tone mapping and, in the rooms, the look of a photo: deeper shadows, a little
// more colour, warm lights. Done in the pass that is there anyway, so it costs next to nothing.

import type * as THREE from 'three';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** How much of the photo look there is: 1 inside the rooms, 0 where the picture has to match the page around it. */
export const photoLook = { value: 0 };

export class GradedOutput extends OutputPass {
  constructor() {
    super();
    const m = (this as unknown as { material: THREE.RawShaderMaterial }).material, s = m.fragmentShader, end = s.lastIndexOf('}');
    m.uniforms.photoLook = photoLook;
    m.fragmentShader = s.slice(0, end).replace('varying vec2 vUv;', 'varying vec2 vUv;\nuniform float photoLook;') + `
      vec3 c = clamp( gl_FragColor.rgb, 0.0, 1.0 );
      // a soft S: shadows go down, the lightest tones stay where they are
      vec3 s = c * c * ( 3.0 - 2.0 * c );
      s = mix( c, s, 0.5 * ( 1.0 - 0.6 * c ) );
      float l = dot( s, vec3( 0.2126, 0.7152, 0.0722 ) );
      s = mix( vec3( l ), s, 1.06 );
      // warm middle tones; white stays white
      s *= mix( vec3( 1.0 ), vec3( 1.012, 1.0, 0.975 ), 4.0 * l * ( 1.0 - l ) );
      gl_FragColor.rgb = mix( gl_FragColor.rgb, clamp( s, 0.0, 1.0 ), photoLook );
    }`;
  }
}
