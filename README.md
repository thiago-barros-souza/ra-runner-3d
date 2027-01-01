# RA Runner 3D

Jogo de corrida infinita com **realidade aumentada** feito em **React + Three.js**: a webcam identifica o jogador e os movimentos do corpo controlam o personagem — o personagem **espelha** o corpo (deslocar-se para um lado leva à faixa desse lado; inclinar o tronco inclina o personagem). São **12 fases**, cada uma com cenário, paleta e obstáculos próprios, dificuldade crescente e obstáculos aleatórios. Funciona no computador (câmera ou teclado) e em **celular/tablet** com controles de toque na tela, sem precisar de teclado. O som — efeitos e uma trilha de fundo suave — é sintetizado no próprio navegador. Tudo roda localmente: nenhuma imagem sai do computador.

## Como rodar

```bash
npm install
npm run dev      # desenvolvimento em http://localhost:5173
npm run build    # build de produção em dist/
npm run preview  # serve o build em http://localhost:4173
npm test         # testes unitários (motor, gestos, postura, som e persistência)
npm run format   # formata o projeto com Prettier
npm run format:check  # confere a formatação sem alterar arquivos
```

Requisitos: Node.js 20+ e um navegador moderno com WebGL2. A câmera só funciona em `localhost` ou HTTPS.

### Acesso externo (ngrok, outros túneis)

O `vite.config.js` já libera os domínios do ngrok em `server.allowedHosts` e `preview.allowedHosts` (`.ngrok-free.dev`, `.ngrok-free.app`, `.ngrok.app`, `.ngrok.dev`, `.ngrok.io`), então o endereço gratuito pode mudar a cada sessão. Basta expor a porta do Vite:

```bash
npm run dev
ngrok http 5173
```

O HTTPS do ngrok é um contexto seguro, então a câmera funciona normalmente pelo link externo. Se o ngrok mostrar a página de aviso do plano gratuito, clique em **Visit Site**. Para outro túnel/domínio, acrescente o host em `allowedHosts` ou rode `ALLOWED_HOSTS="meu.dominio.com" npm run dev`. Hosts não listados continuam bloqueados (proteção contra DNS rebinding).

## Como jogar

1. Digite seu nome (no celular, toque no campo e depois em **Continuar**).
2. Autorize a câmera (a permissão só é pedida ao clicar/tocar em **Ativar câmera**) — ou escolha jogar sem câmera: **Jogar com teclado** no computador ou **Jogar com os botões na tela** no celular/tablet.
3. Aguarde a calibração (fique em pé, de frente para a câmera, com o corpo visível) e comece a correr.

| Ação                    | Gesto                                    | Tecla (computador)   | Botão na tela (toque)  |
| ----------------------- | ---------------------------------------- | -------------------- | ---------------------- |
| Pular                   | Levante os dois braços acima da cabeça   | `↑` / `W` / `Espaço` | **Pular**              |
| Agachar                 | Abaixe o corpo (agachar)                 | `↓` / `S`            | **Agachar** (segure)   |
| Esquerda                | Desloque o corpo para a esquerda         | `←` / `A`            | **◀ Esq.**             |
| Direita                 | Desloque o corpo para a direita          | `→` / `D`            | **Dir. ▶**             |
| Inclinar                | Incline o tronco para o lado (espelhado) | —                    | —                      |
| Chute                   | Levante um joelho (chute)                | `K` / `X`            | **Chute**              |
| Soco                    | Empurre um punho à frente do ombro       | `J` / `Z`            | **Soco**               |
| Pausar                  | —                                        | `P` / `Esc`          | botão de pausa no topo |
| Reiniciar (fim de jogo) | —                                        | `Enter` / `Espaço`   | **Jogar novamente**    |

**Espelho do corpo:** durante a corrida, o personagem acompanha sua postura de frente para a câmera. Se você se deslocar para o seu lado esquerdo, ele vai para a faixa da esquerda na tela (e vice-versa); se voltar ao centro, ele volta ao meio; se inclinar o tronco para um lado, ele se inclina para o mesmo lado na tela. A troca de faixa tem histerese (entra com metade de uma largura de ombros de deslocamento e só volta ao centro perto de 22% dela), então ficar parado no centro não briga com o teclado nem com os botões de toque.

O teclado funciona sempre no computador, mesmo com a câmera ligada. O jogo pausa sozinho ao trocar de aba.

### Celular e tablet (toque)

Em telas sensíveis ao toque (detectadas automaticamente, ou ao primeiro toque na tela) o jogo entra em **modo toque**:

- Durante a contagem e a corrida aparecem os botões na tela: **◀ Esq.** / **Dir. ▶** à esquerda e **Agachar**, **Chute**, **Soco** e **Pular** à direita. Segurar **Agachar** mantém o personagem agachado.
- Todas as telas (nome, câmera, guia, pausa, fim de corrida e ranking) são navegáveis só por toque e os textos se adaptam: nenhuma instrução pede tecla ou teclado.
- Funciona com ou sem câmera — **Jogar com os botões na tela** inicia a corrida sem pedir permissão de webcam. Pela câmera, os gestos e o espelho do corpo continuam valendo e podem ser combinados com os botões.
- O layout respeita as áreas seguras (notch/barra de gestos) e se adapta a celulares deitados (HUD e botões mais compactos, preview da câmera no canto superior esquerdo). Use o celular na horizontal para uma visão melhor da pista.

### Som

- Todos os efeitos e a trilha de fundo são gerados na hora com WebAudio, sem arquivos de áudio externos. Os efeitos usam um barramento com ganho reforçado e um compressor no master para não distorcer quando se sobrepõem.
- A trilha é bem suave (pads, arpejo, baixo discreto e chocalho leve a 100 BPM) e toca durante a contagem e a corrida; na pausa e no fim de corrida ela para com fade para deixar os efeitos em destaque.
- O botão de som no topo da HUD silencia efeitos e trilha de uma vez; a preferência fica salva no `localStorage`.

### Obstáculos

| Obstáculo                 | Como passar                        |
| ------------------------- | ---------------------------------- |
| Barreira baixa (`hurdle`) | Pular                              |
| Viga (`beam`)             | Agachar                            |
| Bloqueio (`block`)        | Trocar de faixa                    |
| Alvo de chute (`kick`)    | Chutar na mesma faixa (ou desviar) |
| Alvo de soco (`punch`)    | Socar na mesma faixa (ou desviar)  |

Cada obstáculo resolvido dá pontos (15 por passar, 50 por destruir, 100 por fase e 1 por metro). O jogador tem 3 vidas, ganha 1 vida ao concluir cada fase e fica invencível por 1,6 s após uma colisão.

### As 12 fases

1. Parque da Aurora
2. Praia Tropical
3. Cidade Neon
4. Deserto Escaldante
5. Floresta Encantada
6. Montanha Nevada
7. Vulcão de Fogo
8. Espaço Sideral
9. Cidade Futurista
10. Templo Perdido
11. Fábrica de Doces
12. Dimensão Arco-Íris

A meta de distância vai de 120 m (fase 1) a 340 m (fase 12) e a velocidade de 11,15 m/s a 18,3 m/s. Concluir a fase 12 encerra a corrida com vitória.

## Persistência

- **localStorage**: nome do jogador, recordes pessoais, ranking local (top 20) e preferência de som.
- **sessionStorage**: ranking da sessão atual (separado do local).
- Ao final de cada corrida o resultado é registrado automaticamente e a tela de fim de jogo mostra o ranking da sessão e os recordes locais.

## Privacidade e câmera

- Captura e detecção de pose acontecem 100% no navegador com [MediaPipe Tasks Vision](https://developers.google.com/mediapipe/solutions/vision/pose_landmarker) (`PoseLandmarker`), usando WASM e modelo hospedados localmente em `public/mediapipe/wasm/` e `public/models/`.
- Nenhum frame de vídeo é enviado para servidor.
- Erros de permissão, câmera ausente/ocupada e falha no detector têm mensagens claras e alternativa de jogo pelos controles na tela (celular/tablet) ou pelo teclado (computador).
- A inferência é limitada por um throttle adaptativo (se cada frame custa caro, roda menos vezes por segundo) para não travar a renderização em máquinas fracas. Se o delegate GPU falhar, o detector cai automaticamente para CPU.

## Arquitetura

```
src/
  game/            # núcleo independente de React (testável em Node)
    config.js      # constantes, ações e as 12 fases (cenário, paleta, obstáculos)
    engine.js      # GameEngine: estado, física, obstáculos, pontuação, fases
    gestures.js    # landmarks do MediaPipe -> ações (pular, agachar, chute, soco) + postura contínua (getPosture)
    storage.js     # localStorage/sessionStorage (perfil, ranking, sessão)
    sfx.js         # efeitos sonoros e trilha de fundo sintetizados via WebAudio
  hooks/
    usePoseDetection.js  # webcam + PoseLandmarker + loop de detecção + overlay
    useTouchMode.js      # detecta celular/tablet (pointer: coarse / primeiro touchstart)
  contexts/
    gameContext.jsx      # engine estável + snapshot (useSyncExternalStore) + som
  three/           # cena 3D (React Three Fiber / Three.js)
    GameScene.jsx  # Canvas, loop, câmera, efeitos de impacto
    Environment.jsx / SkyDome.jsx  # pista, cenário e céu de cada fase
    Character.jsx / Obstacles.jsx / Particles.jsx
  components/      # tela inicial, HUD, controles de toque, pausa, fim de jogo, ranking, ícones
tests/             # testes com node --test (motor, gestos, postura, storage)
public/            # modelo e wasm do MediaPipe servidos localmente
```

Decisões principais:

- O `GameEngine` é JavaScript puro; a cena 3D lê o estado do motor a cada frame (`useFrame`) sem re-renderizar o React, e a HUD assina um snapshot atualizado a ~10 Hz. Isso mantém a renderização leve.
- Os gestos usam limiares relativos à distância da câmera (largura dos ombros) e calibração inicial da pose. Falhas curtas de detecção (1–2 frames) não descartam a calibração; ela só é refeita se a pose sumir por mais de 1,8 s.
- A postura contínua (`getPosture()`) é suavizada por tempo (`offsetX` e `lean` em [-1, 1]) e o motor aplica histerese na troca de faixa; se a pose parar de chegar, a inclinação do corpo volta a zero sozinha após 1,2 s. A inclinação soma-se à inércia natural da troca de faixa.
- O pulo, o agachamento e o chute/soco têm janelas de tolerância generosas para recompensar o gesto no ritmo certo.
- Os controles de toque usam Pointer Events (multitoque: dá para segurar Agachar e tocar em Pular ao mesmo tempo), disparam direto no motor e só existem em modo toque; o teclado continua ativo no computador.
- Assets do MediaPipe são locais, então o jogo funciona offline depois de carregado (sem CDN).

## Scripts de teste

`npm test` executa 48 testes em Node cobrindo:

- `tests/engine.test.js`: contagem regressiva, pulo, obstáculos, colisões, invencibilidade, destruição com chute/soco, progressão de fases, vitória, pausa, geração aleatória de obstáculos, as 12 fases e o espelho do corpo (`setBodyInput`: faixas com histerese, cruzamento direto, centro sem brigar com teclado/toque, inclinação com timeout, pausa e fim de corrida).
- `tests/gestures.test.js`: calibração, detecção de cada gesto e postura contínua (offset lateral espelhado, inclinação com zona morta, suavização e reset) com landmarks sintéticos.
- `tests/posture.test.js`: integração detector de postura → motor (corpo deslocado/inclinado espelhado na faixa e na inclinação do personagem).
- `tests/sfx.test.js`: barramento de efeitos ampliado com compressor, modo mudo, trilha suave (entrada/saída com fade, agendamento de notas, início/parada) e tolerância a ambiente sem WebAudio.
- `tests/storage.test.js`: perfil, ranking local/sessão, recordes e tolerância a storage corrompido/indisponível.
