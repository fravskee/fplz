// All world materials share one shader patch: long-range shadows, dim interiors,
// and haze that takes its colour from the sky.
import { THREE } from './util.js';
import { TEX, leaves } from './textures.js';

export const U = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
  uHorizon: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uFogK: { value: 0.0004 },
  uFarMap: { value: null }, uFarMat: { value: new THREE.Matrix4() },
  uRoomInv: { value: Array.from({ length: 4 }, () => new THREE.Matrix4()) },
  uRoomHalf: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
  uRoomP: { value: Array.from({ length: 4 }, () => new THREE.Vector4(1, 1, 1, 0)) },
};

const FRAG_HEAD = `
varying vec3 vWPos;
uniform vec3 uSunDir, uHorizon, uGlow; uniform float uFogK, uTime;
uniform highp sampler2D uFarMap; uniform mat4 uFarMat;
uniform mat4 uRoomInv[4]; uniform vec4 uRoomHalf[4]; uniform vec4 uRoomP[4];
float farShadow(vec3 p){
  vec3 q=(uFarMat*vec4(p,1.)).xyz*.5+.5;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.||q.z>1.) return 1.;
  float s=0.; vec2 t=1./vec2(textureSize(uFarMap,0));
  for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) s+=step(q.z-.0011,texture2D(uFarMap,q.xy+vec2(i,j)*t).r);
  return s/9.;
}
float roomAmb(vec3 p){
  float a=1.;
  for(int i=0;i<4;i++){ vec3 h=uRoomHalf[i].xyz, q=(uRoomInv[i]*vec4(p,1.)).xyz;
    if(abs(q.x)<h.x&&abs(q.y)<h.y&&abs(q.z)<h.z){ float t=dot(q.xz/h.xz,uRoomP[i].zw)*.5+.5; a=min(a,mix(uRoomP[i].x,uRoomP[i].y,t*t)); } }
  return a;
}
vec3 haze(vec3 c, vec3 p){
  vec3 d=p-cameraPosition; float L=length(d); d/=max(L,.001);
  float g=pow(max(dot(d,uSunDir),0.),6.);
  return mix(c,mix(uHorizon,uGlow,g*.7),.86*(1.-exp(-L*uFogK*(.55+.9*exp(-max(p.y,0.)*.012)))));
}
`;

const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
  /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( directionalShadowMap[^;]*vDirectionalShadowCoord\[ i \] \)) : 1\.0;/,
  `{ vec2 sc=abs(vDirectionalShadowCoord[ i ].xy-.5)*2.; float fd=smoothstep(.72,.96,max(sc.x,sc.y));
     float sh=1.; if(receiveShadow){ if(fd<1.) sh=$1; if(fd>0.) sh=mix(sh,farShadow(vWPos),fd); }
     directLight.color*=sh; }`);
if (!lights.includes('farShadow')) console.warn('Shadow patch did not apply');

export function patch(mat, extra) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, extra?.uniforms || {});
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWPos; uniform float uTime;\n${extra?.vhead || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${extra?.vert || ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          wp=instanceMatrix*wp;
        #endif
        vWPos=(modelMatrix*wp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_HEAD}\n${extra?.fhead || ''}`)
      .replace('#include <lights_fragment_begin>', lights)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 wn=inverseTransformDirection(normal,viewMatrix); float ra=pow(roomAmb(vWPos+wn*.08),.62);
          reflectedLight.indirectDiffuse=mix(vec3(dot(reflectedLight.indirectDiffuse,vec3(.3,.5,.2)))*vec3(1.1,1.,.86),reflectedLight.indirectDiffuse,smoothstep(.3,1.,ra))*ra; reflectedLight.indirectSpecular*=max(ra,.25); }`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n gl_FragColor.rgb=haze(gl_FragColor.rgb,vWPos);`);
    extra?.edit?.(sh);
  };
  mat.customProgramCacheKey = () => extra?.key || 'std';
  return mat;
}

const cache = {}, texCache = {};
const tex = n => texCache[n] || (texCache[n] = TEX[n]());

// Warm surroundings for gold and bronze to reflect.
let env = null;
export function makeEnv(renderer) {
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(10, 24, 16), c = [], p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 10, a = Math.atan2(p.getZ(i), p.getX(i)), k = Math.max(0, Math.cos(a)) ** 6 * Math.max(0, 1 - Math.abs(y - 0.25) * 2.2) * 6;
    const b = y > 0 ? 0.55 + y * 0.35 : 0.2; c.push(b * 0.95 + k, b * 0.9 + k * 0.85, b * 0.85 + k * 0.6);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer); env = pm.fromScene(s, 0.04).texture; pm.dispose();
}

const DEF = {
  marble: { tex: 'marble', s: 4, nrm: 0.5 }, ashlar: { tex: 'ashlar', s: 3.2, nrm: 0.8 }, poros: { tex: 'poros', s: 2.6, nrm: 0.9 },
  rubble: { tex: 'rubble', s: 2.4, nrm: 1 }, plaster: { tex: 'plaster', s: 4, nrm: 0.8 }, tile: { tex: 'tile', s: 1.5, nrm: 1 },
  marbletile: { tex: 'tile', s: 2, nrm: 0.8 }, wood: { tex: 'wood', s: 1.2, nrm: 0.8 }, cloth: { tex: 'cloth', s: 0.7, nrm: 0.5, side: 2 },
  clay: { tex: 'plaster', s: 1, nrm: 0.4, rough: 0.8 }, dirt: { tex: 'dirt', s: 3, nrm: 1 }, rock: { tex: 'rock', s: 5, nrm: 1 },
  gold: { tex: 'metal', s: 2, metal: 1, rough: 0.55, env: 1.1, nrm: 0.3 }, bronze: { tex: 'metal', s: 2, metal: 0.95, rough: 0.8, env: 0.75, nrm: 0.4 },
  paint: { tex: 'plaster', s: 6, nrm: 0.3, rough: 0.8 }, skin: { rough: 0.75 }, awning: { tex: 'cloth', s: 0.9, nrm: 0.5, side: 2, wind: 1 },
  water: { rough: 0.08, metal: 0.35, env: 0.8 },
  glow: { emissive: 0xffa040, eint: 6, noCast: true },
};
export function M(name) {
  if (cache[name]) return cache[name];
  const d = DEF[name], t = d.tex ? tex(d.tex) : null;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: d.rough ?? 1, metalness: d.metal || 0, side: d.side || 0 });
  if (t) { m.map = t.map; m.normalMap = t.normalMap; m.roughnessMap = t.roughnessMap; m.normalScale.set(d.nrm, d.nrm); }
  if (d.env) { m.envMap = env; m.envMapIntensity = d.env; }
  if (d.emissive) { m.emissive.set(d.emissive); m.emissiveIntensity = d.eint; }
  if (d.side) m.shadowSide = THREE.DoubleSide;
  m.userData = { s: d.s || 1, noCast: d.noCast }; m.name = name;
  patch(m, d.wind ? { key: 'awning', vert: 'transformed.y+=sin(uTime*1.3+position.x*1.7+position.z*2.3)*.035;' } : null);
  return cache[name] = m;
}
// A material around one painted or relief image.
export function picture(map, o = {}) {
  const m = new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? 0.85, vertexColors: true, metalness: o.metal || 0, side: o.side || 0, transparent: !!o.transparent, alphaTest: o.alphaTest || 0 });
  if (o.normalMap) { m.normalMap = o.normalMap; m.normalScale.set(o.nrm || 1, o.nrm || 1); }
  if (o.metal) { m.envMap = env; }
  m.userData = { s: 1 }; return patch(m);
}
export function foliage(kind) {
  const m = new THREE.MeshStandardMaterial({ map: leaves(kind), alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9, vertexColors: true });
  m.userData = { s: 1 };
  return patch(m, {
    key: 'leaf', vhead: 'attribute float aSway;',
    vert: `{ vec3 ip=vec3(0.);
      #ifdef USE_INSTANCING
       ip=instanceMatrix[3].xyz;
      #endif
      float w=sin(uTime*1.1+ip.x*.3+position.y*.6)+.5*sin(uTime*2.7+ip.z*.5+position.x*2.);
      transformed.xz+=vec2(w,w*.6)*aSway*.05; }`,
    edit: sh => {
      // Leaves glow a little when lit from behind, and never flip to black.
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal); vec3 nonPerturbedNormal=normal;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>')
        .replace('gl_FragColor.rgb=haze(', 'gl_FragColor.rgb+=diffuseColor.rgb*pow(max(dot(normalize(vWPos-cameraPosition),uSunDir),0.),3.)*uGlow*.35; gl_FragColor.rgb=haze(');
    },
  });
}
