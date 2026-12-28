// PROJETO MOTO 1 — dados do mundo, veículos, empregos, missões e economia
export const WORLD = 600;            // meio-lado do mapa (-600..600)
export const ROAD_STEP = 120;
export const ROAD_XS = [];
for (let v = -480; v <= 480; v += ROAD_STEP) ROAD_XS.push(v);
export const HIGHWAY = 548;          // anel rodoviário externo
export const SPEED_LIMIT_CITY = 60;  // km/h
export const SPEED_LIMIT_HWY = 110;

export const VEHICLES = {
  scooter:      {name:'Scooter Urbana',      type:'moto',  price:12000, top:95,  accel:7,  brake:9,  grip:3.2, tank:12,  cons:0.55, weight:115, susp:0.45, color:0xe8e8e8, len:2.1, wid:0.9, seats:2, desc:'Econômica, perfeita para entregas.'},
  moto_popular: {name:'Moto Popular 150',    type:'moto',  price:16500, top:125, accel:9,  brake:10, grip:3.0, tank:14,  cons:0.7,  weight:145, susp:0.55, color:0xd23b2e, len:2.2, wid:0.9, seats:2, desc:'A queridinha da cidade. Ágil e barata de manter.'},
  moto_trilha:  {name:'Moto de Trilha XR',   type:'moto',  price:28900, top:135, accel:11, brake:9,  grip:2.6, tank:16,  cons:0.9,  color:0x2e7d32, len:2.3, wid:1.0, seats:1, desc:'Encara terra, lama e rua esburacada.'},
  moto_esportiva:{name:'Esportiva RR 600',   type:'moto',  price:55900, top:238, accel:16, brake:14, grip:3.8, tank:17,  cons:1.4,  color:0x1565c0, len:2.2, wid:0.9, seats:2, desc:'Velocidade de arrancada de tirar o fôlego.'},
  moto_corrida: {name:'Superbike GP-R',      type:'moto',  price:98000, top:299, accel:20, brake:16, grip:4.2, tank:18,  cons:1.9,  color:0xffc107, len:2.2, wid:0.9, seats:1, desc:'Máquina de pista. Respeite os limites... ou não.', sketchfab:{uid:'38404e2077ca4b209cd2f1db30541b94', author:'animanyarty', title:'Motorcycle'}},
  moto_custom:  {name:'Custom Chopper 900',  type:'moto',  price:38500, top:178, accel:11, brake:10, grip:2.7, tank:15,  cons:1.1,  color:0x4a148c, len:2.6, wid:1.0, seats:2, desc:'Estilo custom: garfo longo, guidão alto e ronco grave.', sketchfab:{uid:'38404e2077ca4b209cd2f1db30541b94', author:'animanyarty', title:'Motorcycle'}},
  moto_naked:   {name:'Naked Street 750',    type:'moto',  price:34900, top:212, accel:14, brake:13, grip:3.4, tank:14,  cons:1.0,  color:0x00838f, len:2.2, wid:0.9, seats:2, desc:'Sem carenagem, torque bruto e posição de pilotagem urbana.'},
  moto_harley:  {name:'Harley Custom 1200',  type:'moto',  price:48900, top:190, accel:12, brake:10, grip:2.8, tank:15,  cons:1.2,  color:0x212121, len:2.5, wid:1.0, seats:2, desc:'Customona pesada, ronco de trovão e presença de respeito.', sketchfab:{uid:'3e6f9b9cbaec41dfa411696177759431', author:'Sprintpt', title:'Harley styled motorcycle - Minecraft'}},
  moto_classica:{name:'Clássica Urbana 300', type:'moto',  price:21900, top:148, accel:10, brake:10, grip:3.1, tank:13,  cons:0.8,  color:0xb71c1c, len:2.2, wid:0.9, seats:2, desc:'Estilo retrô elegante, econômica e ágil no trânsito.', sketchfab:{uid:'a5b06bf365a143da8c6baa37436fca7c', author:'mafyoc', title:'Low Poly Motorcycle'}},
  carro_popular:{name:'Hatch Popular 1.0',   type:'carro', price:44900, top:168, accel:9,  brake:11, grip:2.8, tank:48,  cons:1.1,  weight:1050, susp:0.65, color:0xbdbdbd, len:4.2, wid:1.8, seats:5, desc:'Espaçoso, econômico, ideal para a família.'},
  carro_sedan:  {name:'Sedan Executivo',     type:'carro', price:78900, top:205, accel:12, brake:12, grip:3.0, tank:55,  cons:1.4,  color:0x37474f, len:4.7, wid:1.9, seats:5, desc:'Conforto para motorista de aplicativo VIP.'},
  carro_esporte:{name:'Esportivo GT-R Turbo',type:'carro',price:189000,top:290, accel:18, brake:15, grip:3.6, tank:62,  cons:2.2,  color:0xc62828, len:4.5, wid:2.0, seats:2, desc:'Coração de corrida, alma de superesportivo.', sketchfab:{uid:'898e9be8c8964f6298188a2901216e80', author:'sheldonj99', title:'Mazda RX7 Stylised'}},
  superesportivo:{name:'Hyper Venom X',      type:'carro', price:395000,top:342, accel:24, brake:17, grip:4.0, tank:70,  cons:2.8,  weight:1280, susp:1.25, color:0xff6d00, len:4.6, wid:2.05,seats:2, desc:'O carro mais rápido da concessionária. 0 em piscar de olhos.', sketchfab:{uid:'898e9be8c8964f6298188a2901216e80', author:'sheldonj99', title:'Mazda RX7 Stylised'}},
  suv:          {name:'SUV Família 4x4',     type:'carro', price:139000,top:198, accel:11, brake:12, grip:2.7, tank:65,  cons:1.9,  color:0x455a64, len:4.8, wid:2.0, seats:7, desc:'Alto, espaçoso e pronto para serra, praia e estrada de terra.'},
  carro_coupe:  {name:'Coupé Esporte V6',    type:'carro', price:145000,top:262, accel:16, brake:14, grip:3.4, tank:60,  cons:2.0,  color:0x1565c0, len:4.6, wid:1.95,seats:4, desc:'Esportivo de verdade: tração, ronco e curva no limite.', sketchfab:{uid:'6fb6beda7b594707867c924a0e46ad53', author:'samcurtiswright', title:'Sports Car'}},
  carro_muscle: {name:'Muscle Car Clássico', type:'carro', price:118000,top:235, accel:15, brake:12, grip:2.9, tank:68,  cons:2.4,  color:0xef6c00, len:4.9, wid:2.0, seats:4, desc:'V8 aspirado, traseira que escorrega e sorriso garantido.', sketchfab:{uid:'ff104a4941d040c8be4af607ad6444fe', author:'FredDrabble', title:'Mini Muscle Car'}},
  van:          {name:'Van Utilitária',      type:'carro', price:72500, top:165, accel:9,  brake:11, grip:2.5, tank:60,  cons:1.7,  color:0xeceff1, len:4.9, wid:2.0, seats:3, desc:'Carga, mudança e feira. Baú gigante sobre rodas.'},
  taxi:         {name:'Táxi Amarelo',        type:'carro', price:68500, top:185, accel:10, brake:11, grip:2.9, tank:50,  cons:1.3,  color:0xffc107, len:4.6, wid:1.9, seats:5, desc:'O clássico amarelo com letreiro no teto.'},
  onibus:       {name:'Ônibus Urbano',       type:'truck', price:165000,top:122, accel:6,  brake:9,  grip:2.0, tank:160, cons:3.4,  weight:8200, susp:0.35, color:0x2e7d32, len:9.5, wid:2.5, seats:42,desc:'Transporte público: cabe a cidade inteira (quase).'},
  guincho:      {name:'Caminhão Guincho',    type:'truck', price:148000,top:150, accel:8,  brake:10, grip:2.1, tank:110, cons:2.8,  color:0xef6c00, len:6.8, wid:2.3, seats:2, desc:'Prataforma e guindaste para rebocar os quebrados.'},
  bicicleta:    {name:'Bicicleta Aro 29',    type:'bike',  price:1800,  top:32,  accel:2.2,brake:6,  grip:3.4, tank:0,   cons:0,    color:0x26a69a, len:1.7, wid:0.6, seats:1, desc:'Sem combustível, sem barulho: só pedalada. Boa para o centro.', noFuel:true},
  jetski:       {name:'Jet Ski Wave',        type:'jetski',price:42000, top:95,  accel:10, brake:7,  grip:2.2, tank:18,  cons:1.6,  color:0x00acc1, len:2.8, wid:1.2, seats:2, desc:'Anfíbio: anda (devagar) na terra e voa sobre a água.', amphibious:true},
  barco:        {name:'Lancha Bayliner',     type:'boat',  price:98000, top:72,  accel:6,  brake:4,  grip:1.2, tank:80,  cons:2.4,  color:0xffffff, len:7.0, wid:2.4, seats:6, desc:'Só navega na água — praia sul e porto leste.', waterOnly:true},
  helicoptero:  {name:'Helicóptero Águia',   type:'heli',  price:850000,top:230, accel:9,  brake:8,  grip:3.0, tank:300, cons:6.0,  color:0x1565c0, len:7.5, wid:2.2, seats:5, desc:'Voa sobre a cidade: Espaço sobe, Shift desce, WASD voa. Opcional de polícia para a PM.'},
  caminhonete:  {name:'Caminhonete 4x4',     type:'carro', price:119000,top:195, accel:11, brake:11, grip:2.6, tank:75,  cons:2.0,  color:0xef6c00, len:5.1, wid:2.0, seats:5, desc:'Força para carga, sítio e estrada de terra.'},
  caminhao:     {name:'Caminhão Truckplan',  type:'truck', price:189000,top:145, accel:7,  brake:10, grip:2.0, tank:180, cons:4.2,  weight:7200, susp:0.3, color:0xffffff, len:8.5, wid:2.5, seats:2, desc:'O gigante das rodovias. Essencial para cargas.'},
  viatura:      {name:'Viatura Policial',    type:'police',price:0,     top:225, accel:14, brake:13, grip:3.2, tank:60,  cons:1.8,  color:0xffffff, len:4.6, wid:1.9, seats:5, desc:'Viatura da PM.', police:true},
  ambulancia:   {name:'Ambulância SAMU',     type:'ambulance',price:0,  top:175, accel:10, brake:11, grip:2.6, tank:60, cons:1.8,  color:0xffffff, len:5.2, wid:2.0, seats:3, desc:'Resgate e atendimento de emergência.'},
};

export const TRAFFIC_MODELS = ['carro_popular','carro_sedan','carro_popular','caminhonete','scooter','moto_popular','moto_esportiva','caminhao','suv','van','taxi','moto_custom','moto_naked','onibus','moto_harley','moto_classica','carro_coupe','carro_muscle','carro_esporte','superesportivo'];

// Zonas de agua (praia sul + porto leste; expansao da secao 3) — usadas por barco/jet ski
export const WATER_ZONES = [
  {x1:-760,x2:760,z1:655,z2:900},   // mar da praia sul
  {x1:745,x2:900,z1:-760,z2:760},   // mar do porto leste
];
export const TRAFFIC_COLORS = [0xc62828,0x1565c0,0xeeeeee,0x212121,0x757575,0x2e7d32,0xef6c00,0x6a1b9a,0xffc107,0x00838f,0xad1457,0x455a64];

// Telemetria/peso/suspensão por categoria (defaults para modelos sem campos próprios)
export const VEHICLE_CLASS = {
  moto:      {weight:170,  susp:0.6,  label:'Moto'},
  carro:     {weight:1250, susp:0.8,  label:'Carro'},
  truck:     {weight:6400, susp:0.35, label:'Caminhão/Ônibus'},
  police:    {weight:1500, susp:1.0,  label:'Viatura'},
  ambulance: {weight:2600, susp:0.55, label:'Ambulância'},
  bike:      {weight:14,   susp:0.15, label:'Bicicleta'},
  jetski:    {weight:320,  susp:0.25, label:'Jet ski'},
  boat:      {weight:1800, susp:0.2,  label:'Lancha'},
  heli:      {weight:1100, susp:0.4,  label:'Helicóptero'},
};
export function vehicleTelemetry(spec){
  const c = VEHICLE_CLASS[spec.type] || VEHICLE_CLASS.carro;
  return { weight: spec.weight ?? c.weight, susp: spec.susp ?? c.susp, label: c.label };
}

// Pistas esportivas (seção 3/11): arrancada 400 m, motocross e praça de manobras
export const DRAG_START = {x:120,z:-548}, DRAG_END = {x:120,z:-148};
export const MX_CPS = [{x:-492,z:-492},{x:-430,z:-470},{x:-400,z:-520},{x:-450,z:-560},{x:-520,z:-520},{x:-540,z:-440}];
export const STUNT_ZONE = {x:492,z:132,r:45};

// Negócios próprios (seção 8): lucro diário menos salários e manutenção
export const BUSINESSES_DEF = [
  {id:'oficina',  name:'Oficina do Zé (franquia)', icon:'🔧', price:180000, dailyBase:2600, wageEach:320, upkeep:420, desc:'Reparo, pintura e upgrades com equipe própria.'},
  {id:'pizzaria', name:'Pizzaria Forno Alto',      icon:'🍕', price:140000, dailyBase:2100, wageEach:260, upkeep:330, desc:'Delivery e salão — pizza o dia todo.'},
  {id:'frota',    name:'Frota de Táxi/App',        icon:'🚕', price:320000, dailyBase:3800, wageEach:300, upkeep:650, desc:'Carros rodando com motoristas contratados.'},
  {id:'lava',     name:'Lava-Rápido Brilho',       icon:'🚿', price:90000,  dailyBase:1300, wageEach:240, upkeep:200, desc:'Lavagem rápida e estética automotiva.'},
];

// Desafios diários (seção 11)
export const DAILY_CHALLENGES = [
  {id:'d1', name:'3 entregas hoje',        stat:'jobsToday',    need:3,  reward:250},
  {id:'d2', name:'2 trabalhos sem multa',  stat:'cleanToday',   need:2,  reward:200},
  {id:'d3', name:'15 km rodados',          stat:'kmToday',      need:15, reward:300},
  {id:'d4', name:'Gaste no posto/oficina', stat:'spendToday',   need:200,reward:150},
  {id:'d5', name:'Fotografe 1x',           stat:'photosToday',  need:1,  reward:120},
];

// Radares fixos (seção 10): excesso de velocidade rende multa
export const RADARS = [
  {x:548,z:180,limit:110},{x:-548,z:-220,limit:110},{x:180,z:548,limit:110},{x:-160,z:-548,limit:110},
  {x:0,z:120,limit:60},{x:-120,z:-60,limit:60},{x:120,z:-120,limit:60},
];

// Pontos de interesse fixos (posições sobre calçadas, junto às vias)
export const POIS = [
  {id:'posto1', name:'Posto Central',      kind:'posto',       x:-60,  z:-132, desc:'Combustível e loja de conveniência'},
  {id:'posto2', name:'Posto Rodovia Norte',kind:'posto',       x:132,  z:-548, desc:'Combustível na rodovia'},
  {id:'posto3', name:'Posto Aeroporto',    kind:'posto',       x:252,  z:312,  desc:'Combustível e diesel'},
  {id:'oficina1',name:'Oficina do Zé',      kind:'oficina',     x:132,  z:-60,  desc:'Reparo, pintura e upgrades'},
  {id:'oficina2',name:'Oficina Premium',    kind:'oficina',     x:-252, z:252,  desc:'Reparo, pintura e upgrades'},
  {id:'concess1',name:'Concessionária Velocci',kind:'motos',    x:-60,  z:132,  desc:'Motos e carros novos'},
  {id:'concess2',name:'Auto Shopping Sul',  kind:'motos',       x:252,  z:132,  desc:'Veículos novos e seminovos'},
  {id:'mercado1',name:'Supermercado Bom Preço',kind:'mercado',  x:-132, z:-60,  desc:'Comida e bebida'},
  {id:'rest1',   name:'Restaurante Sabor da Casa',kind:'restaurante',x:60,z:-252,desc:'Almoço e jantar'},
  {id:'rest2',   name:'Pizzaria Forno Alto',kind:'restaurante', x:-252, z:-132, desc:'Pizza e massas'},
  {id:'roupa1',  name:'Loja Estilo Urbano', kind:'roupas',      x:60,   z:132,  desc:'Roupas, tênis e capacetes'},
  {id:'roupa2',  name:'MotoStyle',          kind:'roupas',      x:-132, z:252,  desc:'Capacetes e acessórios'},
  {id:'hosp1',   name:'Hospital Municipal', kind:'hospital',    x:-372, z:-60,  desc:'Atendimento de saúde 24h'},
  {id:'deleg1',  name:'Delegacia Central',  kind:'delegacia',   x:372,  z:-132, desc:'Boletim, multas e PM'},
  {id:'banco1',  name:'Banco Moto1',        kind:'banco',       x:-60,  z:-252, desc:'Conta, poupança e empréstimos'},
  {id:'garagem1',name:'Garagem Pública',    kind:'garagem',     x:252,  z:-252, desc:'Guarda e retira veículos'},
  {id:'aero1',   name:'Aeroporto Internacional',kind:'aeroporto',x:300, z:420,  desc:'Pista, hangares e voos'},
  {id:'pizzaria1',name:'Pizzaria Forno Alto (delivery)',kind:'emprego',x:-252,z:-132, desc:'Vagas: entregador de pizza'},
  {id:'correios1',name:'Central de Encomendas',kind:'emprego',  x:372,  z:252,  desc:'Vagas: motoboy e entregador'},
  {id:'taxi1',   name:'Ponto de Táxi',      kind:'emprego',     x:60,   z:-60,  desc:'Vagas: taxista'},
  {id:'deposito1',name:'Depósito Truckplan',kind:'emprego',    x:492,  z:372,  desc:'Vagas: caminhoneiro'},
  {id:'app1',    name:'Hub MotoApp',        kind:'emprego',     x:-372, z:372,  desc:'Vagas: motorista de aplicativo'},
  {id:'moveis1', name:'Móveis & Decoração', kind:'moveis',      x:252,  z:-60, desc:'Móveis para sua casa'},
  {id:'lava1',   name:'Lava-Rápido Brilho', kind:'lava',        x:-252, z:-60, desc:'Lavagem completa do veículo'},
  {id:'academia1',name:'Academia Força Total',kind:'academia',  x:372,  z:60,  desc:'Treinar: energia e saúde'},
  {id:'cinema1', name:'Cine MotoCity',      kind:'cinema',      x:-60,  z:372, desc:'Sessões e pipoca'},
  {id:'shopping1',name:'Shopping Central',  kind:'shopping',    x:60,   z:-372,desc:'Lojas, praça de alimentação e encontros'},
  {id:'bombeiros1',name:'Batalhão de Bombeiros',kind:'bombeiros',x:-492,z:-252,desc:'Corpo de bombeiros — socorrista de plantão'},
  {id:'praia1',    name:'Praia do Sol',        kind:'praia',       x:0,    z:640,  desc:'Areia, píer e mar — jet ski e lancha'},
  {id:'porto1',    name:'Porto Leste',         kind:'porto',       x:692,  z:-120, desc:'Cais, contêineres e embarque de lancha'},
  {id:'pedagio1',  name:'Pedágio Rodovia Sul', kind:'pedagio',     x:-60,  z:548,  desc:'Tarifa R$ 12 — pista livre, radar ativo'},
  {id:'pedagio2',  name:'Pedágio Rodovia Leste',kind:'pedagio',    x:548,  z:-60,  desc:'Tarifa R$ 12 — pista livre, radar ativo'},
  {id:'arrancada1',name:'Pista de Arrancada',  kind:'arrancada',   x:120,  z:-548, desc:'400 m contra o cronômetro'},
  {id:'motocross1',name:'Pista de Motocross',  kind:'motocross',   x:-492, z:-492, desc:'Circuito off-road com rampas'},
  {id:'manobras1', name:'Praça de Manobras',   kind:'manobras',    x:492,  z:132,  desc:'Empinar, drift e gelar no asfalto'},
  {id:'serra1',    name:'Mirante da Serra',    kind:'serra',       x:-492, z:-492, desc:'Vista da cidade do alto da serra'},
];

export const PROPERTIES = [
  {id:'casa1', name:'Kitnet Centro',        kind:'Kitnet',    price:60000,  rent:600,  x:-60,  z:-372, garage:1, desc:'Pequena e prática, perto do centro.'},
  {id:'casa2', name:'Casa Jardim Residencial',kind:'Casa',    price:180000, rent:1800, x:-372, z:132,  garage:2, desc:'Quintal, garagem dupla e rua tranquila.'},
  {id:'casa3', name:'Casa Favela Alta',     kind:'Casa',      price:45000,  rent:450,  x:-492, z:372,  garage:1, desc:'Vista da cidade e comunidade acolhedora.'},
  {id:'casa4', name:'Sobrado Condomínio',   kind:'Sobrado',   price:420000, rent:4200, x:372,  z:-372, garage:3, desc:'Condomínio fechado com segurança.'},
  {id:'casa5', name:'Apartamento Vista Mar',kind:'Apartamento',price:650000,rent:6500, x:132,  z:492,  garage:2, desc:'Alto padrão, vista para a rodovia e o aeroporto.'},
  {id:'casa6', name:'Casa Rural Lagoa',     kind:'Casa Rural',price:260000, rent:2600, x:492,  z:-372, garage:4, desc:'Sítio com lago, galpão e muita terra.'},
];

export const FOODS = [
  {id:'lanche', name:'Lanche Natural', price:18, hunger:35, thirst:5, energy:5},
  {id:'pizza', name:'Pizza (pedaço)', price:25, hunger:45, thirst:5, energy:8},
  {id:'marmita', name:'Marmita Completa', price:32, hunger:65, thirst:10, energy:15},
  {id:'refrigerante', name:'Refrigerante 350ml', price:8, hunger:5, thirst:35, energy:3},
  {id:'agua', name:'Água Mineral', price:4, hunger:0, thirst:45, energy:0},
  {id:'cafe', name:'Café Expresso', price:7, hunger:2, thirst:15, energy:25},
  {id:'energetico', name:'Energético', price:14, hunger:0, thirst:20, energy:45},
  {id:'churrasco', name:'Prato de Churrasco', price:55, hunger:90, thirst:15, energy:25},
];

export const OUTFITS = [
  {id:'casual', name:'Visual Casual', price:120, shirt:0x2196f3, pants:0x263238, shoes:0xffffff, skin:0xf2c79b, helmet:0xd23b2e},
  {id:'motoboy', name:'Uniforme Motoboy', price:200, shirt:0xff9800, pants:0x37474f, shoes:0x212121, skin:0xc68863, helmet:0xff9800},
  {id:'social', name:'Social Executivo', price:450, shirt:0xffffff, pants:0x263238, shoes:0x4e342e, skin:0x8d5524, helmet:0x1565c0},
  {id:'trilha', name:'Trilha Radical', price:380, shirt:0x4caf50, pants:0x795548, shoes:0x212121, skin:0xf2c79b, helmet:0x4caf50},
  {id:'corrida', name:'Macacão de Corrida', price:900, shirt:0xc62828, pants:0xc62828, shoes:0x212121, skin:0xe0ac69, helmet:0xc62828},
  {id:'noite', name:'Estilo Noturno', price:650, shirt:0x212121, pants:0x212121, shoes:0xffc107, skin:0xf2c79b, helmet:0x212121},
  {id:'couro', name:'Jaqueta de Couro', price:520, shirt:0x1b1b1b, pants:0x1565c0, shoes:0x212121, skin:0xf2c79b, helmet:0x212121},
  {id:'jeans', name:'Jaqueta Jeans + Tênis', price:300, shirt:0x3f6ea5, pants:0x263238, shoes:0xeeeeee, skin:0xe0ac69, helmet:0x455a64},
  {id:'verao', name:'Camiseta + Bermuda', price:180, shirt:0xffeb3b, pants:0x8d6e63, shoes:0x00acc1, skin:0x8d5524, helmet:0xff7043},
];

export const JOBS = [
  {id:'motoboy',  name:'Motoboy',               kind:'delivery', base:90,  perKm:22, req:'moto',    place:'Central de Encomendas', desc:'Leve encomendas pela cidade.'},
  {id:'pizza',    name:'Entregador de Pizza',   kind:'delivery', base:70,  perKm:20, req:'moto',    place:'Pizzaria Forno Alto', desc:'Pizzas quentes, cliente com fome.'},
  {id:'taxista',  name:'Taxista',               kind:'taxi',     base:60,  perKm:18, req:'carro',   place:'Ponto de Táxi', desc:'Passageiros com pressa (ou não).'},
  {id:'app',      name:'Motorista de App',      kind:'taxi',     base:55,  perKm:16, req:'carro',   place:'Hub MotoApp', desc:'Corridas curtas e avaliações 5 estrelas.'},
  {id:'policial', name:'Policial Militar',      kind:'police',   base:250, perKm:30, req:'viatura',place:'Delegacia Central', desc:'Persiga suspeitos e atenda ocorrências.'},
  {id:'mecanico', name:'Mecânico',              kind:'tow',      base:200, perKm:26, req:'qualquer',place:'Oficina do Zé', desc:'Reboque veículos quebrados.'},
  {id:'caminhoneiro',name:'Caminhoneiro',       kind:'delivery', base:350, perKm:34, req:'caminhao',place:'Depósito Truckplan', desc:'Cargas pesadas para longe.'},
  {id:'frentista',name:'Frentista',             kind:'fuel',     base:150, perKm:0,  req:'qualquer',place:'Posto Central', desc:'Atenda clientes no posto.'},
  {id:'entregador',name:'Entregador de Mercadorias',kind:'delivery',base:80,perKm:18, req:'qualquer',place:'Supermercado Bom Preço', desc:'Compras para toda a vizinhança.'},
  {id:'motorista',name:'Motorista Executivo',   kind:'taxi',     base:120, perKm:28, req:'carro',   place:'Concessionária Velocci', desc:'Clientes exigentes, pagamento em dia.'},
  {id:'salva-vidas',name:'Salva-vidas',        kind:'delivery', base:160, perKm:24, req:'qualquer',place:'Praia do Sol', desc:'Patrulhe a orla e ajude banhistas.'},
  {id:'bombeiro',  name:'Bombeiro',            kind:'delivery', base:220, perKm:26, req:'qualquer',place:'Batalhão de Bombeiros', desc:'Incêndios e resgates pela cidade.'},
  {id:'socorrista',name:'Socorrista',          kind:'taxi',     base:180, perKm:22, req:'carro',   place:'Batalhão de Bombeiros', desc:'Leve pacientes ao hospital com urgência.'},
];

export const STORY = [
  {id:'cap1', cap:'CAPÍTULO 1', title:'Um novo começo', npc:'Tio Beto (mecânico)', text:'Sobrinho, você chegou na cidade sem nada além da moto que era do seu pai. Trabalhe, junte dinheiro, fuja da polícia quando precisar... e construa sua vida. Primeiro: leve essa encomenda pra mim na Zona Norte.', type:'delivery', reward:350, xp:60, point:{x:132,z:-372}, from:'Oficina do Zé'},
  {id:'cap2', cap:'CAPÍTULO 2', title:'Pizza quente', npc:'Dona Marta (pizzaria)', text:'Contratei você hoje! Pegue a pizza no balcão e entregue rápido — cliente com fome é cliente bravo.', type:'delivery', reward:500, xp:80, point:{x:-252,z:-132}, from:'Pizzaria Forno Alto', timed:120},
  {id:'cap3', cap:'CAPÍTULO 3', title:'Táxi apertado', npc:'Seu Jorge (taxista aposentado)', text:'Meu carro quebrou e tem um passageiro urgente aqui no ponto. Leva ele ao aeroporto, mas cuidado: ele enjoa fácil!', type:'taxi', reward:700, xp:100, point:{x:60,z:-60}, to:{x:300,z:420}},
  {id:'cap4', cap:'CAPÍTULO 4', title:'Reboque do Zé', npc:'Tio Beto', text:'Uma caminhonete morreu na favela. Vai lá, reboca pra oficina. Na volta te ensino como ganhar uma grana extra.', type:'tow', reward:900, xp:120, point:{x:-492,z:372}},
  {id:'cap5', cap:'CAPÍTULO 5', title:'O recado da Vila', npc:'Lúcia (moradora)', text:'O Seu Antônio tá precisando de um remédio urgente do hospital. Leva pra ele na Vila, e não conta pra polícia que eu pedi... brincadeira, pode contar.', type:'delivery', reward:1100, xp:140, point:{x:-372,z:-60}, to:{x:-492,z:492}},
  {id:'cap6', cap:'CAPÍTULO 6', title:'Ajuda à PM', npc:'Sargento Rocha', text:'Um suspeito fugiu de moto pela rodovia. Acompanhe a viatura, feche a pista e ajude a encurralar o cara perto do posto norte.', type:'police', reward:1600, xp:200, point:{x:372,z:-132}},
  {id:'cap7', cap:'CAPÍTULO 7', title:'Carga especial', npc:'Gerente Truckplan', text:'Carga frágil e valiosa saindo do depósito pro outro lado da cidade. Caminhão bom, estrada boa, pagamento ótimo.', type:'delivery', reward:2400, xp:260, point:{x:492,z:372}, to:{x:-372,z:-372}, req:'caminhao'},
  {id:'cap8', cap:'CAPÍTULO 8', title:'O Grande Prêmio Moto 1', npc:'Organizador do GP', text:'Chegou sua hora, campeão. Corra o circuito da rodovia contra três pilotos. Vença e a cidade inteira vai saber seu nome: lenda do asfalto!', type:'race', reward:5000, xp:400, point:{x:300,z:420}},
];

export const RACE_CPS = [
  {x:548,z:300},{x:548,z:0},{x:548,z:-300},{x:548,z:-548},{x:300,z:-548},{x:0,z:-548},{x:-300,z:-548},{x:-548,z:-548},{x:-548,z:-300},{x:-548,z:0},{x:-548,z:300},{x:-548,z:548},{x:-300,z:548},{x:0,z:548},{x:300,z:548},{x:548,z:548},
];

export const DISTRICTS = [
  {name:'Centro', x:0, z:0, r:170, color:'#ffca28'},
  {name:'Comercial Norte', x:0, z:-360, r:170, color:'#4fc3f7'},
  {name:'Residencial Oeste', x:-360, z:0, r:170, color:'#81c784'},
  {name:'Favela Alta', x:-360, z:360, r:180, color:'#ff8a65'},
  {name:'Condomínio Leste', x:360, z:-360, r:170, color:'#ba68c8'},
  {name:'Zona Rural Norte', x:492, z:-492, r:150, color:'#aed581'},
  {name:'Industrial Sul', x:0, z:360, r:170, color:'#90a4ae'},
  {name:'Aeroporto', x:360, z:420, r:170, color:'#fff176'},
  {name:'Rodovia Anel', x:0, z:0, r:600, color:'#eceff1'},
];

export const NEWS_TEMPLATES = [
  'Trânsito intenso na {bairro} neste momento.',
  'Operação policial na {bairro}: viaturas pelo local.',
  'Acidente registrado na {bairro}. Evite a região.',
  'Entregadores comemoram feriado de pedidos na {bairro}.',
  'Nova vaga de emprego aberta na {bairro}.',
  'Chuva forte atinge a {bairro}. Dirija com cuidado.',
  'Corrida clandestina dispersada pela PM na {bairro}.',
  'Posto de combustível baixa preço na {bairro}.',
  'Moradores da {bairro} pedem mais iluminação nas ruas.',
  'Motoboy salva gatinho preso em árvore na {bairro}. Herói!',
];

export const ACHIEVEMENTS = [
  {id:'firstjob', name:'Primeiro Salário', desc:'Complete seu primeiro trabalho'},
  {id:'rich10k', name:'Cinco Dígitos', desc:'Junte R$ 10.000 no banco+bolso'},
  {id:'firstbuy', name:'Rodas Novas', desc:'Compre seu primeiro veículo'},
  {id:'escape3', name:'Fugiu da PM!', desc:'Escape da polícia com 3+ estrelas'},
  {id:'story1', name:'Capítulo Final', desc:'Complete a campanha principal'},
  {id:'km50', name:'Rodovia é Meu Quintal', desc:'Dirija 50 km no jogo'},
  {id:'house', name:'Meu Cantinho', desc:'Compre ou alugue um imóvel'},
  {id:'level5', name:'Respeitado', desc:'Chegue ao nível 5'},
  {id:'race1', name:'Rei do Asfalto', desc:'Vença uma corrida de moto'},
  {id:'clean', name:'Cidadão Exemplar', desc:'10 trabalhos sem multa'},
  {id:'owner5', name:'Colecionador', desc:'Tenha 5 veículos'},
  {id:'fast', name:'Velocidade Máxima', desc:'Passe de 250 km/h'},
];

export const CONTACTS = [
  {name:'Tio Beto', role:'Mecânico da família', phone:'(11) 90000-0001'},
  {name:'Dona Marta', role:'Pizzaria Forno Alto', phone:'(11) 90000-0002'},
  {name:'Sargento Rocha', role:'PM — Delegacia Central', phone:'190'},
  {name:'Lúcia', role:'Moradora da Favela Alta', phone:'(11) 90000-0005'},
  {name:'Gerente Truckplan', role:'Depósito de cargas', phone:'(11) 90000-0007'},
  {name:'SAMU', role:'Emergência médica', phone:'192'},
  {name:'Seu Jorge', role:'Taxista aposentado', phone:'(11) 90000-0003'},
];

// Catalogo da loja de moveis (secao 2) — tipos com mesh procedural em main.js
export const FURNITURE_CATALOG = [
  {id:'sofa',    name:'Sofá retrátil',      price:900},
  {id:'tv',      name:'Smart TV 55"',       price:1800},
  {id:'cama',    name:'Cama King',           price:2200},
  {id:'guarda',  name:'Guarda-roupa',        price:1600},
  {id:'mesa',    name:'Mesa de jantar',      price:1100},
  {id:'geladeira',name:'Geladeira inox',     price:2600},
  {id:'fogao',   name:'Fogão 4 bocas',       price:1900},
  {id:'planta',  name:'Planta decorativa',   price:150},
  {id:'quadro',  name:'Quadro Moto City',    price:400},
  {id:'abajur',  name:'Abajur de canto',     price:250},
  {id:'estante', name:'Estante de livros',   price:750},
];
export const FURN_SLOTS = [
  {x:897,z:905},{x:900.5,z:906.5},{x:904,z:906},{x:896.5,z:900},{x:904.5,z:900.5},
  {x:891,z:905.5},{x:897,z:894.5},{x:901,z:894.8},{x:905,z:898},{x:893,z:894},
];

export const fmtBRL = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
export const distKm = (a,b) => Math.hypot(a.x-b.x, a.z-b.z)/1000;
