// =====================================================
// 1. PENGATURAN: UBAH NAMA KELAS DI SINI
// =====================================================
const KELAS = {
  1: { nama: 'Badan air',                  warna: '#419bdf' },
  2: { nama: 'Hutan',                      warna: '#1f6b35' },
  3: { nama: 'Pertanian',                  warna: '#f2c14e' },
  4: { nama: 'Perkebunan',                 warna: '#8bc34a' },
  5: { nama: 'Lahan terbangun',            warna: '#d7191c' }
};
const TAHUN = [2016, 2026, 2046];
const PREDIKSI = 2046;
const PERIODE = [[2016, 2026], [2026, 2046], [2016, 2046]];
 
const $ = id => document.getElementById(id);
const fmt = (n, d = 0) => n.toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
const lblThn = t => t === PREDIKSI ? `${t} (prediksi)` : String(t);
let S, codes, mode = 'tahun', tahun = 2016, periode = '2016-2046', putarId = null;
// =====================================================
// 2. PETA
// =====================================================
const jalan = ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'];
const gaya = () => ({
  version: 8,
  sources: {
    terang: { type: 'raster', tiles: jalan, tileSize: 256, maxzoom: 19 },
    satelit: { type: 'raster', tileSize: 256, maxzoom: 19, tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'] }
  },
  layers: [
    { id: 'latar', type: 'background', paint: { 'background-color': '#f1efe7' } },
    { id: 'terang', type: 'raster', source: 'terang' },
    { id: 'satelit', type: 'raster', source: 'satelit', layout: { visibility: 'none' } }
  ]
});
const opsi = c => ({ container: c, style: gaya(), center: [111.673, -7.722], zoom: 11.3, minZoom: 9, maxZoom: 17, attributionControl: false });
const m1 = new maplibregl.Map(opsi('m1'));
const m2 = new maplibregl.Map(opsi('m2'));
m1.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
m1.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
 
// sinkron gerak dua peta
let sinkron = false;
const ikut = (a, b) => a.on('move', () => { if (sinkron) return; sinkron = true; b.jumpTo({ center: a.getCenter(), zoom: a.getZoom(), bearing: a.getBearing(), pitch: a.getPitch() }); sinkron = false; });
ikut(m1, m2); ikut(m2, m1);
 
// basemap gagal dimuat (mis. dibatasi) -> beri catatan
let gagalBase = false;
[m1, m2].forEach(m => m.on('error', e => {
  if (!gagalBase && e.sourceId && ['terang', 'satelit'].includes(e.sourceId)) { gagalBase = true; $('catatan').style.display = 'block'; }
}));
 
function pasangLayer(m) {
  const sudut = S.gambar.sudut;
  const tambah = (id, url) => {
    m.addSource(id, { type: 'image', url, coordinates: sudut });
    m.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': 0, 'raster-resampling': 'nearest', 'raster-opacity-transition': { duration: 450 }, 'raster-fade-duration': 0 } });
  };
  TAHUN.forEach(t => tambah(`lc${t}`, `data/lc${t}.png`));
  PERIODE.forEach(([a, b]) => tambah(`ubah${a}_${b}`, `data/ubah${a}_${b}.png`));
  m.addSource('batas', { type: 'geojson', data: 'data/batas.geojson' });
  m.addLayer({ id: 'batas', type: 'line', source: 'batas', paint: { 'line-color': '#171a20', 'line-width': 1.4 } });
}
// =====================================================
// 3. TAMPILAN
// =====================================================
function tampil() {
  const opa = +$('opa').value;
  const set = (m, aktif) => {
    [...TAHUN.map(t => `lc${t}`), ...PERIODE.map(([a, b]) => `ubah${a}_${b}`)].forEach(id => m.setPaintProperty(id, 'raster-opacity', id === aktif ? opa : 0));
  };
  const peta = $('peta');
  peta.classList.toggle('compare', mode === 'banding');
  if (mode === 'tahun') set(m1, `lc${tahun}`);
  if (mode === 'ubah') set(m1, `ubah${periode.replace('-', '_')}`);
  if (mode === 'banding') {
    const kiri = +$('kiri').value, kanan = +$('kanan').value;
    set(m1, `lc${kanan}`); set(m2, `lc${kiri}`);
    $('lblKiri').textContent = lblThn(kiri); $('lblKanan').textContent = lblThn(kanan);
    geserGaris();
  }
  tabelLuas();
  matriks();
}
 
// garis pembanding: peta m2 (kiri) dipotong di posisi garis
let posGaris = 0.5;
function geserGaris() {
  const w = $('peta').clientWidth, x = Math.round(w * posGaris);
  $('garis').style.left = x + 'px';
  $('m2').style.clipPath = `inset(0 ${w - x}px 0 0)`;
  $('pegang').setAttribute('aria-valuenow', Math.round(posGaris * 100));
}
const pegang = $('pegang');
pegang.addEventListener('pointerdown', e => {
  pegang.setPointerCapture(e.pointerId);
  const gerak = ev => { const r = $('peta').getBoundingClientRect(); posGaris = Math.min(.98, Math.max(.02, (ev.clientX - r.left) / r.width)); geserGaris(); };
  const lepas = () => { pegang.removeEventListener('pointermove', gerak); pegang.removeEventListener('pointerup', lepas); };
  pegang.addEventListener('pointermove', gerak); pegang.addEventListener('pointerup', lepas);
});
pegang.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { posGaris = Math.min(.98, Math.max(.02, posGaris + (e.key === 'ArrowLeft' ? -.05 : .05))); geserGaris(); e.preventDefault(); }
});
new ResizeObserver(() => { if (mode === 'banding') geserGaris(); }).observe($('peta'));
// =====================================================
// 4. PANEL
// =====================================================
function tabelLuas() {
  const L = S.luas_ha;
  const rows = Object.keys(KELAS).map(k => {
    const a = L[2016][k] || 0, c = L[2046][k] || 0, d = c - a;
    const ubah = Math.abs(d) < 0.01 ? '<span style="color:var(--mute)">tetap</span>' : `<span class="${d > 0 ? 'naik' : 'turun'}">${d > 0 ? '+' : '−'}${fmt(Math.abs(d))} (${d > 0 ? '+' : '−'}${fmt(Math.abs(d) / a * 100, 1)}%)</span>`;
    return `<tr><td><span class="sw" style="background:${KELAS[k].warna}"></span>${KELAS[k].nama}</td>${TAHUN.map(t => `<td>${fmt(L[t][k] || 0)}</td>`).join('')}<td>${ubah}</td></tr>`;
  }).join('');
  $('tabel').innerHTML = `<thead><tr><th>Kelas</th>${TAHUN.map(t => `<th>${t === PREDIKSI ? t + '*' : t}</th>`).join('')}<th>2016→2046</th></tr></thead><tbody>${rows}</tbody>`;
}
 
function matriks() {
  const key = mode === 'ubah' ? periode : mode === 'banding' ? `${$('kiri').value}-${$('kanan').value}` : '2016-2046';
  const [a, b] = key.split('-').map(Number);
  $('judulMatriks').textContent = `Matriks perubahan ${a}–${b}`;
  let M = S.matriks[key];
  if (!M) { // urutan terbalik (mis. 2046 di kiri) -> balik matriks
    M = {}; const r = S.matriks[`${b}-${a}`] || {};
    Object.entries(r).forEach(([k, v]) => { const [i, j] = k.split('-'); M[`${j}-${i}`] = v; });
  }
  const ks = Object.keys(KELAS);
  const singkat = k => KELAS[k].nama.split(' /')[0];
  const head = `<thead><tr><th>${a} \\ ${b}</th>${ks.map(k => `<th title="${KELAS[k].nama}"><span class="sw" style="background:${KELAS[k].warna};margin:0"></span></th>`).join('')}</tr></thead>`;
  const body = ks.map(i => `<tr><td><span class="sw" style="background:${KELAS[i].warna}"></span>${singkat(i)}</td>${ks.map(j => {
    const v = M[`${i}-${j}`] || 0;
    const beda = i !== j && v > 0;
    return `<td style="${beda ? 'background:rgba(215,25,28,.14);font-weight:600' : ''}">${v ? fmt(v) : '·'}</td>`;
  }).join('')}</tr>`).join('');
  $('matriks').innerHTML = head + `<tbody>${body}</tbody>`;
}
 
function grafik() {
  const s = $('grafik');
  const draw = () => {
    const W = s.clientWidth, H = s.clientHeight, pl = 44, pr = 118, pt = 14, pb = 28;
    const X = t => pl + (t - 2016) / (2046 - 2016) * (W - pl - pr);
    const seri = [3, 5].map(k => ({ k, v: TAHUN.map(t => S.luas_ha[t][k] || 0) }));
    const max = Math.ceil(Math.max(...seri.flatMap(d => d.v)) / 200) * 200, min = Math.floor(Math.min(...seri.flatMap(d => d.v)) / 200) * 200;
    const Y = v => pt + (1 - (v - min) / (max - min)) * (H - pt - pb);
    const ticks = []; for (let v = min; v <= max; v += 200) ticks.push(v);
    let o = ticks.map(v => `<line x1="${pl}" x2="${W - pr + 8}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--rule)"/><text x="${pl - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="12" fill="var(--mute)">${fmt(v)}</text>`).join('');
    o += TAHUN.map(t => `<text x="${X(t)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--mute)">${t === PREDIKSI ? t + '*' : t}</text>`).join('');
    seri.forEach(({ k, v }) => {
      const c = KELAS[k].warna, p = TAHUN.map((t, i) => [X(t), Y(v[i])]);
      o += `<path d="M${p[0]}L${p[1]}" stroke="${c}" stroke-width="3" fill="none"/><path d="M${p[1]}L${p[2]}" stroke="${c}" stroke-width="3" stroke-dasharray="6 5" fill="none"/>`;
      o += p.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="${c}" stroke="var(--bg)" stroke-width="2"/>`).join('');
      const nm = W < 360 ? KELAS[k].nama.split(' ')[1] || KELAS[k].nama : KELAS[k].nama;
      o += `<text x="${p[2][0] + 10}" y="${p[2][1] + 4}" font-size="13" font-weight="600" fill="var(--ink)">${fmt(v[2])} ha</text><text x="${p[2][0] + 10}" y="${p[2][1] + 19}" font-size="12" fill="var(--mute)">${nm}</text>`;
    });
    s.innerHTML = o;
  };
  const ro = new ResizeObserver(draw); ro.observe(s);
  }
// =====================================================
// 5. KLIK PETA: BACA KELAS DI CODES.PNG
// =====================================================
function muatCodes() {
  return new Promise(ok => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
      ok({ data: x.getImageData(0, 0, c.width, c.height).data, w: c.width, h: c.height });
    };
    img.src = 'data/codes.png';
  });
}
function kelasDi(lngLat) {
  const R = 6378137, mx = lngLat.lng * Math.PI / 180 * R, my = R * Math.log(Math.tan(Math.PI / 4 + lngLat.lat * Math.PI / 360));
  const [x0, y0, x1, y1] = S.gambar.merc;
  const col = Math.floor((mx - x0) / (x1 - x0) * codes.w), row = Math.floor((y1 - my) / (y1 - y0) * codes.h);
  if (col < 0 || row < 0 || col >= codes.w || row >= codes.h) return null;
  const i = (row * codes.w + col) * 4;
  if (codes.data[i + 3] === 0) return null;
  return { 2016: codes.data[i], 2026: codes.data[i + 1], 2046: codes.data[i + 2] };
}
function klik(e) {
  if (!codes) return;
  const k = kelasDi(e.lngLat);
  const isi = k ? TAHUN.map(t => `<div><span>${lblThn(t)}</span><b><span class="sw" style="background:${KELAS[k[t]].warna}"></span>${KELAS[k[t]].nama}</b></div>`).join('')
    + `<div style="margin-top:4px;color:var(--mute)"><span>Status</span><b>${k[2016] === k[2046] ? 'Tidak berubah' : 'Berubah'}</b></div>`
    : 'Titik ini berada di luar wilayah Kare.';
  $('info').innerHTML = isi;
}
[m1, m2].forEach(m => { m.on('click', klik); m.getCanvas().style.cursor = 'crosshair'; });
// =====================================================
// 6. KONTROL
// =====================================================
function pilihMode(md) {
  mode = md; hentikan();
  [['tahun', 'tTahun', 'pTahun'], ['banding', 'tBanding', 'pBanding'], ['ubah', 'tUbah', 'pUbah']].forEach(([n, t, p]) => {
    $(t).setAttribute('aria-pressed', n === md); $(p).hidden = n !== md;
  });
  tampil();
}
$('tTahun').onclick = () => pilihMode('tahun');
$('tBanding').onclick = () => pilihMode('banding');
$('tUbah').onclick = () => pilihMode('ubah');
 
function segTahun() {
  $('segTahun').innerHTML = TAHUN.map(t => `<button data-t="${t}" aria-pressed="${t === tahun}">${t}${t === PREDIKSI ? '<small>prediksi</small>' : ''}</button>`).join('');
  $('segTahun').querySelectorAll('button').forEach(b => b.onclick = () => { hentikan(); tahun = +b.dataset.t; segTahun(); tampil(); });
}
function segUbah() {
  $('segUbah').innerHTML = PERIODE.map(([a, b]) => `<button data-p="${a}-${b}" aria-pressed="${periode === `${a}-${b}`}">${a}–${b}</button>`).join('');
  $('segUbah').querySelectorAll('button').forEach(b => b.onclick = () => { periode = b.dataset.p; segUbah(); ketUbah(); tampil(); });
}
function ketUbah() {
  const M = S.matriks[periode], [a, b] = periode.split('-');
  const pind = Object.entries(M).filter(([k]) => k.split('-')[0] !== k.split('-')[1]).sort((x, y) => y[1] - x[1]);
  const total = pind.reduce((s, [, v]) => s + v, 0);
  $('ketUbah').innerHTML = `${fmt(total, 1)} ha (${fmt(total / S.total_ha * 100, 2)}% wilayah) berubah antara ${a} dan ${b}: ` +
    pind.map(([k, v]) => { const [i, j] = k.split('-'); return `${KELAS[i].nama.toLowerCase()} → ${KELAS[j].nama.toLowerCase()} ${fmt(v, 1)} ha`; }).join('; ') +
    '. Piksel berwarna = kelas tujuan; abu-abu = tidak berubah.';
}
function hentikan() { if (putarId) { clearInterval(putarId); putarId = null; $('putar').textContent = '▶ Putar'; } }
$('putar').onclick = () => {
  if (putarId) return hentikan();
  $('putar').textContent = '❚❚ Jeda';
  putarId = setInterval(() => { tahun = TAHUN[(TAHUN.indexOf(tahun) + 1) % TAHUN.length]; segTahun(); tampil(); }, 1600);
};
$('opa').oninput = tampil;
$('tutup').onclick = () => { $('catatan').style.display = 'none'; };
['kiri', 'kanan'].forEach((id, i) => {
  $(id).innerHTML = TAHUN.map(t => `<option value="${t}" ${t === (i ? 2046 : 2016) ? 'selected' : ''}>${lblThn(t)}</option>`).join('');
  $(id).onchange = tampil;
});
$('base').onchange = e => {
  const v = e.target.value;
  [m1, m2].forEach(m => {
    m.setLayoutProperty('terang', 'visibility', v === 'terang' ? 'visible' : 'none');
    m.setLayoutProperty('satelit', 'visibility', v === 'satelit' ? 'visible' : 'none');
  });
};
// =====================================================
// 7. MULAI
// =====================================================
const siap = m => new Promise(r => m.loaded() ? r() : m.on('load', r));
Promise.all([fetch('data/statistik.json').then(r => r.json()), siap(m1), siap(m2), muatCodes()]).then(([s, , , c]) => {
  S = s; codes = c;
  const L = S.luas_ha, b16 = L[2016][5], b46 = L[2046][5], p16 = L[2016][3], p46 = L[2046][3];
  $('lead').textContent = `Dari ${fmt(S.total_ha)} ha wilayah Kare, ${fmt(S.matriks['2016-2046']['3-5'] || 0)} ha pertanian diperkirakan berubah menjadi lahan terbangun antara 2016 dan 2046. Kelas lain tidak berubah.`;
  $('angka').innerHTML = [
    [`+${fmt((b46 - b16) / b16 * 100)}%`, 'lahan terbangun 2016–2046'],
    [`−${fmt((p16 - p46) / p16 * 100)}%`, 'pertanian 2016–2046'],
    [`${fmt(L[2026][5])} ha`, 'lahan terbangun 2026']
  ].map(([n, t]) => `<div><b>${n}</b><span>${t}</span></div>`).join('');
  [m1, m2].forEach(pasangLayer);
  const bb = S.bbox;
  requestAnimationFrame(() => { m1.resize(); m2.resize(); m1.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: 24, duration: 0 }); });
  segTahun(); segUbah(); ketUbah(); grafik(); tampil();
}).catch(err => { $('lead').textContent = 'Data gagal dimuat. Pastikan halaman dibuka lewat server (Live Server atau Github Pages), bukan dengan klik dua kali file.'; console.error(err); });
