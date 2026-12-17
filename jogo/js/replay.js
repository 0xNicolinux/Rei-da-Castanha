/* Rei da Castanha: rejogar. Seleção de fase no título, cronômetro no HUD, medalhas por tempo e o fantasma do
   melhor tempo. Vive todo aqui: lê o jogo por RC.game / RC.events e desenha o fantasma no evento 'drawBehind'.
   Guardado no navegador: 'rc-records' (de game.js: estrelas, libera fases), 'rc-replay' (melhor tempo e medalha)
   e 'rc-ghost-N' (trajeto do melhor tempo da fase N). */
(function () {
  'use strict';
  const RC = window.RC, API = RC.game, EV = RC.events, PH = RC.PHYS;
  const { G, player, ui, show } = API;
  const $ = (id) => document.getElementById(id);
  const NAMES = ['A Toca ao Amanhecer', 'Mata Fechada', 'Entardecer no Cipoal', 'Hora Azul', 'Festival Sob a Lua'];

  /** Ajuste das medalhas. Alvo = corrida pura (distância / PH.RUN) × folga + segundos da missão da fase. */
  const MEDAL = {
    gold: { run: 3.2, extra: [10, 25, 25, 30, 60] },
    crown: { run: 2.2, extra: [8, 18, 18, 22, 45] }
  };
  const MEDALS = [null, 'Bronze', 'Prata', 'Ouro', 'Coroa'];
  const GHOST_HZ = 20, GHOST_MAX = GHOST_HZ * 60 * 15;

  function load(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) || fallback; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* bloqueado ou cheio: segue sem guardar */ }
  }
  function fmt(t) {
    const d = Math.floor(t * 10 + 1e-6), s = Math.floor(d / 10);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}.${d % 10}`;
  }
  /** Tempos-alvo (s) de ouro e coroa para uma fase já construída. */
  function targets(lv) {
    const base = (lv.goal.x - lv.start.x) / PH.RUN, i = lv.index;
    const calc = (m) => Math.ceil((base * m.run + m.extra[i]) / 5) * 5;
    return { gold: calc(MEDAL.gold), crown: calc(MEDAL.crown) };
  }
  /** Medalha de uma partida: 1 bronze (concluiu), 2 prata (3 estrelas), 3 ouro (alvo), 4 coroa (alvo apertado, sem dano). */
  function medalFor(t, stars, hurts, tg) {
    if (t <= tg.crown && !hurts) return 4;
    if (t <= tg.gold) return 3;
    return stars >= 3 ? 2 : 1;
  }
  const icon = (m) => `<i class="rp-medal m${m}" aria-hidden="true"><svg viewBox="0 0 15 9" shape-rendering="crispEdges"><path d="M0 6h15v3H0zM0 1h2v5H0zM2 3h1v3H2zM6 0h3v6H6zM4 3h2v3H4zM9 3h2v3H9zM13 1h2v5h-2zM12 3h1v3h-1z"/></svg></i>`;

  /* ------------------------------------------------------------ seleção de fase */
  const stage = $('stage');
  const sec = document.createElement('section');
  sec.id = 'phases'; sec.className = 'overlay dim';
  sec.setAttribute('role', 'dialog'); sec.setAttribute('aria-labelledby', 'phases-h');
  sec.innerHTML = '<div class="rp-box"><h2 id="phases-h">Escolha a fase</h2><div class="rp-grid"></div>'
    + '<div class="rp-actions"><button type="button" class="btn ghost" data-back>Voltar</button></div></div>';
  stage.insertBefore(sec, ui.card);
  API.SCREENS.unshift(sec);
  const grid = sec.querySelector('.rp-grid');

  const openBtn = document.createElement('button');
  openBtn.id = 'btn-phases'; openBtn.className = 'btn ghost'; openBtn.textContent = 'Fases';
  ui.title.querySelector('.title-actions').appendChild(openBtn);

  function renderCards() {
    const rec = load('rc-records', {}), mine = load('rc-replay', {});
    grid.textContent = '';
    NAMES.forEach((name, i) => {
      const r = rec[`fase${i}`], b = mine[`fase${i}`], open = i === 0 || !!rec[`fase${i - 1}`] || !!r;
      const c = document.createElement('button');
      c.type = 'button'; c.className = 'rp-card'; c.disabled = !open; c.dataset.stage = i;
      const stars = r ? Math.min(3, r.stars | 0) : 0;
      const t = b && b.t > 0 ? fmt(b.t) : r && r.time >= 0 ? fmt(r.time) : '';
      const m = b && b.m >= 1 && b.m <= 4 ? b.m | 0 : 0;
      c.innerHTML = `<span class="rp-num">Fase ${i + 1}</span><strong>${name}</strong>`
        + (open
          ? `<span class="rp-stars" role="img" aria-label="${stars} de 3 estrelas">${[1, 2, 3].map((k) => `<i class="star${k <= stars ? ' on' : ''}"></i>`).join('')}</span>`
            + `<span class="rp-time">${t || 'sem tempo'}</span>`
            + `<span class="rp-got">${m ? icon(m) + MEDALS[m] : 'sem medalha'}</span>`
          : `<span class="rp-lock">Termine a fase ${i}</span>`);
      c.addEventListener('click', () => { show(sec, false); API.beginRun(i); });
      grid.appendChild(c);
    });
  }
  function openPhases() {
    if (G.state !== 'title') return;
    renderCards();
    show(ui.title, false); show(sec, true);
    const last = [...grid.querySelectorAll('button:not(:disabled)')].pop();
    if (last) last.focus({ preventScroll: true });
  }
  function closePhases() {
    show(sec, false);
    if (G.state === 'title') { show(ui.title, true); openBtn.focus({ preventScroll: true }); }
  }
  openBtn.addEventListener('click', openPhases);
  sec.querySelector('[data-back]').addEventListener('click', closePhases);
  window.addEventListener('keydown', (e) => {
    if (!sec.classList.contains('visible')) return;
    const onButton = e.target && e.target.tagName === 'BUTTON';
    if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); closePhases(); }
    else if (e.code === 'Enter' && !onButton) { e.stopImmediatePropagation(); e.preventDefault(); API.moveFocus(1); }
  }, true);

  /* ------------------------------------------------------------ cronômetro */
  const clock = document.createElement('div');
  clock.id = 'hud-time'; clock.className = 'rp-clock'; clock.setAttribute('aria-hidden', 'true');
  ui.prog.parentNode.appendChild(clock);
  let clockDs = -1;
  EV.on('drawHud', () => {
    const ds = Math.floor(G.levelTime * 10 + 1e-6);
    if (ds !== clockDs) { clockDs = ds; clock.textContent = fmt(G.levelTime); }
  });

  /* ------------------------------------------------------------ fantasma */
  const autostart = !!new URLSearchParams(location.search).get('autostart');
  let rec = [], eligible = false, ghost = null;
  EV.on('stageStart', (s) => {
    rec = []; eligible = !autostart;
    const g = load(`rc-ghost-${s}`, null);
    ghost = g && g.t > 0 && Array.isArray(g.s) && g.s.length >= 6 ? g : null;
  });
  if (window.__rc && window.__rc.teleport) {
    const tp = window.__rc.teleport;
    window.__rc.teleport = (x) => { eligible = false; rec = []; return tp(x); };
  }
  function animOf() {
    if (player.dash > 0 || player.pound || (player.flipT > 0 && !player.grounded)) return 4;
    if (player.gliding) return 3;
    if (!player.grounded || player.vine || player.rope || player.swim) return 2;
    return Math.abs(player.vx) > 40 || player.finishing ? 1 : 0;
  }
  EV.on('update', () => {
    if (!eligible) return;
    while (rec.length / 3 < GHOST_MAX && G.levelTime * GHOST_HZ >= rec.length / 3) {
      rec.push(Math.round(player.x), Math.round(player.y), animOf() + (player.facing < 0 ? 8 : 0));
    }
    if (rec.length / 3 >= GHOST_MAX) { eligible = false; rec = []; }
  });

  //            quadro  n  q/s  ax  ay  âncora no centro do corpo?
  const POSES = [['idle', 8, 8, 40, 47, false], ['run', 6, 17, 40, 47, false], ['jump', 4, 15, 43, 36, true], ['glide', 4, 11, 42, 30, true], ['jump', 1, 1, 43, 36, true]];
  EV.on('drawBehind', () => {
    if (!ghost || (G.state !== 'playing' && G.state !== 'paused')) return;
    const t = G.levelTime, s = ghost.s, n = s.length / 3, u = t * GHOST_HZ, i = Math.floor(u);
    if (i >= n - 1) return;
    let x = s[i * 3], y = s[i * 3 + 1];
    const nx = s[i * 3 + 3], ny = s[i * 3 + 4];
    if (Math.abs(nx - x) < 120 && Math.abs(ny - y) < 120) { x += (nx - x) * (u - i); y += (ny - y) * (u - i); }   // queda/renascimento não interpola
    if (x < G.camX - 120 || x > G.camX + API.WW + 120) return;
    const code = s[i * 3 + 2], pose = POSES[code & 7] || POSES[0], f = code & 8 ? -1 : 1, S = API.S;
    const idx = Math.floor(t * pose[2]) % pose[1], r = API.rects[`${pose[0]}_${idx + 1}`];
    if (!r) return;
    const cx = x + PH.W / 2, cy = pose[5] ? y + PH.H / 2 : y + PH.H;
    const left = cx - (f > 0 ? pose[3] : r.w - pose[3]) * S, top = cy - pose[4] * S;
    const rot = (code & 7) === 4 ? f * t * 14 : 0;
    const col = [0.62, 0.9, 1.35, 0.38];
    API.R.sprite(API.atlas.set, r, left, top, f * S, S, { col, lit: 0, emit: 0.35, rot, px: cx - left, py: cy - top, noSnap: true });
    const a = !rot && RC.PLAYER_ANCHORS[pose[0]] && RC.PLAYER_ANCHORS[pose[0]][idx], cr = API.rects.crown;
    if (a) API.R.sprite(API.atlas.set, cr, left + (f > 0 ? a[0] : r.w - a[0]) * S - (cr.w / 2) * S, top + a[1] * S - cr.h * S + 3, S, S, { col, lit: 0, emit: 0.35, noSnap: true });
  });

  /* ------------------------------------------------------------ medalha na tela de fase concluída */
  const starsEl = $('done-stars');
  const row = document.createElement('div');
  row.className = 'rp-row';
  starsEl.parentNode.insertBefore(row, starsEl);
  row.appendChild(starsEl);
  const info = document.createElement('div');
  info.id = 'done-medal'; info.className = 'rp-result';
  row.appendChild(info);

  function onDone() {
    if (G.assistUsed) {
      eligible = false;
      info.innerHTML = '<div><span>Modo Majestade: sem medalha nem recorde de tempo</span></div>';
      return;
    }
    const t = G.levelTime, lv = G.lv, tg = targets(lv);
    const stars = starsEl.querySelectorAll('.star.on').length;
    const m = medalFor(t, stars, G.hurts, tg);
    const all = load('rc-replay', {}), id = `fase${G.stage}`, old = all[id] || {};
    const best = old.t > 0 ? Math.min(old.t, t) : t;
    all[id] = { t: Math.round(best * 100) / 100, m: Math.max(m, old.m | 0) };
    save('rc-replay', all);
    if (eligible && rec.length >= 6 && (!ghost || t < ghost.t)) save(`rc-ghost-${G.stage}`, { t, s: rec });
    eligible = false;
    const left = (goal) => `${Math.max(0.1, Math.ceil((t - goal) * 10) / 10).toFixed(1).replace('.', ',')} s`;
    let next;
    if (m === 4) next = 'Impecável: rápido e sem um arranhão';
    else if (m === 3) next = t > tg.crown ? `Faltaram ${left(tg.crown)} para a coroa` : 'Para a coroa, termine sem levar dano';
    else next = `Faltaram ${left(tg.gold)} para o ouro`;
    const rb = old.t > 0 ? (t < old.t ? 'Novo melhor tempo!' : `Melhor: ${fmt(best)}`) : `Tempo: ${fmt(t)}`;
    info.innerHTML = `${icon(m)}<div><b>${MEDALS[m]}</b><span>${next}</span><small>${rb}</small></div>`;
  }
  let was = false;
  new MutationObserver(() => {
    const vis = ui.done.classList.contains('visible');
    if (vis && !was) onDone();
    was = vis;
  }).observe(ui.done, { attributes: true, attributeFilter: ['class'] });

  RC.replay = { targets, medalFor, fmt };
})();
