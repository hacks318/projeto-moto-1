# AGENTS.md — Guia do projeto para IAs (leia primeiro!)

> **Se você é uma IA começando neste projeto pela primeira vez, leia este arquivo
> inteiro antes de alterar qualquer código.** Depois leia `EXPANSION.md` (a spec
> completa de expansão e o status de cada seção) e `README.md`.

---

## 1. O que é o PROJETO MOTO 1

Simulador de vida em mundo aberto (estilo GTA focado em motos) feito em
**HTML5 + Three.js (WebGL)**, sem etapa de build. Roda igual no PC, no celular
(PWA instalável) e em APK Android. O jogador vive em "Moto City": trabalha
(motoboy, taxista, policial, caminhoneiro...), pilota motos/carros, foge da
polícia, compra veículos/casas, cumpre uma campanha em 8 capítulos e usa um
celular dentro do jogo com vários apps funcionais.

Idioma da interface e dos textos: **português (pt-BR)**. Moeda: **R$** (`fmtBRL`).

## 2. Como rodar (importante!)

Módulos ES (`import`) **não funcionam via `file://`** — sempre sirva por HTTP:

```bash
python -m http.server 8765
# jogo:  http://127.0.0.1:8765/game.html
# site:  http://127.0.0.1:8765/index.html
```

Não há bundler/build. As dependências ficam **locais** em `vendor/`
(`three.module.js` e `jszip.min.js`, copiados do npm) — o jogo roda 100% offline
depois do primeiro carregamento. Não troque para CDN.

## 3. Mapa de arquivos

| Arquivo | Papel |
|---|---|
| `index.html` | **Site de download** (hero animado em canvas, celular demo interativo, capturas, botões de APK/PWA/zip). O JS no fim da página gera os pacotes de download com JSZip e serve `downloads/PROJETO-MOTO-1.apk` direto se ele existir. |
| `game.html` | Jogo: estrutura do HUD, celular, mapa, painéis, menu inicial, controles de toque. Os `id`s aqui são referenciados por `js/ui.js` e `js/main.js` — **não renomeie ids sem atualizar os dois**. |
| `css/style.css` | Toda a interface (HUD, celular, mapa, painéis, touch, modo foto). |
| `js/main.js` | **Núcleo do jogo** (~1900 linhas): loop, jogador, câmera, colisões, polícia/infrações, motor de quests/empregos/campanha/corrida, interações (tecla E), painéis das lojas, ações da UI (`handleAction`), eventos dinâmicos, relógio/clima/necessidades, áudio. É o arquivo mais importante — mexa com cuidado. |
| `js/world.js` | Construção do mundo 3D: ruas/rodovias, quarteirões e prédios (por distrito), POIs com letreiros, semáforos, aeroporto, túnel, interior de casa (em 900,900), nuvens, chuva, ciclo dia/noite. Exporta `createWorld()` e `collideCircle()`. |
| `js/entities.js` | **Física de veículos (Seção 5)**, tráfego com IA (`TrafficSystem`: segue ruas/rodovia, para no sinal e para pedestres), pedestres (`PedSystem`) e `createVehicle()`. |
| `js/models.js` | Modelos procedurais: motos/carros/caminhão (rodas, faróis, painel+volante, letreiros de polícia), personagens com animação de caminhar/pilotar. |
| `js/ui.js` | HUD, **celular com apps**, **mapa completo + minimapa**, painéis, diálogos, toasts. Botões usam `data-act`/`data-arg` e são despachados para `APP.onUIAction(act, arg)` em `main.js`. |
| `js/data.js` | Dados puros: `VEHICLES`, `POIS`, `PROPERTIES`, `FOODS`, `OUTFITS`, `JOBS`, `STORY` (8 capítulos), `RACE_CPS`, `ACHIEVEMENTS`, `CONTACTS`, distritos, constantes do mapa. |
| `js/state.js` | `GameState`: estado do jogador, economia, XP/level, multas, **save em localStorage** (`projetoMoto1SaveV1`). |
| `js/audio.js` | Áudio 100% procedural (WebAudio): motor por RPM, sirene, chuva, rádio com 5 estações, buzina, cliques. Nenhum arquivo de som. |
| `vendor/` | Three.js 0.160 e JSZip locais. |
| `android-app/` | App Android: `MainActivity.java` (WebView + servidor HTTP local em 127.0.0.1 servindo `assets/game`), manifesto/recursos, gradle (alternativo) e **`build-apk.ps1/.bat` — o caminho oficial para gerar o APK** (aapt2+javac+d8+zipalign+apksigner, baixa JDK/SDK para `tools/` se faltar). |
| `downloads/` | `PROJETO-MOTO-1.apk` publicado (o site baixa daqui). |
| `sw.js` + `manifest.webmanifest` | PWA: cache offline e instalação como app. |
| `tests/` | Testes automatizados com Puppeteer (ver seção 9). |
| `tools/` | JDK 17 + Android SDK locais (só para build do APK). **Ignorado pelo git.** |
| `EXPANSION.md` | **Spec completa de expansão + status por seção.** Acompanhe por lá. |

## 4. Arquitetura — como as peças se conectam

- `main.js` cria o renderer, o mundo (`world.js`), o jogador e os sistemas, e roda o loop (`requestAnimationFrame`, dt limitado a 0,05s).
- A UI (`ui.js`) é "burra": lê o objeto global **`window.APP`** (definido em `main.js`) com getters (`player`, `playerVehicleEnt`, `quest`, `gpsTarget`, `camMode`, `state`...) e chama `APP.onUIAction(act, arg)`, `APP.setGPS()`, `APP.touch()`, `APP.onSetting()` etc. Para testar/debugar no console do navegador: `window.APP` expõe estado, jogador, veículo atual e a quest ativa.
- **Interações:** tudo que usa botão na tela passa por `data-act` → delegação global em `ui.js` → `handleAction(act, arg)` em `main.js` (um `switch` gigante com todos os serviços: banco, lojas, multas, garagem, casas, emergências, rádio...). Ao adicionar um botão novo, crie o `data-act` no HTML da UI **e** o case no `handleAction`.
- **Tecla E** (interagir): `updatePrompt()`/`doInteract()` em `main.js` monta a prioridade prompt a prompt (ação de quest → POI de dentro do veículo → descer/entrar em veículo → POI a pé → imóvel).

### Convenções de coordenadas e direção
- Mundo de **-600 a 600** em X/Z. Ruas na grade: `ROAD_XS = -480,-360,...,480` (passo 120), rodovia em anel em `±548`.
- `heading` em radianos: frente = `(sin(h), cos(h))` em (x,z); `mesh.rotation.y = heading`. **A** aumenta `heading` (esquerda), **D** diminui.
- Assinatura da física: `drivePhysics(ent, throttle, brake, steer, dt, opts)` em `entities.js` — usada pelo jogador, tráfego, polícia, rivais e suspeito. Não mude a assinatura sem atualizar todos os chamadores.

### Veículos (`entities.js` + `data.js`)
Cada veículo em `VEHICLES` tem: `type` (moto/carro/truck/police/ambulance), preço, vel. máx., aceleração, freio, grip, tanque, consumo, tamanho e lugares. A entidade (`createVehicle`) guarda posição via `mesh.position`, `heading`, `speed` (componente longitudinal), `vel{x,z}` (vetor com inércia/derrapagem), `gear`, `rpm`, `fuel`, `damage`, `oil`, `brakeWear`, `tireFlat`, `upgrades{motor,freio,pneu}`, `fallen`, etc.

**Física atual (Seção 5, já implementada):** marchas auto/manual (6+R, embreagem `X`, troca `.`/`,`), RPM, controle de tração (`T`), freio dianteiro/traseiro e freio de mão, derrapagem por grip lateral (chuva/pneu furado reduzem), empinada (`Shift` na moto), stoppie, queda com animação e auto-levantar, desgaste de freio/óleo/pneu e câmeras 3ª pessoa/guidão/interior/foto (`V`, botão 📸 salva PNG).

### Polícia e infrações (`main.js`)
Viaturas patrulham pelas ruas; infrações detectadas **perto de polícia ou em interseções sinalizadas** (velocidade, sinal vermelho, colisão, atropelamento, roubo de veículo) somam pontos → estrelas ★1–★5 → perseguição com bloqueio/reforços → abordagem (bust) ou fuga por falta de vista. Multas ficam em `state.s.fines` e são pagas no celular/delegacia.

### Quests, empregos e campanha (`main.js` + `data.js`)
Motor único de quests com tipos: `delivery`, `taxi`, `tow` (reboque), `police` (perseguição com viatura), `policeassist`, `fuel` (frentista), `race` (16 checkpoints + rivais). Os 10 empregos de `JOBS` e os 8 capítulos de `STORY` são montados pelos builders `buildDelivery/buildTaxi/buildTow/buildPoliceJob/buildFuelJob/buildRace`. Recompensa = base + por km (± bônus de prazo), XP, progressão do emprego a cada 3 serviços, conquistas (`ACHIEVEMENTS`).

### Mundo (`world.js`)
Distritos por posição do quarteirão (centro com prédios altos, favela com casas pequenas, industrial com galpões, rural com fazendas etc.), aeroporto com pista/torre/hangares/avião, túnel na rodovia norte, semáforos com ciclo sincronizado (`lightState`) usados pelo tráfego e pela infração de sinal. Colisores são caixas AABB em `world.colliders` (prédios/árvores); casas compráveis têm interior único em (900, 900).

### Save (`state.js` + `main.js`)
- Chave `projetoMoto1SaveV1` no localStorage; salva dinheiro, banco, veículos (pos./combustível/dano/cor/upgrades/**óleo/freios/pneu**), imóveis, nível/XP, missões, multas, estatísticas, conquistas, mensagens, ajustes, data/hora do jogo. Autosave a cada 15s + manual.
- **Compatibilidade é sagrada:** campos novos devem ter default na leitura (ex.: `v.oil ?? 100`, `S.settings.traction ?? true` já feito em `main.js` logo após o load). Nunca quebre saves antigos.
- `syncOwned()` em `main.js` copia cada veículo do jogador de volta para `S.vehicles` — se adicionar campo persistido no veículo, inclua lá **e** na criação do save (compra de veículo).

## 5. Como jogar (para testar manualmente)

`WASD`/setas mover e dirigir · `E` interagir/entrar/sair · `P` celular ·
`M` mapa · `Espaço` freio dianteiro (moto)/freio de mão (carro) · `Shift` correr/nitro/empinar ·
`V` câmera · `H` buzina · `R` rádio · `L` faróis · `.`/`,` marchas · `X` embreagem · `T` tração · `Esc` fechar/pausar.
No celular: joystick + botões de toque (inclui M+/M−/EMB).

O jogador **começa a pé com uma Moto Popular 150** encostada na rua (spawn ~(6,60)) e R$ 3.000.

## 6. Regras de trabalho neste projeto (do dono)

1. **Uma seção por vez** da spec (`EXPANSION.md`), na ordem **5 → 4 → 7 → 2 → 3 → demais** (a 5 já foi feita; a próxima é a **4 — Veículos**).
2. Antes de implementar uma seção: liste **o que já existe vs. o que falta** e mostre ao dono.
3. Leia o código existente antes de alterar; **não duplique** sistemas (melhorar > recriar).
4. Depois de implementar: **rode os testes** (`tests/`), corrija o que quebrar, atualize o `EXPANSION.md` (status), faça commit/push e mostre o resumo **aguardando aprovação** antes da próxima seção.
5. Não quebre saves antigos nem sistemas que já funcionam.
6. **Não instale nada na máquina do dono sem pedir** (nada de GitHub CLI, winget etc.). Dependência de teste (`puppeteer-core`, já no `package.json`) usa `npm install` dentro do projeto, que é aceitável para rodar os testes.

## 7. Publicação (GitHub + site + APK)

- Repo: **https://github.com/hacks318/projeto-moto-1** (público, branch `main`)
- Site no ar (GitHub Pages): **https://hacks318.github.io/projeto-moto-1/**
- Push normal: `git push` funciona usando a credencial já salva no Windows (Git Credential Manager, conta `hacks318`). Se precisar, o método que funcionou foi obter o token de `git credential fill` **em memória** (nunca imprima/salve o token) e dar push com URL `https://x-access-token:<token>@github.com/hacks318/projeto-moto-1.git`, depois `git fetch origin` para sincronizar o upstream.
- Nunca versione: `tools/`, `node_modules/`, `android-app/build/`, `android-app/debug.keystore` (já estão no `.gitignore`).
- **APK:** rode `build-apk.bat` (ou `android-app/build-apk.ps1`). Ele baixa JDK 17 + platform/build-tools 34 para `tools/` se faltar (usa `curl.exe` quando disponível), compila (`aapt2`/`javac`/`d8`/`zipalign`/`apksigner`) e grava **`downloads/PROJETO-MOTO-1.apk`** assinado. A chave debug fica persistente em `android-app/debug.keystore` (não versionar). Depois do build, commite o APK novo.
- Depois de cada push, o Pages reconstrói sozinho (~1 min); confira com `curl` se o arquivo novo está no ar (ex.: procurar `wheelie` em `/js/entities.js`).

## 8. Estilo e cuidados do código

- Sem framework de build: ES modules puros, imports relativos (`../vendor/three.module.js`). Texturas, modelos e sons são **procedurais** (canvas/WebAudio) — não adicione assets/binários pesados sem necessidade.
- UI em pt-BR, valores com `fmtBRL()`. Notificações: `notify(msg, tipo)` de `ui.js`.
- `main.js` é grande e monolítico de propósito (loop + sistemas acoplados). Prefira mudanças cirúrgicas: reuse `drivePhysics`, os builders de quest, `handleAction`, `showPanel` etc.
- O mundo é gerado com RNG com seed fixa (`mulberry` em `world.js`) — manter determinístico.
- Cuidado com o loop: `dt` é clampado a 0,05s; em testes headless o FPS é baixo (SwiftShader), então espere mais tempo real entre ações e leia o estado por `window.APP`, não por timing.
- Avisos de CRLF do git no Windows são normais/esperados.

## 9. Testes (`tests/` + Puppeteer)

Preparação (uma vez): `npm install` (instala `puppeteer-core`, que usa o Chrome já instalado) e suba o servidor:

```bash
python -m http.server 8765 --bind 127.0.0.1
node tests/test-drive.mjs     # entrar na moto, dirigir, celular, mapa
node tests/test-quest.mjs     # entrega completa de motoboy + posto + save
node tests/test-more.mjs      # campanha cap.1, corrida com rivais, procurado
node tests/test-shops.mjs     # banco, posto, oficina, comida, multas, SAMU, roupas, casa/interior
node tests/test-section5.mjs  # marchas, embreagem, tração, empinada/queda, câmeras, pneu/óleo
node tests/test-site.mjs      # site, gerador/download do APK, celular demo
```

Detalhes que os testes esperam (não quebre à toa): jogador nasce em ~(6,60) e a moto inicial em ~(11,72); `window.APP.player.pos.set(...)` teleporta; `APP.onUIAction('job-start','motoboy')` etc. funcionam para dirigir os sistemas. Em headless lento, aumente os `wait()` em vez de presumir timing.

## 10. Estado atual e próximos passos

- **Feito:** base completa (itens 1–21 do pedido original) + expansão inteira (Seções 5, 4, 7, 2, 6, 3, 1, 8, 9, 10, 11, 12, 13 no núcleo — ver `EXPANSION.md`). Inclui 26 veículos (modelos GLTF do Sketchfab, CC Attribution, em `assets/sketchfab/models/` com créditos em `CREDITS.json`), ruas do Sketchfab instanciadas no mapa, personagens 3D, praia/porto/serra, pedágios/radares, pistas esportivas, negócios próprios e desafios diários. Último commit: ver `git log`.
- **Próximo:** polimento contínuo (interiores dedicados por loja, prova de habilitação, chunking/gamepad) — sempre via testes em `tests/` e sem quebrar saves antigos (novos campos com default após o load; save em 3 slots `projetoMoto1Save_slot1..3`, chave legada migrada).
