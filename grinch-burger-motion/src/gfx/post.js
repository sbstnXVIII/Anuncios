// Cadena de posprocesado.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/** fondo → capa gráfica trasera → escena 3D */
class LayeredPass extends Pass {
  constructor(layers) {
    super();
    this.layers = layers;
    this.needsSwap = false;
  }
  render(renderer, writeBuffer, readBuffer) {
    const prevAuto = renderer.autoClear;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    renderer.clear(true, true, true);
    renderer.render(this.layers.bg, this.layers.ortho);
    renderer.render(this.layers.back, this.layers.ortho);
    renderer.clearDepth();
    renderer.render(this.layers.scene, this.layers.camera);
    renderer.autoClear = prevAuto;
  }
}

class DOFPass extends Pass {
  constructor(camera, taps) {
    super();
    this.camera = camera;
    this.needsSwap = true;
    this.material = new THREE.ShaderMaterial({
      defines: { TAPS: taps },
      uniforms: {
        tDiffuse: { value: null }, tDepth: { value: null }, uNear: { value: 0.1 }, uFar: { value: 100 },
        uFocus: { value: 18 }, uRange: { value: 2.5 }, uAperture: { value: 0 }, uMax: { value: 14 }, uRes: { value: new THREE.Vector2(1, 1) },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D tDiffuse; uniform sampler2D tDepth; uniform float uNear, uFar, uFocus, uRange, uAperture, uMax; uniform vec2 uRes;
        varying vec2 vUv;
        float viewZ(float d){ return (uNear*uFar) / (uFar - d*(uFar-uNear)); }
        float coc(float d){
          if (d >= 0.99999) return 0.0;
          float z = viewZ(d);
          return clamp((abs(z - uFocus) - uRange) * uAperture, 0.0, 1.0) * uMax;
        }
        void main(){
          vec4 center = texture2D(tDiffuse, vUv);
          float cd = texture2D(tDepth, vUv).x;
          float cz = cd >= 0.99999 ? uFar : viewZ(cd);
          float cc = coc(cd);
          float scale = uRes.y / 1920.0;
          vec3 acc = center.rgb; float tot = 1.0;
          float a = fract(sin(dot(vUv*uRes, vec2(12.9898,78.233)))*43758.5453)*6.2831;
          for (int i = 1; i <= TAPS; i++) {
            float r = sqrt(float(i)/float(TAPS)) * uMax;
            a += 2.39996323;
            vec2 off = vec2(cos(a), sin(a)) * r * scale / uRes;
            vec2 uv = vUv + off;
            float sd = texture2D(tDepth, uv).x;
            float sz = sd >= 0.99999 ? uFar : viewZ(sd);
            float sc = coc(sd);
            float eff = sz < cz - 0.3 ? sc : min(sc, max(cc, 0.0));
            float w = smoothstep(r - 1.5, r + 0.5, eff);
            acc += mix(acc/tot, texture2D(tDiffuse, uv).rgb, w);
            tot += 1.0;
          }
          gl_FragColor = vec4(acc/tot, center.a);
        }`,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new FullScreenQuad(this.material);
  }
  setSize(w, h) { this.material.uniforms.uRes.value.set(w, h); }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.material.uniforms;
    u.tDiffuse.value = readBuffer.texture;
    u.tDepth.value = readBuffer.depthTexture;
    u.uNear.value = this.camera.near;
    u.uFar.value = this.camera.far;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
}

const FinalShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) },
    uRadial: { value: 0 }, uCenter: { value: new THREE.Vector2(0.5, 0.5) }, uCA: { value: 0 },
    uFlash: { value: 0 }, uFlashColor: { value: new THREE.Color('#ffffff') }, uVignette: { value: 0.45 },
    uGrain: { value: 0.03 }, uShockR: { value: 0 }, uShockA: { value: 0 }, uFade: { value: 0 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime, uRadial, uCA, uFlash, uVignette, uGrain, uShockR, uShockA, uFade;
    uniform vec2 uRes, uCenter; uniform vec3 uFlashColor; varying vec2 vUv;
    float h(vec2 p){ vec3 p3 = fract(vec3(p.xyx)*0.1031); p3 += dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
    void main(){
      vec2 asp = vec2(uRes.x/uRes.y, 1.0);
      vec2 uv = vUv;
      vec2 q = (uv - uCenter)*asp;
      float d = length(q);
      if (uShockA > 0.001) {
        float k = exp(-pow((d - uShockR)*16.0, 2.0));
        uv -= (q/max(d,1e-4))/asp * k * uShockA * 0.045;
      }
      vec2 dir = uv - uCenter;
      vec3 col;
      if (uRadial > 0.001) {
        col = vec3(0.0);
        float j = h(uv*uRes);
        for (int i = 0; i < 14; i++) {
          float s = 1.0 - uRadial * (float(i) + j) / 14.0 * 0.22;
          vec2 p = uCenter + dir*s;
          col += texture2D(tDiffuse, p).rgb;
        }
        col /= 14.0;
      } else {
        col = texture2D(tDiffuse, uv).rgb;
      }
      if (uCA > 0.001) {
        vec2 o = dir * uCA * 0.02;
        col.r = mix(col.r, texture2D(tDiffuse, uv + o).r, 0.85);
        col.b = mix(col.b, texture2D(tDiffuse, uv - o).b, 0.85);
      }
      float v = smoothstep(1.05, 0.35, length((vUv - 0.5)*vec2(1.25, 1.0)));
      col *= mix(1.0 - uVignette, 1.0, v);
      col = mix(col, uFlashColor, uFlash);
      col += (h(vUv*uRes + floor(uTime*24.0)*17.13) - 0.5) * uGrain;
      col *= 1.0 - uFade;
      gl_FragColor = vec4(col, 1.0);
    }`,
};

export function createPost(renderer, layers, { samples = 4, taps = 32, bloom = true } = {}) {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples });
  rt.depthTexture = new THREE.DepthTexture(size.x, size.y);
  rt.depthTexture.type = THREE.UnsignedIntType;
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(1);
  const layered = new LayeredPass(layers);
  const dof = new DOFPass(layers.camera, taps);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.26, 0.5, 1.08);
  bloomPass.enabled = bloom;
  const output = new OutputPass();
  const fx = new ShaderPass(FinalShader);
  composer.addPass(layered);
  composer.addPass(dof);
  composer.addPass(bloomPass);
  composer.addPass(output);
  composer.addPass(fx);

  return {
    composer, dof, bloom: bloomPass, fx: fx.uniforms,
    setSize(w, h) {
      composer.setSize(w, h);
      fx.uniforms.uRes.value.set(w, h);
    },
    render() {
      // sin apertura no hace falta pagar el coste del desenfoque
      dof.enabled = dof.material.uniforms.uAperture.value > 0.001;
      composer.render();
    },
  };
}
