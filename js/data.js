// PROJETO MOTO 1 — dados do mundo, veículos, empregos, missões e economia
export const WORLD = 600;            // meio-lado do mapa (-600..600)
export const ROAD_STEP = 120;
export const ROAD_XS = [];
for (let v = -480; v <= 480; v += ROAD_STEP) ROAD_XS.push(v);
export const HIGHWAY = 548;          // anel rodoviário externo
export const SPEED_LIMIT_CITY = 60;  // km/h
export const SPEED_LIMIT_HWY = 110;

export const VEHICLES = {
  scooter:      {name:'Scooter Urbana',      type:'moto',  price:12000, top:95,  accel:7,  brake:9,  grip:3.2, tank:12,  cons:0.55, color:0xe8e8e8, len:2.1, wid:0.9, seats:2, desc:'Econômica, perfeita para entregas.'},
  moto_popular: {name:'Moto Popular 150',    type:'moto',  price:16500, top:125, accel:9,  brake:10, grip:3.0, tank:14,  cons:0.7,  color:0xd23b2e, len:2.2, wid:0.9, seats:2, desc:'A queridinha da cidade. Ágil e barata de manter.'},
  moto_trilha:  {name:'Moto de Trilha XR',   type:'moto',  price:28900, top:135, accel:11, brake:9,  grip:2.6, tank:16,  cons:0.9,  color:0x2e7d32, len:2.3, wid:1.0, seats:1, desc:'Encara terra, lama e rua esburacada.'},
  moto_esportiva:{name:'Esportiva RR 600',   type:'moto',  price:55900, top:238, accel:16, brake:14, grip:3.8, tank:17,  cons:1.4,  color:0x1565c0, len:2.2, wid:0.9, seats:2, desc:'Velocidade de arrancada de tirar o fôlego.'},
  moto_corrida: {name:'Superbike GP-R',      type:'moto',  price:98000, top:299, accel:20, brake:16, grip:4.2, tank:18,  cons:1.9,  color:0xffc107, len:2.2, wid:0.9, seats:1, desc:'Máquina de pista. Respeite os limites... ou não.'},
  carro_popular:{name:'Hatch Popular 1.0',   type:'carro', price:44900, top:168, accel:9,  brake:11, grip:2.8, tank:48,  cons:1.1,  color:0xbdbdbd, len:4.2, wid:1.8, seats:5, desc:'Espaçoso, econômico, ideal para a família.'},
  carro_sedan:  {name:'Sedan Executivo',     type:'carro', price:78900, top:205, accel:12, brake:12, grip:3.0, tank:55,  cons:1.4,  color:0x37474f, len:4.7, wid:1.9, seats:5, desc:'Conforto para motorista de aplicativo VIP.'},
  carro_esporte:{name:'Esportivo GT-R Turbo',type:'carro',price:189000,top:290, accel:18, brake:15, grip:3.6, tank:62,  cons:2.2,  color:0xc62828, len:4.5, wid:2.0, seats:2, desc:'Coração de corrida, alma de superesportivo.'},
  caminhonete:  {name:'Caminhonete 4x4',     type:'carro', price:119000,top:195, accel:11, brake:11, grip:2.6, tank:75,  cons:2.0,  color:0xef6c00, len:5.1, wid:2.0, seats:5, desc:'Força para carga, sítio e estrada de terra.'},
  caminhao:     {name:'Caminhão Truckplan',  type:'truck', price:189000,top:145, accel:7,  brake:10, grip:2.0, tank:180, cons:4.2,  color:0xffffff, len:8.5, wid:2.5, seats:2, desc:'O gigante das rodovias. Essencial para cargas.'},
  viatura:      {name:'Viatura Policial',    type:'police',price:0,     top:225, accel:14, brake:13, grip:3.2, tank:60,  cons:1.8,  color:0xffffff, len:4.6, wid:1.9, seats:5, desc:'Viatura da PM.', police:true},
  ambulancia:   {name:'Ambulância SAMU',     type:'ambulance',price:0,  top:175, accel:10, brake:11, grip:2.6, tank:60, cons:1.8,  color:0xffffff, len:5.2, wid:2.0, seats:3, desc:'Resgate e atendimento de emergência.'},
};

export const TRAFFIC_MODELS = ['carro_popular','carro_sedan','carro_popular','caminhonete','scooter','moto_popular','moto_esportiva','caminhao'];
export const TRAFFIC_COLORS = [0xc62828,0x1565c0,0xeeeeee,0x212121,0x757575,0x2e7d32,0xef6c00,0x6a1b9a,0xffc107,0x00838f,0xad1457,0x455a64];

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

export const fmtBRL = v => 'R$ ' + Math.round(v).toLocaleString('pt-BR');
export const distKm = (a,b) => Math.hypot(a.x-b.x, a.z-b.z)/1000;
