/* Rei da Castanha: métricas das fases (leitura, não julga). Uso: node tools/fases/analisar.js
   Imprime, por fase: comprimento, lampiões de retorno e maior distância entre eles, trechos de chão
   sem nada de jogo (nem bicho, castanha, galho, objeto, água, cipó, ponte), e a ordem em que cada
   mecânica aparece, em telas de 960 px. */
const LG = require('../../jogo/js/levels.js');
const T = 32, SCREEN = 960;
for (let s = 0; s < LG.count; s++) {
  const lv = LG.build(s);
  const W = lv.width;
  const ev = [];   // [x, tipo]
  lv.enemies.forEach((e) => ev.push([e.left, 'bicho:' + e.type]));
  lv.platforms.forEach((p) => ev.push([p.x, 'galho']));
  lv.props.forEach((p) => ev.push([p.x, p.type]));
  lv.water.forEach((w) => ev.push([w.x0, 'água']));
  lv.vines.forEach((v) => ev.push([v.x, 'cipó-balanço']));
  lv.ropes.forEach((r) => ev.push([r.x, 'cipó-escalar']));
  lv.bridges.forEach((b) => ev.push([b.x0, 'ponte-' + b.type]));
  lv.rafts.forEach((r) => ev.push([r.x0, 'jangada']));
  (lv.winds || []).forEach((w) => ev.push([w.x0 || w.x, 'vento']));
  for (let c = 1; c < lv.cols; c++) if (lv.ground[c] < 0 && lv.ground[c - 1] >= 0) ev.push([c * T, 'buraco']);
  const busy = new Uint8Array(lv.cols);
  const mark = (x0, x1) => { for (let c = Math.max(0, Math.floor(x0 / T)); c <= Math.min(lv.cols - 1, Math.floor(x1 / T)); c++) busy[c] = 1; };
  lv.enemies.forEach((e) => mark(e.left - 64, e.right + 64));
  lv.nuts.forEach((n) => mark(n.x - 48, n.x + 48));
  lv.platforms.forEach((p) => mark(p.x, p.x + p.w));
  lv.props.forEach((p) => mark(p.x - 64, p.x + 64));
  lv.water.forEach((w) => mark(w.x0, w.x1)); lv.bridges.forEach((b) => mark(b.x0, b.x1));
  lv.vines.forEach((v) => mark(v.x - 160, v.x + 160)); lv.ropes.forEach((r) => mark(r.x - 64, r.x + 64));
  for (let c = 0; c < lv.cols; c++) if (lv.ground[c] < 0) busy[c] = 1;
  const dead = []; let c0 = -1;
  for (let c = 0; c <= lv.cols; c++) {
    const free = c < lv.cols && !busy[c];
    if (free && c0 < 0) c0 = c;
    if (!free && c0 >= 0) { if ((c - c0) * T >= 320) dead.push([c0, c - 1]); c0 = -1; }
  }
  const cps = [lv.start.x, ...lv.checkpoints.map((k) => k.x), lv.goal.x].sort((a, b) => a - b);
  let maxGap = 0; for (let i = 1; i < cps.length; i++) maxGap = Math.max(maxGap, cps[i] - cps[i - 1]);
  const first = {}; ev.sort((a, b) => a[0] - b[0]).forEach(([x, k]) => { if (!(k in first)) first[k] = x; });
  const perScreen = []; for (let x = 0; x < W; x += SCREEN) perScreen.push(lv.enemies.filter((e) => e.left >= x && e.left < x + SCREEN).length + ev.filter(([ex, k]) => k === 'buraco' && ex >= x && ex < x + SCREEN).length);
  console.log(`\n== Fase ${s + 1}: ${lv.name}  (${(W / SCREEN).toFixed(1)} telas, ${lv.cols} colunas)`);
  console.log(`  lampiões: ${lv.checkpoints.length}, maior distância entre retornos: ${(maxGap / SCREEN).toFixed(1)} telas`);
  console.log(`  castanhas: ${lv.nuts.length} (meta ${lv.required}), douradas: ${lv.nuts.filter((n) => n.golden).length}, bichos: ${lv.enemies.length}`);
  console.log(`  trechos sem nada (>=10 colunas): ${dead.length ? dead.map(([a, b]) => `${a}..${b}`).join(', ') : 'nenhum'}`);
  console.log(`  perigo por tela (bichos+buracos): ${perScreen.join(' ')}`);
  console.log(`  primeira aparição (tela): ${Object.entries(first).map(([k, x]) => `${k}@${(x / SCREEN).toFixed(1)}`).join('  ')}`);
}
