/* Rei da Castanha: HUD, missão, diálogo, banners, contador de combo e tela de resultados.
   Plugado via RC.events / RC.game, sem editar game.js. API pública: RC.hud
     setObjective({title,text,cur,max}|null)  complete(texto)  dialogue({speaker,lines,portrait}) -> Promise
     banner(texto, sub)  combo(n, sub)                                                                     */
(function () {
  'use strict';
  const RC = window.RC, EV = RC.events;
  const $ = (id) => document.getElementById(id);
  const reduced = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const game = () => RC.game || null;
  const G = () => (RC.game && RC.game.G) || {};
  const sfx = (n, v, r) => { try { if (RC.game && RC.game.sfx) RC.game.sfx(n, v, r); } catch (e) { /* som é opcional */ } };

  /* reinicia uma animação CSS de classe */
  function restart(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }

  const el = {
    hearts: $('hud-hearts'), nuts: $('hud-nuts'), vignette: $('vignette'), chain: $('hud-chain'),
    obj: $('hud-obj'), objTitle: $('obj-title'), objText: $('obj-text'), objBar: $('obj-bar'), objFill: $('obj-fill'), objCount: $('obj-count'), objExtra: $('obj-extra'),
    md: $('mission-done'), mdText: $('md-text'), banner: $('banner'), bnTitle: $('bn-title'), bnSub: $('bn-sub'),
    combo: $('combo'), comboN: $('combo-n'), comboL: $('combo-l'), comboSub: $('combo-sub'),
    dlg: $('dialogue'), dlgPortrait: $('dlg-portrait'), dlgName: $('dlg-name'), dlgText: $('dlg-text'), dlgGhost: $('dlg-ghost'), dlgSr: $('dlg-sr'), dlgNext: $('dlg-next')
  };

  /* ------------------------------------------------------------ missão */
  let objPrev = null;
  function setObjective(o) {
    if (!el.obj) return;
    if (!o) { el.obj.hidden = true; objPrev = null; return; }
    const hasBar = typeof o.max === 'number' && o.max > 0;
    const cur = hasBar ? Math.max(0, Math.min(o.max, +o.cur || 0)) : 0;
    const wasHidden = el.obj.hidden;
    el.objTitle.textContent = o.title || 'Missão';
    el.objText.textContent = o.text || '';
    if (el.objExtra) { el.objExtra.textContent = o.extra || ''; el.objExtra.hidden = !o.extra; el.objExtra.classList.toggle('ok', !!o.extraDone); }
    el.objBar.hidden = !hasBar;
    if (hasBar) { el.objFill.style.width = `${(cur / o.max) * 100}%`; el.objCount.textContent = `${cur}/${o.max}`; }
    el.obj.hidden = false;
    if (!wasHidden && objPrev && (objPrev.cur !== cur || objPrev.text !== o.text)) { el.obj.classList.remove('tick'); void el.obj.offsetWidth; el.obj.classList.add('tick'); }
    objPrev = { cur, text: o.text };
  }

  let mdT = 0;
  function complete(text) {
    if (!el.md) return;
    el.mdText.textContent = text || 'Missão cumprida';
    restart(el.md, 'show');
    sfx('checkpoint');
    clearTimeout(mdT); mdT = setTimeout(() => el.md.classList.remove('show'), 3100);
  }

  let bnT = 0;
  function banner(text, sub) {
    if (!el.banner) return;
    el.bnTitle.textContent = text || '';
    el.bnSub.textContent = sub || '';
    restart(el.banner, 'show');
    clearTimeout(bnT); bnT = setTimeout(() => el.banner.classList.remove('show'), 2700);
  }

  /* ------------------------------------------------------------ combo */
  const TIERS = [[8, 'Lendário!'], [5, 'Imparável!'], [3, 'Em chamas!']];
  let comboT = 0, streak = 0;
  function hideCombo() { if (el.combo) el.combo.classList.remove('on', 'pop', 'hot', 'max'); streak = 0; }
  function combo(n, sub) {
    if (!el.combo || !(n > 0)) return;
    streak = n | 0;
    el.comboN.textContent = String(streak);
    el.comboL.textContent = streak === 1 ? 'abate' : 'abates';
    const t = TIERS.find((x) => streak >= x[0]);
    el.comboSub.textContent = sub || (t ? t[1] : '');
    el.combo.classList.toggle('hot', streak >= 4);
    el.combo.classList.toggle('max', streak >= 8);
    el.combo.style.setProperty('--ct', '2.4s');
    el.combo.classList.remove('on'); void el.combo.offsetWidth; el.combo.classList.add('on');
    restart(el.combo, 'pop');
    clearTimeout(comboT); comboT = setTimeout(hideCombo, 2400);
  }

  /* ------------------------------------------------------------ retratos em pixel art (SVG gerado) */
  const FACE = [
    '....c.cccc.c....', '....cccccccc....', '..ee.hhhhhh.ee..', '.eEEhhhhhhhhEEe.',
    '.eEhhhhhhhhhhhEe', '..hhhhhhhhhhhh..', '..hhwkhhhhwkhh..', '..hhkkhhhhkkhh..',
    '..hhhhsssshhhh..', '...hhssssssshh..', '...hhsssnnsshh..', '....hsssmmssh...',
    '......ssss......', '..bbbbbbbbbbbb..', '.bbbbbbbbbbbbbb.', 'bbbbbbbbbbbbbbbb'
  ];
  const PORTRAITS = {
    rei: { h: '#b8672a', e: '#8a4a14', E: '#f0a8a0', s: '#f4d9a8', n: '#2a140b', k: '#1a0c06', w: '#fff', m: '#8a3a2a', b: '#7a1f3a', c: '#ffc931', bg: '#3a2a5a' },
    irma1: { h: '#c47a36', e: '#8a4a14', E: '#f4a8b8', s: '#f8e0b8', n: '#2a140b', k: '#1a0c06', w: '#fff', m: '#b04a4a', b: '#2f7a5a', c: '#ff7aa8', bg: '#2a4a3a', hat: [[0, 4, '..cc..cc'], [1, 4, 'cccccccc']] },
    irma2: { h: '#d4a05a', e: '#9a6a30', E: '#f4c8a8', s: '#fbe8c8', n: '#3a1a0b', k: '#1a0c06', w: '#fff', m: '#b04a4a', b: '#2a5a9a', c: '#6ac8ff', bg: '#2a3a5a', hat: [[0, 5, 'c.cc.c'], [1, 4, 'cccccccc']] },
    texugo: { h: '#6a6e78', e: '#3a3d44', E: '#9a9ea8', s: '#d8dce4', n: '#111', k: '#0a0a0a', w: '#fff', m: '#333', b: '#4a3a2a', c: null, bg: '#3a3030',
      patch: [[2, 7, 'pp'], [3, 7, 'pp'], [4, 7, 'pp'], [5, 7, 'pp']], p: '#f0f0f0' },
    corvo: { h: '#2f3756', e: '#1b2034', E: '#2f3756', s: '#46507a', n: '#1b2034', k: '#0a0a0a', w: '#e8ecff', m: '#1b2034', b: '#232a44', c: '#1b2034', bg: '#4a3a5a',
      hat: [[0, 4, '..c...c.']], patch: [[8, 5, 'pppppp'], [9, 5, 'ppppppp'], [10, 6, 'ppppp'], [11, 7, 'ppp']], p: '#f2b632' }
  };
  function portraitSvg(key, speaker) {
    const P = PORTRAITS[key];
    if (!P) {
      const ch = (speaker || '?').trim().charAt(0).toUpperCase() || '?';
      return `<svg viewBox="0 0 16 16"><text x="8" y="12" text-anchor="middle" font-family="Holtwood One SC,serif" font-size="11" fill="#ffc931">${ch.replace(/[<&]/g, '')}</text></svg>`;
    }
    const rows = FACE.map((r) => r.split(''));
    for (const [ry, cx, str] of (P.hat || [])) for (let i = 0; i < str.length; i++) rows[ry][cx + i] = str[i];
    for (const [ry, cx, str] of (P.patch || [])) for (let i = 0; i < str.length; i++) rows[ry][cx + i] = str[i];
    let out = `<svg viewBox="0 0 16 16" shape-rendering="crispEdges"><rect width="16" height="16" fill="${P.bg}"/>`;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const ch = rows[y][x]; if (ch === '.') continue;
      const col = ch === 'p' ? P.p : P[ch]; if (!col) continue;
      out += `<rect x="${x}" y="${y}" width="1.02" height="1.02" fill="${col}"/>`;
    }
    return out + '</svg>';
  }

  /* retratos com os sprites reais do atlas (recorte do busto, animado com quadros de fala) */
  let portTimer = null;
  const bboxCache = {};
  function spritePortrait(key) {
    const info = RC.atlasInfo; if (!info || !info.albedo) return null;
    const R = info.rects, A = RC.PLAYER_ANCHORS;
    const W = key === 'irma1' ? 1 : 2;
    let idle, talk, crownAt = null;
    if (key === 'rei') { idle = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => 'idle_' + i); talk = idle; crownAt = A && A.idle; }
    else if (key === 'irma1' || key === 'irma2') { idle = [1, 2, 3, 4].map((i) => `npc_irma${W}_${i}`); talk = [`npc_irma${W}_t1`, `npc_irma${W}_t2`]; }
    else if (key === 'texugo' || key === 'corvo') { idle = [1, 2, 3, 4].map((i) => `npc_${key}_${i}`); talk = [`npc_${key}_t1`, `npc_${key}_t2`]; }
    else if (key === 'boss' || key === 'barao' || key === 'capanga') { const b = key === 'capanga' ? 'bear' : 'boss'; idle = [`${b}_idle_1`, `${b}_idle_2`, `${b}_idle_3`].filter((n) => R[n]); talk = idle; }
    else return null;
    idle = idle.filter((n) => R[n]); talk = talk.filter((n) => R[n]);
    if (!idle.length) return null; if (!talk.length) talk = idle;
    const bb = (n) => {
      if (bboxCache[n]) return bboxCache[n];
      const r = R[n], d = info.albedo.getContext('2d').getImageData(r.x, r.y, r.w, r.h).data;
      let x0 = r.w, y0 = r.h, x1 = 0, y1 = 0;
      for (let y = 0; y < r.h; y++) for (let x = 0; x < r.w; x++) if (d[(y * r.w + x) * 4 + 3] > 40) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      return (bboxCache[n] = { x0, y0, x1, y1 });
    };
    const all = idle.concat(talk);
    let ux0 = 999, uy0 = 999, ux1 = 0, uy1 = 0;
    for (const n of all) { const b = bb(n); ux0 = Math.min(ux0, b.x0); uy0 = Math.min(uy0, b.y0); ux1 = Math.max(ux1, b.x1); uy1 = Math.max(uy1, b.y1); }
    const crown = R.crown;
    if (crownAt && crown) uy0 = Math.min(uy0, Math.min.apply(null, crownAt.map((a) => a[1])) - crown.h + 3);
    const bw = ux1 - ux0 + 1, bh = Math.round((uy1 - uy0 + 1) * (key === 'boss' || key === 'barao' || key === 'capanga' ? 0.8 : 0.74));
    const side = Math.max(bw, bh) + 4;
    const cvs = document.createElement('canvas'); cvs.width = side; cvs.height = side;
    const g = cvs.getContext('2d'); g.imageSmoothingEnabled = false;
    return { cvs, frame(t, talking) {
      const list = talking ? talk : idle, i = Math.floor(t * (talking ? 7 : 5)) % list.length, n = list[i], r = R[n];
      g.clearRect(0, 0, side, side);
      const ox = Math.round((side - bw) / 2) - ux0, oy = 2 - uy0 + (talking ? Math.round(Math.sin(t * 14)) : 0);
      g.drawImage(info.albedo, r.x, r.y, r.w, r.h, ox, oy, r.w, r.h);
      if (crownAt && crown) { const a = crownAt[Math.floor(t * 5) % crownAt.length]; g.drawImage(info.albedo, crown.x, crown.y, crown.w, crown.h, ox + Math.round(a[0] - crown.w / 2), oy + a[1] - crown.h + 3, crown.w, crown.h); }
    } };
  }
  function showPortrait(key, speaker, d) {
    clearInterval(portTimer); portTimer = null;
    let sp = null; try { sp = spritePortrait(key); } catch (e) { sp = null; }
    if (!sp) { el.dlgPortrait.innerHTML = portraitSvg(PORTRAITS[key] ? key : d.portrait, speaker); return; }
    el.dlgPortrait.innerHTML = ''; sp.cvs.className = 'dlg-sprite'; el.dlgPortrait.appendChild(sp.cvs);
    const t0 = performance.now();
    const draw = () => sp.frame((performance.now() - t0) / 1000, !!typing);
    draw(); portTimer = setInterval(draw, 100);
  }

  /* ------------------------------------------------------------ diálogo */
  const queue = [];
  let cur = null, lineIdx = 0, typing = null, shown = '';
  const gate = () => { const s = G().state; return s === 'playing' || s === 'finished' || s === 'loading'; };

  const PITCH = { rei: 1.55, corvo: 2.1, texugo: 0.75, irma1: 1.8, irma2: 1.35, barao: 0.6, boss: 0.6, capanga: 1.0, narrador: 0.9 };
  const PCOL = { rei: '#ffc931', corvo: '#9aa6ff', texugo: '#c8c8d0', irma1: '#ff8ab0', irma2: '#6ac8ff', barao: '#e8683a', boss: '#e8683a', capanga: '#b49ac8', narrador: '#fff4dc' };
  let held = false;
  function setLine() {
    const raw = cur.lines[lineIdx];
    const line = String(raw == null ? '' : typeof raw === 'object' ? raw.t : raw);
    const emo = raw && typeof raw === 'object' ? raw.e || '' : '';
    const pk = cur.pkey;
    el.dlgPortrait.className = 'dlg-portrait'; void el.dlgPortrait.offsetWidth; if (emo) el.dlgPortrait.classList.add('em-' + emo);
    el.dlg.style.setProperty('--pc', PCOL[pk] || '#ffc931');
    shown = line; el.dlgGhost.textContent = line;              // o texto inteiro, invisível, dá o tamanho da caixa desde a 1ª letra
    el.dlgNext.classList.remove('on');
    el.dlgSr.textContent = line;
    clearInterval(typing); typing = null;
    if (reduced()) { el.dlgText.textContent = line; el.dlgNext.classList.add('on'); return; }
    let i = 0; el.dlgText.textContent = '';
    typing = setInterval(() => {
      i += held ? 4 : 1; el.dlgText.textContent = line.slice(0, i);
      if (i % 3 === 1 || held) sfx('talk', 0.1, (PITCH[pk] || 1.5) + Math.random() * 0.14);
      if (i >= line.length) { clearInterval(typing); typing = null; el.dlgNext.classList.add('on'); }
    }, 28);
  }
  function openNext() {
    const d = queue.shift();
    if (!d) { cur = null; document.body.classList.remove('dlg-open'); clearInterval(portTimer); portTimer = null; el.dlg.hidden = true; const g = G(); g.dialogue = false; return; }
    cur = d; lineIdx = 0; document.body.classList.add('dlg-open');
    const g = G(); g.dialogue = true;
    try { if (RC.game && RC.game.keys) RC.game.keys.clear(); } catch (e) { /* ok */ }
    el.dlgName.textContent = d.speaker || '';
    const key = d.portrait || ((d.speaker || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, ''));
    showPortrait(key, d.speaker, d);
    el.dlgPortrait.hidden = false;
    el.dlg.hidden = false;
    el.dlg.style.visibility = '';
    setLine();
  }
  function advance() {
    if (!cur) return;
    if (typing) { clearInterval(typing); typing = null; el.dlgText.textContent = shown; el.dlgNext.classList.add('on'); return; }
    sfx('chime', 0.2, 1.2);
    lineIdx += 1;
    if (lineIdx >= cur.lines.length) { const done = cur.resolve; cur = null; openNext(); done(); }
    else setLine();
  }
  /* "Pular cena": fecha a caixa e resolve a fala atual e a fila com 'skip'; quem encadeia falas (missions.say) para ali. */
  function skipScene() {
    if (!cur) return;
    const pend = queue.splice(0); pend.unshift(cur);
    clearInterval(typing); typing = null; openNext();
    pend.forEach((d) => d.resolve('skip'));
  }
  function dialogue(d) {
    return new Promise((resolve) => {
      const lines = d && Array.isArray(d.lines) ? d.lines.filter((l) => l != null) : (d && d.text ? [d.text] : []);
      if (!d || !lines.length) { resolve(); return; }
      queue.push({ speaker: d.speaker || '', lines, portrait: d.portrait, pkey: d.portrait || ((d.speaker || '').toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '')), resolve });
      if (!cur) openNext();
    });
  }
  const ADV = ['Space', 'Enter', 'NumpadEnter', 'KeyJ', 'KeyX', 'KeyK'];
  const SWALLOW = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyA', 'KeyD', 'KeyW', 'KeyS'];
  window.addEventListener('keydown', (e) => {
    if (!cur || !gate()) return;
    if (e.code === 'KeyQ') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) skipScene(); }
    else if (ADV.includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) advance(); else held = true; }
    else if (SWALLOW.includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
  window.addEventListener('keyup', () => { held = false; }, true);
  el.dlg.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); advance(); held = true; });
  window.addEventListener('pointerup', () => { held = false; });
  const skipBtn = $('dlg-skip');
  skipBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); });
  skipBtn.addEventListener('click', (e) => { e.stopPropagation(); skipScene(); });
  skipBtn.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch' && !e.isPrimary) skipScene(); });
  let padPrev = false, padSkip = false;
  setInterval(() => {
    if (!navigator.getGamepads) return;
    const gp = [...navigator.getGamepads()].find((g) => g && g.connected);
    const now = !!(gp && ((gp.buttons[0] && gp.buttons[0].pressed) || (gp.buttons[2] && gp.buttons[2].pressed) || (gp.buttons[1] && gp.buttons[1].pressed)));
    const sk = !!(gp && gp.buttons[8] && gp.buttons[8].pressed);      // Select/View: pular cena
    if (gate()) {
      if (sk && !padSkip) { if (cur) skipScene(); else if (curCard) curCard('skip'); }
      else if (now && !padPrev) { if (cur) advance(); else if (curCard) curCard(); }
    }
    padPrev = now; padSkip = sk;
  }, 40);

  /* ------------------------------------------------------------ HUD por evento + estado */
  let prevHearts = null, lowState = false, hurtT = 0;
  function pollHud() {
    const g = G(), s = g.state;
    if (curCard) $('card').classList.toggle('held', s === 'paused' || s === 'title');
    if (el.dlg && cur) el.dlg.style.visibility = (s === 'paused' || s === 'title') ? 'hidden' : '';
    if (typeof g.hearts !== 'number') return;
    if (prevHearts !== null && g.hearts !== prevHearts && el.hearts.children.length) {
      if (g.hearts < prevHearts) {
        const c = el.hearts.children[g.hearts]; if (c) c.classList.add('lost');
        restart(el.hearts, 'shake');
      } else {
        const c = el.hearts.children[g.hearts - 1]; if (c) c.classList.add('gain');
      }
    }
    prevHearts = g.hearts;
    const low = s === 'playing' && g.hearts === 1;
    if (low !== lowState) { lowState = low; el.hearts.classList.toggle('low', low); el.vignette.classList.toggle('low', low); }
    if (s !== 'playing' && s !== 'paused' && el.vignette.classList.contains('low')) { el.vignette.classList.remove('low'); lowState = false; el.hearts.classList.remove('low'); }
    // pips da corrente de golpes (Combo do Rei)
    const p = game() && game().player;
    if (p) {
      const live = s === 'playing' && p.combo > 0 && g.time - p.lastAtkT < 0.75;
      el.chain.classList.toggle('live', live);
      el.chain.classList.toggle('final', live && p.combo === 3);
      const pips = el.chain.children;
      for (let i = 0; i < 3; i++) pips[i].classList.toggle('on', live && i < p.combo);
    }
  }
  EV.on('drawHud', pollHud);
  EV.on('nutTaken', () => restart(el.nuts, 'bump'));
  EV.on('playerHurt', () => { restart(el.vignette, 'hurt'); clearTimeout(hurtT); hurtT = setTimeout(() => el.vignette.classList.remove('hurt'), 650); hideCombo(); });
  EV.on('enemyKilled', () => { combo(streak + 1); if (streak < 2) el.combo.classList.remove('on'); });
  EV.on('stageLoaded', () => {
    hideCombo(); prevHearts = null; if (curCard) curCard('skip');
    const pend = queue.splice(0); if (cur) pend.unshift(cur);
    cur = null; clearInterval(typing); typing = null; el.dlg.hidden = true; G().dialogue = false;
    pend.forEach((d) => { try { d.resolve('skip'); } catch (e) { /* ok */ } });
  });
  EV.on('stageStart', (stage) => {
    const num = $('stage-num'); if (num) num.textContent = `Ato ${ROMAN[stage] || stage + 1}`;
  });

  /* ------------------------------------------------------------ resultados: contagem e estrelas */
  const RANKS = ['', 'Dá para melhorar', 'Muito bem', 'Rei supremo'];
  function countUp(node, delay) {
    const txt = node.textContent.trim();
    let n, fmt;
    if (/^\d+$/.test(txt)) { n = parseInt(txt, 10); fmt = (v) => String(Math.round(v)); }
    else if (/^\d+:\d\d$/.test(txt)) { const [m, sc] = txt.split(':'); n = +m * 60 + +sc; fmt = (v) => { v = Math.round(v); return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}`; }; }
    else return;
    if (reduced() || n === 0) return;
    node.textContent = fmt(0);
    const dur = 700 + Math.min(600, n * 8);
    let t0 = null;
    const owner = node.closest('.overlay');
    (function loop(ts) {
      if (!owner.classList.contains('visible') || node.textContent === undefined) { node.textContent = txt; return; }
      if (t0 === null) t0 = ts + delay;
      const k = Math.max(0, Math.min(1, (ts - t0) / dur));
      node.textContent = fmt(n * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(loop); else node.textContent = txt;
    })(performance.now());
    // o primeiro quadro precisa partir de 0 mesmo com atraso
  }
  function onResults(root, statsId) {
    const stats = $(statsId); if (!stats) return;
    [...stats.querySelectorAll('b')].forEach((b, i) => countUp(b, 250 + i * 200));
    if (root.id === 'done') {
      const lv = G().lv, stars = root.querySelectorAll('.star.on').length;
      const sub = $('done-sub'), rank = $('done-rank');
      if (sub && lv) sub.textContent = `Ato ${ROMAN[G().stage] || (G().stage + 1)}: ${lv.name}`;
      if (rank) rank.textContent = RANKS[stars] || '';
      for (let i = 0; i < stars; i++) setTimeout(() => { if (root.classList.contains('visible')) sfx('chime', 0.5, 1 + i * 0.25); }, 1300 + i * 400);
    }
  }
  [['done', 'done-stats'], ['win', 'win-stats']].forEach(([id, statsId]) => {
    const root = $(id); if (!root) return;
    let was = false;
    new MutationObserver(() => {
      const vis = root.classList.contains('visible');
      if (vis && !was) onResults(root, statsId);
      was = vis;
    }).observe(root, { attributes: true, attributeFilter: ['class'] });
  });

  /* cartão do narrador: tarja de cinema, texto grande. Resolve ao fim, com tecla/toque/A, ou com 'skip' no "Pular cena".
     Na pausa ele some, não ouve teclas e o relógio dele para. */
  let curCard = null;
  function card(text, sub, ms) {
    if (curCard) curCard();
    return new Promise((resolve) => {
      let c = document.getElementById('card');
      if (!c) { c = document.createElement('section'); c.id = 'card'; c.className = 'ncard'; c.setAttribute('aria-live', 'polite'); c.innerHTML = '<i class="nc-top"></i><div class="nc-in"><strong></strong><span></span></div><i class="nc-bot"></i><button type="button" class="skip" tabindex="-1">Pular cena<kbd>Q</kbd></button>'; document.getElementById('stage').appendChild(c); }
      c.querySelector('strong').textContent = text || ''; c.querySelector('span').textContent = sub || '';
      const g = G(); g.dialogue = true; document.body.classList.add('dlg-open');
      c.classList.remove('held'); restart(c, 'show');
      let left = ms || 4200, last = performance.now();
      const paused = () => G().state === 'paused';
      const end = (v) => {
        if (curCard !== end) return;
        curCard = null; clearInterval(t); window.removeEventListener('keydown', onKey, true); c.removeEventListener('pointerdown', onTap);
        c.classList.remove('show', 'held'); if (!cur) { document.body.classList.remove('dlg-open'); g.dialogue = false; }
        resolve(v);
      };
      const onTap = (e) => end(e.target.closest('.skip') ? 'skip' : undefined);
      const onKey = (e) => {
        if (!gate() || (e.code !== 'KeyQ' && !ADV.includes(e.code))) return;
        e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) end(e.code === 'KeyQ' ? 'skip' : undefined);
      };
      window.addEventListener('keydown', onKey, true); c.addEventListener('pointerdown', onTap);
      const t = setInterval(() => { const now = performance.now(); if (!paused()) left -= now - last; last = now; if (left <= 0) end(); }, 100);
      curCard = end;
    });
  }
  /* ------------------------------------------------------------ pausa: opções (salvas no navegador) e reiniciar fase */
  (function pauseMenu() {
    const KEY = 'rc-opcoes', root = $('pause');
    if (!root) return;
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { saved = {}; }
    const get = (k) => (k === 'majestade' ? !!G().assist : RC.a11y[k] > 0);
    const set = (k, on) => { if (k === 'majestade') G().assist = on; else RC.a11y[k] = on ? 1 : 0; };
    const btns = [...root.querySelectorAll('.opt')];
    const paint = () => btns.forEach((b) => { const on = get(b.dataset.opt); b.setAttribute('aria-pressed', String(on)); b.querySelector('i').textContent = on ? 'Sim' : 'Não'; });
    const apply = () => { for (const b of btns) { const k = b.dataset.opt; if (typeof saved[k] === 'boolean') set(k, saved[k]); } paint(); };
    G().assist = false; apply();
    if (window.matchMedia) { const rm = matchMedia('(prefers-reduced-motion: reduce)'); if (rm.addEventListener) rm.addEventListener('change', apply); }   // a escolha salva vale mais que a do sistema
    btns.forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.opt; set(k, !get(k)); saved[k] = get(k); paint();
      try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch (e) { /* armazenamento bloqueado: vale só nesta visita */ }
    }));
    const acts = $('pause-actions'), conf = $('pause-confirm');
    const ask = (on) => { acts.hidden = on; conf.hidden = !on; $(on ? 'btn-restart-no' : 'btn-restart').focus({ preventScroll: true }); };
    $('btn-restart').addEventListener('click', () => ask(true));
    $('btn-restart-no').addEventListener('click', () => ask(false));
    $('btn-restart-yes').addEventListener('click', () => {
      const g = G(); if (g.state !== 'paused') return;
      g.hearts = 3; g.retry = true; game().startStage(g.stage);
    });
    new MutationObserver(() => { if (!root.classList.contains('visible')) { acts.hidden = false; conf.hidden = true; } }).observe(root, { attributes: true, attributeFilter: ['class'] });
  })();

  /* ------------------------------------------------------------ toque: bloqueia o menu do sistema e monta o direcional flutuante */
  (function touchControls() {
    const stage = $('stage'), zone = $('joy-zone'), joy = $('joy');
    if (stage) stage.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('#stage')) e.preventDefault(); });
    document.addEventListener('selectstart', (e) => { if (e.target.closest && e.target.closest('#stage')) e.preventDefault(); });
    document.addEventListener('dragstart', (e) => e.preventDefault());
    if (zone) { zone.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false }); zone.addEventListener('contextmenu', (e) => e.preventDefault()); }
    if (!zone || !joy) return;
    const knob = joy.querySelector('.joy-knob');
    const KEYS = { l: 'ArrowLeft', r: 'ArrowRight', u: 'PadUp', d: 'ArrowDown' };
    const keys = () => (RC.game && RC.game.keys) || null;
    let pid = null, cx = 0, cy = 0, rad = 1, on = {}, centered = true;
    const noTap = () => { const p = game() && game().player; if (p) p.tapDir = 0; };
    function put(k, v) {
      const ks = keys(); if (!ks) return;
      if (v && !on[k] && (k === 'l' || k === 'r')) { if (!centered) noTap(); centered = false; }   // sem passar pelo centro não é toque duplo
      if (v) ks.add(KEYS[k]); else ks.delete(KEYS[k]);
      on[k] = v;
    }
    // o diálogo limpa `keys`: com o dedo parado não vem pointermove, então devolve as direções seguradas
    EV.on('drawHud', () => {
      const ks = keys(), g = G();
      if (pid === null || !ks || g.state !== 'playing' || g.dialogue) return;
      for (const k in KEYS) if (on[k] && !ks.has(KEYS[k])) { noTap(); ks.add(KEYS[k]); }
    });
    function clearKeys() { for (const k of Object.keys(KEYS)) put(k, false); }
    function rest() { joy.classList.remove('free', 'active'); joy.style.left = joy.style.bottom = ''; knob.style.removeProperty('--kx'); knob.style.removeProperty('--ky'); }
    function move(e) {
      let dx = e.clientX - cx, dy = e.clientY - cy;
      const len = Math.hypot(dx, dy) || 1, k = Math.min(1, len / rad);
      const nx = dx / len * k, ny = dy / len * k;
      knob.style.setProperty('--kx', `${nx * rad}px`); knob.style.setProperty('--ky', `${ny * rad}px`);
      if (Math.abs(nx) < 0.15) centered = true;
      put('l', nx < (on.l ? -0.22 : -0.38)); put('r', nx > (on.r ? 0.22 : 0.38)); put('u', ny < -0.55); put('d', ny > 0.55);
    }
    zone.addEventListener('pointerdown', (e) => {
      if (pid !== null) return;
      e.preventDefault(); pid = e.pointerId; centered = true;
      try { zone.setPointerCapture(pid); } catch (err) { /* ok */ }
      const sr = stage.getBoundingClientRect(), jr = joy.getBoundingClientRect(), s = jr.width;
      rad = s / 2;
      // a base nasce sob o polegar, sem sair da área do joystick
      const zr = zone.getBoundingClientRect();
      cx = Math.min(Math.max(e.clientX, zr.left + rad + 4), zr.right - rad - 4);
      cy = Math.min(Math.max(e.clientY, zr.top + rad + 4), zr.bottom - rad - 4);
      joy.classList.add('free', 'active');
      joy.style.left = `${cx - rad - sr.left}px`; joy.style.bottom = `${sr.bottom - (cy + rad)}px`;
      move(e);
    });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === pid) { e.preventDefault(); move(e); } });
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; clearKeys(); rest(); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
    const dropFinger = () => { pid = null; clearKeys(); rest(); };
    window.addEventListener('blur', dropFinger);
    document.addEventListener('visibilitychange', () => { if (document.hidden) dropFinger(); });
  })();

  /* altura visível real (visualViewport acompanha a barra do Safari subindo/descendo) e bloqueio de zoom por gesto */
  (function viewportFit() {
    const root = document.documentElement, vv = window.visualViewport;
    const fit = () => root.style.setProperty('--vh', `${(vv ? vv.height : window.innerHeight) * 0.01}px`);
    fit();
    window.addEventListener('resize', fit); window.addEventListener('orientationchange', () => setTimeout(fit, 120));
    if (vv) vv.addEventListener('resize', fit);
    ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => document.addEventListener(ev, (e) => e.preventDefault(), { passive: false }));
    // Safari ignora user-scalable=no: toque duplo nos controles/jogo dava zoom. Só barra o 2º toque rápido nessas áreas,
    // para não engolir o clique dos botões de menu (esses já usam touch-action:manipulation).
    let lastEnd = 0;
    document.addEventListener('touchend', (e) => {
      const now = Date.now(), t = e.target;
      if (now - lastEnd < 400 && t.closest && t.closest('.touch, canvas#game, .dlg')) e.preventDefault();
      lastEnd = now;
    }, { passive: false });
    document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  })();

  RC.hud = { setObjective, complete, dialogue, banner, combo, card };
})();
