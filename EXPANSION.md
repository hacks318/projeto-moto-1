# PROJETO MOTO 1 — Plano de Expansão

> Spec completa de expansão do simulador (PC, PWA e APK Android).
> Regras: implementar uma seção por vez, testar cada etapa (pasta `tests/`),
> não quebrar saves antigos e aguardar aprovação antes de continuar.
> **Ordem:** Seções 5 → 4 → 7 → 2 → 3 → demais.

## Status

- [x] **Seção 5 — Pilotagem e física** (implementada)
- [x] **Seção 4 — Veículos** (modelos Sketchfab GLTF + procedurais, inclui 15 carros com nome real e o app Veículos no celular; concessionária pelo celular, financiamento, test drive, usados, criativo, chamar veículo, vista 3D)
- [x] **Seção 7 — Celular** (Pix, garagem, delivery, táxi, rede social, câmera/galeria, papel de parede, App Trabalho com expediente/gorjetas/avaliação)
- [x] **Seção 2 — Casa detalhada + móveis** (quarto/cozinha/banheiro/garagem, cama, guarda-roupa, geladeira, fogão, chuveiro, TV; loja de móveis com posicionamento/girar/mover/vender; higiene)
- [x] **Seção 6 — Oficina expandida** (escapamento, suspensão, rodas, adesivos, neon, placa, pintura por peça, lava-rápido, sujeira; roupas/jaquetas/luvas/boné/óculos)
- [x] **Seção 3 — Mapa expandido** (praia sul + porto leste com água das WATER_ZONES, serra com mirante, estrada de acesso, pedágios, radares, pistas de arrancada/motocross/manobras, viagem rápida paga; ruas do Sketchfab instanciadas sobre as vias)
- [x] **Seções 1, 8, 9, 10, 11, 12, 13 (núcleo)** — menu 3 slots + criação de personagem + tutorial; negócios próprios com funcionários/lucro diário; higiene/academia/cinema/shopping; radares e pedágio com multa; desafios diários, arrancada, motocross, manobras e recordes; dia/noite/chuva/neblina; configurações de gráfico/volume/marchas/criativo

Pendências menores (polimento futuro, não bloqueiam o jogo): interior dedicado por tipo de loja (hoje são painéis funcionais), setas de mudança de faixa e multa por placa, prova de habilitação completa, chunking do mapa e gamepad.

- **Modelos Sketchfab (auditoria dez/2026):** ver `SKETCHFAB-RESEARCH.md` + `sketchfab-lista.json`/`baixar-sketchfab.ps1`. Corrigidos mapeamentos trocados/duplicados (scooter=bike, suv=muscle, caminhonete=sports car, Porsche duplicado, Ninja de 18 MB na naked) usando arquivos já baixados; lacunas (táxi/van/ônibus/viatura/ambulância/caminhão/guincho/bike/heli + personagens animados) têm lista final CC Attribution pronta — download aguarda login/token do dono (API retorna 401 sem credencial).

## Realismo — Fases 1–6 (pedido do dono, dez/2026)

- **Fase 1 Iluminação/materiais ✅** (`tests/test-phase1.mjs` 12/12 PASS em 30/dez): ambiente PBR via PMREM do céu procedural (0 MB, offline), sol no shader do céu, asfalto molhado na chuva (`wetMats` compartilhados), janelas com `emissiveMap` acesas à noite, pool de PointLights de poste (0/4/8 por qualidade), `applyQuality()` de verdade (baixa/média/alta), `APP.fps` + `APP.renderer` expostos. ACES/sRGB/PCFSoft já existiam.
- **Regressão (30/dez/2026, headless SwiftShader ~1 FPS, RAM livre ~1 GB; zero erros de página):** PASS `test-phase1` 12/12 · `test-phone-veiculos` 15/15 · `test-fase2` (lote 1) 9/9 · `test-fase2-lote` lote 2 25/25 · `test-fase2-lote` 15 carros 15/15 · `test-drive` · `test-site` · `test-more` (esperas ~4 s) · `test-shops` sem erros. FAILs de timing/ambiente: `test-section4` 2 (dirigir GLB/SUV) · `test-section5` 4 (marchas auto, `.`, embreagem, empinada) · `test-realism-batch` 1 (suspensão) · `test-sections71` 3 (tutorial x2, expediente paga) · `test-sections3` 3 (motocross x2, viagem rápida) · `test-sections26` Chrome headless caiu no 4º check (cama/chuveiro PASS) · `test-quest` não rodado. FPS Android não medido (só `APP.fps` no aparelho real).
- **Fase 2 Modelos (30 carros + 30 motos) 🔄 — lote 1 + lote 2 + 15 carros nomeados + app Veículos ✅; aguardando lista de motos do dono:**
  - **Lote 1 (4 carros + 5 motos) ✅:** `tests/test-fase2.mjs` 9/9 PASS; auditoria +Z (`tests/audit-modelos.mjs`): `hatch_usado` π, `sedan_antigo` −π/2, `scooter110` π (corrigido — antes de lado), `cinquentinha` −π/2; demais 0.
  - **Lote 2 (slots 6–30) ✅ 25 de 29 no jogo:** 19 carros + 6 motos (5 GLB + glTF `moto-fc7dc7/scene.gltf`) em `assets/sketchfab/models/`, `GLB_VEHICLES` com rotY auditado (+Z = frente), `tests/test-fase2-lote.mjs` 25/25 PASS. Descartados (GLB inadequado; veículo fica no procedural; GLBs removidos de `assets/`): `sedan_esportivo` (deitado), `trail250` (fileira de 5 motos), `esportiva300` (diorama com base), `cafe_racer` (diorama com poste).
  - **15 carros com nome real ✅:** `gol_g4, golf_gti_mk7, civic_g10, corolla_gr, opala_ss, camaro_ss, bmw_m3_comp, skyline_r34, aventador_svj, porsche_gt3rs, uno_mille, celta, jetta_gli, mustang_gt, supra_mk5` — 130,8 MB de GLB (texturas ≤1024 px, buffers compactados), fichas em `js/data.js` (+ `sketchfab:{uid,author,title}` → “Ver em 3D”), rotação auditada e `test-fase2-lote` 15/15 PASS.
  - **App Veículos no celular ✅** (`tests/test-phone-veiculos.mjs` 15/15 PASS): loja + “Preparar veículo” (upgrades/peças/estética/manutenção em qualquer veículo da garagem), ícones de capa em SVG desenhado (sem emoji), painel “Créditos dos modelos 3D” em Ajustes lendo `assets/sketchfab/CREDITS.json` (75 entradas).
  - **Créditos/cache:** `CREDITS.json` 75 entradas (26 base + 9 lote 1 + 25 lote 2 + 15 carros), `CREDITOS.md` reescrito, rodapé do `index.html` com todos os autores, `sw.js` cache **`moto1-v6`** (GLBs novos fora do precache, cacheados na 1ª visita; glTF `moto-fc7dc7` no precache).
  - **Tamanho:** `assets/` ~400,9 MB (novos ~194 MB: 15 carros 130,8 MB, lote 2 ~52 MB, lote 1 ~11 MB); carregamento sob demanda via GLTFLoader.
  - **Slots sem modelo conforme** (CC0/CC BY genérico sem marca/jogo — não inventados): carros 2, 13, 15, 18, 26, 27; motos 7, 10, 11, 12, 13, 16, 18, 19, 20, 21, 22, 23, 24, 30 (detalhe em `CREDITOS.md`).
  - **Download:** sessão logada do dono no Chrome dedicado (perfil `%TEMP%\opencode\sketchfab-profile`, porta 9223) + `node sketchfab-baixar.mjs lote <lista.json>`; `SKETCHFAB_API_TOKEN` nunca existiu no ambiente (API direta 401); token nunca escrito em arquivo/log/commit. Listas: `sketchfab-lista-fase2.json`, `sketchfab-lista-fase2b.json`, `sketchfab-lista-carros15.json`.
  - **Próximo:** lista de motos do dono → baixar/integrar/auditar → commit/push.
- Fases 3–6: não iniciadas; planos por fase antes de codar.

## Lote de realismo (2026-12-28)

- **Extrato bancário:** depósitos, saques, empréstimos, Pix e compras via `spend()` geram lançamentos em `S.transactions` (máx. 80), exibidos no app Banco do celular.
- **Peso/suspensão:** `VEHICLE_CLASS` + `vehicleTelemetry()` em `data.js`; cada veículo carrega `weightKg`/`suspBase`; a física usa peso/suspensão no mergulho (amortecido pelo nível de suspensão) e o HUD mostra peso/suspensão.
- **Som por categoria:** perfis de motor por tipo (moto, scooter, carro, caminhão, viatura, ambulância, bike, jet ski, lancha, heli) ajustados por upgrade de motor e escapamento.
- **Pose entrar/descer:** animação curta de subir/descer do veículo, só visual, sem arrastar a posição lógica.

## Seção 5 implementada — detalhes

- **Marchas:** modo automático (padrão) e manual (`.`,`,` ou botões de toque), 6 marchas + ré,
  troca com corte de torque (embreagem), limitador de giro no modo manual.
- **Embreagem:** segurar `X` desengata — o giro sobe livre e o veículo roda por inércia.
- **Giro (RPM):** barra no HUD + leitura em rpm no velocímetro; consumo de combustível por giro/carga.
- **Controle de tração** (`T` / Ajustes): limita o giro de roda nas marchas baixas.
- **Física com inércia:** velocidade vetorial separada da direção — derrapagem real,
  freio de mão (`Espaço` em carro) reduz o grip traseiro e joga a traseira.
- **Freios:** dianteiro (`Espaço` em moto) e traseiro (`S`) separados; desgaste de freio
  reduz a frenagem até a revisão na oficina.
- **Empinada** (`Shift` + acelerador em moto), **stoppie/RL** (freio dianteiro forte),
  inclinação conforme a curva e **queda** com animação ao perder o equilíbrio/colidir forte
  — o personagem se levanta sozinho após ~1,5s (dano de saúde/veículo pequeno).
- **Mecânica:** dano reduz potência; **óleo** baixa com o uso (sem óleo, o motor se danifica);
  **pneu furado** em batidas fortes (grip menor, veículo puxa e fica instável).
  Tudo resolvido na oficina: revisão completa, troca de óleo e pneu novo.
- **Câmeras** (`V` ou botão 🎥): 3ª pessoa → **guidão** (1ª pessoa na moto/carro) →
  **interior** (painel + volante nos carros; capacete na moto) → **modo foto**
  (órbita livre, HUD some, botão 📸 salva PNG).
- Carros ganharam painel e volante; IA de trânsito/polícia usa a mesma física nova.

## Especificação completa (referência)

### 1. Menu e começo
Menu com Novo jogo, Continuar, 3 slots de save, Configurações e Controles.
Criação de personagem (nome, gênero, rosto, cabelo, pele e roupa).
Tutorial curto e pulável: andar, subir na moto, usar o celular e a primeira entrega.

### 2. Casa inicial
Casa simples com quarto, cozinha, banheiro e garagem. Cama (dormir e salvar), guarda-roupa,
geladeira, fogão, chuveiro e TV. Loja de móveis e decoração com posicionamento livre.
Casas melhores, apartamento, mansão e sítio, com aluguel e contas.

### 3. Mapa
Centro, bairros, favela, condomínio, industrial, rural, aeroporto, praia, serra, porto e cidade
vizinha. Rodovias, pontes, túneis, viadutos, estradas de terra, pedágios e radares.
Pista de corrida, arrancada, motocross e praça de manobras. Interiores de lojas, hospital,
delegacia, banco e oficina. Minimapa, mapa com filtros, rota pelas ruas e viagem rápida paga.

### 4. Veículos
Motos (scooter, urbana, trilha, custom, naked, esportiva, superbike); carros (popular, sedan,
SUV, picape, esportivo, superesportivo); serviço (caminhão, ônibus, van, táxi, viatura,
ambulância, guincho); extras (bicicleta, jet ski, barco, helicóptero).
Compra na concessionária ou pelo celular, com vista 3D, ficha, test drive, financiamento e usados.
Chamar veículo próprio pelo celular. Modo criativo separado com qualquer veículo grátis.
Modelos detalhados, silhueta própria, painel, rodas que giram e esterçam.

### 5. Pilotagem e física
Marchas automática e manual, embreagem, giro e controle de tração. Inclinação, inércia, freio
dianteiro e traseiro, derrapagem, empinada, RL e queda. Dano visual e mecânico, pneu furado,
combustível, óleo e desgaste. Câmeras: 3ª pessoa, guidão, interior e modo foto.

### 6. Oficina e personalização
Motor, escapamento, freios, suspensão, pneus, rodas, carenagem, pintura, adesivos, neon e placa.
Lava-rápido. Capacetes, jaquetas, luvas, calças, tênis e acessórios.

### 7. Celular
Apps: banco, Pix, missões, GPS, garagem, loja de veículos, imobiliária, delivery, táxi, mecânico,
emergência, contatos, mensagens, ligações, rede social, câmera, galeria, rádio, notícias, relógio e ajustes.
Notificações e papel de parede personalizável.
**App Trabalho:** vagas com salário/nível/requisitos/veículo; candidatar, aceitar, pausar e pedir
demissão; expediente com cronômetro e meta do dia; aceitar/recusar pedidos com distância, prazo,
pagamento e rota; extrato por dia/semana, gorjetas, bônus e gastos; carreira com nível, XP,
avaliação dos clientes e promoções; agenda e avisos de prazo; um expediente por vez e penalidade justa.

### 8. Trabalho e economia
Entregador, motoboy, taxista, motorista de app, caminhoneiro, frentista, mecânico, policial,
bombeiro, socorrista, piloto e vendedor. Negócio próprio (oficina, pizzaria, frota): contratar NPCs,
salários, comprar veículos, acompanhar lucro/despesas. Preços equilibrados.

### 9. Vida e NPCs
Fome, sede, energia, saúde e higiene sem punir demais. NPCs com rotina, diálogos, amizades e
pedidos de ajuda. Restaurantes, mercado, academia, cinema, shopping e encontros de moto.

### 10. Trânsito e polícia
Semáforos, setas, mudança de faixa, engarrafamentos, ônibus em pontos e pedestres na faixa.
Habilitação com prova, multas, pontos, blitz, radar, apreensão e pátio.

### 11. Missões e diversão
História em capítulos, missões secundárias e desafios diários. Corridas de rua, circuito,
arrancada, motocross e manobras com ranking local. Conquistas, colecionáveis e eventos de fim de semana.

### 12. Visual e som
Dia/noite, chuva, neblina, asfalto molhado, sombras e luzes da cidade. Animações de subir, descer,
cair e levantar. Som de motor por veículo, vento, pneus, batidas, cidade e rádio.

### 13. Configurações e desempenho
Gráficos baixo/médio/alto, limite de FPS, distância de visão, volume e sensibilidade.
Botões de toque reposicionáveis e suporte a controle. Mapa carregado por partes (chunking) p/ celular fraco.
