// Horneado de texturas procedurales en la GPU (nada de imágenes externas).
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export const GLSL_NOISE = /* glsl */ `
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3, p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 hash22(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); p3 += dot(p3, p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
float pnoise(vec2 uv, float per){
  vec2 p = uv*per; vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0);
  float a = hash12(mod(i, per)), b = hash12(mod(i+vec2(1,0), per));
  float c = hash12(mod(i+vec2(0,1), per)), d = hash12(mod(i+vec2(1,1), per));
  return mix(mix(a,b,u.x), mix(c,d,u.x), u.y);
}
float pfbm(vec2 uv, float per, int oct){
  float s = 0.0, a = 0.5, n = 0.0;
  for(int k=0;k<6;k++){ if(k>=oct) break; s += a*pnoise(uv, per); n += a; a *= 0.55; per *= 2.0; }
  return s/n;
}
float pworley(vec2 uv, float per){
  vec2 p = uv*per; vec2 i = floor(p); vec2 f = fract(p); float d = 8.0;
  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
    vec2 o = vec2(float(x), float(y)); vec2 cell = mod(i+o, per);
    vec2 pt = hash22(cell + 0.37); float r = length(o + pt - f); d = min(d, r);
  }
  return d;
}
`;

let quad = null;
export function bakeShader(renderer, width, height, fragment, {
  srgb = false, uniforms = {}, wrap = true,
} = {}) {
  const rt = new THREE.WebGLRenderTarget(width, height, {
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
    magFilter: THREE.LinearFilter,
  });
  rt.texture.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  rt.texture.wrapS = rt.texture.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  rt.texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const material = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: `precision highp float; varying vec2 vUv;\n${GLSL_NOISE}\n${fragment}`,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
  if (!quad) quad = new FullScreenQuad(material);
  quad.material = material;
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt);
  quad.render(renderer);
  renderer.setRenderTarget(prev);
  material.dispose();
  return rt.texture;
}

/** Textura de detalle repetible: R grano fino, G manchas medias, B grandes, A poros */
export function bakeDetail(renderer) {
  return bakeShader(renderer, 512, 512, /* glsl */ `
    void main(){
      float fine = pfbm(vUv, 48.0, 4);
      float mid  = pfbm(vUv + 0.31, 10.0, 4);
      float big  = pfbm(vUv + 0.73, 4.0, 3);
      vec2 warp = vec2(pfbm(vUv+0.11, 8.0, 3), pfbm(vUv+0.57, 8.0, 3)) - 0.5;
      float w1 = pworley(vUv + warp*0.05, 26.0);
      float w2 = pworley(vUv + warp*0.04 + 0.4, 58.0);
      float pores = min(smoothstep(0.08, 0.32, w1 + (pnoise(vUv, 13.0)-0.5)*0.25), smoothstep(0.05, 0.3, w2 + 0.08));
      gl_FragColor = vec4((fine-0.5)*1.6+0.5, (mid-0.5)*1.5+0.5, (big-0.5)*1.4+0.5, pores);
    }
  `);
}

/** Miga del corte del pan: albedo + normal */
export function bakeCrumb(renderer, base, deep, toast, seed = 0.0) {
  const uniforms = {
    cBase: { value: new THREE.Color(base) },
    cDeep: { value: new THREE.Color(deep) },
    cToast: { value: new THREE.Color(toast) },
    seed: { value: seed },
  };
  const heightGLSL = /* glsl */ `
    float crumbHeight(vec2 uv){
      vec2 warp = vec2(pfbm(uv+seed, 9.0, 3), pfbm(uv+seed+0.5, 9.0, 3)) - 0.5;
      float big = pworley(uv + warp*0.09 + seed, 11.0);
      float small = pworley(uv + warp*0.05 + seed*2.0, 34.0);
      float holeB = 1.0 - smoothstep(0.05, 0.30, big + (pnoise(uv+seed, 21.0)-0.5)*0.35);
      float holeS = 1.0 - smoothstep(0.05, 0.34, small);
      float fib = pfbm(uv*vec2(1.0,1.0)+seed, 40.0, 3);
      return clamp(0.62 + (fib-0.5)*0.55 - holeB*0.55 - holeS*0.22, 0.0, 1.0);
    }
  `;
  const map = bakeShader(renderer, 1024, 1024, /* glsl */ `
    uniform vec3 cBase, cDeep, cToast; uniform float seed;
    ${heightGLSL}
    void main(){
      float h = crumbHeight(vUv);
      float r = length(vUv - 0.5)*2.0;
      vec3 col = mix(cDeep, cBase, smoothstep(0.08, 0.72, h));
      col *= 0.9 + 0.22*pfbm(vUv+seed, 7.0, 4);
      float ring = smoothstep(0.78, 0.97, r + (pfbm(vUv+seed, 16.0, 3)-0.5)*0.18);
      col = mix(col, cToast, ring*0.85);
      float spots = smoothstep(0.58, 0.8, pfbm(vUv+0.2+seed, 6.0, 4)) * smoothstep(0.2, 0.9, r);
      col = mix(col, cToast*0.8, spots*0.45);
      gl_FragColor = vec4(col, 1.0);
    }
  `, { srgb: true, uniforms, wrap: false });
  const normalMap = bakeShader(renderer, 1024, 1024, /* glsl */ `
    uniform float seed;
    ${heightGLSL}
    void main(){
      float e = 1.0/1024.0;
      float hl = crumbHeight(vUv - vec2(e,0)), hr = crumbHeight(vUv + vec2(e,0));
      float hd = crumbHeight(vUv - vec2(0,e)), hu = crumbHeight(vUv + vec2(0,e));
      vec3 n = normalize(vec3((hl-hr)*5.0, (hd-hu)*5.0, 1.0));
      gl_FragColor = vec4(n*0.5+0.5, 1.0);
    }
  `, { uniforms: { seed: uniforms.seed }, wrap: false });
  return { map, normalMap };
}
