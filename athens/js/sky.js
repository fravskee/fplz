// Sky dome, sun and moon for Athens (38 N) in early April, stars, and both shadow maps.
import { THREE, lerp, smooth, clamp } from './util.js';
import { U } from './materials.js';

const C = h => new THREE.Color(h);
// Keyed on the sun's altitude in degrees.
const KEYS = [
  // alt, zenith, horizon, glow, sun colour, sun power, ambient sky, ambient ground, ambient power, haze
  [-18, '#04070f', '#0b1420', '#101a2a', '#9db8ff', 0, '#5a78b0', '#2a3040', 0.42, 0.00030],
  [-8, '#0c1735', '#33405f', '#8a5a58', '#ff7a3a', 0, '#5d74a8', '#3c3a44', 0.55, 0.00040],
  [-2, '#20386e', '#c08a7c', '#ff8b4a', '#ff6a2a', 0, '#7d8cc0', '#6a5450', 0.8, 0.00052],
  [3, '#2f5594', '#e8b48a', '#ffb066', '#ff9248', 2.6, '#8fa4d4', '#8a6a54', 0.95, 0.00055],
  [12, '#3b70b4', '#ead5b6', '#ffd79a', '#ffc27c', 4.6, '#9bb8e6', '#a08766', 1.1, 0.00046],
  [30, '#3a76c4', '#cbdfeb', '#fff0d0', '#ffe9c8', 5.4, '#a4c6f4', '#a8987a', 1.25, 0.00036],
  [70, '#3474c8', '#c0daec', '#fff6e4', '#fff3de', 5.8, '#a8ccf8', '#b0a488', 1.3, 0.00032],
].map(k => [k[0], ...k.slice(1, 5).map(C), k[5], C(k[6]), C(k[7]), k[8], k[9]]);

export const sky = { hour: 16.6, alt: 0, sunDir: new THREE.Vector3(), night: 0, lightDir: new THREE.Vector3() };
let dome, sun, hemi, farCam, farRT, farMat, lastFar = 99, lastDir = new THREE.Vector3();

export function sunAt(h) {
  const lat = 37.97 * Math.PI / 180, dec = 6.5 * Math.PI / 180, H = (h - 12) * 15 * Math.PI / 180;
  const y = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H);
  const e = -Math.cos(dec) * Math.sin(H), n = Math.sin(dec) * Math.cos(lat) - Math.cos(dec) * Math.sin(lat) * Math.cos(H);
  return new THREE.Vector3(e, y, -n).normalize();
}

export function initSky(scene, q) {
  dome = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uZenith: { value: C('#26c') }, uHorizon: U.uHorizon, uGlow: U.uGlow, uSunDir: U.uSunDir, uTime: U.uTime, uMoon: { value: new THREE.Vector3() }, uNight: { value: 0 }, uSunCol: { value: C('#fff') } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform vec3 uZenith,uHorizon,uGlow,uSunDir,uMoon,uSunCol; uniform float uTime,uNight;
      float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ float s=0.,a=.5; mat2 m=mat2(1.6,1.2,-1.2,1.6); for(int i=0;i<6;i++){ s+=a*n(p); p=m*p; a*=.5; } return s; }
      float h3(vec3 p){ p=fract(p*.3183+vec3(.71,.113,.419)); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 d=normalize(vD); float y=max(d.y,0.), s=max(dot(d,uSunDir),0.);
        vec3 c=mix(uHorizon,uZenith,pow(smoothstep(0.,.75,y),.55));
        c=mix(c,uGlow,pow(s,6.)*.7*exp(-y*3.2));
        c+=uGlow*(pow(s,48.)*.35+pow(s,420.)*1.2)*(1.-uNight);
        c+=uSunCol*smoothstep(.99985,.99993,s)*30.*step(0.,uSunDir.y+.02);
        if(d.y>0.){
          vec2 p=d.xz/(d.y+.16);
          float w=fb(p*1.1+vec2(uTime*.0035,0.)), hi=fb(p*vec2(.6,2.6)+vec2(4.+uTime*.002,w*1.4));
          float cu=smoothstep(.54,.86,w)*smoothstep(.02,.22,d.y), ci=smoothstep(.5,.95,hi)*.42*smoothstep(.08,.4,d.y);
          float lit=smoothstep(.3,.9,fb(p*1.1+uSunDir.xz*.18+vec2(uTime*.0035,0.)));
          vec3 cc=mix(mix(uGlow,vec3(1.),.45)*1.12,mix(uHorizon,uZenith,.35)*.95,lit*.7);
          cc=mix(cc,uHorizon*1.5+.012,uNight);
          c=mix(c,cc,clamp(cu*.8+ci,0.,.88));
          float clear=1.-clamp(cu+ci,0.,1.);
          vec3 q=d*170.; vec3 id=floor(q); float r=h3(id);
          float st=step(.9925,r)*smoothstep(.55,.0,length(fract(q)-.5)); st*=.6+.4*sin(uTime*2.+r*900.);
          float mw=pow(max(0.,1.-abs(dot(d,normalize(vec3(.55,.35,-.75))))*2.4),2.)*fb(d.xz*7.+d.y*5.);
          c+=uNight*clear*(st*vec3(.9,.95,1.1)*1.3+mw*vec3(.05,.06,.095)*1.5)*smoothstep(0.,.25,d.y);
        }
        float m=dot(d,uMoon); c+=uNight*(smoothstep(.99988,.99992,m)*vec3(1.6,1.6,1.45)*(.75+.35*n(d.xy*220.))+pow(max(m,0.),300.)*vec3(.12,.15,.22));
        if(d.y<0.) c=mix(c,uHorizon*.8,smoothstep(0.,-.1,d.y));
        gl_FragColor=vec4(c,1.);
      }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10; dome.layers.set(1); scene.add(dome);
  hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(hemi);
  sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; scene.add(sun, sun.target);
  const sc = sun.shadow; sc.mapSize.set(q.shadow, q.shadow); sc.camera.near = 20; sc.camera.far = 900; sc.bias = -0.00045; sc.normalBias = 0.045; sc.radius = 2.2;
  const R = 62; Object.assign(sc.camera, { left: -R, right: R, top: R, bottom: -R });
  farRT = new THREE.WebGLRenderTarget(q.far, q.far, { depthTexture: new THREE.DepthTexture(q.far, q.far, THREE.UnsignedIntType), generateMipmaps: false });
  farCam = new THREE.OrthographicCamera(-640, 640, 640, -640, 10, 2600);
  farMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false });
  U.uFarMap.value = farRT.depthTexture;
  sky.sun = sun; sky.hemi = hemi; sky.dome = dome;
}

export function setHour(h) {
  sky.hour = (h + 24) % 24; const d = sunAt(sky.hour); sky.sunDir.copy(d);
  const alt = sky.alt = Math.asin(d.y) * 180 / Math.PI; let i = 0; while (i < KEYS.length - 2 && alt > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = smooth(0, 1, clamp((alt - a[0]) / (b[0] - a[0]))), u = dome.material.uniforms;
  u.uZenith.value.lerpColors(a[1], b[1], t); U.uHorizon.value.lerpColors(a[2], b[2], t); U.uGlow.value.lerpColors(a[3], b[3], t);
  hemi.color.lerpColors(a[6], b[6], t); hemi.groundColor.lerpColors(a[7], b[7], t); hemi.intensity = lerp(a[8], b[8], t) * 1.6;
  U.uFogK.value = lerp(a[9], b[9], t); U.uSunDir.value.copy(d);
  sky.night = 1 - smooth(-12, -3, alt);
  u.uNight.value = sky.night;
  // Full moon stands opposite the sun.
  const moon = new THREE.Vector3(-d.x, Math.max(0.35, -d.y), -d.z * 0.6 + 0.3).normalize(); u.uMoon.value.copy(moon);
  if (alt > -3) {
    sky.lightDir.copy(d); if (sky.lightDir.y < 0.03) { sky.lightDir.y = 0.03; sky.lightDir.normalize(); }
    sun.color.lerpColors(a[4], b[4], t); sun.intensity = lerp(a[5], b[5], t);
  } else { sky.lightDir.copy(moon); sun.color.set('#9db4ff'); sun.intensity = 0.55 * (1 - smooth(-11, -4, alt)); }
  u.uSunCol.value.copy(sun.color);
}

const _r = new THREE.Vector3(), _u = new THREE.Vector3(), _m = new THREE.Matrix4();
export function updateSky(renderer, scene, cam, force) {
  dome.position.copy(cam.position);
  const L = sky.lightDir;
  // Snap the near shadow box to its texels so shadows do not shimmer.
  _m.lookAt(L, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); _r.setFromMatrixColumn(_m, 0); _u.setFromMatrixColumn(_m, 1);
  const f = new THREE.Vector3(); cam.getWorldDirection(f); f.y = 0; f.normalize();
  const c = cam.position.clone().addScaledVector(f, 26), px = 124 / sun.shadow.mapSize.x, a = c.dot(_r), b = c.dot(_u);
  c.addScaledVector(_r, Math.round(a / px) * px - a).addScaledVector(_u, Math.round(b / px) * px - b);
  sun.target.position.copy(c); sun.position.copy(c).addScaledVector(L, 420);
  sun.target.updateMatrixWorld();
  lastFar++;
  if (force || (lastFar > 12 && lastDir.distanceToSquared(L) > 1e-5)) {
    lastFar = 0; lastDir.copy(L);
    farCam.position.set(60, 30, 80).addScaledVector(L, 1300); farCam.lookAt(60, 30, 80); farCam.updateMatrixWorld();
    const vis = []; scene.traverse(o => { if (o.visible && (o.userData.noFar || (o.isMesh && !o.castShadow))) { vis.push(o); o.visible = false; } });
    const old = renderer.getRenderTarget(), sm = renderer.shadowMap.enabled, au = renderer.shadowMap.autoUpdate;
    scene.overrideMaterial = farMat; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(farRT); renderer.clear(); renderer.render(scene, farCam);
    renderer.setRenderTarget(old); scene.overrideMaterial = null; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = au;
    vis.forEach(o => o.visible = true);
    U.uFarMat.value.multiplyMatrices(farCam.projectionMatrix, farCam.matrixWorldInverse);
  }
}
