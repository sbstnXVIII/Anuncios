// Fondo volumétrico: degradado, halo, rayos, humo, barrido de luz y apertura festiva.
import * as THREE from 'three';

export function createBackground() {
  const uniforms = {
    uTime: { value: 0 },
    uInner: { value: new THREE.Color('#0d3a1c') },
    uOuter: { value: new THREE.Color('#020803') },
    uGlow: { value: new THREE.Color('#5cff6a') },
    uGlowI: { value: 0 },
    uGlowPos: { value: new THREE.Vector2(0.5, 0.48) },
    uGlowSize: { value: 0.3 },
    uRays: { value: 0 },
    uSmoke: { value: 0 },
    uSweep: { value: -1 },
    uSweepI: { value: 0 },
    uWipe: { value: 0 },
    uFInner: { value: new THREE.Color('#e11d2e') },
    uFOuter: { value: new THREE.Color('#4a0309') },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime, uGlowI, uGlowSize, uRays, uSmoke, uSweep, uSweepI, uWipe;
      uniform vec3 uInner, uOuter, uGlow, uFInner, uFOuter;
      uniform vec2 uGlowPos;
      float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for(int k=0;k<4;k++){ s += a*n(p); p = p*2.03 + 17.1; a *= 0.5; } return s; }
      void main(){
        vec2 asp = vec2(0.5625, 1.0);
        vec2 p = (vUv - uGlowPos) * asp;
        float d = length(p);
        vec3 col = mix(uInner, uOuter, smoothstep(0.05, 0.62, length((vUv - vec2(0.5,0.52))*asp)));
        col += uGlow * uGlowI * exp(-d*d/(uGlowSize*uGlowSize));
        if (uRays > 0.001) {
          float a = atan(p.y, p.x);
          float r1 = smoothstep(0.35, 0.95, sin(a*13.0 + uTime*0.18)*0.5+0.5);
          float r2 = smoothstep(0.5, 1.0, sin(a*29.0 - uTime*0.27 + 1.7)*0.5+0.5);
          float falloff = smoothstep(0.02, 0.25, d) * (1.0 - smoothstep(0.3, 0.95, d));
          col += uGlow * (r1*0.75 + r2*0.35) * falloff * uRays;
        }
        if (uSmoke > 0.001) {
          vec2 q = vUv*asp*vec2(3.2, 2.4);
          vec2 w = vec2(fbm(q + vec2(uTime*0.07, -uTime*0.11)), fbm(q + vec2(3.1 - uTime*0.05, 1.3 - uTime*0.09)));
          float s = fbm(q*1.2 + w*2.2 + vec2(0.0, -uTime*0.16));
          float band = exp(-pow((vUv.y - 0.36)*2.6, 2.0));
          col += mix(uGlow, vec3(0.55,0.75,0.55), 0.6) * pow(smoothstep(0.35, 0.9, s), 1.6) * uSmoke * (0.25 + 0.75*band);
        }
        if (uSweepI > 0.001) {
          float x = vUv.x*0.5625 + (vUv.y - 0.5)*0.32;
          float c = uSweep*0.75 - 0.1;
          float beam = exp(-pow((x - c)*7.0, 2.0)) + 0.55*exp(-pow((x - c)*26.0, 2.0));
          beam *= 0.75 + 0.25*fbm(vec2(vUv.y*5.0 - uTime*0.6, x*9.0));
          col += uGlow * beam * uSweepI;
        }
        if (uWipe > 0.001) {
          vec2 q = (vUv - vec2(0.5, 0.46))*asp;
          float rr = length(q);
          float R = uWipe*1.35;
          float ang = atan(q.y,q.x);
          float wob = sin(ang*9.0 + uTime*3.0)*0.006 + sin(ang*17.0 - uTime*2.0)*0.004;
          float inside = 1.0 - smoothstep(R - 0.003, R + 0.003, rr + wob);
          vec3 fc = mix(uFInner, uFOuter, smoothstep(0.02, 0.6, rr));
          float a = atan(q.y,q.x);
          float ry = smoothstep(0.45, 0.62, sin(a*16.0 + uTime*0.22)*0.5+0.5);
          fc += vec3(0.16,0.03,0.02) * ry * smoothstep(0.08, 0.22, rr) * (1.0 - smoothstep(0.25, 0.7, rr));
          fc += vec3(1.0,0.55,0.25) * 0.16 * exp(-rr*rr/0.05);
          col = mix(col, fc, inside);
          float edge = exp(-pow((rr + wob - R)*70.0, 2.0)) * step(uWipe, 0.995);
          col += vec3(1.0, 0.8, 0.35) * edge * 1.4;
          float edge2 = exp(-pow((rr + wob - R*0.86)*90.0, 2.0)) * step(uWipe, 0.995);
          col += vec3(0.55, 0.95, 0.2) * edge2;
        }
        col += (h(vUv*1931.0 + fract(uTime)) - 0.5) / 255.0;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return { scene, uniforms };
}
