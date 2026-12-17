# Rei da Castanha: Pânico na Floresta

**[🌰 Jogar no navegador](https://0xnicolinux.github.io/Rei-da-Castanha/)**

![Capa do jogo Rei da Castanha](assets/saga/jogo-capa.webp)

Alguém saqueou a despensa do Rei. Agora ele corre, pula e pisa em formiga até recuperar cada castanha e chegar ao caminhão das Duas Irmãs.

Um jogo de plataforma 2D pro navegador, dentro de um site com a saga, uma faixa de rock original e o Mercado das Duas Irmãs.

## O que tem

- Cinco fases desenhadas à mão, de *A Toca ao Amanhecer* até *Festival Sob a Lua*
- Missões, checkpoints, rotas opcionais e castanhas douradas escondidas
- Pulo duplo e planar
- Funciona no teclado, no controle e no toque
- Mercado onde castanha se paga com folhas, brilhos e pedras

## Controles

| Tecla | Ação |
|---|---|
| `←` `→` ou `A` `D` | Andar |
| `Espaço` | Pular (segure pra subir mais) |
| `Espaço` no ar | Pulo duplo e, de novo, planar |

## Rodar localmente

É um site estático, sem build:

```bash
git clone https://github.com/0xNicolinux/Rei-da-Castanha.git
cd Rei-da-Castanha
python3 -m http.server 8000
```

Abra http://localhost:8000.

## Estrutura

- `index.html`, `css/`, `js/`: o site
- `jogo/`: o jogo (as fases ficam em `jogo/js/levels.js`)
- `assets/`: imagens, logotipos e a faixa

Mais detalhes em [LEIA-ME.md](LEIA-ME.md).

## Feito com

HTML, CSS e JavaScript puros.
