/* Rei da Castanha: auditoria das castanhas (observa, não julga). Uso: node tools/fases/castanhas.js
   Para cada castanha comum (não secreta) aponta onde ela pode estar mal posta:
   - enterrada: o centro fica dentro do chão ou de um caixote/bloco
   - alta: mais de 150 px acima do chão/galho/ponte mais próximo embaixo (o pulo simples sobe ~119 px)
   - abismo: sobre buraco sem chão, galho, ponte ou cipó por perto (pegar = cair)
   - bicho: na altura do corpo de um inimigo, dentro da área de patrulha dele (pegar = apanhar)
   - opcionais altas sobre mola são esperadas (a mola lança o Rei bem acima do pulo)
   - mola: em cima de uma mola ou lampião (tampa o objeto) */
const LG = require('../../jogo/js/levels.js');
const T = 32, CW = 20, CH = 40;
const only = process.argv[2] ? Number(process.argv[2]) - 1 : -1;
let total = 0;
for (let s = 0; s < LG.count; s++) {
  if (only >= 0 && s !== only) continue;
  const lv = LG.build(s);
  const gTop = (x) => { const c = Math.floor(x / T); const r = lv.ground[c]; return r === undefined || r < 0 ? Infinity : r * T; };
  const inWater = (x) => lv.water.some((w) => x > w.x0 && x < w.x1);
  const solids = lv.props.filter((p) => p.type === 'crate').map((p) => ({ x0: p.x - CW, x1: p.x + CW, top: p.y - CH, bottom: p.y }));
  const below = (x, y) => {                                   // superfície em pé mais próxima embaixo de (x, y)
    let best = gTop(x);
    if (inWater(x)) { const w = lv.water.find((q) => x > q.x0 && x < q.x1); best = Math.min(best, w.y); }
    for (const p of lv.platforms) if (x >= p.x && x <= p.x + p.w && p.y >= y - 4) best = Math.min(best, p.y);
    for (const b of lv.bridges) if (x >= b.x0 && x <= b.x1 && b.y >= y - 4) best = Math.min(best, b.y);
    for (const r of lv.rafts) if (x >= r.x0 && x <= r.x1 + r.w && r.y >= y - 4) best = Math.min(best, r.y);
    for (const c of solids) if (x >= c.x0 && x <= c.x1 && c.top >= y - 4) best = Math.min(best, c.top);
    return best;
  };
  const issues = [];
  for (const n of lv.nuts) {
    if (n.secret) continue;
    const col = Math.floor(n.x / T), why = [];
    if (n.y > gTop(n.x) - 6 && !inWater(n.x)) why.push('enterrada no chão');
    if (solids.some((c) => n.x > c.x0 - 6 && n.x < c.x1 + 6 && n.y > c.top - 6 && n.y < c.bottom + 6)) why.push('dentro de caixote/bloco');
    const sb = below(n.x, n.y), h = sb - n.y;
    const nearVine = lv.vines.some((v) => Math.abs(v.x - n.x) < 200) || lv.ropes.some((r) => Math.abs(r.x - n.x) < 90);
    if (sb === Infinity) { if (!nearVine) why.push('sobre abismo sem apoio'); }
    else if (h > 150 && !nearVine) why.push(`alta (${Math.round(h)} px acima do apoio)`);
    for (const e of lv.enemies) {
      const fy = e.y;                                          // pé do bicho
      const pad = e.type === 'toad' ? 4 * T + 20 : 20;          // o sapo pula até 4 colunas para cada lado
      if (n.x > e.left - pad && n.x < e.right + pad && n.y > fy - 60 && n.y < fy + 4) { why.push(`na rota do bicho ${e.type}`); break; }
    }
    for (const p of lv.props) if ((p.type === 'spring') && Math.abs(p.x - n.x) < 26 && n.y > p.y - 50 && n.y <= p.y + 4) why.push('em cima da mola');
    for (const k of lv.checkpoints) if (Math.abs(k.x - n.x) < 22 && n.y > k.y - 80) why.push('tampando o lampião');
    if (why.length) issues.push(`  col ${String(col).padStart(3)} (x ${n.x}, y ${n.y})${n.opt ? ' [opcional]' : ''}: ${why.join('; ')}`);
  }
  total += issues.length;
  console.log(`\n== Fase ${s + 1}: ${lv.name} — ${lv.nuts.filter((n) => !n.secret).length} castanhas, ${issues.length} com problema`);
  issues.forEach((l) => console.log(l));
}
console.log(`\nTotal: ${total}`);
