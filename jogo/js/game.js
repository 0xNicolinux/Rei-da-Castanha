/* Rei da Castanha — núcleo do jogo: estados, física, inimigos, câmera, render e UI. */
(function () {
  'use strict';
  const RC = window.RC, LG = RC.LevelGen, PH = RC.PHYS;      // LG: fases feitas à mão (js/levels.js)
  const { clamp, lerp } = RC;
  const T = LG.T, WW = 960, WH = 540, S = 2;
  const EV = RC.events;                 // S = tamanho do texel em unidades
  const $ = (id) => document.getElementById(id);
  const q = new URLSearchParams(location.search);

  /* ------------------------------------------------------------ estado global */
  const G = {
    state: 'boot', seed: 0, stage: 0, hearts: 3, maxHearts: 5, totalNuts: 0, totalKills: 0,
    time: 0, camX: 0, camTarget: 0, lookX: 70, shake: 0, flash: 0, aberr: 0, fade: 0, fadeTarget: 1, hitstop: 0, kickX: 0, kickY: 0, slow: 0, slowK: 1,
    lv: null, mood: null, res: null, nuts: [], enemies: [], decor: [], parts: [], flies: [], cps: [],
    collected: 0, kills: 0, levelTime: 0, nutsForHeart: 0, toastT: 0, mouseX: 0.5, lastCp: null, goalWarn: 0
  };
  const player = {
    x: 0, y: 0, vx: 0, vy: 0, w: PH.W, h: PH.H, grounded: false, facing: 1, coyote: 0, buf: 0, jumpHeld: false,
    invuln: 0, hurtT: 0, sx: 1, sy: 1, animT: 0, jumping: false, landT: 0, dead: false, finishing: false,
    idleT: 0, atk: 0, atkCd: 0, atkBuf: 0, atkId: 0, combo: 0, lastAtkT: -9, lastBeat: -1,
    gliding: false, glideT: 0, pound: 0, poundHang: 0, chain: 0, prevJump: false, prevDown: false,
    dash: 0, dashDur: 0.4, dashV0: 0, spin: 0, dashCd: 0, airDash: true, prevDash: false, dashId: 0, airJump: true, flipT: 0, prevL: false, prevR: false, tapDir: 0, tapT: -9, vine: null, rope: null, swim: false, regrab: 0, swimCd: 0
  };
  // valores de ajuste das ações do Rei: js/config.js
  const { DASH, DJUMP, ATK, GLIDE, POUND, AI } = RC.TUNING;
  const smooth = RC.smoothClamped;
  let R = null, atlas = null, rects = null, bg = null, soundOn = true, qualityIdx = 0;   // R/atlas/bg nascem no boot
  const keys = new Set();
  const { QUALITY } = RC.TUNING;

  const ui = {
    hud: $('hud'), nuts: $('hud-nuts'), need: $('hud-need'), hearts: $('hud-hearts'), prog: $('hud-prog'), progBar: $('hud-prog-fill'),
    title: $('title'), card: $('stage-card'), cardName: $('stage-name'), cardNum: $('stage-num'), pause: $('pause'), done: $('done'),
    over: $('over'), win: $('win'), toast: $('toast'), loading: $('loading')
  };

  /* ---------------------------------------------------------------- áudio */
  // motor procedural em js/audio.js (RC.audio); aqui só a ponte com o estado do jogo
  const AU = RC.audio;
  function sfx(name, vol, rate) { if (AU) AU.sfx(name, vol, rate); }
  const jingle = (name) => { if (AU) AU.sfx(name); };
  function syncMusic() {
    if (!AU) return;
    const st = G.state;
    AU.setEnabled(soundOn);
    const key = st === 'title' || st === 'loading' && !G.lv ? 'title' : (st === 'playing' || st === 'paused') && G.lv ? G.lv.mood : null;
    AU.setScene(key, st === 'paused');
  }
  // intensidade adaptativa: velocidade do jogador e inimigos por perto ligam a camada de ação
  setInterval(() => {
    if (!AU || G.state !== 'playing') { if (AU) AU.setIntensity(0); return; }
    let near = 0;
    for (const e of G.enemies) if (!e.dead && Math.abs(e.x - player.x) < 380 && Math.abs(e.y - player.y) < 260) near++;
    const run = Math.min(1, Math.max(0, (Math.abs(player.vx) / PH.RUN - 0.55) / 0.45));
    AU.setIntensity(Math.max(run * 0.85, near ? 0.6 + Math.min(0.4, near * 0.15) : 0));
  }, 120);

  /* ---------------------------------------------------------------- utilitários de UI */
  function toast(msg, ms) {
    if (G.state !== 'playing' && G.state !== 'finished') return;       // toasts de jogo não aparecem em menus
    ui.toast.textContent = msg; ui.toast.classList.add('show'); G.toastT = (ms || 1800) / 1000;
  }
  /* Telas com botões. Só a de cima recebe foco; o resto (e o HUD) fica inerte enquanto ela está aberta. */
  const SCREENS = [ui.title, ui.pause, ui.done, ui.over, ui.win];
  const topScreen = () => SCREENS.find((e) => e.classList.contains('visible')) || null;
  function syncFocus() {
    const top = topScreen();
    SCREENS.forEach((e) => { e.inert = e !== top; });
    ui.hud.inert = !!top || !ui.hud.classList.contains('visible');
    const a = document.activeElement;
    if (top) { if (!top.contains(a)) (top.querySelector('.btn.primary') || top.querySelector('button')).focus({ preventScroll: true }); }
    else if (a && a !== document.body) a.blur();                 // jogando: Espaço pula, não aperta botão
  }
  function moveFocus(step, buttonsOnly) {
    const top = topScreen(); if (!top) return;
    const list = [...top.querySelectorAll(buttonsOnly ? 'button' : 'button, input')].filter((b) => !b.disabled && !b.closest('[hidden]'));
    if (!list.length) return;
    const i = list.indexOf(document.activeElement);
    list[i < 0 ? 0 : (i + step + list.length) % list.length].focus({ preventScroll: true });
  }
  function show(el, on) { el.classList.toggle('visible', !!on); syncFocus(); }
  function showHud(on) { ui.hud.classList.toggle('visible', on); syncFocus(); }
  function hideAll() { [ui.title, ui.card, ui.pause, ui.done, ui.over, ui.win].forEach((e) => show(e, false)); }
  function renderHearts() {
    let h = '';
    for (let i = 0; i < G.maxHearts; i++) h += `<i class="heart ${i < G.hearts ? 'on' : ''} ${i >= 3 ? 'bonus' : ''}"></i>`;
    ui.hearts.innerHTML = h;
  }
  function renderNuts() {
    const lv = G.lv; if (!lv) return;
    ui.nuts.textContent = String(G.collected).padStart(2, '0');
    ui.need.textContent = `/${lv.required}${G.collected >= lv.required ? ' ✓' : ''}`;
    ui.need.classList.toggle('ok', G.collected >= lv.required);
  }

  /* ---------------------------------------------------------------- nível */
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

  async function loadStage(stage) {
    ui.loading.classList.add('visible');
    await nextFrame(); await nextFrame();
    if (G.res) { G.res.chunks.forEach((c) => R.freeSet(c.set)); R.freeSet(G.res.branches.set); }
    const lv = LG.build(stage);
    const mood = RC.MOODS[lv.mood];
    const chunks = RC.paintTerrain(R, lv, mood);
    const branches = RC.paintBranches(R, lv, mood);
    G.res = { chunks, branches };
    G.lv = lv; G.mood = mood; G.stage = stage;
    buildRuntime(lv);
    EV.emit('stageLoaded', lv);
    ui.loading.classList.remove('visible');
  }

  function groundTop(c) {
    const lv = G.lv;
    if (c < 0 || c >= lv.cols) return -1e9;
    const g = lv.ground[c];
    return g < 0 ? 1e9 : g * T;
  }
  /* y da superfície mais próxima abaixo de (x, y) */
  function surfaceBelow(x, y) {
    const lv = G.lv;
    let best = groundTop(Math.floor(x / T));
    if (best > 1e8) best = 1e9;
    for (const p of lv.platforms) if (!p.off && x > p.x && x < p.x + p.w && p.y >= y - 2 && p.y < best) best = p.y;
    return best;
  }

  function buildRuntime(lv) {
    const rnd = RC.mulberry32(lv.genSeed * 3 + 99);
    G.nuts = lv.nuts.map((n, i) => ({ x: n.x, y: n.y, golden: n.golden, secret: n.secret, taken: false, ph: i * 0.9, mag: false }));
    G.enemies = lv.enemies.map((e, i) => makeEnemy(e, i));
    G.cps = lv.checkpoints.map((c) => ({ x: c.x, y: c.y, on: false, pulse: 0 }));
    G.parts = []; G.collected = 0; G.kills = 0; G.hurts = 0; G.assistUsed = false; G.levelTime = 0; G.nutsForHeart = 0; G.lastCp = null; G.goalWarn = 0;
    // decoração (js/decor.js pode substituir a distribuição inteira com RC.placeDecor)
    const d = [];
    const M = lv.mood, tuftN = 6;
    for (let c = 0; c < lv.cols; c++) {
      const row = lv.ground[c]; if (row < 0) continue;
      const y = row * T;
      for (let k = 0; k < 2; k++) {
        const r0 = rnd();
        if (r0 < 0.62) d.push({ kind: 'tuft', name: `tuft_${M}_${Math.floor(rnd() * tuftN)}`, x: c * T + rnd() * T, y: y + 1, ph: rnd() * 6.28, z: rnd() < 0.5 ? 0 : 1 });
      }
      if (rnd() < 0.07) d.push({ kind: 'flower', name: `flower_${Math.floor(rnd() * 4)}`, x: c * T + rnd() * T, y: y + 1, ph: rnd() * 6, z: 0 });
      if (rnd() < 0.045 && c > 8) d.push({ kind: 'mush', name: `mush_${M >= 3 ? 1 + Math.floor(rnd() * 2) : Math.floor(rnd() * 3) === 2 ? 2 : 0}`, x: c * T + rnd() * T, y: y + 2, ph: 0, z: 0, glow: M >= 3 });
      if (rnd() < 0.09) d.push({ kind: 'twig', name: `sprout_${Math.floor(rnd() * 3)}`, x: c * T + 12, y: y + 2, ph: rnd() * 6, z: 0, flip: rnd() < 0.5 ? -1 : 1 });
    }
    for (const p of lv.platforms) {
      const n = Math.floor(p.w / 22);
      for (let k = 0; k < n; k++) if (rnd() < 0.6) d.push({ kind: 'tuft', name: `tuft_${M}_${Math.floor(rnd() * tuftN)}`, x: p.x + 6 + rnd() * (p.w - 12), y: p.y + 4, ph: rnd() * 6, z: 1 });
      if (rnd() < 0.5) d.push({ kind: 'twig', name: `sprout_${Math.floor(rnd() * 3)}`, x: p.x + 15 + (p.w - 30) * rnd(), y: p.y + 3, ph: rnd() * 6, z: 0, flip: rnd() < 0.5 ? -1 : 1 });
    }
    G.decor = RC.placeDecor ? RC.placeDecor(lv, rnd, d) : d;
    // vaga-lumes
    const nf = Math.round(RC.MOODS[lv.mood].fireflies * 34);
    G.flies = Array.from({ length: nf }, () => ({ x: rnd() * 1300, y: 130 + rnd() * 300, ph: rnd() * 6.28, sp: 0.4 + rnd() * 0.8, r: 10 + rnd() * 14 }));
    // posição inicial
    spawnPlayer(lv.start.x, lv.start.y);
    G.camX = G.camTarget = clamp(player.x - WW * 0.35, 0, lv.width - WW);
    renderNuts(); renderHearts();
  }

  function spawnPlayer(x, groundY) {
    player.x = x; player.y = groundY - player.h - 1; player.vx = player.vy = 0; player.grounded = false; player.facing = 1;
    player.invuln = 1.2; player.hurtT = 0; player.coyote = 0; player.buf = 0; player.sx = player.sy = 1; player.jumping = false;
    player.dead = false; player.finishing = false; player.rollBuf = 0; player.stompT = 0; G.lookX = 70;
    player.idleT = 0; player.atk = 0; player.atkCd = 0; player.atkBuf = 0; player.combo = 0;
    player.gliding = false; player.glideT = GLIDE.MAX; player.pound = 0; player.poundHang = 0; player.chain = 0;
    player.dash = 0; player.dashCd = 0; player.airDash = true; player.airJump = true; player.flipT = 0; player.vine = null; player.rope = null; player.swim = false; player.regrab = 0;
  }

  /* ---------------------------------------------------------------- inimigos */
  const ENEMY = {
    ant: { w: 46, h: 36, hp: 1, frames: 8, anchor: [18, 30] },
    hopper: { w: 44, h: 46, hp: 1, frames: 4, anchor: [25, 32] },
    gator: { w: 54, h: 62, hp: 2, frames: 4, anchor: [24, 46] }
  };
  function makeEnemy(e, i) {
    const def = ENEMY[e.type];
    const cx = (e.left + e.right) / 2;
    const o = { ...e, type: e.type, def, x: cx - def.w / 2, y: e.y - def.h, w: def.w, h: def.h, left: e.left, right: e.right, floorY: e.y,
      dir: i % 2 ? -1 : 1, speed: e.speed, hp: def.hp, vy: 0, hopT: 1 + (i % 4) * 0.5, air: false, dead: false, deadT: 0, stun: 0, anim: i * 0.37 };
    if (def.init) def.init(o, API);                       // tipos novos (registrados em ENEMY por módulos) preparam seu estado aqui
    return o;
  }
  function updateEnemy(e, dt) {
    if (e.hitFlash > 0) e.hitFlash -= dt;
    if (e.squash > 0) e.squash *= Math.exp(-dt * 14);
    if (e.dead) { e.deadT += dt; return; }
    e.anim += dt;
    // rede de segurança: um NaN em x/y (patrulha mal formada, divisão por zero) deixaria o bicho invisível e sem colisão para sempre
    if (!(e.x === e.x) || !(e.y === e.y)) { e.x = (e.left + e.right) / 2 - e.w / 2; e.y = e.floorY - e.h; e.vy = 0; e.air = false; e.kb = 0; }
    if (e.def.update && e.stun <= 0) { e.def.update(e, dt, API); return; }
    if (e.stun > 0) {
      e.stun -= dt;
      if (e.kb) {                                           // empurrão do golpe, preso à área de patrulha
        e.x = clamp(e.x + e.kb * dt, e.left - e.w / 2, e.right - e.w / 2);
        e.kb *= Math.exp(-dt * 9); if (Math.abs(e.kb) < 5) e.kb = 0;
      }
      if (e.air) { e.vy += 1500 * dt; e.y += e.vy * dt; if (e.y >= e.floorY - e.h) { e.y = e.floorY - e.h; e.air = false; e.vy = 0; } }
      return;
    }
    // percepção com aviso: patrulha → vê o Rei (mesma altura, perto, dentro da área) → "!" parado virado para ele
    // → ataque curto → descanso. Nunca sai da área de patrulha; o aviso dá tempo de reagir (diversão, não susto).
    const pcx = player.x + player.w / 2, ecx = e.x + e.w / 2, dx = pcx - ecx;
    const sees = !player.dead && !player.finishing && !G.dialogue && Math.abs(dx) < (e.type === 'hopper' ? 300 : 250)
      && Math.abs(player.y + player.h - e.floorY) < 70 && pcx > e.left - 60 && pcx < e.right + 60;
    e.st = e.st || 'patrol'; e.stT = (e.stT || 0) + dt; e.cd = Math.max(0, (e.cd || 0) - dt);
    if (e.st === 'patrol' && sees && e.cd <= 0) { e.st = 'warn'; e.stT = 0; e.dir = Math.sign(dx) || e.dir; }
    if (e.type === 'hopper') {
      if (e.st === 'warn') {
        if (e.stT > AI.WARN && !e.air) {                      // pulo mirado: cai perto de onde o Rei estava
          e.st = 'attack'; e.stT = 0; e.air = true; e.vy = -480; e.dir = Math.sign(dx) || e.dir;
          e.hopVx = clamp(dx / 0.62, -230, 230);
        }
      } else if (e.st === 'patrol') {
        e.hopT -= dt;
        if (!e.air && e.hopT <= 0) { e.air = true; e.vy = -430; e.hopT = 1.1 + Math.random() * 1.1; e.hopVx = e.dir * e.speed * 2.3; }
      }
      if (e.air) {
        e.vy += 1500 * dt; e.y += e.vy * dt; e.x += (e.hopVx !== undefined ? e.hopVx : e.dir * e.speed * 2.3) * dt;
        if (e.y >= e.floorY - e.h && e.vy > 0) {
          e.y = e.floorY - e.h; e.air = false; e.vy = 0;
          if (e.st === 'attack') { e.st = 'rest'; e.stT = 0; e.cd = AI.CD; dust(e.x + e.w / 2, e.floorY, 4); }
        }
      } else if (e.st === 'patrol') e.x += e.dir * e.speed * 0.45 * dt;
      if (e.st === 'rest' && e.stT > AI.REST) e.st = 'patrol';
    } else {
      if (e.st === 'warn') { if (e.stT > AI.WARN) { e.st = 'attack'; e.stT = 0; e.dir = Math.sign(dx) || e.dir; } }
      else if (e.st === 'attack') {                            // arrancada curta; para ao passar do Rei ou no fim do fôlego
        e.x += e.dir * e.speed * AI.CHARGE * dt;
        if (e.stT > AI.CHARGE_T || (e.dir > 0 ? ecx > pcx + 40 : ecx < pcx - 40)) { e.st = 'rest'; e.stT = 0; e.cd = AI.CD; }
      } else if (e.st === 'rest') { e.x += e.dir * e.speed * 0.3 * dt; if (e.stT > AI.REST) e.st = 'patrol'; }
      else e.x += e.dir * e.speed * dt;
    }
    const nx = e.x + e.w / 2;
    if (nx < e.left) { e.x = e.left - e.w / 2; e.dir = 1; if (e.st === 'attack' && !e.air) { e.st = 'rest'; e.stT = 0; e.cd = AI.CD; } }
    if (nx > e.right) { e.x = e.right - e.w / 2; e.dir = -1; if (e.st === 'attack' && !e.air) { e.st = 'rest'; e.stT = 0; e.cd = AI.CD; } }
  }

  /* ---------------------------------------------------------------- partículas */
  function emit(kind, x, y, o) {
    o = o || {};
    G.parts.push({ kind, x, y, vx: o.vx || 0, vy: o.vy || 0, g: o.g === undefined ? 0 : o.g, life: o.life || 0.6, max: o.life || 0.6,
      size: o.size || 1, rot: o.rot || 0, vr: o.vr || 0, col: o.col || [1, 1, 1], name: o.name, grow: o.grow || 0, drag: o.drag || 0 });
  }
  function burst(kind, x, y, n, speed, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = speed * (0.35 + Math.random() * 0.65);
      emit(kind, x, y, Object.assign({ vx: Math.cos(a) * s, vy: Math.sin(a) * s - speed * 0.25 }, o, { life: (o && o.life || 0.6) * (0.7 + Math.random() * 0.6) }));
    }
  }
  function dust(x, y, n) {
    for (let i = 0; i < n; i++) emit('dust', x + (Math.random() - 0.5) * 18, y, { vx: (Math.random() - 0.5) * 70, vy: -Math.random() * 40, life: 0.38 + Math.random() * 0.2, size: 1 + Math.random() * 1.2, g: -30 });
  }

  /* ---------------------------------------------------------------- física do jogador */
  function overlapsSolidX(nx) {
    const c0 = Math.floor(nx / T), c1 = Math.floor((nx + player.w - 0.01) / T);
    const bottom = player.y + player.h;
    for (let c = c0; c <= c1; c++) { const top = groundTop(c); if (top < bottom - 0.5) return { c, top }; }
    return null;
  }

  /* o Rei toca o chão (ou galho) em ~2 quadros de 60 Hz? */
  function nearLanding() {
    const feet = player.y + player.h, lim = feet + player.vy * (2 / 60) + 3;
    if (player.dropT > 0) return false;
    for (const x of [player.x + 4, player.x + player.w / 2, player.x + player.w - 4]) if (surfaceBelow(x, feet) <= lim) return true;
    return !!RC.props && RC.props.solids().some((b) => player.x + player.w > b.x0 + 2 && player.x < b.x1 - 2 && b.top >= feet - 2 && b.top <= lim);
  }

  function stepPlayer(dt) {
    const lv = G.lv;
    const left = keys.has('ArrowLeft') || keys.has('KeyA') || keys.has('PadLeft');
    const right = keys.has('ArrowRight') || keys.has('KeyD') || keys.has('PadRight');
    const upHeld = keys.has('ArrowUp') || keys.has('KeyW') || keys.has('PadUp');
    const onLine = !!(player.vine || player.rope);           // no cipó, ↑/W sobe em vez de pular
    const jumpHeld = keys.has('Space') || keys.has('PadJump') || (!onLine && (keys.has('ArrowUp') || keys.has('KeyW')));
    // ↓ desce (plataforma, cipó, água); S é a Pancada. No controle, ↓ faz as duas coisas conforme o lugar.
    const downHeld = keys.has('ArrowDown') || keys.has('PadDown');
    const slamHeld = keys.has('KeyS') || (keys.has('PadDown') && !player.grounded);
    const dashHeld = keys.has('ShiftLeft') || keys.has('ShiftRight') || keys.has('KeyL') || keys.has('PadDash');
    const jumpPress = jumpHeld && !player.prevJump, downPress = downHeld && !player.prevDown, dashPress = dashHeld && !player.prevDash, slamPress = slamHeld && !player.prevSlam;
    player.prevJump = jumpHeld; player.prevDown = downHeld; player.prevDash = dashHeld; player.prevSlam = slamHeld; player.dropT = (player.dropT || 0) - dt;
    let dir = (right ? 1 : 0) - (left ? 1 : 0);
    if (player.finishing) dir = 1;
    if (player.hurtT > 0) { player.hurtT -= dt; dir = 0; }
    player.regrab -= dt; player.dashCd -= dt; player.swimCd -= dt; player.flipT -= dt;

    // cipós e cordas (js/mechanics.js) assumem o controle enquanto o Rei está pendurado
    const inp = { dir, up: upHeld, down: downHeld, jumpPress, jumpHeld, dashPress };
    if (RC.mech && !player.finishing && player.hurtT <= 0 && RC.mech.control(player, dt, inp)) {
      player.gliding = false; player.pound = 0; player.dash = 0; player.airDash = true; player.airJump = true; player.glideT = GLIDE.MAX; player.chain = 0;
      player.coyote = 0; player.buf = 0; player.grounded = false; player.animT += dt; player.idleT = 0;
      if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
      const k = 1 - Math.exp(-dt * 16); player.sx += (1 - player.sx) * k; player.sy += (1 - player.sy) * k;
      if (player.y > WH + 70 && !player.dead) fall();
      return;
    }
    // água: o centro do Rei abaixo da superfície
    const surf = RC.mech ? RC.mech.waterAt(player.x + player.w / 2, player.y + player.h * 0.55) : null;
    const wasSwim = player.swim; player.swim = surf !== null;
    if (player.swim !== wasSwim) EV.emit(player.swim ? 'waterIn' : 'waterOut', player.x + player.w / 2, surf !== null ? surf : player.y + player.h);
    if (player.swim) { player.gliding = false; player.pound = 0; player.airDash = true; player.airJump = true; player.glideT = GLIDE.MAX; }

    // toque duplo em ← ou →: dispara a bola (funciona com teclado, controle, analógico de toque)
    let rollPress = dashPress || player.rollReq || player.rollBuf > 0; player.rollReq = false; player.rollBuf = (player.rollBuf || 0) - dt;
    const lNow = left && !right, rNow = right && !left;
    for (const [now, prev, d] of [[lNow, player.prevL, -1], [rNow, player.prevR, 1]]) {
      if (now && !prev) {
        if (player.tapDir === d && G.levelTime - player.tapT < DASH.TAP) { rollPress = true; player.tapDir = 0; } else { player.tapDir = d; player.tapT = G.levelTime; }
      }
    }
    player.prevL = lNow; player.prevR = rNow;
    // bola rolante (um toque no fim da recarga espera até 0,12 s)
    if (rollPress && player.dashCd > 0 && !(player.rollBuf > 0)) player.rollBuf = 0.12;
    if (rollPress && player.dashCd <= 0 && !player.dash && (player.grounded || player.airDash || player.swim) && !player.finishing && player.hurtT <= 0) {
      if (dir) player.facing = dir;
      player.rollBuf = 0;
      player.dash = player.dashDur = DASH.T * (player.swim ? 1.3 : 1); player.dashCd = DASH.CD; player.dashId++; if (!player.grounded) player.airDash = false;
      player.dashV0 = Math.max(0, player.vx * player.facing);
      player.gliding = false; player.pound = 0; player.jumping = false; player.sx = 1.12; player.sy = 0.9; player.flipT = 0;
      dust(player.x + player.w / 2, player.y + player.h, 6);
      sfx('dash', 0.32); EV.emit('dash', player.facing);
    }

    const grounded = player.grounded;
    const accel = (grounded ? PH.ACC_G : PH.ACC_A) * (player.swim ? 0.55 : 1);
    const maxV = PH.RUN * (player.finishing ? 0.7 : 1) * (player.swim ? 0.62 : 1);
    if (player.dash > 0) {
      player.dash -= dt;
      const top = DASH.V * (player.swim ? 0.6 : 1), el = player.dashDur - player.dash;
      let v = player.dash < DASH.OUT ? lerp(maxV, top, smooth(player.dash / DASH.OUT)) : lerp(player.dashV0, top, smooth(el / DASH.IN));
      player.vx = player.facing * v;
      if (player.dash <= 0) { player.dash = 0; player.vx = player.facing * maxV; player.sx = 0.95; player.sy = 1.05; }
    } else if (dir) {
      // virar rápido; acima da corrida (arremesso do cipó, arrancada) o embalo cai aos poucos em vez de cortar seco
      if (Math.sign(player.vx) !== dir && player.vx !== 0) player.vx += dir * accel * 1.5 * dt;
      else if (Math.abs(player.vx) < maxV) player.vx = Math.min(maxV, Math.abs(player.vx + dir * accel * dt)) * dir;
      if (player.atk <= 0) player.facing = dir;
      if (Math.abs(player.vx) > maxV) player.vx = Math.sign(player.vx) * Math.max(maxV, Math.abs(player.vx) - (grounded ? 1400 : 380) * dt);
    } else if (player.hurtT <= 0) {
      const f = (grounded ? PH.FRIC_G : PH.FRIC_A) * dt;
      player.vx = Math.abs(player.vx) <= f ? 0 : player.vx - Math.sign(player.vx) * f;
    }

    player.coyote = grounded ? PH.COYOTE : player.coyote - dt;
    player.buf -= dt;
    if (player.swim && player.buf > 0 && player.swimCd <= 0 && player.hurtT <= 0) {
      // perto da superfície: salto para fora; mais fundo: braçada
      const nearTop = player.y < surf + 2;
      player.vy = nearTop ? -PH.JUMP_V * 0.98 : -265; player.buf = 0; player.swimCd = nearTop ? 0.25 : 0.2; player.jumping = false;   // salto da água nunca é cortado
      player.sx = 0.85; player.sy = 1.2; sfx(nearTop ? 'jump' : 'stroke', 0.26); EV.emit('stroke', player.x + player.w / 2, player.y + player.h / 2);
    } else if (!player.swim && player.buf > 0 && player.coyote > 0 && player.hurtT <= 0 && !player.finishing) {
      player.groundJumpT = 0.1;                                 // este toque já foi o pulo do chão
      player.vy = -PH.JUMP_V; player.coyote = 0; player.buf = 0; player.grounded = false; player.jumping = true;
      player.sx = 0.8; player.sy = 1.25;
      dust(player.x + player.w / 2, player.y + player.h, 5);
      sfx('jump', 0.28);
    }
    if (!jumpHeld && player.jumping && player.vy < -PH.CUT_V) player.vy = -PH.CUT_V;
    if (player.vy >= 0) player.jumping = false;

    // Pancada do Rei: baixo no ar (não logo após decolar)
    if (jumpPress && player.dash > 0 && !player.grounded) player.dash = 0;     // pular cancela a bola no ar
    const canAct = !player.grounded && !player.swim && !player.dash && player.hurtT <= 0 && !player.finishing && !player.dead;
    // ↓ em cima de um galho ou jangada: atravessa para baixo (pontes ficam firmes, para ninguém cair num buraco sem querer)
    if (downPress && player.grounded && !player.dash && player.hurtT <= 0) {
      const feet = player.y + player.h;
      const on = lv.platforms.find((p) => !p.off && p.kind !== 'bridge' && player.x + player.w > p.x + 3 && player.x < p.x + p.w - 3 && Math.abs(p.y - feet) < 3);
      if (on) { player.dropT = 0.22; player.grounded = false; player.y += 3; player.vy = 60; player.coyote = 0; player.sx = 0.9; player.sy = 1.1; }
    }
    if (slamPress && canAct && !player.pound && player.y + player.h < surfaceBelow(player.x + player.w / 2, player.y + player.h) - 40) {
      player.pound = 1; player.poundHang = POUND.HANG; player.gliding = false; player.jumping = false;
      player.vx *= 0.2; player.vy = 0; player.sx = 0.8; player.sy = 1.2;
      sfx('swing', 0.34, 0.6);
    }
    // pulo duplo: o primeiro toque no ar dá um segundo pulo (com cambalhota); o próximo abre a planada
    let usedDJ = false;
    player.groundJumpT = (player.groundJumpT || 0) - dt;
    const landSoon = jumpPress && canAct && player.buf > 0 && player.vy > 0 && nearLanding();   // quase no chão: o toque fica no buffer e vira pulo do chão
    if (canAct && !landSoon && !player.pound && jumpPress && player.groundJumpT <= 0 && player.coyote <= 0 && player.airJump && !player.gliding) {
      player.airJump = false; usedDJ = true; player.buf = 0;
      player.vy = -PH.JUMP_V * DJUMP; player.jumping = true; player.flipT = 0.34; player.sx = 0.78; player.sy = 1.28;
      sfx('jump', 0.3, 1.35); EV.emit('doubleJump', player.x + player.w / 2, player.y + player.h);
      burst('dust', player.x + player.w / 2, player.y + player.h, 8, 150, { life: 0.4, size: 1.1 });
      for (let i = 0; i < 4; i++) emit('leaf', player.x + player.w / 2, player.y + player.h, { vx: (Math.random() - 0.5) * 180, vy: 40 + Math.random() * 60, g: 200, life: 0.7, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 10, name: 'leaf_' + (i % 3) });
    }
    // planar: novo toque em pular durante a queda (depois do pulo duplo)
    if (canAct && !landSoon && !usedDJ && !player.airJump && !player.pound && jumpPress && player.coyote <= 0 && player.glideT > 0 && player.vy > -120) {
      player.gliding = true; player.jumping = false;
      sfx('jump', 0.16, 1.7);
      for (let i = 0; i < 5; i++) emit('leaf', player.x + player.w / 2, player.y + 10, { vx: (Math.random() - 0.5) * 160, vy: -40 - Math.random() * 80, g: 220, life: 0.8, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 9, name: 'leaf_' + (i % 3) });
    }
    if (player.gliding && (!jumpHeld || player.glideT <= 0 || player.grounded || player.hurtT > 0)) player.gliding = false;

    if (player.dash > 0 && !player.swim) {
      // bola: no chão rola junto ao terreno; no ar quase não cai (plana na rolagem)
      player.vy = player.grounded ? 0 : Math.min(player.vy + PH.GRAV * 0.35 * dt, 160);
    } else if (player.dash > 0) {
      player.vy *= Math.exp(-dt * 6);
    } else if (player.swim && player.swimCd < 0.12 || player.swim && player.vy > -400) {
      // empuxo: o Rei boia com a cabeça para fora; segurar ↓ mergulha (castanhas e segredos no fundo)
      if (downHeld || keys.has('KeyS')) player.vy += 900 * dt;
      else player.vy += (player.y > surf - 12 ? -560 : 380) * dt;
      player.vy *= Math.exp(-dt * 3.2);
      player.vy = clamp(player.vy, -300, downHeld || keys.has('KeyS') ? 240 : 160);
    } else if (player.pound) {
      if (player.poundHang > 0) { player.poundHang -= dt; player.vy = 0; player.vx *= Math.exp(-dt * 20); }
      else player.vy = POUND.V;
      if (Math.random() < dt * 40) emit('spark', player.x + player.w / 2 + (Math.random() - 0.5) * 16, player.y + 6, { vx: 0, vy: -60, life: 0.25, col: [1, 0.85, 0.5], size: 0.5 });
    } else if (player.gliding) {
      player.glideT -= dt;
      player.vy = Math.min(player.vy + PH.GRAV * dt, GLIDE.FALL);
      player.sx += (1.12 - player.sx) * 0.3; player.sy += (0.9 - player.sy) * 0.3;
      if (Math.random() < dt * 9) emit('leaf', player.x + player.w / 2 - player.facing * 12, player.y + 18, { vx: -player.facing * 40, vy: 30, g: 60, life: 0.9, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 6, name: 'leaf_' + Math.floor(Math.random() * 3) });
    } else {
      let g = PH.GRAV * (player.vy > 0 ? PH.FALL_MULT : 1);
      if (Math.abs(player.vy) < 70 && jumpHeld && player.jumping) g *= 0.82;
      if (Math.abs(player.vy) < 38 && !player.grounded && !player.pound) g *= 0.6;          // suspensão no ápice do pulo
      player.vy = Math.min(player.vy + g * dt, PH.MAXFALL);
    }

    // eixo X
    let nx = player.x + player.vx * dt;
    nx = clamp(nx, 0, lv.width - player.w);
    // limite do caminhão enquanto faltam castanhas
    const goalWall = lv.goal.x + 18;
    const blockedByTruck = !player.finishing && G.collected < lv.required;
    if (blockedByTruck && nx + player.w > goalWall) { nx = goalWall - player.w; player.vx = 0; }
    // beirada: o bote do tabefe nunca leva o Rei para dentro de um buraco
    if (player.grounded && player.atk > 0) {
      const lead = player.vx > 0 ? nx + player.w : nx, gt = groundTop(Math.floor(lead / T));
      if (gt > player.y + player.h + 40 && !lv.platforms.some((p) => !p.off && lead > p.x && lead < p.x + p.w && Math.abs(p.y - (player.y + player.h)) < 4)) { nx = player.x; player.vx = 0; }
    }
    const hit = (() => { const old = player.x; player.x = nx; const h = overlapsSolidX(nx); player.x = old; return h; })();
    if (hit) {
      const stepH = player.y + player.h - hit.top;
      if (stepH <= 9) { player.y = hit.top - player.h; player.x = nx; }
      else { nx = player.vx > 0 ? hit.c * T - player.w : (hit.c + 1) * T; player.vx = 0; player.x = nx; }
    } else player.x = nx;

    // caixotes sólidos: empurram para fora pelos lados
    if (RC.props) for (const b of RC.props.solids()) {
      if (player.x + player.w > b.x0 && player.x < b.x1 && player.y + player.h > b.top + 3 && player.y < b.bottom) {
        const over = player.y + player.h - b.top;
        if (over <= 12 && player.vy >= -200) { player.y = b.top - player.h; if (player.vy > 0) player.vy = 0; continue; }   // correção de quina: sobe no caixote
        if (player.x + player.w / 2 < (b.x0 + b.x1) / 2) player.x = b.x0 - player.w; else player.x = b.x1;
        player.vx = 0;
      }
    }
    // eixo Y
    const prevBottom = player.y + player.h;
    player.y += player.vy * dt;
    const wasGrounded = player.grounded;
    player.grounded = false;
    if (player.vy >= 0) {
      const bottom = player.y + player.h;
      const c0 = Math.floor(player.x / T), c1 = Math.floor((player.x + player.w - 0.01) / T);
      let top = 1e9;
      for (let c = c0; c <= c1; c++) top = Math.min(top, groundTop(c));
      let land = null;
      if (bottom >= top && prevBottom <= top + 7) land = top;
      for (const p of lv.platforms) {
        if (player.dropT > 0 && p.kind !== 'bridge') continue;          // descendo pelo galho
        if (!p.off && player.x + player.w > p.x + 3 && player.x < p.x + p.w - 3 && prevBottom <= p.y + 5 && bottom >= p.y && (land === null || p.y < land)) {
          land = p.y;
          if (p.crumble && !(p.cT > 0)) { p.cT = 0.5; sfx('land', 0.15, 0.6); burst('dust', player.x + player.w / 2, p.y, 4, 70, { col: [0.5, 0.35, 0.2], life: 0.5 }); }
        }
      }
      if (RC.props) for (const b of RC.props.solids()) {
        if (player.x + player.w > b.x0 + 2 && player.x < b.x1 - 2 && prevBottom <= b.top + 6 && bottom >= b.top && (land === null || b.top < land)) land = b.top;
      }
      if (land !== null) {
        player.y = land - player.h;
        if (player.vy > 260) { player.sx = 1.25; player.sy = 0.78; dust(player.x + player.w / 2, land, 6); G.shake = Math.max(G.shake, player.vy > 600 ? 2.5 : 0); }
        player.vy = 0; player.grounded = true;
      }
    }
    // cabeçada por baixo em blocos (estilo Mario): bate a cabeça, para a subida e avisa o bloco
    if (player.vy < 0 && RC.props) {
      const prevTop = prevBottom - player.h, solids = RC.props.solids();
      const above = solids.filter((b) => player.x + player.w > b.x0 && player.x < b.x1 && prevTop >= b.bottom - 2 && player.y <= b.bottom);
      const ov = (b) => Math.min(player.x + player.w - b.x0, b.x1 - player.x);
      let b = above.find((s) => ov(s) > 9);
      if (!b && above.length) {
        // correção de quina: raspou a cabeça por até 9 px, desliza para fora do bloco em vez de bater
        const c = above[0], nx2 = player.x + player.w / 2 < (c.x0 + c.x1) / 2 ? c.x0 - player.w : c.x1;
        const free = nx2 >= 0 && nx2 <= lv.width - player.w && !overlapsSolidX(nx2) && !solids.some((s) => nx2 + player.w > s.x0 && nx2 < s.x1 && player.y + player.h > s.top && player.y < s.bottom);
        if (free) player.x = nx2; else b = above.find((s) => ov(s) > 4);
      }
      if (b) {
        player.y = b.bottom; player.vy = 60; player.jumping = false;
        EV.emit('headBump', b.ref, player);
      }
    }
    if (player.grounded && !wasGrounded) {
      player.landT = 0.12; sfx('land', 0.2);
      player.glideT = GLIDE.MAX; player.gliding = false; player.chain = 0; player.airDash = true; player.airJump = true;
      if (player.pound) poundImpact();
    }

    // squash & stretch retorna ao normal
    const k = 1 - Math.exp(-dt * 16);
    player.sx += (1 - player.sx) * k; player.sy += (1 - player.sy) * k;
    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    player.animT += dt;
    if (grounded && Math.abs(player.vx) > 150 && Math.random() < dt * 14) dust(player.x + player.w / 2 - player.facing * 8, player.y + player.h, 1);

    // golpe (J/X/K, X ou B no controle, botão Bater no toque)
    player.atkCd -= dt; player.atkBuf -= dt;
    if (player.atk > 0) player.atk -= dt;
    if (player.atkBuf > 0 && player.atkCd <= 0 && player.hurtT <= 0 && !player.finishing && !player.dead) {
      player.combo = G.time - player.lastAtkT < ATK.CHAIN ? (player.combo % 3) + 1 : 1; player.lastAtkT = G.time;
      player.atk = ATK.DUR; player.atkCd = ATK.CD; player.atkBuf = 0; player.atkId++;
      if (player.grounded) player.vx += player.facing * (player.combo === 3 ? 260 : 170);
      else if (player.vy > 0) player.vy *= 0.35;               // golpe no ar segura a queda um instante
      player.sx = 1.22; player.sy = 0.86;
      sfx('swing', 0.3);
    }
    // ócio: sem tecla, parado no chão -> dança
    const busy = dir || jumpHeld || !player.grounded || player.swim || Math.abs(player.vx) > 5 || player.atk > 0 || player.hurtT > 0;
    player.idleT = busy ? 0 : player.idleT + dt;

    if (player.y > WH + 70 && !player.dead) fall();
  }

  // onda de choque da Pancada: atordoa/derruba quem estiver perto no mesmo andar
  function poundImpact() {
    player.pound = 0;
    const cx = player.x + player.w / 2, fy = player.y + player.h;
    G.shake = Math.max(G.shake, 11); G.hitstop = 0.07; G.aberr = Math.max(G.aberr, 0.03); G.kickY += 10; rumble(30, 2);
    player.sx = 1.4; player.sy = 0.7;
    sfx('land', 0.5, 0.55); sfx('punch', 0.4, 0.6);
    burst('dust', cx, fy, 16, 260, { life: 0.6 });
    burst('spark', cx, fy - 4, 12, 320, { col: [1, 0.8, 0.45], life: 0.4, size: 0.7 });
    let hits = 0;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const ex = e.x + e.w / 2, d = Math.abs(ex - cx);
      if (d > POUND.R + e.w / 2 || Math.abs(e.y + e.h - fy) > 48) continue;
      hits++;
      e.hp -= e.boss ? 1 : 2;
      if (e.hp <= 0 && !e.boss) { killEnemy(e); continue; }
      e.stun = Math.max(e.stun, 0.9); e.kb = Math.sign(ex - cx || 1) * 380;
      if (!e.boss) { e.air = true; e.vy = -320; }
    }
    if (hits) feel(cx, fy - 20, 0, 1, 3, null);
    if (hits >= 2) toast(`Pancada do Rei! ${hits} de uma vez`, 1100);
    EV.emit('poundHits', hits);
    EV.emit('pound', cx, fy);
  }

  /* ---------------------------------------------------------------- game feel: todo golpe passa por aqui
     pow 1 = tabefe, 2 = golpe forte (fim do combo, bola, pisão), 3 = pancada / porrada no chefe.
     Congela o mundo um instante (hitstop), dá um tranco na câmera NA DIREÇÃO do golpe, pisca e amassa quem
     apanhou, solta faíscas para o lado do golpe, varia o som e vibra o celular / controle. */
  const FEEL = { stop: [0, 0.05, 0.08, 0.12], shake: [0, 3, 5.5, 9], kick: [0, 5, 9, 14], buzz: [0, 14, 26, 45] };
  function feel(x, y, dirX, dirY, pow, e) {
    pow = clamp(Math.round(pow), 1, 3);
    G.hitstop = Math.max(G.hitstop, FEEL.stop[pow]);
    G.shake = Math.max(G.shake, FEEL.shake[pow]);
    G.kickX += dirX * FEEL.kick[pow]; G.kickY += dirY * FEEL.kick[pow] * 0.6;
    if (e) { e.hitFlash = 0.07 + 0.02 * pow; e.squash = 0.16 + 0.07 * pow; }
    sfx('punch', 0.24 + 0.07 * pow, 0.94 + Math.random() * 0.14 - (pow - 1) * 0.1);
    if (pow >= 2) sfx('land', 0.14 + 0.08 * pow, 0.5 + Math.random() * 0.08);       // grave por baixo do estalo
    EV.emit('hit', x, y, dirX, pow, e);
    rumble(FEEL.buzz[pow], pow);
  }
  function rumble(ms, pow) {
    try {
      if (navigator.vibrate && matchMedia('(pointer:coarse)').matches) navigator.vibrate(ms);
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const gp of pads) if (gp && gp.vibrationActuator) gp.vibrationActuator.playEffect('dual-rumble', { duration: ms * 2, strongMagnitude: Math.min(1, 0.22 * pow), weakMagnitude: Math.min(1, 0.3 + 0.15 * pow) });
    } catch (err) { /* vibração é opcional */ }
  }

  function killEnemy(e) {
    if (e.def.guard && e.def.guard(e)) return;            // chefe com escudo / i-frames não morre
    const ex = e.x + e.w / 2, ey = e.y + e.h * 0.3;
    e.dead = true; G.kills++; G.totalKills++; sfx('kill', 0.36);
    EV.emit('enemyKilled', e, player.atk > 0 ? 'punch' : 'stomp');
    burst('spark', ex, ey, 14, 240, { col: [1, 0.85, 0.4], life: 0.5 });
    burst('dust', ex, ey + 4, 9, 150, { life: 0.7, size: 1.8, drag: 2.5 });   // fumaça
    burst('spark', ex, ey, 10, 380, { col: [1, 0.5, 0.2], life: 0.35, size: 0.9 });      // faíscas de explosão
    burst('leaf', ex, ey, 5, 260, { name: 'crate_piece_' + (1 + Math.floor(Math.random() * 3)), g: 900, vr: 14, life: 0.9 });                // estilhaços
    G.shake = Math.max(G.shake, 4); G.flash = Math.max(G.flash, 0.06);
    // inimigo derrotado solta uma castanha
    G.nuts.push({ x: ex, y: ey - 6, golden: false, taken: false, ph: 0, mag: true, vy: -220, drop: true });
  }
  function punchEnemy(e, f) {
    const fin = player.combo === 3;
    e.hp -= fin ? 2 : 1;
    const hx = f > 0 ? e.x + 6 : e.x + e.w - 6, hy = e.y + e.h * 0.45;
    burst('spark', hx, hy, fin ? 8 : 5, fin ? 300 : 210, { col: fin ? [1, 0.8, 0.4] : [1, 0.65, 0.3], life: 0.3, size: 0.55 });
    feel(hx, hy, f, 0, (fin ? 2 : 1) + (e.boss ? 1 : 0), e);
    player.vx -= f * (fin ? 140 : 70);                                              // o tapa empurra o Rei de volta: o golpe tem peso
    if (e.hp <= 0) { killEnemy(e); if (fin) { toast('Combo do Rei!', 900); G.slow = 0.22; G.slowK = 0.35; } return; }
    e.stun = 0.45; e.kb = f * (fin ? 520 : 330); e.dir = -f;
  }

  // bola rolante acerta: mesmo dano do tabefe, empurra e dá um quique curto no Rei
  function rollHit(e) {
    const f = player.facing, ex = e.x + e.w / 2, ey = e.y + e.h * 0.45;
    e.hp -= 1; feel(ex, ey, f, 0, 2 + (e.boss ? 1 : 0), e);
    burst('spark', ex, ey, 10, 280, { col: [1, 0.85, 0.45], life: 0.35, size: 0.7 });
    EV.emit('rollHit', e);
    if (e.hp <= 0) { killEnemy(e); return; }
    e.stun = 0.6; e.kb = f * 420; e.dir = -f;
  }
  function hurt(fromX, heavy) {
    if (player.invuln > 0 || player.dead || player.finishing || player.dash > 0) return;     // bola rolante: invulnerável
    G.hearts--; G.hurts++; renderHearts(); EV.emit('playerHurt');
    player.invuln = G.assist ? RC.TUNING.ASSIST_INVULN : 1.7; player.hurtT = 0.38;
    player.vine = null; player.rope = null; player.regrab = 0.5; player.pound = 0; player.poundHang = 0; player.rollBuf = 0;
    player.vx = (player.x + player.w / 2 < fromX ? -1 : 1) * 250; player.vy = -380; player.grounded = false; player.jumping = false;
    G.shake = 9; G.flash = 0.35; G.aberr = 0.05; G.hitstop = 0.09;
    G.kickX += (player.x + player.w / 2 < fromX ? -1 : 1) * 10; rumble(70, 3);
    burst('spark', player.x + player.w / 2, player.y + 14, 12, 260, { col: [1, 0.6, 0.3], life: 0.5, size: 1 });
    sfx('hurt', 0.36);
    if (G.hearts <= 0) gameOver();
  }

  function fall() {
    if (!G.assist) G.hearts--;                                // Modo Majestade: buraco devolve ao lampião sem tirar coração
    G.hurts++; renderHearts();
    G.shake = 8; G.flash = 0.3; sfx('hurt', 0.34);
    if (G.hearts <= 0) { gameOver(); return; }
    const cp = G.lastCp;
    const x = cp ? cp.x - 24 : G.lv.start.x;
    const gy = cp ? cp.y : G.lv.start.y;
    spawnPlayer(x, gy); player.invuln = 2.0;
    G.camTarget = clamp(player.x - WW * 0.35, 0, G.lv.width - WW);
    toast(cp ? 'De volta ao último lampião' : 'De volta ao início', 1500);
  }

  /* ---------------------------------------------------------------- loop de jogo */
  function updateWorld(dt) {
    if (G.dialogue) return;               // diálogo de missão aberto: mundo congelado
    const lv = G.lv;
    G.levelTime += dt;
    if (G.assist) G.assistUsed = true;
    stepPlayer(dt);
    const pcx = player.x + player.w / 2, pcy = player.y + player.h / 2;

    // golpe: cada inimigo leva no máximo um acerto por golpe
    const atkEl = ATK.DUR - player.atk;
    if (player.atk > 0 && atkEl >= ATK.ON && atkEl <= ATK.OFF) {
      const f = player.facing, hx = f > 0 ? player.x + player.w - 8 : player.x - ATK.REACH + 8, hy = player.y - 10, hh = player.h + 18;
      for (const e of G.enemies) {
        if (e.dead || e.hitBy === player.atkId) continue;
        if (hx < e.x + e.w && hx + ATK.REACH > e.x && hy < e.y + e.h && hy + hh > e.y) { e.hitBy = player.atkId; punchEnemy(e, f); }
      }
    }

    for (let i = G.enemies.length - 1; i >= 0; i--) { const e = G.enemies[i]; if (e.dead && e.deadT > 2.4 && e.type !== 'ladrao') G.enemies.splice(i, 1); }   // corpos já invisíveis saem da lista
    const vy0 = player.vy;                // vy de antes dos pisões: o quique no 1º inimigo não transforma o 2º em dano
    player.stompT = (player.stompT || 0) - dt;
    for (const e of G.enemies) {
      updateEnemy(e, dt);
      if (e.dead || e.stun > 0 || player.dead) continue;
      if (player.dash > 0 && e.hitBy !== 'r' + player.dashId && player.x - 6 < e.x + e.w && player.x + player.w + 6 > e.x && player.y < e.y + e.h && player.y + player.h > e.y) {
        e.hitBy = 'r' + player.dashId; rollHit(e); continue;
      }
      if (player.x < e.x + e.w && player.x + player.w > e.x && player.y < e.y + e.h && player.y + player.h > e.y) {
        if (player.dash > 0) continue;
        if (e.harmless && !(vy0 > 60 && player.y + player.h < e.y + e.h * 0.62 + 8)) continue;   // chefe parado/carregando: encostar não dói
        const stomp = vy0 > 60 && player.y + player.h < e.y + e.h * 0.62 + 8;
        if (stomp) {
          e.hp -= player.pound ? 2 : 1;
          if (player.pound) { player.pound = 0; G.shake = Math.max(G.shake, 7); }
          player.chain++; player.glideT = GLIDE.MAX; player.airDash = true; player.airJump = true;
          if (player.chain >= 2) {
            toast(`Pisão em cadeia x${player.chain}`, 900); sfx('chime', 0.3, 1 + player.chain * 0.12);
            for (let k = 1; k < player.chain && k < 4; k++) G.nuts.push({ x: e.x + e.w / 2 + (k - 2) * 12, y: e.y, golden: player.chain >= 4 && k === 1, taken: false, ph: k, mag: true, vy: -260 - k * 30, drop: true });
          }
          player.vy = -(keys.has('Space') || keys.has('KeyW') || keys.has('ArrowUp') || keys.has('PadJump') ? PH.STOMP_V * 1.15 : PH.STOMP_V); player.jumping = false; player.stompT = 0.1;   // quique inteiro: não passa pelo corte do pulo
          player.sx = 0.85; player.sy = 1.2;
          const ex = e.x + e.w / 2, ey = e.y + e.h * 0.3;
          feel(ex, e.y + 4, 0, 1, (player.chain >= 3 ? 2 : 1) + (e.boss ? 1 : 0), e);
          if (e.hp <= 0) killEnemy(e);
          else { e.stun = 0.5; e.dir *= -1; sfx('stomp', 0.2, 1.4); burst('spark', ex, ey, 8, 160, { col: [1, 1, 0.8], life: 0.35 }); }
          G.shake = Math.max(G.shake, 3);
        } else if (player.stompT <= 0) hurt(e.x + e.w / 2);
      }
    }

    // castanhas (com ímã)
    for (const n of G.nuts) {
      if (n.taken) continue;
      if (n.drop) { n.vy += 900 * dt; n.y += n.vy * dt; const sb = surfaceBelow(n.x, n.y - 10); if (n.y > sb - 14 && n.vy > 0) { n.y = sb - 14; n.vy = 0; n.drop = false; } }
      const dx = pcx - n.x, dy = pcy - n.y, d = Math.hypot(dx, dy);
      if (d < 80 || n.mag) { n.mag = true; const sp = 240 + (1 - Math.min(d, 80) / 80) * 360; const k = Math.min(1, (sp * dt) / Math.max(d, 1)); if (d < 80) { n.x += dx * k; n.y += dy * k; } }
      if (d < 24) {
        n.taken = true; G.collected += n.golden ? 3 : 1; G.totalNuts += n.golden ? 3 : 1; G.nutsForHeart += n.golden ? 3 : 1;
        burst('spark', n.x, n.y, n.golden ? 16 : 7, n.golden ? 280 : 170, { col: n.golden ? [1, 0.9, 0.35] : [1, 0.75, 0.3], life: 0.5 });
        sfx(n.golden ? 'gold' : 'item', 0.28, n.golden ? 0.8 : 1 + Math.random() * 0.2);
        renderNuts(); EV.emit('nutTaken', n);
        if (G.nutsForHeart >= 25 && G.hearts < G.maxHearts) { G.nutsForHeart -= 25; G.hearts++; renderHearts(); toast('Mais um coração!', 1400); jingle('heart'); }
      }
    }

    // checkpoints
    for (const c of G.cps) {
      c.pulse += dt;
      if (!c.on && player.x + player.w > c.x - 6) {
        c.on = true; G.lastCp = c; EV.emit('checkpoint', c); toast('Lampião aceso: se cair, você volta daqui', 1700); jingle('checkpoint');
        burst('spark', c.x, c.y - 36, 14, 150, { col: [1, 0.8, 0.4], life: 0.7 });
      }
    }

    // chegada
    const door = lv.goal.x + 8;
    if (!player.finishing && player.x + player.w > door) {
      const why = G.finishBlock ? G.finishBlock() : null;
      if (G.collected >= lv.required && !why) startFinish();
      else if (why && G.collected >= lv.required) { G.goalWarn -= dt; if (G.goalWarn <= 0) { G.goalWarn = 3; toast(why, 2200); jingle('deny'); } }
    }
    if (!player.finishing && G.collected < lv.required && player.x + player.w > lv.goal.x - 130) {
      G.goalWarn -= dt;
      if (G.goalWarn <= 0) { G.goalWarn = 3; toast(`Faltam ${lv.required - G.collected} castanhas para abrir o caminhão`, 2200); jingle('deny'); }
    }
    if (player.finishing && player.x + player.w / 2 > lv.goal.x + 56) finishStage();
    EV.emit('update', dt);

    // câmera
    G.lookX += (player.facing * 70 - G.lookX) * (1 - Math.exp(-dt * 3.5));
    const look = G.lookX + clamp(player.vx * 0.16, -40, 40);
    G.camTarget = clamp(pcx - WW * 0.42 + look, 0, lv.width - WW);
    if (G.camLock != null) G.camTarget = G.camLock;
    G.camX += (G.camTarget - G.camX) * (1 - Math.exp(-dt * 6.5));
    G.camX = clamp(G.camX, 0, lv.width - WW);

    // progresso HUD
    // só escreve no DOM quando o valor visível muda (0,1%): estilo mexido todo quadro força recálculo de layout
    const pct = Math.round(clamp(pcx / lv.goal.x, 0, 1) * 1000) / 1000;
    if (pct !== progShown) { progShown = pct; ui.progBar.style.width = `${pct * 100}%`; ui.prog.style.setProperty('--p', pct); }
  }

  let progShown = -1;                       // último progresso escrito na barra do HUD

  function startFinish() {
    EV.emit('finish', G.stage);
    player.finishing = true; player.invuln = 99; G.fadeTarget = 1;
    if (AU) AU.sting('fanfare'); if (RC.hud && RC.hud.banner) RC.hud.banner('FASE CONCLUÍDA!', 'o caminhão é todo seu'); else toast('Caminhão liberado!', 1200);
    burst('spark', G.lv.goal.x + 60, G.lv.goal.y - 60, 48, 380, { col: [1, 0.85, 0.4], life: 0.9 });
  }
  /* Timers do fluxo de telas: todos passam por aqui para serem cancelados ao trocar de fase/voltar ao título
     (senão a tela de "fim de fase", o cartão ou a dica de uma partida antiga aparecem por cima da nova). */
  const flowTimers = new Set();
  function flowLater(fn, ms) {
    const id = setTimeout(() => { flowTimers.delete(id); fn(); }, ms);
    flowTimers.add(id);
    return id;
  }
  /** Cancela os timers pendentes do fluxo de telas (fim de fase, game over, cartão de fase, dica). */
  function clearFlowTimers() { flowTimers.forEach(clearTimeout); flowTimers.clear(); }

  function finishStage() {
    if (G.state !== 'playing') return;
    G.state = 'finished'; G.fadeTarget = 0.0; syncMusic();
    flowLater(function results() {
      if (G.state !== 'finished') return;
      if (G.holdResults) { flowLater(results, 200); return; }   // o epílogo termina antes da tela de resultados
      const lv = G.lv, last = G.stage >= 4;
      const pct = G.collected / Math.max(1, lv.total);
      const stars = pct >= 0.9 ? 3 : pct >= 0.65 ? 2 : 1;
      const secs = Math.round(G.levelTime), tm = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
      $('done-title').textContent = last ? 'A despensa está salva' : 'Fase concluída';
      $('done-stars').innerHTML = [1, 2, 3].map((i) => `<i class="star ${i <= stars ? 'on' : ''}"></i>`).join('');
      $('done-stats').innerHTML = `<div><b>${G.collected}</b><span>de ${lv.total} castanhas</span></div><div><b>${G.kills}</b><span>inimigos pisados</span></div><div><b>${tm}</b><span>tempo</span></div>`;
      $('done-next').textContent = last ? 'Ver o final' : 'Próxima fase';
      // recordes por semente+fase (só no navegador de quem joga)
      const notes = [];
      if (!G.hurts) notes.push('Sem levar dano!');
      try {
        const key = 'rc-records', all = JSON.parse(localStorage.getItem(key) || '{}'), id = `fase${G.stage}`, old = all[id];
        // o recorde de tempo é anunciado por replay.js; no Modo Majestade a fase é gravada (libera a seguinte) sem tempo
        if (old && stars > old.stars && !G.assistUsed) notes.push('Novo recorde de estrelas!');
        const oldT = old && old.time >= 0 ? old.time : undefined;
        all[id] = { stars: Math.max(stars, old ? old.stars : 0), time: G.assistUsed ? oldT : Math.min(secs, oldT === undefined ? secs : oldT) };
        localStorage.setItem(key, JSON.stringify(all));
      } catch (e) { /* armazenamento bloqueado: segue sem recorde */ }
      $('done-rec').textContent = notes.join(' · ');
      show(ui.done, true); G.state = 'done';
    }, 700);
  }
  function gameOver() {
    player.dead = true; G.state = 'over'; G.fadeTarget = 0.35; syncMusic(); if (AU) AU.sting('over');
    flowLater(() => { if (G.state === 'over') show(ui.over, true); }, 650);
  }

  /* ---------------------------------------------------------------- controle de fluxo */
  async function beginRun(stage) {
    if (flowBusy) return;
    G.hearts = 3; G.totalNuts = 0; G.totalKills = 0;
    EV.emit('runStart');
    await startStage(stage || 0);
  }
  let totalsSnap = null;                    // totais no início da fase: repetir após game over não conta duas vezes
  let flowBusy = false;                     // há um carregamento de fase em andamento (duplo clique não pode iniciar dois)
  async function startStage(stage) {
    if (flowBusy) return;
    if ((G.state === 'over' || G.state === 'paused') && totalsSnap && totalsSnap.stage === stage) { G.totalNuts = totalsSnap.nuts; G.totalKills = totalsSnap.kills; }
    else totalsSnap = { stage, nuts: G.totalNuts, kills: G.totalKills };
    flowBusy = true; clearFlowTimers();
    try {
      hideAll(); G.state = 'loading'; G.fadeTarget = 0;
      await loadStage(stage);
    } finally { flowBusy = false; }
    showHud(true);
    ui.cardNum.textContent = `Fase ${stage + 1} de 5`; ui.cardName.textContent = G.lv.name;
    show(ui.card, true);
    G.fade = 0; G.fadeTarget = 1; G.state = 'playing'; syncMusic();
    EV.emit('stageStart', stage);
    flowLater(() => show(ui.card, false), 1300);   // a abertura da missão (missions.js) entra logo depois
  }
  function togglePause() {
    if (G.state === 'playing') { G.state = 'paused'; show(ui.pause, true); syncMusic(); }
    else if (G.state === 'paused') { G.state = 'playing'; show(ui.pause, false); syncMusic(); }
  }
  function placeTitlePlayer() { const tx = 300; const ty = surfaceBelow(tx, 0); player.x = tx; player.grounded = true; player.y = ty - player.h; player.invuln = 0; player.vx = 0; player.vy = 0; }
  async function toTitle() {
    if (flowBusy) return;
    flowBusy = true; clearFlowTimers();
    try {
      hideAll(); showHud(false);
      await loadStage(0);
    } finally { flowBusy = false; }
    placeTitlePlayer();
    G.state = 'title'; G.fadeTarget = 1; show(ui.title, true); syncMusic();
  }

  /* ---------------------------------------------------------------- loop */
  let last = performance.now(), accFps = 0, nFps = 0;
  let idleTick = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    // o 1º timestamp do rAF pode ser anterior ao performance.now() de `last`: dt negativo inverteria a física por um quadro
    let dt = clamp((now - last) / 1000, 0, 0.05); last = now;
    // qualidade adaptativa
    accFps += dt; nFps++;
    if (accFps > 2.5) {
      const avg = accFps / nFps; accFps = 0; nFps = 0;
      if (avg > 1 / 38 && qualityIdx < QUALITY.length - 1 && G.state === 'playing') { qualityIdx++; R.resize(QUALITY[qualityIdx]); }
      else if (avg > 1 / 45 && !R.lite && G.state === 'playing') R.setLite(true);      // ainda pesado: liga o modo leve
    }
    G.time += dt;
    RC.input.pollPad(dt);
    const rdt = dt;
    if (G.slow > 0) { G.slow -= dt; dt *= G.slowK; }                                // câmera lenta curta (fim de combo, chefe caindo)
    if (G.hitstop > 0) { G.hitstop -= dt; dt = 0; }
    else { const k = Math.exp(-rdt * 22); G.kickX *= k; G.kickY *= k; }              // tranco da câmera volta como mola depois do congelamento
    if (G.state === 'playing') {
      // física em subpassos de no máximo 1/240 s: o pulo tem a mesma altura a 30, 60 ou 144 Hz
      // (o gerador de fases conta com o pulo "ideal"); para se a fase acabar ou um impacto congelar a tela
      const n = Math.max(1, Math.ceil(dt * 240 - 1e-6)), h = dt / n;
      for (let i = 0; i < n && G.state === 'playing' && !(i && G.hitstop > 0); i++) updateWorld(h);
    }
    else if (G.state === 'title') {
      player.animT += dt; player.idleT += dt; G.camX = 0;
    }
    if (G.state === 'over' || G.state === 'done' || G.state === 'paused') { /* congela mundo */ }
    if (G.state !== 'paused') RC.view.updateParticles(dt);
    G.shake = Math.max(0, G.shake - dt * 28); G.flash = Math.max(0, G.flash - dt * 2.4); G.aberr = Math.max(0, G.aberr - dt * 0.2);
    G.fade += (G.fadeTarget - G.fade) * (1 - Math.exp(-dt * 4));
    if (G.state === 'title') ui.toast.classList.remove('show');
    for (const p of (G.lv && G.state === 'playing' && !G.dialogue) ? G.lv.platforms : []) if (p.crumble) {
      if (p.cT > 0) { p.cT -= dt; if (p.cT <= 0) { p.off = true; p.offT = 2.8; burst('dust', p.x + p.w / 2, p.y + 6, 10, 110, { col: [0.45, 0.3, 0.18], life: 0.7, size: 1.3 }); burst('leaf', p.x + p.w / 2, p.y, 5, 120, { name: 'leaf_1', g: 500, vr: 6, life: 0.9 }); sfx('kill', 0.2, 0.6); } }
      else if (p.off) { p.offT -= dt; if (p.offT <= 0) { p.off = false; p.cT = 0; } }
    }
    if (G.toastT > 0) { G.toastT -= dt; if (G.toastT <= 0) ui.toast.classList.remove('show'); }
    // fora do jogo (título, pausa, fim de fase, game over) desenha a 30 quadros: a tela quase não muda e o celular esfria
    idleTick = G.state === 'playing' || G.state === 'loading' ? 0 : idleTick + 1;
    if (G.lv && !(idleTick & 1)) RC.view.render(G.time);
    if (RC.view.DEBUG) RC.view.drawDebug();
    EV.emit('drawHud', G.time);
  }

  /* ---------------------------------------------------------------- boot */
  async function boot() {
    try {
      await Promise.all(['700 16px "Lilita One"', '600 12px "Pixelify Sans"', '700 8px "Pixelify Sans"', '400 12px "Nunito"'].map((f) => document.fonts.load(f)));
      R = RC.createRenderer($('game'));
      // resolução interna do tamanho da tela de verdade: desenhar 1080p para uma tela de 828 px (iPhone 11) só esquenta
      // o aparelho. Celular/tablet (toque) começa em 540p e no modo leve; ?q=N força um nível.
      const coarse = matchMedia('(pointer:coarse)').matches;
      if (q.get('q')) qualityIdx = Math.min(QUALITY.length - 1, parseInt(q.get('q'), 10) || 0);
      else if (coarse) qualityIdx = QUALITY.length - 1;
      else {
        const px = Math.min(innerHeight, innerWidth * 9 / 16) * Math.min(2, devicePixelRatio || 1);
        qualityIdx = 0; while (qualityIdx < QUALITY.length - 1 && QUALITY[qualityIdx + 1] >= px * 0.95) qualityIdx++;
      }
      if (coarse || q.get('lite')) R.setLite(true);
      if (qualityIdx) R.resize(QUALITY[qualityIdx]);
      atlas = await RC.buildAtlas(R);
      rects = atlas.rects; RC.atlasInfo = atlas;
      bg = RC.paintBackgrounds(R, 4242);
    } catch (err) {
      console.error(err);
      $('loading').innerHTML = '<p class="fatal">Este jogo precisa de WebGL 2. Tente um navegador atualizado (Chrome, Edge, Firefox ou Safari 15+).</p>';
      return;
    }
    renderHearts();
    await loadStage(0);
    placeTitlePlayer();
    G.state = 'title'; G.fade = 0; G.fadeTarget = 1;
    ui.loading.classList.remove('visible');
    show(ui.title, true);
    requestAnimationFrame(frame);
    if (q.get('autostart')) beginRun(clamp(parseInt(q.get('stage') || '0', 10) || 0, 0, 4));
  }

  /* API para módulos em arquivos próprios (missions.js, fx.js etc.). Getters porque R/atlas nascem no boot. */
  const API = {
    G, player, keys, PH, ENEMY, T, WW, WH, S, EV,
    get R() { return R; }, get atlas() { return atlas; }, get rects() { return rects; }, get bg() { return bg; }, get quality() { return qualityIdx; },
    get soundOn() { return soundOn; }, set soundOn(v) { soundOn = !!v; },
    spr: (name, x, y, sx, sy, o) => R.sprite(atlas.set, rects[name], x, y, sx, sy, o),
    emit, burst, dust, toast, sfx, jingle, surfaceBelow, groundTop, hurt, killEnemy, renderNuts, renderHearts, makeEnemy,
    show, ui, togglePause, toTitle, startStage, beginRun, moveFocus, topScreen, syncMusic, SCREENS
  };
  RC.game = API;
  // contexto WebGL perdido (celular trocou de app): pausa para não perder tempo de jogo enquanto a tela está preta
  EV.on('glLost', () => { if (G.state === 'playing') togglePause(); });

  window.__rc = { atlas: () => atlas, G, player, keys, step: (dt) => updateWorld(dt), groundTop, surfaceBelow, PH, R: () => R, loadStage, startStage, beginRun, togglePause, teleport: (x) => { const y = surfaceBelow(x, 0); spawnPlayer(x, y); G.camX = G.camTarget = clamp(x - WW * 0.4, 0, G.lv.width - WW); } };
  boot();
})();
