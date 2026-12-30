# Créditos de modelos 3D — PROJETO MOTO 1

> Regra (Fase 2): apenas **CC0 ou CC BY**, nada com NC, nada de logo de marca real, nada extraído de outros jogos.
> Registro completo (nome/autor/link/licença/arquivo) em `assets/sketchfab/CREDITS.json` — **75 entradas**, todas CC Attribution.
> O jogo lê essa mesma lista no **celular › Ajustes › Créditos dos modelos 3D**, e o rodapé do site (`index.html`) lista os autores.

## Resumo

| Origem | Modelos | Onde |
|---|---|---|
| Base original (26) | 26 | `CREDITS.json` (categoria `moto`/`carro`/`personagem`/`chao`) |
| Fase 2 lote 1 | 9 (4 carros + 5 motos) | `CREDITS.json` + tabela abaixo |
| Fase 2 lote 2 | 25 (19 carros + 6 motos) de 29 baixados | `CREDITS.json` + tabela abaixo (4 descartados) |
| Fase 2 — 15 carros com nome real | 15 carros | `CREDITS.json` + tabela abaixo |

Arquivos ficam em `assets/sketchfab/models/` (GLB ou pasta glTF). Texturas acima de 1024 px foram reduzidas e buffers não usados removidos para caber no PWA/APK.
Arquivos `.glb` do lote 2/15 carros **não entram no precache** do `sw.js` (cache `moto1-v6`): são baixados ao escolher o veículo e ficam no cache na 1ª visita.

## Fase 2 lote 1 — no jogo (CC Attribution)

| Slot | Modelo | Autor | Licença | Link |
|---|---|---|---|---|
| Carro 1 enferrujado | Old Rusty Car - Vintage 3D Model | gm-0016 | CC Attribution | https://sketchfab.com/3d-models/none-4aee793b2f3a4a16a1210293cd16bff7 |
| Carro 2 subcompacto antigo | — sem modelo bom encontrado até agora — | — | — | — |
| Carro 3 hatch usado | Low Poly 2000's French Beater HatchBack Car | iwak.rebus | CC Attribution | https://sketchfab.com/3d-models/none-eae11aa88df643a790b3d8a8db741920 |
| Carro 4 sedã antigo | PSX Sedan Car | jonniemadeit | CC Attribution | https://sketchfab.com/3d-models/none-90bbcad62e0d480581bf0a191b2f6bd2 |
| Carro 5 perua | Prop_Stationwagon_01_Repaired | iwak.rebus | CC Attribution | https://sketchfab.com/3d-models/none-191da06f3b784d009fed92a926cbce1d |
| Moto 1 mobilete | Low-poly Yellow Moped | strawbie133 | CC Attribution | https://sketchfab.com/3d-models/none-a6281bebd5b146c9b6f4c365202822e3 |
| Moto 2 cinquentinha | Summer Scooter | steryo | CC Attribution | https://sketchfab.com/3d-models/none-19a62f2cd913458d96fd0d61c92abc2b |
| Moto 3 enferrujada | Old Motorbike | harway | CC Attribution | https://sketchfab.com/3d-models/none-0de6ddeac5b544f0b0890ecdb8bcfa8a |
| Moto 4 scooter 110 | Low-Poly scooter | supakorn.pim | CC Attribution | https://sketchfab.com/3d-models/none-a7854d4c90f743baa75e3f4a7a333357 |
| Moto 5 street 110 | Mid-poly street motorcycle | tonycheuk | CC Attribution | https://sketchfab.com/3d-models/none-6c576c901a094b0d83e490a10c7b8021 |

Rotação auditada (`tests/audit-modelos.mjs`, vista +Z = frente): corrigidos `hatch_usado` (π), `sedan_antigo` (−π/2) e `scooter110` (π); demais confirmados em 0.

## Fase 2 lote 2 — no jogo (25 de 29 baixados, CC Attribution)

Baixados pela UI do Sketchfab na sessão logada do dono (Chrome dedicado porta 9223, `node sketchfab-baixar.mjs lote sketchfab-lista-fase2b.json`); token nunca é escrito em arquivo/log/commit. Alternativa: `SKETCHFAB_API_TOKEN` no ambiente ou zip manual + `baixar-sketchfab.ps1`.

| Chave | Modelo | Autor | Arquivo em `assets/sketchfab/models/` | MB | Link |
|---|---|---|---|---|---|
| furgao_velho | (FREE) Zuk 3D model | lionsharp | `carro-bb4ojb.glb` | 1,51 | https://sketchfab.com/3d-models/none-bb4OJb5V4L0hgYjM3vtGvPB7ZMt |
| picape_velha | Old Pickup Truck | Pivoga | `carro-813647.glb` | 0,39 | https://sketchfab.com/3d-models/none-813647cb02614fa3bcd6c3401bd69f02 |
| hatch_novo | Hatchback | MaG80 | `carro-d7ac46.glb` | 1,10 | https://sketchfab.com/3d-models/none-d7ac4672e23c4705b6bb3050fa3a6bbe |
| sedan_compacto | Low-Poly Sedan car | scailman | `carro-aeb269.glb` | 0,40 | https://sketchfab.com/3d-models/none-aeb2699532b4402e8b75ec8888b800b9 |
| picape_pequena | Pickup_Truck_Scene | Premisul | `carro-fcd136.glb` | 0,58 | https://sketchfab.com/3d-models/none-fcd1362ddc45471b8d53cec41ee38582 |
| hatch_medio | 2017 Allerauto Wolf | NNXST | `carro-1f216b.glb` | 1,61 | https://sketchfab.com/3d-models/none-1f216b6075e34ec19b1a05a96add8f4d |
| sedan_medio | Generic USA/EU Station wagon | anserkon | `carro-c14f27.glb` | 0,66 | https://sketchfab.com/3d-models/none-c14f271c9d414b8e8d25e7cec3bb44f5 |
| suv_compacto | Stylized SUV Car | nirvanastudio | `carro-b919f6.glb` | 0,76 | https://sketchfab.com/3d-models/none-b919f6125e0e42d999d27d3a8aa5c0be |
| picape_dupla | Silver Double-Cab Utility Pickup | KABURAKURIA | `carro-522759.glb` | 6,28 | https://sketchfab.com/3d-models/none-5227592395984b678ed6dcd6aec9faa6 |
| jipe4x4 | Military Jeep Low Poly - Game Ready 3D Vehicle | KidBi-Gaming | `carro-935856.glb` | 0,28 | https://sketchfab.com/3d-models/none-935856d763bf49aca45a48fae3a6846c |
| coupe | SHC MC Free Promotion Car | denniswoo1993 | `carro-cfaabd.glb` | 3,86 | https://sketchfab.com/3d-models/none-cfaabdec76a74b68a48ba5657b6d9aee |
| muscle_classico | Muscle Car Classic Blue Low Poly | AngelGS | `carro-13f1df.glb` | 0,10 | https://sketchfab.com/3d-models/none-13f1dfbb79e843348561c2acb2203cd1 |
| suv_luxo | black luxury SUV car | paras.c | `carro-8b7d44.glb` | 4,35 | https://sketchfab.com/3d-models/none-8b7d44ed8b62446ab38f1cac92d59947 |
| sedan_luxo | Full-size american sedan from the early 90s | MaG80 | `carro-1968c0.glb` | 0,45 | https://sketchfab.com/3d-models/none-1968c06ab88f4b74bbddcdf037acfbb9 |
| conversivel | Low Poly Convertible Cartoony Car | the.snajp | `carro-f19afa.glb` | 0,18 | https://sketchfab.com/3d-models/none-f19afafe95e145c8bf9a1544c1a19b6d |
| muscle_moderno | Modern Muscle Car | ballis.terry | `carro-e7c55a.glb` | 0,24 | https://sketchfab.com/3d-models/none-e7c55aa5d40e41b2a3d1797bedf5d265 |
| super_v8 | low poly supercar | the_86_guy | `carro-6a0095.glb` | 0,51 | https://sketchfab.com/3d-models/none-6a00959ab47b4fc5b08e8c92590904bd |
| super_v12 | Futuristic Sci-Fi Car | dylanheyes | `carro-525bb5.glb` | 1,40 | https://sketchfab.com/3d-models/none-525bb5ad44d34ad1b74aca686ea836a4 |
| hipercarro | CFS-6 | Explode_Arts | `carro-98a055.glb` | 2,81 | https://sketchfab.com/3d-models/none-98a05571096f4abb875fb116ace9cd96 |
| street125 | Generic_Bike_3DS | giimann | `moto-a2dea2.glb` | 13,48 | https://sketchfab.com/3d-models/none-a2dea2eae1d441f1a1f7a7fdf6a71bef |
| scooter160 | Scooter | boardreklam | `moto-400815.glb` | 2,66 | https://sketchfab.com/3d-models/none-400815b4dd634b01b3d8a84f984ecdde |
| trail150 | Motocross bike | aeroux | `moto-afc836.glb` | 0,28 | https://sketchfab.com/3d-models/none-afc8368a6eed44c290470c2117e50d51 |
| motocross | Enduro bike | Zaborchik | `moto-5bb654.glb` | 2,24 | https://sketchfab.com/3d-models/none-5bb654aed341477b8878f1e2ffd6fcd2 |
| touring | Red Touring Motorcycle Detailed | uarunkumar99 | `moto-89c0e5.glb` | 4,46 | https://sketchfab.com/3d-models/none-89c0e58e6c8548f6aca1973916d97213 |
| superbike_corrida | Racing Bike sports edition | AyaanMujtaba | `moto-fc7dc7/scene.gltf` | 0,01 | https://sketchfab.com/3d-models/none-fc7dc712f36d4deb8bfb056947e07140 |

Total: **25** modelos (19 carros + 6 motos). Auditoria de rotação em `tests/audit-modelos.mjs` (vista de +Z mostra a frente; lado +X com a frente à esquerda).

### Baixados e NÃO distribuídos (4) — veículos ficam com o modelo procedural

| Chave | Modelo baixado | Autor | Motivo |
|---|---|---|---|
| sedan_esportivo | Low Poly Sport Sedan | arzuizkis | bbox 4,70 × 0,88 m (modelo deitado/plano, inutilizável como carro) |
| trail250 | Mid poly dirt bike | danilloribeiro | cenário com fileira de 5 motos (não é uma moto só) |
| esportiva300 | Motorcycle model Planeta Sport | mila3d | diorama com base/cenário junto da moto |
| cafe_racer | Cafe Racer low poly scene | DeclanLea14 | diorama com poste e placa junto da moto |

Esses 4 arquivos não estão em `assets/sketchfab/models/` nem em `GLB_VEHICLES`; os veículos usam o modelo procedural de `js/models.js`.

**Conferir em auditoria visual (marcas/emblemas):** `jipe4x4`, `suv_luxo`, `super_v12`, `coupe`, `touring`, `picape_dupla`, `sedan_luxo` — modelos genéricos/estilizados, sem emblema de marca identificado nas capturas de auditoria.

## Fase 2 — 15 carros com nome real — no jogo (CC Attribution)

| Chave | Modelo Sketchfab | Autor | Arquivo em `assets/sketchfab/models/` | MB | Link |
|---|---|---|---|---|---|
| gol_g4 | 2008 Volkswagen Gol G4 Trend | Tr.Nicolas | `carro-cc47a6.glb` | 11,60 | https://sketchfab.com/3d-models/2008-volkswagen-gol-g4-trend-cc47a6a1c2da485bba7c061ab0d5a5c7 |
| golf_gti_mk7 | 2016_volkswagen_golf_gti_clubsport_mk7 | tangwang920 | `carro-134f92.glb` | 6,84 | https://sketchfab.com/3d-models/2016-volkswagen-golf-gti-clubsport-mk7-134f9228687d4a919dcd2edb302acb80 |
| civic_g10 | honda civic low poly | klebermanto2016 | `carro-0bbe83.glb` | 3,81 | https://sketchfab.com/3d-models/honda-civic-low-poly-0bbe83b58a204d3e9903f445535dd6ca |
| corolla_gr | 2023 Toyota GR Corolla | srineshchethiya | `carro-204283.glb` | 17,68 | https://sketchfab.com/3d-models/2023-toyota-gr-corolla-204283fa663d4ccea7f3bdfd1ba6680e |
| opala_ss | Chevrolet Opala SS Cupe Laranja | walteraraujo | `carro-bd3475.glb` | 0,74 | https://sketchfab.com/3d-models/chevrolet-opala-ss-cupe-laranja-bd347573cb694afbb15f4b19c8044dbf |
| camaro_ss | Chevrolet Camaro SS 2016 | David_Holiday | `carro-52a8e8.glb` | 11,32 | https://sketchfab.com/3d-models/chevrolet-camaro-ss-2016-52a8e833445142eebd6e0cae8b72cfc6 |
| bmw_m3_comp | 2021 BMW M3 Competition (G80) | supercarmodels | `carro-a9027a.glb` | 28,17 | https://sketchfab.com/3d-models/2021-bmw-m3-competition-g80-a9027a26b7ee4da4b564d939b6c27559 |
| skyline_r34 | Nissan Skyline R34 GT-R | Lexyc16 | `carro-ff8fb2.glb` | 2,78 | https://sketchfab.com/3d-models/nissan-skyline-r34-gt-r-ff8fb2251dfa4bb9979e7022c5a6666c |
| aventador_svj | Lamborghini Aventador SVJ SDC ( FREE ) | Lambo_SC04 | `carro-784e46.glb` | 17,73 | https://sketchfab.com/3d-models/lamborghini-aventador-svj-sdc-free-784e4656aca649cca55d6b18740a19b2 |
| porsche_gt3rs | Porsche 911 GT3 RS (991.1) '16 | Car2022 | `carro-c08b31.glb` | 1,60 | https://sketchfab.com/3d-models/porsche-911-gt3-rs-9911-16-c08b312e73754d0db8ab1e266eca8a28 |
| uno_mille | Fiat Uno 2001 | B.M.A | `carro-cf685e.glb` | 5,81 | https://sketchfab.com/3d-models/fiat-uno-2001-cf685e42e7b54f348f6d5c145f1175dc |
| celta | low poly celta | kallaty459 | `carro-e6ed28.glb` | 0,36 | https://sketchfab.com/3d-models/low-poly-celta-e6ed28ade18247b6957010933ce518e0 |
| jetta_gli | Photoscanned Volkswagen Jetta GLI | spiiiiicy | `carro-b79352.glb` | 2,91 | https://sketchfab.com/3d-models/photoscanned-volkswagen-jetta-gli-b79352fc87aa4308b701d5c333d9a41f |
| mustang_gt | 2015 Ford Mustang GT (S550) | Car2022 | `carro-0382a2.glb` | 5,68 | https://sketchfab.com/3d-models/2015-ford-mustang-gt-s550-0382a22e782c4a9e8c0dc0f0dc587103 |
| supra_mk5 | Toyota GR Supra 2020 | ItsDiyor | `carro-38704e.glb` | 13,78 | https://sketchfab.com/3d-models/toyota-gr-supra-2020-38704eb74b8a419da91e4bfb50a50e04 |

Os 15 também têm o campo `sketchfab:{uid,author,title}` em `js/data.js` (habilita “Ver em 3D” no celular) e ícone de capa em SVG no app **Veículos** do celular.
Rotação auditada (vista +Z = frente): gol_g4 π · golf_gti_mk7 0 · civic_g10 0 · corolla_gr π/2 · opala_ss π/2 · camaro_ss 0 · bmw_m3_comp π · skyline_r34 0 · aventador_svj 0 · porsche_gt3rs 0 · uno_mille 0 · celta 0 · jetta_gli π/2 · mustang_gt 0 · supra_mk5 0.

## Slots SEM modelo conforme encontrado até agora (não inventados)

- Carros: subcompacto antigo (2), minivan (13), hatch esportivo (18 — só havia "Burnout 3" extraído de jogo e pack multicena), esportivo turbo (26 — só NSX com marca), grã-turismo (27), SUV médio (15 — só o compacto).
- Motos: street 150/160/250 (7,10,11), custom 250/800 (13,20), naked 300/500/900/1000 (12,18,22), esportiva 500/600/1000 (19,21,23), big trail 800/1200 (16,24), supermoto (23), hyperbike (30).
  Motivo comum: os modelos dessas categorias no Sketchfab são quase todos com marca real (rejeitados pela regra de logo) ou pesados/>6 MB. Seguem como procedural/estoque atual até aparecer candidato conforme.
