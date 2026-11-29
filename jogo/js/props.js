/* Rei da Castanha: props interativos (módulo plugado via RC.events / RC.game).
   - spring: cogumelo-trampolim; cair em cima (ou pular de cima dele) lança bem alto, até o galho secreto.
   - crate: bloco flutuante estilo Mario. Cabeçada por baixo: o bloco pula e solta uma castanha (até HITS
     vezes; o dourado solta a dourada no último). Vazio, fica escuro e segue firme como plataforma.
     A Pancada do Rei por cima quebra e solta o que sobrou; o tabefe de lado tira uma castanha.
   - lanterns: lanternas penduradas nos galhos nas fases 4 e 5 (só visual). */
(function () {
  'use strict';
  const RC = window.RC, EV = RC.events;
  const CW = 20, CH = 40, CS = 1.25;        // caixote: corpo 40x40, sprite 36 texels a 1.25x (corpo = hitbox)
  const HITS = 3;                           // castanhas por bloco, uma por cabeçada
  let props = [], lanterns = [], prev = { vy: 0, g: false };
  let solidCache = null;                    // caixas sólidas prontas; refeito só quando um bloco quebra/nasce (a física lê isso até 960x por segundo)

  const G = () => RC.game.G;
  const rect = (n) => RC.game.rects && RC.game.rects[n];

  EV.on('stageLoaded', (lv) => {
    props = (lv.props || []).map((p) => Object.assign({ squash: 0, broken: false, shake: 0, bob: Math.random() * 6, hits: HITS, bump: 0 }, p));
    lanterns = (lv.lanterns || []).map((l) => Object.assign({ ph: Math.random() * 6 }, l));
    prev = { vy: 0, g: false }; pops = []; solidCache = null;
  });

  /* como a moeda do Mario: uma castanha sobe do bloco e some (só visual) e a de verdade nasce no Rei,
     que a pega no quadro seguinte. Soltar a castanha em cima do bloco a deixava presa lá. */
  let pops = [];
  function popNut(c, golden) {
    const g = G(), api = RC.game, p = api.player;
    pops.push({ x: c.x, y: c.y - CH, t: 0, golden: !!golden });
    g.nuts.push({ x: p.x + p.w / 2, y: p.y + p.h / 2, golden: !!golden, taken: false, ph: 0, mag: true });
    api.burst('spark', c.x, c.y - CH, 8, 160, { col: golden ? [1, 0.85, 0.3] : [1, 0.75, 0.4], life: 0.4 });
    api.sfx('item', 0.32, golden ? 1.3 : 1.1);
  }
  function hitBlock(c) {
    if (c.broken) return;
    const api = RC.game;
    c.bump = 1; c.shake = 0.12;
    if (c.hits > 0) { c.hits--; popNut(c, c.golden && c.hits === 0); }
    else { api.sfx('land', 0.25, 1.4); api.burst('dust', c.x, c.y, 4, 70, { life: 0.3 }); }   // vazio: só o "toc"
  }
  function breakCrate(c) {
    const g = G(), api = RC.game;
    c.broken = true; c.t = 0; solidCache = null;
    api.burst('spark', c.x, c.y - 14, 12, 210, { col: [0.75, 0.5, 0.25], life: 0.5 });
    api.burst('leaf', c.x, c.y - 20, 6, 260, { name: 'crate_piece_1', g: 900, vr: 10, life: 0.9 });
    api.sfx('land', 0.34, 0.8); api.sfx('item', 0.2, 0.7);
    for (let i = 0; i < c.hits; i++) {
      g.nuts.push({ x: c.x + (i - (c.hits - 1) / 2) * 16, y: c.y - CH - 6, golden: c.golden && i === c.hits - 1, taken: false, ph: i, mag: false, vy: -300 - i * 40, drop: true });
    }
    c.hits = 0;
  }
  EV.on('headBump', (c) => { if (c && c.type === 'crate') hitBlock(c); });

  // onda da Pancada do Rei quebra caixotes por perto
  function breakSlab(c) {
    const api = RC.game; c.broken = true; c.t = 0; solidCache = null;
    api.burst('spark', c.x, c.y - 20, 18, 260, { col: [0.8, 0.8, 0.9], life: 0.5 });
    api.burst('dust', c.x, c.y - 8, 12, 150, { life: 0.8, size: 1.8, drag: 2 });
    api.burst('leaf', c.x, c.y - 20, 8, 300, { name: 'crate_piece_2', g: 900, vr: 12, life: 1 });
    api.sfx('land', 0.45, 0.6); api.sfx('kill', 0.3, 0.5); api.G.shake = Math.max(api.G.shake, 8); api.G.hitstop = 0.06;
    if (c.onBreak) c.onBreak(c);
  }
  EV.on('pound', (x, y) => {
    for (const c of props) if (c.type === 'slab' && !c.broken && Math.abs(c.x - x) < 90 && Math.abs(c.y - y) < 50) breakSlab(c);
    // a Pancada por cima (o Rei cai no topo do bloco) ou a onda ao lado quebram o bloco
    for (const c of props) if (c.type === 'crate' && !c.broken && Math.abs(c.x - x) < 120 && Math.abs(c.y - CH - y) < 60) breakCrate(c);
  });

  EV.on('update', (dt) => {
    const api = RC.game, p = api.player, g = G();
    if (!g.lv || g.state !== 'playing') return;
    const pcx = p.x + p.w / 2, bottom = p.y + p.h;
    for (const s of props) {
      if (s.broken) { s.t += dt; continue; }
      if (s.squash > 0) s.squash = Math.max(0, s.squash - dt * 3.2);
      if (s.bump > 0) s.bump = Math.max(0, s.bump - dt * 7);
      if (s.shake > 0) s.shake -= dt;
      if (s.type === 'slab') continue;
      if (Math.abs(pcx - s.x) > 60) continue;
      if (s.type === 'spring') {
        const over = Math.abs(pcx - s.x) < 26;
        const landed = p.grounded && !prev.g && prev.vy > 150 && over && Math.abs(bottom - s.y) < 6;
        const jumpedOff = !p.grounded && prev.g && p.vy < -400 && over && Math.abs(bottom - s.y) < 14;
        if (landed || jumpedOff) {
          p.vy = -880; p.grounded = false; p.jumping = false; p.coyote = 0; p.y -= 3;
          p.sx = 0.75; p.sy = 1.3; s.squash = 1;
          api.burst('spark', s.x, s.y - 12, 12, 200, { col: [0.8, 0.6, 1], life: 0.45 });
          api.sfx('jump', 0.4, 1.5);
        }
      } else if (s.type === 'crate') {
        const top = s.y - CH;
        // tabefe de lado: tira uma castanha (como uma cabeçada)
        if (p.atk > 0 && s.hitId !== p.atkId) {
          const f = p.facing, hx = f > 0 ? p.x + p.w - 8 : p.x - 50, hy = p.y - 10, hh = p.h + 18;
          if (hx < s.x + CW && hx + 58 > s.x - CW && hy < s.y && hy + hh > top) { s.hitId = p.atkId; hitBlock(s); }
        }
      }
    }
    for (const q of pops) q.t += dt;
    pops = pops.filter((q) => q.t < 0.45);
    prev.vy = p.vy; prev.g = p.grounded;
  });

  RC.props = { CW, CH, list: () => props,
    /** Caixas sólidas { x0, x1, top, bottom, ref } dos blocos inteiros; o array é reaproveitado, não o modifique. */
    solids: () => solidCache || (solidCache = props.filter((c) => (c.type === 'crate' || c.type === 'slab') && !c.broken).map((c) => { const w = c.type === 'slab' ? 32 : CW; return { x0: c.x - w, x1: c.x + w, top: c.y - CH, bottom: c.y, ref: c }; })),
    addSlab: (x, y, onBreak) => { const c = { type: 'slab', x, y, squash: 0, broken: false, shake: 0, bob: 0, onBreak }; props.push(c); solidCache = null; return c; } };

  function box(x, y, w, h, col) {
    const R = RC.game.R, r = rect('dot');
    if (!r) return;
    R.sprite(RC.game.atlas.set, r, x, y, w / r.w, h / r.h, { col, noSnap: true });
  }

  EV.on('drawBehind', (t, cam) => {
    const api = RC.game, S = api.S;
    if (api.G.state === 'title') return;                    // tela inicial limpa atrás do título
    for (const s of props) {
      if (s.x < cam - 60 || s.x > cam + 1020) continue;
      { const gr = rect('glow'), fy = s.type === 'crate' ? api.surfaceBelow(s.x, s.y + 2) : s.y;
        if (gr && !s.broken && fy < 1e8) api.R.sprite(api.atlas.set, gr, s.x - 26, fy - 4, 52 / gr.w, 9 / gr.h, { col: [0, 0, 0, s.type === 'crate' ? 0.22 : 0.38], lit: 0, noSnap: true }); }   // sombra
      if (s.type === 'spring') {
        const r = rect('mush_2'); if (!r) continue;
        const sq = Math.sin(s.squash * Math.PI) * s.squash;
        const sy = 1.35 * (1 - 0.35 * sq), sx = 1.35 * (1 + 0.25 * sq);
        api.spr('mush_2', s.x - r.w * S * sx / 2, s.y + 2 - r.h * S * sy, S * sx, S * sy, { emit: 0.55 + 0.25 * Math.sin(t * 3 + s.bob) });
      } else if (s.type === 'slab' && !s.broken) {
        const r = rect('laje_1'); if (!r) continue;
        api.spr('laje_' + (1 + (Math.floor(t * 2.5) % 2)), s.x - r.w, s.y - 40 + 1, S, S, {});
      } else if (s.type === 'crate' && !s.broken) {
        const r = rect('crate');
        const sh = s.shake > 0 ? Math.sin(s.shake * 60) * 2 : 0;
        const up = -Math.sin(s.bump * Math.PI) * 8;                                 // pulinho da cabeçada
        const k = s.hits > 0 ? 1 : 0.5, gold = s.golden && s.hits > 0;
        if (r) { api.spr('crate', s.x - 18 * CS + sh, s.y - 34 * CS + up, CS, CS, { col: gold ? [1.15, 1, 0.6, 1] : [k, k * 0.95, k * 0.9, 1], emit: s.hits > 0 ? 0.12 + 0.08 * Math.sin(t * 4 + s.bob) : 0 }); continue; }
        const x = s.x - 17 + sh, y = s.y - 30;
        box(x, y, 34, 30, [0.36, 0.2, 0.09, 1]);
        box(x + 2, y + 2, 30, 26, [0.7, 0.46, 0.22, 1]);
        box(x + 2, y + 13, 30, 3, [0.45, 0.27, 0.12, 1]);
        box(x + 14, y + 2, 3, 26, [0.45, 0.27, 0.12, 1]);
        box(x + 2, y + 2, 4, 26, [0.85, 0.6, 0.3, 1]);
        if (s.golden) box(x + 2, y + 1, 30, 3, [1, 0.82, 0.25, 1]);
      }
    }
    for (const q of pops) {                                                       // castanha subindo do bloco
      const r = rect('acorn_1'); if (!r) break;
      const u = q.t / 0.45, y = q.y - 70 * Math.sin(u * Math.PI * 0.75);
      api.spr('acorn_' + (1 + (Math.floor(q.t * 20) % 3)), q.x - r.w, y - r.h * S, S, S, { emit: 0.6, col: q.golden ? [1.3, 1.1, 0.5, 1 - u * u] : [1, 1, 1, 1 - u * u] });
    }
    for (const l of lanterns) {
      if (l.x < cam - 40 || l.x > cam + 1000) continue;
      const sw = Math.sin(t * 1.3 + l.ph) * 3, ly = l.y + l.len;
      box(l.x - 0.5, l.y, 1.5, l.len, [0.25, 0.16, 0.1, 0.9]);
      const c = [[1, 0.45, 0.25], [1, 0.8, 0.3], [0.45, 0.85, 1]][l.hue];
      box(l.x - 6 + sw, ly, 12, 15, [c[0] * 0.55, c[1] * 0.55, c[2] * 0.55, 1]);
      box(l.x - 4 + sw, ly + 2, 8, 11, [c[0], c[1], c[2], 1]);
    }
  });

  EV.on('drawAdd', (t, cam) => {
    const api = RC.game, R = api.R, r = rect('glow'); if (!r) return;
    for (const l of lanterns) {
      if (l.x < cam - 80 || l.x > cam + 1040) continue;
      const c = [[1, 0.45, 0.25], [1, 0.8, 0.3], [0.45, 0.85, 1]][l.hue], sw = Math.sin(t * 1.3 + l.ph) * 3, k = 0.85 + 0.15 * Math.sin(t * 5 + l.ph);
      R.sprite(api.atlas.set, r, l.x + sw - 40, l.y + l.len + 8 - 40, 80 / r.w, 80 / r.h, { col: [c[0], c[1], c[2], 0.45 * k], lit: 0, noSnap: true });
    }
    for (const s of props) if (s.type === 'spring' && s.x > cam - 60 && s.x < cam + 1020) {
      R.sprite(api.atlas.set, r, s.x - 28, s.y - 40, 56 / r.w, 40 / r.h, { col: [0.7, 0.5, 1, 0.3 + 0.12 * Math.sin(t * 3 + s.bob)], lit: 0, noSnap: true });
    }
  });
})();
