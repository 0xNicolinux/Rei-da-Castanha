/* Rei da Castanha — valores de ajuste das ações do Rei (game feel). Tudo que um designer mexe para mudar
   a sensação do controle fica aqui, fora do código de física e de desenho. */
window.RC = window.RC || {};
(function () {
  'use strict';
  RC.TUNING = Object.freeze({
  ASSIST_INVULN: 3.2,   // Modo Majestade: segundos invulnerável depois de levar dano (normal: 1,7)
    /** bola rolante: ← ou → duas vezes rápido (ou Shift/L). T duração, V velocidade, CD recarga, TAP janela do toque duplo;
        entra em IN s encolhendo e nos últimos OUT s desacelera até a corrida. */
    DASH: Object.freeze({ T: 0.4, V: 540, CD: 0.45, TAP: 0.24, IN: 0.08, OUT: 0.16 }),
    /** pulo duplo: fração do pulo normal */
    DJUMP: 0.88,
    /** tabefe: DUR total, janela ativa ON..OFF (s desde o início), alcance à frente; o 3º golpe dentro de CHAIN s é o finalizador */
    ATK: Object.freeze({ DUR: 0.26, ON: 0.05, OFF: 0.16, CD: 0.3, BUF: 0.14, REACH: 58, CHAIN: 0.55 }),
    /** planar: fôlego MAX s por pulo, queda limitada a FALL px/s */
    GLIDE: Object.freeze({ MAX: 0.9, FALL: 105 }),
    /** Pancada do Rei: pausa no ar HANG s, mergulho a V px/s, onda de raio R px ao tocar o chão */
    POUND: Object.freeze({ HANG: 0.11, V: 1080, R: 104 }),
    /** parado por DANCE_AFTER s o Rei dança, no compasso BEAT s */
    DANCE_AFTER: 3, BEAT: 0.5,
    /** formiga e sapo: aviso parado com "!" (WARN s), arrancada a CHARGE× por até CHARGE_T s, descanso REST s,
        recarga CD s antes de poder atacar de novo */
    AI: Object.freeze({ WARN: 0.45, CHARGE: 2.6, CHARGE_T: 1.0, REST: 0.7, CD: 1.6 }),
    /** alturas internas de render, da melhor para a mais leve (o jogo desce sozinho se o FPS cair) */
    QUALITY: Object.freeze([1080, 810, 720, 540])
  });
  /** smoothstep com o t preso em 0..1 */
  RC.smoothClamped = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
})();
