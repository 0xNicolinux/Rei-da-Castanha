/* Rei da Castanha: história e missões (uma principal + um desafio extra por fase).
   Tom: épico com zoeira. Cada fase abre com um cartão de narrador e é desfeita por uma fala cômica.
   Plugado via RC.events / RC.game. Usa RC.hud, RC.props, RC.setpieces e RC.enemies. */
(function () {
  'use strict';
  const RC = window.RC, EV = RC.events;
  let GM = null;                               // RC.game (nasce depois do boot do game.js)
  const api = () => (GM = GM || RC.game);

  /* ------------------------------------------------------------ progresso da corrida */
  const run = { main: [false, false, false, false, false], side: [false, false, false, false, false], nozGag: false };
  let M = null;                                // missão da fase atual

  /* ------------------------------------------------------------ roteiro (pt-BR)
     Como escrever aqui (teatro + roteiro de jogo):
     - Objetivo/obstáculo (Stanislavski): em toda cena o Rei QUER uma coisa concreta; o outro atrapalha.
     - Status (Johnstone, "Impro"): o Rei é rei mas joga baixo (afobado, atropela, grita); o Urubu é
       carniceiro mas joga alto (calmo, minúsculo, frase curta, pausa). A graça mora nessa diferença.
     - A piada sai da situação, não de trocadilho. Ninguém explica o óbvio. Cada fala empurra a cena.
     - Ninguém fala o que sente: a Noz diz "demorou" em vez de "obrigada".
     Falas de até ~90 caracteres (caixa de diálogo de celular).
     Capanga Ursinho: terceirizado, só quer bater o ponto. Mel: negocia tudo. Noz: uma palavra resolve.
     Gambá: caminhoneiro calado; não dirige no escuro desde "aquela vez".
     Barão Ogro: ogro de porrete, ídolo esquecido, carente, acha que tudo é show business; os ursos são capangas dele. */
  const L = (e, t) => ({ e, t });             // fala com emoção: angry | happy | shock
  const D = (who, portrait, ...lines) => ({ who, portrait, lines });
  const URUBU = 'Urubu Fofoqueiro';
  const CARDS = [
    ['Todo dia o Rei conta o estoque antes do café.', 'Hoje ele contou até zero'],
    ['O Barão Ogro marcou um show.', 'O Rei não foi convidado. Vai mesmo assim'],
    ['No Cipoal, chão é boato.', 'Quem erra o cipó toma banho'],
    ['A gangue apagou os lampiões e subiu as pontes.', 'O Gambá não dirige no escuro. Nunca mais'],
    ['Lua cheia, palco montado, ingresso roubado.', 'O Barão já está passando o som']
  ];
  const INTRO = [
    [D('Rei', 'rei', L('shock', 'Não. Não, não, não. Tinha doze mil castanhas aqui ontem. Eu contei. Duas vezes.')),
      D('Rei', 'rei', L('angry', 'QUEM FOI? Quem entra na toca de um rei e leva tudo? TUDO!')),
      D(URUBU, 'corvo', 'bom dia.'),
      D('Rei', 'rei', 'Você mora em cima da minha toca. Você viu.'),
      D(URUBU, 'corvo', 'vi.'),
      D('Rei', 'rei', 'E ficou olhando?!'),
      D(URUBU, 'corvo', 'fiquei. ele demorou umas três horas. foi bonito de ver.'),
      D('Rei', 'rei', 'Quem. Foi.'),
      D(URUBU, 'corvo', 'grandão, marrom, cheiro de mel. saiu arrastando um saco pela trilha.', 'foi pra lá, ó. não é muito rápido.'),
      D('Rei', 'rei', L('angry', 'Um urso. Na minha despensa. ...EI! VOLTA AQUI COM ISSO!'))],
    [D(URUBU, 'corvo', 'então o plano é invadir um show.'),
      D('Rei', 'rei', 'Não é invadir. É aparecer. Com uma guitarra. Tocando mais alto que ele.'),
      D(URUBU, 'corvo', 'você não tem guitarra.'),
      D('Rei', 'rei', L('angry', 'Eu SEI que eu não tenho guitarra!')),
      D(URUBU, 'corvo', 'o Barão tinha uma. quebrou no ensaio e largou os pedaços por aí.', 'a corda ficou num galho lá no alto. a palheta caiu no lago.'),
      D('Rei', 'rei', 'E o resto?'),
      D(URUBU, 'corvo', 'o amplificador tá numa ilha. a ponte tá levantada. tem uma alavanca em algum lugar.'),
      D('Rei', 'rei', L('angry', 'Quem quebra UMA guitarra em QUATRO biomas?'))],
    [D('Rei', 'rei', 'Presas desde ontem. ONTEM! E eu lá catando palheta.'),
      D(URUBU, 'corvo', 'a gangue quer resgate.'),
      D('Rei', 'rei', 'Quanto? Quanto eles querem? Eu pago. Não tenho, mas pago.'),
      D(URUBU, 'corvo', 'pelo que ouvi, a Mel tá negociando o preço lá de dentro.'),
      D('Rei', 'rei', 'Claro que tá.'),
      D(URUBU, 'corvo', 'o Cipoal não tem chão. é cipó ou é água.'),
      D('Rei', 'rei', L('angry', 'Eu odeio altura. Eu odeio água. Aguenta, Mel. Aguenta, Noz. Tô indo.'))],
    [D('Gambá', 'texugo', 'Não dirijo no escuro.'), D('Rei', 'rei', 'Por quê?'), D('Gambá', 'texugo', 'Já dirigi.'),
      D('Rei', 'rei', '...Tá. Eu acendo os lampiões e baixo as pontes. Sozinho. Você vem atrás.'), D('Gambá', 'texugo', 'Devagar.'),
      D('Rei', 'rei', L('angry', 'Eu TÔ devagar! Eu tô calmíssimo! Olha como eu tô calmo!'))],
    [D('Irmã Mel', 'irma1', 'Depois do lago é o festival. Tem cambista vendendo ingresso a três castanhas. As tuas.'),
      D('Rei', 'rei', 'Cambista com o meu estoque. Que beleza. Eu sou a atração, Mel! Rei não paga ingresso!'), D('Irmã Noz', 'irma2', 'Paga.'),
      D('Irmã Mel', 'irma1', 'Já paguei o teu. Tá anotado.'), D('Rei', 'rei', L('angry', 'Pega o baixo, Noz. Hoje o Barão desce daquele palco.'))]
  ];
  /* gag das nozes: o "Rei da Castanha" passa o jogo catando noz (o fruto tem chapeuzinho) e nega até o fim */
  const NOZ_GAG = [D(URUBU, 'corvo', 'posso falar uma coisa?'), D('Rei', 'rei', 'Não.'),
    D(URUBU, 'corvo', 'isso que você tá pegando é noz.'), D('Rei', 'rei', 'É castanha.'),
    D(URUBU, 'corvo', 'tem chapeuzinho.'), D('Rei', 'rei', 'É castanha importada.'),
    D(URUBU, 'corvo', 'importada de onde?'), D('Rei', 'rei', L('angry', 'Da minha despensa! Próxima pergunta!')),
    D(URUBU, 'corvo', '...rei da castanha.', 'tá bom.'),
    D('Rei', 'rei', L('angry', 'Eu falei NÃO!'))];
  const BOSS_INTRO = [D('Barão Ogro', 'barao', 'Sua Majestade! Na primeira fila! Eu sabia que você não ia perder.'),
    D('Rei', 'rei', 'Doze mil castanhas, Barão.'),
    D('Barão Ogro', 'barao', 'Ninguém vem ver o Barão de graça. Mas com comida liberada, veio a floresta inteira!'),
    D('Rei', 'rei', L('angry', 'Comida MINHA! Eu não durmo há três dias!')),
    D('Barão Ogro', 'barao', L('angry', 'É show business, baixinho! Luzes!'))];
  const RHYME = [D('Barão Ogro', 'barao', L('angry', 'Eu sou o Barão, o dono do refrão! Você é rei de despensa vazia, irmão!')),
    D('Barão Ogro', 'barao', L('angry', 'Rimo com trovão, com furacão, com... com... requeijão!'), 'Não, pera. Essa não valeu.')];
  const DONE = [
    [D('Rei', 'rei', L('shock', '"Barão Ogro: o retorno. Comida liberada." Ele me roubou... pra fazer um SHOW?')),
      D(URUBU, 'corvo', 'ninguém ia num show dele de graça. agora vão. comendo o seu estoque.'),
      D('Rei', 'rei', 'Eu vou nesse show.'), D(URUBU, 'corvo', 'vai comprar ingresso?'),
      D('Rei', 'rei', L('angry', 'Eu vou subir naquele palco e arrancar o microfone da mão dele.'))],
    [D('Rei', 'rei', L('happy', 'Corda, palheta, amplificador. Eu tenho uma guitarra!'), 'Eu não sei tocar guitarra.'),
      D(URUBU, 'corvo', 'suas irmãs sabem.'),
      D('Rei', 'rei', 'A Mel e a Noz! Isso! Cadê elas?'),
      D(URUBU, 'corvo', 'numa gaiola. no Cipoal. a gangue do Barão levou ontem.'),
      D('Rei', 'rei', L('shock', 'ONTEM?! E você me fala AGORA?')),
      D(URUBU, 'corvo', 'você tava ocupado. contando castanha.')],
    [D('Irmã Mel', 'irma1', 'O Gambá leva a gente pro festival. O frete eu acerto. Com o teu dinheiro.'), D('Irmã Noz', 'irma2', 'Eu toco baixo.'),
      D('Rei', 'rei', L('happy', 'E eu fico na frente, que é o instrumento mais difícil. ...Depois. Minhas pernas não voltaram.'))],
    [D('Gambá', 'texugo', 'Chegamos.'), D('Rei', 'rei', 'Só isso? Eu acendi lampião, baixei ponte, apanhei de besouro! Quase morri!'),
      D('Gambá', 'texugo', '...Chegamos, Majestade.')],
    [D('Barão Ogro', 'barao', L('shock', 'Sabe quantas vezes me chamaram pra tocar em dez anos? Nenhuma. Nem em chá de bebê.')),
      D('Rei', 'rei', 'Você roubou doze mil castanhas porque ninguém te chamou pra tocar?'),
      D('Barão Ogro', 'barao', 'Falando assim parece ruim.'),
      D('Rei', 'rei', 'O Rei não perdoa. O Rei divide. E você carrega o amplificador de volta. Nas costas.'),
      D('Barão Ogro', 'barao', L('happy', 'Roadie! Aceito! Tem crachá?'))]
  ];
  const EPILOGUE = ['Doze mil nozes de volta à despensa.', 'Ninguém teve coragem de corrigir o Rei'];
  const TITLE = ['Pega ladrão', 'Peças da guitarra', 'As duas irmãs', 'Estrada escura', 'Duelo no palco'];
  const SIDE_NAME = ['Castanhas douradas', 'Castanhas douradas', 'Castanhas douradas', 'Castanhas douradas', 'Castanhas douradas'];
  const SIDE_TXT = Array.from({ length: 5 }, () => () => `ache as 3 castanhas douradas escondidas (${Math.min(3, M.gold)}/3)`);


  /* ------------------------------------------------------------ diálogo (HUD ou caixa simples) */
  let dlgDepth = 0, fb = null;
  function fallbackDialogue(o) {
    return new Promise((res) => {
      if (!fb) {
        fb = document.createElement('div');
        fb.setAttribute('style', 'position:fixed;left:50%;bottom:7%;transform:translateX(-50%);max-width:70vw;min-width:260px;padding:12px 18px;background:rgba(20,12,8,.9);color:#ffe9b8;border:3px solid #e8a33d;border-radius:12px;font:700 18px "Nunito",sans-serif;z-index:60;display:none;text-align:left');
        document.body.appendChild(fb);
      }
      let i = 0, timer = 0, done = false;
      const next = () => {
        clearTimeout(timer);
        if (i >= o.lines.length) { done = true; fb.style.display = 'none'; window.removeEventListener('keydown', onKey, true); fb.onclick = null; res(); return; }
        fb.innerHTML = `<div style="color:#ffb84d;font-size:14px;margin-bottom:4px">${o.speaker}</div>${o.lines[i++]}<div style="opacity:.6;font-size:12px;margin-top:6px">Enter / toque para continuar</div>`;
        fb.style.display = 'block';
        timer = setTimeout(next, 3800);
      };
      const onKey = (e) => { if (['Enter', 'Space', 'KeyJ', 'KeyX'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); if (!done) next(); } };
      window.addEventListener('keydown', onKey, true); fb.onclick = next; fb.style.pointerEvents = 'auto';
      next();
    });
  }
  async function say(seq) {
    const g = api(); if (!g) return;
    dlgDepth++; g.G.dialogue = true;
    try {
      for (const d of seq) {
        if (g.G.state !== 'playing' && g.G.state !== 'paused') break;
        const o = { speaker: d.who, lines: d.lines, portrait: d.portrait };
        try {
          if (RC.hud && typeof RC.hud.dialogue === 'function') { if (await RC.hud.dialogue(o) === 'skip') break; } else await fallbackDialogue(o);
        } catch (err) { console.error(err); }
      }
    } finally {
      if (--dlgDepth <= 0) { dlgDepth = 0; g.G.dialogue = false; g.player.atkBuf = 0; g.player.buf = 0; }
    }
  }

  function cheer(text) {
    const g = api();
    if (RC.hud && typeof RC.hud.complete === 'function') RC.hud.complete(text); else g.toast(text, 2200);
    g.jingle('checkpoint');
  }
  function objective() {
    const g = api(); if (!g || !M) return;
    if (g.G.state === 'boot' || g.G.state === 'title') { clearObjective(); return; }
    const o = M.done ? { title: TITLE[M.s], text: M.doneText || 'Pronto! Vá ao caminhão.', cur: 1, max: 1 }
      : { title: TITLE[M.s], text: M.text(), cur: M.cur(), max: M.max };
    const extra = run.side[M.s] ? 'Extra feito! +1 coração' : 'Extra: ' + SIDE_TXT[M.s]();
    if (RC.hud && typeof RC.hud.setObjective === 'function') RC.hud.setObjective({ title: o.title, text: o.text, extra, extraDone: !!run.side[M.s], cur: o.cur, max: o.max });
  }
  function clearObjective() { if (RC.hud && typeof RC.hud.setObjective === 'function') RC.hud.setObjective(null); }
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  /* espera o jogo sair da pausa; false se a fase mudou (ou acabou) enquanto esperava */
  async function resumed(m) {
    while (M === m && api().G.state === 'paused') await sleep(150);
    return M === m && api().G.state === 'playing';
  }
  /* abertura da fase: o mundo congela já no primeiro quadro (o jogador não ganha controle e perde ele de novo);
     cartão do narrador e falas entram assim que o título da fase sai. Em "tentar de novo" pula tudo. */
  async function intro(stage, retry) {
    const g = api(); if (!g) return;
    if (retry) return;
    const m = M;
    g.G.dialogue = true;
    await sleep(1300);
    if (!(await resumed(m))) { if (M === m) g.G.dialogue = false; return; }
    const skipped = RC.hud && RC.hud.card && (await RC.hud.card(CARDS[stage][0], CARDS[stage][1], 4200)) === 'skip';
    if (!(await resumed(m))) return;
    if (skipped) g.G.dialogue = false; else await say(INTRO[stage]);
    if (stage === 0 && g.G.state === 'playing') g.toast(matchMedia('(pointer:coarse)').matches ? 'Bater: dá um tabefe nos bichos' : 'J: dá um tabefe nos bichos', 2600);
  }



  /* ------------------------------------------------------------ posicionamento */
  function npcRect(name, t) {
    const rc = api().rects, frames = [];
    for (let i = 1; i < 12; i++) if (rc[`${name}_${i}`]) frames.push(`${name}_${i}`); else if (i > 1) break;
    if (frames.length) return [rc[frames[Math.floor(t * 5) % frames.length]], frames[Math.floor(t * 5) % frames.length]];
    return rc[name] ? [rc[name], name] : [null, null];
  }
  const COL = { irma1: [1, 0.55, 0.7], irma2: [0.5, 0.75, 1], corvo: [0.35, 0.3, 0.5], texugo: [0.8, 0.8, 0.85] };
  function dotRect(x, y, w, h, col, add) {
    const g = api(), r = g.rects.dot; if (!r) return;
    g.R.sprite(g.atlas.set, r, x, y, w / r.w, h / r.h, { col, lit: 0, noSnap: true });
  }
  function glow(x, y, s, col) {
    const g = api(), r = g.rects.glow; if (!r) return;
    g.R.sprite(g.atlas.set, r, x - 32 * s, y - 32 * s, s, s, { col, lit: 0, noSnap: true });
  }
  /* os quadros das irmãs (90x58, herdados do Rei) têm 9 texels vazios abaixo dos pés e o corpo fora do centro
     (medido no atlas: pés na linha 48, corpo centrado perto da coluna 37). Sem isto elas flutuam ~18 px. */
  const FIG = { irma: { cx: 37, feet: 9 } };
  const figOf = (name) => FIG[(name.match(/^npc_(irma)/) || [])[1]] || null;
  function drawNpc(name, x, footY, t, flip, k) {
    const g = api(), [r, nm] = npcRect(name, t), Sk = g.S * (k || 1), fg = figOf(name), f = flip || 1;
    if (r) {
      const cx = fg ? (f > 0 ? fg.cx : r.w - fg.cx) : r.w / 2;             // coluna do corpo, já considerando o espelhamento
      g.spr(nm, x - cx * Sk, footY - r.h * Sk + (fg ? fg.feet * Sk : 0), f * Sk, Sk, { emit: 0.05 });
      return r.h * Sk;
    }
    const c = COL[name.replace('npc_', '')] || [1, 1, 1];            // boneco simples
    dotRect(x - 14, footY - 40, 28, 36, [c[0], c[1], c[2], 1]);
    dotRect(x - 11, footY - 62, 22, 22, [c[0] * 1.1, c[1] * 1.1, c[2] * 1.1, 1]);
    dotRect(x - 6 + (flip || 1) * 3, footY - 54, 4, 4, [0.1, 0.1, 0.1, 1]);
    return 62;
  }

  /* irmã seguindo o Rei: corrida (6 quadros) quando anda, quadro de salto no ar, respirar quando parada */
  function drawSister(f, t) {
    const g = api(), moving = f.speed > 30 || f.air;
    const nm = !moving ? null : f.air ? `${f.name}_run_2` : `${f.name}_run_${1 + (Math.floor(f.runT) % 6)}`;
    const r = nm && g.rects[nm];
    if (!r) { drawNpc(f.name, f.x, f.y, t, f.dir || 1); return; }
    const flip = f.dir || 1;
    const fg = FIG.irma, cx = flip > 0 ? fg.cx : r.w - fg.cx;
    g.spr(nm, f.x - cx * g.S, f.y - r.h * g.S + fg.feet * g.S, flip * g.S, g.S, { emit: 0.05 });
  }

  /* ------------------------------------------------------------ utilidades de posição */
  const gTop = (x) => api().groundTop(Math.floor(x / 32));
  const solidX = (x) => {                       // coluna firme (sem fosso por perto) mais próxima e longe de lampiões de retorno
    let k = 0; const solid = (xx) => gTop(xx) < 1e8;
    const cps = (api().G.lv && api().G.lv.checkpoints) || [];
    for (let i = 0; i < 12 && cps.some((c) => Math.abs(c.x - x) < 200); i++) x += 96;
    x = Math.round(x / 32) * 32;
    while (k < 60 && !(solid(x - 32) && solid(x) && solid(x + 32))) { k++; x += (k % 2 ? 1 : -1) * k * 32; }
    return x;
  };
  /* ponto de emboscada: chão plano e firme em toda a patrulha, o mais perto de x (sem voltar para antes de min) */
  const ambushX = (x, min) => {
    const cps = api().G.lv.checkpoints || [];
    const ok = (xx) => {
      const y = gTop(xx);
      if (y >= 1e8 || xx < min || cps.some((c) => Math.abs(c.x - xx) < 200)) return false;
      for (let c = Math.floor((xx - 90) / 32); c <= Math.floor((xx + 140) / 32); c++) if (gTop(c * 32) !== y) return false;
      return true;
    };
    x = solidX(x);
    for (let d = 0; d < 1600; d += 32) { if (ok(x + d)) return x + d; if (ok(x - d)) return x - d; }
    return null;
  };
  /* altura do caminho para quem anda no chão (urso do saco, gangue da fuga): chão firme ou ponte abaixada.
     Sobre água ou buraco não existe chão: devolve um arco de pulo entre a última e a próxima beirada firme,
     para eles saltarem o vão em vez de andar por cima da água. */
  const solidY = (x) => (RC.mech ? RC.mech.solidAt(x) : (gTop(x) < 1e8 ? gTop(x) : null));
  function pathY(x) {
    const y = solidY(x); if (y !== null) return y;
    let l = null, r = null;
    for (let d = 16; d < 900 && (!l || !r); d += 16) {
      if (!l) { const v = solidY(x - d); if (v !== null) l = [x - d, v]; }
      if (!r) { const v = solidY(x + d); if (v !== null) r = [x + d, v]; }
    }
    if (!l || !r) return (l || r || [0, M.lv.goal.y])[1];
    const k = (x - l[0]) / (r[0] - l[0]), span = r[0] - l[0];
    return l[1] + (r[1] - l[1]) * k - Math.sin(k * Math.PI) * Math.min(150, 50 + span * 0.35);
  }
  const ITEM_NAMES = ['item_corda', 'item_palheta', 'item_amp', 'item_chave', 'item_panfleto', 'item_saco'];
  const need = (n) => { const r = api().rects; if (!r[n]) { console.error('[missions] sprite ausente no atlas: ' + n); return null; } return r[n]; };

  /* ------------------------------------------------------------ definição das missões */
  function newMission(s, lv) {
    const mi = lv.mission || {};
    const m = { s, lv, done: false, doneText: '', items: [], cur: () => 0, max: 1, text: () => '', nHurt: 0, gold: 0, t0: 0 };
    if (s === 0) {                                              // pega o urso do saco: ele espera em 3 pontos fixos
      const pts = mi.runner;
      m.pts = pts; m.runner = { x: pts[0], y: gTop(pts[0]), state: 'wait', catches: 0, dir: 1, leak: 0, t: 0 };
      m.flyer = null;
      m.max = 3; m.cur = () => m.runner.catches;
      m.text = () => (m.flyer ? 'Pegue o panfleto que o urso largou' : `Alcance o urso que levou o saco e dê um tabefe (${m.runner.catches}/3)`);
    } else if (s === 1) {                                       // guitarra: corda (copa), palheta (lago), amplificador (ilha)
      m.items = [
        { kind: 'item_corda', label: 'corda', x: mi.corda.x, y: mi.corda.y, got: false, hint: 'corda (nas copas)' },
        { kind: 'item_palheta', label: 'palheta', x: mi.palheta.x, y: mi.palheta.y, got: false, hint: 'palheta (fundo do lago)' },
        { kind: 'item_amp', label: 'amplificador', x: mi.amp.x, y: mi.amp.y, got: false, hint: 'amplificador (depois da ponte)' }
      ];
      m.max = 3; m.cur = () => m.items.filter((i) => i.got).length;
      m.text = () => 'Falta: ' + m.items.filter((i) => !i.got).map((i) => i.hint).join(', ');
    } else if (s === 2) {                                       // gaiolas penduradas + fuga
      m.cap = mi.cages.map((c, i) => ({ name: i ? 'npc_irma2' : 'npc_irma1', x: c.x, foot: c.foot, freed: false, state: 'hang', vy: 0, fy: 0, i }));
      m.trail = []; m.chase = null; m.escapeStarted = false; m.escapeEnd = mi.escapeEnd;
      m.max = 2; m.cur = () => m.cap.filter((c) => c.freed).length;
      m.text = () => (m.escapeStarted ? 'Corra para o caminhão! A gangue vem atrás' : `Pule e dê um tabefe nas gaiolas (${m.cur()}/2)`);
    } else if (s === 3) {                                       // escolta do caminhão
      m.lamps = mi.lamps.map((x, i) => ({ x, y: gTop(x), lit: false, i, amb: mi.ambush.includes(i) }));
      const n = m.lamps.length;
      m.truck = { x: lv.start.x + 160, y: gTop(lv.start.x + 160), hits: 0, hitCd: 0, why: '', moving: 0, wob: 0 };
      m.max = n; m.cur = () => m.lamps.filter((l) => l.lit).length;
      m.text = () => `Acenda os lampiões (${m.cur()}/${n})${m.truck.why ? '. ' + m.truck.why : ''}`;
    } else {                                                    // chefe no palco
      m.boss = null; m.spawned = false; m.hurtAtBoss = 0;
      m.max = 1; m.cur = () => (m.done ? 1 : 0); m.text = () => 'Vença o Barão no palco';
    }
    return m;
  }

  function awardSide() {
    const g = api(), s = M.s;
    if (run.side[s]) return;
    run.side[s] = true;
    if (g.G.hearts < g.G.maxHearts) { g.G.hearts++; g.renderHearts(); }
    cheer('As 3 castanhas douradas! +1 coração');
    g.burst('spark', g.player.x + 10, g.player.y, 16, 260, { col: [1, 0.5, 0.6], life: 0.7 });
    objective();
  }
  function completeMain() {
    if (M.done) return;
    M.done = true; run.main[M.s] = true;
    const g = api();
    cheer('Missão cumprida: ' + TITLE[M.s]);
    g.burst('spark', g.player.x + 10, g.player.y, 24, 300, { col: [1, 0.85, 0.4], life: 0.8 });
    M.doneText = M.s === 4 ? 'Pegue as castanhas e suba no caminhão' : 'Agora é só chegar ao caminhão';
    objective();
    const s = M.s, m = M;
    setTimeout(async () => {
      if (!(await resumed(m))) return;
      await say(DONE[s]);
      if (s === 4) { rainNuts(); M.roadie = true; }
    }, 700);
  }
  function rainNuts() {
    const g = api(), G = g.G, px = g.player.x;
    for (let i = 0; i < 18; i++) G.nuts.push({ x: px - 260 + i * 30, y: -20 - (i % 4) * 30, golden: i % 6 === 0, taken: false, ph: 0, mag: false, vy: 40, drop: true });
  }
  const CATCH = [
    [D('Capanga Ursinho', 'capanga', L('shock', 'Ai! Pera aí, pera aí! Eu só carrego, quem manda é outro!')), D('Rei', 'rei', L('angry', 'Então larga o saco e fala quem manda!'))],
    [D('Capanga Ursinho', 'capanga', 'De novo? Moço, eu ganho por hora. Isso aqui não tá valendo a pena.')],
    [D('Capanga Ursinho', 'capanga', L('shock', 'Tá bom, tá bom! Foi o Barão! O Barão Ogro!'), 'Tá tudo nesse papel aí. Não conta que fui eu, pelo amor.')]
  ];
  const PART_LINE = { item_corda: 'Uma corda. Um problema a menos. Sobram uns quarenta.', item_palheta: 'Mergulhei num lago por causa de uma palheta. Essa é a minha vida agora.', item_amp: L('happy', 'O amplificador! Pesa mais do que eu. Mas é meu. Agora é meu.') };

  /* ------------------------------------------------------------ eventos */
  EV.on('stageLoaded', (lv) => {
    const g = api(); if (!g) return;
    const s = Math.max(0, Math.min(4, g.G.stage));
    run.main[s] = false; run.side[s] = false;
    M = newMission(s, lv);
    g.G.dialogue = false; g.G.holdResults = false; dlgDepth = 0;
    g.G.finishBlock = () => {
      if (!M || M.done) return null;
      if (M.s === 4 && !M.boss) return null;
      return M.s === 4 ? 'O Barão ainda está no palco!' : `Antes do caminhão: ${M.text().toLowerCase()}`;
    };
    objective();
  });
  EV.on('runStart', () => { run.main.fill(false); run.side.fill(false); run.nozGag = false; });
  EV.on('stageStart', (stage) => {
    const g = api(), retry = !!(g && g.G.retry); if (g) g.G.retry = false;
    objective();
    intro(stage, retry);
  });
  EV.on('playerHurt', () => { if (M) { M.nHurt++; objective(); } });
  // gag das nozes: na 1ª fase, depois das primeiras dez, o Urubu solta a verdade (uma vez por corrida)
  EV.on('nutTaken', () => {
    const g = api();
    if (!M || M.s !== 0 || run.nozGag || g.G.dialogue || g.G.collected < 10) return;
    run.nozGag = true; setTimeout(() => { if (g.G.state === 'playing' && !g.G.dialogue) say(NOZ_GAG); else run.nozGag = false; }, 600);
  });
  EV.on('nutTaken', (n) => { if (M && n.secret) { M.gold++; api().toast(`Castanha dourada! ${Math.min(3, M.gold)}/3`, 1500); if (M.gold >= 3) awardSide(); else objective(); } });
  EV.on('bossDefeated', () => { if (M && M.s === 4) completeMain(); });
  EV.on('finish', () => {
    if (!(M && M.s === 4 && RC.hud && RC.hud.card)) return;
    const g = api(), m = M;
    g.G.holdResults = true;                    // game.js só mostra os resultados depois do epílogo
    setTimeout(async () => {
      while (M === m && g.G.state === 'paused') await sleep(150);
      if (M === m && (g.G.state === 'playing' || g.G.state === 'finished')) await RC.hud.card(EPILOGUE[0], EPILOGUE[1], 5200);
      if (M === m) g.G.holdResults = false;
    }, 900);
  });

  EV.on('update', (dt) => {
    const g = api(); if (!g || !M) return;
    const G = g.G, P = g.player, lv = M.lv, s = M.s;
    if (G.state !== 'playing' || G.dialogue) return;
    const near = (x, y, r) => Math.hypot(P.x + P.w / 2 - x, P.y + P.h / 2 - y) < r;
    const pickup = (it, onGet) => { if (!it.got && !it.hidden && !it.falling && near(it.x, it.y, 46)) { it.got = true; g.sfx('item', 0.4, 1.3); g.burst('spark', it.x, it.y, 14, 240, { col: [1, 0.9, 0.5], life: 0.5 }); onGet(it); objective(); } };
    const fall = (it) => {
      if (!it.falling) return;
      it.vy += 900 * dt; it.y += it.vy * dt;
      const sb = g.surfaceBelow(it.x, it.y - 16);
      if (it.y > sb - 22 && it.vy > 0) { it.y = sb - 22; it.vy = 0; it.falling = false; }
    };
    if (s === 0) {
      const r = M.runner; r.t += dt;
      if (r.state === 'flee' || r.state === 'gone') {
        const tx = r.state === 'gone' ? lv.goal.x + 400 : M.pts[r.catches];
        r.x += Math.min(340 * dt, Math.abs(tx - r.x)) * Math.sign(tx - r.x || 1);
        const firm = solidY(r.x) !== null && solidY(r.x - 40) !== null && solidY(r.x + 40) !== null;
        const ty = pathY(r.x); r.air = solidY(r.x) === null;
        r.y = r.air ? ty : r.y + (ty - r.y) * Math.min(1, dt * 16);          // degrau: sobe/desce suave; vão: arco de pulo
        // só derruba castanha em chão firme (nada some na água)
        r.leak -= dt; if (r.leak <= 0 && r.state === 'flee' && firm) { r.leak = 0.5; G.nuts.push({ x: r.x - 18, y: r.y - 34, golden: false, taken: false, ph: 0, mag: false, vy: -140, drop: true }); }
        if (Math.abs(tx - r.x) < 4) { if (r.state === 'gone') r.state = 'away'; else r.state = 'wait'; }
      } else if (r.state === 'wait') {
        const dx = P.x + P.w / 2 - r.x, dy = P.y + P.h - r.y;
        const hit = P.atk > 0 && Math.abs(dx) < 86 && Math.abs(dy) < 70 && dx * P.facing <= 14;
        const stomp = P.vy > 60 && Math.abs(dx) < 36 && dy < -10 && dy > -70;
        if (hit || stomp) {
          r.catches++; G.hitstop = 0.08; G.shake = Math.max(G.shake, 6); g.sfx('kill', 0.5, 1.2);
          g.burst('spark', r.x, r.y - 40, 18, 300, { col: [1, 0.8, 0.4], life: 0.5 });
          if (stomp) { P.vy = -420; P.jumping = false; }
          if (r.catches >= 3) {
            r.state = 'gone';
            m_flyer(r);
          } else r.state = 'flee';
          say(CATCH[r.catches - 1]); objective();
        }
      }
      if (M.flyer) { fall(M.flyer); pickup(M.flyer, () => completeMain()); }
    } else if (s === 1) {
      for (const it of M.items) { pickup(it, () => { say([D('Rei', 'rei', PART_LINE[it.kind])]); if (M.cur() >= M.max) completeMain(); }); }
    } else if (s === 2) {
      for (const c of M.cap) {
        if (c.state === 'hang') {
          const cy = c.foot - 110, dx = P.x + P.w / 2 - c.x, dy = P.y + P.h / 2 - cy;
          const hitWin = P.atk > 0 && Math.abs(dx) < 84 && Math.abs(dy) < 80;
          if (hitWin) { c.state = 'fall'; c.fy = c.foot - 56; c.vy = -120; G.hitstop = 0.06; g.sfx('punch', 0.4, 0.9); g.burst('spark', c.x, cy, 14, 240, { col: [1, 0.85, 0.5], life: 0.5 }); }
        } else if (c.state === 'fall') {
          c.vy += 1100 * dt; c.fy += c.vy * dt;
          if (c.fy >= c.foot) {
            c.fy = c.foot; c.state = 'free'; c.freed = true; g.sfx('kill', 0.5, 0.8); g.jingle('item'); G.shake = Math.max(G.shake, 6);
            g.burst('spark', c.x, c.foot - 40, 26, 320, { col: [1, 0.85, 0.5], life: 0.8 });
            g.burst('leaf', c.x, c.foot - 30, 8, 260, { name: 'crate_piece_1', g: 900, vr: 10, life: 1 });
            M.trail.push({ name: c.name, x: c.x, y: c.foot });
            say(c.i ? [D('Irmã Noz', 'irma2', 'Demorou.'), D('Rei', 'rei', 'Noz! Tá machucada? Te deram comida? Fala comigo!'), D('Irmã Noz', 'irma2', 'Tô falando. Demorou. Mas veio.')] : [D('Irmã Mel', 'irma1', 'Até que enfim! Pelo resgate te faço dez por cento no frete.'), D('Rei', 'rei', L('angry', 'Desconto?! Eu me pendurei num cipó por você, Mel!')), D('Irmã Mel', 'irma1', 'Tá, vinte. Mas não espalha.')]);
            objective();
            if (M.cur() >= M.max) startEscape();
          }
        }
      }
      // as irmãs não seguem o Rei: depois de soltas, correm direto para o caminhão (como o urso da fase 1),
      // saltando os vãos e a água pelo mesmo arco (pathY) e esperam lá, de frente para o Rei
      M.trail.forEach((f, i) => {
        f.wait = (f.wait === undefined ? 0.6 + i * 0.25 : f.wait) - dt;           // um respiro depois da gaiola: cada uma reage a seu tempo
        const tx = lv.goal.x - 56 - i * 54, ox = f.x;
        if (f.wait <= 0 && Math.abs(tx - f.x) > 3) {
          f.x += Math.min((250 - i * 14) * dt, Math.abs(tx - f.x)) * Math.sign(tx - f.x);
          f.dir = tx > f.x ? 1 : -1;
        } else if (f.wait <= 0) f.dir = -1;
        const ty = pathY(f.x); f.air = solidY(f.x) === null;
        f.y = f.air ? ty : f.y + (ty - f.y) * Math.min(1, dt * 16);                // degrau: sobe/desce suave; vão: arco de pulo
        const sp = Math.abs(f.x - ox) / Math.max(dt, 1e-4);
        f.speed = (f.speed || 0) + (sp - (f.speed || 0)) * Math.min(1, dt * 10);
        f.runT = (f.runT || 0) + dt * Math.min(16, 4 + f.speed / 22);
      });
      if (M.chase && !M.done) {
        const c = M.chase; c.t += dt; c.x += (175 + Math.min(30, c.t * 1.2)) * dt;
        c.x = Math.max(c.x, P.x - 700);                          // nunca fica longe demais: a pressão continua
        if (c.x + 34 > P.x && !P.dead) {                         // alcançou: derruba castanhas e empurra, sem tirar coração
          const lose = Math.min(5, G.collected); G.collected -= lose; g.renderNuts(); c.x = P.x - 460;
          P.vx = 320; P.vy = -360; P.grounded = false; G.shake = Math.max(G.shake, 8); g.sfx('hurt', 0.3);
          for (let k = 0; k < lose; k++) G.nuts.push({ x: P.x + 40 + k * 18, y: P.y, golden: false, taken: false, ph: k, mag: false, vy: -300, drop: true });
          g.toast(lose ? `A gangue te alcançou! Caíram ${lose} castanhas` : 'A gangue te alcançou!', 1400);
        }
        if (P.x + P.w / 2 > M.escapeEnd) { M.chase = null; completeMain(); }
      }
    } else if (s === 3) {
      const T = M.truck; T.hitCd -= dt;
      // lampiões
      for (const l of M.lamps) if (!l.lit && Math.abs(P.x + P.w / 2 - l.x) < 46 && Math.abs(P.y + P.h - l.y) < 110) {
        l.lit = true; g.sfx('item', 0.45, 0.9); g.jingle('checkpoint'); g.burst('spark', l.x, l.y - 70, 16, 220, { col: [1, 0.7, 0.3], life: 0.6 });
        if (l.amb) {
          const ex = ambushX(l.x + 340, l.x + 200);
          if (ex !== null) for (let k = 0; k < 2; k++) { const t2 = k ? 'hopper' : 'ant'; const e = g.makeEnemy({ type: t2, left: ex - 90 + k * 20, right: ex + 90 + k * 20, y: gTop(ex), speed: 80 }, 7 + k); G.enemies.push(e); }
          if (ex !== null) say([D('Capanga Ursinho', 'capanga', 'Ninguém falou que o caminhão tinha segurança!'), D('Gambá', 'texugo', 'Eu falei.')]);
        }
        objective();
      }
      // o caminhão anda atrás do Rei, e para se a estrada estiver escura ou bloqueada
      let why = '';
      const ahead = M.lamps.find((l) => !l.lit && l.x > T.x - 20 && l.x < T.x + 190);
      const block = G.enemies.find((e) => !e.dead && e.x + e.w > T.x - 30 && e.x < T.x + 260 && Math.abs((e.y + e.h) - T.y) < 80);
      const road = !RC.mech || [120, 200, 290].every((o) => RC.mech.solidAt(T.x + o) !== null);
      if (ahead) why = 'Estrada escura: acenda o lampião'; else if (!road) why = 'A ponte está levantada: abra o caminho'; else if (block) why = 'Bichos na estrada: tire eles do caminho'; else if (P.x < T.x + 60) why = 'Vá na frente do caminhão';
      if (why !== T.why) { T.why = why; objective(); }
      T.moving = why ? 0 : 1;
      if (T.moving) {
        T.x += 135 * dt; const gt = RC.mech ? RC.mech.solidAt(T.x + 60) : gTop(T.x + 60); if (gt !== null && gt < 1e8) T.y += (gt - T.y) * Math.min(1, dt * 12);
        T.wob += dt;
      }
      for (const e of G.enemies) if (!e.dead && T.hitCd <= 0 && e.x + e.w > T.x - 60 && e.x < T.x + 90 && Math.abs((e.y + e.h) - T.y) < 60) {
        T.hits++; T.hitCd = 1.2; e.stun = 0.6; e.kb = 400; g.sfx('hurt', 0.3, 0.7); g.burst('spark', T.x + 20, T.y - 40, 12, 240, { col: [1, 0.5, 0.3], life: 0.5 }); G.shake = Math.max(G.shake, 5); objective();
      }
      if (T.x > lv.goal.x - 420 && !M.done) completeMain();
    } else {
      if (!M.spawned && P.x > lv.goal.x - 760) {
        M.spawned = true; M.hurtAtBoss = M.nHurt;
        try { if (RC.enemies && typeof RC.enemies.spawnBoss === 'function') M.boss = RC.enemies.spawnBoss(lv.goal.x - 260) || null; } catch (err) { console.error(err); }
        if (M.boss) { objective(); say(BOSS_INTRO); }
        else completeMain();
      }
      if (M.boss && !M.done) {
        if (M.boss.hp <= 8 && !M.r1) { M.r1 = true; say([RHYME[0]]); }
        if (M.boss.hp <= 4 && !M.r2) { M.r2 = true; say([RHYME[1]]); }
        if (M.boss.dead || M.boss.defeated || M.boss.hp <= 0) completeMain();
      }
    }
    sideCheckLate();
  });
  function m_flyer(r) { M.flyer = { kind: 'item_panfleto', x: r.x, y: r.y - 40, vy: -260, falling: true, got: false, hidden: false }; }
  function startEscape() {
    M.escapeStarted = true;
    const P = api().player, m = M;
    M.chase = { x: P.x - 520, t: 0 };
    setTimeout(() => M === m && say([D('Irmã Mel', 'irma1', 'Ih. A gangue acordou. E trouxe os primos.'), D('Irmã Noz', 'irma2', 'Corre.'), D('Irmã Mel', 'irma1', 'Corre agora, reclama depois!')]), 900);
    objective();
  }
  function sideCheckLate() {}


  /* ------------------------------------------------------------ desenho */
  function frameOf(base, n, t, rate) { const rc = api().rects; for (let i = n; i >= 1; i--) if (rc[`${base}_${i}`]) { n = i; break; } return `${base}_${1 + (Math.floor(t * (rate || 5)) % n)}`; }
  function drawItem(name, x, y, t, scale) {                       // item com sprite real e animado: giro, balanço e brilho. Nunca um quadrado.
    const g = api(), c = ITEM_COL[name] || [1, 1, 1], bob = Math.sin(t * 3 + x * 0.02) * 4;
    const fr = `${name}_${1 + (Math.floor(t * 3 + x * 0.01) % 2)}`, r = need(fr); if (!r) return;
    glow(x, y + bob, 1.15, [c[0], c[1], c[2], 0.4 + 0.18 * Math.sin(t * 4 + x)]);
    const sc = g.S * (scale || 1), spin = 0.72 + 0.28 * Math.abs(Math.cos(t * 2.1 + x * 0.01));
    g.spr(fr, x - r.w * sc * spin / 2, y + bob - r.h * sc / 2, sc * spin, sc, { emit: 0.55 });
    const k = (t * 1.7 + x * 0.013) % 1;                          // estrelinha de brilho
    glow(x + Math.cos(k * 6.28) * 16, y + bob + Math.sin(k * 6.28) * 14, 0.22 * (1 - Math.abs(k - 0.5) * 2), [1, 1, 0.85, 0.9]);
  }
  const ITEM_COL = { item_corda: [0.8, 0.88, 1], item_palheta: [1, 0.8, 0.5], item_amp: [1, 0.85, 0.5], item_chave: [1, 0.9, 0.3], item_panfleto: [1, 0.85, 0.6], item_saco: [1, 0.8, 0.4] };
  function boss(x, footY, t, dir, sc, anim, tint, extra) {        // o Barão e seus capangas: mesmo sprite, escalas e tons diferentes
    const g = api(), nm = frameOf('bear_' + (anim || 'walk'), 6, t, 7), r = g.rects[nm]; if (!r) return;
    const k = (tint || [1, 1, 1]), br = (anim || 'walk') === 'idle' ? 1 + Math.sin(t * 2.4 + x * 0.01) * 0.025 : 1;   // parado: respira
    g.spr(nm, x - (dir > 0 ? 0 : -r.w * g.S * sc) - r.w * g.S * sc / 2 * (dir > 0 ? 1 : -1) * 1, footY - r.h * g.S * sc * br + 4, (dir > 0 ? -1 : 1) * g.S * sc, g.S * sc * br, Object.assign({ col: [k[0], k[1], k[2], 1], emit: 0.04 }, extra));
  }
  /* poleiro do Urubu perto do início: uma estaca com travessa (e a anteninha do "canal" dele), alta o bastante
     para ficar acima da fileira de castanhas. Entre os pontos de chão firme perto do começo, fica no mais
     afastado de castanhas, bichos e objetos. Antes ficava fixo em início + 300 px, atrás das castanhas. */
  const PERCH_H = 128;
  function urubuSpot(lv) {
    if (lv._urubu) return lv._urubu;
    const g = api();
    let best = null;
    for (let x = lv.start.x + 140; x < lv.start.x + 760; x += 8) {
      const c = Math.floor(x / 32);
      if (c < 1 || c + 1 >= lv.cols || lv.ground[c] < 0 || lv.ground[c - 1] !== lv.ground[c] || lv.ground[c + 1] !== lv.ground[c]) continue;
      if ((lv.water || []).some((w) => x > w.x0 - 30 && x < w.x1 + 30)) continue;
      const foot = lv.ground[c] * 32, py = foot - PERCH_H, cy = py - 30;          // centro do corpo do Urubu
      let d = 1e9;
      for (const n of lv.nuts) d = Math.min(d, Math.hypot(n.x - x, n.y - cy));
      for (const e of lv.enemies) d = Math.min(d, Math.abs(Math.max(e.left, Math.min(e.right, x)) - x) + 40);
      for (const p of lv.props || []) d = Math.min(d, Math.abs(p.x - x));
      for (const k of lv.checkpoints) d = Math.min(d, Math.abs(k.x - x));
      for (const p of lv.platforms) if (x > p.x - 40 && x < p.x + p.w + 40) d = Math.min(d, Math.abs(p.y - cy));
      const score = Math.min(d, 160) - (x - lv.start.x) * 0.02;                     // perto do início desempata
      if (!best || score > best.score) best = { x, foot, py, score };
    }
    lv._urubu = best || { x: lv.start.x + 300, foot: g.surfaceBelow(lv.start.x + 300, 0), py: g.surfaceBelow(lv.start.x + 300, 0) - PERCH_H };
    return lv._urubu;
  }
  function drawPerch(u, t) {
    const wood = [0.42, 0.27, 0.15, 1], dark = [0.22, 0.13, 0.07, 1];
    dotRect(u.x - 3, u.py, 6, u.foot - u.py + 4, wood); dotRect(u.x + 1, u.py, 2, u.foot - u.py + 4, dark);   // estaca
    dotRect(u.x - 22, u.py - 2, 44, 6, wood); dotRect(u.x - 22, u.py + 2, 44, 2, dark);                       // travessa
    dotRect(u.x + 18, u.py - 26, 2, 24, dark);                                                               // antena do "canal"
    glow(u.x + 19, u.py - 28, 0.18 + 0.06 * Math.sin(t * 5), [1, 0.25, 0.2, 0.9]);                           // luzinha "ao vivo"
  }
  EV.on('drawBehind', (t, cam) => {
    const g = api(); if (!g || !M || !g.rects || g.G.state === 'title') return;
    const vis = (x) => x > cam - 120 && x < cam + g.WW + 120;
    const lv = M.lv;
    const npc = M.s < 3 ? 'npc_corvo' : null;
    if (npc) { const u = urubuSpot(lv); if (vis(u.x)) { drawPerch(u, t); drawNpc(npc, u.x + 4, u.py + 2, t, -1); } }   // +4: o sprite do urubu tem folga no quadro
    if (M.s === 2) for (const c of M.cap) {
      if (!vis(c.x) || c.state === 'free') continue;
      const sw = Math.sin(t * 2 + c.i) * 3, bottom = c.state === 'hang' ? c.foot - 56 : c.fy;
      const cg = () => g.spr(`gaiola_${1 + (Math.floor(t * 2.2) % 2)}`, c.x - 36 + sw, bottom - 104, g.S, g.S, { emit: 0.05 });
      dotRect(c.x + sw * 0.4 - 1, bottom - 230, 3, 126, [0.55, 0.38, 0.18, 1]);                 // corda de onde a gaiola pende
      if (c.state === 'hang') {
        cg();                                                                                     // fundo e grades
        drawNpc(c.name, c.x + sw, bottom - 8, t, c.i ? -1 : 1, 0.78);              // a irmã dentro, de frente para as grades
        g.spr(`gaiola_${1 + (Math.floor(t * 2.2) % 2)}`, c.x - 36 + sw, bottom - 104, g.S, g.S, { emit: 0.05, col: [1, 1, 1, 0.55] });   // grades por cima dela
      } else cg();
    }
    if (M.s === 3) for (const l of M.lamps) {
      if (!vis(l.x)) continue;
      const pr = g.rects.post, lr = g.rects[l.lit ? 'lantern_on' : 'lantern_off'];
      g.spr('post', l.x - pr.w, l.y - pr.h * g.S + 2, g.S, g.S);
      g.spr(l.lit ? 'lantern_on' : 'lantern_off', l.x - lr.w + Math.sin(t * 1.6 + l.x) * 1.2, l.y - pr.h * g.S + 18, g.S, g.S, { emit: l.lit ? 1.6 : 0 });
    }
    if (M.s === 4 && M.spawned) {                                                 // plateia em silhueta, braços para o alto
      const y0 = lv.goal.y + 2;
      for (let x = lv.goal.x - 1250; x < lv.goal.x - 60; x += 38) {
        if (!vis(x)) continue;
        const j = Math.sin(x * 12.9) * 7, up = Math.sin(t * (3 + (x % 5) * 0.3) + x) * 0.5 + 0.5, hh = 20 + (x % 3) * 4;
        glow(x + j, y0 - hh - 8, 0.34, [0.04, 0.03, 0.08, 0.95]);                   // cabeça
        glow(x + j, y0 - 8, 0.52, [0.04, 0.03, 0.08, 0.95]);                        // corpo
        dotRect(x + j - 11, y0 - hh - 6 - up * 14, 3, 14 + up * 12, [0.04, 0.03, 0.08, 0.95]); dotRect(x + j + 9, y0 - hh - 6 - (1 - up) * 14, 3, 14 + (1 - up) * 12, [0.04, 0.03, 0.08, 0.95]);
      }
    }
    if (M.s === 4 && M.roadie) { const x = lv.goal.x - 200; if (vis(x)) { boss(x, lv.goal.y, t, -1, 0.55, 'idle', [0.95, 0.9, 1]); drawItem('item_amp', x - 26, lv.goal.y - 86, t, 0.6); } }
  });
  EV.on('drawFront', (t, cam) => {
    const g = api(); if (!g || !M || !g.rects || g.G.state === 'title') return;
    const vis = (x) => x > cam - 120 && x < cam + g.WW + 120;
    if (M.s === 0) {
      const r = M.runner;
      if (r.state !== 'away' && vis(r.x)) {
        const fleeing = r.state === 'flee' || r.state === 'gone', hop = r.air ? 0 : fleeing ? Math.abs(Math.sin(t * 14)) * 7 : Math.sin(t * 5) * 1;
        boss(r.x, r.y - hop, t, 1, 0.5, fleeing ? 'walk' : 'idle', [0.78, 0.72, 0.85]);
        // o saco vai abraçado na frente da barriga, nas patas (o urso olha para a direita), balançando com o passo
        const sr = g.rects.item_saco_1, sw = fleeing ? Math.sin(t * 14) * 2 : Math.sin(t * 2.4) * 1;
        if (sr) g.spr('item_saco_' + (1 + (Math.floor(t * 4) % 2)), r.x + 14 - sr.w * 0.6 + sw, r.y - hop - 64 + Math.abs(sw), g.S * 0.6, g.S * 0.6, { emit: 0.08 });
      }
      if (M.flyer && !M.flyer.got && vis(M.flyer.x)) drawItem('item_panfleto', M.flyer.x, M.flyer.y, t, 1.1);
    }
    if (M.s === 1) for (const it of M.items) if (!it.got && !it.hidden && vis(it.x)) drawItem(it.kind, it.x, it.y, t);
    if (M.s === 2) {
      for (const f of M.trail) drawSister(f, t);
      if (M.chase) {
        const c = M.chase;
        for (let k = 0; k < 4; k++) { const x = c.x - 30 - k * 38 + Math.sin(t * 9 + k) * 6; if (vis(x)) boss(x, pathY(Math.max(x, 0)), t + k * 0.3, 1, 0.42 + (k % 2) * 0.06, 'walk', [0.55, 0.5, 0.65]); }
      }
    }
    if (M.s === 3) {
      const T = M.truck, tr = g.rects.truck, sc = 1.3;
      if (tr && vis(T.x)) {
        const jit = T.moving ? Math.sin(T.wob * 24) * 0.9 : 0, flash = T.hitCd > 0.9 ? 2.2 : 1;
        g.spr('truck', T.x - 30, T.y - tr.h * sc + 5 + jit, sc, sc, { emit: 0.1, col: [1.05 * flash, 1.03 * flash, 1 * flash, 1] });
      }
    }
  });
  EV.on('drawAdd', (t, cam) => {
    const g = api(); if (!g || !M || !g.rects || g.G.state === 'title') return;
    if (M.s === 3) {
      for (const l of M.lamps) if (l.lit && l.x > cam - 140 && l.x < cam + g.WW + 140) glow(l.x, l.y - 70, 2.6, [1, 0.62, 0.3, 0.42 + 0.1 * Math.sin(t * 5 + l.x)]);
      const T = M.truck;
      if (T && T.x > cam - 200 && T.x < cam + g.WW + 200) { glow(T.x + 215 * 1.3 * 0.95, T.y - 38, 1.6, [1, 0.92, 0.6, T.moving ? 0.4 : 0.15]); }
    }
    if (M.s === 2 && M.chase) { const x = M.chase.x; glow(x - 60, M.lv.goal.y - 60, 5, [0.1, 0.02, 0.18, 0.55]); }
    if (M.s === 4 && M.spawned && !M.done) {                                      // refletores do palco
      const R = g.R, r = g.rects.glow, cx = M.lv.goal.x - 460;
      for (let k = 0; k < 3; k++) {
        const ang = Math.sin(t * 0.9 + k * 2.1) * 0.5, ox = cx + (k - 1) * 320, col = [[1, 0.4, 0.5], [0.5, 0.8, 1], [1, 0.9, 0.4]][k];
        R.sprite(g.atlas.set, r, ox - 36, -20, 72 / r.w, 560 / r.h, { col: [col[0], col[1], col[2], 0.16], lit: 0, noSnap: true, rot: ang, px: 36, py: 20 });
      }
    }
  });

  /* ------------------------------------------------------------ resultados: extras na tela de fim de fase / vitória */
  function addToStats(id, key, html) {
    const el = document.getElementById(id); if (!el || el.querySelector(`.mi-row[data-k="${key}"]`)) return;
    const d = document.createElement('div'); d.className = 'mi-row'; d.dataset.k = key; d.innerHTML = html; el.appendChild(d);
  }
  setInterval(() => {
    const done = document.getElementById('done'), win = document.getElementById('win');
    if (done && done.classList.contains('visible') && M) {
      const st = run.side.slice(0, M.s + 1).filter(Boolean).length;
      addToStats('done-stats', 'main', `<b>${run.main[M.s] ? 'sim' : 'não'}</b><span>${TITLE[M.s]}</span>`);
      addToStats('done-stats', 'side', `<b>${st}/${M.s + 1}</b><span>extras (${run.side[M.s] ? SIDE_NAME[M.s] + ': feito' : SIDE_NAME[M.s] + ': faltou'})</span>`);
    }
    if (win && win.classList.contains('visible')) {
      addToStats('win-stats', 'main', `<b>${run.main.filter(Boolean).length}/5</b><span>missões da história</span>`);
      addToStats('win-stats', 'side', `<b>${run.side.filter(Boolean).length}/5</b><span>desafios extras</span>`);
    }
  }, 400);

  RC.missions = {
    run, get current() { return M; }, skipDialogue() { const g = api(); if (g) g.G.dialogue = false; },
    TITLE, SIDE_NAME, say, ITEM_NAMES, CARDS, INTRO, DONE, CATCH, RHYME, BOSS_INTRO, EPILOGUE
  };
})();
