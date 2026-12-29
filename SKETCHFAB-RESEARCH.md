# Pesquisa Sketchfab — carros, motos e personagens (dez/2026)

> Pedido: pesquisar modelos no Sketchfab e testar tudo no final.
> Critérios aplicados (mesmos do projeto): **CC Attribution** (nada de NonCommercial/Free
> Standard), downloadable, glTF leve (alvo < 1,5 MB — o jogo roda em celular/APK),
> preferência por realista/proporcional quando o peso permite e rodas separadas quando possível.
> Metodologia: API pública de busca do Sketchfab (`/v3/search?downloadable=true`) + auditoria
> dos arquivos já baixados em `assets/sketchfab/` × mapeamento em `js/models.js` (`GLB_VEHICLES`).

## 1. O que já existe vs. o que faltava

### Veículos — já mapeados (GLB_VEHICLES em js/models.js)
| Veículo | Modelo atual | Estado |
|---|---|---|
| moto_popular | moto-a8444c (Motorcycle low poly) | ok |
| moto_trilha | moto-4fc350 (Low poly motorcycle) | ok |
| moto_esportiva | moto-real-23a81c (Suzuki GSX 750, 7,2 MB) | realista pesado — mantido (decisão do lote realista) |
| moto_corrida | moto-real-5647a6 (Ducati Panigale, 20 MB) | realista pesado — mantido (hero) |
| moto_custom | moto-38404e (2,1 MB) | ok |
| moto_harley | moto-3e6f9b (23 KB) | ok |
| moto_classica | moto-a5b06b (161 KB) | ok |
| carro_popular | carro-f822f0 Low poly Car | ok |
| carro_sedan | carro-real-08f7bb Luxury Sedan (8 MB) | realista pesado — mantido (decisão lote realista) |
| superesportivo | carro-real-03af3f Porsche 911 (4 MB) | ok (hero) |
| carro_coupe | carro-6fb6be Sports Car | ok |
| carro_muscle | carro-ff104a Mini Muscle Car | ok |

### Problemas encontrados na auditoria (corrigidos nesta entrega, sem download novo)
1. **Chaves duplicadas** em `GLB_VEHICLES`: o "lote realista" redefinia `moto_naked`,
   `moto_esportiva`, `carro_sedan`, `carro_esporte`, `superesportivo`. Em JS a última vence —
   resultado: `moto_naked` virou uma Ninja carenada de **18 MB** e `carro_esporte` virou **o mesmo
   Porsche** do `superesportivo` (silhuetas idênticas na concessionária/tráfego).
   → `moto_naked` voltou ao `moto-995a87` original e `carro_esporte` ao Mazda RX7 `carro-898e9b`
   (já baixados, 185 KB / 145 KB). Os realistas ficam só nos veículos premium.
2. **Mapeamentos trocados** (título em CREDITS.json ≠ tipo do veículo):
   `scooter` usava o `moto-b33094` = *"chainless Bike"* (bicicleta!);
   `suv` usava o `carro-641efc` = *"Classic Muscle car"*;
   `caminhonete` usava o `carro-d8297c` = *"Sports Car: low poly"*.
   → GLB removido; o procedural de `js/models.js` (scooter com escudo, SUV com trilho de teto,
   picape com caçamba são melhores representações) assume até os modelos certos chegarem (§2).
3. **Personagem real de 24 MB** nas calçadas (`personagem-real-394c10`, 8 dos 12 pontos,
   texturas de 3,3/8,8/9,9 MB): trocado pelo `personagem-f035ea` (11 KB, já baixado e sem uso).
   `personagem-real-ec899d` (dancing, 2,9 MB) segue sem uso — animação de dança não serve p/ pedestre.

### Sem modelo Sketchfab (procedural hoje) — lacunas da §2
`taxi` · `van` · `onibus` · `viatura` · `ambulancia` · `caminhao` · `guincho` · `bicicleta` ·
`helicoptero` · `jetski` · `barco` (+ `scooter`/`suv`/`caminhonete`, ver acima).

## 2. Escolhas finais (lista executável)

Fonte completa e script: **`sketchfab-lista.json`** + **`baixar-sketchfab.ps1`** (raiz do projeto).
Todos CC Attribution, verificados via API (`license`, `archives.gltf.size`, `faceCount`):

| Chave | Modelo (autor) | Faces | glTF | Por quê |
|---|---|---|---|---|
| scooter | Low-Poly scooter (supakorn.pim) | 9.036 | 0,16 MB | Scooter de verdade no lugar da bike |
| suv | Stylized SUV Car (nirvanastudio) | 17.637 | 0,37 MB | SUV proporcional com detalhe |
| caminhonete | low poly car truck (the_86_guy) | 4.610 | 0,04 MB | Pickup F150, sem texturas = 289 KB no GLB |
| taxi | Low Poly Hongkong Taxi (Han66st) | 3.732 | 0,16 MB | Rodas separadas; sedã-táxi reconhecível |
| van | White Van PS1 (wersaus33) | 140 | 0,03 MB | Leveza extrema, estilo PS1 dos low-poly |
| onibus | Isuzu Erga Mio bus (own.guest) | 3.434 | 1,12 MB | Ônibus urbano realista e leve |
| viatura | POLICE CAR LOW POLY (jasmin.daniel) | 3.942 | 0,74 MB | Série coerente com a ambulância |
| ambulancia | AMBULANCE CAR LOW POLY (jasmin.daniel) | 3.654 | 1,46 MB | Par da viatura |
| caminhao | Semi Truck (burhitto) | 26.752 | 0,40 MB | Trator realista. Mapear com `len:6.2` (novo suporte em applyGLBModel) |
| guincho | Tow Truck (grox777) | 2.922 | 0,41 MB | Guincho com plataforma/gancho |
| bicicleta | Low poly bicycle (takeawalk) | 1.676 | 0,02 MB | Bike leve dedicada |
| helicoptero | Low Poly Helicopter (antonmoek) | 1.930 | 0,08 MB | Pequeno; rotor é animação não tocada (ok) |
| personagem-animado | Character Base Mesh Walk (Qirin) | 2.382 | 0,14 MB | **Walk cycle** p/ pedestres/jogador (ver §4) |
| personagem-estilizado | Stylized Animated Character (Karthiknaidu97) | 5.338 | 0,83 MB | Variação, 4 animações |
| personagem-policia | Policeman w/ Animation (vadzaecc) | 1.061 | 0,06 MB | NPC policial futuro |

### Rejeitados (exemplos) e motivo
- **Free Low Poly Vehicles Pack** (rgsdev, cobriria taxi/van/bus/police/ambulance de uma vez):
  é **uma cena única com 18 veículos** — exigiria fatiar nós e remapear pivôs/rodas; e vários
  packs do Vladek são **Free Standard** (>100 MB). Fica como reserva se um dia houver tempo de fatiar.
- Canyon '75 Taxi / Fairheaven Taxi (DanielZhabotinsky): ótimos, mas **12–16 MB** de textura 2K — pesado p/ tráfego.
- Shvan '92 Ambulance (13 MB), Lightbody Tow Truck (12 MB), Chevrolet C10 roh3d (32 MB): idem.
- CJ_Animated (Sufi.Gen): 16 animações tentadoras, mas é **likeness do CJ/GTA** — risco de IP, evitado.
- VespaFree (Free Standard) e qualquer **CC-BY-NC/NC-ND**: fora da política do projeto.

## 3. Como baixar (bloqueio atual, 1 passo do dono)

A API de download do Sketchfab exige credencial — sem login/token ela responde
`401 Authentication credentials were not provided` (confirmado nesta sessão p/ 3 modelos).
Por isso os arquivos **não** foram baixados automaticamente. Duas formas, o script faz o resto:

1. **Manual (jeito que os modelos atuais entraram):** logado no Sketchfab, abra cada `viewerUrl`
   da lista (§2 / `sketchfab-lista.json`) → *Download 3D Model* → **glTF** (zip) ou **GLB** →
   salve como `sketchfab-downloads/<slug>.zip|.glb` → rode `.\baixar-sketchfab.ps1`.
   O script extrai p/ `assets/sketchfab/models/<slug>/`, atualiza `CREDITS.json` e imprime
   as linhas prontas p/ `GLB_VEHICLES` (só falta ajustar `rotY` vendo no jogo).
2. **Token:** `$env:SKETCHFAB_API_TOKEN = '<token>'` (Sketchfab → Settings → Password & API)
   e `.\baixar-sketchfab.ps1` baixa tudo sozinho via API oficial.

Depois de baixar: ajustar `rotY`/`axis`/`len` por modelo (o script imprime `rotY:0` inicial),
adicionar `scene.gltf/.bin` (+ texturas) ao `sw.js`, e rodar `node tests/test-section4.mjs`.

## 4. Personagens animados (roadmap, não feito agora)

Hoje: jogador/pedestres/motoristas são procedurais (`makePerson` + `animatePerson` com balanço
de membros) e os 12 NPCs parados são GLB estáticos. O `loadGLBModel` **descarta animações** do
glTF. Para usar o Qirin (walk) / Karthik (4 clips) / vadzaecc (policial):
1. estender `loadGLBModel` p/ guardar `gltf.animations` e devolver um `AnimationMixer`;
2. no `PedSystem` (entities.js) e no jogador (main.js), tocar walk/idle conforme velocidade
   (e clip de pilotar, se houver) em vez de `animatePerson`;
3. manter o procedural como fallback quando o arquivo não existir.
É mudança cirúrgica em 3 arquivos — deixada p/ uma sessão dedicada, com o arquivo já na lista.

## 5. O que foi testado

- Auditoria de todos os `assets/sketchfab/models/*/scene.gltf` (malhas, nós, animações).
- API Sketchfab: busca + licença/tamanho/faces de ~100 candidatos; download sem credencial (401).
- Suíte completa em `tests/` após as correções (ver saída: section4/5, drive, quest, more,
  shops, sections26/3/71, realism-batch, site) — incluindo GLB aplicado, test drive do
  superesportivo, dirigir SUV/caminhonete/scooter procedurais e save/load.
