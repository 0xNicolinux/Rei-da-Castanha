/* Rei da Castanha — desenho de cada quadro: luzes, cenário, bichos, o Rei, partículas e a sobreposição de depuração.
   Lê o estado do jogo por RC.game (js/game.js) e não altera regras de jogo; só desenha (e anima partículas). */
(function () {
  'use strict';
  const RC = window.RC, API = RC.game, LG = RC.LevelGen, PH = RC.PHYS, EV = RC.events;
  const { clamp, lerp } = RC;
  const { ATK, DASH, DANCE_AFTER, BEAT } = RC.TUNING;
  const smooth = RC.smoothClamped;
  const q = new URLSearchParams(location.search);
  const { G, player, S, WW, WH, surfaceBelow, emit, burst } = API;
  // nascem no boot (assíncrono): relidos no começo de cada chamada pública
  let R = null, atlas = null, rects = null, bg = null, qualityIdx = 0;
  function bind() { R = API.R; atlas = API.atlas; rects = API.rects; bg = API.bg; qualityIdx = API.quality; }

  /* ---------------------------------------------------------------- render */
  // acessibilidade: intensidade (0..1) de tremor/tranco e de clarão/aberração/relâmpago. Começa em 0 com
  // prefers-reduced-motion; uma UI futura pode escrever aqui.
  const RM = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  RC.a11y = RC.a11y || { shake: RM && RM.matches ? 0 : 1, flash: RM && RM.matches ? 0 : 1 };
  if (RM && RM.addEventListener) RM.addEventListener('change', (e) => { RC.a11y.shake = RC.a11y.flash = e.matches ? 0 : 1; });
  const MAX_PARTS = 700;
  const LIGHT = { warm: [1.0, 0.78, 0.45], fire: [1.0, 0.7, 0.3], green: [0.6, 1.0, 0.5], cool: [0.8, 0.9, 1.0] };

  function addLights(cam) {
    const L = R.lights; L.length = 0;
    const m = G.mood, lk = m.lanternK;
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;
    if (G.state !== 'title') L.push({ x: pcx, y: pcy - 6, z: 90, r: 240, c: [1, 0.84, 0.55], k: 0.15 + 0.3 * lk + (player.finishing ? 0.4 : 0) });
    else L.push({ x: pcx, y: pcy - 6, z: 90, r: 260, c: [1, 0.84, 0.55], k: 0.45 + 0.3 * lk });
    const cand = [];
    for (const c of G.cps) if (c.x > cam - 200 && c.x < cam + WW + 200) cand.push({ x: c.x, y: c.y - 38, z: 40, r: 260, c: LIGHT.fire, k: c.on ? 0.9 + 0.5 * lk : 0.15, d: Math.abs(c.x - pcx) - 400 });
    const g = G.lv.goal;
    if (g.x > cam - 300 && g.x < cam + WW + 300) cand.push({ x: g.x + 150, y: g.y - 36, z: 50, r: 320, c: [1, 0.95, 0.7], k: 1.1 + 0.8 * lk, d: Math.abs(g.x - pcx) - 500 });
    for (const f of G.flies) { const fx = flyPos(f); if (fx.x > cam - 100 && fx.x < cam + WW + 100) cand.push({ x: fx.x, y: fx.y, z: 40, r: 150, c: LIGHT.green, k: 0.45 * (0.6 + 0.4 * Math.sin(G.time * 3 + f.ph)), d: Math.abs(fx.x - pcx) }); }
    for (const n of G.nuts) {
      if (n.taken || n.x < cam - 40 || n.x > cam + WW + 40) continue;
      cand.push({ x: n.x, y: n.y, z: 44, r: 110, c: LIGHT.warm, k: (n.golden ? 0.6 : 0.22) * (0.6 + lk * 0.3), d: Math.abs(n.x - pcx) + 120 });
    }
    cand.sort((a, b) => a.d - b.d);
    for (const c of cand) { if (L.length >= 8) break; L.push(c); }
  }

  function flyPos(f) {
    const base = G.camX * 0.9 - 100;
    const x = base + ((f.x + G.time * 14 * f.sp - G.camX * 0.9 * 0.0) % 1200) + Math.sin(G.time * 0.7 * f.sp + f.ph) * 30;
    const y = f.y + Math.sin(G.time * 0.9 * f.sp + f.ph * 2) * 26;
    return { x, y };
  }

  function drawActors(t) {
    const lv = G.lv, rc = rects, set = atlas.set, cam = G.camX;
    const spr = (name, x, y, sx, sy, o) => R.sprite(set, rc[name], x, y, sx, sy, o);

    // sombras de contato
    const blob = (x, y, w, a) => { const sb = surfaceBelow(x, y - 4); if (sb > 1e8) return; const d = clamp((sb - y) / 160, 0, 1); R.sprite(set, rc.glow, x - w * (1 - d * 0.4), sb - 4, (w * 2 * (1 - d * 0.4)) / 64, 8 / 64, { col: [0, 0, 0, a * (1 - d * 0.7)], lit: 0, noSnap: true }); };

    // decoração atrás
    for (const d of G.decor) {
      if (d.x < cam - 40 || d.x > cam + WW + 40 || d.z !== 0) continue;
      const r0 = rc[d.name];
      if (d.kind === 'twig') spr(d.name, d.x + (d.flip < 0 ? 1 : -1) * r0.w * S / 2, d.y - r0.h * S, (d.flip || 1) * S, S, { fog: 0.05, shear: Math.sin(t * 1.9 + d.ph + d.x * 0.013) * 2.2 });
      else if (d.kind === 'mush') spr(d.name, d.x, d.y - r0.h * S, S, S, { emit: d.glow ? 0.9 : 0.05 });
      else if (d.kind === 'flower') spr(d.name, d.x, d.y - r0.h * S, S, S, { shear: Math.sin(t * 1.4 + d.ph) * 2 });
    }

    // checkpoints
    for (const c of G.cps) {
      if (c.x < cam - 40 || c.x > cam + WW + 40) continue;
      const pr = rc.post;
      spr('post', c.x - pr.w, c.y - pr.h * S + 2, S, S);
      const lr = rc[c.on ? 'lantern_on' : 'lantern_off'];
      const sw = Math.sin(t * 1.6 + c.x) * 1.2;
      spr(c.on ? 'lantern_on' : 'lantern_off', c.x - lr.w + sw, c.y - pr.h * S + 18, S, S, { emit: c.on ? 1.6 : 0 });
    }

    // caminhão
    {
      const g = lv.goal, tr = rc.truck;
      if (g.x > cam - 200 && g.x < cam + WW + 200) {
        const dark = [0, 0.1, 0.3, 0.55, 0.45][G.lv.mood] || 0.3;           // fases escuras pedem mais luz de preenchimento
        R.setBlend('add');
        // halo aditivo atrás do caminhão; o ganho de cor/emissão foi reduzido (antes x1.35..1.6, que somado ao normal map
        // invertido deixava o caminhão lavado; ver a correção do Z em art.js)
        R.sprite(set, rc.glow, g.x + tr.w * S * 0.5 - 150, g.y - 90, 300 / 64, 110 / 64, { col: [1, 0.78, 0.45, 0.12 + dark * 0.15], lit: 0, noSnap: true, emit: 0 });
        R.setBlend('alpha');
        spr('truck', g.x - 6, g.y - tr.h * S + 4, S, S, { emit: 0.12 + dark * 0.2, col: [1.1, 1.07, 1.03] });
        const open = G.collected >= lv.required;
        const pul = 0.5 + 0.5 * Math.sin(t * 4);
        const big = tr.w > 100, hx = big ? g.x + 216 : g.x + 146, hy = big ? g.y - 58 : g.y - 30;   // farol
        R.sprite(set, rc.glow, hx - 40, hy - 40, 80 / 64, 80 / 64, { col: [1, 0.92, 0.6, open ? 0.5 + pul * 0.3 : 0.18], lit: 0, noSnap: true, emit: 0 });
      }
    }

    // castanhas
    for (const n of G.nuts) {
      if (n.taken || n.x < cam - 30 || n.x > cam + WW + 30) continue;
      const bob = Math.sin(t * 2.6 + n.ph) * 3.5;
      const fr = 'acorn_' + (1 + (Math.floor(t * 5 + n.ph) % 3));
      const s = n.golden ? 2.6 : 2;
      blob(n.x, n.y + 14, 9, 0.28);
      spr(fr, n.x - 8 * s, n.y + bob - 7 * s, s, s, { emit: n.golden ? 0.8 : 0.28, col: n.golden ? [1.35, 1.1, 0.4] : [1, 1, 1] });
    }

    // inimigos
    for (const e of G.enemies) {
      if (e.x + e.w < cam - 60 || e.x > cam + WW + 60) continue;
      const cx = e.x + e.w / 2, fy = e.y + e.h;
      if (e.dead) {
        if (e.def.drawDead && e.def.drawDead(e, t, API)) continue;   // mortes próprias dos tipos novos (js/enemies.js)
        if (e.deadT > 0.95) continue;
        // morte à Metal Slug: clarão branco, pulinho exagerado, giro e queda
        const tt = e.deadT, fr = 'death_' + (1 + Math.min(3, Math.floor(tt / 0.1)));
        const dy = -(300 * tt - 760 * tt * tt), w = tt < 0.09 ? 2.8 : 1, al = tt > 0.55 ? 1 - (tt - 0.55) / 0.4 : 1;
        spr(fr, cx - 14 * S, fy - 26 * S + 4 + dy, S * (1 + Math.max(0, 0.25 - tt)), S * (1 + Math.max(0, 0.25 - tt)), { col: [w, w, w, al], rot: tt * 11 * (e.dir || 1), px: 14 * S, py: 13 * S });
        continue;
      }
      if (e.def.draw) { G.curE = e; e.def.draw(e, t, API); G.curE = null; continue; }
      let name, ax, ay;
      if (e.type === 'ant') { name = 'ant_' + (1 + (Math.floor(e.anim * 14) % 8)); ax = 18; ay = 30; }
      else if (e.type === 'gator') { name = 'gator_' + (1 + (Math.floor(e.anim * 5) % 4)); ax = 24; ay = 46; }
      else if (e.air) { name = (e.vy < 0 ? 'hopjump_' : 'hopfall_') + (1 + (Math.floor(e.anim * 8) % 2)); ax = 26; ay = 41; }
      else { name = 'hopidle_' + (1 + (Math.floor(e.anim * 5) % 4)); ax = 25; ay = 32; }
      const dim = e.stun > 0 ? 0.6 + 0.4 * Math.sin(t * 40) : 1;
      const flip = e.dir > 0 ? -1 : 1;                       // sprites originais olham para a ESQUERDA
      // expressividade: antecipação antes do pulo, esticada no ar, tremedeira de pânico ao tomar golpe
      let ex = 1, ey = 1, er = 0;
      if (e.stun > 0) { er = Math.sin(t * 55) * 0.14; ey = 1.08; ex = 0.95; }
      else if (e.st === 'warn') { ey = 0.86; ex = 1.12; er = Math.sin(t * 60) * 0.05; }      // agacha e treme antes do ataque
      else if (e.type === 'hopper') { if (e.air) { ey = 1.14; ex = 0.9; } else if (e.hopT < 0.32) { ey = 0.82; ex = 1.14; } }
      else if (e.type === 'ant') { const k = e.st === 'attack' ? 2 : 1; ey = 1 + 0.05 * k * Math.sin(e.anim * 30 * k); ex = 1 - 0.03 * Math.sin(e.anim * 30 * k) + (e.st === 'attack' ? 0.08 : 0); }
      else if (e.type === 'gator') { const near = Math.abs(cx - (player.x + player.w / 2)) < 230; ey = 1 + (near ? 0.06 : 0.025) * Math.sin(t * (near ? 11 : 4)); er = near ? -0.05 * flip * Math.sin(t * 9) : 0; }
      const r0 = rc[name];
      blob(cx, e.air ? e.floorY : fy, 22, 0.32);
      const offX = (flip < 0 ? (r0.w - ax) * S : ax * S) * ex;
      const hf = e.hitFlash > 0 || e.stun > 0.36 ? 2.6 : dim;      // clarão branco ao tomar o golpe
      if (e.squash > 0.01) { ex *= 1 + e.squash; ey *= 1 - e.squash * 0.8; }   // amassa com o tapa e volta
      spr(name, cx - offX, fy - ay * S * ey, flip * S * ex, S * ey, { col: [hf, hf, hf, 1], rot: er, px: offX, py: ay * S * ey });
      if (e.st === 'warn' && e.stun <= 0 && rc.fx_excl) {                            // "!" de aviso, como a vespa
        const rx = rc.fx_excl, k = Math.min(1, e.stT / 0.1);
        spr('fx_excl', cx - rx.w * S * 0.55, fy - ay * S - 34 - Math.abs(Math.sin(t * 11)) * 5, S * 1.1 * k, S * 1.1 * k, { emit: 0.9 });
      }
    }

    // jogador
    drawPlayer(t, blob);

    // decoração à frente (grama balança e se curva quando o esquilo passa)
    const pcx = player.x + player.w / 2;
    for (const d of G.decor) {
      if (d.x < cam - 40 || d.x > cam + WW + 40 || d.z !== 1) continue;
      const r0 = rc[d.name];
      let sh = Math.sin(t * 1.7 + d.ph + d.x * 0.01) * 2.4;
      const dx = d.x - pcx, dy = Math.abs(d.y - (player.y + player.h));
      if (Math.abs(dx) < 46 && dy < 40) sh += Math.sign(dx || 1) * (46 - Math.abs(dx)) * 0.22;
      spr(d.name, d.x - r0.w, d.y - r0.h * S, S, S, { shear: sh });
    }
  }

  function drawPlayer(t, blob) {
    if (player.dead && G.state === 'over') return;
    const set = atlas.set, rc = rects, A = RC.PLAYER_ANCHORS;
    if (!A.glide) { A.glide = RC.GLIDE_ANCHORS || [[45, 30, 0, 'head']]; A.pound = [[43, 27, 0, 'ball']]; }
    let anim, n, rate, ax = 40, ay = 47;
    let lineRot = 0;
    if (player.hurtT > 0) { anim = 'hurt'; n = 2; rate = 8; ax = 40; ay = 44; }
    else if (player.vine) { anim = 'jump'; n = 1; rate = 1; ax = 43; ay = 36; lineRot = -player.vine.th * 0.85; }        // pendurado, inclinado com o cipó
    else if (player.rope) { anim = 'jump'; n = 2; rate = Math.abs(player.vy) > 10 ? 9 : 0.001; ax = 43; ay = 36; }   // subindo: alterna dois quadros
    else if (player.swim) { anim = 'jump'; n = 4; rate = 6; ax = 43; ay = 36; lineRot = clamp(player.vx / 400, -0.35, 0.35) * player.facing; }
    else if (player.dash > 0) {
      // mesma pose da cambalhota do pulo duplo: o Rei rola uma volta inteira e termina de pé
      const u = (player.dashDur - player.dash) / player.dashDur;
      anim = 'jump'; n = 1; rate = 1; ax = 43; ay = 36; lineRot = player.facing * Math.PI * 2 * u;
    }
    else if (player.pound) { anim = 'pound'; n = 1; rate = 1; ax = 43; ay = 36; }
    else if (player.flipT > 0 && !player.grounded) { anim = 'jump'; n = 1; rate = 1; ax = 43; ay = 36; lineRot = player.facing * (1 - player.flipT / 0.34) * Math.PI * 2; }   // cambalhota do pulo duplo
    else if (player.gliding) { anim = 'glide'; n = 4; rate = 11; ax = 42; ay = 30; }
    else if (!player.grounded) { anim = 'jump'; n = 4; rate = 15; ax = 43; ay = 36; }
    else if (Math.abs(player.vx) > 40 || player.finishing) { anim = 'run'; n = 6; rate = 8 + Math.abs(player.vx) / 28; }
    else { anim = 'idle'; n = 8; rate = 8; }
    let idx = Math.floor(player.animT * rate) % n;
    let f = player.facing, dyOff = 0, msx = 1, msy = 1, dTilt = 0;
    const atkEl = player.atk > 0 ? ATK.DUR - player.atk : -1;
    if (atkEl >= 0 && player.hurtT <= 0) {
      // preparo agachado, depois o bote para a frente
      if (atkEl < ATK.ON) { anim = 'crouch'; idx = 1; } else { anim = 'run'; idx = 1; msx = 1.08; }
      ax = 40; ay = 47; dTilt = (atkEl < ATK.ON ? -0.12 : 0.18) * f;
    } else if (anim === 'idle' && player.idleT > DANCE_AFTER) {
      // dança em 8 tempos: balanço, giro, agachada, pulinho, giro de volta, bate-cabeça
      const beat = (player.idleT - DANCE_AFTER) / BEAT, step = Math.floor(beat) % 8, ph = beat % 1;
      const bounce = Math.abs(Math.sin(ph * Math.PI));
      if (step !== player.lastBeat) {
        player.lastBeat = step;
        if (step === 0 || step === 4) burst('spark', player.x + player.w / 2, player.y - 8, 4, 90, { col: [1, 0.85, 0.4], life: 0.6, size: 0.8 });
      }
      if (step <= 1) { anim = 'idle'; idx = (step * 2 + (ph > 0.5 ? 1 : 0)) % 8; dyOff = -bounce * 6; msy = 1 - (1 - bounce) * 0.08; msx = 1 + (1 - bounce) * 0.06; }
      else if (step === 2) { anim = 'idle'; idx = 4; f = -f; dyOff = -bounce * 5; }
      else if (step === 3) { anim = 'crouch'; idx = ph < 0.5 ? 0 : 1; f = -f; msy = 0.94; }
      else if (step === 4) { anim = 'run'; idx = 1; dyOff = -bounce * 20; msx = 0.94; msy = 1.06; dTilt = 0.1 * f; }
      else if (step === 5) { anim = 'crouch'; idx = 1; msy = 0.92; }
      else { anim = ph * 2 % 1 < 0.5 ? 'idle' : 'crouch'; idx = 0; dTilt = Math.sin(beat * Math.PI * 4) * 0.25; dyOff = -Math.abs(Math.sin(beat * Math.PI * 2)) * 3; }
    }
    const name = `${anim}_${idx + 1}`, r0 = rc[name];
    const cx = player.x + player.w / 2;
    const cyAnchor = (anim === 'jump' || anim === 'glide' || anim === 'pound' ? player.y + player.h / 2 : player.y + player.h) + dyOff;
    const sx = player.sx * msx, sy = player.sy * msy;
    const flicker = player.invuln > 0 && player.invuln < 90 && !G.dialogue && Math.floor(t * 18) % 2 === 0 && player.hurtT <= 0 ? 0.6 : 1;
    // origem do sprite: esquerda/topo conforme espelhamento
    const offX = (f > 0 ? ax : r0.w - ax) * S * sx;
    const left = cx - offX, top = cyAnchor - ay * S * sy;
    if (G.state !== 'title' && !player.vine && !player.rope && !player.swim) blob(cx, player.y + player.h, 22, 0.4);
    // rastro de vultos na arrancada e no arremesso do cipó (lê como velocidade, à la Silksong)
    const fast = player.dash > 0 || (!player.grounded && Math.abs(player.vx) > PH.RUN * 1.25);
    // vultos e riscos envelhecem pelo tempo real do desenho (antes: 1/60 fixo por chamada, o que dobrava a velocidade a 120 Hz)
    const rdt = G.lastDrawT === undefined ? 0 : clamp(t - G.lastDrawT, 0, 0.05); G.lastDrawT = t;
    G.ghostT = (G.ghostT || 0) - rdt;
    if (fast && G.ghostT <= 0 && G.state === 'playing') { G.ghostT = 0.05; (G.ghosts = G.ghosts || []).push({ r: r0, left, top, sx: f * S * sx, sy: S * sy, a: player.dash > 0 ? 0.22 * smooth(player.dash / DASH.OUT + 0.2) : 0.3, rot: lineRot }); }
    if (G.ghosts) for (let i = G.ghosts.length - 1; i >= 0; i--) {
      const gh = G.ghosts[i]; gh.a -= rdt * 1.9; if (gh.a <= 0) { G.ghosts.splice(i, 1); continue; }
      R.sprite(set, gh.r, gh.left, gh.top, gh.sx, gh.sy, { col: [0.55, 0.85, 1.4, gh.a * 0.7], lit: 0, emit: 0.6, rot: gh.rot, px: (cx - gh.left), py: (gh.top < top ? top - gh.top : 0) + ay * S * sy });
    }
    // tracinhos de velocidade (estilo desenho animado): riscos finos que nascem atrás do Rei e esticam/somem
    G.lines = G.lines || [];
    const zoom = player.dash > 0 ? 1 : (!player.grounded && Math.abs(player.vx) > PH.RUN * 1.3 ? 0.5 : 0);
    if (zoom && G.state === 'playing') for (let k = 0; k < (zoom >= 1 ? 2 : 1); k++) if (Math.random() < zoom * 0.9) {
      const dirx = Math.sign(player.vx) || f;
      G.lines.push({ x: cx - dirx * (8 + Math.random() * 16), y: player.y - 4 + Math.random() * (player.h + 8), dir: dirx, len: 0, max: 50 + Math.random() * 70, t: 0, w: Math.random() < 0.35 ? 3 : 2 });
    }
    for (let i = G.lines.length - 1; i >= 0; i--) {
      const L = G.lines[i]; L.t += rdt; if (L.t > 0.22) { G.lines.splice(i, 1); continue; }
      const k = L.t / 0.22, len = L.max * Math.min(1, k * 2.4), a = (1 - k * k) * 0.95;
      const x0 = L.dir > 0 ? L.x - len : L.x;
      R.sprite(set, rc.dot, x0, L.y - L.w / 2, len / rc.dot.w, L.w / rc.dot.h, { col: [1, 0.97, 0.88, a], lit: 0, noSnap: true });
      R.sprite(set, rc.dot, L.dir > 0 ? x0 - len * 0.35 : x0 + len, L.y - 0.5, (len * 0.35) / rc.dot.w, 1 / rc.dot.h, { col: [1, 0.97, 0.88, a * 0.5], lit: 0, noSnap: true });   // ponta afinando
    }
    if (player.dash > 0 && player.dashDur - player.dash < 1 / 60 + 0.001 && G.state === 'playing') {   // arranque: leque de riscos curtos atrás
      for (let k = 0; k < 5; k++) G.lines.push({ x: cx - f * 18, y: player.y + 6 + k * (player.h - 10) / 4, dir: f, len: 0, max: 50 + k % 2 * 30, t: 0, w: 3 });
    }
    const spOpt = { col: [1, 1, 1, flicker], emit: 0.05 };
    if (lineRot) { spOpt.rot = lineRot; spOpt.px = cx - left; spOpt.py = cyAnchor - top; }
    // contorno escuro sutil: silhueta preta deslocada 1 px nas 4 direções, atrás do Rei e da coroa
    const anc = A[anim][idx];
    const hx = f > 0 ? anc[0] : r0.w - anc[0];
    let hxw = left + hx * S * sx, hyw = top + anc[1] * S * sy;
    if (lineRot) { const c0 = Math.cos(lineRot), s0 = Math.sin(lineRot), dx0 = hxw - cx, dy0 = hyw - cyAnchor; hxw = cx + dx0 * c0 - dy0 * s0; hyw = cyAnchor + dx0 * s0 + dy0 * c0; }
    const crown = rc.crown;
    const tilt = clamp(player.vx / PH.RUN, -1, 1) * 0.12 * f + (anim === 'jump' ? Math.sin(player.animT * 10) * 0.05 : anim === 'glide' ? 0.06 * f * Math.sin(player.animT * 7) : 0) + dTilt + lineRot;
    const olCol = [0, 0, 0, 0.42 * flicker * flicker];
    for (let k = 0; k < 4; k++) {
      const ox = [-1.25, 1.25, 0, 0][k], oy = [0, 0, -1.25, 1.25][k];
      R.sprite(set, r0, left + ox, top + oy, f * S * sx, S * sy, { col: olCol, lit: 0, rot: lineRot, px: cx - left, py: cyAnchor - top });
      R.sprite(set, crown, hxw - (crown.w / 2) * S + ox, hyw - crown.h * S + 3 + oy, S, S, { col: olCol, lit: 0, rot: tilt, px: (crown.w / 2) * S, py: crown.h * S - 3 });
    }
    R.sprite(set, r0, left, top, f * S * sx, S * sy, spOpt);

    // coroa: âncora medida por frame (cabeça muda de lugar em cada pose), calculada acima
    R.sprite(set, crown, hxw - (crown.w / 2) * S, hyw - crown.h * S + 3, S, S, { rot: tilt, px: (crown.w / 2) * S, py: crown.h * S - 3, emit: 0.55, col: [1, 1, 1, flicker] });
    G.crownPos = [hxw, hyw];

    // rastro do golpe: arco de luz à frente, de cima para baixo
    if (atkEl >= 0 && atkEl < ATK.OFF + 0.07) {
      const fin = player.combo === 3, prog = clamp((atkEl - ATK.ON * 0.4) / (ATK.OFF - ATK.ON * 0.4), 0, 1);
      const fade = atkEl > ATK.OFF ? 1 - (atkEl - ATK.OFF) / 0.07 : 1;
      const ox = cx + f * 14, oy = player.y + player.h * 0.42, rad = fin ? 44 : 36, segs = 9;
      R.setBlend('add');
      for (let i = 0; i < segs; i++) {
        const u = i / (segs - 1); if (u > prog) break;
        const a = lerp(-1.2, 1.05, u), age = prog - u;
        const al = clamp(1 - age * 2.2, 0, 1) * fade * (fin ? 0.5 : 0.38), s = (0.1 + 0.12 * (1 - age)) * (fin ? 1.3 : 1);
        const px = ox + f * Math.cos(a) * rad, py = oy + Math.sin(a) * rad;
        R.sprite(set, rc.glow, px - 32 * s, py - 32 * s, s, s, { col: fin ? [1, 0.75, 0.3, al] : [1, 0.6, 0.22, al], lit: 0, noSnap: true });
      }
      R.setBlend('alpha');
    }
  }

  function drawParticles(t) {
    const set = atlas.set, rc = rects;
    let sparks = false;
    for (const p of G.parts) {
      const a = clamp(p.life / p.max, 0, 1);
      if (p.kind === 'spark') { sparks = true; continue; }
      if (p.kind === 'dust') {
        const s = (1 + (1 - a) * 1.6) * p.size;
        R.sprite(set, rc.dot, p.x - 2 * s, p.y - 2 * s, s, s, { col: [0.82, 0.74, 0.62, a * 0.5], lit: 0, noSnap: true });
      } else if (p.kind === 'leaf') {
        R.sprite(set, rc[p.name], p.x, p.y, S, S, { rot: p.rot, lit: 1, col: [1, 1, 1, Math.min(1, a * 3)] });
      }
    }
    if (!sparks) return;
    R.setBlend('add');               // todas as faíscas num único lote aditivo
    for (const p of G.parts) {
      if (p.kind !== 'spark') continue;
      const a = clamp(p.life / p.max, 0, 1), s = (0.18 + 0.35 * a) * p.size;
      R.sprite(set, rc.glow, p.x - 32 * s, p.y - 32 * s, s, s, { col: [p.col[0], p.col[1], p.col[2], a], lit: 0, noSnap: true });
    }
    R.setBlend('alpha');
  }

  function updateParticles(dt) {
    bind();
    const arr = G.parts;
    if (arr.length > MAX_PARTS) arr.length = MAX_PARTS;
    for (let i = arr.length - 1; i >= 0; i--) {
      const p = arr[i];
      p.life -= dt;
      if (p.life <= 0) { arr[i] = arr[arr.length - 1]; arr.pop(); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
    }
    // folhas caindo
    const m = G.mood;
    if (m && G.state !== 'boot' && Math.random() < dt * 3.5 * m.leaves) {
      const names = m.id === 'entardecer' || m.id === 'amanhecer' ? ['leaf_1', 'leaf_2', 'leaf_0'] : ['leaf_0', 'leaf_0', 'leaf_1'];
      emit('leaf', G.camX + Math.random() * (WW + 160) - 40, -10, { vx: -20 - Math.random() * 25, vy: 24 + Math.random() * 20, life: 12, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 2.4, name: names[Math.floor(Math.random() * names.length)], g: 0 });
    }
  }

  /* ?debug=1: hitboxes, patrulhas, plataformas e avisos do validador de posicionamento */
  const DEBUG = q.get('debug') === '1';
  let dbgCv = null, dbgLv = null, dbgWarn = [];
  function drawDebug() {
    bind();
    const lv = G.lv; if (!lv) return;
    const stage = document.getElementById('stage');
    if (!dbgCv) { dbgCv = document.createElement('canvas'); dbgCv.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;z-index:5;pointer-events:none'; stage.appendChild(dbgCv); }
    if (dbgLv !== lv) { dbgLv = lv; dbgWarn = LG.placementIssues ? LG.placementIssues(lv) : []; }
    const w = stage.clientWidth, h = stage.clientHeight;
    if (dbgCv.width !== w) { dbgCv.width = w; dbgCv.height = h; }
    const c = dbgCv.getContext('2d'), k = w / WW, cam = G.camX;
    c.clearRect(0, 0, w, h); c.lineWidth = 1.5; c.font = `${Math.max(10, 11 * k)}px monospace`;
    const X = (x) => (x - cam) * k, Y = (y) => y * k, box = (x, y, bw, bh, col) => { c.strokeStyle = col; c.strokeRect(X(x), Y(y), bw * k, bh * k); };
    for (const p of lv.platforms) box(p.x, p.y, p.w, 10, p.bonus ? '#ff0' : '#0f8');
    for (const e of G.enemies) {
      if (e.dead) continue;
      box(e.x, e.y, e.w, e.h, '#f33');
      const L0 = e.pl != null ? e.pl : e.left, R0 = e.pr != null ? e.pr : e.right;
      if (L0 != null && R0 != null) { c.strokeStyle = 'rgba(255,120,60,.9)'; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(X(L0), Y(e.y + e.h + 4)); c.lineTo(X(R0), Y(e.y + e.h + 4)); c.stroke(); c.setLineDash([]); }
    }
    for (const q2 of lv.props) if (q2.type === 'crate') box(q2.x - 20, q2.y - 40, 40, 40, '#6cf'); else box(q2.x - 18, q2.y - 30, 36, 30, '#6cf');
    for (const cp of lv.checkpoints) box(cp.x - 12, cp.y - 40, 24, 40, '#fc6');
    for (const n of G.nuts) if (!n.taken) { c.strokeStyle = n.golden ? '#fd0' : '#9f9'; c.strokeRect(X(n.x - 6), Y(n.y - 6), 12 * k, 12 * k); }
    box(player.x, player.y, player.w, player.h, '#0ff');
    c.fillStyle = '#fff'; c.fillText(`debug  avisos do validador: ${dbgWarn.length}  inimigos: ${G.enemies.length}  castanhas: ${lv.nuts.length}`, 8, h - 8);
    c.fillStyle = '#f0f';
    for (const w2 of dbgWarn) { c.beginPath(); c.arc(X(w2.x), Y(w2.y - 20), 6 * k, 0, 6.3); c.fill(); c.fillText(w2.msg, X(w2.x) + 8, Y(w2.y - 24)); }
  }

  // névoa [mid, near] por humor: empurra o fundo para trás e separa o plano de ação
  const SEP = [[0.22, 0.12], [0.21, 0.11], [0.23, 0.13], [0.19, 0.1], [0.17, 0.09]];

  function render(t) {
    bind();
    const m = G.mood, lv = G.lv;
    if (!m || !lv) return;
    let cam = G.camX;
    if (G.state === 'title') cam = clamp(G.camX + (G.mouseX - 0.5) * 80, 0, lv.width - WW);
    const sk = clamp(RC.a11y.shake, 0, 1), fk = clamp(RC.a11y.flash, 0, 1);
    const shk = G.shake > 0.05 && sk > 0 ? [(Math.random() - 0.5) * G.shake * sk, (Math.random() - 0.5) * G.shake * sk] : [0, 0];
    R.begin(Math.round((cam + shk[0] - (G.kickX || 0) * sk) * 2) / 2, shk[1] - (G.kickY || 0) * sk, t);
    const E = R.env;
    E.ambient = m.ambient; E.sunDir = m.sunDir; E.sunCol = m.sunCol; E.fog = m.fog;
    R.drawSky(m);

    const L = (set, par, y, dark, light, o) => R.drawLayer(set, par, bg.tile, y, bg.h, m, Object.assign({ dark, light }, o));
    const mul = (c, k) => c.map((v) => v * k);
    L(bg.mountains, 0.04, 0, m.mtnDark, m.mtnLight, { haze: 0.2, fogBottom: 0.55 });
    R.drawMist(m, 0.05, 330, 0.4 * (m.mistK || 1), 0.8);
    L(bg.far, 0.09, 0, mul(m.fDark, 1.1), mul(m.fLight, 0.8), { haze: 0.34, fogBottom: 0.5 });
    if (!R.lite) R.drawMist(m, 0.1, 360, 0.36 * (m.mistK || 1), 1.0);
    L(bg.mid, 0.2, 0, m.fDark, mul(m.fLight, 1.0), { haze: SEP[lv.mood] ? SEP[lv.mood][0] : 0.2, fogBottom: 0.36 });
    if (!R.lite) R.drawMist(m, 0.22, 400, 0.34 * (m.mistK || 1), 1.3);
    // raios de luz
    drawShafts(t, cam);
    L(bg.near, 0.4, 0, mul(m.fDark, 0.5), mul(m.fLight, 0.75), { haze: SEP[lv.mood] ? SEP[lv.mood][1] : 0.1, fogBottom: 0.2 });

    addLights(cam);
    R.flush();
    // separação do plano de ação: escurece/dessatura levemente o fundo (só em fases de dia)
    if ((G.mood && lv.mood) !== undefined) {
      const a = [0.2, 0.2, 0.16, 0.0, 0.0][lv.mood] || 0;
      if (a > 0) R.sprite(atlas.set, rects.dot, cam - 10, -10, (WW + 20) / rects.dot.w, (WH + 20) / rects.dot.h, { col: [0.06, 0.05, 0.1, a], lit: 0, noSnap: true });
    }
    // terreno
    for (const c of G.res.chunks) {
      if (c.x0 > cam + WW || c.x0 + c.w < cam) continue;
      R.sprite(c.set, { x: 0, y: 0, w: c.texW, h: c.texH }, c.x0, 0, S, S, { noSnap: true });
    }
    // galhos
    const B = G.res.branches;
    lv.platforms.forEach((p, i) => {
      if (p.x + p.w < cam - 20 || p.x > cam + WW + 20 || p.off || p.mech) return;
      const it = B.items[i]; if (!it) return;
      const jx = p.cT > 0 ? Math.sin(t * 90) * 1.6 : 0, jy = p.cT > 0 ? (0.5 - p.cT) * 3 : 0;
      R.sprite(B.set, { x: it.x, y: it.y, w: it.W, h: it.Hh }, p.x - 4 * S + jx, p.y - B.topTexel * S + jy, S, S, { noSnap: false, col: p.crumble ? [1.25, 1.05, 0.8] : [1, 1, 1] });
    });
    EV.emit('drawBehind', t, cam);
    R.setRim(0.3); drawActors(t); R.setRim(0);
    EV.emit('drawFront', t, cam);
    drawParticles(t);
    // vaga-lumes (aditivo)
    R.setBlend('add');
    for (const f of G.flies) {
      const fp = flyPos(f);
      if (fp.x < cam - 40 || fp.x > cam + WW + 40) continue;
      const a = 0.55 + 0.45 * Math.sin(t * 3.2 + f.ph * 3), s = f.r / 64 * (0.8 + 0.3 * a);
      R.sprite(atlas.set, rects.glow, fp.x - 32 * s, fp.y - 32 * s, s * 1, s * 1, { col: [0.75, 1, 0.45, a], lit: 0, noSnap: true });
    }
    // brilho das castanhas: cintilar em cruz que percorre as não coletadas da esquerda para a direita
    for (const n of G.nuts) {
      if (n.taken || n.x < cam - 30 || n.x > cam + WW + 30) continue;
      let u = (t - n.x / 620) % 2.4; if (u < 0) u += 2.4;
      if (u > 0.5) continue;
      const k = Math.sin(u / 0.5 * Math.PI), a = 0.6 * k * k, len = (n.golden ? 46 : 34) * (0.55 + 0.45 * k), th = 4;
      const x = n.x + 4, y = n.y + Math.sin(t * 2.6 + n.ph) * 3.5 - 6, col = [1, 0.93, 0.62, a];
      R.sprite(atlas.set, rects.glow, x - len / 2, y - th / 2, len / 64, th / 64, { col, lit: 0, noSnap: true });
      R.sprite(atlas.set, rects.glow, x - th / 2, y - len / 2, th / 64, len / 64, { col, lit: 0, noSnap: true });
      R.sprite(atlas.set, rects.glow, x - 7, y - 7, 14 / 64, 14 / 64, { col: [1, 0.97, 0.8, a * 0.7], lit: 0, noSnap: true });
    }
    // lampiões
    for (const c of G.cps) if (c.on && c.x > cam - 100 && c.x < cam + WW + 100) {
      const s = 2.2 + Math.sin(t * 7 + c.x) * 0.15;
      R.sprite(atlas.set, rects.glow, c.x - 32 * s, c.y - 76 - 32 * s + 24, s, s, { col: [1, 0.7, 0.3, 0.55], lit: 0, noSnap: true });
    }
    if (G.crownPos && G.state !== 'over') {
      const s = 0.5 + Math.sin(t * 5) * 0.04;
      R.sprite(atlas.set, rects.glow, G.crownPos[0] - 32 * s, G.crownPos[1] - 14 - 32 * s, s, s, { col: [1, 0.85, 0.4, 0.45], lit: 0, noSnap: true });
    }
    EV.emit('drawAdd', t, cam);
    R.setBlend('alpha');
    // primeiro plano desfocado
    R.flush();
    R.drawMotes(m, 3 - Math.min(qualityIdx, 3)); // esporos flutuantes (menos camadas em qualidade baixa)
    R.drawLayer(bg.fore, 1.45, bg.tile, 0, bg.h, m, { dark: mul(m.fDark, 0.18), light: mul(m.fDark, 0.55), haze: 0, alpha: 0.96 });

    const bolt = (RC.lightning || 0) * fk, hitFl = G.flash * fk;
    const fx = { flash: Math.max(hitFl, bolt), flashCol: bolt > hitFl ? [0.72, 0.8, 1] : G.hearts <= 1 ? [1, 0.2, 0.2] : [1, 0.9, 0.8], aberr: G.aberr * fk, aberrK: fk, fade: G.fade, satMul: G.state === 'over' ? 0.45 : 1 };
    R.post(m, fx);
  }

  function drawShafts(t, cam) {
    const m = G.mood; if (m.rays < 0.5) return;
    R.setBlend('add');
    const dirSign = m.sunPos[0] > 0.5 ? -1 : 1;
    const par = 0.24;
    for (let i = 0; i < 9; i++) {
      const base = i * 420 + ((i * 97) % 130);
      let x = base - (cam * par) % 3780;
      x = ((x % 3780) + 3780) % 3780 - 300;
      const w = 90 + (i * 53) % 80;
      const a = (0.045 + 0.03 * Math.sin(t * 0.4 + i * 1.7)) * m.rays;
      R.sprite(atlas.set, rects.shaft, x, -20, w / 64, 640 / 256, { col: [m.rayCol[0], m.rayCol[1], m.rayCol[2], a], lit: 0, noSnap: true, shear: dirSign * 170 });
    }
    R.setBlend('alpha');
  }


  RC.view = { render, updateParticles, drawDebug, DEBUG };
})();
