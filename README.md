# 🏍️ PROJETO MOTO 1

**Simulador de vida em mundo aberto** — trabalhe, pilote motos e carros, fuja da polícia,
compre veículos e casas e construa sua história em Moto City.

Jogo completo em HTML5 + Three.js (WebGL), com site de download e app Android (APK).

---

## ▶ Como jogar

### Opção 1 — Site (recomendado)

Sirva a pasta com qualquer servidor HTTP estático (os módulos JS não rodam via `file://`):

```bash
python -m http.server 8000
# abra http://localhost:8000/index.html  (site) ou /game.html (jogo direto)
```

### Opção 2 — App Android (APK)

1. Baixe o APK em **Downloads** no site (`index.html#download`), ou
2. Gere você mesmo: execute `build-apk.bat` na raiz — ele baixa JDK/Android SDK se
   necessário e produz `downloads/PROJETO-MOTO-1.apk` assinado.
3. Copie o APK para o celular e toque para instalar (Android 8+).

### Opção 3 — PWA

No Chrome/Android, abra o site e escolha **Instalar app** — ícone na tela inicial,
tela cheia e funciona offline após o primeiro carregamento.

---

## 🎮 Controles

| Tecla | Ação |
|---|---|
| `W A S D` / setas | Mover / dirigir / pilotar |
| `Espaço` | Freio / freio de mão |
| `Shift` | Correr (a pé) · nitro (veículo) |
| `E` | Interagir · entrar/sair de veículo · pegar entregas |
| `P` | Celular (banco, empregos, missões, multas...) |
| `M` | Mapa completo + GPS |
| `H` / `R` / `L` / `C` | Buzina · estação de rádio · faróis · distância da câmera |
| `V` | Câmera: 3ª pessoa → guidão → interior → foto 📸 |
| `.` / `,` (manual) | Subir / descer marcha · `X` embreagem · `T` controle de tração |
| `Shift` | Correr (a pé) · empinar (moto) / nitro (carro) |
| `Espaço` | Moto: freio dianteiro · Carro: freio de mão (derrapa) |
| Mouse | Arrastar gira a câmera · roda dá zoom |
| `Esc` | Fechar telas / pausar |

No celular: joystick virtual + botões de ação.

---

## 🌎 O que tem no jogo

- **Mundo aberto 1,2 km × 1,2 km** — Centro, Comercial Norte, Residencial Oeste, Favela Alta,
  Condomínio Leste, Industrial Sul, Zona Rural (com lago), Aeroporto Internacional e o anel
  rodoviário com túnel e guard-rails. Ciclo dia/noite e clima dinâmico (sol, nuvem, chuva, tempestade).
- **26 veículos** — motos (scooter, popular, trilha, esportiva, superbike, custom, naked, Harley, clássica),
  carros (hatch, sedan, SUV, coupé, muscle, esportivo, superesportivo, picape, van, táxi), serviço
  (caminhão, ônibus, guincho, viatura, ambulância) e extras (bicicleta, jet ski, lancha, helicóptero) —
  com modelos 3D do **Sketchfab** (CC Attribution, créditos em `assets/sketchfab/CREDITS.json` e no rodapé do
  site) aplicados ao jogador, ao tráfego e aos estacionados; compra à vista/financiada/usado, test drive,
  vista 3D, modo criativo e chamar pelo celular.
- **Expansão completa** (ver `EXPANSION.md`): 3 slots de save + criação de personagem + tutorial; casa
  detalhada com móveis posicionáveis e higiene; loja de móveis, lava-rápido, academia, cinema, shopping e
  bombeiros; praia sul e porto leste com água navegável (lancha/jet ski), serra com mirante, pedágios e
  radares; pistas de arrancada (400 m), motocross e manobras com recordes; negócios próprios com
  funcionários e lucro diário; desafios diários; oficina com escapamento/suspensão/neon/placa/adesivos.
- **Trânsito e pedestres com IA** — respeitam semáforos e limites, freiam para pedestres,
  buzinas, acidentes, engarrafamentos e perseguições como eventos dinâmicos.
- **Polícia** — patrulha reativa: excesso de velocidade, sinal vermelho, colisões, atropelamento
  e roubo geram multas e procurado ★1–★5, perseguição com bloqueio, abordagem e fuga.
- **Celular (tecla P)** — Banco (poupança/juros/empréstimo), Contatos, Mensagens, GPS, Empregos,
  Missões, Loja, Multas, Emergência (190/SAMU/guincho/combustível), Notícias ao vivo, Rádio e Ajustes.
- **10 empregos** com tarefas reais, pagamento por distância, bônus por prazo e progressão:
  motoboy, pizza, taxista, app, policial, mecânico (reboque), caminhoneiro, frentista,
  entregador e motorista executivo.
- **Campanha em 8 capítulos** com diálogos, mais corridas repetíveis (16 checkpoints, 3 rivais),
  6 imóveis compra/aluguel com interior e garagem, fome/sede/energia/saúde, roupas e capacetes,
  rádio com 5 estações, sons procedurais (motor, sirene, chuva), nível/XP, reputação,
  12 conquistas e **salvamento automático** (localStorage).

## 🗂 Estrutura

```
index.html          Site de download (APK/PWA/zip) + hero animado
game.html           Jogo (HUD, celular, mapa, menus)
css/style.css       Interface do jogo
js/main.js          Núcleo: jogador, física, polícia, missões, economia, eventos
js/world.js         Mundo 3D: cidade, bairros, rodovias, semáforos, clima, praia/porto/serra/pistas
js/entities.js      Tráfego, pedestres e física de veículos
js/models.js        Modelos procedurais de veículos/personagens + GLTF do Sketchfab
js/ui.js            HUD, celular, mapa/minimapa, painéis de lojas
js/data.js          Veículos, POIs, empregos, campanha, imóveis, preços, negócios e desafios
js/state.js         Estado, economia, progressão e save (3 slots)
js/audio.js         Áudio procedural (motor, rádio, sirene, chuva)
assets/sketchfab/   Modelos GLTF (CC Attribution) + CREDITS.json
vendor/             Three.js e JSZip (locais, sem CDN)
android-app/        Projeto Android do APK (WebView + servidor local do jogo)
build-apk.bat       Gera downloads/PROJETO-MOTO-1.apk
downloads/          APK publicado (quando gerado)
tests/              Testes automatizados (Puppeteer)
```

## 🔨 Gerar o APK

```bat
build-apk.bat
```

Baixa JDK 17 + Android SDK para `tools\` (se faltar), compila com
`aapt2 + javac + d8 + zipalign + apksigner` e salva o APK assinado em
`downloads\PROJETO-MOTO-1.apk`. O site (`index.html`) detecta o APK publicado e
oferece o download direto; enquanto ele não existe, o botão gera o pacote Android
compactado com o jogo dentro (para rodar o mesmo `build-apk.bat`).

## 🧪 Testes

```bash
npm i -D puppeteer-core   # opcional
python -m http.server 8765
node tests/test-drive.mjs   # menu, moto, celular, mapa
node tests/test-quest.mjs   # entrega completa + posto + save
node tests/test-more.mjs    # campanha cap.1, corrida, procurado
node tests/test-site.mjs    # site, gerador de APK, celular demo
```
