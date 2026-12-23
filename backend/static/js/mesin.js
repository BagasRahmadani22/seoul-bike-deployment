/* Mesin hitung. Rumusnya mengikuti scikit-learn, SciPy, dan src/dbcv.py. Berjalan di Web Worker supaya halaman tidak macet. */
function BuatMesin() {
  /* Suku pertama dihitung di luar putaran supaya nilainya selalu pecahan dan cepat dihitung */
  function kuadrat(X, d, a, b) { const i = a * d, j = b * d, p = X[i] - X[j], q = X[i + 1] - X[j + 1]; if (d === 3) { const r = X[i + 2] - X[j + 2]; return p * p + q * q + r * r; } let s = p * p + q * q; for (let f = 2; f < d; f++) { const r = X[i + f] - X[j + f]; s += r * r; } return s; }
  let simpanZ = {};
  /* Putaran terdalam dipisah menjadi fungsi kecil supaya dioptimalkan browser */
  function isiJarak(D, X, n, d) { for (let i = 0, p = 0; i < n; i++) for (let j = i + 1; j < n; j++) D[p++] = Math.sqrt(kuadrat(X, d, i, j)); }
  function langkahSingle(X, d, n, x, gab, D) { let m = Infinity, y = 0; for (let i = 0; i < n; i++) { if (gab[i]) continue; const e = Math.sqrt(kuadrat(X, d, x, i)); if (D[i] > e) D[i] = e; if (D[i] < m) { m = D[i]; y = i; } } return y; }
  function terdekat(D, B, uk, n, x, y, m) { for (let i = 0; i < x; i++) if (uk[i] > 0) { const e = D[B[i] + x]; if (e < m) { m = e; y = i; } } const b = B[x]; for (let i = x + 1; i < n; i++) if (uk[i] > 0) { const e = D[b + i]; if (e < m) { m = e; y = i; } } return y; }
  function perbarui(D, B, uk, n, x, y, m, nx, ny, mode) { for (let i = 0; i < n; i++) { const ni = uk[i]; if (ni === 0 || i === y) continue; const a = D[i < x ? B[i] + x : B[x] + i], q = i < y ? B[i] + y : B[y] + i, b = D[q]; if (mode === 0) { const t = 1 / (nx + ny + ni); D[q] = Math.sqrt((ni + nx) * t * a * a + (ni + ny) * t * b * b - ni * t * m * m); } else if (mode === 1) D[q] = a > b ? a : b; else D[q] = (nx * a + ny * b) / (nx + ny); } }
  function rapat(X, d, I, m, core) { for (let a = 0; a < m; a++) for (let b = a + 1; b < m; b++) { const e = kuadrat(X, d, I[a], I[b]); if (e > 0) { const v = d === 3 ? 1 / (e * Math.sqrt(e)) : d === 2 ? 1 / e : Math.pow(e, -d / 2); core[a] += v; core[b] += v; } } }
  function langkahPrim(X, d, I, m, core, k, dekat, sdh) { let bm = Infinity, bi = 0; const p = I[k], ck = core[k]; for (let j = 0; j < m; j++) { let r = Math.sqrt(kuadrat(X, d, p, I[j])); if (core[j] > r) r = core[j]; if (ck > r) r = ck; if (r < dekat[j]) dekat[j] = r; if (sdh[j] === 0 && dekat[j] < bm) { bm = dekat[j]; bi = j; } } return bi; }
  function asalSisi(X, d, I, m, core, q, w, masuk) { const p = I[q], c = core[q], tol = 1e-8 + 1e-5 * w; for (let j = 0; j < m; j++) { if (masuk[j] === 0 || j === q) continue; let r = Math.sqrt(kuadrat(X, d, p, I[j])); if (core[j] > r) r = core[j]; if (c > r) r = c; if (Math.abs(r - w) <= tol) return j; } return 0; }
  function pisahMin(X, d, I, ci, x, J, cj, y) { let m = Infinity; for (let a = 0; a < x.length; a++) { const p = I[x[a]], c = ci[x[a]]; for (let b = 0; b < y.length; b++) { let r = Math.sqrt(kuadrat(X, d, p, J[y[b]])); if (c > r) r = c; if (cj[y[b]] > r) r = cj[y[b]]; if (r < m) m = r; } } return m; }
  function tetangga(X, n, d, e2, jml) { for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (kuadrat(X, d, i, j) <= e2) { jml[i]++; jml[j]++; } }
  function jumlahJarak(X, n, d, i, l, K, S) { const a = l[i]; if (a < 0) return; for (let j = i + 1; j < n; j++) { const b = l[j]; if (b < 0) continue; const e = Math.sqrt(kuadrat(X, d, i, j)); S[i * K + b] += e; S[j * K + a] += e; } }

  function kmeans({X, n, d, k, ulang = 10}) {
    let benih = 42; const acak = () => { benih = (benih + 0x6D2B79F5) | 0; let t = Math.imul(benih ^ benih >>> 15, 1 | benih); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    let baik = null; const coba = 2 + Math.floor(Math.log(k));
    for (let u = 0; u < (k === 1 ? 1 : ulang); u++) {
      const C = new Float64Array(k * d), dk = new Float64Array(n), jr = (i, c, A = C) => { let s = 0; for (let f = 0; f < d; f++) { const q = X[i * d + f] - A[c * d + f]; s += q * q; } return s; };
      let p = Math.floor(acak() * n); C.set(X.subarray(p * d, p * d + d)); let tot = 0; for (let i = 0; i < n; i++) tot += dk[i] = jr(i, 0);
      for (let c = 1; c < k; c++) { let bt = Infinity, bp = 0; for (let t = 0; t < coba; t++) { let r = acak() * tot, q = 0; while (q < n - 1 && (r -= dk[q]) > 0) q++; let s = 0; for (let i = 0; i < n; i++) s += Math.min(dk[i], kuadrat(X, d, i, q)); if (s < bt) { bt = s; bp = q; } } C.set(X.subarray(bp * d, bp * d + d), c * d); for (let i = 0; i < n; i++) dk[i] = Math.min(dk[i], kuadrat(X, d, i, bp)); tot = bt; }
      const lab = new Int16Array(n).fill(-1); let inert = 0;
      for (let it = 0; it < 300; it++) { let ubah = 0; inert = 0; const S = new Float64Array(k * d), m = new Float64Array(k); for (let i = 0; i < n; i++) { let b = Infinity, l = 0; for (let c = 0; c < k; c++) { const q = jr(i, c); if (q < b) { b = q; l = c; } } if (lab[i] !== l) { lab[i] = l; ubah++; } inert += b; m[l]++; for (let f = 0; f < d; f++) S[l * d + f] += X[i * d + f]; } if (!ubah) break; for (let c = 0; c < k; c++) if (m[c]) for (let f = 0; f < d; f++) C[c * d + f] = S[c * d + f] / m[c]; }
      if (!baik || inert < baik.inertia) baik = {lab, inertia: inert, pusat: [...Array(k)].map((_, c) => [...C.subarray(c * d, c * d + d)])};
    } return baik;
  }

  /* Linkage: algoritma nearest-neighbor chain, sama dengan SciPy */
  function linkage({X, n, d, cara, kunci}) {
    if (simpanZ[kunci + cara]) return simpanZ[kunci + cara]; for (const q in simpanZ) if (!q.startsWith(kunci)) delete simpanZ[q];
    const Z = [];
    if (cara === 'single') { const gab = new Uint8Array(n), D = new Float64Array(n).fill(Infinity); let x = 0; for (let k = 0; k < n - 1; k++) { gab[x] = 1; const y = langkahSingle(X, d, n, x, gab, D); Z.push([x, y, D[y]]); x = y; } }
    else {
      const D = new Float64Array(n * (n - 1) / 2), B = new Float64Array(n); for (let i = 0; i < n; i++) B[i] = n * i - i * (i + 1) / 2 - i - 1;
      isiJarak(D, X, n, d);
      const mode = ['ward', 'complete', 'average'].indexOf(cara), at = (a, b) => a < b ? B[a] + b : B[b] + a, uk = new Float64Array(n).fill(1), rantai = new Int32Array(n); let pj = 0;
      for (let k = 0; k < n - 1; k++) { let x, y, m; if (!pj) { pj = 1; for (let i = 0; i < n; i++) if (uk[i] > 0) { rantai[0] = i; break; } }
        for (;;) { x = rantai[pj - 1]; if (pj > 1) { y = rantai[pj - 2]; m = D[at(x, y)]; } else { m = Infinity; y = -1; } y = terdekat(D, B, uk, n, x, y, m); m = D[at(x, y)]; if (pj > 1 && y === rantai[pj - 2]) break; rantai[pj++] = y; }
        pj -= 2; if (x > y) [x, y] = [y, x]; const nx = uk[x], ny = uk[y]; Z.push([x, y, m]); uk[x] = 0; uk[y] = nx + ny;
        perbarui(D, B, uk, n, x, y, m, nx, ny, mode); }
    }
    Z.sort((a, b) => a[2] - b[2]); const induk = new Int32Array(2 * n - 1).map((_, i) => i), ban = new Int32Array(2 * n - 1).fill(1), cari = x => { let p = x; while (induk[x] !== x) x = induk[x]; while (induk[p] !== x) [p, induk[p]] = [induk[p], x]; return x; };
    Z.forEach((r, i) => { let a = cari(r[0]), b = cari(r[1]); if (a > b) [a, b] = [b, a]; induk[a] = induk[b] = n + i; r[0] = a; r[1] = b; r[3] = ban[n + i] = ban[a] + ban[b]; });
    /* Cukup simpan 29 penggabungan terakhir dan anggota 30 cabangnya */
    const mulai = Math.max(0, n - 1 - 29), T = Z.slice(mulai), daun = []; for (const r of T) for (const c of [r[0], r[1]]) if (c < n + mulai) daun.push(c); const lab = new Uint8Array(n);
    daun.forEach((q, i) => { const t = [q]; while (t.length) { const c = t.pop(); if (c < n) lab[c] = i; else t.push(Z[c - n][0], Z[c - n][1]); } });
    return simpanZ[kunci + cara] = {daun, lab, gabung: T};
  }
  /* Memotong hierarki. Penomoran cluster mengikuti _hc_cut di scikit-learn */
  function potong({h, n, k}) {
    const G = h.gabung, m0 = 2 * n - 1 - G.length, H = [-(Math.max(G[G.length - 1][0], G[G.length - 1][1]) + 1)];
    const naik = (p) => { const x = H[p]; while (p > 0) { const q = (p - 1) >> 1; if (x < H[q]) { H[p] = H[q]; p = q; } else break; } H[p] = x; }, turun = () => { let p = 0; const x = H[0], e = H.length; let c = 1; while (c < e) { if (c + 1 < e && !(H[c] < H[c + 1])) c++; H[p] = H[c]; p = c; c = 2 * p + 1; } H[p] = x; while (p > 0) { const q = (p - 1) >> 1; if (x < H[q]) { H[p] = H[q]; p = q; } else break; } H[p] = x; };
    for (let i = 1; i < k; i++) { const [a, b] = G[-H[0] - m0]; H.push(-a); naik(H.length - 1); if (H[0] < -b) { H[0] = -b; turun(); } }
    const peta = new Int16Array(h.daun.length), di = new Map(h.daun.map((q, i) => [q, i])); H.forEach((q, i) => { const t = [-q]; while (t.length) { const c = t.pop(); if (di.has(c)) peta[di.get(c)] = i; else t.push(G[c - m0][0], G[c - m0][1]); } });
    const L = new Int16Array(n); for (let i = 0; i < n; i++) L[i] = peta[h.lab[i]]; return L;
  }

  function dbscan({X, n, d, eps, ms}) {
    const e2 = eps * eps, jml = new Int32Array(n).fill(1); tetangga(X, n, d, e2, jml);
    const lab = new Int16Array(n).fill(-1), inti = new Uint8Array(n); for (let i = 0; i < n; i++) inti[i] = jml[i] >= ms ? 1 : 0; let c = 0; let sisa = Int32Array.from({length: n}, (_, i) => i), ns = n;
    for (let s = 0; s < n; s++) { if (lab[s] !== -1 || !inti[s]) continue; const t = [s]; lab[s] = c; while (t.length) { const v = t.pop(); if (!inti[v]) continue; let w = 0; for (let q = 0; q < ns; q++) { const u = sisa[q]; if (lab[u] !== -1) continue; if (kuadrat(X, d, v, u) <= e2) { lab[u] = c; t.push(u); } else sisa[w++] = u; } ns = w; } c++; }
    return {lab, inti};
  }

  function dbcv(X, n, d, lab, K) {
    if (K < 2) return null; const info = [];
    for (let c = 0; c < K; c++) {
      const I = []; for (let i = 0; i < n; i++) if (lab[i] === c) I.push(i); const m = I.length, core = new Float64Array(m); if (m === 1) { info.push([I, core, 0, 1, [0]]); continue; }
      rapat(X, d, I, m, core); let tot = 0; for (let a = 0; a < m; a++) tot += core[a] /= m - 1; if (!tot) core.fill(0); else for (let a = 0; a < m; a++) core[a] = Math.pow(core[a], -1 / d);
      const dekat = new Float64Array(m).fill(Infinity), sdh = new Uint8Array(m), tuju = [], bobot = [], asal = []; let kini = 0;
      for (let s = 0; s < m - 1; s++) { sdh[kini] = 1; const bi = langkahPrim(X, d, I, m, core, kini, dekat, sdh); asal.push(kini); tuju.push(bi); bobot.push(dekat[bi]); kini = bi; }
      const masuk = new Uint8Array(m), der = new Int32Array(m); masuk[asal[0]] = masuk[tuju[0]] = 1; for (let s = 1; s < m - 1; s++) { const q = tuju[s]; asal[s] = asalSisi(X, d, I, m, core, q, bobot[s], masuk); masuk[q] = 1; }
      for (let s = 0; s < m - 1; s++) { der[asal[s]]++; der[tuju[s]]++; } let dlm = []; for (let j = 0; j < m; j++) if (der[j] > 1) dlm.push(j); if (!dlm.length) dlm = [0]; const ada = new Uint8Array(m); dlm.forEach(j => ada[j] = 1); let bs = -1; for (let s = 0; s < m - 1; s++) if (ada[asal[s]] && ada[tuju[s]]) bs = Math.max(bs, bobot[s]); if (bs < 0) bs = Math.max(...bobot); info.push([I, core, bs, m, dlm]);
    }
    const P = Array.from({length: K}, () => Array(K).fill(Infinity)); for (let a = 0; a < K; a++) for (let b = a + 1; b < K; b++) { const [I, ci, , , x] = info[a], [J, cj, , , y] = info[b]; P[a][b] = P[b][a] = pisahMin(X, d, I, ci, x, J, cj, y); }
    let h = 0; for (let a = 0; a < K; a++) { const s = Math.min(...P[a]), v = info[a][2], q = Math.max(s, v); if (!q) return null; h += info[a][3] / n * (s - v) / q; } return Number.isFinite(h) ? h : null;
  }

  /* Metrik untuk beberapa hasil sekaligus, jarak antar data cukup dihitung sekali. Noise (-1) dikeluarkan. */
  function metrik({X, n, d, labs, denganDbcv}) {
    const L = labs.map(l => { let K = 0; for (const v of l) if (v >= K) K = v + 1; const m = new Float64Array(K); let ns = 0; for (const v of l) v < 0 ? ns++ : m[v]++; const nb = n - ns, ok = K >= 2 && K < nb; return {l, K, m, ns, nb, ok, S: ok ? new Float64Array(n * K) : null}; }), pakai = L.filter(q => q.ok);
    for (const q of pakai) { const l = Int16Array.from(q.l); for (let i = 0; i < n; i++) jumlahJarak(X, n, d, i, l, q.K, q.S); }
    return L.map(({l, K, m, ns, nb, ok, S}) => { const r = {jumlah: K, noise: ns, persenNoise: ns / n * 100, ukuran: [...m], silhouette: null, dbi: null, chi: null, dbcv: null, inertia: 0};
      const C = new Float64Array(K * d), G = new Float64Array(d); for (let i = 0; i < n; i++) if (l[i] >= 0) for (let f = 0; f < d; f++) { C[l[i] * d + f] += X[i * d + f] / m[l[i]]; G[f] += X[i * d + f] / nb; }
      const sb = new Float64Array(K); for (let i = 0; i < n; i++) if (l[i] >= 0) { let s = 0; for (let f = 0; f < d; f++) s += (X[i * d + f] - C[l[i] * d + f]) ** 2; r.inertia += s; sb[l[i]] += Math.sqrt(s) / m[l[i]]; } if (!ok) return r;
      let t = 0; for (let i = 0; i < n; i++) { const c = l[i]; if (c < 0 || m[c] === 1) continue; const a = S[i * K + c] / (m[c] - 1); let b = Infinity; for (let q = 0; q < K; q++) if (q !== c) b = Math.min(b, S[i * K + q] / m[q]); const x = Math.max(a, b); if (x > 0) t += (b - a) / x; } r.silhouette = t / nb;
      let db = 0; for (let a = 0; a < K; a++) { let x = 0; for (let b = 0; b < K; b++) if (a !== b) x = Math.max(x, (sb[a] + sb[b]) / Math.sqrt(kuadrat(C, d, a, b))); db += x; } r.dbi = db / K;
      let bt = 0; for (let c = 0; c < K; c++) for (let f = 0; f < d; f++) bt += m[c] * (C[c * d + f] - G[f]) ** 2; r.chi = bt * (nb - K) / (r.inertia * (K - 1)); if (denganDbcv) r.dbcv = dbcv(X, n, d, l, K); return r; });
  }

  const jarakK = ({X, n, d, k}) => { const o = new Float64Array(n), t = new Float64Array(k); for (let i = 0; i < n; i++) { t.fill(Infinity); for (let j = 0; j < n; j++) { const e = kuadrat(X, d, i, j); if (e < t[k - 1]) { let p = k - 1; while (p > 0 && t[p - 1] > e) { t[p] = t[p - 1]; p--; } t[p] = e; } } o[i] = Math.sqrt(t[k - 1]); } return o.sort(); };

  /* Data baru: K-Means ke centroid, HAC ke data terdekat, DBSCAN ke core point terdekat */
  function tebak({X, n, d, B, nb, pusat, hac, db, inti, eps}) {
    const o = {km: [], hac: [], db: []};
    for (let i = 0; i < nb; i++) { const q = B.subarray(i * d, i * d + d);
      if (pusat) { const s = pusat.map(c => Math.sqrt(c.reduce((a, v, f) => a + (v - q[f]) ** 2, 0))), m = Math.min(...s); o.km.push([s.indexOf(m), m, [...s].sort((a, b) => a - b)[1] ?? null]); }
      let a = Infinity, h = 0, b = Infinity, c = 0; if (hac || db) for (let j = 0; j < n; j++) { let e = 0; for (let f = 0; f < d; f++) { const v = X[j * d + f] - q[f]; e += v * v; } if (e < a) { a = e; h = j; } if (db && inti[j] && e < b) { b = e; c = j; } }
      if (hac) o.hac.push([hac[h], Math.sqrt(a)]); if (db) o.db.push([Math.sqrt(b) <= eps ? db[c] : -1, Math.sqrt(b)]); }
    return o;
  }
  /* Persentase data asli yang mendapat label sama jika ditentukan ulang */
  function cocok({X, n, d, nama, lab, inti, eps}) { let s = 0; for (let i = 0; i < n; i++) { let a = Infinity, h = -1; for (let j = 0; j < n; j++) { if (nama === 'HAC' ? j === i : !inti[j]) continue; const e = kuadrat(X, d, i, j); if (e < a) { a = e; h = j; } } s += (nama === 'HAC' ? lab[h] : h >= 0 && Math.sqrt(a) <= eps ? lab[h] : -1) === lab[i]; } return s / n * 100; }
  return {kmeans, linkage, potong, dbscan, metrik, jarakK, tebak, cocok};
}

