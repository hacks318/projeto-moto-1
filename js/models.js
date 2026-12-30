// PROJETO MOTO 1 — modelos procedurais (motos, carros, caminhões, pessoas, prédios)
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';

// ---------- Modelos Sketchfab (GLTF, CC Attribution — creditos em assets/sketchfab/CREDITS.json) ----------
// Mapeamento veiculo -> modelo baixado. rotY/axis ajustados apos inspecao visual.
export const GLB_VEHICLES = {
  moto_custom:   {url:'assets/sketchfab/models/moto-38404e/scene.gltf', rotY:0},
  moto_naked:    {url:'assets/sketchfab/models/moto-995a87/scene.gltf', rotY:0},
  moto_popular:  {url:'assets/sketchfab/models/moto-a8444c/scene.gltf', rotY:0},
  moto_trilha:   {url:'assets/sketchfab/models/moto-4fc350/scene.gltf', rotY:0},
  moto_esportiva:{url:'assets/sketchfab/models/moto-9c486a/scene.gltf', rotY:0},
  // scooter/suv/caminhonete: sem GLB mapeado ate baixar os modelos da lista em SKETCHFAB-RESEARCH.md
  // (os anteriores estavam errados: scooter=bike chainless, suv=muscle car, caminhonete=sports car;
  //  o procedural de js/models.js representa melhor cada tipo enquanto isso)
  carro_popular: {url:'assets/sketchfab/models/carro-f822f0/scene.gltf', rotY:0},
  carro_sedan:   {url:'assets/sketchfab/models/carro-28f331/scene.gltf', rotY:0},
  carro_esporte: {url:'assets/sketchfab/models/carro-898e9b/scene.gltf', rotY:0},
  superesportivo:{url:'assets/sketchfab/models/carro-be624b/scene.gltf', rotY:0},
  moto_harley:   {url:'assets/sketchfab/models/moto-3e6f9b/scene.gltf', rotY:0},
  // Fase 2 lote 1 (CC BY — CREDITOS.md): rotY inicial 0, ajustado apos auditoria visual (tests/test-fase2.mjs)
  carro_enferrujado:{url:'assets/sketchfab/models/carro-4aee79/scene.gltf', rotY:0},
  hatch_usado:   {url:'assets/sketchfab/models/carro-eae11a/scene.gltf', rotY:Math.PI}, // auditoria visual: frente p/ tras (test-fase2)
  sedan_antigo:  {url:'assets/sketchfab/models/carro-90bbca/scene.gltf', rotY:-Math.PI/2}, // auditoria visual: de lado (test-fase2)
  perua:         {url:'assets/sketchfab/models/carro-191da0/scene.gltf', rotY:0},
  mobilete:      {url:'assets/sketchfab/models/moto-a6281b/scene.gltf', rotY:0},
  cinquentinha:  {url:'assets/sketchfab/models/moto-19a62f/scene.gltf', rotY:-Math.PI/2}, // auditoria: de lado, frente p/ esquerda
  moto_enferrujada:{url:'assets/sketchfab/models/moto-0de6dd/scene.gltf', rotY:0},
  scooter110:    {url:'assets/sketchfab/models/moto-a7854d/scene.gltf', rotY:Math.PI}, // auditoria +Z: frente local em -Z (estava de lado com -PI/2)
  street110:     {url:'assets/sketchfab/models/moto-6c576c/scene.gltf', rotY:0},
  moto_classica: {url:'assets/sketchfab/models/moto-a5b06b/scene.gltf', rotY:0},
  carro_coupe:   {url:'assets/sketchfab/models/carro-6fb6be/scene.gltf', rotY:0},
  carro_muscle:  {url:'assets/sketchfab/models/carro-ff104a/scene.gltf', rotY:0},
  // --- lote realista (Sketchfab CC Attribution, baixados com conta logada) ---
  // lote realista: so os "heroicos" (corrida/premium). moto_naked e carro_esporte voltaram aos
  // originais leves (moto-995a87 / Mazda RX7 898e9b) — o Ninja real de 18 MB e o Porsche repetido
  // no carro_esporte pesavam no trafego e duplicavam silhueta. Ver SKETCHFAB-RESEARCH.md.
  moto_corrida:  {url:'assets/sketchfab/models/moto-real-5647a6/scene.gltf', rotY:Math.PI/2},
  moto_esportiva:{url:'assets/sketchfab/models/moto-real-23a81c/scene.gltf', rotY:0},
  superesportivo:{url:'assets/sketchfab/models/carro-real-03af3f/scene.gltf', rotY:Math.PI, axis:'z'},
  carro_sedan:   {url:'assets/sketchfab/models/carro-real-08f7bb/scene.gltf', rotY:Math.PI/2},
  // Fase 2 lote 2 (CC BY — CREDITOS.md): 16 carros (GLB) + 5 motos (4 GLB + 1 glTF). rotY auditado em tests/audit-modelos.mjs (vista +Z = frente).
  // Sem GLB de proposito (usam o modelo procedural): sedan_esportivo (deitado), trail250 (fileira de 5 motos),
  // esportiva300 (diorama com base), cafe_racer (diorama com poste/placa).
  furgao_velho:  {url:'assets/sketchfab/models/carro-bb4ojb.glb', rotY:0},
  picape_velha:  {url:'assets/sketchfab/models/carro-813647.glb', rotY:0},
  hatch_novo:    {url:'assets/sketchfab/models/carro-d7ac46.glb', rotY:0},
  sedan_compacto:{url:'assets/sketchfab/models/carro-aeb269.glb', rotY:0},
  picape_pequena:{url:'assets/sketchfab/models/carro-fcd136.glb', rotY:Math.PI}, // auditoria +Z: mostrava a carroceria (traseira)
  hatch_medio:   {url:'assets/sketchfab/models/carro-1f216b.glb', rotY:Math.PI/2}, // auditoria +Z: frente correta (com -PI/2 mostrava a traseira)
  sedan_medio:   {url:'assets/sketchfab/models/carro-c14f27.glb', rotY:Math.PI}, // auditoria +Z: mostrava a traseira
  suv_compacto:  {url:'assets/sketchfab/models/carro-b919f6.glb', rotY:0},
  picape_dupla:  {url:'assets/sketchfab/models/carro-522759.glb', rotY:Math.PI/2},
  jipe4x4:       {url:'assets/sketchfab/models/carro-935856.glb', rotY:0},
  coupe:         {url:'assets/sketchfab/models/carro-cfaabd.glb', rotY:Math.PI/2},
  muscle_classico:{url:'assets/sketchfab/models/carro-13f1df.glb', rotY:0}, // auditoria +Z: frente ok (grade preta + faróis)
  suv_luxo:      {url:'assets/sketchfab/models/carro-8b7d44.glb', rotY:0},
  sedan_luxo:    {url:'assets/sketchfab/models/carro-1968c0.glb', rotY:0},
  conversivel:   {url:'assets/sketchfab/models/carro-f19afa.glb', rotY:-Math.PI/2}, // auditoria +Z: de lado, frente em +X
  muscle_moderno:{url:'assets/sketchfab/models/carro-e7c55a.glb', rotY:0},
  super_v8:      {url:'assets/sketchfab/models/carro-6a0095.glb', rotY:0},
  super_v12:     {url:'assets/sketchfab/models/carro-525bb5.glb', rotY:0},
  hipercarro:    {url:'assets/sketchfab/models/carro-98a055.glb', rotY:Math.PI/2},
  street125:     {url:'assets/sketchfab/models/moto-a2dea2.glb', rotY:Math.PI/2}, // auditoria +Z: de lado, frente em -X
  scooter160:    {url:'assets/sketchfab/models/moto-400815.glb', rotY:0},
  trail150:      {url:'assets/sketchfab/models/moto-afc836.glb', rotY:Math.PI/2},
  motocross:     {url:'assets/sketchfab/models/moto-5bb654.glb', rotY:0},
  touring:       {url:'assets/sketchfab/models/moto-89c0e5.glb', rotY:0},
  superbike_corrida:{url:'assets/sketchfab/models/moto-fc7dc7/scene.gltf', rotY:-Math.PI/2}, // auditoria +Z: de lado, frente em +X
  // Fase 2 — 15 carros com nome real (CC BY — CREDITOS.md). rotY ajustado pela auditoria visual (tests/audit-modelos.mjs)
  gol_g4:         {url:'assets/sketchfab/models/carro-cc47a6.glb', rotY:Math.PI}, // auditoria +Z: mostrava a traseira
  golf_gti_mk7:   {url:'assets/sketchfab/models/carro-134f92.glb', rotY:0},
  civic_g10:      {url:'assets/sketchfab/models/carro-0bbe83.glb', rotY:0},
  corolla_gr:     {url:'assets/sketchfab/models/carro-204283.glb', rotY:Math.PI/2}, // auditoria: comprimento no eixo X (traseira em +X)
  opala_ss:       {url:'assets/sketchfab/models/carro-bd3475.glb', rotY:Math.PI/2}, // auditoria: comprimento no eixo X (traseira em +X)
  camaro_ss:      {url:'assets/sketchfab/models/carro-52a8e8.glb', rotY:0},
  bmw_m3_comp:    {url:'assets/sketchfab/models/carro-a9027a.glb', rotY:Math.PI}, // auditoria +Z: mostrava a traseira
  skyline_r34:    {url:'assets/sketchfab/models/carro-ff8fb2.glb', rotY:0},
  aventador_svj:  {url:'assets/sketchfab/models/carro-784e46.glb', rotY:0},
  porsche_gt3rs:  {url:'assets/sketchfab/models/carro-c08b31.glb', rotY:0},
  uno_mille:      {url:'assets/sketchfab/models/carro-cf685e.glb', rotY:0}, // auditoria +Z: frente ok (faróis âmbar + grade)
  celta:          {url:'assets/sketchfab/models/carro-e6ed28.glb', rotY:0},
  jetta_gli:      {url:'assets/sketchfab/models/carro-b79352.glb', rotY:Math.PI/2}, // auditoria: comprimento no eixo X (traseira em +X)
  mustang_gt:     {url:'assets/sketchfab/models/carro-0382a2.glb', rotY:0},
  supra_mk5:      {url:'assets/sketchfab/models/carro-38704e.glb', rotY:0},
};
const gltfLoader = new GLTFLoader();
const glbCache = new Map();
async function loadGLBTemplate(url){
  if(!glbCache.has(url)) glbCache.set(url, gltfLoader.loadAsync(url));
  const gltf = await glbCache.get(url);
  return gltf.scene;
}
// Carrega, normaliza (comprimento-alvo, centro no chao) e clona um modelo GLTF.
export async function loadGLBModel(url, targetLen, targetH=null){
  const template = await loadGLBTemplate(url);
  const root = template.clone(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const base = targetH ? size.y : Math.max(size.x, size.z);
  const target = targetH || targetLen;
  const s = target / Math.max(0.0001, base);
  const inner = new THREE.Group();
  inner.scale.setScalar(s);
  inner.position.set(-center.x*s, -box.min.y*s, -center.z*s);
  inner.add(root);
  const wrap = new THREE.Group();
  wrap.add(inner);
  const wheels = [];
  wrap.traverse(o=>{
    if(o.isMesh){ o.castShadow=true; o.receiveShadow=true; if(o.material && 'envMapIntensity' in o.material) o.material.envMapIntensity=0.65; }
    if(o.name && /wheel|tire|tyre/i.test(o.name)) wheels.push(o);
    if(o.name && /front.?wheel/i.test(o.name)) wheels.push(o);
  });
  wrap.userData.wheels = wheels;
  return wrap;
}

const matCache = new Map();
export function mat(color, opt={}){
  const key = color+'_'+JSON.stringify(opt);
  if(!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({color, roughness:opt.r??0.55, metalness:opt.m??0.35, emissive:opt.e||0x000000, emissiveIntensity:opt.ei||1, envMapIntensity:opt.env??0.55}));
  return matCache.get(key);
}
function box(w,h,d,color,x=0,y=0,z=0,opt={}){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), opt.mat||mat(color,opt));
  m.position.set(x,y,z); m.castShadow=!opt.noShadow; m.receiveShadow=true; return m;
}
function cyl(rt,rb,h,color,x=0,y=0,z=0,rx=0,rz=0,seg=14){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), mat(color));
  m.position.set(x,y,z); m.rotation.set(rx,0,rz); m.castShadow=true; return m;
}
function wheel(r, w){
  const g = new THREE.Group();
  const tire = cyl(r,r,w,0x151515,0,0,0,0,Math.PI/2,20); tire.material=mat(0x151515,{r:0.9,m:0});
  const hub = cyl(r*0.45,r*0.45,w+0.02,0xbdbdbd,0,0,0,0,Math.PI/2,12); hub.name='rim';
  g.add(tire,hub); return g;
}

export function makeVehicleMesh(key, color){
  const g = new THREE.Group(); const wheels=[];
  const isMoto = key.startsWith('moto')||key==='scooter'||['mobilete','cinquentinha','scooter110','street110','scooter160','street125','trail150','trail250','motocross','esportiva300','cafe_racer','touring','superbike_corrida'].includes(key);
  const paint = mat(key==='taxi'?0xffc107:color,{r:0.3,m:0.65});
  const darkGlass = mat(0x10202e,{r:0.12,m:0.8});
  const chrome = mat(0xd7dde3,{r:0.15,m:0.9});
  // painel + volante (visiveis na camera de interior)
  function addDashboard(z, y){
    const dash = box(1.5,0.22,0.45,0x1c2126,0,y,z); dash.castShadow=false; g.add(dash);
    const screen = box(0.5,0.3,0.05,0x0d2f45,0.15,y+0.22,z-0.12,{e:0x1e88e5,ei:0.9}); screen.rotation.x=-0.25; screen.castShadow=false; g.add(screen);
    const gauge = box(0.55,0.12,0.04,0x111111,-0.38,y+0.16,z-0.1,{e:0xff7043,ei:0.7}); gauge.rotation.x=-0.25; gauge.castShadow=false; g.add(gauge);
    const wheelM = new THREE.Mesh(new THREE.TorusGeometry(0.21,0.035,8,20), mat(0x212121,{r:0.7,m:0.1}));
    wheelM.position.set(-0.38,y+0.05,z-0.42); wheelM.rotation.x=-0.45; wheelM.name='steeringWheel'; g.add(wheelM);
    const column = cyl(0.03,0.03,0.4,0x333333,-0.38,y-0.02,z-0.28,Math.PI/2.6,0); g.add(column);
  }
  if(key==='caminhao'){
    g.add(box(2.4,2.2,2.2,color,0,1.55,2.6,{mat:paint})); // cabine (frente +Z)
    g.add(box(2.25,0.9,0.15,0x10202e,0,2.0,3.72,{mat:darkGlass}));
    g.add(box(2.3,0.35,0.3,0x212121,0,0.75,3.8));
    addDashboard(3.15, 1.62);
    g.add(box(2.5,2.9,5.6,0xf5f5f5,0,1.95,-1.6)); // baú
    g.add(box(2.52,0.5,5.62,color,0,3.15,-1.6,{mat:paint}));
    [[-1.05,3.1],[1.05,3.1],[-1.05,-0.6],[1.05,-0.6],[-1.05,-2.4],[1.05,-2.4]].forEach(p=>{
      const w=wheel(0.52,0.35); w.position.set(p[0],0.52,p[1]); g.add(w); wheels.push(w);
    });
  } else if(isMoto){
    const sporty = key.includes('esportiva')||key.includes('corrida');
    const scooter = key==='scooter'; const trilha = key==='moto_trilha';
    const custom = key==='moto_custom'; const naked = key==='moto_naked';
    // rodas
    const wf=wheel(scooter?0.28:0.33,0.09); wf.position.set(0,0.33,0.95); g.add(wf);
    const wb=wheel(scooter?0.26:0.33,0.11); wb.position.set(0,0.33,-0.85); g.add(wb); wheels.push(wf,wb);
    // corpo
    g.add(box(0.34,0.42,1.15,color,0,0.62,-0.1,{mat:paint}));
    g.add(box(0.3,0.18,0.65,0x212121,0,0.88,-0.42)); // banco
    if(scooter){
      g.add(box(0.22,0.55,0.4,color,0,0.85,0.62,{mat:paint}));
      g.add(box(0.3,0.08,0.5,0x212121,0,0.45,0.28));
    } else if(sporty){
      g.add(box(0.4,0.5,0.85,color,0,0.78,0.42,{mat:paint})); // carenagem
      const shield = box(0.36,0.5,0.08,0x10202e,0,1.02,0.72,{mat:darkGlass}); shield.rotation.x=-0.5; g.add(shield);
      g.add(box(0.42,0.12,0.5,color,0,0.62,-0.78,{mat:paint})); // rabeta
    } else if(custom){
      // chopper: tanque gota, garfo longo, sissy bar, escape cromado baixo
      const tank = new THREE.Mesh(new THREE.SphereGeometry(0.34,12,10), paint);
      tank.scale.set(0.85,0.65,1.5); tank.position.set(0,0.88,0.18); tank.castShadow=true; g.add(tank);
      g.add(box(0.3,0.16,0.6,0x212121,0,0.92,-0.55)); // banco solo
      const sissy = box(0.3,0.55,0.06,0xbdbdbd,0,1.1,-0.85); sissy.rotation.x=0.25; g.add(sissy);
      const fork2 = cyl(0.035,0.035,1.35,0xd7dde3,0,0.85,1.0,0.62,0); g.add(fork2);
      const ape = cyl(0.028,0.028,0.66,0xd7dde3,0,1.42,0.52,0,Math.PI/2); g.add(ape);
      g.add(cyl(0.025,0.025,0.3,0xd7dde3,-0.2,1.3,0.58,0.3,0)); g.add(cyl(0.025,0.025,0.3,0xd7dde3,0.2,1.3,0.58,0.3,0));
      const ex2 = cyl(0.07,0.08,1.1,0xd7dde3,0.26,0.38,-0.35,Math.PI/2,0); g.add(ex2);
    } else if(naked){
      // streetfighter: sem bolha, guidão largo, rabeta curta, farol redondo
      g.add(box(0.34,0.22,0.55,0x212121,0,0.9,-0.5));
      g.add(box(0.4,0.1,0.3,color,0,0.78,-0.85,{mat:paint}));
      const hl = cyl(0.13,0.13,0.1,0xfff9c4,0,0.98,0.78,Math.PI/2,0); hl.material=mat(0xfff9c4,{e:0xffee88,ei:1.6}); g.add(hl);
      const bar2 = cyl(0.028,0.028,0.72,0x212121,0,1.12,0.6,0,Math.PI/2); g.add(bar2);
      g.add(box(0.3,0.3,0.08,0x10202e,0,1.05,0.68,{mat:darkGlass}));
    } else {
      g.add(box(0.36,0.3,0.5,color,0,0.95,-0.75,{mat:paint})); // rabeta/top case base
      if(!trilha) g.add(box(0.55,0.4,0.55,color,0,1.05,-1.0,{mat:paint})); // baú delivery
      const shield = box(0.34,0.42,0.06,0x10202e,0,1.08,0.66,{mat:darkGlass}); shield.rotation.x=-0.35; g.add(shield);
    }
    // garfo + guidão + farol
    const fork = cyl(0.035,0.035,0.95,0xbdbdbd,0,0.78,0.88,0.35,0); g.add(fork);
    const bar = cyl(0.03,0.03,0.62,0x212121,0,1.18,0.62,0,Math.PI/2); g.add(bar);
    g.add(box(0.2,0.14,0.06,0xfff9c4,0,0.92,0.98,{e:0xffee88,ei:1.6}));
    g.add(box(0.16,0.1,0.05,0xc62828,0,0.72,-1.05,{e:0xff0000,ei:1.2}));
    // escapamento
    const ex = cyl(0.05,0.06,0.7,0x9e9e9e,0.22,0.42,-0.55,Math.PI/2,0); ex.name='exhaust'; g.add(ex);
  } else if(key==='van'){
    g.add(box(1.95,1.55,4.9,color,0,1.28,0,{mat:paint}));
    g.add(box(1.8,0.6,0.16,0x10202e,0,1.62,2.46,{mat:darkGlass}));
    g.add(box(1.97,0.55,3.2,0x10202e,0,1.78,-0.6,{mat:darkGlass}));
    g.add(box(1.92,0.22,0.25,0x212121,0,0.52,2.5));
    g.add(box(0.42,0.16,0.06,0xfff9c4,-0.62,0.85,2.48,{e:0xffee88,ei:1.8})); g.add(box(0.42,0.16,0.06,0xfff9c4,0.62,0.85,2.48,{e:0xffee88,ei:1.8}));
    addDashboard(2.05,1.42);
    [[-0.9,1.6],[0.9,1.6],[-0.9,-1.6],[0.9,-1.6]].forEach(p=>{ const w=wheel(0.38,0.26); w.position.set(p[0],0.38,p[1]); g.add(w); wheels.push(w); });
  } else if(key==='onibus'){
    g.add(box(2.5,2.3,9.5,color,0,1.65,0,{mat:paint}));
    g.add(box(2.3,0.85,0.15,0x10202e,0,1.95,4.76,{mat:darkGlass}));
    g.add(box(1.4,0.35,0.08,0xff9800,0,2.62,4.78,{e:0xff9800,ei:1.2}));
    for(let i=0;i<6;i++){ const z=3.4-i*1.35;
      g.add(box(0.06,0.75,1.0,0x10202e,-1.26,2.0,z,{mat:darkGlass}));
      g.add(box(0.06,0.75,1.0,0x10202e,1.26,2.0,z,{mat:darkGlass}));
    }
    g.add(box(2.52,0.5,9.52,color,0,0.85,0,{mat:paint}));
    addDashboard(3.9,1.6);
    [[-1.05,3.2],[1.05,3.2],[-1.05,-2.8],[1.05,-2.8]].forEach(p=>{ const w=wheel(0.5,0.34); w.position.set(p[0],0.5,p[1]); g.add(w); wheels.push(w); });
  } else if(key==='guincho'){
    g.add(box(2.3,1.9,2.1,color,0,1.5,2.2,{mat:paint}));
    g.add(box(2.15,0.8,0.15,0x10202e,0,1.95,3.26,{mat:darkGlass}));
    g.add(box(2.4,0.3,4.4,0x37474f,0,1.0,-1.5)); // plataforma
    g.add(box(2.42,0.12,4.42,0xef6c00,0,1.18,-1.5,{mat:paint}));
    const boom = box(0.28,0.28,2.4,0xffc107,0,2.1,-3.1); boom.rotation.x=0.65; g.add(boom);
    const cable = cyl(0.02,0.02,1.3,0x212121,0,1.9,-3.9,0,0); g.add(cable);
    g.add(box(0.3,0.25,0.3,0x212121,0,1.2,-3.9));
    g.add(box(0.7,0.18,0.3,0xff9800,0,2.55,2.2,{e:0xff9800,ei:1.6}));
    addDashboard(2.75,1.55);
    [[-1.0,2.6],[1.0,2.6],[-1.0,-0.8],[1.0,-0.8],[-1.0,-2.4],[1.0,-2.4]].forEach(p=>{ const w=wheel(0.48,0.32); w.position.set(p[0],0.48,p[1]); g.add(w); wheels.push(w); });
  } else if(key==='bicicleta'){
    const thinWheel=(z)=>{
      const wg=new THREE.Group(); wg.position.set(0,0.34,z);
      const tire=new THREE.Mesh(new THREE.TorusGeometry(0.34,0.035,8,24), mat(0x151515,{r:0.9,m:0}));
      tire.rotation.y=Math.PI/2; tire.castShadow=true; wg.add(tire);
      const sp1=box(0.03,0.64,0.03,0xbdbdbd,0,0,0); const sp2=box(0.03,0.03,0.64,0xbdbdbd,0,0,0); wg.add(sp1,sp2);
      g.add(wg); wheels.push(wg); return wg;
    };
    thinWheel(0.52); thinWheel(-0.52);
    const tube=(x,y,z,len,rx)=>{ const t=cyl(0.03,0.03,len,color,x,y,z,rx,0); g.add(t); };
    tube(0,0.82,0.02,0.95,Math.PI/2); // tubo superior
    const down=cyl(0.03,0.03,0.85,color,0,0.58,0.22,0.85,0); g.add(down);
    const forkB=cyl(0.025,0.025,0.7,0x9e9e9e,0,0.62,0.5,0.3,0); g.add(forkB);
    g.add(box(0.16,0.06,0.3,0x212121,0,0.95,-0.28)); // selim
    g.add(cyl(0.025,0.025,0.5,0x212121,0,1.02,0.48,0,Math.PI/2)); // guidão
    g.add(box(0.2,0.05,0.08,0x333333,0,0.32,0.02)); // pedivela
  } else if(key==='jetski'){
    g.add(box(0.95,0.5,2.5,color,0,0.42,0,{mat:paint}));
    g.add(box(0.62,0.34,0.85,color,0,0.58,1.35,{mat:paint}));
    g.add(box(0.55,0.26,1.5,0x212121,0,0.75,-0.45));
    g.add(box(0.7,0.45,0.6,color,0,0.88,0.8,{mat:paint}));
    const ws=box(0.55,0.4,0.06,0x10202e,0,1.12,0.95,{mat:darkGlass}); ws.rotation.x=-0.4; g.add(ws);
    g.add(cyl(0.03,0.03,0.55,0x212121,0,1.12,0.72,0,Math.PI/2));
    g.add(box(0.5,0.18,0.3,0x212121,0,0.45,-1.35));
  } else if(key==='barco'){
    g.add(box(2.4,0.8,6.2,color,0,0.55,-0.3,{mat:paint}));
    const bow=new THREE.Mesh(new THREE.CylinderGeometry(0.06,1.15,2.0,6), paint);
    bow.rotation.x=Math.PI/2; bow.position.set(0,0.55,3.6); bow.scale.set(1,1,0.55); bow.castShadow=true; g.add(bow);
    g.add(box(2.2,0.12,5.6,0xf5efe0,0,1.0,-0.2));
    const ws2=box(1.9,0.75,0.1,0x10202e,0,1.45,1.6,{mat:darkGlass}); ws2.rotation.x=-0.3; g.add(ws2);
    g.add(box(1.7,0.5,0.9,0x1565c0,0,1.15,0.4)); // banco/console
    g.add(box(0.55,0.85,0.4,0x212121,0,0.95,-3.4)); // motor de popa
    g.add(box(2.0,0.1,0.18,0xd7dde3,0,2.0,-1.2)); // targa
    g.add(box(0.12,0.9,0.12,0xd7dde3,-0.9,1.55,-1.2)); g.add(box(0.12,0.9,0.12,0xd7dde3,0.9,1.55,-1.2));
  } else if(key==='helicoptero'){
    const body=new THREE.Mesh(new THREE.SphereGeometry(1,18,14), paint);
    body.scale.set(1.05,0.95,2.1); body.position.set(0,1.55,0.4); body.castShadow=true; g.add(body);
    const cock=new THREE.Mesh(new THREE.SphereGeometry(0.92,16,12), darkGlass);
    cock.scale.set(0.85,0.72,1.0); cock.position.set(0,1.62,1.55); g.add(cock);
    const boom=cyl(0.2,0.07,3.6,color,0,1.78,-2.4,Math.PI/2,0); g.add(boom);
    g.add(box(0.1,1.0,0.55,color,0,2.1,-4.1,{mat:paint}));
    const tr=new THREE.Group(); tr.position.set(0.22,2.0,-4.15);
    tr.add(box(0.05,1.1,0.1,0x212121,0,0,0)); tr.add(box(0.05,0.1,1.1,0x212121,0,0,0));
    g.add(tr); g.userData.tailRotor=tr;
    g.add(box(0.7,0.35,1.1,0x37474f,0,2.25,-0.6)); // motor
    g.add(cyl(0.09,0.09,0.7,0x37474f,0,2.5,0.3,0,0));
    const rotor=new THREE.Group(); rotor.position.set(0,2.85,0.3);
    rotor.add(box(5.2,0.05,0.3,0x212121,0,0,0)); rotor.add(box(0.3,0.05,5.2,0x212121,0,0,0));
    g.add(rotor); g.userData.rotorTop=rotor;
    g.add(cyl(0.06,0.06,2.8,0x90a4ae,-0.85,0.2,0.3,Math.PI/2,0)); g.add(cyl(0.06,0.06,2.8,0x90a4ae,0.85,0.2,0.3,Math.PI/2,0));
    g.add(box(0.08,0.6,0.08,0x90a4ae,-0.85,0.55,0.9)); g.add(box(0.08,0.6,0.08,0x90a4ae,0.85,0.55,0.9));
    g.add(box(0.08,0.6,0.08,0x90a4ae,-0.85,0.55,-0.4)); g.add(box(0.08,0.6,0.08,0x90a4ae,0.85,0.55,-0.4));
  } else {
    const pickup = key==='caminhonete'; const amb = key==='ambulancia'; const pol = key==='viatura';
    const suv = key==='suv';
    const L = pickup?5.1:(amb?5.2:(suv?4.8:4.5)), sport = key==='carro_esporte'||key==='superesportivo'||key==='carro_coupe'||key==='carro_muscle';
    g.add(box(1.85,0.62,L,color,0,0.72,0,{mat:paint})); // carroceria
    g.add(box(1.7,0.18,0.25,0x212121,0,0.55,L/2+0.05)); // para-choque
    g.add(box(1.7,0.16,0.2,0x212121,0,0.55,-L/2-0.03));
    if(!pickup){
      const cabZ = sport?-0.2:(suv?0:0.1), cabH = sport?0.42:(suv?0.82:0.55), cabL = sport?2.0:(suv?2.5:2.3);
      const cabY = suv?1.42:1.28;
      g.add(box(suv?1.78:1.66,cabH,cabL,color,0,cabY,cabZ,{mat:paint}));
      g.add(box(suv?1.8:1.68,cabH*0.62,cabL*0.92,0x10202e,0,cabY+0.06,cabZ,{mat:darkGlass}));
      g.add(box(suv?1.7:1.6,0.08,cabL*0.9,color,0,cabY+cabH/2+0.04,cabZ,{mat:paint}));
      if(suv){ g.add(box(0.1,0.1,1.6,0x333333,-0.7,cabY+cabH/2+0.14,cabZ)); g.add(box(0.1,0.1,1.6,0x333333,0.7,cabY+cabH/2+0.14,cabZ)); }
    } else {
      g.add(box(1.8,0.65,1.9,color,0,1.32,1.35,{mat:paint}));
      g.add(box(1.82,0.45,1.75,0x10202e,0,1.38,1.35,{mat:darkGlass}));
      g.add(box(1.85,0.5,2.3,0x333333,0,0.95,-1.35)); // caçamba
    }
    if(amb){
      g.add(box(2.0,1.5,2.6,0xffffff,0,1.55,-1.15));
      g.add(box(2.02,1.1,2.4,0xe53935,0,1.65,-1.15,{e:0x550000,ei:0.3}));
      g.add(box(0.7,0.7,0.05,0xffffff,0,1.0,L/2,{e:0xff0000,ei:0.5}));
      g.add(box(0.25,0.8,0.05,0xffffff,0,1.0,L/2,{e:0xff0000,ei:0.5}));
    }
    if(pol){
      g.add(box(1.87,0.22,L*0.96,0x1565c0,0,0.78,0,{mat:mat(0x1565c0,{r:0.3,m:0.6})}));
      g.add(box(1.2,0.16,0.32,0x212121,0,1.76,0.1));
      const lb = box(0.55,0.14,0.26,0xff1744,-0.3,1.85,0.1,{e:0xff1744,ei:2}); lb.name='lightbarR';
      const lb2 = box(0.55,0.14,0.26,0x2979ff,0.3,1.85,0.1,{e:0x2979ff,ei:2}); lb2.name='lightbarB';
      g.add(lb,lb2);
    }
    if(key==='taxi'){
      const sign=box(0.85,0.28,0.3,0xffffff,0,1.78,0.1,{e:0xffee88,ei:0.9}); g.add(sign);
      g.add(box(0.5,0.3,0.06,0x212121,0,1.78,0.27));
      g.add(box(1.87,0.16,L*0.7,0x212121,0,0.62,0));
    }
    addDashboard(pickup?1.98:(sport?0.52:(suv?1.05:0.98)), pickup?1.38:1.3);
    if(sport){
      const big = key==='superesportivo';
      g.add(box(big?2.15:1.95,0.1,big?0.65:0.5,0x212121,0,big?1.3:1.12,-L/2-0.1)); // aerofólio
      g.add(box(0.08,0.25,0.3,0x212121,-0.7,0.98,-L/2-0.05)); g.add(box(0.08,0.25,0.3,0x212121,0.7,0.98,-L/2-0.05));
      if(big){ g.add(box(1.9,0.16,0.06,0x212121,0,0.95,L/2+0.03)); } // splitter
    }
    g.add(box(0.42,0.16,0.06,0xfff9c4,-0.62,0.82,L/2,{e:0xffee88,ei:1.8}));
    g.add(box(0.42,0.16,0.06,0xfff9c4,0.62,0.82,L/2,{e:0xffee88,ei:1.8}));
    g.add(box(0.42,0.15,0.06,0xc62828,-0.62,0.82,-L/2,{e:0xff0000,ei:1.4}));
    g.add(box(0.42,0.15,0.06,0xc62828,0.62,0.82,-L/2,{e:0xff0000,ei:1.4}));
    // retrovisores
    g.add(box(0.08,0.12,0.04,0x212121,-0.98,1.3,1.35)); g.add(box(0.08,0.12,0.04,0x212121,0.98,1.3,1.35));
    const extip=cyl(0.055,0.065,0.35,0x9e9e9e,0.62,0.42,-L/2-0.12,Math.PI/2,0); extip.name='exhaust'; g.add(extip);
    const wy = sport?0.36:0.38, wx = pickup?0.92:0.88;
    const wzf = pickup?1.65:(amb?1.7:1.45), wzb = pickup?-1.7:(amb?-1.8:-1.5);
    [[-wx,wzf],[wx,wzf],[-wx,wzb],[wx,wzb]].forEach(p=>{ const w=wheel(wy,0.26); w.position.set(p[0],wy,p[1]); g.add(w); wheels.push(w); });
  }
  g.userData.wheels = wheels;
  if(color!==undefined && key.startsWith('carro')||key==='caminhonete'){ /* paint parts added via paint material */ }
  return g;
}

export function makePerson(opt={}){
  const g = new THREE.Group();
  const skin = opt.skin||0xf2c79b, shirt = opt.shirt||0x2196f3, pants = opt.pants||0x263238, shoes = opt.shoes||0xffffff;
  const SM=(geo,color,x=0,y=0,z=0,r=0.72,m=0.04)=>{ const mm=new THREE.Mesh(geo,mat(color,{r,m})); mm.position.set(x,y,z); mm.castShadow=true; mm.receiveShadow=true; return mm; };
  // pernas com coxa/panturrilha arredondadas (pivô no quadril p/ animação)
  const mkLeg=(x)=>{
    const hip=new THREE.Group(); hip.position.set(x,0.78,0);
    const thigh=SM(new THREE.CylinderGeometry(0.085,0.07,0.42,10),pants,0,-0.2,0);
    const knee=SM(new THREE.SphereGeometry(0.075,10,8),pants,0,-0.41,0.01);
    const calf=SM(new THREE.CylinderGeometry(0.065,0.05,0.34,10),pants,0,-0.58,0);
    const shoe=SM(new THREE.BoxGeometry(0.15,0.09,0.28),shoes,0,-0.76,0.05,0.85,0); shoe.name='shoe';
    hip.add(thigh,knee,calf,shoe); g.add(hip); return hip;
  };
  const legL=mkLeg(-0.11), legR=mkLeg(0.11);
  // tronco com ombros arredondados + pescoço
  const torso=SM(new THREE.CylinderGeometry(0.21,0.17,0.62,14),shirt,0,1.12,0,0.8);
  torso.scale.set(1.25,1,0.72);
  const hips=SM(new THREE.SphereGeometry(0.19,12,10),pants,0,0.82,0,0.85); hips.scale.set(1.25,0.7,0.8);
  const neck=SM(new THREE.CylinderGeometry(0.055,0.065,0.12,10),skin,0,1.47,0);
  const mkArm=(x)=>{
    const sh=new THREE.Group(); sh.position.set(x,1.38,0);
    const upper=SM(new THREE.CylinderGeometry(0.06,0.052,0.34,10),shirt,0,-0.16,0);
    const elbow=SM(new THREE.SphereGeometry(0.055,10,8),shirt,0,-0.33,0);
    const fore=SM(new THREE.CylinderGeometry(0.048,0.04,0.28,10),skin,0,-0.47,0);
    const hand=SM(new THREE.SphereGeometry(0.055,10,8),skin,0,-0.63,0.01);
    sh.add(upper,elbow,fore,hand); g.add(sh); return sh;
  };
  const armL=mkArm(-0.28), armR=mkArm(0.28);
  const head=SM(new THREE.SphereGeometry(0.155,18,14),skin,0,1.66,0,0.62,0.02);
  head.scale.set(0.92,1.08,0.98);
  const hair=SM(new THREE.SphereGeometry(0.163,16,10,0,Math.PI*2,0,Math.PI*0.52),opt.hair||0x3e2723,0,1.70,-0.012,0.9);
  hair.scale.set(0.95,1.05,1.0);
  let helmet=null;
  if(opt.helmet){
    helmet = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24,16,12,0,Math.PI*2,0,Math.PI*0.62), mat(opt.helmet,{r:0.25,m:0.6}));
    dome.position.y=0.08; dome.castShadow=true;
    const visor = box(0.34,0.1,0.05,0x10202e,0,0.06,0.2,{mat:mat(0x10202e,{r:0.1,m:0.8})});
    helmet.add(dome,visor); helmet.position.set(0,1.68,0); g.add(helmet);
  }
  g.add(torso,hips,neck,head,hair);
  g.userData={legL,legR,armL,armR,helmet,head,torso,hair,hips,neck};
  return g;
}

export function animatePerson(mesh, t, speed01=0.5, riding=false){
  const u=mesh.userData; if(!u.legL) return;
  if(riding){
    u.legL.rotation.x=-1.25; u.legR.rotation.x=-1.25;
    u.armL.rotation.x=-0.85; u.armR.rotation.x=-0.85;
    if(u.head) u.head.rotation.x=0.08;
    return;
  }
  const sw = Math.sin(t*9)*0.65*speed01;
  u.legL.rotation.x=sw; u.legR.rotation.x=-sw;
  u.armL.rotation.x=-sw*0.8; u.armR.rotation.x=sw*0.8;
  // respiração/balanço sutil p/ não parecer boneco rígido
  if(u.torso){ u.torso.scale.y = 1 + Math.sin(t*2.2)*0.012; u.torso.rotation.y = Math.sin(t*9)*0.03*speed01; }
  if(u.head){ u.head.rotation.x = Math.sin(t*9)*0.04*speed01; u.head.rotation.y = Math.sin(t*1.7)*0.06; }
}
