/* Rei da Castanha: checagem de geometria das fases (observa, não julga). Uso: node tools/fases/geometria.js [fase]
   Usa a física de js/levels.js (RC.PHYS): pulo simples ~120 px de altura, ~216 px de distância no mesmo nível.
   Aponta: vão maior que o pulo sem ponte/cipó, degrau alto demais, galho alto sem escada, bloco sobre vão/água,
   mola com teto em cima, lampião na área de bicho, bicho colado no pouso de vão/ponte, cipó longe demais da beirada. */
const LG = require('../../jogo/js/levels.js');
const PH = global.RC.PHYS, T = 32;
const H1 = (PH.JUMP_V * PH.JUMP_V) / (2 * PH.GRAV);                       // altura do pulo simples
const AIR = 2 * PH.JUMP_V / PH.GRAV, D1 = PH.RUN * AIR;                    // distância no mesmo nível
const H2 = H1 + Math.pow(PH.JUMP_V * 0.88, 2) / (2 * PH.GRAV);             // com pulo duplo (TUNING.DJUMP = 0.88)
const only = process.argv[2] ? Number(process.argv[2]) - 1 : -1;
let total = 0;
for (let s = 0; s < LG.count; s++) {
  if (only >= 0 && s !== only) continue;
  const lv = LG.build(s), g = lv.ground, out = [];
  const top = (c) => (g[c] === undefined || g[c] < 0 ? Infinity : g[c] * T);
  const water = (x) => lv.water.find((w) => x > w.x0 && x < w.x1);
  const covered = (x0, x1) => lv.bridges.some((b) => b.x0 <= x0 + 8 && b.x1 >= x1 - 8) ||
    lv.vines.some((v) => v.x > x0 - 40 && v.x < x1 + 40) || lv.rafts.some((r) => r.x0 < x1 && r.x1 + r.w > x0) ||
    lv.platforms.some((p) => p.x < x1 && p.x + p.w > x0);
  // vãos (buracos e lagos)
  for (let c = 1; c < lv.cols; c++) {
    const hole = (k) => g[k] < 0 || water(k * T + 16);
    if (hole(c) && !hole(c - 1)) {
      let e = c; while (e < lv.cols && hole(e)) e++;
      const x0 = c * T, x1 = e * T, w = x1 - x0, isWater = !!water(x0 + 16);
      const dh = top(c - 1) - top(e);                                     // >0: pouso mais alto
      const need = w + Math.max(0, dh) * 1.2;
      if (!isWater && need > D1 * 0.85 && !covered(x0, x1)) out.push(`col ${c}-${e - 1}: buraco de ${w} px (pulo cobre ~${Math.round(D1)} px) sem ponte, cipó ou galho`);
      if (isWater && w > 12 * T && !covered(x0, x1)) out.push(`col ${c}-${e - 1}: lago de ${w} px sem apoio (nado longo)`);
      // bicho colado no pouso
      for (const en of lv.enemies) if (en.left < x1 + 2 * T && en.left >= x1 - 4) out.push(`col ${e}: ${en.type} começa colado no pouso do vão`);
      c = e;
    }
  }
  // degraus
  for (let c = 1; c < lv.cols; c++) if (g[c] >= 0 && g[c - 1] >= 0 && !water((c - 1) * T + 16)) {   // sair nadando do lago não conta
    const up = (g[c - 1] - g[c]) * T;
    if (up > H1 - 8) out.push(`col ${c}: degrau de ${up} px para cima (pulo sobe ~${Math.round(H1)} px)`);
  }
  // galhos altos
  for (const p of lv.platforms) {
    const cx = p.x + p.w / 2, below = Math.min(top(Math.floor(cx / T)), ...lv.platforms.filter((q) => q !== p && q.x < p.x + p.w && q.x + q.w > p.x && q.y > p.y).map((q) => q.y));
    const h = below - p.y;
    const ladder = lv.ropes.some((r) => r.x > p.x - 80 && r.x < p.x + p.w + 80) || lv.props.some((q) => q.type === 'spring' && Math.abs(q.x - cx) < p.w / 2 + 120);
    if (below !== Infinity && h > H2 - 20 && !ladder && !p.crumble) out.push(`x ${p.x}: galho ${Math.round(h)} px acima do apoio, sem cipó de subir nem mola`);
  }
  // blocos (caixotes)
  for (const q of lv.props.filter((q) => q.type === 'crate')) {
    const c = Math.floor(q.x / T);
    if (g[c] < 0 || water(q.x)) out.push(`col ${c}: bloco sobre ${g[c] < 0 ? 'buraco' : 'água'} (não dá para bater de baixo)`);
    for (const en of lv.enemies) if (q.x > en.left - 16 && q.x < en.right + 16) { out.push(`col ${c}: bloco em cima da rota do ${en.type}`); break; }
  }
  // molas
  for (const q of lv.props.filter((q) => q.type === 'spring')) {
    const roof = lv.platforms.find((p) => q.x > p.x - 20 && q.x < p.x + p.w + 20 && p.y < q.y && q.y - p.y < 260);
    if (roof) out.push(`x ${q.x}: mola com galho ${Math.round(q.y - roof.y)} px acima (bate a cabeça)`);
  }
  // lampiões
  for (const k of lv.checkpoints) for (const en of lv.enemies) if (k.x > en.left - 48 && k.x < en.right + 48) out.push(`x ${k.x}: lampião dentro da área do ${en.type}`);
  // cipós de balanço: alcance da beirada
  for (const v of lv.vines) {
    const bottom = v.y + v.len, c = Math.floor(v.x / T);
    let edge = c; while (edge > 0 && (g[edge] < 0 || water(edge * T + 16))) edge--;
    const dx = v.x - (edge + 1) * T, dy = top(edge) - bottom;
    if (lv.vines.some((u) => u !== v && u.x < v.x && v.x - u.x < 260)) continue;               // pega-se a partir do cipó anterior
    if (lv.platforms.some((p) => Math.abs(p.y - bottom) < 60 && v.x - (p.x + p.w) < 180 && v.x > p.x)) continue;   // ou de um galho
    if (lv.rafts.some((r) => v.x > r.x0 && v.x < r.x1 + r.w)) continue;                       // ou da jangada
    if (dx > D1 * 0.6 || dy > H1 + 40) out.push(`x ${v.x}: cipó longe da beirada (${Math.round(dx)} px de lado, ponta ${Math.round(dy)} px acima do chão)`);
  }
  total += out.length;
  console.log(`\n== Fase ${s + 1}: ${lv.name} — ${out.length} apontamento(s)`);
  out.forEach((l) => console.log('  ' + l));
}
console.log(`\nTotal: ${total}   (pulo: ${Math.round(H1)} px de altura, ${Math.round(D1)} px de distância)`);
