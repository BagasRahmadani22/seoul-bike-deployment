/* Dunia 3D: huruf balon, padang rumput, sepeda, dan cuaca. Semua bentuk dibuat dari kode. */
window.Dunia = (() => {
const T = THREE, V = (x, y, z = 0) => new T.Vector3(x, y, z), C = h => new T.Color(h);
const hp = innerWidth < 700, diam = matchMedia('(prefers-reduced-motion:reduce)').matches;
let acak = 7; const R = (a = 1, b) => { acak = (acak * 16807) % 2147483647; const r = acak / 2147483647; return b === undefined ? r * a : a + r * (b - a); };

/* Cuaca mewakili cluster. Jumlah sepeda = rata-rata sewa / 250, dibulatkan. */
const CUACA = {
  hangat: {atas: '#1f78ea', bawah: '#a9dcff', surya: '#fff0cf', kuat: 3.3, isi: .85, akar: '#2c7d1c', ujung: '#8ccf38', awan: '#ffffff', pos: [-7, 11, 7], salju: 0, basah: 0, senja: 0, sepeda: 6},
  lembap: {atas: '#6d8aa6', bawah: '#c9d9df', surya: '#e3eef5', kuat: 1.25, isi: 1.5, akar: '#1f6334', ujung: '#6fb35a', awan: '#a9b8c6', pos: [-4, 13, 6], salju: 0, basah: 1, senja: 0, sepeda: 2},
  dingin: {atas: '#7fb0e6', bawah: '#eaf5ff', surya: '#fff8ee', kuat: 2.3, isi: 1.35, akar: '#9fc3d6', ujung: '#ffffff', awan: '#ffffff', pos: [-8, 9, 7], salju: 1, basah: 0, senja: 0, sepeda: 1},
  puncak: {atas: '#6a6fd6', bawah: '#ffc890', surya: '#ffab5e', kuat: 3.7, isi: 1.0, akar: '#4e6f22', ujung: '#d3c04a', awan: '#ffb9a3', pos: [-10, 4.6, 6], salju: 0, basah: 0, senja: 1, sepeda: 13}};

const U = {uSalju: {value: 0}, uBasah: {value: 0}, uT: {value: 0}, uAkar: {value: C('#2c7d1c')}, uUjung: {value: C('#a4e045')}};
/* Material mengilap yang bisa tertutup salju di sisi atas dan mengilap saat hujan */
function bahan(o) {
  const m = new T.MeshPhysicalMaterial({roughness: .34, clearcoat: .55, clearcoatRoughness: .22, ...o});
  m.onBeforeCompile = s => { s.uniforms.uSalju = U.uSalju; s.uniforms.uBasah = U.uBasah;
    s.fragmentShader = 'uniform float uSalju,uBasah;\n' + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      float atas=inverseTransformDirection(normal,viewMatrix).y;
      float sl=uSalju*smoothstep(.45,.72,atas);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.96,1.),sl); roughnessFactor=mix(mix(roughnessFactor,.12,uBasah*.8),.85,sl);`); };
  return m;
}

/* ---------- bentuk gembung: SDF lalu surface nets ---------- */
function gembung(sdf, min, max, h) {
  const n = [0, 1, 2].map(i => Math.ceil((max[i] - min[i]) / h) + 1), [nx, ny, nz] = n, g = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = sdf(min[0] + i * h, min[1] + j * h, min[2] + k * h);
  const peta = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sx = 0, sy = 0, sz = 0, c = 0;
    const v = q => g[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))];
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const p = v(a), q = v(a | b);
      if ((p < 0) !== (q < 0)) { const t = p / (p - q); sx += (a & 1) + (b === 1 ? t : 0); sy += (a >> 1 & 1) + (b === 2 ? t : 0); sz += (a >> 2) + (b === 4 ? t : 0); c++; } }
    if (c) { peta[id(i, j, k)] = pos.length / 3; pos.push(min[0] + (i + sx / c) * h, min[1] + (j + sy / c) * h, min[2] + (k + sz / c) * h); }
  }
  const segi = (a, b, c, d, balik) => balik ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0, P = (x, y, z) => peta[id(i - x, j - y, k - z)];
    if (s !== g[id(i + 1, j, k)] < 0) segi(P(0, 1, 1), P(0, 0, 1), P(0, 0, 0), P(0, 1, 0), !s);
    if (s !== g[id(i, j + 1, k)] < 0) segi(P(1, 0, 1), P(1, 0, 0), P(0, 0, 0), P(0, 0, 1), !s);
    if (s !== g[id(i, j, k + 1)] < 0) segi(P(1, 1, 0), P(0, 1, 0), P(0, 0, 0), P(1, 0, 0), !s);
  }
  const nor = new Float32Array(pos.length), e = h * .6;
  for (let q = 0; q < pos.length; q += 3) { const [x, y, z] = [pos[q], pos[q + 1], pos[q + 2]], a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), c = sdf(x, y, z + e) - sdf(x, y, z - e), l = Math.hypot(a, b, c) || 1; nor[q] = a / l; nor[q + 1] = b / l; nor[q + 2] = c / l; }
  const G = new T.BufferGeometry(); G.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new T.BufferAttribute(nor, 3)); G.setIndex(idx); return G;
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const lengkung = (p, n = 22) => new T.CatmullRomCurve3(p.map(q => V(q[0], q[1]))).getPoints(n).map(q => [q.x, q.y]);
const HURUF = {
  S: [lengkung([[.98, 1.3], [.62, 1.56], [.18, 1.42], [.12, 1.06], [.52, .8], [.95, .52], [.88, .13], [.44, 0], [.04, .22]], 26)],
  E: [[[0, 0], [0, 1.55]], [[0, 1.55], [.82, 1.55]], [[0, .78], [.68, .78]], [[0, 0], [.82, 0]]],
  U: [lengkung([[0, 1.55], [0, .95], [.04, .4], [.48, 0], [.92, .4], [.96, .95], [.96, 1.55]], 24)],
  L: [[[0, 1.55], [0, 0]], [[0, 0], [.8, 0]]],
  B: [[[0, 0], [0, 1.55]], lengkung([[0, 1.55], [.5, 1.55], [.8, 1.2], [.5, .84], [0, .82]], 14), lengkung([[0, .82], [.56, .82], [.94, .42], [.56, 0], [0, 0]], 14)],
  I: [[[0, 0], [0, 1.55]]],
  K: [[[0, 0], [0, 1.55]], [[.08, .7], [.86, 1.55]], [[.3, .9], [.92, 0]]]};
function huruf(nama) {
  const r = .255, seg = HURUF[nama].map(p => p.slice(1).map((q, i) => [...p[i], ...q]));
  const f = (x, y, z) => { let d = 9; for (const g of seg) { let e = 9; for (const [a, b, c, k] of g) { const dx = c - a, dy = k - b, t = Math.max(0, Math.min(1, ((x - a) * dx + (y - b) * dy) / (dx * dx + dy * dy))); e = Math.min(e, Math.hypot(x - a - dx * t, y - b - dy * t, z)); } d = smin(d, e - r, .16); } return d; };
  return gembung(f, [-.42, -.42, -.42], [1.42, 2, .42], .042);
}
const gumpal = (bola, k, h) => { const m = [9, 9, 9], M = [-9, -9, -9]; for (const [x, y, z, r] of bola) [x, y, z].forEach((q, i) => { m[i] = Math.min(m[i], q - r - .2); M[i] = Math.max(M[i], q + r + .2); });
  return gembung((x, y, z) => bola.reduce((d, [a, b, c, r]) => smin(d, Math.hypot(x - a, y - b, z - c) - r, k), 9), m, M, h); };

/* ---------- alat gabung warna ---------- */
const warnai = (g, h) => { const c = C(h), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const gabung = d => T.mergeGeometries(d);
const bola = (p, r, h, s) => { const g = new T.SphereGeometry(r, 20, 14); if (s) g.scale(...s); return warnai(g.translate(p.x, p.y, p.z), h); };
const ujung = (p, r, h) => warnai(new T.SphereGeometry(r, 10, 7).translate(p.x, p.y, p.z), h);
const pipa = (p, r, h, n = 14) => [warnai(new T.TubeGeometry(p.length > 2 ? new T.CatmullRomCurve3(p) : new T.LineCurve3(p[0], p[1]), p.length > 2 ? n : 1, r, 9), h), ujung(p[0], r, h), ujung(p[p.length - 1], r, h)];

/* ---------- sepeda ---------- */
const BIRU = '#2f7fe6', MUDA = '#7cc0fb', TUA = '#17407f', ORANYE = '#ff9a2e', PUTIH = '#e6f1fc';
function geoRoda() { const d = [warnai(new T.TorusGeometry(.72, .135, 14, 44), TUA), warnai(new T.TorusGeometry(.6, .05, 10, 40), PUTIH), warnai(new T.CylinderGeometry(.1, .1, .36, 18).rotateX(Math.PI / 2), MUDA)];
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; d.push(pipa([V(0, 0), V(Math.cos(a) * .6, Math.sin(a) * .6)], .018, PUTIH)[0]); } return gabung(d); }
const PD = V(-.12, -.04), PINGGUL = V(-.55, 1.62);
function geoRangka(baju, helm) {
  const d = [], tambah = x => Array.isArray(x) ? d.push(...x) : d.push(x);
  tambah(pipa([V(.86, .98), V(.62, .5), V(.25, .12), PD], .09, BIRU)); tambah(pipa([V(.8, 1.16), V(.42, .72), V(0, .52), V(-.3, .46)], .07, BIRU)); tambah(pipa([PD, V(-.5, 1.14)], .085, BIRU)); tambah(pipa([V(-.5, 1.12), V(-.56, 1.36)], .055, PUTIH));
  for (const z of [-.19, .19]) { tambah(pipa([V(-.42, .88, z * .4), V(-1.2, 0, z)], .045, BIRU)); tambah(pipa([V(PD.x, PD.y, z * .6), V(-1.2, 0, z)], .045, BIRU)); tambah(pipa([V(.88, .93, z * .6), V(.98, .78, z), V(1.25, 0, z)], .055, BIRU)); }
  tambah(pipa([V(.9, .86), V(.68, 1.66)], .09, BIRU));
  for (const z of [-1, 1]) { tambah(pipa([V(.68, 1.66), V(.68, 1.78, z * .24), V(.42, 1.84, z * .5)], .05, PUTIH, 10)); tambah(pipa([V(.44, 1.84, z * .49), V(.16, 1.82, z * .56)], .085, TUA)); }
  tambah(bola(V(-.62, 1.44), .3, ORANYE, [1, 1, 1]).applyMatrix4(new T.Matrix4().makeTranslation(-.62, 1.44, 0).multiply(new T.Matrix4().makeScale(1.15, .42, .82)).multiply(new T.Matrix4().makeTranslation(.62, -1.44, 0)))); tambah(pipa([V(-.5, 1.45), V(-.16, 1.44)], .085, ORANYE));
  for (const [cx, a, l] of [[-1.2, .7, 2.2], [1.25, .7, 1.5]]) { const p = []; for (let i = 0; i <= 10; i++) { const t = a + l * i / 10; p.push(V(cx + Math.cos(t) * .95, Math.sin(t) * .95)); } tambah(warnai(new T.TubeGeometry(new T.CatmullRomCurve3(p), 20, .1, 10).scale(1, 1, 1.35), MUDA)); }
  const kx = 1.32; for (let l = 0; l < 4; l++) { const y = 1.1 + l * .16, w = .28 + l * .03, e = .3 + l * .035, s = [V(kx - w, y, -e), V(kx + w, y, -e), V(kx + w, y, e), V(kx - w, y, e)]; for (let i = 0; i < 4; i++) tambah(pipa([s[i], s[(i + 1) % 4]], l === 3 ? .06 : .035, l === 3 ? BIRU : MUDA)); }
  tambah(warnai(new T.BoxGeometry(.54, .05, .58).translate(kx, 1.1, 0), MUDA)); [[1.2, 1.66, .12, '#ff5c8a'], [1.42, 1.7, -.1, '#ffd23f'], [1.3, 1.7, -.02, '#ffffff']].forEach(([x, y, z, h]) => tambah(bola(V(x, y, z), .15, h)));
  /* pengendara */
  tambah(warnai(new T.CapsuleGeometry(.36, .56, 8, 20).rotateZ(-.36).translate(-.36, 2.08, 0), baju)); tambah(bola(V(-.02, 3.0), .47, '#ffd2ac'));
  tambah(warnai(new T.SphereGeometry(.53, 24, 14, 0, 7, 0, 1.5).rotateZ(.18).translate(-.05, 3.05, 0), helm)); tambah(pipa([V(.35, 3.2, -.2), V(.47, 3.18, 0), V(.35, 3.2, .2)], .06, helm, 8));
  for (const z of [-1, 1]) { tambah(pipa([V(-.18, 2.38, z * .33), V(.12, 2.02, z * .56), V(.28, 1.92, z * .53)], .115, baju, 10)); tambah(bola(V(.3, 1.92, z * .53), .13, '#ffd2ac')); tambah(bola(V(.4, 3.0, z * .16), .058, '#1b2440')); tambah(bola(V(.36, 2.87, z * .27), .075, '#ff9d8f')); }
  return gabung(d);
}

/* ---------- panggung ---------- */
let r, s, cam, surya, isi, langit, bolaSurya, awan = [], hurufs = [], sepeda = [], hujan, saljuP, rumput, payung, boneka, lampu = [], kupu = [], bahanAwan, cahayaLampu, bahanJalan;
const kini = {}, RX = 8.1, RZ = 4.5, jalur = t => V(Math.cos(t) * RX, 0, Math.sin(t) * RZ + .55);
const dJalan = (x, z) => { const a = Math.atan2((z - .55) / RZ, x / RX), p = jalur(a); return Math.hypot(x - p.x, z - p.z); };
const tinggi = (x, z) => { const b = Math.max(0, -z - 7); return Math.min(3.2, b * b * .035) * (.75 + .3 * Math.sin(x * .28 + 1)) + .05 * Math.sin(x * .9) * Math.cos(z * .8); };

function bangun(kanvas) {
  r = new T.WebGLRenderer({canvas: kanvas, antialias: true, powerPreference: 'high-performance'});
  r.setPixelRatio(Math.min(devicePixelRatio, hp ? 1.5 : 1.75)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = .94;
  s = new T.Scene(); s.fog = new T.Fog('#c4e8ff', 20, 62); cam = new T.PerspectiveCamera(32, 1, .5, 260);
  const pm = new T.PMREMGenerator(r); s.environment = pm.fromScene(new T.RoomEnvironment(), .05).texture; s.environmentIntensity = .34;
  isi = new T.HemisphereLight('#d6ecff', '#7fae4a', 1); s.add(isi);
  surya = new T.DirectionalLight('#fff', 3); surya.castShadow = true; surya.shadow.mapSize.set(hp ? 1024 : 2048, hp ? 1024 : 2048); Object.assign(surya.shadow.camera, {left: -13, right: 13, top: 11, bottom: -9, near: 1, far: 45}); surya.shadow.bias = -.0004; surya.shadow.normalBias = .035; surya.shadow.radius = 5; s.add(surya, surya.target);
  langit = new T.Mesh(new T.SphereGeometry(120, 32, 20), new T.ShaderMaterial({side: T.BackSide, depthWrite: false, fog: false, uniforms: {a: {value: C('#2f86ee')}, b: {value: C('#c4e8ff')}}, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 a,b;varying vec3 p;void main(){gl_FragColor=vec4(mix(b,a,smoothstep(-.02,.24,p.y)),1.);\n#include <colorspace_fragment>\n}'})); s.add(langit);
  bolaSurya = new T.Mesh(new T.SphereGeometry(2.6, 32, 24), new T.MeshBasicMaterial({color: '#fff4c4', fog: false, toneMapped: false})); s.add(bolaSurya);
  const kv = document.createElement('canvas'); kv.width = kv.height = 128; const k = kv.getContext('2d'), gr = k.createRadialGradient(64, 64, 8, 64, 64, 64); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.35, 'rgba(255,255,255,.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = gr; k.fillRect(0, 0, 128, 128);
  const sinar = new T.Sprite(new T.SpriteMaterial({map: new T.CanvasTexture(kv), color: '#ffe9a8', depthWrite: false, fog: false, blending: T.AdditiveBlending})); sinar.scale.setScalar(17); bolaSurya.add(sinar); bolaSurya.sinar = sinar;

  /* tanah */
  const tg = new T.PlaneGeometry(110, 70, 130, 90).rotateX(-Math.PI / 2).translate(0, 0, -16), tp = tg.attributes.position; for (let i = 0; i < tp.count; i++) tp.setY(i, tinggi(tp.getX(i), tp.getZ(i))); tg.computeVertexNormals();
  const tm = new T.MeshLambertMaterial(); tm.onBeforeCompile = q => { q.uniforms.uAkar = U.uAkar; q.uniforms.uUjung = U.uUjung; q.vertexShader = 'varying float vz;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvz=position.z;'); q.fragmentShader = 'uniform vec3 uAkar,uUjung;varying float vz;\n' + q.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(uAkar,uUjung,.28+.42*smoothstep(4.,-14.,vz));'); };
  const tanah = new T.Mesh(tg, tm); tanah.receiveShadow = true; s.add(tanah);
  /* jalan sepeda */
  bahanJalan = new T.MeshStandardMaterial({color: '#f6d9b0', roughness: .9}); const pita = (lebar, y, m, dari = 0, ke = Math.PI * 2, n = 180) => { const p = [], ix = []; for (let i = 0; i <= n; i++) { const a = dari + (ke - dari) * i / n, q = jalur(a), t = V(-Math.sin(a) * RX, 0, Math.cos(a) * RZ).normalize(), nx = -t.z, nz = t.x; for (const e of [-1, 1]) p.push(q.x + nx * lebar * e, y, q.z + nz * lebar * e); if (i < n) { const b = i * 2; ix.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { g.index.array.reverse(); g.computeVertexNormals(); } const me = new T.Mesh(g, m); me.receiveShadow = true; s.add(me); };
  pita(.78, .075, new T.MeshStandardMaterial({color: '#fffdf6', roughness: .8})); pita(.68, .085, bahanJalan); const grs = new T.MeshStandardMaterial({color: '#fffdf6', roughness: .8}); for (let i = 0; i < 44; i++) pita(.035, .095, grs, i / 44 * 6.2832, (i + .5) / 44 * 6.2832, 4);

  /* rumput */
  const N = hp ? 16000 : 52000, bl = new T.BufferGeometry(); bl.setAttribute('position', new T.Float32BufferAttribute([-.032, 0, 0, .032, 0, 0, -.024, .5, 0, .024, .5, 0, 0, 1, 0], 3)); bl.setAttribute('normal', new T.Float32BufferAttribute(Array(5).fill([0, 1, 0]).flat(), 3)); bl.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]);
  const rm = new T.MeshLambertMaterial({side: T.DoubleSide}); rm.onBeforeCompile = q => { Object.assign(q.uniforms, {uT: U.uT, uAkar: U.uAkar, uUjung: U.uUjung});
    q.vertexShader = 'uniform float uT;varying float vh,vr;\n' + q.vertexShader.replace('#include <begin_vertex>', `vec3 transformed=position;vh=position.y;vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);vr=fract(sin(dot(ip.xz,vec2(12.9,78.2)))*43758.5);
      float a=sin(ip.x*.55+ip.z*.35+uT*1.5)*.16+sin(ip.x*1.9+uT*3.1+vr*6.)*.06;transformed.x+=(a+.18*(vr-.5))*vh*vh*1.6;transformed.z+=(vr-.5)*.7*vh*vh;`).replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\ntransformedNormal=normalize(normalMatrix*vec3(0.,1.,0.));');
    q.fragmentShader = 'uniform vec3 uAkar,uUjung;varying float vh,vr;\n' + q.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=mix(uAkar,uUjung,vh*(.72+.35*vr));').replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;'); };
  rumput = new T.InstancedMesh(bl, rm, N); rumput.receiveShadow = true; const M = new T.Matrix4(), Q = new T.Quaternion(); let n = 0;
  while (n < N) { const dekat = R() < .72, x = dekat ? R(-11.5, 11.5) : R(-22, 22), z = dekat ? R(-4.5, 9.5) : R(-15, 0), dj = dJalan(x, z); if (dj < .86) continue; const t = (dekat ? R(.2, .44) : R(.24, .5)) * Math.min(1, .45 + (dj - .86)); M.compose(V(x, tinggi(x, z) - .02, z), Q.setFromAxisAngle(V(0, 1, 0), R(-.7, .7)), V(R(.8, 1.35), t, 1)); rumput.setMatrixAt(n++, M); }
  rumput.frustumCulled = false; s.add(rumput);

  /* huruf */
  const warna = {S: '#2f7fe6', E: '#ff9a2e', U: '#ff5c8a', L: '#ffd23f', B: '#ff4b3e', I: '#ffd23f', K: '#2f7fe6'}, geo = {}, taruh = (kata, y, z, sk, w2 = {}) => {
    const lebar = {S: 1.05, E: .85, O: 1.62, U: .98, L: .82, B: .95, I: .02, K: .92}, jr = .66; let tot = -jr; for (const h of kata) tot += lebar[h] + jr; let x = -tot * sk / 2;
    [...kata].forEach((h, i) => { const g = new T.Group(), w = lebar[h]; let me;
      if (h === 'O') { me = new T.Mesh(geoRoda(), bahan({vertexColors: true})); me.scale.setScalar(1.18); me.position.y = .78; g.roda = me; }
      else { geo[h] ??= huruf(h); me = new T.Mesh(geo[h], bahan({color: w2[i] || warna[h], roughness: .26, clearcoat: .9, clearcoatRoughness: .12, sheen: .3})); me.position.set(-w / 2, 0, 0); }
      me.castShadow = me.receiveShadow = true; g.add(me); g.scale.setScalar(sk); g.position.set(x + w * sk / 2, y, z + .22 * Math.sin(i * 2.1)); g.rotation.set(-.05, R(-.16, .16), R(-.05, .05)); g.dasar = {y, sk, rz: g.rotation.z, f: R(6)}; g.v = 0; g.p = 0; s.add(g); hurufs.push(g); x += (w + jr) * sk; }); };
  taruh('SEOUL', 2.72, -2.0, 1.3, {1: '#ff9a2e'}); taruh('BIKE', .36, 1.5, 1.24, {3: '#19b59a'});
  /* bantal bukit kecil untuk baris belakang */
  const gd = new T.Mesh(new T.SphereGeometry(1, 48, 24).scale(6.7, 2.5, 2.5), tm); gd.position.set(0, 0, -1.9); gd.receiveShadow = true; s.add(gd);
  const gr2 = new T.InstancedMesh(bl, rm, hp ? 4500 : 15000); for (let i = 0; i < gr2.count; i++) { let x, z; do { x = R(-1, 1); z = R(-1, 1); } while (x * x + z * z > .97); M.compose(V(x * 6.7, Math.sqrt(1 - x * x - z * z) * 2.5 - .03, z * 2.5 - 1.9), Q.setFromAxisAngle(V(0, 1, 0), R(-.7, .7)), V(R(.8, 1.3), R(.16, .34), 1)); gr2.setMatrixAt(i, M); } gr2.receiveShadow = true; s.add(gr2);

  /* pohon, awan, bunga */
  const ph = gabung([warnai(gumpal([[0, 1.7, 0, .85], [-.62, 1.35, .1, .58], [.62, 1.38, 0, .6], [.1, 2.35, -.05, .58], [.05, 1.4, .5, .5], [-.4, 2.0, .3, .42], [.5, 2.0, .25, .44]], .12, .1), '#3fae3a'), ...pipa([V(0, -.2), V(0, 1)], .2, '#a9693c')]), pm2 = bahan({vertexColors: true, roughness: .6, clearcoat: .15});
  for (const [x, z, k] of [[-10.6, -4.2, 1.5], [10.9, -4.6, 1.7], [-14.5, -8, 1.9], [14.8, -8.5, 1.6], [-7.6, -8.6, 1.2], [8, -9.4, 1.25], [-19, -12, 2.2], [19.5, -13, 2.1], [4, -11.5, 1], [-3.4, -12, 1.05]]) { const t = new T.Mesh(ph, pm2); t.position.set(x, tinggi(x, z), z); t.scale.setScalar(k); t.rotation.y = R(6); t.castShadow = t.receiveShadow = true; s.add(t); }
  bahanAwan = new T.MeshStandardMaterial({color: '#fff', roughness: 1, emissive: '#fff', emissiveIntensity: .28, fog: false}); const ga = [gumpal([[0, 0, 0, 1], [1.15, -.12, .1, .78], [-1.15, -.15, 0, .74], [.5, .62, 0, .74], [-.45, .5, .1, .62], [2, -.35, 0, .45], [-1.95, -.35, 0, .42]], .4, .13), gumpal([[0, 0, 0, .9], [1, -.1, 0, .66], [-.95, -.18, .1, .6], [.2, .55, 0, .6]], .4, .13)];
  for (const [x, y, z, k] of [[-13, 7.4, -27, 1.5], [-3, 9.6, -34, 1.5], [8.5, 8.2, -29, 1.7], [18, 6.2, -30, 1.5], [-22, 5.6, -31, 1.6], [3, 6.4, -38, 1], [27, 9.5, -35, 1.9], [-31, 9.5, -37, 1.9]]) { const a = new T.Mesh(ga[awan.length % 2], bahanAwan); a.position.set(x, y, z); a.scale.setScalar(k); a.x0 = x; s.add(a); awan.push(a); }
  const bunga = h => { const d = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; d.push(bola(V(Math.cos(a) * .17, 0, Math.sin(a) * .17), .115, h, [1, .55, 1])); } d.push(bola(V(0, .05), .1, '#ffc928')); return gabung(d).rotateX(.55); };
  ['#ffffff', '#ff7fa8', '#ff8a5c', '#ffe066'].forEach(h => { const im = new T.InstancedMesh(bunga(h), bahan({vertexColors: true, roughness: .5}), hp ? 14 : 26); for (let i = 0; i < im.count; i++) { let x, z; do { x = R(-12.5, 12.5); z = i % 3 ? R(4.8, 8.4) : R(-7, 3); } while (dJalan(x, z) < 1.15 || (Math.abs(x) < 6.6 && z > -3.6 && z < 2.6)); M.compose(V(x, tinggi(x, z) + R(.28, .44), z), Q.setFromAxisAngle(V(0, 1, 0), R(-1, 1)), V(1, 1, 1).multiplyScalar(R(.8, 1.35))); im.setMatrixAt(i, M); } im.castShadow = true; s.add(im); });
  /* menara di bukit */
  const mn = new T.Mesh(gabung([...pipa([V(0, 0), V(0, 3)], .24, '#f4f7fb'), bola(V(0, 3.25), .72, '#f4f7fb', [1, .55, 1]), bola(V(0, 3.62), .5, BIRU, [1, .6, 1]), ...pipa([V(0, 3.8), V(0, 5)], .1, '#f4f7fb'), ...pipa([V(0, 4.9), V(0, 5.7)], .06, '#ff4b3e')]), bahan({vertexColors: true})); mn.position.set(-4.6, 2.2, -19); mn.scale.setScalar(1.25); s.add(mn);

  /* benda cuaca */
  boneka = new T.Mesh(gabung([bola(V(0, .55), .62, '#fbfdff'), bola(V(0, 1.42), .45, '#fbfdff'), warnai(new T.ConeGeometry(.08, .36, 12).rotateX(Math.PI / 2).translate(0, 1.42, .58), ORANYE), bola(V(-.15, 1.55, .4), .055, '#1b2440'), bola(V(.15, 1.55, .4), .055, '#1b2440'), warnai(new T.TorusGeometry(.36, .11, 10, 24).rotateX(Math.PI / 2).translate(0, 1.07, 0), '#ff4b3e'), bola(V(0, 1.86), .34, BIRU, [1, .72, 1]), bola(V(0, 2.18), .12, '#fff')]), bahan({vertexColors: true})); boneka.position.set(6.15, 0, 2.6); boneka.rotation.y = -.3;
  const kb = []; for (let i = 0; i < 8; i++) kb.push(warnai(new T.SphereGeometry(1.05, 8, 10, i * Math.PI / 4, Math.PI / 4, 0, 1.25).scale(1, .72, 1).translate(0, 1.55, 0), i % 2 ? '#ffffff' : '#19b59a')); payung = new T.Mesh(gabung([...kb, ...pipa([V(0, .1), V(0, 2.35)], .05, '#17407f'), ...pipa([V(0, .1), V(.1, 0), V(.22, .1)], .06, ORANYE, 8)]), bahan({vertexColors: true, side: T.DoubleSide})); payung.position.set(6.15, .1, 2.5); payung.rotation.z = .16;
  for (const o of [boneka, payung]) { o.castShadow = true; o.scale.setScalar(.001); s.add(o); }
  const bl2 = new T.MeshStandardMaterial({color: '#fff3cf', emissive: '#ffcf6b', emissiveIntensity: 0}); cahayaLampu = bl2; for (const [x, z] of [[-9.4, 2.9], [9.4, 2.9], [-6.9, -4.6], [6.9, -4.6]]) { const l = new T.Mesh(gabung(pipa([V(0, 0), V(0, 2.5)], .075, '#17407f')), bahan({vertexColors: true})), b = new T.Mesh(new T.SphereGeometry(.27, 20, 14), bl2); b.position.y = 2.65; l.add(b); l.position.set(x, 0, z); l.castShadow = true; s.add(l); }
  const pt = (jml, m, tetes) => { const g = new T.InstancedMesh(tetes, m, jml); g.d = Array.from({length: jml}, () => [R(-13, 13), R(12), R(-7, 10), R(.7, 1.3)]); g.frustumCulled = false; g.visible = false; s.add(g); return g; };
  hujan = pt(hp ? 260 : 620, new T.MeshBasicMaterial({color: '#e6f4ff', transparent: true, opacity: .55}), new T.CapsuleGeometry(.011, .34, 2, 5)); saljuP = pt(hp ? 260 : 560, new T.MeshBasicMaterial({color: '#fff'}), new T.SphereGeometry(.05, 7, 6));
  for (let i = 0; i < 6; i++) { const g = new T.Group(), m = new T.MeshStandardMaterial({color: ['#ffd23f', '#ff7fa8', '#7cc0fb'][i % 3], side: T.DoubleSide, roughness: .6}); for (const e of [-1, 1]) { const w = new T.Mesh(new T.CircleGeometry(.15, 14).scale(.8, 1, 1).translate(.13 * e, 0, 0).rotateX(-1.3), m); g.add(w); } g.f = R(9); s.add(g); kupu.push(g); }

  /* sepeda */
  const gRoda = geoRoda(), orang = [['#ff5c8a', '#ffd23f'], ['#ffd23f', '#ff4b3e'], ['#19b59a', '#ffffff'], ['#ff7a45', '#2f7fe6']].map(a => geoRangka(...a)), bv = bahan({vertexColors: true}), celana = bahan({color: '#22407c'}), gk = new T.CapsuleGeometry(.135, .82, 6, 12), gp = gabung([bola(V(.06, 0), .17, '#ffffff', [1.3, .75, .8])]);
  for (let i = 0; i < 13; i++) { const g = new T.Group(); const b = new T.Mesh(orang[i % 4], bv); g.add(b); g.roda = [-1.2, 1.25].map(x => { const w = new T.Mesh(gRoda, bv); w.position.x = x; g.add(w); return w; }); g.kaki = [1, -1].map(z => { const a = new T.Mesh(gk, celana), c = new T.Mesh(gk, celana), p = new T.Mesh(gp, bv); g.add(a, c, p); return {z, a, c, p}; }); g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); g.t = i / 13; g.k = 0; s.add(g); sepeda.push(g); }
  ukuran(); addEventListener('resize', ukuran);
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; });
  const rc = new T.Raycaster(); addEventListener('pointerdown', e => { if (e.target.closest('a,button,input,.panel') || !aktif) return; rc.setFromCamera({x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2}, cam); for (const h of hurufs) if (rc.intersectObject(h, true).length) { h.v = 7; break; } });
}
let mx = 0, my = 0, sx = 0, sy = 0, aktif = true, gulir = 0, nama = 'hangat', tuju = CUACA.hangat, akhir = false, jarak = 20;
function ukuran() { const w = innerWidth, h = innerHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = cam.aspect < .8 ? 48 : 30; jarak = Math.max(17.5, 5.7 / (Math.tan(cam.fov * Math.PI / 360) * cam.aspect)); cam.updateProjectionMatrix(); }

const W = {}, warnaKunci = ['atas', 'bawah', 'surya', 'akar', 'ujung', 'awan'], angkaKunci = ['kuat', 'isi', 'salju', 'basah', 'senja'];
for (const q of warnaKunci) W[q] = C(CUACA.hangat[q]); for (const q of angkaKunci) kini[q] = CUACA.hangat[q]; const posS = V(...CUACA.hangat.pos), sasaran = V(0, 0, 0), tmp = C('#fff');
const arah = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()); };
let urut = [0, 4, 8, 11, 2, 6, 9, 1, 5, 10, 3, 7, 12], waktu = 0;
function maju(dt) {
  waktu += dt; const l = 1 - Math.exp(-dt * 2.6), M = new T.Matrix4(); U.uT.value = waktu;
  for (const q of warnaKunci) W[q].lerp(tmp.set(tuju[q]), l); for (const q of angkaKunci) kini[q] += (tuju[q] - kini[q]) * l; posS.lerp(V(...tuju.pos), l);
  langit.material.uniforms.a.value.copy(W.atas); langit.material.uniforms.b.value.copy(W.bawah); s.fog.color.copy(W.bawah); s.fog.near = jarak + 2.5 - kini.basah * 5; s.fog.far = jarak + 44 - kini.basah * 18; langit.position.copy(cam.position);
  U.uSalju.value = kini.salju; U.uBasah.value = kini.basah; U.uAkar.value.copy(W.akar); U.uUjung.value.copy(W.ujung); bahanAwan.color.copy(W.awan); bahanAwan.emissive.copy(W.awan); bahanAwan.emissiveIntensity = .3 - kini.basah * .16;
  surya.color.copy(W.surya); surya.intensity = kini.kuat; surya.position.copy(posS).multiplyScalar(1.5); isi.color.copy(W.bawah); isi.groundColor.copy(W.akar); isi.intensity = kini.isi; bahanJalan.color.set('#f6d9b0').lerp(tmp.set('#e9f1f8'), kini.salju * .7).lerp(tmp.set('#b99f86'), kini.basah * .5); bahanJalan.roughness = .9 - kini.basah * .7;
  bolaSurya.position.set(-19 + kini.senja * 7, 11.5 - kini.senja * 5.5, -46); bolaSurya.material.color.set('#fff6cf').lerp(tmp.set('#fff0b8'), kini.senja); const ts = 1 - kini.basah; bolaSurya.scale.setScalar(Math.max(.001, ts * (1 + kini.senja * .7))); bolaSurya.sinar.material.color.set('#ffe9a8').lerp(tmp.set('#ff9d5c'), kini.senja); cahayaLampu.emissiveIntensity = kini.senja * 1.6; cahayaLampu.color.set('#fff3cf').lerp(tmp.set('#ffd36b'), kini.senja);
  awan.forEach((a, i) => { a.position.x = a.x0 + Math.sin(waktu * .05 + i) * 2.4; a.scale.y = a.scale.x * (1 + .02 * Math.sin(waktu * .8 + i)); });
  for (const h of hurufs) { const d = h.dasar; h.v += (-h.p * 90 - h.v * 6) * Math.min(dt, .03); h.p += h.v * Math.min(dt, .03); const n = Math.sin(waktu * 1.3 + d.f) * .012; h.scale.set(d.sk * (1 - h.p * .28 - n), d.sk * (1 + h.p * .45 + n), d.sk * (1 - h.p * .28)); h.position.y = d.y + Math.max(0, h.p) * .9; h.rotation.z = d.rz + Math.sin(waktu * .9 + d.f) * .018; if (h.roda) h.roda.rotation.z = -waktu * .5; }
  const jml = tuju.sepeda; sepeda.forEach((g, i) => { const ada = urut.indexOf(i) < jml ? 1 : 0; g.k += (ada - g.k) * (1 - Math.exp(-dt * 4)); g.visible = g.k > .02; if (!g.visible) return; const a = Math.PI * .62 - g.t * Math.PI * 2 - waktu * (.105 + .02 * kini.senja), p = jalur(a), q = jalur(a - .01), sk = .5 * g.k; g.position.set(p.x, .095 + .86 * sk, p.z); g.rotation.y = Math.atan2(-(q.z - p.z), q.x - p.x); g.scale.setScalar(sk); const pt = -waktu * 5 - i;
    for (const w of g.roda) w.rotation.z = pt * .8; for (const {z, a: at, c, p: sp} of g.kaki) { const f = pt + (z > 0 ? 0 : Math.PI), kaki = V(PD.x + Math.cos(f) * .3, PD.y + .12 + Math.sin(f) * .3, z * .33), pg = V(PINGGUL.x, PINGGUL.y, z * .2), dv = kaki.clone().sub(pg), D = Math.min(2.06, dv.length()), tg = Math.sqrt(Math.max(.01, 1.04 ** 2 - (D / 2) ** 2)), lt = pg.clone().addScaledVector(dv, .5).add(V(-dv.y, dv.x).normalize().multiplyScalar(tg)); arah(at, pg, lt); arah(c, lt, kaki); sp.position.copy(kaki); } });
  for (const [g, v, kec, goy] of [[hujan, kini.basah, 11, 0], [saljuP, kini.salju, 1.1, .5]]) { g.visible = v > .03; if (!g.visible) continue; g.count = Math.floor(g.d.length * v); g.d.forEach((d, i) => { const y = 12 - ((12 - d[1] + waktu * kec * d[3]) % 12); M.makeTranslation(d[0] + goy * Math.sin(waktu + i), y, d[2] + goy * Math.cos(waktu * .7 + i)); if (goy) { M.elements[0] = M.elements[5] = M.elements[10] = d[3]; } g.setMatrixAt(i, M); }); g.instanceMatrix.needsUpdate = true; }
  boneka.scale.setScalar(Math.max(.001, kini.salju * .92)); payung.scale.setScalar(Math.max(.001, kini.basah * .95));
  kupu.forEach((g, i) => { const v = (1 - kini.basah) * (1 - kini.salju); g.visible = v > .1; const t = waktu * .35 + g.f; g.position.set(Math.sin(t * 1.1 + i) * 7.5, 2 + Math.sin(t * 2.3) * .9 + i * .28, 3 + Math.cos(t + i * 2) * 2.6); g.rotation.y = t; const f = Math.sin(waktu * 13 + i) * .8; g.children[0].rotation.z = f; g.children[1].rotation.z = -f; g.scale.setScalar(v); });
  sx += (mx - sx) * .05; sy += (my - sy) * .05; const u = akhir ? 0 : Math.min(1, gulir); cam.position.set(sx * 1.1, 4.9 - u * 2.6 - sy * .35, jarak + .4 - u * 6); sasaran.set(sx * .25, akhir ? 4.9 : 2.3 + u * .5, 0); cam.lookAt(sasaran); r.render(s, cam);
}
let lama = 0, jalan = false; const ulang = t => { if (!jalan) return; const dt = Math.min(.05, (t - lama) / 1000 || .016); lama = t; if (aktif && !document.hidden) maju(dt); requestAnimationFrame(ulang); };
return {CUACA, mulai(k) { bangun(k); maju(.016); if (diam) { maju(0); } else { jalan = true; requestAnimationFrame(ulang); } }, berhenti() { jalan = false; }, langkah: maju,
  cuaca(n) { nama = n; tuju = CUACA[n]; if (diam) { for (let i = 0; i < 60; i++) maju(.05); } }, gulir(v, tampak, ujung) { gulir = v; aktif = tampak; akhir = ujung; if (diam && tampak) maju(0); }, info: () => r.info.render, get nama() { return nama; }};
})();

