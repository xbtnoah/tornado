import * as THREE from 'three';
import { common, H } from './glsl.js';
import { Sound } from './sound.js';

const Q = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
const LOW = Q.has('low') || MOBILE;

const V2 = THREE.Vector2, V3 = THREE.Vector3;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const R = (a, b) => a + (b - a) * rnd(), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, k) => a + (b - a) * k;

// ───────────────────────── moods
const hex = (h, k = 1) => new THREE.Color(h).multiplyScalar(k);
const MOOD = {
  dark: { sun: hex('#ffa865', 1.7), amb: hex('#66587f', .8), fog: hex('#57384a', .85), sky0: hex('#c0693f', .75), sky1: hex('#17141f', .8), f0: hex('#07070b'), f1: hex('#5d5668', .75), L: [-.72, .42, .3] },
  blue: { sun: hex('#ffdfa6', 1.7), amb: hex('#7ea2cf', .72), fog: hex('#5f86ad', .62), sky0: hex('#8fb4cf', .85), sky1: hex('#1d3654', .8), f0: hex('#0a1730'), f1: hex('#5f86b8', 1), L: [-.55, .7, .45] },
};

// ───────────────────────── renderer
const canvas = document.querySelector('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: Q.has('still'), powerPreference: 'high-performance' });
renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(42, 1, .5, 600);

const U = {
  uT: { value: 0 }, uS: { value: 0 }, uR: { value: 2.3 }, uW: { value: 0 }, uFlash: { value: 0 }, uSpin: { value: 1 },
  uP: { value: new V2(-20, 14) }, uV: { value: new V2() }, uSun: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() },
  uFog: { value: new THREE.Color() }, uL: { value: new V3() }, uFlashPos: { value: new V3(0, 10, 0) },
  uSky0: { value: new THREE.Color() }, uSky1: { value: new THREE.Color() }, uF0: { value: new THREE.Color() }, uF1: { value: new THREE.Color() },
};
const mat = (vs, fs, u = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: common + vs, fragmentShader: common + fs, uniforms: { ...U, ...u }, side: THREE.DoubleSide, ...o });

// ───────────────────────── layout (x,z)
const POND = { x: 9, z: -19, a: 13, b: 8.5 };
const FOREST = { x: 17, z: 5, r: 12.5 };
const inPond = (x, z, m = 1) => ((x - POND.x) / (POND.a * m)) ** 2 + ((z - POND.z) / (POND.b * m)) ** 2 < 1;
const HOUSES = [[-25, -14, .4], [-19, -20, -.5], [-31, -21, .9], [-22, -28, .1], [-34, -11, -.3], [-14, -30, .7], [-29, -32, -.8], [33, -14, .6], [38, -22, -.2], [-37, 10, .5]].map(([x, z, r]) => ({ x, z, r }));
const MILL = { x: -38, z: -2 };
const COWS = [[-9, -9], [-12, -6], [-6, -5], [30, -4], [27, -9]];
const trees = [];
for (let i = 0; trees.length < 92 && i < 4000; i++) {
  const a = rnd() * 6.283, r = Math.sqrt(rnd()) * FOREST.r, x = FOREST.x + Math.cos(a) * r * 1.12, z = FOREST.z + Math.sin(a) * r * .86;
  if (trees.every(t => Math.hypot(t.x - x, t.z - z) > 1.75)) trees.push({ x, z, s: R(.85, 1.35) });
}
for (let i = 0; i < 700 && trees.length < 128; i++) {
  const x = R(-54, 54), z = R(-46, 36);
  if (inPond(x, z, 1.25) || Math.abs(x) < 24 && z > 12 || HOUSES.some(h => Math.hypot(h.x - x, h.z - z) < 4.5) || Math.hypot(x - FOREST.x, z - FOREST.z) < 16) continue;
  if (Math.hypot(x, z) < 26 && rnd() < .8) continue;
  if (trees.every(t => Math.hypot(t.x - x, t.z - z) > 3)) trees.push({ x, z, s: R(.7, 1.3) });
}
const TN = 128; trees.length = Math.min(trees.length, TN);
const strip = new Float32Array(TN); const stripTex = new THREE.DataTexture(strip, TN, 1, THREE.RedFormat, THREE.FloatType); stripTex.needsUpdate = true;

// ───────────────────────── painted ground map: rgb = colour, a = wheat mask
const MS = 1024, WORLD = 128;
const map = (() => {
  const c = document.createElement('canvas'); c.width = c.height = MS; const g = c.getContext('2d'), k = MS / WORLD;
  const X = x => (x + WORLD / 2) * k;
  g.fillStyle = '#c98a35'; g.fillRect(0, 0, MS, MS);
  for (let i = 0; i < 2600; i++) { g.fillStyle = `hsla(${R(28, 42)},${R(50, 72)}%,${R(36, 60)}%,.16)`; g.beginPath(); g.ellipse(rnd() * MS, rnd() * MS, R(8, 60), R(4, 20), R(0, 3), 0, 7); g.fill(); }
  const m = document.createElement('canvas'); m.width = m.height = MS; const n = m.getContext('2d'); n.fillStyle = '#fff'; n.fillRect(0, 0, MS, MS); n.fillStyle = n.strokeStyle = '#000';
  const blob = (x, z, r, col, a = 1) => { const q = g.createRadialGradient(X(x), X(z), 0, X(x), X(z), r * k); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = a; g.fillStyle = q; g.beginPath(); g.arc(X(x), X(z), r * k, 0, 7); g.fill(); g.globalAlpha = 1; };
  // dirt road through the village
  const road = [[-60, 6], [-41, 2], [-30, -8], [-25, -20], [-18, -25], [-4, -36], [8, -62]];
  for (const [q, w, col] of [[g, 3.4, '#6d4a2c'], [g, 2.2, '#8b6440'], [n, 3.2, '#000']]) { q.strokeStyle = col; q.lineWidth = w * k; q.lineJoin = q.lineCap = 'round'; q.beginPath(); road.forEach(([x, z], i) => q[i ? 'lineTo' : 'moveTo'](X(x), X(z))); q.stroke(); }
  // village lawn
  for (const h of [...HOUSES, { x: MILL.x, z: MILL.z }]) { blob(h.x, h.z, 7, '#5d6b2c', .95); blob(h.x + 1.4, h.z - .6, 4.2, '#231a14', .7); n.beginPath(); n.arc(X(h.x), X(h.z), 3.9 * k, 0, 7); n.fill(); }
  for (const t of trees) { blob(t.x, t.z, 3 * t.s, '#43160f', .8); n.beginPath(); n.arc(X(t.x), X(t.z), .5 * k, 0, 7); n.fill(); }
  g.save(); g.translate(X(POND.x), X(POND.z)); g.scale(POND.a * k, POND.b * k); const q = g.createRadialGradient(0, 0, .8, 0, 0, 1.22); q.addColorStop(0, '#2c2415'); q.addColorStop(.55, '#4a3a1c'); q.addColorStop(1, 'rgba(90,80,40,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, 1.25, 0, 7); g.fill(); g.restore();
  n.beginPath(); n.ellipse(X(POND.x), X(POND.z), POND.a * 1.05 * k, POND.b * 1.05 * k, 0, 0, 7); n.fill();
  const a = g.getImageData(0, 0, MS, MS), b = n.getImageData(0, 0, MS, MS).data; const d = new Uint8Array(MS * MS * 4);
  for (let i = 0; i < d.length; i += 4) { for (let j = 0; j < 3; j++) d[i + j] = Math.pow(a.data[i + j] / 255, 2.2) * 255; d[i + 3] = b[i]; }
  const t = new THREE.DataTexture(d, MS, MS, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; t.raw = d; return t;
})();
const maskAt = (x, z) => { const i = clamp(((x + 64) / WORLD * MS) | 0, 0, MS - 1), j = clamp(((z + 64) / WORLD * MS) | 0, 0, MS - 1); return map.raw[(j * MS + i) * 4 + 3]; };

// trail left in the wheat (crop circles)
const TS = 256, trail = new Uint8Array(TS * TS * 4), trailF = new Float32Array(TS * TS);
const trailTex = new THREE.DataTexture(trail, TS, TS, THREE.RGBAFormat); trailTex.magFilter = trailTex.minFilter = THREE.LinearFilter; trailTex.needsUpdate = true;
const UG = { uMap: { value: map }, uTrail: { value: trailTex } };

// ───────────────────────── ground
{
  const g = new THREE.PlaneGeometry(520, 520, 130, 130); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); const k = clamp((r - 66) / 90, 0, 1); p.setY(i, k * (7 + 7 * Math.sin(x * .031 + 1) * Math.cos(z * .037) + 4 * Math.sin(x * .07 + z * .05))); }
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, mat(`varying vec3 vp,vn_;void main(){vp=position;vn_=normal;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `
  varying vec3 vp,vn_;uniform sampler2D uMap,uTrail;
  void main(){
    vec2 q=vp.xz/${WORLD}.+.5;float in_=step(max(abs(vp.x),abs(vp.z)),63.);
    vec3 far=mix(vec3(.50,.23,.05),vec3(.33,.15,.04),vn(vp.xz*.045));far=mix(far,vec3(.13,.12,.035),smoothstep(.55,.62,vn(vp.xz*.03+9.)));far*=.82+.3*vn(vp.xz*1.3);
    vec4 m=texture2D(uMap,q);vec3 c=mix(far,m.rgb,smoothstep(63.,54.,max(abs(vp.x),abs(vp.z))));
    float tr=texture2D(uTrail,q).r*in_*m.a;float dd=length(vp.xz-uP);
    float ring=sin(dd*2.4-uS*1.2+atan(vp.z-uP.y,vp.x-uP.x)*1.)*smoothstep(uR*6.,uR,dd)*m.a;
    c*=.55+.25*vn(vp.xz*3.);c=mix(c,vec3(.75,.48,.17)*(.75+.35*sin(vp.x*7.+vp.z*3.)*.3),tr*.55);c*=1.+ring*.28;
    c*=light(normalize(vn_),vp);
    if(uW>.5){vec2 g=abs(fract(vp.xz*.5)-.5)/fwidth(vp.xz*.5);float l=1.-min(min(g.x,g.y),1.);float d=length(vp-cameraPosition);
      gl_FragColor=vec4(vec3(.004,.035,.055)+WIRE*(l*.32+tr*.25+max(ring,0.)*.3)*exp(-d*.012),1.);return;}
    gl_FragColor=vec4(fog(c,vp),1.);
  }`, UG)));
}

// ───────────────────────── wheat
{
  const N = LOW ? 42000 : 105000, inst = [];
  for (let i = 0; i < N; i++) { const u = Math.pow(rnd(), .85); let x = (rnd() * 2 - 1) * 62, z = lerp(40, -62, u); if (maskAt(x, z) < 120) continue; inst.push(x, z, rnd(), rnd()); }
  const g = new THREE.InstancedBufferGeometry(), v = [];
  for (const [a, o] of [[0, 0], [1.1, .26], [2.2, -.24], [2.9, .4]]) { const c = Math.cos(a) * .062, s = Math.sin(a) * .062; const ox = Math.cos(a * 2.1) * o, oz = Math.sin(a * 1.7) * o; v.push(ox - c, 0, oz - s, ox + c, 0, oz + s, ox - c * 1.1, .72, oz - s * 1.1, ox - c * 1.1, .72, oz - s * 1.1, ox + c, 0, oz + s, ox, 1, oz); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(inst), 4)); g.instanceCount = inst.length / 4;
  const m = new THREE.Mesh(g, mat(`attribute vec4 a;uniform sampler2D uMap,uTrail;varying vec3 vc,vp;varying float vh;
  void main(){
    vec2 q=a.xy/${WORLD}.+.5;float tr=texture2D(uTrail,q).r;vec2 d=a.xy-uP;float l=length(d)+.001;vec2 n=d/l,t=vec2(-n.y,n.x);
    float hh=(1.+.75*a.z);float y=position.y*hh;
    vec2 w=vec2(sin(uT*1.9+a.x*.23+a.y*.1),cos(uT*1.5+a.y*.21))*.16+vec2(.22,.05)*vn(a.xy*.09-uT*vec2(1.3,.3));
    float k=smoothstep(uR*7.5,uR*1.1,l);
    float ring=.65+.5*sin(l*2.4-uS*1.2+atan(n.y,n.x));
    w+=(t*1.5-n*.55)*k*ring*(1.+.25*sin(uT*17.+a.w*40.)*k);
    float flat_=clamp(max(tr*.92,smoothstep(uR*1.5,uR*.9,l)),0.,1.);
    w+=vec2(cos(tr*3.+a.w),sin(tr*3.+a.w))*tr*.9;
    float b=length(w);vec2 off=w/(b+.001)*sin(min(b,1.45))*y;float up=cos(min(b,1.45))*y*(1.-.8*flat_);
    vec3 p=vec3(a.x+position.x*1.25+off.x*position.y,up,a.y+position.z*1.25+off.y*position.y);
    vec3 c=texture2D(uMap,q).rgb;vh=position.y;vp=p;
    vec3 nn=normalize(vec3(off.x,1.4,off.y));
    vc=c*(.24+1.25*position.y)*(.75+.55*a.w)*mix(vec3(1.),vec3(1.2,1.12,.92),position.y)*light(nn,p);
    vc*=1.+k*(ring-.6)*.55;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`, `varying vec3 vc,vp;varying float vh;void main(){if(uW>.5){if(vh<.55)discard;gl_FragColor=vec4(WIRE*.16*exp(-length(vp-cameraPosition)*.014),1.);return;}gl_FragColor=vec4(fog(vc,vp),1.);}`, UG)); m.frustumCulled = false; scene.add(m);
}

// ───────────────────────── pond
{
  const g = new THREE.CircleGeometry(1, 96); g.rotateX(-Math.PI / 2); g.scale(POND.a, 1, POND.b);
  const m = new THREE.Mesh(g, mat(`varying vec3 vp;void main(){vec4 p=modelMatrix*vec4(position,1.);vp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`, `varying vec3 vp;uniform vec3 uSky0,uSky1;
  void main(){
    float l=length(vp.xz-uP);vec2 dv=(vp.xz-uP)/max(l,.01);float a=atan(dv.y,dv.x);float k=smoothstep(uR*6.5,uR*.8,l);
    vec2 r=vp.xz*1.6;float w1=vn(r+uT*.7),w2=vn(r*2.7-uT*1.1);
    float sw=sin(l*3.-uS*1.6+a*3.)*k;
    vec3 n=normalize(vec3((w1-.5)*.45+dv.x*sw*.6,1.,(w2-.5)*.45+dv.y*sw*.6));vec3 v=normalize(vp-cameraPosition),q=reflect(v,n);
    float f=.06+.94*pow(1.-max(dot(-v,n),0.),4.);
    vec3 c=mix(vec3(.012,.085,.07),mix(uSky0,uSky1,smoothstep(0.,.6,q.y))*.9,f);c+=vec3(.01,.09,.075)*light(n,vp);
    c+=uSun*pow(max(dot(q,uL),0.),90.)*1.6+vec3(.6,.8,1.)*uFlash*.25*w1;
    float foam=smoothstep(.45,.95,k*(.62+.55*vn(vec2(a*3.+l*.9-uS*1.1,l*1.4))));c=mix(c,vec3(.78,.88,.9)*light(vec3(0,1,0),vp),foam*.8);
    if(uW>.5){float s=pow(.5+.5*sin(l*2.6-uS*1.5+a*2.),6.);gl_FragColor=vec4(vec3(.004,.05,.075)+WIRE*(s*.5+.05),1.);return;}
    gl_FragColor=vec4(fog(c,vp),1.);
  }`)); m.position.set(POND.x, .06, POND.z); scene.add(m);
}

// ───────────────────────── solid things (houses, mill, cows, trunks): vertex-coloured
const solid = mat(`attribute vec4 color;varying vec4 vc;varying vec3 vp,vN;void main(){vec4 p=modelMatrix*vec4(position,1.);vp=p.xyz;vN=normalize(mat3(modelMatrix)*normal);vc=color;gl_Position=projectionMatrix*viewMatrix*p;}`,
  `varying vec4 vc;varying vec3 vp,vN;void main(){if(uW>.5){gl_FragColor=vec4(.003,.03,.045,1.);return;}vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 c=vc.rgb*light(n,vp);c=mix(c,vc.rgb*2.6,vc.a);gl_FragColor=vec4(fog(c,vp),1.);}`, {}, { vertexColors: false });
solid.polygonOffset = true; solid.polygonOffsetFactor = 1; solid.polygonOffsetUnits = 1;
const wireMat = mat(`varying vec3 vp;void main(){vec4 p=modelMatrix*vec4(position,1.);vp=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`, `varying vec3 vp;void main(){if(uW<.5)discard;gl_FragColor=vec4(WIRE*1.1*exp(-length(vp-cameraPosition)*.008),1.);}`);
function build(parts) { // [{g, c, e, p, r, s}] → one geometry
  const P = [], N = [], C = [];
  for (const { g, c, e = 0, p = [0, 0, 0], r = [0, 0, 0] } of parts) {
    const q = (g.index ? g.toNonIndexed() : g).clone(); q.applyMatrix4(new THREE.Matrix4().compose(new V3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new V3(1, 1, 1))); q.computeVertexNormals();
    P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); const k = new THREE.Color(c); for (let i = 0; i < q.attributes.position.count; i++) C.push(k.r, k.g, k.b, e);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); return o;
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function mesh(parts) { const g = build(parts), m = new THREE.Mesh(g, solid); m.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 25), wireMat)); return m; }
const roofGeo = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(0, h); s.lineTo(w / 2, 0); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };

const debris = []; // things the tornado can steal
function loose(m, x, y, z, ry, o = {}) { m.position.set(x, y, z); m.rotation.y = ry; scene.add(m); debris.push({ m, home: new V3(x, y, z), ry, st: 0, t: 0, v: new V3(), w: new V3(), ang: 0, h: 0, k: 1, grab: 1, mass: 1, ...o }); return m; }
HOUSES.forEach((h, i) => {
  const w = R(3, 3.8), d = R(3.8, 5), H0 = R(2.1, 2.7), wall = ['#6b4a35', '#4f3830', '#7a5a3f', '#5b4436'][i % 4], roof = ['#8f2f22', '#3a2a28', '#9c3b26', '#46302b'][(i * 3) % 4], win = '#ffb84d', beam = '#2c1d17';
  const P = [{ g: box(w, H0, d), c: wall, p: [0, H0 / 2, 0] }, { g: roofGeo(w, 1.7, d), c: wall, p: [0, H0, 0] }];
  for (const sx of [-1, 1]) { for (const z of [-d * .27, d * .27]) P.push({ g: box(.06, .8, .7), c: win, e: 1, p: [sx * (w / 2 + .02), H0 * .55, z] }); for (const z of [-d / 2, 0, d / 2]) P.push({ g: box(.16, H0, .16), c: beam, p: [sx * w / 2, H0 / 2, z] }); }
  for (const sz of [-1, 1]) { P.push({ g: box(.7, .8, .06), c: win, e: 1, p: [w * .24, H0 * .55, sz * (d / 2 + .02)] }, { g: box(.75, 1.4, .06), c: beam, p: [-w * .2, .7, sz * (d / 2 + .02)] }, { g: box(.55, .55, .06), c: win, e: 1, p: [0, H0 + .55, sz * (d / 2 + .02)] }, { g: box(w, .14, .14), c: beam, p: [0, H0, sz * d / 2] }); }
  loose(mesh(P), h.x, 0, h.z, h.r, { mass: 1.6 });
  const L = Math.hypot(w / 2 + .45, 1.95), A = Math.atan2(1.95, w / 2 + .45), S = [];
  for (const s of [-1, 1]) S.push({ g: box(L, .16, d + .7), c: roof, p: [s * (w / 4 + .2), H0 + .92, 0], r: [0, 0, -s * A] });
  S.push({ g: box(.5, 1.2, .5), c: '#4a3a36', p: [w * .22, H0 + 1.75, d * .2] });
  loose(mesh(S), h.x, 0, h.z, h.r, { mass: .8, grab: 1.35 });
});
// windmill
const millHub = new THREE.Group();
{
  const t = mesh([{ g: new THREE.CylinderGeometry(1.15, 1.9, 6.2, 8), c: '#7b6654', p: [0, 3.1, 0] }, { g: new THREE.ConeGeometry(1.5, 1.6, 8), c: '#7c2b20', p: [0, 7, 0] }, { g: box(.7, .9, .1), c: '#ffb84d', e: 1, p: [0, 3.4, 1.55], r: [-.12, 0, 0] }]);
  const b = []; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; b.push({ g: box(.16, 4, .1), c: '#2c1d17', p: [Math.sin(a) * -2, Math.cos(a) * 2, 0], r: [0, 0, a] }, { g: box(.8, 3, .05), c: '#d8c7a8', p: [Math.sin(a) * -2.4 + Math.cos(a) * .45, Math.cos(a) * 2.4 + Math.sin(a) * .45, 0], r: [0, 0, a] }); }
  millHub.add(mesh(b)); millHub.position.set(0, 6, 1.75); t.add(millHub); loose(t, MILL.x, 0, MILL.z, .9, { mass: 2 });
}
// cows. every tornado film needs one
COWS.forEach(([x, z], i) => {
  const w = '#e9e2d6', b = i % 2 ? '#2a1d18' : '#5a3524', p = '#d99a90'; const L = [];
  L.push({ g: box(.75, .8, 1.5), c: w, p: [0, 1, 0] }, { g: box(.79, .5, .5), c: b, p: [0, 1.12, -.3] }, { g: box(.79, .35, .35), c: b, p: [0, .95, .5] }, { g: box(.45, .5, .6), c: b, p: [0, 1.35, 1] }, { g: box(.4, .26, .16), c: p, p: [0, 1.24, 1.34] }, { g: box(.3, .16, .4), c: p, p: [0, .56, -.45] });
  for (const a of [-1, 1]) { for (const c of [-1, 1]) L.push({ g: box(.2, .65, .2), c: w, p: [a * .25, .32, c * .55] }); L.push({ g: box(.22, .1, .1), c: b, p: [a * .32, 1.55, .85] }, { g: box(.06, .16, .06), c: '#efe6cc', p: [a * .16, 1.67, .95] }); }
  loose(mesh(L), x, 0, z, R(0, 6), { mass: .6, grab: 1.7, cow: 1 });
});
// trunks
{
  const P = []; for (const t of trees) { const h = 2.6 * t.s; P.push({ g: new THREE.CylinderGeometry(.1 * t.s, .22 * t.s, h, 5, 1, true), c: '#2a1710', p: [t.x, h / 2, t.z] }); for (let j = 0; j < 3; j++) { const a = R(0, 6.3); P.push({ g: new THREE.CylinderGeometry(.04, .09, 1.7 * t.s, 4, 1, true), c: '#2a1710', p: [t.x + Math.cos(a) * .5, h + .35 * t.s, t.z + Math.sin(a) * .5], r: [Math.sin(a) * .8, 0, -Math.cos(a) * .8] }); } }
  const m = new THREE.Mesh(build(P), solid); scene.add(m); scene.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 40), wireMat));
}
// far tree line
{
  const g = new THREE.IcosahedronGeometry(1, 2), P = []; { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), f = 1 + .16 * Math.sin(x * 5 + y * 3) * Math.cos(z * 6 - y * 4); q.setXYZ(i, x * f, y * f, z * f); } } const cols = ['#8e2a1c', '#a8451f', '#5c2130', '#b96a25', '#43283c'];
  for (let i = 0; i < 900; i++) { const a = rnd() * 6.283, r = 62 + 100 * Math.pow(rnd(), 1.5), x = Math.cos(a) * r, z = Math.sin(a) * r; if (z > 25 || Math.sin(x * .09) + Math.cos(z * .11 + x * .03) < -.2) continue; const s = R(1, 2.3), k = clamp((r - 66) / 90, 0, 1), y = k * (7 + 7 * Math.sin(x * .031 + 1) * Math.cos(z * .037) + 4 * Math.sin(x * .07 + z * .05)); const q = g.clone(); q.scale(s, s * R(.9, 1.4), s); P.push({ g: q, c: cols[(rnd() * 5) | 0], p: [x, y + s * .7, z] }); }
  scene.add(new THREE.Mesh(build(P), solid));
}

// ───────────────────────── leaves on trees
const quad = new Float32Array([-.5, 0, 0, 0, -.32, .06, .5, 0, 0, -.5, 0, 0, .5, 0, 0, 0, .32, .06]);
{
  const per = LOW ? 230 : 460, A = [], B = [];
  trees.forEach((t, i) => { for (let j = 0; j < per; j++) { const y = R(-1, 1), a = R(0, 6.283), r = Math.sqrt(1 - y * y), q = Math.pow(rnd(), .28); const lump = 1 + .22 * Math.sin(a * 3 + i) * Math.cos(y * 4 + i); A.push(t.x, 3.55 * t.s, t.z, t.s * 1.75 * lump); B.push(Math.cos(a) * r * q, y * q * .95, Math.sin(a) * r * q, i + rnd() * .98); } });
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.instanceCount = A.length / 4;
  const m = new THREE.Mesh(g, mat(`attribute vec4 a,b;uniform sampler2D uStrip;varying vec3 vc,vp;
  mat3 rot(vec3 r){vec3 s=sin(r),c=cos(r);return mat3(c.y*c.z,c.y*s.z,-s.y,s.x*s.y*c.z-c.x*s.z,s.x*s.y*s.z+c.x*c.z,s.x*c.y,c.x*s.y*c.z+s.x*s.z,c.x*s.y*s.z-s.x*c.z,c.x*c.y);}
  void main(){
    float id=floor(b.w),r=fract(b.w)/.98;float st=texture2D(uStrip,vec2((id+.5)/${TN}.,.5)).r;float gone=smoothstep(r-.08,r+.02,st);
    vec3 c=a.xyz+b.xyz*a.w;vec2 d=a.xz-uP;float l=length(d)+.01;float k=smoothstep(uR*7.,uR*1.3,l);
    c.xz+=(vec2(-d.y,d.x)/l*.9-d/l*.7)*k*(1.+.35*sin(uT*9.+id))*(c.y*.22);c.xz+=vec2(sin(uT*1.6+id),cos(uT*1.3+id))*.07*c.y*.4;
    if(uW>.5&&fract(r*53.7)>.16)gone=1.;vec3 p=c+rot(vec3(r*40.,r*91.,r*17.)+k*sin(uT*14.+r*60.)*.5)*position*(.66+.4*fract(r*77.))*(1.-gone);
    vec3 n=normalize(b.xyz+vec3(0,.25,0));float h=fract(r*31.7);
    vec3 col=mix(vec3(.62,.035,.018),vec3(.85,.13,.025),h);col=mix(col,vec3(.9,.36,.05),step(.93,h));if(fract(id*.37)>.8)col=mix(col,vec3(.85,.3,.04),.6);
    vc=col*light(n,p)*(.32+.75*smoothstep(-.9,.8,b.y)+.3*length(b.xyz)-.2);vp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`, `varying vec3 vc,vp;void main(){if(uW>.5){gl_FragColor=vec4(vec3(1.,.34,.1)*.62*exp(-length(vp-cameraPosition)*.006),1.);return;}gl_FragColor=vec4(fog(vc,vp),1.);}`, { uStrip: { value: stripTex } })); m.frustumCulled = false; scene.add(m);
}

// ───────────────────────── everything in the air: leaves, water, straw
const FX = { leaf: { value: 0 }, water: { value: 0 }, straw: { value: 0 } };
function swarm(n, amt, o) {
  const A = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) A[i] = rnd();
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(quad, 3)); g.setAttribute('a', new THREE.InstancedBufferAttribute(A, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, mat(`attribute vec4 a;uniform float uA;varying vec3 vc,vp;
  void main(){
    float top=${o.top}*(.55+.45*smoothstep(0.,.6,uA));float f=fract(a.x+uT*uSpin*${o.rise}*(.7+.6*a.y));float h=.15+pow(f,${o.pow})*top;
    float loose=step(${o.loose},a.z);float strand=floor(a.w*${o.strands}.)/${o.strands}.*6.2832;
    float an=uS*${o.rot}-h*${o.twist}+strand+(a.y-.5)*${o.spread}*(1.+loose*4.);
    float r=rad(h)*(${o.r0}+${o.r1}*a.y*a.y)+${o.r2}+loose*a.w*${o.wide}*(1.+h*.12);
    vec2 c=axis(h);vec3 p=vec3(c.x+cos(an)*r,h+sin(an*2.+a.w*9.)*.25,c.y+sin(an)*r);
    vec3 T=normalize(vec3(-sin(an),.22,cos(an)));vec3 V=normalize(cameraPosition-p);vec3 S=normalize(cross(T,V));
    float tw=uT*9.*(a.y+.4)+a.w*50.;S=normalize(mix(S,S*cos(tw)+V*sin(tw),${o.tumble}));
    float on=smoothstep(a.z*.96-.02,a.z*.96+.04,uA)*smoothstep(0.,.04,f)*smoothstep(1.,.86,f);
    vec3 q=p+(T*position.x*${o.len}+S*position.y*${o.wid})*on*(.6+.8*a.w);
    vec3 n=normalize(vec3(cos(an),.35,sin(an))+V*.35);${o.col}
    vc=col*light(n,p);vp=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);
  }`, `varying vec3 vc,vp;void main(){if(uW>.5){gl_FragColor=vec4(${o.wire},1.);return;}gl_FragColor=vec4(fog(vc,vp),1.);}`, { uA: amt })); m.frustumCulled = false; scene.add(m);
}
const K = LOW ? .45 : 1;
swarm(30000 * K | 0, FX.leaf, { top: '27.', rise: '.075', pow: '1.25', loose: '.9', strands: 1, rot: '1.0', twist: '.46', spread: '1.5', r0: '1.0', r1: '.28', r2: '.35', wide: '5.', tumble: '.8', len: '.55', wid: '.62', col: 'vec3 col=mix(vec3(.72,.03,.015),vec3(.95,.14,.03),a.w);', wire: 'vec3(1.,.34,.1)*.8' });
swarm(26000 * K | 0, FX.water, { top: '13.', rise: '.2', pow: '1.5', loose: '.8', strands: 5, rot: '1.5', twist: '.7', spread: '1.1', r0: '1.05', r1: '.75', r2: '.25', wide: '3.5', tumble: '0.', len: '.62', wid: '.17', col: 'vec3 col=vec3(.78,.93,1.)*1.15;', wire: 'WIRE*.7' });
swarm(9000 * K | 0, FX.straw, { top: '9.', rise: '.13', pow: '1.7', loose: '.55', strands: 3, rot: '1.3', twist: '.6', spread: '1.6', r0: '1.1', r1: '1.', r2: '.4', wide: '5.', tumble: '.3', len: '.7', wid: '.12', col: 'vec3 col=vec3(1.,.66,.24);', wire: 'WIRE*.45' });

// streamlines, only visible in the x-ray half
{
  const P = [], L = 46, SEG = 120; for (let i = 0; i < L; i++) for (let j = 0; j < SEG; j++) for (const e of [0, 1]) P.push((j + e) / SEG, i / L, rnd() > 2 ? 0 : (i * 7.13) % 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const m = new THREE.LineSegments(g, mat(`varying float vk;void main(){float h=pow(position.x,1.2)*H*.97;float an=uS*.8-h*.62+position.y*6.2832;vec2 c=axis(h);float r=rad(h)*(1.+position.z*.18);vk=(.25+.75*pow(fract(position.x*2.-uT*.5*uSpin+position.z),3.));vec3 p=vec3(c.x+cos(an)*r,h,c.y+sin(an)*r);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, `varying float vk;void main(){if(uW<.5)discard;gl_FragColor=vec4(WIRE*vk*1.3,1.);}`, {}, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; scene.add(m);
}

// ───────────────────────── sky
{
  const m = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 24), mat(`varying vec3 vd;void main(){vd=position;vec4 p=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position=p.xyww;}`, `varying vec3 vd;uniform vec3 uSky0,uSky1,uF0,uF1;
  float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
  void main(){
    vec3 d=normalize(vd);if(uW>.5){gl_FragColor=vec4(.002,.02,.034,1.);return;}
    vec3 c=mix(uSky0,uSky1,smoothstep(0.,.32,d.y));c=mix(uFog,c,smoothstep(-.02,.06,d.y));
    float t=(H-3.-cameraPosition.y)/max(d.y,.012);vec2 q=cameraPosition.xz+d.xz*t;vec2 ax=axis(H);vec2 e=q-ax;float l=length(e);
    float sw=uS*.06+18./(6.+l*.35);float cs=cos(sw),sn=sin(sw);vec2 w=mat2(cs,-sn,sn,cs)*e;
    float n=fb(w*.045+3.),n2=fb(w*.13-uT*.03);
    float cov=smoothstep(.3,.62,n+.32*exp(-l*.02));vec3 cl=mix(uF0*1.3+uSky1*.18,uF1*.8,smoothstep(.35,.75,n2)*(.35+.65*smoothstep(.2,0.,d.y)));
    cl+=uSky0*.35*smoothstep(.16,.0,d.y);cl+=vec3(.45,.65,1.)*uFlash*.75*exp(-l*.03)*(.4+n2);
    c=mix(c,cl,cov*smoothstep(.0,.07,d.y));gl_FragColor=vec4(c,1.);
  }`, {}, { depthWrite: false })); m.frustumCulled = false; m.renderOrder = -1; scene.add(m);
}

// ───────────────────────── lightning
const bolt = new THREE.Mesh(new THREE.BufferGeometry(), mat(`varying vec3 vp;void main(){gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `void main(){gl_FragColor=vec4((uW>.5?vec3(.5,1.,1.):vec3(.75,.88,1.))*(2.+uFlash*5.),1.);}`)); bolt.frustumCulled = false; bolt.visible = false; scene.add(bolt);
const FLASH = { t: 9, k: 1 };
const axisJS = h => { const k = h / H, t = U.uT.value, p = U.uP.value, v = U.uV.value; return [p.x - v.x * k * k * 1.5 + Math.sin(t * .7 + h * .11) * k * 2.4, p.y - v.y * k * k * 1.5 + Math.cos(t * .53 + h * .09) * k * 2.4]; };
const radJS = h => { const k = clamp(h / H, 0, 1); return U.uR.value * (.5 + k * 1.15 + 5.4 * k * k * k); };
function strike(k = 1) {
  const P = []; const seg = (a, b, w) => { const d = new V3().subVectors(b, a), s = new V3().crossVectors(d, new V3(0, 0, 1)).normalize().multiplyScalar(w), q = new V3().crossVectors(d, new V3(1, 0, 0)).normalize().multiplyScalar(w); for (const n of [s, q]) { const p = [a.clone().sub(n), a.clone().add(n), b.clone().sub(n), b.clone().add(n)]; for (const i of [0, 1, 2, 2, 1, 3]) P.push(...p[i]); } };
  const a0 = Math.atan2(cam.position.z - U.uP.value.y, cam.position.x - U.uP.value.x);
  const walk = (h, an, w, end, br) => { let p = null; const M = Math.random; while (h > end) { const [cx, cz] = axisJS(h), r = radJS(h) * 1.06 + .5; const q = new V3(cx + Math.cos(an) * r, Math.max(h, .05), cz + Math.sin(an) * r); if (p) seg(p, q, w); p = q; h -= .5 + M() * 1.1; an += (M() - .5) * .62; if (br && M() < .22) walk(h, an + (M() - .5) * .4, w * .5, Math.max(end, h - 3 - M() * 6), 0); } if (br && p) seg(p, new V3(p.x, .02, p.z), w); };
  walk(24, a0 + (Math.random() - .5) * 1.2, .11, .2, 1); walk(18, a0 + (Math.random() - .5) * 1.8, .045, 7, 1);
  bolt.geometry.dispose(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bolt.geometry = g;
  const [x, z] = axisJS(9); U.uFlashPos.value.set(x + Math.cos(a0) * 4, 9, z + Math.sin(a0) * 4); FLASH.t = 0; FLASH.k = k; sound.thunder(k);
}

// ───────────────────────── post: scene → funnel (ray-marched) → bloom → grade
const N3 = 48, n3 = new Uint8Array(N3 ** 3);
{ const lat = (p, s) => { const L = new Float32Array(p ** 3).map(() => rnd()); return (x, y, z) => { x *= p; y *= p; z *= p; const i = x | 0, j = y | 0, k = z | 0; let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); const g = (u, v, w) => L[((w % p) * p + (v % p)) * p + (u % p)]; return lerp(lerp(lerp(g(i, j, k), g(i + 1, j, k), a), lerp(g(i, j + 1, k), g(i + 1, j + 1, k), a), b), lerp(lerp(g(i, j, k + 1), g(i + 1, j, k + 1), a), lerp(g(i, j + 1, k + 1), g(i + 1, j + 1, k + 1), a), b), c); }; }; const A = lat(6), B = lat(12), C = lat(24); let q = 0; for (let k = 0; k < N3; k++) for (let j = 0; j < N3; j++) for (let i = 0; i < N3; i++) { const x = i / N3, y = j / N3, z = k / N3; n3[q++] = 255 * (A(x, y, z) * .55 + B(x, y, z) * .29 + C(x, y, z) * .16); } }
const noise3 = new THREE.Data3DTexture(n3, N3, N3, N3); noise3.format = THREE.RedFormat; noise3.wrapS = noise3.wrapT = noise3.wrapR = THREE.RepeatWrapping; noise3.minFilter = noise3.magFilter = THREE.LinearFilter; noise3.unpackAlignment = 1; noise3.needsUpdate = true;

const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
const rt = { a: new THREE.WebGLRenderTarget(2, 2, { ...HF, depthBuffer: true, samples: LOW ? 2 : 4 }), v: new THREE.WebGLRenderTarget(2, 2, HF), c: new THREE.WebGLRenderTarget(2, 2, HF), b: [0, 1, 2].map(() => [new THREE.WebGLRenderTarget(2, 2, HF), new THREE.WebGLRenderTarget(2, 2, HF)]) };
rt.a.depthTexture = new THREE.DepthTexture(2, 2, THREE.UnsignedIntType);
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsQ = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); fsQ.frustumCulled = false; const fsS = new THREE.Scene(); fsS.add(fsQ);
const pass = (m, t) => { fsQ.material = m; renderer.setRenderTarget(t); renderer.render(fsS, fsCam); };
const VS = `varying vec2 uv_;void main(){uv_=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const fmat = (fs, u, o) => mat(VS, `varying vec2 uv_;` + fs, u, { depthTest: false, depthWrite: false, ...o });
const PX = { uIP: { value: new THREE.Matrix4() }, uIV: { value: new THREE.Matrix4() }, uCam: { value: new V3() }, uD: { value: rt.a.depthTexture }, uX: { value: -1 }, uDust: { value: new THREE.Color() }, uDustA: { value: 1 }, uFrame: { value: 0 } };
const mVol = fmat(`precision highp sampler3D;uniform sampler3D uN;uniform mat4 uIP,uIV;uniform vec3 uCam,uF0,uF1,uDust,uSky0;uniform sampler2D uD;uniform float uX,uDustA,uFrame;
  float n3(vec3 p){return texture(uN,p).r;}
  vec2 dens(vec3 p,out float hi,out vec2 rel,out float rr){
    vec2 c=axis(p.y);vec2 e=p.xz-c;float d=length(e),r=rad(p.y);rr=d/r;rel=e/max(d,.001);float a=atan(e.y,e.x);
    float A=a-uS*.95+p.y*.30,B=a-uS*1.5+p.y*.55;
    float n=n3(vec3(cos(A)*.17,sin(A)*.17,p.y*.030-uT*.02)+.5);
    float m=n3(vec3(cos(B)*.42,sin(B)*.42,p.y*.075+d*.05));hi=m*.6+n*.4;
    float body=smoothstep(1.02,.66,rr+(n-.5)*.95+(m-.5)*.5);body*=smoothstep(H,H-7.,p.y+(n-.5)*8.);
    float g=length(p.xz-uP);float sk=exp(-pow((g-uR*1.15)/(uR*(.75+p.y*.16)),2.))*exp(-p.y*.62)*smoothstep(.36,.68,m*.55+n*.5);
    return vec2(body*1.15,sk*uDustA);
  }
  void main(){
    if(uv_.x<uX){gl_FragColor=vec4(0,0,0,1);return;}
    float z=texture2D(uD,uv_).r;vec4 q=uIP*vec4(uv_*2.-1.,z*2.-1.,1.);q/=q.w;float far=length(q.xyz);vec3 rd=normalize((uIV*vec4(q.xyz,0.)).xyz);vec3 ro=uCam;
    vec2 c=uP-uV*.7;float R0=uR*7.4+2.;vec2 o=ro.xz-c;float A=dot(rd.xz,rd.xz),B=dot(o,rd.xz),C=dot(o,o)-R0*R0,D=B*B-A*C;
    if(D<0.){gl_FragColor=vec4(0,0,0,1);return;}D=sqrt(D);float t0=max((-B-D)/A,0.),t1=(-B+D)/A;
    float ya=(0.-ro.y)/rd.y,yb=(H-ro.y)/rd.y;t0=max(t0,min(ya,yb));t1=min(min(t1,max(ya,yb)),far);
    if(t1<=t0){gl_FragColor=vec4(0,0,0,1);return;}
    const int N=${LOW ? 40 : 64};float ds=(t1-t0)/float(N);float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uFrame*.618);float t=t0+ds*j;
    vec3 col=vec3(0.);float T=1.;vec2 Ld=normalize(uL.xz);
    for(int i=0;i<N;i++){
      vec3 p=ro+rd*t;float hi,rr;vec2 rel;vec2 d=dens(p,hi,rel,rr);float s=d.x+d.y;
      if(s>.004){
        float side=dot(rel,Ld)*.5+.5;float edge=smoothstep(.35,1.05,rr);
        vec3 c1=mix(uF0,uF1,clamp(pow(side,1.6)*edge*(.25+1.5*smoothstep(.36,.66,hi)),0.,1.));c1+=uSun*.10*pow(side,3.)*edge*smoothstep(.42,.7,hi);c1*=.75+.5*p.y/H;
        float gl=exp(-length(p-vec3(axis(13.).x,13.,axis(13.).y))*.42)*(.6+.4*sin(uT*3.1))+exp(-length(p-vec3(axis(7.).x,7.,axis(7.).y))*.6)*(.5+.5*sin(uT*4.3+2.));
        c1+=vec3(.04,.20,.62)*gl*.42;
        c1+=vec3(.45,.68,1.)*uFlash*(1.5*exp(-length(p-uFlashPos)*.16)+.3*exp(-length(p-uFlashPos)*.05))*(.35+hi);
        vec3 c2=uDust*(uAmb*.8+uSun*.6*(.4+.6*side)+vec3(.5,.7,1.)*uFlash*.4);
        vec3 cc=(c1*d.x+c2*d.y)/s;float al=1.-exp(-s*ds*1.05);col+=T*al*cc;T*=1.-al;if(T<.012)break;
      }
      t+=ds;
    }
    float fd=1.-exp(-pow(length(vec3(c.x,8.,c.y)-ro)*.0098,1.7));col=mix(col,uFog*(1.-T),fd*.55);
    gl_FragColor=vec4(col,T);
  }`, { ...PX, uN: { value: noise3 } });
const mComp = fmat(`uniform sampler2D uA_,uB_;uniform vec2 uPx;void main(){vec4 v=(texture2D(uB_,uv_+uPx*vec2(.75,.25))+texture2D(uB_,uv_+uPx*vec2(-.25,.75))+texture2D(uB_,uv_+uPx*vec2(-.75,-.25))+texture2D(uB_,uv_+uPx*vec2(.25,-.75)))*.25;gl_FragColor=vec4(texture2D(uA_,uv_).rgb*v.a+v.rgb,1.);}`, { uA_: { value: null }, uB_: { value: null }, uPx: { value: new V2() } });
const mBr = fmat(`uniform sampler2D uA_;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=vec3(0.);for(int x=0;x<2;x++)for(int y=0;y<2;y++)c+=min(texture2D(uA_,uv_+(vec2(x,y)-.5)*uPx*2.).rgb,vec3(9.));c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(uTh>0.?c*smoothstep(uTh,uTh+.8,l):c,1.);}`, { uA_: { value: null }, uPx: { value: new V2() }, uTh: { value: 1 } });
const mBl = fmat(`uniform sampler2D uA_;uniform vec2 uDir;void main(){vec3 c=texture2D(uA_,uv_).rgb*.2;float s=.2;for(int i=1;i<6;i++){float w=.2*exp(-float(i*i)*.11);c+=w*(texture2D(uA_,uv_+uDir*float(i)).rgb+texture2D(uA_,uv_-uDir*float(i)).rgb);s+=2.*w;}gl_FragColor=vec4(c/s,1.);}`, { uA_: { value: null }, uDir: { value: new V2() } });
const mOut = fmat(`uniform sampler2D uA_,uB0,uB1,uB2;uniform float uX,uAsp;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){vec3 c=texture2D(uA_,uv_).rgb+texture2D(uB0,uv_).rgb*.35+texture2D(uB1,uv_).rgb*.4+texture2D(uB2,uv_).rgb*.45;
    if(uX>-.5){float d=abs(uv_.x-uX)*uAsp;c+=vec3(.7,1.,1.)*(smoothstep(.0022,.0008,d)*3.+exp(-d*70.)*.4);}
    c=aces(c*1.02);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.12);
    vec2 q=uv_-.5;c*=1.-dot(q,q)*.85;c+=(h21(gl_FragCoord.xy+fract(uT)*91.)-.5)*.022;gl_FragColor=vec4(c,1.);}`, { uA_: { value: null }, uB0: { value: null }, uB1: { value: null }, uB2: { value: null }, uX: PX.uX, uAsp: { value: 1 } });

let W = 0, Hh = 0;
function resize() {
  const pr = Math.min(devicePixelRatio, LOW ? 1.25 : 1.5); W = Math.round(innerWidth * pr); Hh = Math.round(innerHeight * pr);
  renderer.setPixelRatio(1); renderer.setSize(W, Hh, false); cam.aspect = W / Hh; cam.fov = W < Hh ? 56 : 42; cam.updateProjectionMatrix();
  rt.a.setSize(W, Hh); rt.c.setSize(W, Hh); rt.v.setSize(W >> 1, Hh >> 1); rt.b.forEach((b, i) => b.forEach(t => t.setSize(Math.max(2, W >> (2 + i)), Math.max(2, Hh >> (2 + i))))); mOut.uniforms.uAsp.value = W / Hh;
}
addEventListener('resize', resize); resize();

function render() {
  const x = PX.uX.value; renderer.setRenderTarget(rt.a); renderer.clear();
  if (x > -.5) { const sx = Math.round(clamp(x, 0, 1) * W); rt.a.scissorTest = true; if (sx < W) { rt.a.scissor.set(sx, 0, W - sx, Hh); renderer.setRenderTarget(rt.a); U.uW.value = 0; renderer.render(scene, cam); } if (sx > 0) { rt.a.scissor.set(0, 0, sx, Hh); renderer.setRenderTarget(rt.a); U.uW.value = 1; renderer.render(scene, cam); } rt.a.scissorTest = false; U.uW.value = 0; }
  else renderer.render(scene, cam);
  PX.uIP.value.copy(cam.projectionMatrixInverse); PX.uIV.value.copy(cam.matrixWorld); PX.uCam.value.copy(cam.position);
  pass(mVol, rt.v); mComp.uniforms.uA_.value = rt.a.texture; mComp.uniforms.uB_.value = rt.v.texture; mComp.uniforms.uPx.value.set(2 / W, 2 / Hh); pass(mComp, rt.c);
  let src = rt.c; rt.b.forEach(([a, b], i) => { mBr.uniforms.uA_.value = src.texture; mBr.uniforms.uPx.value.set(1 / src.width, 1 / src.height); mBr.uniforms.uTh.value = i ? 0 : .95; pass(mBr, a); mBl.uniforms.uA_.value = a.texture; mBl.uniforms.uDir.value.set(1 / a.width, 0); pass(mBl, b); mBl.uniforms.uA_.value = b.texture; mBl.uniforms.uDir.value.set(0, 1 / a.height); pass(mBl, a); src = a; });
  mOut.uniforms.uA_.value = rt.c.texture;['uB0', 'uB1', 'uB2'].forEach((k, i) => mOut.uniforms[k].value = rt.b[i][0].texture); pass(mOut, null);
}

// ───────────────────────── state + simulation
const S = { size: 1, spin: 1, storm: .5, mood: 'dark', auto: true, xray: 0, orbit: { a: -.06, e: .29, d: 58 }, user: 0 };
const sound = new Sound();
const goal = new V2(-20, 14), look = new V3(innerWidth < innerHeight ? -17 : -6, 8.2, 4); let nextBolt = 1.2, xt = 0, phase = 0;
const applied = {}; function mood(k) { const m = MOOD[S.mood], c = (u, t) => u.value.lerp(t, k); c(U.uSun, m.sun); c(U.uAmb, m.amb); c(U.uFog, m.fog); c(U.uSky0, m.sky0); c(U.uSky1, m.sky1); c(U.uF0, m.f0); c(U.uF1, m.f1); U.uL.value.lerp(new V3(...m.L).normalize(), k).normalize(); } mood(1);
const PATH = new THREE.CatmullRomCurve3([[-20, 14], [-6, 9], [8, 6], [19, 4], [22, -6], [13, -18], [4, -21], [-10, -21], [-22, -21], [-29, -14], [-31, 0], [-27, 11]].map(([x, z]) => new V3(x, 0, z)), true);

function step(dt) {
  const p = U.uP.value; U.uT.value += dt; U.uSpin.value = S.spin; U.uS.value += dt * 2.6 * S.spin; U.uR.value += (2.3 * S.size - U.uR.value) * Math.min(1, dt * 3);
  if (S.auto) { phase = (phase + dt * .016) % 1; const q = PATH.getPointAt(phase); goal.set(q.x, q.z); }
  const vx = (goal.x - p.x), vz = (goal.y - p.y), l = Math.hypot(vx, vz), sp = Math.min(l * 1.6, 13); const nv = l > .001 ? [vx / l * sp, vz / l * sp] : [0, 0];
  U.uV.value.x += (nv[0] - U.uV.value.x) * Math.min(1, dt * 2.2); U.uV.value.y += (nv[1] - U.uV.value.y) * Math.min(1, dt * 2.2); p.x = clamp(p.x + U.uV.value.x * dt, -52, 52); p.y = clamp(p.y + U.uV.value.y * dt, -46, 30);
  const r = U.uR.value;
  // trail
  const cx = (p.x + 64) / WORLD * TS, cz = (p.y + 64) / WORLD * TS, cr = r * 1.25 / WORLD * TS;
  for (let j = Math.max(0, cz - cr - 1 | 0); j < Math.min(TS, cz + cr + 2); j++) for (let i = Math.max(0, cx - cr - 1 | 0); i < Math.min(TS, cx + cr + 2); i++) { const d = Math.hypot(i - cx, j - cz) / cr; if (d < 1) { const q = j * TS + i; trailF[q] = Math.max(trailF[q], Math.min(1, (1 - d) * 3)); } }
  const dec = Math.exp(-dt / 45); for (let i = 0; i < trailF.length; i++) { trailF[i] *= dec; trail[i * 4] = trailF[i] * 255; } trailTex.needsUpdate = true;
  // trees lose their leaves
  let eat = 0; for (let i = 0; i < trees.length; i++) { const t = trees[i], d = Math.hypot(t.x - p.x, t.z - p.y); const k = clamp(1 - (d - r * 1.1) / (r * 1.6), 0, 1) * S.spin; if (k > 0 && strip[i] < .97) { const e = Math.min(.97 - strip[i], k * dt * .75); strip[i] += e; eat += e; } else strip[i] = Math.max(0, strip[i] - dt * .014); } stripTex.needsUpdate = true;
  const pond = inPond(p.x, p.y, 1.02) ? 1 : 0, wheat = maskAt(p.x, p.y) > 120 ? 1 : .15; const near = (u, t, a, b) => u.value += (t - u.value) * Math.min(1, dt * (t > u.value ? a : b));
  FX.leaf.value = clamp(FX.leaf.value + eat * .30 - dt * .045, 0, 1); near(FX.water, pond, 1.1, .55); near(FX.straw, pond ? 0 : wheat * .8, 1.4, .8);
  PX.uDust.value.setRGB(...(pond ? [.8, .92, 1] : [.95, .62, .28])); PX.uDustA.value += ((pond ? 1.15 : .8) - PX.uDustA.value) * dt * 2;
  // stealing houses
  for (const o of debris) {
    const m = o.m;
    if (o.st === 0) { const d = Math.hypot(o.home.x - p.x, o.home.z - p.y), reach = (r * 1.35 + 1) * o.grab * (.8 + .2 * S.spin); const k = clamp(1 - (d - reach) / 5, 0, 1); m.position.set(o.home.x + (Math.random() - .5) * .09 * k, o.home.y, o.home.z + (Math.random() - .5) * .09 * k); m.rotation.set((Math.random() - .5) * .03 * k, o.ry, (Math.random() - .5) * .03 * k); if (d < reach) { o.st = 1; o.t = 0; o.h = .2; o.ang = Math.atan2(m.position.z - p.y, m.position.x - p.x); o.rr = d; o.w.set(R(-1, 1), R(-1, 1), R(-1, 1)).normalize().multiplyScalar(R(1.2, 2.4)); } }
    else if (o.st === 1) { o.t += dt; o.h += dt * (3.4 / o.mass) * S.spin * Math.min(1, .35 + o.t * .6); o.ang += dt * (2.5 / (1 + o.h * .035)) * S.spin; const [ax, az] = axisJS(o.h), tr = radJS(o.h) + 1.3 + o.mass * .5; o.rr += (tr - o.rr) * Math.min(1, dt * 2); const old = m.position.clone(); m.position.set(ax + Math.cos(o.ang) * o.rr, o.h, az + Math.sin(o.ang) * o.rr); o.v.subVectors(m.position, old).divideScalar(Math.max(dt, .001)); m.rotation.x += o.w.x * dt; m.rotation.y += (o.w.y + 1) * dt; m.rotation.z += o.w.z * dt; if (o.h > 17 + o.mass * 3 || o.t > 11) { o.st = 2; o.v.clampLength(0, 20); } }
    else if (o.st === 2) { o.v.y -= 14 * dt; m.position.addScaledVector(o.v, dt); m.rotation.x += o.w.x * 1.6 * dt; m.rotation.z += o.w.z * 1.6 * dt; if (m.position.y < .3) { m.position.y = .25; o.st = 3; o.t = 0; } }
    else if (o.st === 3) { o.t += dt; if (o.t > 16) { const k = 1 - clamp((o.t - 16) / 1, 0, 1); m.scale.setScalar(Math.max(k, .001)); if (o.t > 17 && Math.hypot(o.home.x - p.x, o.home.z - p.y) > r * 5) { o.st = 4; o.t = 0; m.position.copy(o.home); m.rotation.set(0, o.ry, 0); } } }
    else { o.t += dt; const k = clamp(o.t / .8, 0, 1); m.scale.setScalar(1 - Math.pow(1 - k, 3) * Math.cos(k * 6)); if (k >= 1) { m.scale.setScalar(1); o.st = 0; } }
  }
  millHub.rotation.z += dt * (.6 + 9 * clamp(1 - Math.hypot(MILL.x - p.x, MILL.z - p.y) / 24, 0, 1)) * S.spin;
  // lightning
  FLASH.t += dt; const ft = FLASH.t; U.uFlash.value = ft < .55 ? FLASH.k * Math.max(Math.exp(-ft * 16), ft > .11 ? .8 * Math.exp(-(ft - .11) * 13) : 0, ft > .24 ? .5 * Math.exp(-(ft - .24) * 11) : 0) : 0; bolt.visible = ft < .34 && !(ft > .075 && ft < .11);
  nextBolt -= dt * (S.storm > .01 ? 1 : 0); if (nextBolt < 0) { strike(.7 + Math.random() * .5); nextBolt = lerp(11, 1.3, S.storm) * (.6 + Math.random() * .8); }
  // x-ray wipe
  if (xt > 0) { xt -= dt; const u = 7 - xt; const e = q => q * q * (3 - 2 * q); PX.uX.value = u < 2 ? e(u / 2) * .56 : u < 5 ? .56 : .56 - .6 * e((u - 5) / 2); if (xt <= 0) PX.uX.value = -1; }
  else if (S.xray) PX.uX.value = S.xray; else PX.uX.value = -1;
  // camera
  const o = S.orbit; if (S.user < U.uT.value) o.a += dt * .018; const fol = W < Hh ? .88 : .42; look.x += (p.x * fol - look.x) * dt * .8; look.z += (p.y * .42 - look.z) * dt * .8; look.y = 8.2;
  cam.position.set(look.x + Math.sin(o.a) * Math.cos(o.e) * o.d, Math.max(1.6, look.y + Math.sin(o.e) * o.d), look.z + Math.cos(o.a) * Math.cos(o.e) * o.d); cam.lookAt(look); const sh = U.uFlash.value * .14; cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; cam.updateMatrixWorld(); PX.uFrame.value = (PX.uFrame.value + 1) % 64;
  mood(Math.min(1, dt * 1.8)); sound.update({ spin: S.spin * S.size, leaf: FX.leaf.value, water: FX.water.value, flying: debris.filter(d => d.st === 1).length });
}

// ───────────────────────── input
const ray = new THREE.Raycaster(), ground = new THREE.Plane(new V3(0, 1, 0), 0), hit = new V3(), ptr = new Map(); let mode = null, pinch = 0;
const steer = e => { ray.setFromCamera(new V2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); if (ray.ray.intersectPlane(ground, hit) && hit.distanceTo(cam.position) < 190) { S.auto = false; goal.set(clamp(hit.x, -52, 52), clamp(hit.z, -46, 30)); ui(); } };
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('pointerdown', e => { sound.start(); canvas.setPointerCapture(e.pointerId); ptr.set(e.pointerId, [e.clientX, e.clientY]); mode = ptr.size > 1 || e.button === 2 || e.shiftKey ? 'orbit' : 'steer'; pinch = 0; if (mode === 'steer') steer(e); document.body.classList.add('touched'); });
canvas.addEventListener('pointermove', e => { const o = ptr.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; ptr.set(e.pointerId, [e.clientX, e.clientY]); if (mode === 'steer') return steer(e); const b = S.orbit; S.user = U.uT.value + 6; const f = ptr.size > 1 ? .5 : 1; b.a -= dx * .005 * f; b.e = clamp(b.e + dy * .004 * f, .03, 1.25); if (ptr.size > 1) { const [p, q] = [...ptr.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) b.d = clamp(b.d * pinch / d, 22, 95); pinch = d; } });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { ptr.delete(e.pointerId); if (!ptr.size) mode = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); S.orbit.d = clamp(S.orbit.d * Math.exp(e.deltaY * .001), 22, 95); }, { passive: false });

const $ = q => document.querySelector(q);
function ui() { $('#auto').classList.toggle('on', S.auto); $('#dark').classList.toggle('on', S.mood === 'dark'); $('#blue').classList.toggle('on', S.mood === 'blue'); $('#snd').textContent = sound.muted ? 'Sound off' : 'Sound on'; $('#snd').classList.toggle('on', !sound.muted); }
for (const k of ['size', 'spin', 'storm']) $('#' + k).addEventListener('input', e => { S[k] = +e.target.value; });
$('#dark').onclick = () => { S.mood = 'dark'; ui(); }; $('#blue').onclick = () => { S.mood = 'blue'; ui(); }; $('#auto').onclick = () => { S.auto = !S.auto; ui(); };
$('#ray').onclick = () => { if (xt <= 0) xt = 7; }; $('#zap').onclick = () => { sound.start(); strike(1.2); }; $('#snd').onclick = () => { sound.start(); sound.toggle(); ui(); };
$('#hide').onclick = () => document.body.classList.toggle('clean');
$('#rec').onclick = async () => {
  const b = $('#rec'); if (b.dataset.on) return; if (!window.MediaRecorder || !canvas.captureStream) { b.textContent = 'Not supported here'; return; }
  sound.start(); b.dataset.on = 1; const s = canvas.captureStream(30), a = sound.stream(); if (a) a.getAudioTracks().forEach(t => s.addTrack(t));
  const type = ['video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), r = new MediaRecorder(s, { mimeType: type, videoBitsPerSecond: 16e6 }), c = [];
  r.ondataavailable = e => c.push(e.data); r.onstop = () => { const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(c, { type })); l.download = 'my-tornado.' + (type.includes('mp4') ? 'mp4' : 'webm'); l.click(); b.textContent = 'Record 12 s'; delete b.dataset.on; };
  r.start(); let n = 12; b.textContent = n; const iv = setInterval(() => { b.textContent = --n; if (n <= 0) { clearInterval(iv); r.stop(); } }, 1000);
};
// ───────────────────────── "get the code" panel. The follow is on trust, the post link is checked by its address. Nothing is sent anywhere.
{
  const REPO = 'https://github.com/xbtnoah/tornado', POST = /^(?:https?:\/\/)?(?:www\.|mobile\.)?(?:x|twitter)\.com\/(?:xbtnoah|i(?:\/web)?)\/status\/\d{10,}/i;
  let done = {}; try { done = JSON.parse(localStorage.tornado || '{}'); } catch {}
  const f = $('#s1'), p = $('#s2'), msg = $('#msg'), repo = $('#repo'); f.href = 'https://x.com/intent/follow?screen_name=xbtnoah'; if (done.post) p.value = done.post;
  const sync = () => {
    const v = p.value.trim(), ok = POST.test(v); if (done.follow) { f.classList.add('done'); f.textContent = '✓ X opened'; } p.classList.toggle('ok', ok);
    msg.textContent = !v ? '' : !ok ? 'That is not a link to a post by @xbtnoah. In X, tap Share, then Copy link.' : done.follow ? 'Got it. The repo is open.' : 'Got it. Now step 1.';
    done.post = ok ? v : ''; try { localStorage.tornado = JSON.stringify(done); } catch {}
    const go = ok && done.follow; repo.setAttribute('aria-disabled', !go); if (go) repo.href = REPO; else repo.removeAttribute('href');
  };
  f.addEventListener('click', () => { done.follow = 1; setTimeout(sync, 900); }); p.addEventListener('input', sync); sync();
  $('#gh').onclick = () => $('#gate').showModal(); $('#shut').onclick = () => $('#gate').close(); $('#gate').onclick = e => { if (e.target.id === 'gate') e.target.close(); };
}
addEventListener('keydown', e => { if ($('#gate').open) return; const k = e.key.toLowerCase(); if (k === 'h') $('#hide').click(); if (k === 'x') $('#ray').click(); if (k === 'l') $('#zap').click(); if (k === 'm') $('#snd').click(); });
ui();

// ───────────────────────── loop (drops resolution by itself on slow machines)
window.T = { S, U, step, render, strike, goal, FX, debris, PX, look, set phase(v) { phase = v; }, set xt(v) { xt = v; }, FLASH };
if (!Q.has('still')) { let last = performance.now(), slow = 0, cut = 0; const loop = n => { requestAnimationFrame(loop); const dt = clamp((n - last) / 1000, 0, .05); slow = lerp(slow, n - last, .04); last = n; step(dt); render(); if (slow > 34 && U.uT.value > 4 + cut * 4 && cut < 3) { cut++; const w = W, h = Hh; W = Math.round(w * .78); Hh = Math.round(h * .78); renderer.setSize(W, Hh, false); rt.a.setSize(W, Hh); rt.c.setSize(W, Hh); rt.v.setSize(W >> 1, Hh >> 1); slow = 20; } }; requestAnimationFrame(loop); }
document.body.classList.add('ready');
