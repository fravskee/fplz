// Post-processing: ambient occlusion, bloom, light shafts, tone mapping, and the
// lens effects (scan wave, arrival) that read world positions back from depth.
import { THREE } from './util.js';
import { U } from './materials.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (uniforms, fs, o = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VS, fragmentShader: 'varying vec2 vUv;\n' + fs, depthTest: false, depthWrite: false, ...o });
const u = v => ({ value: v });

export class Post {
  constructor(renderer, q) {
    this.r = renderer; this.q = q;
    this.quad = new THREE.Mesh(new THREE.BufferGeometry(), null); this.quad.frustumCulled = false;
    this.quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    this.quad.geometry.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    this.scn = new THREE.Scene(); this.scn.add(this.quad); this.cam = new THREE.Camera();
    const DEP = `uniform sampler2D tD; uniform mat4 uIP; vec3 vpos(vec2 uv){ float d=texture2D(tD,uv).r; vec4 p=uIP*vec4(vec3(uv,d)*2.-1.,1.); return p.xyz/p.w; }`;
    this.ao = pass({ tD: u(null), uIP: u(new THREE.Matrix4()), uP: u(new THREE.Matrix4()), uPx: u(new THREE.Vector2()) }, `${DEP}
      uniform mat4 uP; uniform vec2 uPx;
      void main(){
        vec2 U0=vUv-.5*uPx; float d0=texture2D(tD,U0).r; if(d0>=.99999){ gl_FragColor=vec4(1.); return; }
        vec3 p=vpos(U0), l=vpos(U0-vec2(uPx.x,0.)), r=vpos(U0+vec2(uPx.x,0.)), b=vpos(U0-vec2(0.,uPx.y)), t=vpos(U0+vec2(0.,uPx.y));
        vec3 dx=abs(l.z-p.z)<abs(r.z-p.z)?p-l:r-p, dy=abs(b.z-p.z)<abs(t.z-p.z)?p-b:t-p, n=normalize(cross(dx,dy));
        float a0=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283, R=mix(.55,2.6,clamp(-p.z/60.,0.,1.)), s=0.;
        for(int i=0;i<12;i++){ float k=(float(i)+.5)/12., a=a0+float(i)*2.39996; vec2 o=vec2(cos(a),sin(a))*sqrt(k)*R*.5*vec2(uP[0][0],uP[1][1])/-p.z;
          o=clamp(o,-.16,.16); vec2 q=U0+o; if(q.x<.002||q.x>.998||q.y<.002||q.y>.998) continue; vec3 v=vpos(q)-p; float L=length(v); s+=max(dot(v/max(L,1e-4),n)-.12,0.)*(1.-smoothstep(R*.6,R*1.6,L)); }
        gl_FragColor=vec4(vec3(clamp(1.-s/12.*2.5,0.,1.)),1.); }`);
    this.aoBlur = pass({ t: u(null), tD: u(null), uIP: u(new THREE.Matrix4()), uPx: u(new THREE.Vector2()) }, `${DEP} uniform sampler2D t; uniform vec2 uPx;
      void main(){ float z=vpos(vUv-.25*uPx).z,s=0.,w=0.; for(int i=-2;i<2;i++) for(int j=-2;j<2;j++){ vec2 o=(vec2(i,j)+.5)*uPx; float zz=vpos(vUv+o-.25*uPx).z, k=1./(.02+abs(zz-z)/(.02*abs(z)+.02)); s+=texture2D(t,vUv+o).r*k; w+=k; } gl_FragColor=vec4(vec3(s/w),1.); }`);
    this.down = pass({ t: u(null), uPx: u(new THREE.Vector2()), uT: u(0) }, `uniform sampler2D t; uniform vec2 uPx; uniform float uT;
      vec3 s(vec2 o){ return min(texture2D(t,vUv+o*uPx).rgb,vec3(24.)); }
      void main(){ vec3 c=(s(vec2(-1,-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1,1)))*.125+(s(vec2(-2,0))+s(vec2(2,0))+s(vec2(0,-2))+s(vec2(0,2)))*.0625+s(vec2(0))*.25;
        if(uT>0.){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(uT,uT*3.,l); } gl_FragColor=vec4(c,1.); }`);
    this.up = pass({ t: u(null), uPx: u(new THREE.Vector2()), uK: u(1) }, `uniform sampler2D t; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 c=texture2D(t,vUv).rgb*.25; for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) if(i!=0||j!=0) c+=texture2D(t,vUv+vec2(i,j)*uPx).rgb*((i==0||j==0)?.125:.0625); gl_FragColor=vec4(c*uK,1.); }`, { blending: THREE.AdditiveBlending, transparent: true });
    this.rays = pass({ t: u(null), tD: u(null), uS: u(new THREE.Vector2()), uA: u(0) }, `uniform sampler2D t,tD; uniform vec2 uS; uniform float uA;
      void main(){ vec2 d=(uS-vUv)/28.; vec2 p=vUv+d*fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00583)))); vec3 s=vec3(0.); float w=1.;
        for(int i=0;i<28;i++){ if(texture2D(tD,p).r>=.99999) s+=min(texture2D(t,p).rgb,vec3(3.))*w; w*=.955; p+=d; } float e=1.-smoothstep(.0,1.1,length(uS-vUv)); gl_FragColor=vec4(s/28.*uA*e,1.); }`);
    // Eye adaptation: a single pixel that drifts toward the average brightness of the view.
    this.lum = pass({ t: u(null), uK: u(1) }, `uniform sampler2D t; uniform float uK; void main(){ float s=0.,w=0.; for(int i=0;i<10;i++) for(int j=0;j<7;j++){ vec2 p=(vec2(i,j)+.5)/vec2(10.,7.); float k=1.3-length(p-vec2(.5,.45)); s+=log(clamp(dot(texture2D(t,p).rgb,vec3(.3,.6,.1)),.004,1.4))*k; w+=k; } gl_FragColor=vec4(vec3(exp(s/w)),uK); }`, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    this.lumRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); this.settle = 1;
    this.final = pass({ tL: u(this.lumRT.texture),
      t: u(null), tD: u(null), tAO: u(null), tB: u(null), tR: u(null), uIP: u(new THREE.Matrix4()), uIV: u(new THREE.Matrix4()), uExp: u(1), uTime: U.uTime, uAsp: u(1), uPx: u(new THREE.Vector2()),
      uScanO: u(new THREE.Vector3()), uScanR: u(-1), uScanA: u(0), uMode: u(0), uReveal: u(9999), uFade: u(0), uWarp: u(0), uAOk: u(1), uNight: u(0),
    }, `${DEP}
      uniform sampler2D t,tAO,tB,tR,tL; uniform mat4 uIV; uniform float uExp,uTime,uAsp,uScanR,uScanA,uMode,uReveal,uFade,uWarp,uAOk,uNight; uniform vec3 uScanO; uniform vec2 uPx;
      vec3 aces(vec3 x){ const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);
        x=a*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(b*x,0.,1.); }
      float line(float v,float w){ float f=abs(fract(v-.5)-.5)/max(fwidth(v),1e-4); return 1.-smoothstep(w,w+1.,f); }
      void main(){
        vec2 uv=vUv, c=uv-.5; float r2=dot(c*vec2(uAsp,1.),c*vec2(uAsp,1.));
        if(uWarp>0.){ uv=.5+c*(1.-uWarp*.35*(1.-r2)); }
        vec2 ca=c*r2*(.0018+uWarp*.05); vec3 col=vec3(texture2D(t,uv+ca).r,texture2D(t,uv).g,texture2D(t,uv-ca).b);
        float d=texture2D(tD,uv).r, sky=step(.99999,d); float ao=mix(1.,texture2D(tAO,uv).r,uAOk*(1.-sky));
        float lum=dot(col,vec3(.3,.6,.1)); col*=mix(vec3(1.),mix(vec3(ao),vec3(1.),vec3(.16,.09,.04)*(1.-ao)),.95-.45*smoothstep(.3,2.5,lum));
        col+=texture2D(tB,uv).rgb*.055+texture2D(tR,uv).rgb;
        float av=max(texture2D(tL,vec2(.5)).r,.004); col=aces(col*uExp*.92*clamp(pow(.36/av,.62),.86,mix(2.5,1.35,uNight)));
        col=mix(vec3(dot(col,vec3(.3,.59,.11))),col,1.10); col=mix(col,col*col*(3.-2.*col),.22);
        col=pow(col,vec3(1./2.2));
        vec3 HO=vec3(.42,.93,1.);
        if(uScanA>0.||uMode>0.||uReveal<4000.){
          vec4 wp4=uIV*vec4(vpos(uv),1.); vec3 wp=wp4.xyz; float dist=sky>.5?1e5:distance(wp,uScanO);
          float g=max(line(wp.x*.5,.4),line(wp.z*.5,.4)), ct=line(wp.y*2.,.3);
          float z0=vpos(uv).z, ed=0.; ed+=abs(vpos(uv+vec2(uPx.x,0.)).z+vpos(uv-vec2(uPx.x,0.)).z-2.*z0); ed+=abs(vpos(uv+vec2(0.,uPx.y)).z+vpos(uv-vec2(0.,uPx.y)).z-2.*z0); ed=(1.-sky)*smoothstep(.012,.05,ed/(abs(z0)*.6+.6));
          if(uScanA>0.){ float b=uScanR-dist, w=smoothstep(0.,.3,b)*exp(-max(b,0.)*.33)*uScanA; float rim=exp(-abs(b)*3.5)*uScanA; col+=HO*(w*(.10+.35*max(g,ct*.7)+.7*ed)+rim*.75)*(1.-sky); }
          if(uMode>0.){ float k=uMode*(1.-smoothstep(60.,150.,dist))*(1.-sky); col=mix(col,vec3(dot(col,vec3(.3,.59,.11)))*vec3(.78,.96,1.06),uMode*.38); col+=HO*k*(ed*.42+ct*.035); }
          if(uReveal<4000.){ float nz=fract(sin(dot(floor(wp.xz*1.5),vec2(12.99,78.23)))*43758.5)*9.; float b=(sky>.5?700.:dist)+nz-uReveal, un=smoothstep(0.,14.,b);
            vec3 hol=vec3(.008,.02,.04)+HO*(ed*.6+.16*max(g,ct*.6)*(1.-sky)*exp(-dist*.012)); col=mix(col,hol,un); col+=HO*exp(-abs(b-3.)*.3)*.55*(1.-sky*.6); }
        }
        if(uWarp>0.) col+=HO*uWarp*(.15+.6*pow(r2,.7)*(0.6+.4*sin(atan(c.y,c.x)*60.+uTime*20.)));
        col*=1.-.24*smoothstep(.15,.9,r2); 
        col+=(fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5)*.016;
        col=mix(col,vec3(.012,.026,.045),uFade);
        gl_FragColor=vec4(col,1.); }`);
    this.fx = this.final.uniforms;
  }
  size(w, h) {
    this.w = w; this.h = h; for (const k of ['rt', 'aoA', 'aoB', 'ra']) this[k]?.dispose(); this.mips?.forEach(m => m.dispose());
    const HF = { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: false }, RT = (a, b, o) => new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), o);
    this.rt = RT(w, h, { type: THREE.HalfFloatType, samples: this.q.msaa, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) });
    this.aoA = RT(w / 2, h / 2, { depthBuffer: false }); this.aoB = RT(w / 2, h / 2, { depthBuffer: false }); this.ra = RT(w / 4, h / 4, HF);
    this.mips = []; for (let i = 1; i <= 6; i++) this.mips.push(RT(w >> i, h >> i, HF));
  }
  draw(mat, target, clear = true) { this.quad.material = mat; this.r.setRenderTarget(target); const a = this.r.autoClear; this.r.autoClear = clear; this.r.render(this.scn, this.cam); this.r.autoClear = a; }
  render(scene, camera, sunDir, exposure) {
    const r = this.r, f = this.fx, D = this.rt.depthTexture;
    r.setRenderTarget(this.rt); r.render(scene, camera);
    if (this.q.ao) {
      const a = this.ao.uniforms; a.tD.value = D; a.uIP.value.copy(camera.projectionMatrixInverse); a.uP.value.copy(camera.projectionMatrix); a.uPx.value.set(1 / this.w, 1 / this.h); this.draw(this.ao, this.aoA);
      const b = this.aoBlur.uniforms; b.t.value = this.aoA.texture; b.tD.value = D; b.uIP.value.copy(camera.projectionMatrixInverse); b.uPx.value.set(2 / this.w, 2 / this.h); this.draw(this.aoBlur, this.aoB);
    }
    let src = this.rt.texture, W = this.w, H = this.h;
    this.mips.forEach((m, i) => { const q = this.down.uniforms; q.t.value = src; q.uPx.value.set(1 / W, 1 / H); q.uT.value = i ? 0 : 0.9; this.draw(this.down, m); src = m.texture; W = m.width; H = m.height; });
    for (let i = this.mips.length - 1; i > 0; i--) { const q = this.up.uniforms, m = this.mips[i]; q.t.value = m.texture; q.uPx.value.set(1 / m.width, 1 / m.height); this.draw(this.up, this.mips[i - 1], false); }
    const sp = sunDir.clone().multiplyScalar(1000).add(camera.position).project(camera), fw = camera.getWorldDirection(new THREE.Vector3()).dot(sunDir);
    const ra = this.q.rays && fw > 0.1 ? 0.20 * Math.min(1, (fw - 0.1) * 2) * Math.max(0, Math.min(1, (sunDir.y + 0.05) * 14)) : 0;
    const q = this.rays.uniforms; q.t.value = this.rt.texture; q.tD.value = D; q.uS.value.set(sp.x * 0.5 + 0.5, sp.y * 0.5 + 0.5); q.uA.value = ra; this.draw(this.rays, this.ra);
    this.lum.uniforms.t.value = this.rt.texture; this.lum.uniforms.uK.value = this.settle; this.draw(this.lum, this.lumRT, false); this.settle = 0.045;
    f.t.value = this.rt.texture; f.tD.value = D; f.tAO.value = this.aoB.texture; f.uAOk.value = this.q.ao ? 1 : 0; f.tB.value = this.mips[0].texture; f.tR.value = this.ra.texture;
    f.uIP.value.copy(camera.projectionMatrixInverse); f.uIV.value.copy(camera.matrixWorld); f.uExp.value = exposure; f.uAsp.value = this.w / this.h; f.uPx.value.set(1 / this.w, 1 / this.h);
    this.draw(this.final, null);
  }
}
