// 画面底层：一份模型、一张“姿态表”贴图、几种着色器。每样东西一次绘制，光影是提前算好的，运行时没有阴影和后处理。
import * as THREE from 'three';
import { PARTS, SHADOW, VERTS, INDEX } from './parts.js';
import { m4, trs, clamp } from './mat.js';
const N = PARTS.length, OBJ = {}; PARTS.forEach((p, i) => { const k = p.o + (p.s ? '*' : ''); (OBJ[k] ??= { ids: [], start: 1e9, end: 0 }).ids.push(i); OBJ[k].start = Math.min(OBJ[k].start, p.i); OBJ[k].end = Math.max(OBJ[k].end, p.i + p.c); });
export { PARTS, OBJ };
export const ID = {}; PARTS.forEach((p, i) => { ID[p.o + '.' + p.n] = i; });

const TONE = 'vec3 tone(vec3 x){return pow(clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.),vec3(.4545));}\n';
const VS = `precision highp float; precision highp int;
attribute vec4 aPos,aNor,aCol,aMat; attribute vec2 aUv; uniform highp sampler2D uPose; uniform mat4 uVP; uniform vec2 uShake; uniform float uTime,uCurl,uSway,uNear; uniform vec4 uCloth;
varying vec3 vN,vP,vC,vL; varying vec4 vM,vX; varying vec3 vT;
void main(){ int id=int(aPos.w+.5); vec4 a=texelFetch(uPose,ivec2(0,id),0),b=texelFetch(uPose,ivec2(1,id),0),c=texelFetch(uPose,ivec2(2,id),0); vX=texelFetch(uPose,ivec2(3,id),0); vec3 p=aPos.xyz/4000.,n=aNor.xyz; vL=p;
#ifdef HAND
  float k=max(0.,p.y-.25),q=uCurl*k*.62; if(p.x<.62){ float s=sin(q),co=cos(q); float r=k>0.&&abs(q)>.001?k/q:0.; if(r!=0.){ vec2 o=vec2(r*s,r*(1.-co)); p.y=.25+o.x-p.z*s; p.z=p.z*co-o.y; n=vec3(n.x,n.y*co-n.z*s,n.z*co+n.y*s);} }
#endif
#ifdef CLOTH
  // 窗帘：平时轻轻晃；挂杆一掉，每一处自己往下落，落到底就一层层堆起来
  float u=aUv.x,v=aUv.y; float w=uSway*(sin(uTime*1.15+u*5.)*.035+sin(uTime*.7+u*2.3+1.)*.03); p.z+=w*v*(1.-uCloth.x); p.x+=w*.6*v*(1.-uCloth.x);
  if(uCloth.x>0.){ float t=max(0.,uCloth.y-.05*(1.-u)); float tilt=(1.-u)*min(1.,t*7.)*.55, hang=smoothstep(.45,.62,v); float heap=mix(.66+.55*(.45-v)*step(v,.45)+.09*sin(u*15.+v*8.),.62-(v-.55)*1.75*(.55+.45*sin(u*3.1+.3)),hang); float y=p.y-tilt-13.*t*t; float s=clamp((heap+.6-y)*1.5,0.,1.); s=s*s*(3.-2.*s); y=max(y,heap); p.y=y; p.x+=s*((.5-u)*.12-.12+.13*sin(v*23.+u*4.)*(1.-hang)); p.z+=s*mix(.10+.24*sin(v*15.+u*12.)+.18,.80+.05*sin(u*34.),hang); n=normalize(mix(n,mix(vec3(cos(v*23.+u*4.)*.7,.8,.6+.5*sin(v*15.+u*12.)),vec3(.75*cos(u*34.),.2,.8),hang),s)); }
#endif
  vec4 h=vec4(p,1.); vec3 w3=vec3(dot(a,h),dot(b,h),dot(c,h)); vN=vec3(dot(a.xyz,n),dot(b.xyz,n),dot(c.xyz,n)); vP=w3; vC=aCol.rgb; vM=aMat; vT=vec3(aUv,aCol.a); vX.y*=aNor.w; gl_Position=uVP*vec4(w3,1.);
#ifdef FRONT
  { float nb=FRONT;
#ifdef HAND
  nb=uNear*mix(1.5,2.3,smoothstep(.1,-1.0,vL.y));
#endif
  vec4 nq=uVP*vec4(w3.xy,w3.z+nb,1.); gl_Position.z=nq.z/nq.w*gl_Position.w; }
#endif
  gl_Position.xy+=uShake*gl_Position.w; }`;
const FS = `precision highp float; uniform sampler2D uAtlas,uSpr; uniform float uMoon,uLamp,uPrint,uFlash; uniform vec4 uPrintUv; varying vec3 vN,vP,vC,vL,vT; varying vec4 vM,vX;
const vec3 ML=normalize(vec3(.50,.62,.60)),EYE=vec3(0.,2.,15.),LP=vec3(-1.84,.30,.05),LC=vec3(1.,.58,.24)*3.6,MC=vec3(.60,.80,1.22)*1.55,EC=vec3(.075,.105,.215)*1.15; ${TONE}
vec3 lin(vec3 c){return c*(c*(c*.305306+.682171)+.012523);}
void main(){
#ifdef CLOTH
  vec3 a=lin(vC);
#else
  vec3 a=lin(vC*texture2D(uAtlas,vT.xy).rgb);
#endif
  vec3 N=normalize(vN),V=normalize(EYE-vP); if(dot(N,V)<0.)N=-N; float g=vM.x,ss=vM.y*2.,ao=vT.z;
#ifdef FACE
  // 脸上的红掌印、头上的墙灰
  vec2 q=vL.xy+vec2(0.,-.9); if(uPrint>0.&&vX.w<-.5){ for(int i=0;i<2;i++){ vec2 c=i==0?vec2(-.60,-.20):vec2(.62,-.26); float r=i==0?.30:-.42,z=i==0?1.02:.92; if(i==1&&q.x<.12)continue; vec2 e=q-c; e=vec2(e.x*cos(r)-e.y*sin(r),e.x*sin(r)+e.y*cos(r))/z+.5; if(e.x>0.&&e.y>0.&&e.x<1.&&e.y<1.){ float m=texture2D(uSpr,uPrintUv.xy+vec2(e.x,1.-e.y)*uPrintUv.zw).a*clamp(uPrint*2.-float(i),0.,1.); m=smoothstep(.30,.62,m); a=mix(a,a*vec3(1.10,.22,.20),m*.88);} } }
#endif
  a=mix(a,vec3(.62,.64,.68),clamp(vX.z*(.35+.9*N.y),0.,.92));
  float im=vM.z*vM.z*4.,il=vM.w*vM.w*4.; vec3 bm=im*mix(vec3(.65,.91,1.86),vec3(.728,.97,1.48),smoothstep(.05,.6,im)),bl=il*LC*.435;
  float nl=clamp((dot(N,ML)+ss*.35)/(1.+ss*.35),0.,1.); vec3 am=MC*nl*.85+EC*(1.6+.8*N.y)*ao; vec3 L=LP-vP; float d2=dot(L,L); L*=inversesqrt(d2); float ll=clamp((dot(N,L)+.25+ss*.2)/(1.25+ss*.2),0.,1.); vec3 al=LC*ll*mix(.6,1.,ao)/(d2+.12)*.85;
  float mv=vX.x; vec3 em=mix(bm,am,mv),el=mix(bl,al,mv); float vis=mix(clamp(im*.9,0.,1.),nl>0.?1.:0.,mv); float pw=10.+90.*g; vec3 H=normalize(ML+V),H2=normalize(L+V);
  vec3 col=a*(em*uMoon+el*uLamp); col+=MC*uMoon*vis*g*.32*pow(max(dot(N,H),0.),pw)*nl; col+=LC*uLamp*g*.30*pow(max(dot(N,H2),0.),pw)/(d2+.12)*ll;
  float f=pow(1.-max(dot(N,V),0.),3.); col+=(MC*uMoon*.16+LC*uLamp*.02)*f*ao*(.4+g)*(1.+3.*max(vX.w,0.)); col+=a*max(vX.w,0.)*(.55+.45*N.z)*vec3(.95,.95,1.05)*ao;
  float e=vX.y; col=mix(col,a*mix(1.,1.5,step(.95,e)),clamp(e,0.,1.)); col+=a*uFlash; gl_FragColor=vec4(tone(col),1.); }`;
// 房间：月光一层、台灯一层、月光影子一层
const BGF = `precision highp float; uniform sampler2D uA,uB,uS; uniform float uMoon,uLamp,uFlash; varying vec2 vU; ${TONE}
void main(){ vec3 a=pow(texture2D(uA,vU).rgb,vec3(2.2))*2.,b=pow(texture2D(uB,vU).rgb,vec3(2.2))*2.; float s=texture2D(uS,vU).r; vec3 c=tone(a*uMoon*s+b*uLamp+a*uFlash); float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); gl_FragColor=vec4(c+(n-.5)/255.,1.); }`;
const SPV = `precision highp float; attribute vec2 aQ; attribute vec3 iP,iU,iV; attribute vec4 iR,iC; uniform mat4 uVP; varying vec2 vU; varying vec4 vC; void main(){ vec3 p=iP+iU*aQ.x+iV*aQ.y; vU=iR.xy+vec2(aQ.x*.5+.5,.5-aQ.y*.5)*iR.zw; vC=iC; gl_Position=uVP*vec4(p,1.); }`;
const SPF = `precision highp float; uniform sampler2D uSpr; varying vec2 vU; varying vec4 vC; void main(){ vec4 t=texture2D(uSpr,vU); float a=t.a*abs(vC.a); gl_FragColor=vec4(t.rgb*vC.rgb*a,vC.a<0.?0.:a); }`;   // 透明度写成负数 = 发光叠加

// 一次画完的贴片：灰尘、羽毛、火花、裂缝、影子都走这里
class Sprites {
  constructor(max, mat, order) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2)); g.setIndex([0, 1, 2, 2, 1, 3]); this.data = new Float32Array(max * 17); this.buf = new THREE.InstancedInterleavedBuffer(this.data, 17, 1); this.buf.setUsage(THREE.DynamicDrawUsage);
    [['iP', 3, 0], ['iU', 3, 3], ['iV', 3, 6], ['iR', 4, 9], ['iC', 4, 13]].forEach(e => g.setAttribute(e[0], new THREE.InterleavedBufferAttribute(this.buf, e[1], e[2]))); this.geo = g; this.max = max; this.n = 0; this.mesh = new THREE.Mesh(g, mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
  }
  begin() { this.n = 0; }
  // 位置、横轴、竖轴（半边长）、图块、颜色
  add(x, y, z, ux, uy, uz, vx, vy, vz, r, cr, cg, cb, ca) { if (this.n >= this.max) return; const d = this.data; let i = this.n++ * 17; d[i++] = x; d[i++] = y; d[i++] = z; d[i++] = ux; d[i++] = uy; d[i++] = uz; d[i++] = vx; d[i++] = vy; d[i++] = vz; d[i++] = r[0]; d[i++] = r[1]; d[i++] = r[2]; d[i++] = r[3]; d[i++] = cr; d[i++] = cg; d[i++] = cb; d[i] = ca; }
  end() { this.geo.instanceCount = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.buf.clearUpdateRanges?.(); if (this.buf.addUpdateRange) this.buf.addUpdateRange(0, this.n * 17); this.buf.needsUpdate = true; } }
}

export async function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.autoClear = false; renderer.info.autoReset = false; renderer.setClearColor(0x0a1030, 1);
  const load = (src, mip = false) => new Promise((ok, no) => new THREE.TextureLoader().load(src, t => { t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.magFilter = THREE.LinearFilter; t.flipY = false; ok(t); }, undefined, no));
  const [bin, tA, tB, tS, atlas, spr] = await Promise.all([fetch('./assets/models.bin').then(r => r.arrayBuffer()), load('./assets/room-moon.jpg'), load('./assets/room-lamp.jpg'), load('./assets/shadow.jpg'), load('./assets/atlas.jpg', true), load('./assets/sprites.png', true)]);
  let o = 0; const cut = (T, n) => { const a = new T(bin, o, n); o += a.byteLength; return a; };
  const at = { aPos: new THREE.BufferAttribute(cut(Int16Array, VERTS * 4), 4), aNor: new THREE.BufferAttribute(cut(Int8Array, VERTS * 4), 4, true), aCol: new THREE.BufferAttribute(cut(Uint8Array, VERTS * 4), 4, true), aUv: new THREE.BufferAttribute(cut(Uint16Array, VERTS * 2), 2, true), aMat: new THREE.BufferAttribute(cut(Uint8Array, VERTS * 4), 4, true) }, index = new THREE.BufferAttribute(cut(Uint16Array, INDEX), 1);
  // 姿态表：每个零件 4 个像素（3 行矩阵 + 状态：动过没有、发光、落灰、提亮）
  const pose = new Float32Array(N * 16), poseTex = new THREE.DataTexture(pose, 4, N, THREE.RGBAFormat, THREE.FloatType); poseTex.minFilter = poseTex.magFilter = THREE.NearestFilter; poseTex.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(360, 780, { depthBuffer: false, generateMipmaps: false }), paperRT = new THREE.WebGLRenderTarget(512, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), VP = new THREE.Matrix4();
  const U = { uPose: { value: poseTex }, uVP: { value: VP }, uShake: { value: new THREE.Vector2() }, uTime: { value: 0 }, uSway: { value: 1 }, uCurl: { value: 0 }, uNear: { value: 1 }, uCloth: { value: new THREE.Vector4() }, uAtlas: { value: atlas }, uSpr: { value: spr }, uMoon: { value: .62 }, uLamp: { value: 2 }, uPrint: { value: 0 }, uFlash: { value: 0 }, uPrintUv: { value: new THREE.Vector4() } };
  const shader = (defines, extra = {}) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, defines, ...extra }), base = shader({}), mats = { hand: shader({ HAND: 1, FRONT: '1.' }), trophy: shader({ FRONT: '4.' }), face: shader({ FACE: 1 }), cloth: shader({ CLOTH: 1 }, { side: THREE.DoubleSide }), 'lamp': shader({}, { side: THREE.DoubleSide }) };
  const scene = new THREE.Scene(), cam = new THREE.Camera(); scene.matrixAutoUpdate = false; const objs = {};
  const bg = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { uA: { value: tA }, uB: { value: tB }, uS: { value: rt.texture }, uMoon: U.uMoon, uLamp: U.uLamp, uFlash: U.uFlash, uR: { value: new THREE.Vector4(1, 1, 0, 0) } }, vertexShader: 'attribute vec2 aQ; uniform vec4 uR; varying vec2 vU; void main(){ vU=aQ*.5+.5; vU.y=1.-vU.y; gl_Position=vec4(aQ*uR.xy+uR.zw,.9999,1.); }', fragmentShader: BGF, depthTest: false, depthWrite: false })); bg.geometry.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), 2)); bg.geometry.setIndex([0, 1, 2, 2, 1, 3]); bg.frustumCulled = false; bg.renderOrder = -10; scene.add(bg);
  for (const k in OBJ) {
    if (k.startsWith('wing')) continue; const g = new THREE.BufferGeometry(); for (const a in at) g.setAttribute(a, at[a]); g.setIndex(index); g.setDrawRange(OBJ[k].start, OBJ[k].end - OBJ[k].start); const m = new THREE.Mesh(g, mats[k] || base); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 0; m.visible = false; objs[k] = m; scene.add(m);
  }
  // 翅膀：半透明，单独一种着色
  { const g = new THREE.BufferGeometry(); for (const a in at) g.setAttribute(a, at[a]); g.setIndex(index); g.setDrawRange(OBJ.wing.start, OBJ.wing.end - OBJ.wing.start);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uPose: U.uPose, uVP: U.uVP, uShake: U.uShake, uBlur: { value: 0 } }, side: THREE.DoubleSide, transparent: true, depthWrite: false, vertexShader: 'precision highp float; precision highp int; attribute vec4 aPos; attribute vec2 aUv; uniform highp sampler2D uPose; uniform mat4 uVP; varying vec2 vU; void main(){ int id=int(aPos.w+.5); vec4 h=vec4(aPos.xyz/4000.,1.); vec3 w=vec3(dot(texelFetch(uPose,ivec2(0,id),0),h),dot(texelFetch(uPose,ivec2(1,id),0),h),dot(texelFetch(uPose,ivec2(2,id),0),h)); vU=aUv; gl_Position=uVP*vec4(w,1.); }', fragmentShader: 'precision highp float; uniform float uBlur; varying vec2 vU; void main(){ float v=abs(vU.y-.5)*2.,u=vU.x; float e=smoothstep(.80,.97,v)+smoothstep(.93,1.,u); float a=.42+.40*e; float k=0.; for(int i=0;i<4;i++){ float s=float(i)*.26-.39; k=max(k,1.-smoothstep(.012,.035,abs((vU.y-.5)-s*sqrt(u)*.95))); } k=max(k,1.-smoothstep(.01,.03,abs(u-.62-.12*v))); a+=k*.26; vec3 c=mix(vec3(.80,.92,1.),vec3(1.),e*.7); c=mix(c,vec3(.52,.62,.92),k*.45); gl_FragColor=vec4(c,a*(1.-uBlur*.35)); }' })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 4; m.visible = false; objs.wing = m; scene.add(m); }
  const spm = (depth) => new THREE.ShaderMaterial({ uniforms: { uVP: U.uVP, uSpr: U.uSpr }, vertexShader: SPV, fragmentShader: SPF, transparent: true, depthWrite: false, depthTest: depth, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide });
  const under = new Sprites(40, spm(true), 1), over = new Sprites(240, spm(true), 6); scene.add(under.mesh, over.mesh);
  // 躲闪的拖尾
  const TR = 28, tg = new THREE.BufferGeometry(), tp = new Float32Array(TR * 2 * 3), tc = new Float32Array(TR * 2 * 4), ti = []; for (let i = 0; i < TR - 1; i++) { const a = i * 2; ti.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } tg.setAttribute('aP', new THREE.BufferAttribute(tp, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('aC', new THREE.BufferAttribute(tc, 4).setUsage(THREE.DynamicDrawUsage)); tg.setIndex(ti);
  const trail = new THREE.Mesh(tg, new THREE.ShaderMaterial({ uniforms: { uVP: U.uVP }, vertexShader: 'attribute vec3 aP; attribute vec4 aC; uniform mat4 uVP; varying vec4 vC; void main(){ vC=aC; gl_Position=uVP*vec4(aP,1.); }', fragmentShader: 'precision highp float; varying vec4 vC; void main(){ gl_FragColor=vC; }', transparent: true, depthWrite: false, side: THREE.DoubleSide })); trail.frustumCulled = false; trail.renderOrder = 3; trail.visible = false; scene.add(trail);
  // 伸出去的胳膊：一根弯的条纹袖管
  const AS = 24, AR = 18, ag = new THREE.BufferGeometry(), aq = [], ai = []; for (let i = 0; i <= AS; i++) for (let j = 0; j <= AR; j++) aq.push(i / AS, j / AR); for (let i = 0; i < AS; i++) for (let j = 0; j < AR; j++) { const a = i * (AR + 1) + j; ai.push(a, a + 1, a + AR + 1, a + 1, a + AR + 2, a + AR + 1); } ag.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(aq), 2)); ag.setIndex(ai);
  const AU = { uVP: U.uVP, uShake: U.uShake, uMoon: U.uMoon, uLamp: U.uLamp, p0: { value: new THREE.Vector3() }, p1: { value: new THREE.Vector3() }, p2: { value: new THREE.Vector3() }, uR: { value: .4 }, uL: { value: 6 }, uNear: U.uNear };
  const arm = new THREE.Mesh(ag, new THREE.ShaderMaterial({ uniforms: AU, side: THREE.DoubleSide, vertexShader: 'precision highp float; attribute vec2 aQ; uniform mat4 uVP; uniform vec2 uShake; uniform vec3 p0,p1,p2; uniform float uR,uNear; varying vec3 vN,vP; varying float vT; void main(){ float t=aQ.x,u=1.-t; vec3 c=p0*u*u+p1*2.*u*t+p2*t*t,d=normalize((p1-p0)*u+(p2-p1)*t+vec3(1e-4)); vec3 s=normalize(cross(d,vec3(0.,0.,1.))),b=cross(s,d); float a=aQ.y*6.28318; vN=s*cos(a)+b*sin(a); float r=uR*(1.12-.22*t)*(1.+.05*sin(t*40.)); vP=c+vN*r; vT=t; gl_Position=uVP*vec4(vP,1.); vec4 nq=uVP*vec4(vP.xy,vP.z+uNear*2.2*smoothstep(.05,.42,t),1.); gl_Position.z=nq.z/nq.w*gl_Position.w; gl_Position.xy+=uShake*gl_Position.w; }', fragmentShader: `precision highp float; uniform float uMoon,uLamp,uL; varying vec3 vN,vP; varying float vT; ${TONE} void main(){ float k=smoothstep(.62,.66,fract(vT*uL)); vec3 a=mix(vec3(.74,.81,.96),vec3(.078,.174,.58),k); vec3 N=normalize(vN); if(!gl_FrontFacing&&N.z<0.)N=-N; float nl=max(0.,dot(N,normalize(vec3(.5,.62,.6)))*.9+.1); vec3 L=vec3(-1.84,.3,.05)-vP; float d=dot(L,L); vec3 c=a*((vec3(.93,1.24,1.89)*nl*.85+vec3(.14,.19,.38))*uMoon+vec3(3.6,2.09,.86)*uLamp*max(0.,dot(N,L*inversesqrt(d))*.8+.2)/(d+.12)); gl_FragColor=vec4(tone(c),1.); }` })); arm.frustumCulled = false; arm.renderOrder = 2; arm.visible = false; scene.add(arm);
  // 拍扁以后的纸片
  const pg = new THREE.PlaneGeometry(2, 2, 10, 14), PU = { uVP: U.uVP, uM: { value: new THREE.Matrix4() }, uT: { value: paperRT.texture }, uBend: { value: 0 }, uWave: { value: 0 }, uFront: { value: 0 }, uMoon: U.uMoon };
  const paper = new THREE.Mesh(pg, new THREE.ShaderMaterial({ uniforms: PU, side: THREE.DoubleSide, transparent: true, vertexShader: 'uniform mat4 uVP,uM; uniform float uBend,uWave,uFront; varying vec2 vU; varying vec3 vN; void main(){ vec3 p=position; vU=uv; float y=(p.y+1.)*.5; float b=uBend*y*y; p.z+=b*.9; p.y-=abs(uBend)*y*y*.35; float w=uWave; p.z+=sin(p.x*2.2+w*1.7)*.10*abs(sin(w))+sin(p.y*2.6+w)*.12*sin(w*.7); vN=normalize(mat3(uM)*vec3(-cos(p.x*2.2+w*1.7)*.22*abs(sin(w)),-uBend*y*1.4-cos(p.y*2.6+w)*.3*sin(w*.7),1.)); vec4 w4=uM*vec4(p,1.); gl_Position=uVP*w4; vec4 nq=uVP*vec4(w4.xy,w4.z+uFront,1.); gl_Position.z=nq.z/nq.w*gl_Position.w; }', fragmentShader: `precision highp float; uniform sampler2D uT; varying vec2 vU; varying vec3 vN; ${TONE} void main(){ vec4 c=texture2D(uT,vU); float m=c.a; for(int i=0;i<14;i++){ float a=float(i)*.4488; m=max(m,texture2D(uT,vU+vec2(cos(a),sin(a))*.030).a); } m=smoothstep(.35,.65,m); if(m<.02)discard; vec3 N=normalize(vN); float l=.80+.28*dot(N,normalize(vec3(.3,.6,.7))); vec3 k=mix(vec3(1.,.985,.95),c.rgb/max(c.a,.001),smoothstep(.3,.8,c.a)); float cr=smoothstep(.012,.0,abs(vU.x-.5+.06*(vU.y-.5)))+smoothstep(.010,.0,abs(vU.y-.44-.08*(vU.x-.5))); if(!gl_FrontFacing)k=vec3(.96,.94,.90); gl_FragColor=vec4(k*l*(1.-.10*cr),m); }` })); paper.frustumCulled = false; paper.renderOrder = 5; paper.visible = false; scene.add(paper);
  // 月光影子：东西一坏，它的影子就从墙上淡掉。只有变化时才重画这一小张
  const sk = Object.keys(SHADOW), sg = new THREE.BufferGeometry(), sp = [], su = [], ss = new Float32Array(sk.length * 4).fill(1), si = []; sk.forEach((k, i) => { const [x, y, w, h, u, v, uw, vh] = SHADOW[k]; for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { sp.push((x + a * w) * 2 - 1, 1 - (y + b * h) * 2); su.push(u + a * uw, v + b * vh); } const q = i * 4; si.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); });
  sg.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(sp), 2)); sg.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(su), 2)); sg.setAttribute('aS', new THREE.BufferAttribute(ss, 1)); sg.setIndex(si); const sMesh = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: { uT: { value: tS } }, vertexShader: 'attribute vec2 aP,aU; attribute float aS; varying vec2 vU; varying float vS; void main(){ vU=aU; vS=aS; gl_Position=vec4(aP.x,-aP.y,0.,1.); }', fragmentShader: 'precision highp float; uniform sampler2D uT; varying vec2 vU; varying float vS; void main(){ gl_FragColor=vec4(vec3(mix(1.,texture2D(uT,vU).r,vS)),1.); }', transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor })); sMesh.frustumCulled = false; const sScene = new THREE.Scene(); sScene.add(sMesh); let sDirty = true;

  const world = {
    renderer, scene, cam, objs, pose, U, AU, PU, arm, paper, trail, under, over, spr, wingMat: objs.wing.material, view: { w: 1, h: 1, dpr: 1, k: 1, x: 0, y: 0 }, bgRect: bg.material.uniforms.uR.value,
    // 写一个零件的姿态；mode：动过没有、发光倍数、落灰、提亮
    set(id, m) { pose.set(m, id * 16); }, info(id, moved = 0, em = 1, dust = 0, boost = 0) { const i = id * 16 + 12; pose[i] = moved; pose[i + 1] = em; pose[i + 2] = dust; pose[i + 3] = boost; },
    hide(id) { pose.fill(0, id * 16, id * 16 + 12); }, show(k, v) { objs[k].visible = v; }, shadow(k, v) { const i = sk.indexOf(k); if (i < 0 || ss[i * 4] === v) return; ss.fill(v, i * 4, i * 4 + 4); sg.attributes.aS.needsUpdate = true; sDirty = true; }, dirty() { sDirty = true; },
    trailData: { p: tp, c: tc, n: TR, push() { tg.attributes.aP.needsUpdate = tg.attributes.aC.needsUpdate = true; } },
    // 设计画布 720×1560 铺满屏幕；镜头不动，只改取景范围
    size(w, h, dpr) { const v = world.view; v.w = w; v.h = h; v.dpr = dpr; const k = Math.min(Math.max(w / 720, h / 1560), h / 1190); v.k = k; v.x = (w - 720 * k) / 2; v.y = (h - 1560 * k) / 2; renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); const hx = w / k / 200, hy = h / k / 200, n = 2, f = 40, s = n / 15; VP.makePerspective(-hx * s, hx * s, (hy - 2) * s, (-hy - 2) * s, n, f); VP.multiply(new THREE.Matrix4().makeTranslation(0, -2, -15)); world.mainVP.copy(VP); world.bgRect.set(720 * k / w, 1560 * k / h, 0, 0); world.side = 720 * k < w - 1; },
    mainVP: new THREE.Matrix4(),
    toDesign(cx, cy) { const v = world.view; return [(cx - v.x) / v.k, (cy - v.y) / v.k]; }, toScreen(x, y) { const v = world.view; return [x * v.k + v.x, y * v.k + v.y]; },
    flush() { poseTex.needsUpdate = true; },
    // 把拍扁的蚊子照成一张贴纸
    snapPaper(draw) { const vis = new Map(); scene.children.forEach(m => { vis.set(m, m.visible); m.visible = false; }); draw(); objs.bug.visible = objs.wing.visible = true; poseTex.needsUpdate = true; VP.makeOrthographic(-1, 1, 1, -1, -20, 20); const k = [U.uMoon.value, U.uLamp.value]; U.uMoon.value = .8; U.uLamp.value = 0; renderer.setRenderTarget(paperRT); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null); renderer.setClearColor(0x0a1030, 1); [U.uMoon.value, U.uLamp.value] = k; VP.copy(world.mainVP); vis.forEach((v, m) => { m.visible = v; }); },
    render() { renderer.info.reset(); if (sDirty) { sDirty = false; renderer.setRenderTarget(rt); renderer.setClearColor(0xffffff, 1); renderer.clear(); renderer.render(sScene, cam); renderer.setRenderTarget(null); renderer.setClearColor(0x0a1030, 1); } renderer.clear(); renderer.render(scene, cam); },
    dispose() { renderer.dispose(); },
  };
  U.uPrintUv.value.set(0, 0, 1, 1); const I = m4(); for (let i = 0; i < N; i++) { const p = PARTS[i].p; trs(I, p[0], p[1], p[2]); world.set(i, I); world.info(i); }
  return world;
}
