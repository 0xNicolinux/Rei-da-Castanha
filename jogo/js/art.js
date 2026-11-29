/* Rei da Castanha — arte: utilitários de canvas, normal maps gerados e montagem do atlas de sprites
   (sprites embutidos + pixel-art de js/pixelart.js). Humores de luz ficam em js/moods.js. */
(function () {
  'use strict';
  const RC = window.RC;

  /* ======================= UTILITÁRIOS DE CANVAS ======================= */
  function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  RC.cv = cv;

  /* Normal map a partir do relevo (alfa suavizado + luminância). */
  function normalFrom(src, strength, lumW) {
    const w = src.width, h = src.height;
    const sctx = src.getContext('2d');
    const img = sctx.getImageData(0, 0, w, h).data;
    const A = new Float32Array(w * h), Hh = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) A[i] = img[i * 4 + 3] / 255;
    // blur do alfa (2 passes de caixa) para o contorno "inflar"
    const tmp = new Float32Array(w * h), B = new Float32Array(w * h);
    for (let pass = 0; pass < 2; pass++) {
      const from = pass === 0 ? A : B;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let s = 0, n = 0;
        for (let k = -2; k <= 2; k++) { const xx = x + k; if (xx >= 0 && xx < w) { s += from[y * w + xx]; n++; } }
        tmp[y * w + x] = s / n;
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        let s = 0, n = 0;
        for (let k = -2; k <= 2; k++) { const yy = y + k; if (yy >= 0 && yy < h) { s += tmp[yy * w + x]; n++; } }
        B[y * w + x] = s / n;
      }
    }
    const lw = lumW === undefined ? 2.2 : lumW;
    for (let i = 0; i < w * h; i++) {
      const lum = (0.3 * img[i * 4] + 0.59 * img[i * 4 + 1] + 0.11 * img[i * 4 + 2]) / 255;
      Hh[i] = B[i] * 7 + lum * lw * A[i];
    }
    const out = cv(w, h), octx = out.getContext('2d');
    const od = octx.createImageData(w, h), o = od.data;
    const k = strength || 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(h - 1, y + 1);
      const dx = (Hh[y * w + xp] - Hh[y * w + xm]) * k, dy = (Hh[yp * w + x] - Hh[ym * w + x]) * k;
      let nx = -dx, ny = -dy, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
      o[i] = (nx * 0.5 + 0.5) * 255; o[i + 1] = (ny * 0.5 + 0.5) * 255; o[i + 2] = (nz * 0.5 + 0.5) * 255; o[i + 3] = img[i + 3];
    }
    octx.putImageData(od, 0, 0);
    return out;
  }
  RC.normalFrom = normalFrom;

  /* Normal map a partir de um campo de alturas já calculado (terreno / galhos). */
  RC.normalFromHeight = function (Hh, w, h, alphaSrc, k) {
    const out = cv(w, h), octx = out.getContext('2d');
    const od = octx.createImageData(w, h), o = od.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(w - 1, x + 1), ym = Math.max(0, y - 1), yp = Math.min(h - 1, y + 1);
      const dx = (Hh[y * w + xp] - Hh[y * w + xm]) * k, dy = (Hh[yp * w + x] - Hh[ym * w + x]) * k;
      let nx = -dx, ny = -dy, nz = 1;
      const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const i = (y * w + x) * 4;
      o[i] = (nx * 0.5 + 0.5) * 255; o[i + 1] = (ny * 0.5 + 0.5) * 255; o[i + 2] = (nz * 0.5 + 0.5) * 255; o[i + 3] = alphaSrc ? alphaSrc[y * w + x] : 255;
    }
    octx.putImageData(od, 0, 0);
    return out;
  };

  const { makeCrown, makeDot, makeFlower, makeGlow, makeLantern, makeLeaf, makeMushroom, makePost, makeShaft, makeSprout, makeTruck, makeTuft, addNewSprites, bakeOutline, BOSS_POSES } = RC.pixelArt;

  /* ======================= CARREGAMENTO + ATLAS ======================= */

  /* ---------- planar (glide) e mergulho (pancada): derivados dos quadros de corrida/bola ---------- */
  /* planar: o esquilo do quadro "idle" girado para deitar de barriga para baixo; a cauda felpuda fica arqueada
     para cima como um pára-quedas, ainda presa ao corpo. 4 quadros com giro, esticada de membros e bater de cauda. */
  function makeGlideFrames(idle) {
    const w = idle.width, h = idle.height, d = idle.getContext('2d').getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 40) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const pcx = (x0 + x1) / 2, pcy = (y0 + y1) / 2, hx = 43, hy = 23;       // pivô e âncora da cabeça no quadro idle
    const P = [{ a: 1.12, sx: 1.12, sy: 0.96, dy: 0 }, { a: 1.26, sx: 1.2, sy: 0.9, dy: -1 }, { a: 1.38, sx: 1.08, sy: 1.0, dy: 0 }, { a: 1.24, sx: 1.16, sy: 0.93, dy: 1 }];
    RC.GLIDE_ANCHORS = [];
    return P.map((q) => {
      const c = cv(90, 58), g = c.getContext('2d'); g.imageSmoothingEnabled = false;
      const ox = 42, oy = 30 + q.dy;
      g.save(); g.translate(ox, oy); g.rotate(q.a); g.scale(q.sy, q.sx);   // achata no eixo do corpo, alonga o leque
      g.drawImage(idle, -pcx, -pcy); g.restore();
      const rx = (hx - pcx) * q.sy, ry = (hy - pcy) * q.sx, ca = Math.cos(q.a), sa = Math.sin(q.a);
      RC.GLIDE_ANCHORS.push([Math.round(ox + rx * ca - ry * sa), Math.round(oy + rx * sa + ry * ca), 0, 'head']);
      return c;
    });
  }
  function makePoundFrame(ball) { const c = cv(ball.width, ball.height); c.getContext('2d').drawImage(ball, 0, 0); return c; }
  RC.makeGlideFrames = makeGlideFrames; RC.makePoundFrame = makePoundFrame;

  function loadImg(src) {
    return new Promise((res, rej) => {
      const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('Falha ao carregar ' + src)); i.src = src;
    });
  }

  RC.buildAtlas = async function (r, anchors) {
    const D = RC.SPRITE_DATA;
    const defs = [];
    const add = (name, canvasOrImg) => defs.push({ name, src: canvasOrImg });
    const names = Object.keys(D);
    const imgs = await Promise.all(names.map((n) => loadImg(D[n])));
    names.forEach((n, i) => add(n, imgs[i]));
    // sprites modelados no Blender (js/sprites-blender.js): substituem os desenhados por código e trazem normal map real
    const BL = RC.SPRITE_BLENDER || {}, BN = RC.SPRITE_NORMALS || {};
    const blNames = Object.keys(BL);
    const blImgs = await Promise.all(blNames.map((n) => loadImg(BL[n])));
    blNames.forEach((n, i) => add(n, blImgs[i]));
    const realNorm = {};
    await Promise.all(Object.keys(BN).map(async (n) => {
      const im = await loadImg(BN[n]); const c = cv(im.width, im.height); const cx2 = c.getContext('2d', { willReadFrequently: true }); cx2.drawImage(im, 0, 0);
      /* normal map precisa apontar para a câmera (azul >= 128). O do caminhão veio do Blender com Z invertido (azul ~20):
         o shader entendia a normal virada para trás e somava a luz de contorno do sol no sprite inteiro, deixando
         o caminhão lavado e esbranquiçado. Reconstrói o Z a partir de X/Y quando isso acontece. */
      const id = cx2.getImageData(0, 0, c.width, c.height), d = id.data;
      let sum = 0, cnt = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { sum += d[i + 2]; cnt++; }
      if (cnt && sum / cnt < 128) {
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] === 0) continue;
          const nx = d[i] / 127.5 - 1, ny = d[i + 1] / 127.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
          d[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
        }
        cx2.putImageData(id, 0, 0);
      }
      realNorm[n] = c;
    }));

    addNewSprites(add);
    // bichos CC0 da Ansimuz (Sunny Land, js/sprites-cc0.js) no lugar dos desenhados por código
    {
      const CC = RC.SPRITE_CC0 || {};
      const names = Object.keys(CC), imgs = {};
      (await Promise.all(names.map((n) => loadImg(CC[n])))).forEach((im, i) => { imgs[names[i]] = im; });
      // inimigos/chefe: o código espera o sprite olhando para a ESQUERDA; NPCs: para a DIREITA
      // recorta todos os quadros de um bicho pela mesma caixa (sem tremer) e amplia por k inteiro
      const kit = (frames, k, flipV, flipH) => {
        const ims = frames.map((f) => imgs[f]).filter(Boolean); if (!ims.length) return null;
        const W = ims[0].width, H = ims[0].height;
        let x0 = W, y0 = H, x1 = -1, y1 = -1;
        for (const im of ims) {
          const c = cv(W, H), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, W, H).data;
          for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (d[(y * W + xx) * 4 + 3] > 20) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
        }
        const w = x1 - x0 + 1, h = y1 - y0 + 1;
        return ims.map((im) => {
          const c = cv(w * k, h * k), x = c.getContext('2d'); x.imageSmoothingEnabled = false;
          if (flipV) { x.translate(0, h * k); x.scale(1, -1); }
          if (flipH) { x.translate(w * k, 0); x.scale(-1, 1); }
          x.drawImage(im, x0, y0, w, h, 0, 0, w * k, h * k); return c;
        });
      };
      const put = (target, canvas) => { for (let i = defs.length - 1; i >= 0; i--) if (defs[i].name === target) defs.splice(i, 1); add(target, canvas); };
      const bear = kit(['bear-walk1', 'bear-walk2', 'bear-walk3', 'bear-walk4'], 2, false, true);
      // o pacote só tem a caminhada; o quadro 2 é o urso de pé. Só anda (walk/dash) quem se move —
      // parado, carregando golpe, pulando ou zonzo ele fica de pé, em vez de "correr parado".
      const BEAR_FRAME = { walk: [0, 1, 2, 3], dash: [0, 2] };
      // ursos capangas (urso do saco, gangue da fuga, roadie): bear_<pose>_<n>
      if (bear) for (const k of Object.keys(BOSS_POSES)) BOSS_POSES[k].forEach((p, i) => put(`bear_${k}_${i + 1}`, bear[BEAR_FRAME[k] ? BEAR_FRAME[k][i % BEAR_FRAME[k].length] : 1]));
      // chefe: o Ogro de porrete (Gothicvania, js/sprites-ogre.js). Já olha para a esquerda. Um recorte só para todos os quadros.
      const OG = ['idle1', 'idle2', 'idle3', 'idle4', 'walk1', 'walk2', 'walk3', 'walk4', 'walk5', 'walk6',
        'attack1', 'attack2', 'attack3', 'attack4', 'attack5', 'attack6', 'attack7', 'idle-unarmed1', 'idle-unarmed2', 'idle-unarmed3', 'idle-unarmed4'];
      const ogre = kit(OG.map((n) => 'ogre-' + n), 1);
      // pose do chefe -> quadro do ogro: wind = porrete erguido, slam = porrete no chão, tired = curvado se apoiando no porrete
      const OGRE_FRAME = { idle: [0, 1, 2, 3], walk: [4, 6, 7, 9], wind: [12, 13], dash: [5, 8], jump: [13, 13], slam: [15], throw: [12, 14], hurt: [17, 18], tired: [16] };
      if (ogre) {
        for (const k of Object.keys(OGRE_FRAME)) OGRE_FRAME[k].forEach((f, i) => put(`boss_${k}_${i + 1}`, ogre[f]));
        for (let i = 0; i < 7; i++) put(`boss_smash_${i + 1}`, ogre[10 + i]);            // porretada: os 7 quadros do ataque
      } else if (bear) for (const k of Object.keys(BOSS_POSES)) BOSS_POSES[k].forEach((p, i) => put(`boss_${k}_${i + 1}`, bear[BEAR_FRAME[k] ? BEAR_FRAME[k][i % BEAR_FRAME[k].length] : 1]));
      const vul = kit(['vulture-idle1', 'vulture-idle2', 'vulture-idle3', 'vulture-idle4'], 1);
      if (vul) { vul.forEach((c, i) => put(`npc_corvo_${i + 1}`, c)); put('npc_corvo_t1', vul[1]); put('npc_corvo_t2', vul[3]); }
      const opo = kit(['opossum-1', 'opossum-2', 'opossum-3', 'opossum-4', 'opossum-5', 'opossum-6'], 1, false, true);
      if (opo) { for (let i = 0; i < 4; i++) put(`npc_texugo_${i + 1}`, opo[i]); put('npc_texugo_t1', opo[4]); put('npc_texugo_t2', opo[5]); }
      const bat = kit(['bat-fly1', 'bat-fly2', 'bat-fly3'], 1, false, true);
      if (bat) { [0, 1, 2, 1].forEach((j, i) => put(`wasp_${i + 1}`, bat[j])); put('wasp_hurt', bat[0]); }
      const bet = kit(['bettle1', 'bettle2', 'bettle3', 'bettle4'], 1), betF = kit(['bettle1', 'bettle2'], 1, true);
      if (bet) { bet.forEach((c, i) => put(`beetle_${i + 1}`, c)); betF.forEach((c, i) => put(`beetle_flip_${i + 1}`, c)); }
      // sapo: parado e pulo recortados SEPARADOS. Juntos, a caixa do pulo (mais alta) deixava 5 px vazios sob os pés
      // do sapo parado, e ele ficava flutuando acima do chão.
      const frog = kit(['frog-idle-1', 'frog-idle-2', 'frog-idle-3', 'frog-idle-4'], 1), frogJ = kit(['frog-jump-1', 'frog-jump-2'], 1);
      if (frog) { put('toad_1', frog[0]); put('toad_2', frog[1]); put('toad_puff_1', frog[2]); put('toad_puff_2', frog[3]); }
      if (frogJ) { put('toad_jump_1', frogJ[0]); put('toad_jump_2', frogJ[1]); put('toad_spit', frogJ[0]); put('toad_hurt', frogJ[1]); }
    }
    // irmãs: o próprio esquilo CC0 (Sunny Land Woods) com outra paleta e um acessório pequeno — mesmo estilo e animação do Rei
    {
      const idle = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => defs.find((d) => d.name === 'idle_' + i));
      const AN = RC.PLAYER_ANCHORS && RC.PLAYER_ANCHORS.idle;
      const runF = [1, 2, 3, 4, 5, 6].map((i) => defs.find((d) => d.name === 'run_' + i));
      const ANR = RC.PLAYER_ANCHORS && RC.PLAYER_ANCHORS.run;
      if (idle.every(Boolean) && AN) {
        for (let i = defs.length - 1; i >= 0; i--) if (/^npc_irma/.test(defs[i].name)) defs.splice(i, 1);
        const LOOK = {
          1: { hue: 14, sat: 1.15, lit: 1.12, acc: '#ff5d9e', accD: '#b3266b', kind: 'laco' },      // Mel: pelo cor de mel, laço rosa
          2: { hue: -8, sat: 0.38, lit: 0.98, acc: '#3fd6e0', accD: '#1b7f8a', kind: 'bandana' }    // Noz: pelo cinza-castanho, bandana ciano
        };
        const recolor = (src, k, f, anchors) => {
          const c = cv(src.width, src.height), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0);
          const im = x.getImageData(0, 0, c.width, c.height), d = im.data;
          for (let p = 0; p < d.length; p += 4) {
            if (d[p + 3] < 20) continue;
            let r = d[p] / 255, g = d[p + 1] / 255, b = d[p + 2] / 255;
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
            if (l < 0.16 || mx - mn < 0.06) continue;                 // contorno, olhos e cinzas ficam como estão
            let h, s = l > 0.5 ? (mx - mn) / (2 - mx - mn) : (mx - mn) / (mx + mn);
            if (mx === r) h = ((g - b) / (mx - mn) + 6) % 6; else if (mx === g) h = (b - r) / (mx - mn) + 2; else h = (r - g) / (mx - mn) + 4;
            h = h * 60;
            if (h > 60 && h < 300) continue;                         // só tons quentes (pelo); o resto fica
            h = (h + k.hue + 360) % 360; s = Math.min(1, s * k.sat); const L = Math.min(0.95, l * k.lit);
            const q = L < 0.5 ? L * (1 + s) : L + s - L * s, pp = 2 * L - q;
            const hk = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
            d[p] = hk(h / 360 + 1 / 3) * 255; d[p + 1] = hk(h / 360) * 255; d[p + 2] = hk(h / 360 - 1 / 3) * 255;
          }
          x.putImageData(im, 0, 0);
          const [ax, ay] = (anchors || AN)[f];                         // topo da cabeça neste quadro (medido nos sprites)
          const px = (xx, yy, col) => { x.fillStyle = col; x.fillRect(xx, yy, 1, 1); };
          if (k.kind === 'laco') {
            for (const [dx, dy] of [[-2, 0], [-1, 1], [-2, 2], [1, 0], [0, 1], [1, 2]]) px(ax + dx, ay + dy, k.acc);
            px(ax - 1, ay + 1, k.accD); px(ax, ay + 1, k.accD);
          } else {
            for (let dx = -4; dx <= 3; dx++) { px(ax + dx, ay + 3, k.acc); px(ax + dx, ay + 4, k.accD); }
            px(ax - 5, ay + 4, k.acc); px(ax - 6, ay + 5, k.accD);
          }
          return c;
        };
        for (const w of [1, 2]) {
          for (let i = 0; i < 4; i++) add(`npc_irma${w}_${i + 1}`, recolor(idle[i * 2].src, LOOK[w], i * 2));
          add(`npc_irma${w}_t1`, recolor(idle[1].src, LOOK[w], 1)); add(`npc_irma${w}_t2`, recolor(idle[3].src, LOOK[w], 3));
          // corrida: os mesmos 6 quadros do Rei, com o pelo e o laço/bandana de cada irmã presos à cabeça em cada quadro
          if (runF.every(Boolean) && ANR) for (let i = 0; i < 6; i++) add(`npc_irma${w}_run_${i + 1}`, recolor(runF[i].src, LOOK[w], i, ANR));
        }
      }
    }
    {
      const toC = (im) => { const c = cv(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); return c; };
      const run4 = defs.find((d) => d.name === 'idle_1'), jmp = defs.find((d) => d.name === 'jump_3');
      if (run4) makeGlideFrames(toC(run4.src)).forEach((c, i) => add('glide_' + (i + 1), c));
      if (jmp) add('pound_1', makePoundFrame(toC(jmp.src)));
    }
    const M = RC.MOODS;
    add('crown', makeCrown());
    add('lantern_off', makeLantern(false)); add('lantern_on', makeLantern(true)); add('post', makePost());
    if (!BL.truck) add('truck', makeTruck());
    add('glow', makeGlow()); add('shaft', makeShaft()); add('dot', makeDot());
    const rnd = RC.mulberry32(77);
    // tufos e flores usam as cores da paleta de cada humor
    M.forEach((m, mi) => { for (let i = 0; i < 6; i++) add(`tuft_${mi}_${i}`, makeTuft(rnd, m.grass)); });
    add('flower_0', makeFlower(rnd, '#fff3d0', '#f0b030')); add('flower_1', makeFlower(rnd, '#ff8aa8', '#ffe27a'));
    add('flower_2', makeFlower(rnd, '#8ab8ff', '#fff3d0')); add('flower_3', makeFlower(rnd, '#ffcf4a', '#a8541c'));
    add('mush_0', makeMushroom('#e04545', '#fff1d6')); add('mush_1', makeMushroom('#38d6c4', '#e8fffb')); add('mush_2', makeMushroom('#b070ff', '#f6e8ff'));
    for (let i = 0; i < 3; i++) add('sprout_' + i, makeSprout(i));
    add('leaf_0', makeLeaf('#6bb348', '#1a3a28')); add('leaf_1', makeLeaf('#e0a032', '#5a2c10')); add('leaf_2', makeLeaf('#d9552f', '#4a1608'));

    // contorno escuro de 1 texel nos sprites de jogo (separação do plano de ação); pula quem já tem borda escura
    for (const d of defs) {
      if (!/^(ant_|gator_|hopidle|hopjump|hopfall|death_|idle_|run_|jump_|crouch_|hurt_|acorn_|npc_|glide_|pound_|crate|spring|wasp_|beetle_|toad_|boss_|item_)/.test(d.name)) continue;
      if (!(d.src instanceof HTMLCanvasElement)) { const c = cv(d.src.width, d.src.height); c.getContext('2d').drawImage(d.src, 0, 0); d.src = c; }
      bakeOutline(d.src);
    }
    // empacotamento (prateleiras) — albedo e normal com o mesmo layout
    const pack = (size) => {
      let cx = 1, cy = 1, rowH = 0;
      for (const d of defs) {
        const w = d.src.width, h = d.src.height;
        if (cx + w + 1 > size) { cx = 1; cy += rowH + 1; rowH = 0; }
        if (cy + h + 1 > size) return false;
        cx += w + 1; rowH = Math.max(rowH, h);
      }
      return true;
    };
    defs.sort((a, b) => b.src.height - a.src.height);
    const size = pack(1024) ? 1024 : 2048;
    const A = cv(size, size), N = cv(size, size);
    const actx = A.getContext('2d'), nctx = N.getContext('2d');
    actx.imageSmoothingEnabled = false;
    nctx.fillStyle = 'rgb(128,128,255)'; nctx.fillRect(0, 0, size, size);
    const rects = {};
    let cx = 1, cy = 1, rowH = 0;
    for (const d of defs) {
      const w = d.src.width, h = d.src.height;
      if (cx + w + 1 > size) { cx = 1; cy += rowH + 1; rowH = 0; }
      if (cy + h + 1 > size) throw new Error('Atlas cheio');
      let src = d.src;
      if (!(src instanceof HTMLCanvasElement)) { const c = cv(w, h); c.getContext('2d').drawImage(src, 0, 0); src = c; }
      const unlit = /^(glow|shaft|dot)$/.test(d.name);
      const norm = unlit ? null : realNorm[d.name] ? realNorm[d.name] : normalFrom(src, d.name === 'truck' ? 0.9 : 1.1, d.name === 'truck' ? 2.8 : 2.2);
      actx.drawImage(src, cx, cy);
      if (norm) { nctx.clearRect(cx, cy, w, h); nctx.drawImage(norm, cx, cy); }
      rects[d.name] = { x: cx, y: cy, w, h };
      cx += w + 1; rowH = Math.max(rowH, h);
    }
    return { set: r.texSet(A, N, { linear: true }), rects, size, albedo: A };
  };
})();
