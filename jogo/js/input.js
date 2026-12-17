/* Rei da Castanha — entrada: teclado, toque (botões e direcional da tela) e controle (Gamepad API).
   Converte tudo em códigos de tecla no conjunto `keys` do jogo e chama o fluxo de telas por RC.game. */
(function () {
  'use strict';
  const RC = window.RC, API = RC.game, PH = RC.PHYS, AU = RC.audio;
  const { ATK, DASH } = RC.TUNING;
  const $ = (id) => document.getElementById(id);
  const { G, player, keys, ui, show, toast, togglePause: rawPause, toTitle, startStage, beginRun, moveFocus, topScreen, syncMusic } = API;

  // celular em retrato: o aviso "gire o aparelho" cobre o jogo, então nada de retomar por baixo dele
  const portrait = matchMedia('(pointer:coarse) and (orientation:portrait)');
  const togglePause = () => { if (portrait.matches && G.state === 'paused') return; rawPause(); };

  /* ---------------------------------------------------------------- entrada */
  const kbTap = { d: 0, t: -9 };
  window.addEventListener('keydown', (e) => {
    const handled = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW', 'Escape', 'KeyP', 'Enter', 'KeyJ', 'KeyS', 'ShiftLeft', 'ShiftRight', 'KeyL'];
    const t = e.target, onField = !!t && /INPUT|TEXTAREA/.test(t.tagName), onButton = !!t && t.tagName === 'BUTTON';
    if (handled.includes(e.code) && !(onField && e.code !== 'Escape')) e.preventDefault();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) togglePause(); return; }
    if (e.code === 'Enter' && G.state === 'title' && !onButton) { $('btn-play').click(); return; }
    if (topScreen()) {
      document.body.classList.add('kbd-nav');
      if (e.code === 'Tab') { e.preventDefault(); moveFocus(e.shiftKey ? -1 : 1); return; }   // Tab gira dentro da tela
      // Enter/Espaço apertam o botão focado; as setas andam entre os botões da tela de cima.
      if (onButton && (e.code === 'Enter' || e.code === 'Space')) { if (!e.repeat) t.click(); return; }
      const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.code];
      if (step && !(onField && (e.code === 'ArrowLeft' || e.code === 'ArrowRight'))) { moveFocus(step); return; }
    }
    if (!e.repeat && (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW')) { player.buf = PH.BUFFER; }
    if (!e.repeat && e.code === 'KeyJ' && G.state === 'playing') player.atkBuf = ATK.BUF;          // um só botão de tabefe
    // toque duplo no teclado direto no evento: toques rápidos demais para caber entre dois quadros também valem
    const tapD = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[e.code];
    if (tapD && !e.repeat && G.state === 'playing') {
      const now = performance.now() / 1000;
      if (kbTap.d === tapD && now - kbTap.t < DASH.TAP) { player.rollReq = true; kbTap.d = 0; player.tapDir = 0; } else { kbTap.d = tapD; kbTap.t = now; }
    }
    keys.add(e.code);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); if (G.state === 'playing') togglePause(); });
  const touchResets = [];                      // um por botão de toque: solta a tecla E esquece o dedo (pid), senão o botão não responde mais
  const releaseTouchButtons = () => touchResets.forEach((f) => f());
  // trocar de aba/app no celular nem sempre dispara 'blur': solta as teclas e pausa também ao esconder a página
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    keys.clear();
    releaseTouchButtons();
    if (G.state === 'playing') togglePause();
  });
  window.addEventListener('mousemove', (e) => { G.mouseX = e.clientX / innerWidth; });
  window.addEventListener('pointerdown', () => document.body.classList.remove('kbd-nav'));
  // celular em retrato: o aviso "gire o aparelho" cobre o jogo, então pausa em vez de deixar rodando por baixo
  const pauseIfPortrait = () => { if (portrait.matches && G.state === 'playing') togglePause(); };
  portrait.addEventListener('change', pauseIfPortrait);
  RC.events.on('stageStart', pauseIfPortrait);   // girou durante o carregamento: a fase já nasce pausada
  // botões do HUD clicados com o mouse não podem guardar o foco, senão Espaço os aperta em vez de pular
  document.querySelectorAll('.hud-tools .tool').forEach((b) => b.addEventListener('click', () => { if (!topScreen()) b.blur(); }));

  /* ---------------------------------------------------------------- controle (Gamepad API, mapeamento padrão) */
  const pad = { prev: {}, navT: 0, on: false, lock: {}, menu: false };
  function pollPad(dt) {
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g && g.connected) : null;
    if (!gp) { if (pad.on) { ['PadLeft', 'PadRight', 'PadJump', 'PadDown', 'PadUp', 'PadDash'].forEach((k) => keys.delete(k)); pad.on = false; pad.prev = {}; } return; }
    pad.on = true;
    const btn = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, DZ = 0.4;
    const now = {
      a: btn(0), b: btn(1), x: btn(2), y: btn(3), start: btn(9), dash: btn(5) || btn(7) || btn(3),
      up: btn(12) || ay < -DZ, down: btn(13) || ay > DZ, left: btn(14) || ax < -DZ, right: btn(15) || ax > DZ
    };
    const hit = (k) => now[k] && !pad.prev[k];
    const top = topScreen();
    if (hit('start')) togglePause();
    else if (top) {
      document.body.classList.add('kbd-nav');
      const dir = now.left || now.up ? -1 : now.right || now.down ? 1 : 0;
      const fresh = hit('left') || hit('up') || hit('right') || hit('down');
      pad.navT -= dt;
      if (dir && (fresh || pad.navT <= 0)) { moveFocus(dir, true); pad.navT = fresh ? 0.4 : 0.15; }   // repetição ao segurar
      if (hit('a') && document.activeElement && document.activeElement.tagName === 'BUTTON') document.activeElement.click();
      if (hit('b') && G.state === 'paused') togglePause();
      else if (hit('b')) { const back = top.querySelector('[data-back]'); if (back) back.click(); }
    }
    const play = G.state === 'playing';
    // A/X usados num diálogo ou menu ficam travados até soltar (inclui o quadro em que ele fecha)
    const menu = !play || !!G.dialogue || !!top;
    for (const k of ['a', 'x']) pad.lock[k] = now[k] && (pad.lock[k] || menu || pad.menu);
    pad.menu = menu;
    const set = (k, v) => (v && play ? keys.add(k) : keys.delete(k));
    set('PadLeft', now.left); set('PadRight', now.right); set('PadJump', now.a && !pad.lock.a); set('PadDown', btn(13) || ay > 0.6); set('PadUp', btn(12) || ay < -0.6); set('PadDash', now.dash);
    if (play && hit('a') && !pad.lock.a) player.buf = PH.BUFFER;
    if (play && hit('x') && !pad.lock.x) player.atkBuf = ATK.BUF;
    pad.prev = now;
  }
  window.addEventListener('gamepadconnected', () => toast('Controle conectado', 1400));

  document.querySelectorAll('.touch-btn').forEach((b) => {
    const code = b.dataset.key; let pid = null;
    const down = (e) => {
      e.preventDefault(); if (pid !== null) return; pid = e.pointerId;
      try { b.setPointerCapture(pid); } catch (err) { /* ok */ }   // o dedo pode deslizar para fora sem soltar a tecla por engano
      keys.add(code); if (code === 'Space') player.buf = PH.BUFFER; if (code === 'KeyJ' && G.state === 'playing') player.atkBuf = ATK.BUF; b.classList.add('down');
    };
    const up = (e) => { if (e && e.pointerId !== undefined && e.pointerId !== pid) return; pid = null; keys.delete(code); b.classList.remove('down'); };
    touchResets.push(() => { pid = null; keys.delete(code); b.classList.remove('down'); });
    b.addEventListener('pointerdown', down); b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('lostpointercapture', up);
    // segurar o dedo não pode virar seleção de texto / menu de copiar e colar / arrastar
    ['contextmenu', 'selectstart', 'dragstart'].forEach((ev) => b.addEventListener(ev, (e) => e.preventDefault()));
    b.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  });
  window.addEventListener('blur', releaseTouchButtons);

  // o navegador só gera 'click' para o dedo primário: com o polegar no analógico, o outro dedo entra por pointerup
  function onTap(b, fn) {
    let last = -1e9;
    b.addEventListener('click', (e) => { if (e.timeStamp - last > 500) fn(); });
    b.addEventListener('pointerup', (e) => {
      if (e.pointerType !== 'touch' || e.isPrimary) return;
      if (!b.contains(document.elementFromPoint(e.clientX, e.clientY))) return;
      last = e.timeStamp; fn();
    });
  }
  $('btn-play').addEventListener('click', () => beginRun(0));
  $('btn-resume').addEventListener('click', togglePause);
  onTap($('btn-pause'), togglePause);
  $('btn-quit').addEventListener('click', () => { toTitle(); });
  onTap($('btn-sound'), () => {
    API.soundOn = !API.soundOn; syncMusic(); $('btn-sound').classList.toggle('off', !API.soundOn);
    $('btn-sound').setAttribute('aria-pressed', String(!API.soundOn));
  });
  // tela cheia no documento inteiro: o #stage continua 16:9 com tarja, em vez de esticar em 21:9 ou 16:10
  const root = document.documentElement;
  const fsIn = root.requestFullscreen || root.webkitRequestFullscreen, fsOut = document.exitFullscreen || document.webkitExitFullscreen;
  if (!fsIn || !fsOut || !(document.fullscreenEnabled || document.webkitFullscreenEnabled)) $('btn-full').hidden = true;   // iPhone
  else onTap($('btn-full'), () => {
    const p = document.fullscreenElement || document.webkitFullscreenElement ? fsOut.call(document) : fsIn.call(root);
    if (p && p.catch) p.catch(() => { /* negado pelo navegador */ });
  });
  $('done-next').addEventListener('click', () => {
    show(ui.done, false);
    if (G.stage >= 4) { $('win-stats').innerHTML = `<div><b>${G.totalNuts}</b><span>castanhas guardadas</span></div><div><b>${G.totalKills}</b><span>inimigos pisados</span></div>`; show(ui.win, true); G.state = 'won'; syncMusic(); if (AU) AU.sting('win'); }
    else startStage(G.stage + 1);
  });
  $('over-retry').addEventListener('click', () => { G.hearts = 3; G.retry = true; show(ui.over, false); startStage(G.stage); });
  $('over-menu').addEventListener('click', () => toTitle());
  $('win-again').addEventListener('click', () => { show(ui.win, false); toTitle(); });


  RC.input = { pollPad };
})();
