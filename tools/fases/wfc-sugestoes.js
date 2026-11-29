/* Rei da Castanha: sugestões de sequência de trechos com WaveFunctionCollapse (modelo de sobreposição).
   As fases continuam feitas à mão; isto só PROPÕE ideias. O WFC aprende a gramática das 5 fases (que tipo
   de trecho vem depois de qual, em janelas de 3) e gera sequências novas que respeitam essa gramática.

   Uso:  node tools/fases/wfc-sugestoes.js [quantas=5] [trechos=16] [semente=1]
   Saída: uma linha por sugestão, por exemplo  chão → bicho → cipó → gaiola …  com o comprimento típico de cada trecho. */
const LG = require('../../jogo/js/levels.js');
const OverlappingModel = require('./wfc/overlapping-model.js');
const T = 32;
const [N_SUG = 5, LEN = 16, SEED = 1] = process.argv.slice(2).map(Number);

/* ------------------------------------------------------------ fase → trechos */
function columnKind(lv, c) {
  const x = c * T + 16, inX = (a) => x >= a.x0 && x < a.x1;
  if (lv.ground[c] < 0) {
    if (lv.bridges.some(inX)) return 'ponte';
    if (lv.vines.some((v) => Math.abs(v.x - x) < 6 * T)) return 'cipó';
    return 'buraco';
  }
  if (lv.water.some(inX)) return lv.rafts.some(inX) ? 'jangada' : 'lago';
  if (lv.ropes.some((r) => Math.abs(r.x - x) < 3 * T)) return 'escalada';
  if (lv.enemies.some((e) => x >= e.left && x <= e.right)) return 'bicho';
  if (lv.props.some((p) => Math.abs(p.x - x) < T)) return 'objeto';
  if (lv.platforms.some((p) => x >= p.x && x < p.x + p.w)) return 'galhos';
  return 'chão';
}
const KINDS = ['chão', 'bicho', 'galhos', 'objeto', 'escalada', 'lago', 'jangada', 'buraco', 'cipó', 'ponte'];
const lens = Object.fromEntries(KINDS.map((k) => [k, []]));
const seq = [];
for (let s = 0; s < LG.count; s++) {
  const lv = LG.build(s); let prev = null, n = 0;
  for (let c = 0; c <= lv.cols; c++) {
    const k = c < lv.cols ? columnKind(lv, c) : null;
    if (k === prev) { n++; continue; }
    if (prev) { seq.push(KINDS.indexOf(prev)); lens[prev].push(n); }
    prev = k; n = 1;
  }
}

/* ------------------------------------------------------------ WFC: cada trecho vira 1 pixel (cor = tipo) */
const W = seq.length, H = 3, data = new Uint8Array(W * H * 4);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; data[i] = seq[x] * 20 + 10; data[i + 3] = 255; }
let s0 = SEED >>> 0;
const rng = () => { s0 = (s0 + 0x6d2b79f5) >>> 0; let t = s0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const median = (a) => { const b = [...a].sort((p, q) => p - q); return b[b.length >> 1] || 0; };
console.log(`Aprendido de ${W} trechos das ${LG.count} fases. Comprimento típico (colunas): ` +
  KINDS.filter((k) => lens[k].length).map((k) => `${k} ${median(lens[k])}`).join(', '));
for (let n = 0, tries = 0; n < N_SUG && tries < N_SUG * 30; tries++) {
  // saída com 5 fileiras: a graphics() desta versão da biblioteca erra o índice quando a altura é igual a N
  const OUT_H = 5, m = new OverlappingModel(data, W, H, 3, LEN, OUT_H, false, false, 1);
  if (!m.generate(rng)) continue;
  const out = m.graphics(new Uint8Array(LEN * OUT_H * 4)), row = [];
  for (let x = 0; x < LEN; x++) { const k = KINDS[Math.round((out[x * 4] - 10) / 20)]; if (k !== row[row.length - 1]) row.push(k); }
  console.log(`${n + 1}. ` + row.map((k) => `${k} (${median(lens[k])})`).join(' → '));
  n++;
}
