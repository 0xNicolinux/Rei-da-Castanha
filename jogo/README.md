# Rei da Castanha: Pânico na Floresta

Plataforma 2D de um esquilo coroado atrás das castanhas roubadas. WebGL2, visual HD-2D: pixel art com luz dinâmica.

## Como jogar
Abra `index.html` (funciona direto de `file://`) ou rode `python3 -m http.server` na pasta.

| Ação | Teclado | Controle | Toque |
|---|---|---|---|
| Andar | ←/→ ou A/D | analógico | analógico (polegar esquerdo) |
| Pular (segure = mais alto; no ar: pulo duplo, depois planar) | Espaço | A/✕ | Pular |
| Tabefe | J | X/□ | Bater |
| Bola rolante (invulnerável, derruba bichos) | ←← ou →→ rápido, Shift ou L | RB/RT ou Y | Bola, ou toque duplo no analógico |
| Subir no cipó / descer de galhos e cipós, mergulhar | ↑ / ↓ | direcional | analógico |
| Pancada do Rei (no ar) | S | ↓ no ar | Pancada |
| Pausa | Esc ou P | Start | ❚❚ |
| Pular cena (diálogos) | Q | Select/View | botão "Pular cena" |

## As fases
São cinco, desenhadas à mão em `js/levels.js`. Cada fase traz no topo o seu plano: caminho principal, rotas opcionais, segredos e ritmo.

1. **A Toca ao Amanhecer**: ensina tudo, sem buraco mortal até o tronco seco. Persiga o urso do saco.
2. **Mata Fechada**: copas, um grande lago com jangada e uma ponte levadiça. Junte as peças da guitarra.
3. **Entardecer no Cipoal**: a fase do balanço. Solte as irmãs e fuja da gangue.
4. **Hora Azul**: acenda os lampiões e abra as pontes para o caminhão do Gambá passar.
5. **Festival Sob a Lua**: lanternas, jangadas e o duelo com o Barão Urso.

Em toda fase há **3 castanhas douradas** escondidas. Ache as três e ganhe um coração.

## Cenário interativo (`js/mechanics.js`)
- **Água:** o Rei boia, ↓ mergulha e Espaço perto da superfície salta para fora.
- **Cipó de balançar:** agarra sozinho ao encostar. ←/→ dá embalo, Espaço solta com o impulso.
- **Cipó de escalar:** ↑/↓ sobe e desce, Espaço pula.
- **Pontes:**
  - de corda: verga sob os pés.
  - levadiça: um tabefe na alavanca abaixa.
  - tronco seco: um tabefe derruba e ele vira ponte.
- **Jangadas:** levam quem está em cima.

## Código (`js/`, carregado nesta ordem pelo `index.html`)
Sem bundler: cada arquivo é um script de navegador que pendura sua parte em `window.RC`.

| Arquivo | Responsabilidade |
|---|---|
| `util.js` | matemática e cores (`clamp`, `lerp`, `hexLin`…) e o barramento de eventos `RC.events` |
| `sprites-*.js` | imagens embutidas em base64 (geradas; o jogo roda direto de `file://`) |
| `config.js` | `RC.TUNING`: valores de ajuste das ações do Rei (bola, tabefe, planar, pancada…) |
| `levels.js` | as 5 fases feitas à mão e a física base (`RC.PHYS`) |
| `gl.js` | renderer WebGL2: lotes de sprites, luz dinâmica, normal maps, pós-processamento |
| `moods.js` | hora do dia de cada fase (céu, neblina, sol) |
| `pixelart.js` | sprites desenhados por código (coroa, plantas, bichos, NPCs, itens) |
| `art.js` | utilitários de canvas, normal maps e montagem do atlas |
| `world.js`, `decor.js` | cenário: terreno, florestas de fundo, decoração |
| `audio.js` | música e sons procedurais (Web Audio, sem arquivos) |
| `game.js` | estado, física do Rei, inimigos básicos, fluxo de telas e o loop; expõe `RC.game` |
| `render.js` | desenho de cada quadro (`RC.view`) |
| `input.js` | teclado, toque e controle (`RC.input`) |
| `fx.js`, `hud.js` | efeitos de impacto e interface |
| `enemies.js`, `props.js`, `setpieces.js`, `mechanics.js`, `missions.js` | chefão, objetos, cenas, água/cipós/pontes e missões |

## Testes
    npm install && npm run lint      # ESLint
    npm run test:smoke               # as 5 fases no desktop e no celular (precisa de playwright e Chrome)

## Créditos
Veja `LICENSE-ASSETS.txt`.
