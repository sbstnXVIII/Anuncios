// Material PBR para alimentos: detalle triplanar (sin costuras), relieve y oclusión animable.
import * as THREE from 'three';

export function foodMaterial(params, detailTex, opts = {}) {
  const {
    scale = 0.45, albedoFine = 0.18, albedoMid = 0.12, albedoLarge = 0.1,
    roughVar = 0.2, bump = 0.6, bumpMid = 0.3, pores = 0.0, poreBump = 0.0,
    ao = null, spot = null, specTint = null,
  } = opts;
  const mat = new THREE.MeshPhysicalMaterial(params);
  const u = {
    uDetail: { value: detailTex },
    uScale: { value: scale },
    uAlb: { value: new THREE.Vector3(albedoFine, albedoMid, albedoLarge) },
    uRoughVar: { value: roughVar },
    uBump: { value: new THREE.Vector3(bump, bumpMid, poreBump) },
    uPores: { value: pores },
    uAOy: { value: new THREE.Vector2(ao ? ao.y0 : 0, ao ? ao.y1 : 1) },
    uAOFloor: { value: ao ? ao.floor : 1 },
    uAOAmt: { value: ao ? 1 : 0 },
    uSpotCol: { value: new THREE.Color(spot ? spot.color : 0x000000) },
    uSpot: { value: new THREE.Vector3(spot ? spot.amount : 0, spot ? spot.lo : 0.6, spot ? spot.hi : 0.75) },
    uSpecTint: { value: new THREE.Color(specTint || '#ffffff') },
  };
  mat.userData.u = u;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObjPos; varying vec3 vObjNormal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObjPos = transformed; vObjNormal = objectNormal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', /* glsl */ `#include <common>
        varying vec3 vObjPos; varying vec3 vObjNormal;
        uniform sampler2D uDetail; uniform float uScale; uniform vec3 uAlb; uniform float uRoughVar;
        uniform vec3 uBump; uniform float uPores; uniform vec2 uAOy; uniform float uAOFloor; uniform float uAOAmt;
        uniform vec3 uSpotCol; uniform vec3 uSpot; uniform vec3 uSpecTint;
        vec3 perturbFood(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float fd){
          vec3 sx = normalize(dFdx(surf_pos)); vec3 sy = normalize(dFdy(surf_pos));
          vec3 R1 = cross(sy, surf_norm); vec3 R2 = cross(surf_norm, sx);
          float fDet = dot(sx, R1) * fd;
          vec3 g = sign(fDet) * (dHdxy.x*R1 + dHdxy.y*R2);
          return normalize(abs(fDet)*surf_norm - g);
        }
        vec4 triDetail(vec3 p, vec3 w){
          return texture2D(uDetail, p.zy)*w.x + texture2D(uDetail, p.xz)*w.y + texture2D(uDetail, p.xy)*w.z;
        }`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        vec3 tw_ = pow(abs(normalize(vObjNormal)) + 1e-4, vec3(4.0)); tw_ /= (tw_.x+tw_.y+tw_.z);
        vec4 det1 = triDetail(vObjPos*uScale, tw_);
        vec4 det2 = triDetail(vObjPos*uScale*0.31 + 0.37, tw_);
        diffuseColor.rgb *= max(0.0, 1.0 + (det1.r-0.5)*uAlb.x + (det2.g-0.5)*uAlb.y*2.0 + (det2.b-0.5)*uAlb.z*2.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSpotCol, uSpot.x*smoothstep(uSpot.y, uSpot.z, det2.g*0.6+det1.g*0.4));
        diffuseColor.rgb *= 1.0 - uPores*(1.0 - det1.a);`)
      .replace('#include <roughnessmap_fragment>', /* glsl */ `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (det2.g-0.5)*uRoughVar*2.0 + (det1.r-0.5)*uRoughVar, 0.05, 1.0);`)
      .replace('#include <normal_fragment_maps>', /* glsl */ `#include <normal_fragment_maps>
        {
          float hgt = det1.r*uBump.x + det2.g*uBump.y*2.0 + det1.a*uBump.z;
          normal = perturbFood(-vViewPosition, normal, vec2(dFdx(hgt), dFdy(hgt)), faceDirection);
        }`)
      .replace('#include <aomap_fragment>', /* glsl */ `#include <aomap_fragment>
        {
          float ao = mix(1.0, mix(uAOFloor, 1.0, smoothstep(uAOy.x, uAOy.y, vObjPos.y)), uAOAmt);
          reflectedLight.indirectDiffuse *= ao;
          reflectedLight.directDiffuse *= mix(1.0, ao, 0.65);
          reflectedLight.indirectSpecular *= ao;
          reflectedLight.directSpecular *= mix(1.0, ao, 0.5);
          reflectedLight.directSpecular *= uSpecTint; reflectedLight.indirectSpecular *= uSpecTint;
          #ifdef USE_CLEARCOAT
            clearcoatSpecularDirect *= uSpecTint; clearcoatSpecularIndirect *= uSpecTint;
          #endif
        }`);
  };
  mat.customProgramCacheKey = () => 'food-v1';
  return mat;
}
