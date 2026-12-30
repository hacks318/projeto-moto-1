// PROJETO MOTO 1 — núcleo do jogo: jogador, física, polícia, missões, empregos, economia, eventos e loop
import * as THREE from '../vendor/three.module.js';
import { GameState, clamp, rand, pick, lerp, slotKey } from './state.js';
import { AudioEngine } from './audio.js';
import { createWorld, collideCircle } from './world.js';
import { makeVehicleMesh, makePerson, animatePerson, loadGLBModel, GLB_VEHICLES } from './models.js';
import { createVehicle, drivePhysics, forwardOf, angleDiff, angleNorm, angleLerp, TrafficSystem, PedSystem, knockFall } from './entities.js';
import { VEHICLES, POIS, JOBS, STORY, FOODS, OUTFITS, PROPERTIES, DISTRICTS, RACE_CPS, ACHIEVEMENTS, NEWS_TEMPLATES, FURNITURE_CATALOG, FURN_SLOTS, DRAG_START, DRAG_END, MX_CPS, STUNT_ZONE, RADARS, BUSINESSES_DEF, DAILY_CHALLENGES, fmtBRL, HIGHWAY, WORLD } from './data.js';
import * as UI from './ui.js';
const notify = UI.notify;

const $=id=>document.getElementById(id);
const state=new GameState(localStorage.getItem('projetoMoto1Slot')||'slot1');
const hadSave=state.load();
const S=state.s;
// defaults novos (secoes futuras) sem quebrar saves antigos
S.settings.gearMode = S.settings.gearMode==='manual' ? 'manual' : 'auto';
if(S.settings.traction === undefined) S.settings.traction = true;
if(S.settings.creative === undefined) S.settings.creative = false;
if(S.settings.wallpaper === undefined) S.settings.wallpaper = 'padrao';
if(S.hygiene === undefined) S.hygiene = 90;
S.work = S.work || {jobId:null, status:'idle', shiftMin:0, earnedToday:0, gigsDone:0, rating:5, history:[], offer:null, lastDay:S.day};
S.license = S.license || {level:0, points:0};
S.daily = S.daily || {day:0, done:{}};
S.calls = S.calls || []; S.photos = S.photos || []; S.collectibles = S.collectibles || [];
S.businesses = S.businesses || {}; S.friendships = S.friendships || {};
S.furniture = S.furniture || []; S.ownedOutfits = S.ownedOutfits || {};
S.accessories = S.accessories || {glasses:false, cap:0, gloves:0};
if(S.fridgeDay === undefined) S.fridgeDay = 0;
if(S.stoveAt === undefined) S.stoveAt = -9999;

const renderer=new THREE.WebGLRenderer({antialias:true, preserveDrawingBuffer:true});
renderer.setSize(innerWidth,innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=S.settings.quality!=='baixa';
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.05;
$('gameCanvas').appendChild(renderer.domElement);

const world=createWorld(renderer);
const {scene,camera}=world;
// Fase 1: qualidade Baixo/Medio/Alto com diferenca real (sombra, pixelRatio, luzes de poste)
function applyQuality(v){
  S.settings.quality=v;
  const sun=world.sun;
  if(v==='baixa'){
    renderer.shadowMap.enabled=false;
    renderer.setPixelRatio(1);
    world.setLampPool(0);
  } else {
    renderer.shadowMap.enabled=true;
    const s=v==='media'?1024:2048;
    if(sun.shadow.mapSize.x!==s){ sun.shadow.mapSize.set(s,s); if(sun.shadow.map){ sun.shadow.map.dispose(); sun.shadow.map=null; } }
    renderer.setPixelRatio(v==='media'?Math.min(devicePixelRatio,1.5):Math.min(devicePixelRatio,2));
    world.setLampPool(v==='media'?4:8);
  }
  scene.traverse(o=>{ if(o.material) o.material.needsUpdate=true; });
}
applyQuality(S.settings.quality||'alta');
scene.traverse(o=>{ const m=o.material; if(m && 'envMapIntensity' in m) m.envMapIntensity=0.45; }); // Fase 1: ambiente suave no mundo procedural (GLB usa 0.65 no loader)
const audio=new AudioEngine();

// ---------- jogador ----------
const outfitDef=()=>OUTFITS.find(o=>o.id===S.outfit)||OUTFITS[0];
const playerMesh=makePerson({skin:outfitDef().skin,shirt:outfitDef().shirt,pants:outfitDef().pants,shoes:outfitDef().shoes,helmet:outfitDef().helmet});
playerMesh.traverse(o=>{ if(o.isMesh) o.material=o.material.clone(); });
playerMesh.position.set(S.pos.x,0,S.pos.z);
scene.add(playerMesh);
function applyOutfit(){
  const o=outfitDef(), u=playerMesh.userData;
  const paint=(root,color)=>{ if(!root) return; root.traverse?.(n=>{ if(n.isMesh&&n.material?.color) n.material.color.set(color); }); if(root.isMesh&&root.material?.color) root.material.color.set(color); };
  paint(u.torso,o.shirt);
  paint(u.armL,o.shirt); paint(u.armR,o.shirt);
  paint(u.legL,o.pants); paint(u.legR,o.pants);
  if(u.head?.material?.color) u.head.material.color.set(S.character?.skin ?? o.skin);
  // sapatos (filhos nomeados das pernas)
  playerMesh.traverse(c=>{ if(c.isMesh && c.name==='shoe') c.material.color.set(o.shoes); });
  if(u.helmet){ u.helmet.children.forEach((c,i)=>{ if(i===0&&c.material?.color) c.material.color.set(o.helmet); }); }
}
// cabelos alternativos da criacao de personagem (secao 1)
const hairLongMesh=new THREE.Mesh(new THREE.BoxGeometry(0.34,0.62,0.09), new THREE.MeshStandardMaterial({color:0x3e2723,roughness:0.9}));
hairLongMesh.position.set(0,1.42,-0.17); hairLongMesh.castShadow=true; hairLongMesh.visible=false; playerMesh.add(hairLongMesh);
const hairMohawkMesh=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.28,0.36), new THREE.MeshStandardMaterial({color:0x3e2723,roughness:0.9}));
hairMohawkMesh.position.set(0,1.95,0); hairMohawkMesh.castShadow=true; hairMohawkMesh.visible=false; playerMesh.add(hairMohawkMesh);
function applyCharacter(c){
  c = c || S.character || {skin:0xf2c79b, hair:0x3e2723, style:'curto'};
  const u=playerMesh.userData;
  if(u.head) u.head.material.color.set(c.skin);
  if(u.hair){ u.hair.material.color.set(c.hair); }
  hairLongMesh.material.color.set(c.hair);
  hairMohawkMesh.material.color.set(c.hair);
  const st=c.style||'curto';
  if(u.hair) u.hair.visible = (st==='curto');
  hairLongMesh.visible = (st==='longo');
  hairMohawkMesh.visible = (st==='moicano');
}
applyOutfit();
applyCharacter();
applyAccessories();

const player={ pos:playerMesh.position, heading:S.heading||0, speedKmh:0, inVehicle:false, walkPhase:0, moving:0 };
let playerEnt=null; // veículo atual
let camYaw=player.heading+Math.PI, camPitch=0.42, camDist=9, camDistMode=0;
let camMode='third'; // third | handlebar | interior | photo
let shiftQueued=0, wasFallen=false;
let playing=false, paused=false;
let elapsed=0;

// ---------- veículos do mundo ----------
const traffic=new TrafficSystem(scene,world);
traffic.spawnInitial(34);
const peds=new PedSystem(scene); peds.spawnInitial(46);
// personagens 3D do Sketchfab (CC Attribution) parados em pontos movimentados da cidade
const sketchfabPeople=[];
function dressRealPerson(m){
  // roupa simples sobre o modelo realista (camiseta + calça) p/ não ficar nu na rua
  const shirt=new THREE.Mesh(new THREE.CylinderGeometry(0.24,0.20,0.55,14), new THREE.MeshStandardMaterial({color:pick([0x2196f3,0xe53935,0x43a047,0xfb8c00,0x5e35b1]),roughness:0.85}));
  shirt.position.set(0,1.22,0); shirt.scale.set(1.15,1,0.72); shirt.castShadow=true; m.add(shirt);
  const pants=new THREE.Mesh(new THREE.CylinderGeometry(0.21,0.17,0.55,14), new THREE.MeshStandardMaterial({color:0x263238,roughness:0.9}));
  pants.position.set(0,0.72,0); pants.scale.set(1.1,1,0.75); pants.castShadow=true; m.add(pants);
  return m;
}
(async()=>{ try{
  const spots=[[64,-366],[-54,-126],[8,126],[-64,138],[250,-54],[366,66],[-34,644],[254,314],[134,-54],[-250,-126],[58,374],[-486,-246]];
  for(let i=0;i<spots.length;i++){
    // personagens Sketchfab parados nas calçadas: os dois leves (11-13 KB). O real-394c10 (24 MB)
    // foi trocado pelo f035ea (ja baixado e ate entao sem uso) — mesma funcao, fracao do peso.
    const url=i%3===0? 'assets/sketchfab/models/personagem-ef743f/scene.gltf' : 'assets/sketchfab/models/personagem-f035ea/scene.gltf';
    const m=await loadGLBModel(url,1.75,1.75);
    m.position.set(spots[i][0],0,spots[i][1]); m.rotation.y=rand(0,Math.PI*2);
    m.userData.baseRot=m.rotation.y;
    m.traverse(o=>{ if(o.isMesh) o.castShadow=true; });
    scene.add(m); sketchfabPeople.push(m);
  }
}catch(e){} })();
const ownedEnts=[], parkedEnts=[], policeEnts=[], tempEnts=[];
function cloneMats(mesh){ mesh.traverse(o=>{ if(o.isMesh) o.material=o.material.clone(); }); }
function attachDriver(ent){
  if(!ent.spec.type.startsWith('moto') && ent.model!=='scooter') return;
  const skins=[0xf2c79b,0xc68863,0x8d5524];
  const d=makePerson({skin:pick(skins),shirt:pick([0xe53935,0xfb8c00,0x43a047,0x5e35b1,0x00acc1]),pants:0x263238,shoes:0x212121,helmet:ent.color});
  d.position.set(0,0.42,-0.15); d.rotation.y=0;
  animatePerson(d,0,0,true);
  ent.mesh.add(d); ent.driverMesh=d;
}
traffic.vehicles.forEach(attachDriver);
traffic.vehicles.forEach(e=>applyGLBModel(e)); // tráfego também roda com modelos Sketchfab
// veículos do jogador (salvos)
S.vehicles.forEach(v=>{
  const e=createVehicle(scene,v.model,{id:v.id,color:v.color,x:v.x,z:v.z,heading:v.heading,fuel:v.fuel,damage:v.damage,upgrades:v.upgrades,owned:true,driver:'parked',plate:v.plate,oil:v.oil??100,brakeWear:v.brakeWear??100,tireFlat:!!v.tireFlat,exhaustLvl:v.exhaustLvl||0,suspLvl:v.suspLvl||0,neon:v.neon||0,decal:v.decal||0,dirt:v.dirt||0,rimColor:v.rimColor||0,km:v.km||0});
  cloneMats(e.mesh); ownedEnts.push(e); attachDriver(e); e.driverMesh.visible=false;
  e.kmAccum=v.km||0;
  applyVehicleCosmetics(e);
  applyGLBModel(e);
});
// estacionados roubáveis / cenário
{
  const spots=[[-108,60],[108,-180],[-300,108],[180,300],[-180,-300],[360,108],[-60,480],[480,-180],[-420,180],[240,-420],[-492,-60],[60,-420]];
  spots.forEach(([x,z],i)=>{
    const model=pick(['carro_popular','moto_popular','caminhonete','scooter','carro_sedan','moto_harley','moto_classica','carro_coupe','carro_muscle','carro_esporte']);
    const e=createVehicle(scene,model,{x:x+rand(-4,4),z:z+rand(-3,3),heading:pick([0,Math.PI/2,Math.PI,-Math.PI/2]),driver:'parked'});
    cloneMats(e.mesh); attachDriver(e); if(e.driverMesh) e.driverMesh.visible=false;
    parkedEnts.push(e);
  });
}
parkedEnts.forEach(e=>applyGLBModel(e));
// polícia patrulha
function spawnPolice(x,z,heading){
  const e=createVehicle(scene,'viatura',{x,z,heading,driver:'police',ai:{cruise:rand(14,18)}});
  cloneMats(e.mesh);
  const bars=[]; e.mesh.traverse(o=>{ if(o.name==='lightbarR'||o.name==='lightbarB') bars.push(o.material); });
  e.lightbars=bars; policeEnts.push(e); return e;
}
for(let i=0;i<4;i++){ const p=pick(POIS); spawnPolice(p.x+rand(-30,30),p.z+rand(-30,30),pick([0,Math.PI/2,Math.PI,-Math.PI/2])); }

function allVehs(){
  const list=[...ownedEnts,...parkedEnts,...policeEnts,...tempEnts,...traffic.vehicles];
  if(playerEnt && !list.includes(playerEnt)) list.push(playerEnt);
  return [...new Set(list)];
}
function syncOwned(){
  ownedEnts.forEach(e=>{
    const rec=S.vehicles.find(v=>v.id===e.id); if(!rec) return;
    rec.x=e.mesh.position.x; rec.z=e.mesh.position.z; rec.heading=e.heading; rec.fuel=e.fuel; rec.damage=e.damage; rec.color=e.color; rec.upgrades=e.upgrades;
    rec.oil=e.oil??100; rec.brakeWear=e.brakeWear??100; rec.tireFlat=!!e.tireFlat; rec.km=e.kmAccum||rec.km||0; rec.plate=e.plate||rec.plate;
    rec.exhaustLvl=e.exhaustLvl||0; rec.suspLvl=e.suspLvl||0; rec.neon=e.neon||0; rec.decal=e.decal||0; rec.dirt=e.dirt||0; rec.rimColor=e.rimColor||0;
  });
  S.pos={x:player.pos.x,z:player.pos.z}; S.heading=player.heading;
}

// ---------- distância / utilidades de mapa ----------
function nearestRoadPoint(x,z){
  const snap=v=>{ let b=v,bd=1e9; for(let a=-540;a<=540;a+=120){ const d=Math.abs(a-v); if(d<bd){bd=d;b=a;} } return b; };
  return {x:snap(x),z:snap(z)};
}
function randomDest(from,minKm=0.28){
  for(let i=0;i<40;i++){
    const ix=pick([-480,-360,-240,-120,0,120,240,360,480]), iz=pick([-480,-360,-240,-120,0,120,240,360,480]);
    const p={x:ix+pick([-16,16]), z:iz+pick([-16,16])};
    if(Math.hypot(p.x-from.x,p.z-from.z)>=minKm*1000) return p;
  }
  return {x:-from.x*0.7,z:-from.z*0.7};
}
function districtAt(pos){
  const d=DISTRICTS.filter(d=>d.r<300).sort((a,b)=>a.r-b.r).find(d=>Math.hypot(pos.x-d.x,pos.z-d.z)<d.r);
  return d?d.name:'Rodovias';
}

// ---------- notícias dinâmicas ----------
const newsItems=(S.news||[]).slice(0,14);
function pushNews(text){
  const t=`Dia ${S.day} · ${state.clock()}`;
  newsItems.unshift({t,text}); if(newsItems.length>16) newsItems.length=16;
  S.news=newsItems;
  S.messages.unshift({from:'Moto1 News',text,time:state.clock(),app:'noticias'});
  S.messages=S.messages.slice(0,50);
}
if(!newsItems.length) for(let i=0;i<5;i++) pushNews(pick(NEWS_TEMPLATES).replace('{bairro}',pick(DISTRICTS.filter(d=>d.r<300)).name));

// ---------- conquistas ----------
function checkAchievements(){
  const t=S.stats;
  const total=state.total();
  const test=(id,cond)=>{ if(cond && state.unlock(id,(aid)=>{ const a=ACHIEVEMENTS.find(x=>x.id===aid); notify(`🏆 Conquista: <b>${a.name}</b> — ${a.desc}`,'gold'); audio.cash(); S.xp+=30; })){} };
  test('firstjob',S.jobDone&&Object.values(S.jobDone).reduce((a,b)=>a+b,0)>=1);
  test('rich10k',total>=10000);
  test('firstbuy',ownedEnts.length>=2);
  test('story1',S.storyIndex>=STORY.length);
  test('km50',t.kmDriven>=50);
  test('house',Object.keys(S.ownedHouses||{}).length+Object.keys(S.rentedHouses||{}).length>=1);
  test('level5',S.level>=5);
  test('race1',t.racesWon>=1);
  test('clean',(t.jobsNoFine||0)>=10);
  test('owner5',ownedEnts.length>=5);
  test('fast',t.topSpeed>=250);
}

// ---------- procurado / infrações ----------
const infCoold={};
function recalcStars(){
  const pts=S.wantedPoints||0;
  S.wanted = pts<=0?0:clamp(Math.ceil(pts/3),1,5);
}
function addInfraction(kind,label,points,fine){
  if(S.settings.creative) return; // modo criativo: sem multas/procurado
  const now=elapsed;
  if(infCoold[kind] && now-infCoold[kind]<9) return;
  infCoold[kind]=now;
  S.wantedPoints=(S.wantedPoints||0)+points;
  const old=S.wanted||0; recalcStars();
  let fineObj=null;
  if(fine>0){ fineObj=state.addFine(label,fine); }
  if(S.wanted>old){ notify(`🚔 <b>Nível de procurado aumentou!</b> ${'★'.repeat(S.wanted)} (${label})`,'bad'); audio.setSiren(true,0.07); }
  else notify(`🧾 Multa registrada: <b>${label}</b>${fine?` — ${fmtBRL(fine)} (pague pelo celular › Multas)`:'<br>A polícia está de olho em você...'}`,'bad');
  if(points>=3) pushNews(`${label} em ${districtAt(player.pos)}. Polícia mobilizada.`);
  UI.updateHUD();
}
let speedTimer=0, lastInterKey='', bustProgress=0, unseenTimer=0, escapeChecked=false;
function detectInfractions(dt){
  if(!playerEnt) { speedTimer=0; return; }
  const kmh=Math.abs(playerEnt.speed)*3.6;
  const limit=world.speedLimitAt(player.pos.x,player.pos.z);
  const policeNear=policeEnts.some(p=>Math.hypot(p.mesh.position.x-player.pos.x,p.mesh.position.z-player.pos.z)<230);
  if(kmh>limit+22 && policeNear){
    speedTimer+=dt;
    if(speedTimer>1.6){ addInfraction('speed_'+Math.floor(kmh/20),`Excesso de velocidade (${Math.round(kmh)} km/h, limite ${limit})`, kmh>limit+55?2:1, kmh>limit+55?420:220); speedTimer=-4; }
  } else speedTimer=Math.max(0,speedTimer-dt);
  // radares fixos: autuação na hora (seção 10)
  for(const r of RADARS||[]){
    const d=Math.hypot(player.pos.x-r.x,player.pos.z-r.z);
    if(d<16 && kmh>r.limit+8){
      const key='radar_'+Math.round(r.x)+','+Math.round(r.z);
      if(!infCoold[key]||elapsed-infCoold[key]>14){ addInfraction(key,`Radar: ${Math.round(kmh)} km/h (limite ${r.limit})`,1,validatedFine(kmh>r.limit+35?380:180)); const lb=playerEnt.mesh.getObjectByName('radarFlash'); }
      break;
    }
  }
  // sinal vermelho ao cruzar centro da interseção
  const inter=world.nearestIntersection(player.pos.x,player.pos.z);
  const key=inter.x+','+inter.z;
  const dInter=Math.hypot(player.pos.x-inter.x,player.pos.z-inter.z);
  if(dInter<7 && Math.abs(playerEnt.speed)>4){
    if(lastInterKey!==key){
      lastInterKey=key;
      const axisVertical=Math.abs(Math.sin(playerEnt.heading))<Math.abs(Math.cos(playerEnt.heading));
      const st=world.lightState(axisVertical?'ns':'ew', elapsed);
      // aplica só em interseções sinalizadas (grade com semáforos)
      const signaled = Math.abs(inter.x)<=360&&Math.abs(inter.z)<=360&&(((inter.x/120)+(inter.z/120))%2===0);
      if(signaled && st==='red') addInfraction('red_'+key,'Avançou o sinal vermelho',1,validatedFine(190));
    }
  }
  if(dInter>25) lastInterKey='';
}
function validatedFine(v){ return v; }

// ---------- efeitos (fumaça etc.) ----------
function addSmoke(ent){
  const g=new THREE.Group();
  const m=new THREE.MeshStandardMaterial({color:0x555555,transparent:true,opacity:0.55,roughness:1});
  for(let i=0;i<4;i++){ const s=new THREE.Mesh(new THREE.SphereGeometry(0.5,7,6),m); s.position.set(rand(-0.4,0.4),1.6+i*0.7,rand(-0.4,0.4)); g.add(s); }
  ent.mesh.add(g); ent.smoke=g; return g;
}
function updateEffects(dt){
  allVehs().forEach(e=>{
    if(e.damage>=55 && !e.smoke && e!==playerEnt) addSmoke(e);
    if(e.smoke){
      e.smoke.children.forEach((s,i)=>{ s.position.y+=dt*(0.8+i*0.2); const sc=1+Math.sin(elapsed*3+i)*0.15; s.scale.set(sc,sc,sc); if(s.position.y>4.2) s.position.y=1.6; });
      e.smoke.visible=e.damage>=45;
    }
    if(e.lightbars?.length){
      const ph=Math.floor(elapsed*6)%2;
      e.lightbars.forEach((m,i)=>{ m.emissiveIntensity=((i+ph)%2===0)?3:0.15; });
    }
    if(e.spec.type==='heli'){
      const spinning = (e===playerEnt && e.fuel>0) || Math.abs(e.speed)>0.5;
      const sp = spinning? 26 : 3;
      if(e.mesh.userData.rotorTop) e.mesh.userData.rotorTop.rotation.y += dt*sp;
      if(e.mesh.userData.tailRotor) e.mesh.userData.tailRotor.rotation.x += dt*sp*1.4;
    }
  });
}

// ---------- entrada ----------
const keys={};
let touch={accel:false,brake:false,interact:false};
let touchJoyVec={x:0,y:0};
addEventListener('keydown',e=>{
  audio.init(S.settings.volume);
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space','Tab'].includes(e.code)) e.preventDefault();
  if(e.target.matches('input,select,textarea')) return;
  keys[e.code]=true;
  if(e.repeat) return;
  if(e.code==='KeyE'||e.code==='KeyF') doInteract();
  if(e.code==='KeyH'&&playerEnt){ audio.honk(); scareNearbyPeds(8); }
  if(e.code==='KeyP'){ UI.togglePhone(); if(UI.phoneOpen()){ UI.closeMap(); UI.hidePanel(); } }
  if(e.code==='KeyM'){ UI.mapOpen()?UI.closeMap():UI.openMap(); }
  if(e.code==='KeyC'){ camDistMode=(camDistMode+1)%3; camDist=[9,15,5][camDistMode]; notify('🎥 Câmera: '+['normal','longe','perto'][camDistMode]); }
  if(e.code==='KeyV'){ cycleCamera(); }
  if(e.code==='Period'&&playerEnt){ if(S.settings.gearMode==='manual') shiftQueued=1; else notify('⚙️ Marchas no modo AUTOMÁTICO. Mude em Ajustes › Marchas (manual usa . e ,).'); }
  if(e.code==='Comma'&&playerEnt){ if(S.settings.gearMode==='manual') shiftQueued=-1; }
  if(e.code==='KeyT'&&playerEnt){ S.settings.traction = S.settings.traction===false; notify('🛞 Controle de tração '+(S.settings.traction?'LIGADO':'DESLIGADO')); state.save(); }
  if(e.code==='KeyL'&&playerEnt){ toggleHeadlight(); }
  if(e.code==='KeyR'&&playerEnt){ cycleRadio(); }
  if(e.code==='Escape'){
    if(UI.dialogOpen()&&!UI.panelOpen()){ UI.hideDialog(); }
    else if(UI.mapOpen()) UI.closeMap();
    else if(UI.phoneOpen()) UI.closePhone();
    else if(UI.panelOpen()) UI.hidePanel();
    else if(!$('helpOverlay').classList.contains('hidden')) $('helpOverlay').classList.add('hidden');
    else if(playing&&!$('startScreen').offsetParent!==null) togglePause();
  }
});
addEventListener('keyup',e=>{ keys[e.code]=false; });
function togglePause(force){
  paused = force!==undefined? force : !paused;
  $('pauseOverlay').classList.toggle('hidden',!paused);
}
function overlaysBlocked(){ return !playing||paused||UI.phoneOpen()||UI.mapOpen()||UI.panelOpen()||UI.dialogOpen(); }

// câmera com mouse
let dragging=false,lastMX=0,lastMY=0;
renderer.domElement.addEventListener('pointerdown',e=>{ audio.init(S.settings.volume); dragging=true; lastMX=e.clientX; lastMY=e.clientY; renderer.domElement.setPointerCapture(e.pointerId); });
renderer.domElement.addEventListener('pointermove',e=>{
  if(!dragging) return;
  const dx=e.clientX-lastMX, dy=e.clientY-lastMY; lastMX=e.clientX; lastMY=e.clientY;
  camYaw-=dx*0.005; camPitch=clamp(camPitch+dy*0.004,0.08,1.25);
});
renderer.domElement.addEventListener('pointerup',()=>dragging=false);
renderer.domElement.addEventListener('wheel',e=>{ camDist=clamp(camDist+(e.deltaY>0?1.5:-1.5),4,26); },{passive:true});
renderer.domElement.addEventListener('contextmenu',e=>e.preventDefault());

function cycleRadio(){
  const st=['pop','rock','sertanejo','jazz','noticias'];
  const i=(st.indexOf(S.settings.radio)+1)%st.length; S.settings.radio=st[i];
  notify('📻 Rádio: '+({pop:'Pop Hits',rock:'Rock & Motor',sertanejo:'Sertanejo',jazz:'Jazz Night',noticias:'Moto1 Notícias'})[st[i]]);
}
let headlight=null, lightsOn=false;
function toggleHeadlight(){
  lightsOn=!lightsOn;
  if(lightsOn && playerEnt && !headlight){
    headlight=new THREE.SpotLight(0xfff2b0, 3, 60, 0.5, 0.5, 1.2);
    scene.add(headlight); scene.add(headlight.target);
  }
  notify(lightsOn?'💡 Faróis ligados (L)':'💡 Faróis desligados');
}
function scareNearbyPeds(r=15){ peds.scare(player.pos,r); }

// ---------- entrar / sair de veículo ----------
let insideHouse=null;
let playerPose=null; // animação curta de subir/descer do veículo
function updatePlayerPose(dt){
  if(!playerPose) return;
  playerPose.t += dt;
  const k = clamp(playerPose.t/playerPose.dur,0,1);
  const ease = 1-Math.pow(1-k,3);
  // entrada mira o veículo atual; saída mira a posição lógica já definida ao descer,
  // nunca volta para o veículo anterior
  const target = playerPose.mode==='enter' && playerEnt
    ? new THREE.Vector3(playerEnt.mesh.position.x, playerEnt.mesh.position.y+(playerEnt.spec.type==='moto'?0.45:0.55), playerEnt.mesh.position.z)
    : new THREE.Vector3(player.pos.x, 0, player.pos.z);
  playerMesh.position.lerpVectors(playerPose.from, target, ease);
  playerMesh.position.y += Math.sin(k*Math.PI)*0.35;
  // a pose é só visual: no destino, sincroniza mesh e posição lógica
  if(k>=1){
    playerMesh.position.copy(target);
    if(playerPose.mode==='exit' && !playerEnt){ player.pos.x=target.x; player.pos.z=target.z; }
    if(playerPose.mode==='enter' && playerEnt){ player.pos.set(playerEnt.mesh.position.x,0,playerEnt.mesh.position.z); }
    playerPose=null;
  }
}
function enterVehicle(e){
  const wasTraffic = e.driver==='traffic';
  const isPolice = e.spec.police;
  if(e.driver==='police' && !questVehicleIs(e)){
    notify('🚔 Viatura ocupada pela PM em patrulha! Entre pelo trabalho de Policial (Delegacia) ou fuja — roubar viatura assim não vai rolar.','bad');
    return;
  }
  if(wasTraffic){
    traffic.vehicles=traffic.vehicles.filter(v=>v!==e);
    // motorista foge
    const d=makePerson({shirt:0x90a4ae,pants:0x263238});
    d.position.copy(e.mesh.position); scene.add(d);
    peds.peds.push({mesh:d,pos:d.position,heading:rand(0,6),speed:0,walkPhase:0,state:'flee',fleeT:4,fleeFrom:{x:player.pos.x,z:player.pos.z},home:{x:d.position.x,z:d.position.z},target:null,name:'Motorista'});
    addInfraction('theft_'+e.id,'Roubo de veículo',3,0);
    notify('🚗 Você pegou o carro com o motorista dentro! A polícia foi avisada.','bad');
    e.steal=true;
  }
  if(e.driverMesh) e.driverMesh.visible=false;
  e.driver='player';
  { const f=forwardOf(e.heading); e.vel={x:f.x*(e.speed||0), z:f.z*(e.speed||0)}; }
  playerEnt=e; player.inVehicle=true;
  playerPose = {t:0, dur:0.45, from:new THREE.Vector3(player.pos.x,0,player.pos.z), mode:'enter'};
  if(e.fuel<=0) notify('⛽ Sem combustível! Chame o guincho pelo celular (Emergência) ou empurre até um posto.','bad');
  UI.updateHUD();
}
function exitVehicle(){
  if(!playerEnt) return;
  playerPose=null; // cancela pose de entrada antiga antes de iniciar a de saída
  const e=playerEnt;
  const f=forwardOf(e.heading);
  player.pos.set(e.mesh.position.x+f.x*2.6*Math.cos(e.heading)-f.z*2.2,0,e.mesh.position.z+f.z*2.6*Math.cos(e.heading)*-1+f.x*2.2);
  // posição lateral simples:
  player.pos.set(e.mesh.position.x+Math.cos(e.heading)*2.4,0,e.mesh.position.z-Math.sin(e.heading)*2.4);
  player.heading=e.heading; e.speed=0; e.driver=e.owned?'parked':'parked';
  e.fallen=0; e.wheelie=0; e.stoppie=0; e.mesh.rotation.z=0; e.mesh.rotation.x=0; wasFallen=false;
  if(e.vel) e.vel={x:0,z:0};
  if(e.owned && e.driverMesh) e.driverMesh.visible=false;
  playerPose = {t:0, dur:0.35, from:new THREE.Vector3(e.mesh.position.x,e.mesh.position.y+0.5,e.mesh.position.z), mode:'exit', ent:e};
  playerEnt=null; player.inVehicle=false;
  audio.setEngine(0,false);
  UI.updateHUD();
}
function questVehicleIs(e){ return APP.quest && APP.quest.vehicle===e; }

// ---------- colisões ----------
const pairCool=new Map();
function handleCollisions(dt){
  const colliders=world.colliders;
  const inside = player.pos.x>850;
  const clampArea=p=>{
    if(p.x>880&&p.z>880){ p.x=clamp(p.x,889,911); p.z=clamp(p.z,885,907); }
    else { p.x=clamp(p.x,-820,820); p.z=clamp(p.z,-820,820); }
  };
  // jogador / veículo do jogador
  const body = playerEnt? playerEnt.mesh.position : player.pos;
  const radius = playerEnt? playerEnt.radius : 0.7;
  const prevSpeed = playerEnt? Math.abs(playerEnt.speed): onFootSpeed;
  const flyingHigh = playerEnt && playerEnt.spec.type==='heli' && playerEnt.mesh.position.y>7;
  const hitB = flyingHigh? false : (inside? collideCircle(world.interiorColliders||[], body, radius) : collideCircle(colliders, body, radius));
  clampArea(body);
  if(hitB){
    if(playerEnt){
      const impact=prevSpeed;
      if(impact>4){
        const dmg=clamp((impact-3)*2.2,2,30);
        damageVehicle(playerEnt,dmg);
        playerEnt.speed*=0.35;
        if(playerEnt.vel){ playerEnt.vel.x*=0.35; playerEnt.vel.z*=0.35; }
        if(impact>10 && !playerEnt.tireFlat){
          playerEnt.tireFlat=true;
          notify('🛞 <b>Pneu furou!</b> O veículo vai puxar para o lado — passe na oficina (pneu novo R$ 220).','bad');
        }
        if(playerEnt.spec.type==='moto' && impact>12) knockFall(playerEnt, Math.sin(playerEnt.heading)>=0?1:-1, 0);
        audio.crash(); shake=clamp(impact*0.02,0.1,0.6);
        const key='bldg'+Math.round(body.x/10)+','+Math.round(body.z/10);
        if(!pairCool.get(key)||elapsed-pairCool.get(key)>1.2){ pairCool.set(key,elapsed); notify('💥 Batida! Dano ao veículo. Oficina do Zé resolve.','bad'); }
      } else if(playerEnt.speed>1.2) playerEnt.speed*=0.6;
    }
  }
  // veículo x veículo (jogador envolvido)
  if(playerEnt){
    for(const o of allVehs()){
      if(o===playerEnt) continue;
      const dx=playerEnt.mesh.position.x-o.mesh.position.x, dz=playerEnt.mesh.position.z-o.mesh.position.z;
      const d=Math.hypot(dx,dz), min=playerEnt.radius+o.radius;
      if(d<min && d>0.001){
        const key='vv'+[playerEnt.id,o.id].sort().join('_');
        const impact=Math.abs(playerEnt.speed)+Math.abs(o.speed*0.5);
        const push=(min-d)/2+0.05;
        playerEnt.mesh.position.x+=dx/d*push; playerEnt.mesh.position.z+=dz/d*push;
        o.mesh.position.x-=dx/d*push; o.mesh.position.z-=dz/d*push;
        if(impact>2.5){
          const dmg=clamp(impact*1.6,2,26);
          damageVehicle(playerEnt,dmg*0.75); damageVehicle(o,dmg);
          if(!pairCool.get(key)||elapsed-pairCool.get(key)>2.5){
            pairCool.set(key,elapsed);
            if(o.driver==='police') notify('🚔 A viatura bateu em você na perseguição!','bad');
            else addInfraction('collision','Colisão com outro veículo', impact>9?2:1, impact>9?480:240);
            audio.crash(); shake=clamp(impact*0.015,0.08,0.5);
            peds.scare(player.pos,20);
            if(o.driver==='traffic') o.ai && (o.ai.cruise=Math.min(o.ai.cruise,7));
          }
          playerEnt.speed*=0.45;
          if(playerEnt.vel){ playerEnt.vel.x*=0.45; playerEnt.vel.z*=0.45; }
          if(playerEnt.spec.type==='moto' && impact>13) knockFall(playerEnt, Math.sin(playerEnt.heading)>=0?1:-1, 0);
        } else { playerEnt.speed*=0.92; if(playerEnt.vel){ playerEnt.vel.x*=0.92; playerEnt.vel.z*=0.92; } }
      }
    }
    // atropelamento
    if(Math.abs(playerEnt.speed)>2.5){
      for(const ped of peds.peds){
        if(ped.hitCd && elapsed-ped.hitCd<2.5) continue;
        const d=Math.hypot(ped.pos.x-player.pos.x,ped.pos.z-player.pos.z);
        if(d<1.9){
          ped.hitCd=elapsed; ped.state='flee'; ped.fleeT=3; ped.fleeFrom={x:player.pos.x,z:player.pos.z};
          const sev=clamp(Math.abs(playerEnt.speed)*3.6/18,0.4,2.2);
          const dmgHP=Math.round(clamp((Math.abs(playerEnt.speed)*3.6-18)*0.5,4,38));
          S.health=clamp(S.health-dmgHP,1,100);
          addInfraction('pedhit','Atropelou um pedestre!', 4, 900);
          notify(`🚑 Você atropelou <b>${ped.name}</b>! Socorra levando ao hospital ou chame o SAMU.`,'bad');
          pushNews(`Atropelamento na ${districtAt(player.pos)} — vítima socorrida.`);
          audio.crash(); shake=0.4;
          playerEnt.speed*=0.55;
          if(playerEnt.vel){ playerEnt.vel.x*=0.55; playerEnt.vel.z*=0.55; }
          if(S.health<=25) notify('❤️ Sua saúde está crítica! Vá ao Hospital Municipal.','bad');
        }
      }
    }
  } else {
    // trânsito encosta no jogador a pé: empurra
    for(const o of allVehs()){
      const d=Math.hypot(o.mesh.position.x-player.pos.x,o.mesh.position.z-player.pos.z);
      if(d<o.radius+0.8 && d>0.01){
        const dx=player.pos.x-o.mesh.position.x, dz=player.pos.z-o.mesh.position.z;
        player.pos.x+=dx/d*0.25; player.pos.z+=dz/d*0.25;
        if(Math.abs(o.speed)>8){ S.health=clamp(S.health-12,1,100); notify('🚗 Você foi atingido por um veículo! Cuidado.','bad'); o.speed*=0.4; }
      }
    }
  }
}
function damageVehicle(e,dmg){
  e.damage=clamp(e.damage+dmg,0,130);
  if(e.damage>=100){ e.damage=100; if(e===playerEnt) notify('🔧 Veículo destruído! Chame o mecânico pelo celular › Emergência.','bad'); }
  if(e.damage>=55 && !e.smoke) addSmoke(e);
}

// ---------- polícia ----------
function updatePolice(dt){
  // patrulha / perseguição
  let nearCount=0;
  for(const p of policeEnts){
    const pp=p.mesh.position;
    const dPlayer=Math.hypot(pp.x-player.pos.x,pp.z-player.pos.z);
    const pursuing = S.wanted>0 && (playerEnt? true : dPlayer<350);
    let target=null, desiredSpeed=p.ai.cruise||15, throttle=1, brake=0;
    if(pursuing && dPlayer<520){
      nearCount++;
      const lead=playerEnt? forwardOf(playerEnt.heading):forwardOf(player.heading);
      const leadSp=playerEnt? playerEnt.speed:0;
      const aim={x:player.pos.x+lead.x*leadSp*0.35, z:player.pos.z+lead.z*leadSp*0.35};
      // tenta ficar ao lado/frente para bloquear
      if(dPlayer<26 && Math.abs(playerEnt?.speed||0)>6){
        target={x:player.pos.x+lead.x*10-Math.cos(playerEnt.heading)*6, z:player.pos.z+lead.z*10+Math.sin(playerEnt.heading)*6};
      } else target=aim;
      desiredSpeed = p.spec.top/3.6*0.94;
    } else {
      // patrulha: segue para próxima interseção
      const f=forwardOf(p.heading);
      const vertical=Math.abs(f.z)>Math.abs(f.x);
      const inter=world.nearestAhead?null:null;
      // próximo cruzamento à frente
      let nx=pp.x, nz=pp.z;
      const roads=[-480,-360,-240,-120,0,120,240,360,480];
      const nxt=(v,s)=>{ const arr=s>0?roads:[...roads].reverse(); return arr.find(r=>s>0? r>v+8 : r<v-8) ?? (s>0?560:-560); };
      if(vertical) nz=nxt(pp.z,Math.sign(f.z)||1); else nx=nxt(pp.x,Math.sign(f.x)||1);
      target={x:nx,z:nz};
      if(Math.hypot(target.x-pp.x,target.z-pp.z)<12){
        p.heading=angleNorm(p.heading+pick([-Math.PI/2,0,0,Math.PI/2]));
      }
      desiredSpeed=p.ai.cruise||15;
    }
    // obstáculo: jogador muito perto à frente
    const f=forwardOf(p.heading);
    const relx=player.pos.x-pp.x, relz=player.pos.z-pp.z;
    const ahead=relx*f.x+relz*f.z, side=Math.abs(-relx*f.z+relz*f.x);
    if(ahead>0&&ahead<9&&side<3.4 && S.wanted>0){ brake=0.7; throttle=0.1; }
    const desired=Math.atan2(target.x-pp.x,target.z-pp.z);
    const diff=angleDiff(p.heading,desired);
    const steer=clamp(diff*1.7,-1,1);
    if(p.speed>desiredSpeed){ throttle=0.25; brake=Math.max(brake,0.3); }
    if(p.fuel<=0){ throttle=0; }
    drivePhysics(p,throttle,brake,steer,dt,{wet:isWet()});
    collideCircle(world.colliders,pp,p.radius);
    pp.x=clamp(pp.x,-592,592); pp.z=clamp(pp.z,-592,592);
  }
  // reforços quando procurado alto
  if(S.wanted>=2){
    const close=policeEnts.filter(p=>Math.hypot(p.mesh.position.x-player.pos.x,p.mesh.position.z-player.pos.z)<300).length;
    if(close<2 && Math.random()<dt*0.08){
      const a=rand(0,Math.PI*2), d=rand(180,260);
      spawnPolice(clamp(player.pos.x+Math.sin(a)*d,-560,560), clamp(player.pos.z+Math.cos(a)*d,-560,560), a+Math.PI);
      notify('🚔 Mais viaturas a caminho da ocorrência!','bad');
    }
  }
  // abordagem / captura
  $('bustWarn').classList.toggle('hidden', !(bustProgress>0.25));
  if(S.wanted>0){
    const canBust = (!playerEnt && nearCount>0) || (playerEnt && Math.abs(playerEnt.speed)<1.2);
    const closeCop = policeEnts.some(p=>Math.hypot(p.mesh.position.x-player.pos.x,p.mesh.position.z-player.pos.z)<17);
    if(canBust && closeCop){
      bustProgress+=dt*(0.55+S.wanted*0.14);
      unseenTimer=0;
      if(bustProgress>3.4){ caughtByPolice(); bustProgress=0; }
    } else {
      bustProgress=Math.max(0,bustProgress-dt*0.8);
      if(nearCount===0){
        unseenTimer+=dt;
        const needed=14+S.wanted*5;
        if(unseenTimer>needed){
          // perde 1 estrela por vez fora de vista
          S.wantedPoints=Math.max(0,(S.wantedPoints||0)-3);
          const old=S.wanted; recalcStars();
          unseenTimer=0;
          if(S.wanted<old){
            notify(`🕶️ Você despistou a polícia! Procurado: ${'★'.repeat(Math.max(0,S.wanted))}`,'good');
            if(old>=3 && !S.achievements['escape3']){ /* abaixo */ }
            if(S.wanted===0){
              state.unlock('escape3',()=>{ notify('🏆 Conquista: <b>Fugiu da PM!</b>','gold'); });
              S.reputation=clamp(S.reputation-4,0,100);
              pushNews('Suspeito despistou a polícia e fugiu pela cidade.');
            }
          }
        }
      } else unseenTimer=0;
    }
  } else { bustProgress=0; unseenTimer=0; }
  return nearCount;
}
function caughtByPolice(){
  const unpaid=state.unpaidFines(); const finesTotal=unpaid.reduce((a,f)=>a+f.amount,0);
  const penalty=Math.round(S.wanted*650 + finesTotal*0.5);
  const totalDue=finesTotal+penalty;
  if(state.spend(totalDue)){
    unpaid.forEach(f=>f.paid=true);
    notify(`🚔 <b>Preso!</b> Você pagou ${fmtBRL(totalDue)} de multas/penalidade e passou ${2+S.wanted}h na delegacia.`,'bad');
    S.reputation=clamp(S.reputation-10,0,100);
  } else {
    const short=totalDue-state.s.money; state.s.money=0;
    S.debt=(S.debt||0)+short;
    unpaid.forEach(f=>f.paid=true);
    notify(`🚔 <b>Preso!</b> Sem dinheiro para as multas (${fmtBRL(totalDue)}), a dívida foi para o banco. Passou ${3+S.wanted}h detido.`,'bad');
    S.reputation=clamp(S.reputation-14,0,100);
  }
  S.wanted=0; S.wantedPoints=0;
  if(playerEnt){ exitVehicle(); }
  const d=POIS.find(p=>p.id==='deleg1');
  player.pos.set(d.x-6,0,d.z+2); player.heading=Math.PI/2;
  advanceTimeMinutes((2+S.wanted)*60||120);
  S.energy=clamp(S.energy-25,5,100); S.hunger=clamp(S.hunger-20,5,100);
  pushNews('Suspeito detido pela PM e liberado após pagamento de multas.');
  audio.setSiren(false);
  state.save();
}
function isWet(){ return S.weather==='chuva'||S.weather==='tempestade'; }

// ---------- tempo / clima / necessidades ----------
let weatherLock=false, weatherTimer=rand(240,420);
function advanceTimeMinutes(min){
  let remaining=min;
  while(remaining>0){
    const untilMidnight=1440-S.timeMin;
    const step=Math.min(remaining,untilMidnight);
    S.timeMin+=step; remaining-=step;
    if(S.timeMin>=1440){
      S.timeMin-=1440; S.day++; processNewDay();
    }
  }
}
function processNewDay(){
  // juros poupança + empréstimos + aluguel
  let notes=[];
  if(S.bank>0){ const interest=Math.round(S.bank*0.01); S.bank+=interest; notes.push(`juros da poupança +${fmtBRL(interest)}`); }
  if(S.debt>0){ const j=Math.round(S.debt*0.08); S.debt+=j; notes.push(`juros do empréstimo ${fmtBRL(j)}`); }
  Object.keys(S.rentedHouses||{}).forEach(id=>{
    const prop=PROPERTIES.find(p=>p.id===id); if(!prop) return;
    if(state.spend(prop.rent)) notes.push(`aluguel ${prop.name} -${fmtBRL(prop.rent)}`);
    else if(S.bank>=prop.rent){ S.bank-=prop.rent; notes.push(`aluguel ${prop.name} -${fmtBRL(prop.rent)}`); }
    else { delete S.rentedHouses[id]; notes.push(`⚠ despejado de ${prop.name} por falta de pagamento`); notify(`🏠 Você foi despejado de <b>${prop.name}</b> por falta de pagamento do aluguel.`,'bad'); }
  });
  // financiamento de veiculos: parcela diaria; atraso = apreensao
  for(const rec of [...S.vehicles]){
    const fin=rec.fin; if(!fin||fin.left<=0) continue;
    if(S.money>=fin.per){ S.money-=fin.per; notes.push(`financiamento ${rec.plate} -${fmtBRL(fin.per)}`); }
    else if(S.bank>=fin.per){ S.bank-=fin.per; notes.push(`financiamento ${rec.plate} -${fmtBRL(fin.per)}`); }
    else {
      const ent=ownedEnts.find(x=>x.id===rec.id);
      if(ent){ if(playerEnt===ent) exitVehicle(); scene.remove(ent.mesh); ownedEnts.splice(ownedEnts.indexOf(ent),1); }
      S.vehicles=S.vehicles.filter(v=>v.id!==rec.id);
      notify(`🚗 Financiamento atrasado: o veículo <b>${rec.plate}</b> foi <b>apreendido</b> pelo banco.`,'bad');
      continue;
    }
    fin.left--;
    if(fin.left<=0){ delete rec.fin; notes.push(`financiamento de ${rec.plate} QUITADO 🎉`); }
  }
  // higiene afeta reputacao aos poucos (sem punir demais)
  if((S.hygiene??90)>60) S.reputation=clamp(S.reputation+1,0,100);
  else if((S.hygiene??90)<20){ S.reputation=clamp(S.reputation-2,0,100); notes.push('🧼 sua higiene está baixa — banho em casa ajuda'); }
  // contas do imovel proprio (condominio/apartamento pagam taxa maior)
  Object.keys(S.ownedHouses||{}).forEach(id=>{
    const prop=PROPERTIES.find(p=>p.id===id); if(!prop) return;
    const fee=(prop.kind==='Sobrado'||prop.kind==='Apartamento')?250:60;
    if(S.money>=fee) S.money-=fee;
    else if(S.bank>=fee) S.bank-=fee;
    else { S.debt=(S.debt||0)+fee; }
    notes.push(`contas ${prop.name} ${fmtBRL(fee)}`);
  });
  // desafios diários (seção 11): zera progresso do dia anterior
  S.daily=S.daily||{day:0,done:{},progress:{}};
  if(S.daily.day!==S.day){ S.daily={day:S.day,done:{},progress:{}}; }
  // negócios próprios (seção 8): lucro diário menos custos
  Object.entries(S.businesses||{}).forEach(([id,biz])=>{
    const def=BUSINESSES_DEF.find(b=>b.id===id); if(!def) return;
    const gross=Math.round(def.dailyBase*(0.8+Math.random()*0.5)*(1+(biz.employees||0)*0.35));
    const costs=Math.round(def.wageEach*(biz.employees||0)+def.upkeep);
    const profit=gross-costs;
    biz.lastProfit=profit; biz.totalProfit=(biz.totalProfit||0)+profit;
    S.money+=profit;
    notes.push(`${def.icon} ${def.name}: lucro ${fmtBRL(profit)} (receita ${fmtBRL(gross)}, custos ${fmtBRL(costs)})`);
  });
  S.daily.done=S.daily.done||{}; S.daily.progress=S.daily.progress||{};
  if(notes.length){ pushNews('Finanças: '+notes.join(' · ')+'.'); notify('☀️ Novo dia! '+notes.join(' · '),'money'); }
  S.lastDaily=S.day;
}

// ---------- interações (E) ----------
let currentInteract=null;
function poiNear(pos,r=15){
  let best=null,bd=1e9;
  POIS.forEach(p=>{ const d=Math.hypot(p.x-pos.x,p.z-pos.z); if(d<bd){bd=d;best=p;} });
  return bd<r? {poi:best,dist:bd}:null;
}
function propNear(pos,r=17){
  let best=null,bd=1e9;
  PROPERTIES.forEach(p=>{ const d=Math.hypot(p.x-pos.x,p.z-pos.z); if(d<bd){bd=d;best=p;} });
  return bd<r? {prop:best,dist:bd}:null;
}
function vehNear(pos,r=5.2){
  let best=null,bd=1e9;
  allVehs().forEach(e=>{ const d=Math.hypot(e.mesh.position.x-pos.x,e.mesh.position.z-pos.z); if(d<bd){bd=d;best=e;} });
  return bd<r? {veh:best,dist:bd}:null;
}
function updatePrompt(){
  currentInteract=null;
  if(overlaysBlocked()){ UI.setPrompt(null); return; }
  const inside = player.pos.x>850;
  if(inside){
    const zones=[
      {x:890.8,z:897,label:'🛏️ Dormir e salvar',fn:()=>sleepAtHouse()},
      {x:889.2,z:902.5,label:'👕 Guarda-roupa',fn:()=>panelWardrobe()},
      {x:911.2,z:895.6,label:'🧊 Geladeira',fn:()=>panelFridge()},
      {x:908.6,z:892.4,label:'🍳 Fogão — cozinhar',fn:()=>cookAtStove()},
      {x:910.6,z:906.6,label:'🚿 Chuveiro — higiene',fn:()=>showerUse()},
      {x:899,z:893.5,label:'📺 Assistir TV',fn:()=>tvWatch()},
    ];
    let best=null,bd=1e9;
    zones.forEach(z=>{ const d=Math.hypot(z.x-player.pos.x,z.z-player.pos.z); if(d<bd){bd=d;best=z;} });
    if(best && bd<3.8){ UI.setPrompt(`<b>E</b> ${best.label}`); currentInteract={fn:best.fn}; return; }
    UI.setPrompt('<b>E</b> Sair de casa');
    currentInteract={fn:()=>exitHouse()};
    return;
  }
  // ação de quest
  const qi=questInteract();
  if(qi){ UI.setPrompt(`<b>E</b> ${qi.label}`); currentInteract=qi; return; }
  if(playerEnt){
    // de dentro do veículo dá para usar posto/oficina/concessionária/garagem/banco/delegacia
    const pn2=poiNear(playerEnt?playerEnt.mesh.position:player.pos,17);
    if(pn2 && ['posto','oficina','lava','motos','garagem','delegacia','banco'].includes(pn2.poi.kind)){
      UI.setPrompt(`<b>E</b> ${pn2.poi.name} — ${pn2.poi.desc}`);
      currentInteract={fn:()=>openPoi(pn2.poi)};
      return;
    }
    if(Math.abs(playerEnt.speed)<1.5){
      UI.setPrompt('<b>E</b> Descer do veículo');
      currentInteract={fn:()=>exitVehicle()};
      return;
    }
    UI.setPrompt('🚦 Pare para descer do veículo');
    return;
  }
  const vn=vehNear(player.pos,5.2);
  if(vn){
    const e=vn.veh;
    if(e.driver==='traffic' && Math.abs(e.speed)>3) UI.setPrompt('🚗 Veículo em movimento — sinalize para parar ou aguarde parar no sinal');
    else if(e.owned) { UI.setPrompt(`<b>E</b> Pilotar ${e.spec.name}`); currentInteract={fn:()=>enterVehicle(e)}; }
    else if(e.driver==='traffic'){ UI.setPrompt(`<b>E</b> Pegar ${e.spec.name} (⚠ roubo!)`); currentInteract={fn:()=>enterVehicle(e)}; }
    else if(e.spec.police && e.driver==='police'){ UI.setPrompt(`<b>E</b> ${e.spec.name} da PM (ocupada)`); currentInteract={fn:()=>enterVehicle(e)}; }
    else { UI.setPrompt(`<b>E</b> Entrar em ${e.spec.name}`); currentInteract={fn:()=>enterVehicle(e)}; }
    return;
  }
  const pn=poiNear(player.pos,16);
  if(pn){
    UI.setPrompt(`<b>E</b> ${pn.poi.name} — ${pn.poi.desc}`);
    currentInteract={fn:()=>openPoi(pn.poi)};
    return;
  }
  const pr=propNear(player.pos,17);
  if(pr){
    const owned=S.ownedHouses[pr.prop.id]||S.rentedHouses[pr.prop.id];
    UI.setPrompt(`<b>E</b> ${pr.prop.name} ${owned?'(sua casa)':`— ${fmtBRL(pr.prop.price)}`}`);
    currentInteract={fn:()=>openProperty(pr.prop)};
    return;
  }
  UI.setPrompt(null);
}
function doInteract(){
  if(!playing||paused) return;
  audio.init(S.settings.volume);
  if(currentInteract?.fn){ currentInteract.fn(); return; }
  // tenta recalcular na hora (tecla antes do prompt)
  updatePrompt();
  currentInteract?.fn?.();
}
function snapCameraBehind(){
  const t=playerEnt?playerEnt.mesh.position:player.pos;
  const d=playerEnt?camDist*1.35:camDist;
  camera.position.set(t.x+Math.sin(camYaw)*Math.cos(camPitch)*d, Math.max(1.8,t.y+Math.sin(camPitch)*d+1.2), t.z+Math.cos(camYaw)*Math.cos(camPitch)*d);
  camera.lookAt(t.x,t.y+1.6,t.z);
}
function exitHouse(){
  if(!insideHouse) return;
  const prop=PROPERTIES.find(p=>p.id===insideHouse);
  if(prop){ player.pos.set(prop.x-4,0,prop.z+10); player.heading=0; camYaw=player.heading+Math.PI; }
  insideHouse=null;
  snapCameraBehind();
  notify('🚪 Você saiu de casa.');
}
function enterHouse(prop){
  insideHouse=prop.id;
  player.pos.set(910,0,900); player.heading=-Math.PI/2;
  camYaw=player.heading+Math.PI;
  snapCameraBehind();
  UI.hidePanel(); UI.closePhone();
  notify(`🏠 <b>${prop.name}</b> — sua casa. Use <b>E</b> na cama, guarda-roupa, geladeira, fogão, chuveiro e TV. Saia pela porta leste.`);
  state.save();
}
function absGameMin(){ return S.day*1440+S.timeMin; }
function sleepAtHouse(){
  const now=S.timeMin; let adv= now<7*60 ? 7*60-now : (1440-now)+7*60;
  advanceTimeMinutes(adv);
  S.energy=100; S.hunger=clamp(S.hunger-18,0,100); S.thirst=clamp(S.thirst-22,0,100); S.health=clamp(S.health+15,0,100); S.hygiene=clamp((S.hygiene??90)-10,0,100);
  notify('😴 Você dormiu e acordou às 7h renovado. Progresso salvo. Bom dia, Moto City!','good');
  state.save();
}
function panelWardrobe(){
  UI.showPanel('👕 Guarda-roupa',`
    <p>Roupas que você já tem são <b>grátis</b> para vestir:</p>
    ${OUTFITS.map(o=>{ const owned=!!S.ownedOutfits?.[o.id]||S.outfit===o.id;
      return row(`<span class="swatch" style="background:#${o.helmet.toString(16).padStart(6,'0')}"></span>${o.name} ${S.outfit===o.id?'✅ vestindo':owned?'':''}`, owned?'já é seu':fmtBRL(o.price),
      S.outfit===o.id?'':owned?`<button class="btn sm primary" data-act="outfit-wear" data-arg="${o.id}">Vestir</button>`:`<button class="btn sm" data-act="outfit-buy" data-arg="${o.id}">Comprar</button>`); }).join('')}
    <div class="sect">Acessórios</div>
    ${row('Óculos escuros', S.accessories.glasses?'em uso':'R$ 150', S.accessories.glasses?`<button class="btn sm" data-act="acc-glasses-off">Tirar</button>`:`<button class="btn sm" data-act="acc-glasses">Comprar</button>`)}
    ${row('Luvas de pilotagem','R$ 90 · várias cores',`<button class="btn sm" data-act="acc-gloves" data-arg="turn">Escolher cor</button>`)}
    ${row('Boné','R$ 120 · várias cores',`<button class="btn sm" data-act="acc-cap" data-arg="turn">Escolher cor</button>`)}
    <p class="hint">Estilo também muda a aparência no personagem (criação inicial).</p>`);
}
function panelFridge(){
  const freeToday = S.fridgeDay!==S.day;
  UI.showPanel('🧊 Geladeira',`
    <p>Higiene 🧼 ${Math.round(S.hygiene??90)}% · Fome 🍔 ${Math.round(S.hunger)}% · Sede 💧 ${Math.round(S.thirst)}%</p>
    ${row('Lanche da geladeira', freeToday?'grátis hoje (1x/dia)':'já pegou hoje — compre no mercado',`<button class="btn sm primary" data-act="fridge-snack" ${freeToday?'':'disabled'}>Pegar</button>`)}
    <div class="sect">Comprar pelo app do mercado</div>
    ${FOODS.map(f=>row(`${f.name} — <span class="price">${fmtBRL(f.price)}</span>`,`fome +${f.hunger} · sede +${f.thirst}`,`<button class="btn sm" data-act="food-buy" data-arg="${f.id}">Comprar</button>`)).join('')}`);
}
function cookAtStove(){
  if(absGameMin()-(S.stoveAt??-9999)<10){ notify('🍳 Você acabou de cozinhar. Coma primeiro!','bad'); return; }
  S.stoveAt=absGameMin();
  advanceTimeMinutes(15);
  S.hunger=clamp(S.hunger+45,0,100); S.energy=clamp(S.energy+10,0,100); S.hygiene=clamp((S.hygiene??90)-4,0,100);
  notify('🍳 Comida caseira pronta! Fome e energia recuperadas.','good'); audio.cash(); state.save();
}
function showerUse(){
  advanceTimeMinutes(10);
  S.hygiene=100; S.energy=clamp(S.energy+5,0,100);
  notify('🚿 Banho tomado! Higiene 100%. 🧼','good'); state.save();
}
function tvWatch(){
  const news=(APP.getNews?.()||[])[0];
  const dicas=['Moto City: o melhor horário p/ pegar a rodovia é de manhã cedo.','Dica: beba água antes de pegar estrada longa.','Tio Beto diz: pneu furado? Oficina do Zé resolve na hora.','Eventos de moto costumam rolar nos fins de semana. Fique de olho!'];
  UI.showDialog('📺 TV — Jornal Moto1',`${S.weather==='sol'?'☀️ Céu limpo em Moto City.':S.weather==='nublado'?'☁️ Céu nublado hoje.':S.weather==='chuva'?'🌧️ Chuva na cidade: pista molhada, gripe menor!':'⛈️ Tempestade! Evite a rodovia.'}\n\n${news?`📰 ${news.text}`:''}\n\n💡 ${pick(dicas)}`,[{label:'Desligar TV',act:'dialog-close',primary:true}]);
}
// ---------- moveis posicionaveis (secao 2) ----------
const furnitureGroup=new THREE.Group(); scene.add(furnitureGroup);
function makeFurnitureMesh(type){
  const g=new THREE.Group();
  const B=(w,h,d,c,x,y,z)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d), new THREE.MeshStandardMaterial({color:c,roughness:0.75})); m.position.set(x,y,z); m.castShadow=true; g.add(m); return m; };
  if(type==='sofa'){ B(2.4,0.7,1.0,0x6a1b9a,0,0.55,0); B(2.4,0.9,0.3,0x6a1b9a,0,1.05,-0.4); B(0.35,0.8,1.0,0x4a148c,-1.05,0.7,0); B(0.35,0.8,1.0,0x4a148c,1.05,0.7,0); }
  else if(type==='tv'){ B(2.2,0.5,0.5,0x5d4037,0,0.45,0); const s=B(2.0,1.15,0.1,0x10202e,0,1.35,0); s.material.emissive=new THREE.Color(0x2a6cb4); s.material.emissiveIntensity=0.8; }
  else if(type==='cama'){ B(1.9,0.5,2.6,0xffffff,0,0.5,0); B(1.95,0.22,1.7,0x00838f,0,0.78,0.3); B(1.9,1.0,0.15,0x5d4037,0,0.9,-1.3); }
  else if(type==='guarda'){ B(2.0,2.6,0.7,0x6d4c41,0,1.5,0); B(0.06,2.2,0.04,0x3e2723,0,1.5,0.37); }
  else if(type==='mesa'){ B(2.4,0.12,1.4,0x6d4c41,0,0.95,0); [[-1,-0.5],[1,-0.5],[-1,0.5],[1,0.5]].forEach(o=>B(0.12,0.9,0.12,0x4e342e,o[0],0.45,o[1])); B(0.5,0.7,0.5,0x795548,-1.7,0.55,0); B(0.5,0.7,0.5,0x795548,1.7,0.55,0); }
  else if(type==='geladeira'){ B(1.2,2.4,1.0,0xdfe5ea,0,1.5,0); B(0.05,1.6,0.08,0x90a4ae,0.45,1.6,0.52); }
  else if(type==='fogao'){ B(1.6,1.7,1.1,0xeceff1,0,1.15,0); B(1.5,0.07,1.0,0x151515,0,2.02,0); }
  else if(type==='planta'){ const pot=new THREE.Mesh(new THREE.CylinderGeometry(0.28,0.36,0.5,10), new THREE.MeshStandardMaterial({color:0xb71c1c})); pot.position.y=0.55; g.add(pot);
    const fol=new THREE.Mesh(new THREE.SphereGeometry(0.55,10,8), new THREE.MeshStandardMaterial({color:0x2e7d32,roughness:1})); fol.position.y=1.25; fol.castShadow=true; g.add(fol); }
  else if(type==='quadro'){ B(1.6,1.1,0.08,0x5d4037,0,1.8,0); const cv2=B(1.4,0.9,0.04,0x1565c0,0,1.8,0.05); }
  else if(type==='abajur'){ const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.08,1.5,8), new THREE.MeshStandardMaterial({color:0x37474f})); pole.position.y=1.05; g.add(pole);
    const shade=new THREE.Mesh(new THREE.ConeGeometry(0.45,0.55,12,1,true), new THREE.MeshStandardMaterial({color:0xffecb3,emissive:0xffd54f,emissiveIntensity:0.7,side:THREE.DoubleSide})); shade.position.y=1.95; g.add(shade); }
  else if(type==='estante'){ B(1.8,2.2,0.45,0x5d4037,0,1.4,0); for(let i=0;i<4;i++){ B(1.6,0.07,0.4,0x8d6e63,0,0.7+i*0.5,0.05); for(let j=0;j<4;j++) B(0.16,0.34,0.3,pick([0xc62828,0x1565c0,0x2e7d32,0xffc107,0x6a1b9a]),-0.6+j*0.4+(i%2)*0.08,0.95+i*0.5,0.08); } }
  return g;
}
function freeFurnSlot(excludeIdx=-1){
  const used=new Set((S.furniture||[]).filter((f,i)=>i!==excludeIdx).map(f=>f.slot));
  for(let i=0;i<FURN_SLOTS.length;i++) if(!used.has(i)) return i;
  return -1;
}
function applyFurniture(){
  while(furnitureGroup.children.length) furnitureGroup.remove(furnitureGroup.children[0]);
  (S.furniture||[]).forEach(f=>{
    const m=makeFurnitureMesh(f.type);
    m.position.set(f.x,0.32,f.z); m.rotation.y=f.rot||0;
    furnitureGroup.add(m);
  });
}
applyFurniture();
function applyAccessories(){
  const acc=S.accessories||{};
  // oculos
  let gl=playerMesh.getObjectByName('glassesMesh');
  if(!gl){
    gl=new THREE.Mesh(new THREE.BoxGeometry(0.36,0.1,0.05), new THREE.MeshStandardMaterial({color:0x111111,roughness:0.25,metalness:0.4}));
    gl.name='glassesMesh'; gl.position.set(0,1.66,0.18); playerMesh.add(gl);
  }
  gl.visible=!!acc.glasses;
  // bone
  let cap=playerMesh.getObjectByName('capMesh');
  if(!cap){
    cap=new THREE.Mesh(new THREE.CylinderGeometry(0.21,0.23,0.13,12), new THREE.MeshStandardMaterial({color:0xc62828,roughness:0.8}));
    cap.name='capMesh'; cap.position.set(0,1.86,0); playerMesh.add(cap);
    const brim=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.03,0.22), cap.material); brim.position.set(0,1.82,0.24); cap.add(brim);
  }
  cap.visible=!!acc.cap;
  if(acc.cap) cap.material.color.set(acc.cap);
  // luvas: mangas dos bracos mudam a cor (grupos articulados — pinta a hierarquia)
  const u=playerMesh.userData;
  const paintArm=(root,color)=>{ if(!root) return; root.traverse?.(n=>{ if(n.isMesh&&n.material?.color) n.material.color.set(color); }); if(root.isMesh&&root.material?.color) root.material.color.set(color); };
  paintArm(u.armL, acc.gloves||outfitDef().shirt);
  paintArm(u.armR, acc.gloves||outfitDef().shirt);
}

// ---------- painéis de estabelecimentos ----------
let currentPoi=null, currentProp=null;
function openPoi(poi){
  currentPoi=poi; currentProp=null;
  const kind=poi.kind;
  if(kind==='posto') return panelPosto(poi);
  if(kind==='oficina') return panelOficina(poi);
  if(kind==='motos') return panelConcessionaria(poi);
  if(kind==='mercado') return panelFood(poi,'Supermercado — coma algo por aqui');
  if(kind==='restaurante') return panelFood(poi,'Restaurante — pratos do dia');
  if(kind==='roupas') return panelRoupas(poi);
  if(kind==='hospital') return panelHospital(poi);
  if(kind==='delegacia') return panelDelegacia(poi);
  if(kind==='banco') return panelBanco(poi);
  if(kind==='garagem') return panelGaragem(poi);
  if(kind==='aeroporto') return panelAeroporto(poi);
  if(kind==='moveis') return panelMoveis(poi);
  if(kind==='lava') return panelOficina(poi);
  if(kind==='academia') return panelAcademia(poi);
  if(kind==='cinema') return panelCinema(poi);
  if(kind==='shopping') return panelShopping(poi);
  if(kind==='bombeiros') return panelBombeiros(poi);
  if(kind==='praia') return panelPraia(poi);
  if(kind==='porto') return panelPorto(poi);
  if(kind==='pedagio') return panelPedagio(poi);
  if(kind==='arrancada') return panelArrancada(poi);
  if(kind==='motocross') return panelMotocross(poi);
  if(kind==='manobras') return panelManobras(poi);
  if(kind==='serra') return panelSerra(poi);
  if(kind==='emprego') return panelEmprego(poi);
  UI.showPanel(poi.name,`<p>${poi.desc}</p>`);
}
function refreshPanel(){
  if(UI.panelOpen()===false) return; // não reabre painel de loja antiga após ações do celular
  if(currentProp) return openProperty(currentProp,true);
  if(currentPoi) return openPoi(currentPoi);
}
const row=(title,sub,btn)=>`<div class="shopItem"><div><b>${title}</b><small>${sub||''}</small></div>${btn||''}</div>`;
function panelPosto(poi){
  if(!playerEnt){ UI.showPanel(poi.name,`<p>⛽ Para abastecer, estacione um veículo aqui na bomba e aperte <b>E</b> de novo.</p><p class="hint">Você está a pé. Traga sua moto/carro (ou compre nas concessionárias).</p>`); return; }
  const v=playerEnt, price=v.spec.type==='truck'?5.89:5.29, missing=Math.max(0,v.spec.tank-v.fuel);
  UI.showPanel('⛽ '+poi.name,`
    <p><b>${v.spec.name}</b> · tanque ${v.fuel.toFixed(1)}L/${v.spec.tank}L · preço ${fmtBRL(price)}/L</p>
    <div class="sect">Abastecer</div>
    ${row('Completar o tanque',`${missing.toFixed(1)}L → ${fmtBRL(missing*price)}`,`<button class="btn primary" data-act="fuel-buy" data-arg="full">Abastecer</button>`)}
    ${row('+10 litros',fmtBRL(10*price),`<button class="btn" data-act="fuel-buy" data-arg="10">Comprar</button>`)}
    ${row('+25 litros',fmtBRL(25*price),`<button class="btn" data-act="fuel-buy" data-arg="25">Comprar</button>`)}
    <div class="sect">Trabalho</div>
    ${row('Vaga: Frentista','Atenda clientes no posto e ganhe por atendimento',`<button class="btn" data-act="job-start" data-arg="frentista">Trabalhar</button>`)}
    <p class="hint">Gasolina adulterada? Aqui é só pura. Sem combustível, o guincho do celular resolve.</p>`);
}
function panelOficina(poi){
  const v=playerEnt;
  const costs=[900,1800,3200];
  UI.showPanel('🔧 '+poi.name,`
    ${v?`<p>Veículo: <b>${v.spec.name}</b> · dano ${Math.round(v.damage)}% · marcha ${v.gear<0?'R':v.gear} (${S.settings.gearMode==='manual'?'manual':'auto'})</p>
    <p>🛢️ Óleo: <b>${Math.round(v.oil??100)}%</b> · 🛑 Freios: <b>${Math.round(v.brakeWear??100)}%</b> · 🛞 Pneu: <b>${v.tireFlat?'<span class="warn">FURADO</span>':'ok'}</b></p>
    <div class="sect">Manutenção seca</div>
    ${row('Troca de óleo','R$ 150 · sem óleo o motor se danifica',`<button class="btn sm" data-act="oil-change" ${(v.oil??100)>95?'disabled':''}>Trocar</button>`)}
    ${row('Pneu novo','R$ 220 · troca o pneu furado',`<button class="btn sm" data-act="tire-fix" ${v.tireFlat?'':'disabled'}>Trocar</button>`)}
    <div class="sect">Reparo e estética</div>
    ${row('Reparo completo', v.damage>1? fmtBRL(Math.max(120,Math.round(v.damage*16))):'veículo inteiro',`<button class="btn primary" data-act="repair" ${v.damage<1?'disabled':''}>Reparar</button>`)}
    <p style="margin:8px 0 4px"><b>Pintura</b> (R$ 250):</p>
    <div class="row wrap">${[0xd23b2e,0x1565c0,0x2e7d32,0xffc107,0x212121,0xffffff,0x6a1b9a,0xef6c00,0x00838f,0xec407a].map(c=>`<button class="btn sm" data-act="paint" data-arg="${c}"><span class="swatch" style="background:#${c.toString(16).padStart(6,'0')}"></span></button>`).join('')}</div>
    <div class="sect">Upgrades (nível atual / preço)</div>
    ${['motor','freio','pneu'].map(k=>{ const lvl=v.upgrades[k]||0; const p=lvl>=3?null:costs[lvl]; const names={motor:'🚀 Motor',freio:'🛑 Freios',pneu:'🛞 Pneus/aderência'};
      return row(`${names[k]} nv.${lvl}`, p?`+performance · ${fmtBRL(p)}`:'nível máximo', p?`<button class="btn" data-act="upgrade" data-arg="${k}">Melhorar</button>`:''); }).join('')}
    `:'<p>Traga um veículo para reparo, pintura e upgrades.</p>'}
    <div class="sect">Peças e personalização</div>
    ${v?`
    <p>🛢️ Óleo ${Math.round(v.oil??100)}% · 🛑 Freios ${Math.round(v.brakeWear??100)}% · 🧼 Sujeira ${Math.round(v.dirt||0)}% · 🛣️ ${Math.round(v.kmAccum||0).toLocaleString('pt-BR')} km</p>
    ${row('🚿 Lava-rápido','R$ 40 · sujeira reduz a aderência',`<button class="btn sm" data-act="wash" ${(v.dirt||0)<5?'disabled':''}>Lavar</button>`)}
    ${row(`🔩 Escapamento nv.${v.exhaustLvl||0}`,'+torque e ronco próprio', (v.exhaustLvl||0)>=2?'':`<button class="btn sm" data-act="part-exhaust">Instalar ${fmtBRL([700,1400][v.exhaustLvl||0])}</button>`)}
    ${row(`🌀 Suspensão nv.${v.suspLvl||0}`,'+aderência nas curvas', (v.suspLvl||0)>=2?'':`<button class="btn sm" data-act="part-susp">Instalar ${fmtBRL([800,1600][v.suspLvl||0])}</button>`)}
    <p style="margin:8px 0 4px"><b>Neon underglow</b> (${v.neon?'ligado':'desligado'}):</p>
    <div class="row wrap">${[0xff1744,0x2979ff,0x00e676,0xd500f9,0xffc400].map(c=>`<button class="btn sm" data-act="neon-set" data-arg="${c}"><span class="swatch" style="background:#${c.toString(16).padStart(6,'0')}"></span></button>`).join('')}${v.neon?`<button class="btn sm danger" data-act="neon-off">Desligar</button>`:''}</div>
    <p style="margin:8px 0 4px"><b>Cor das rodas</b> (R$ 200):</p>
    <div class="row wrap">${[0x212121,0xd7dde3,0xffc107,0xc62828,0x1565c0].map(c=>`<button class="btn sm" data-act="rim-color" data-arg="${c}"><span class="swatch" style="background:#${c.toString(16).padStart(6,'0')}"></span></button>`).join('')}</div>
    ${row('🏷️ Adesivos',`estilo atual: ${['sem adesivos','faixas amarelas','chamas'][v.decal||0]}`, `<button class="btn sm" data-act="decal-cycle">Trocar (${(v.decal||0)?'incluído':'R$ 300'})</button>`)}
    <p style="margin:8px 0 4px"><b>Placa personalizada</b> (R$ 100, máx. 7 letras/números):</p>
    <div class="row wrap"><input id="plateInput" maxlength="7" value="${v.plate||''}" style="flex:1;padding:9px;border-radius:8px;background:#22344d;color:#fff;border:1px solid #3d5a80;text-transform:uppercase" placeholder="MTO1001"><button class="btn sm primary" data-act="plate-set">Instalar placa</button></div>
    `:''}
    <div class="sect">Trabalho</div>
    ${row('Vaga: Mecânico','Reboque veículos quebrados para cá',`<button class="btn" data-act="job-start" data-arg="mecanico">Trabalhar</button>`)}
    <p class="hint">Dica: o Sargento da oficina (Tio Beto) te ajuda no comecinho da campanha pelo celular.</p>`);
}
// ---------- modelos Sketchfab (GLTF) nos veiculos do jogador ----------
function applyVehicleCosmetics(ent){
  if(!ent) return;
  // escape visual (procedural) + cor das rodas
  ent.mesh.traverse(o=>{
    if(o.name==='exhaust'){ const s=1+(ent.exhaustLvl||0)*0.35; o.scale.set(s,s,1); }
    if(o.name==='rim' && ent.rimColor && o.material?.color) o.material.color.set(ent.rimColor);
  });
  // neon embaixo do veiculo
  const oldNeon=ent.mesh.getObjectByName('neonGlow'); if(oldNeon) ent.mesh.remove(oldNeon);
  if(ent.neon){
    const m=new THREE.Mesh(new THREE.BoxGeometry(ent.spec.wid+0.35,0.07,ent.spec.len+0.35),
      new THREE.MeshStandardMaterial({color:ent.neon, emissive:ent.neon, emissiveIntensity:1.5, transparent:true, opacity:0.5}));
    m.name='neonGlow'; m.position.y=0.14; ent.mesh.add(m);
  }
  // adesivos laterais
  const oldDec=ent.mesh.getObjectByName('decalGrp'); if(oldDec) ent.mesh.remove(oldDec);
  if(ent.decal>0 && (ent.spec.type==='carro'||ent.spec.type==='truck')){
    const grp=new THREE.Group(); grp.name='decalGrp';
    const col=ent.decal===1?0xffc107:0xff1744;
    [-1,1].forEach(side=>{
      const s=new THREE.Mesh(new THREE.BoxGeometry(0.03,0.3,ent.spec.len*0.72), new THREE.MeshStandardMaterial({color:col,roughness:0.4,metalness:0.5}));
      s.position.set(side*(ent.spec.wid/2+0.02),0.78,0); grp.add(s);
    });
    if(ent.decal===2){
      const hood=new THREE.Mesh(new THREE.BoxGeometry(ent.spec.wid*0.5,0.03,1.2), new THREE.MeshStandardMaterial({color:col,roughness:0.4}));
      hood.position.set(0,1.06,ent.spec.len*0.28); grp.add(hood);
    }
    ent.mesh.add(grp);
  }
  // placa personalizada
  const oldPl=ent.mesh.getObjectByName('plateMesh'); if(oldPl) ent.mesh.remove(oldPl);
  if(ent.plate && ent.spec.type!=='heli' && ent.spec.type!=='boat'){
    try{
      const cv=document.createElement('canvas'); cv.width=256; cv.height=80;
      const g=cv.getContext('2d');
      g.fillStyle='#f5f5f5'; g.fillRect(0,0,256,80);
      g.strokeStyle='#1565c0'; g.lineWidth=8; g.strokeRect(4,4,248,72);
      g.fillStyle='#10202e'; g.font='bold 42px Arial'; g.textAlign='center'; g.fillText(ent.plate,128,56);
      const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
      const rearZ = ent.spec.type==='moto'||ent.model==='scooter' ? -1.08 : (ent.spec.type==='jetski'?-1.4:-ent.spec.len/2-0.04);
      const pm=new THREE.Mesh(new THREE.PlaneGeometry(0.55,0.17), new THREE.MeshBasicMaterial({map:tex}));
      pm.name='plateMesh'; pm.position.set(0,0.72,rearZ); pm.rotation.y=Math.PI;
      ent.mesh.add(pm);
    }catch(e){}
  }
}
async function applyGLBModel(ent){
  const cfg = GLB_VEHICLES[ent.model];
  if(!cfg || ent._glbApplied) return;
  ent._glbApplied = true;
  try{
    const wrap = await loadGLBModel(cfg.url, cfg.len||ent.spec.len);
    wrap.rotation.y = cfg.rotY||0;
    const drv = ent.driverMesh, drvVis = drv ? drv.visible : false;
    ent.mesh.clear();
    ent.mesh.add(wrap);
    if(ent.model==='viatura'){
      // luzes de policia sobre o GLB (o procedural tinha lightbarR/B, o modelo nao)
      const mk=(x,color)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(0.55,0.16,0.28), new THREE.MeshStandardMaterial({color,emissive:color,emissiveIntensity:2})); m.position.set(x,1.78,0.1); m.name='lightbar'; ent.mesh.add(m); return m.material; };
      ent.lightbars=[mk(-0.3,0xff1744), mk(0.3,0x2979ff)];
    }
    if(drv){ ent.mesh.add(drv); drv.visible = drvVis; }
    ent.smoke = null;
    ent.glbWheels = wrap.userData.wheels || [];
    ent.wheelAxis = cfg.axis || 'x';
    ent.mesh.userData.wheels = ent.glbWheels;
    applyVehicleCosmetics(ent);
  }catch(err){ console.warn('GLB Sketchfab falhou ('+ent.model+'):', err?.message||err); }
}

// ---------- compra de veiculos (secao 4): a vista, financiado, usado, test drive, criativo ----------
function purchaseVehicle(modelKey, opts={}){
  const spec=VEHICLES[modelKey]; if(!spec) return null;
  const poi=currentPoi||POIS.find(p=>p.id==='concess1');
  const idx=ownedEnts.length;
  const e=createVehicle(scene,modelKey,{x:poi.x-14+(idx%3)*7,z:poi.z+2,heading:Math.PI,color:opts.color??spec.color,fuel:spec.tank,damage:opts.damage||0,owned:true,driver:'parked',upgrades:{motor:0,freio:0,pneu:0},plate:opts.plate||('MTO-'+(1000+idx*7))});
  cloneMats(e.mesh); attachDriver(e); if(e.driverMesh)e.driverMesh.visible=false;
  e.kmAccum=opts.km||0;
  ownedEnts.push(e);
  applyGLBModel(e);
  applyVehicleCosmetics(e);
  const rec={id:e.id,model:modelKey,color:e.color,x:e.mesh.position.x,z:e.mesh.position.z,heading:Math.PI,fuel:spec.tank,damage:e.damage,upgrades:{motor:0,freio:0,pneu:0},plate:e.plate,oil:100,brakeWear:100,tireFlat:false,km:opts.km||0,exhaustLvl:0,suspLvl:0,neon:0,decal:0,dirt:0,rimColor:0};
  if(opts.financing) rec.fin=opts.financing;
  if(opts.creative) rec.creative=true;
  S.vehicles.push(rec);
  return e;
}
function ensureUsedOffers(){
  if(S.usedOffers && S.usedOffers.day===S.day) return S.usedOffers.offers;
  const buyable=Object.keys(VEHICLES).filter(k=>VEHICLES[k].price>0);
  const colors=[0xc62828,0x1565c0,0xeeeeee,0x212121,0xffc107,0x2e7d32,0xef6c00,0x00838f];
  const offers=[];
  for(let i=0;i<3;i++){
    const m=pick(buyable);
    offers.push({model:m, price:Math.round(VEHICLES[m].price*rand(0.45,0.65)), damage:Math.round(rand(12,45)), km:Math.round(rand(18000,125000)), color:pick(colors)});
  }
  S.usedOffers={day:S.day, offers};
  return offers;
}
let testDrive=null;
function startTestDrive(modelKey){
  const spec=VEHICLES[modelKey]; if(!spec) return;
  if(testDrive) endTestDrive('trocado');
  if(playerEnt) exitVehicle();
  const poi=currentPoi||POIS.find(p=>p.id==='concess1');
  const e=createVehicle(scene,modelKey,{x:poi.x-4,z:poi.z+8,heading:Math.PI,driver:'parked',color:spec.color,fuel:spec.tank});
  cloneMats(e.mesh); attachDriver(e); if(e.driverMesh)e.driverMesh.visible=false;
  e.vel={x:0,z:0};
  tempEnts.push(e); applyGLBModel(e); testDrive={ent:e, until:elapsed+90, model:modelKey};
  enterVehicle(e);
  UI.hidePanel(); UI.closePhone();
  notify(`🧪 <b>Test drive:</b> ${spec.name} por 90s. Dano acima de 25% será cobrado. Aperte E ao voltar para encerrar.`,'gold');
}
function endTestDrive(reason='devolvido'){
  if(!testDrive) return;
  const td=testDrive; testDrive=null; const e=td.ent;
  let cost=0;
  if(e.damage>25) cost=Math.round((e.damage-25)*12);
  if(playerEnt===e) exitVehicle();
  scene.remove(e.mesh);
  const i=tempEnts.indexOf(e); if(i>=0) tempEnts.splice(i,1);
  if(cost>0){
    if(S.money>=cost) S.money-=cost; else if(S.bank>=cost) S.bank-=cost; else S.debt=(S.debt||0)+cost;
    notify(`🧪 Test drive encerrado (${reason}). Cobrança de danos: ${fmtBRL(cost)}.`,'bad');
  } else notify(`🧪 Test drive encerrado (${reason}).`,'good');
}
function panelConcessionaria(poi){
  const list=Object.entries(VEHICLES).filter(([k,v])=>!v.police && v.price>0);
  const cur=playerEnt;
  const sellVal=cur&&cur.owned? Math.round(cur.spec.price*0.6*(1-cur.damage/160)):0;
  const used=ensureUsedOffers();
  const vehBtns=(k,v)=>{
    const down=Math.round(v.price*0.2), per=Math.round(v.price*0.8*1.05/10);
    return `<div class="row wrap">
      <button class="btn sm ${S.money>=v.price?'primary':''}" data-act="buy-vehicle" data-arg="${k}">Comprar ${fmtBRL(v.price)}</button>
      <button class="btn sm" data-act="buy-financed" data-arg="${k}" title="20% de entrada + 10x de ${fmtBRL(per)}">Financiar</button>
      ${v.sketchfab?`<button class="btn sm" data-act="view3d" data-arg="${k}">👀 3D</button>`:''}
      <button class="btn sm" data-act="testdrive" data-arg="${k}">🧪 Testar</button>
    </div>`;
  };
  UI.showPanel('🏍️ '+poi.name,`
    ${cur?`<div class="ph-card">No seu veículo (<b>${cur.spec.name}</b>): ${cur.owned?`venda por <b>${fmtBRL(sellVal)}</b> <button class="btn sm danger" data-act="sell-vehicle">Vender</button>`:'<span class="warn">veículo não é seu — venda só o que é seu!</span>'}</div>`:''}
    <div class="sect">Veículos novos</div>
    ${list.map(([k,v])=>row(`${v.name} — ${fmtBRL(v.price)}`,`${v.top} km/h · ${v.tank}L · ${v.seats} lugares · ${v.desc}`,vehBtns(k,v))).join('')}
    <div class="sect">🛞 Seminovos do dia</div>
    ${used.map((o,i)=>{ const v=VEHICLES[o.model]; return row(`${v.name} — ${fmtBRL(o.price)}`,`${o.km.toLocaleString('pt-BR')} km · dano ${o.damage}% · ${v.top} km/h`,`<button class="btn sm primary" data-act="buy-used" data-arg="${i}">Comprar</button>`); }).join('')}
    ${S.settings.creative?`<div class="sect">🎨 Modo criativo (grátis)</div><div class="row wrap">${Object.entries(VEHICLES).map(([k,v])=>`<button class="btn sm" data-act="creative-spawn" data-arg="${k}">${v.name}</button>`).join('')}</div>`:''}
    <p class="hint">Comprando, o veículo aparece estacionado aqui na frente. Financiamento: 20% de entrada + 10 parcelas diárias (atraso = apreensão). Guarde na garagem pública ou na sua casa — ou chame pelo celular.</p>`);
}
function panelMoveis(poi){
  UI.showPanel('🛋️ '+poi.name,`
    <p>Compre e posicione na sua casa (qualquer imóvel seu). Depois, no painel do imóvel: girar, mover e vender.</p>
    ${FURNITURE_CATALOG.map(c=>{ const owned=(S.furniture||[]).filter(f=>f.type===c.id).length;
      return row(`${c.name} — ${fmtBRL(c.price)}`, owned?`você tem ${owned} em casa`:'',`<button class="btn sm primary" data-act="furn-buy" data-arg="${c.id}">Comprar</button>`); }).join('')}`);
}
function panelAcademia(poi){
  UI.showPanel('🏋️ '+poi.name,`
    <p>Energia ⚡ ${Math.round(S.energy)}% · Saúde ❤️ ${Math.round(S.health)}% · Higiene 🧼 ${Math.round(S.hygiene??90)}%</p>
    ${row('Treino completo (30 min)','R$ 25 · +energia +saúde (suja e dá fome)',`<button class="btn sm primary" data-act="gym-train">Treinar</button>`)}
    <p class="hint">Treinar todo dia melhora sua reputação de atleta. Banho depois do treino!</p>`);
}
function panelCinema(poi){
  const filmes=['Velocidade Máxima 2','O Último Motoboy','Lenda da Rodovia Sul'];
  UI.showPanel('🍿 '+poi.name,`
    <p>Sessões de hoje (R$ 35 com pipoca):</p>
    ${filmes.map(f=>row(`🎬 ${f}`,'sessão + hora e meia de filme',`<button class="btn sm primary" data-act="cinema-watch" data-arg="${f}">Assistir</button>`)).join('')}`);
}
function panelShopping(poi){
  UI.showPanel('🛍️ '+poi.name,`
    <p>Shopping Central: roupas, mercado e cinema num só lugar. Use o GPS:</p>
    ${POIS.filter(p=>['roupas','mercado','restaurante','cinema'].includes(p.kind)).map(p=>row(`<b>${p.name}</b>`,p.desc,`<button class="btn sm" data-act="gps-set" data-arg="${p.id}">GPS</button>`)).join('')}
    <p class="hint">Encontros de moto e eventos acontecem aqui nos fins de semana.</p>`);
}
function panelBombeiros(poi){
  UI.showPanel('🚒 '+poi.name,`
    <p>Batalhão Central. Emergências acontecem pela cidade — incêndios e resgates.</p>
    ${row('Vaga: Bombeiro','🚒 Apague incêndios e resgate vítimas',`<button class="btn sm primary" data-act="job-start" data-arg="bombeiro">Trabalhar</button>`)}
    ${row('Vaga: Socorrista','🚑 Leve pacientes ao hospital',`<button class="btn sm primary" data-act="job-start" data-arg="socorrista">Trabalhar</button>`)}
    <p class="hint">Precisa de socorro agora? App Emergência › SAMU (192).</p>`);
}
function panelFood(poi,note){
  UI.showPanel((poi.kind==='mercado'?'🛒 ':'🍔 ')+poi.name,`
    <p>${note}. Comer agora recupera fome/sede/energia.</p>
    ${FOODS.map(f=>row(`${f.name} — <span class="price">${fmtBRL(f.price)}</span>`,`fome +${f.hunger} · sede +${f.thirst} · energia +${f.energy}`,`<button class="btn primary sm" data-act="food-buy" data-arg="${f.id}">Comprar</button>`)).join('')}`);
}
function panelRoupas(poi){
  const acc=S.accessories||{};
  UI.showPanel('👕 '+poi.name,`
    <p>Roupas, jaquetas, calças, tênis e capacetes (cada visual inclui capacete):</p>
    ${OUTFITS.map(o=>{ const owned=!!S.ownedOutfits?.[o.id];
      return row(`<span class="swatch" style="background:#${o.helmet.toString(16).padStart(6,'0')}"></span>${o.name} ${S.outfit===o.id?'✅':''}`, owned?'já é seu':fmtBRL(o.price),`<button class="btn sm ${S.outfit===o.id?'':'primary'}" data-act="outfit-buy" data-arg="${o.id}">${S.outfit===o.id?'Vestindo':owned?'Vestir':'Comprar'}</button>`); }).join('')}
    <div class="sect">Acessórios</div>
    ${row('🕶️ Óculos escuros', acc.glasses?'em uso':'R$ 150', acc.glasses?`<button class="btn sm" data-act="acc-glasses-off">Tirar</button>`:`<button class="btn sm primary" data-act="acc-glasses">Comprar</button>`)}
    ${row('🧤 Luvas de pilotagem','R$ 90 · várias cores',`<button class="btn sm" data-act="acc-gloves" data-arg="turn">Escolher cor</button>`)}
    ${row('🧢 Boné','R$ 120 · várias cores',`<button class="btn sm" data-act="acc-cap" data-arg="turn">Escolher cor</button>`)}`);
}
function panelPraia(poi){
  UI.showPanel('🏖️ '+poi.name,`
    <p>Areia, píer de madeira e mar aberto. Jet ski e lancha decolam aqui!</p>
    ${row('Vaga: Salva-vidas','🚤 Patrulhe a orla de jet ski',`<button class="btn sm primary" data-act="job-start" data-arg="salva-vidas">Trabalhar</button>`)}
    <p class="hint">Lancha só anda na água (sul a partir de z=655 e leste a partir de x=745). Jet ski é anfíbio.</p>`);
}
function panelPorto(poi){
  UI.showPanel('⚓ '+poi.name,`
    <p>Cais com contêineres e guindastes. Embarque sua lancha direto na água.</p>
    ${row('Vaga: Portuário','🚢 Cargas do porto para a cidade',`<button class="btn sm primary" data-act="job-start" data-arg="caminhoneiro">Trabalhar</button>`)}
    <p class="hint">O mar do porto fica a leste (x a partir de 745).</p>`);
}
function panelPedagio(poi){
  UI.showPanel('🛣️ '+poi.name,`
    <p>Praça de pedágio da rodovia. Tarifa: <b>R$ 12</b> por passagem (carros/motos pagam, viatura e emergência são isentos).</p>
    ${row('Pagar pedágio','pista livre à frente',`<button class="btn sm primary" data-act="toll-pay" data-arg="${poi.id}">Pagar R$ 12</button>`)}
    ${row('🚨 Furar a cancela','sem pagar',`<button class="btn sm danger" data-act="toll-run" data-arg="${poi.id}">Passar sem pagar</button>`)}
    <p class="hint">Radares vigiam os dois sentidos. Pague pelo celular › Banco ou aqui mesmo.</p>`);
}
function panelArrancada(poi){
  UI.showPanel('🏁 '+poi.name,`
    <p>Pista de 400 m na rodovia norte. Alinhe e acelere!</p>
    ${row('Disputa de arrancada','400 m contra o cronômetro · prêmio R$ 800',`<button class="btn sm primary" data-act="drag-start">Correr 400 m</button>`)}
    <p class="hint">Seu melhor tempo fica salvo: ${S.bestDrag? (S.bestDrag/1000).toFixed(2)+'s':'ainda sem marca'}.</p>`);
}
function panelMotocross(poi){
  UI.showPanel('🏍️ '+poi.name,`
    <p>Circuito de terra na serra — rampas, curvas e poeira!</p>
    ${row('Treino cronometrado','volte pelos 6 checkpoints da serra',`<button class="btn sm primary" data-act="mx-start">Correr circuito</button>`)}
    <p class="hint">Moto de trilha ou naked leve vai melhor. Cuidado com a queda nas rampas!</p>`);
}
function panelManobras(poi){
  UI.showPanel('🛞 '+poi.name,`
    <p>A praça é sua: empina (Shift + acelerador), gelo com freio de mão e drift!</p>
    ${row('Desafio de manobras (60s)','some pontos empinando, derrapando e no ar',`<button class="btn sm primary" data-act="stunt-start">Começar desafio</button>`)}
    <p class="hint">Recorde local: ${S.bestStunt||0} pontos.</p>`);
}
function panelSerra(poi){
  UI.showPanel('⛰️ '+poi.name,`
    <p>Mirante da serra noroeste, com vista para toda a Moto City.</p>
    ${row('📸 Foto no mirante','guarde o pôr do sol na galeria',`<button class="btn sm primary" data-act="serra-photo">Tirar foto</button>`)}
    <p class="hint">A subidinha rende ótimas imagens — use o modo foto (V)!</p>`);
}
function panelHospital(poi){
  UI.showPanel('🏥 '+poi.name,`
    <p>Sua saúde: <b>${Math.round(S.health)}%</b></p>
    ${row('Tratamento completo','recupera 100% da saúde',`<button class="btn primary sm" data-act="heal" data-arg="full">R$ 250</button>`)}
    ${row('Emergência rápida','recupera 50% da saúde',`<button class="btn sm" data-act="heal" data-arg="half">R$ 120</button>`)}
    <p class="hint">O SAMU (192) atende pelo celular se você não conseguir chegar.</p>`);
}
function panelDelegacia(poi){
  const un=state.unpaidFines(); const tot=un.reduce((a,f)=>a+f.amount,0);
  UI.showPanel('👮 '+poi.name,`
    <p>Multas pendentes: <b>${un.length}</b> (${fmtBRL(tot)}) · Procurado: <b>${'★'.repeat(S.wanted||0)||'nenhum'}</b></p>
    ${row('Pagar todas as multas',fmtBRL(tot),`<button class="btn primary sm" data-act="fines-pay" ${un.length?'':'disabled'}>Pagar</button>`)}
    ${S.wanted>0?row('Se entregar','paga as multas com 20% de desconto, sem anos na cadeia',`<button class="btn danger sm" data-act="surrender">Entregar-se</button>`):''}
    <div class="sect">Trabalho</div>
    ${row('Vaga: Policial Militar','pegue a viatura e persiga suspeitos',`<button class="btn" data-act="job-start" data-arg="policial">Trabalhar</button>`)}
    <p class="hint">O Sargento Rocha atende ocorrências em toda Moto City.</p>`);
}
function panelBanco(poi){
  UI.showPanel('🏦 '+poi.name,`
    <p>💵 Conta: <b>${fmtBRL(S.money)}</b><br>🏦 Poupança: <b>${fmtBRL(S.bank)}</b> (rende 1%/dia)<br>${S.debt?`💸 Empréstimo: <b>${fmtBRL(S.debt)}</b> (juros 8%/dia)`:''}</p>
    <div class="sect">Operações</div>
    <div class="row wrap">
      <button class="btn" data-act="bank-deposit" data-arg="1000">Depositar 1k</button>
      <button class="btn" data-act="bank-withdraw" data-arg="1000">Sacar 1k</button>
      <button class="btn" data-act="bank-loan" data-arg="5000">Empréstimo +5k</button>
      ${S.debt?`<button class="btn primary" data-act="bank-payloan">Pagar empréstimo</button>`:''}
    </div><p class="hint">Tudo também no app Banco do celular.</p>
    <div class="sect">🏢 Negócios próprios</div>
    ${BUSINESSES_DEF.map(def=>{
      const biz=(S.businesses||{})[def.id];
      if(!biz) return row(`${def.icon} ${def.name} — ${fmtBRL(def.price)}`,def.desc,`<button class="btn sm primary" data-act="biz-buy" data-arg="${def.id}">Comprar</button>`);
      return row(`${def.icon} ${def.name} (seu)`,`funcionários: ${biz.employees||0} · último lucro ${fmtBRL(biz.lastProfit||0)} · total ${fmtBRL(biz.totalProfit||0)}`,
        `<div class="row wrap"><button class="btn sm" data-act="biz-hire" data-arg="${def.id}">+ Funcionário (${fmtBRL(def.wageEach)}/dia)</button><button class="btn sm danger" data-act="biz-sell" data-arg="${def.id}">Vender (${fmtBRL(Math.round(def.price*0.8))})</button></div>`);
    }).join('')}
    <p class="hint">Negócios pagam lucro todo dia de manhã (receita − salários − manutenção). Contrate para crescer!</p>
    <div class="sect">🎯 Desafios diários</div>
    ${DAILY_CHALLENGES.map(ch=>{ const done=S.daily?.done?.[ch.id]; const prog=Math.min(ch.need,S.daily?.progress?.[ch.stat]||0); return row(`${done?'✅':'⬜'} ${ch.name}`,`${prog}/${ch.need} · prêmio ${fmtBRL(ch.reward)}`,''); }).join('')}`);
}
function panelGaragem(poi){
  const items=ownedEnts.map(e=>{
    const here=Math.hypot(e.mesh.position.x-player.pos.x,e.mesh.position.z-player.pos.z)<30;
    return row(`${e.spec.name} (${e.plate})`,`${here?'📍 aqui pertinho':Math.round(Math.hypot(e.mesh.position.x-player.pos.x,e.mesh.position.z-player.pos.z))+' m'} · ⛽ ${e.fuel.toFixed(0)}L · 🔧 ${Math.round(e.damage)}% · 🛣️ ${Math.round(e.kmAccum||0).toLocaleString('pt-BR')} km`, e===playerEnt?'':`<div class="row wrap"><button class="btn sm" data-act="garage-retrieve" data-arg="${e.id}">Trazer</button><button class="btn sm" data-act="vehicle-call" data-arg="${e.id}">📱 Chamar</button></div>`);
  }).join('')||'<p>Nenhum veículo seu ainda. Compre uma moto e ela aparece aqui!</p>';
  UI.showPanel('🚗 '+poi.name,`
    <div class="sect">Seus veículos</div>${items}
    ${playerEnt&&playerEnt.owned?row('Guardar o veículo atual','estaciona aqui e desce',`<button class="btn primary sm" data-act="garage-store">Guardar</button>`):''}
    <p class="hint">Veículos guardados ficam salvos e estacionados aqui.</p>`);
}
function panelAeroporto(poi){
  const dests=POIS.filter(p=>p.kind!=='aeroporto').slice(0,10);
  UI.showPanel('✈️ '+poi.name,`
    <p>Pista ativa, hangares e voos regionais.</p>
    <div class="sect">🏁 Corrida do Grande Prêmio</div>
    ${row('Corrida no anel rodoviário','16 checkpoints · 3 pilotos rivais · prêmio até R$ 3.000',`<button class="btn primary sm" data-act="race-start">Correr</button>`)}
    <div class="sect">Voos (R$ 250)</div>
    ${dests.map(p=>row(`Voo para ${p.name}`,`${Math.round(Math.hypot(p.x-player.pos.x,p.z-player.pos.z)/100)/10} km`,`<button class="btn sm" data-act="flight" data-arg="${p.id}">Voar</button>`)).join('')}
    <div class="sect">🧳 Viagem rápida paga (táxi executivo)</div>
    ${POIS.slice(0,12).map(p=>{ const km=Math.hypot(p.x-player.pos.x,p.z-player.pos.z)/1000; const cost=Math.max(30,Math.round(km*18)); return row(`Ir para ${p.name}`,`${km.toFixed(1)} km · ${fmtBRL(cost)}`,`<button class="btn sm" data-act="fasttravel" data-arg="${p.id}">Viajar</button>`); }).join('')}
    <p class="hint">Viagem rápida leva você (e seu veículo) direto, pelo preço do táxi.</p>
    <p class="hint">A pista do aeroporto também é ótima para testar a velocidade máxima...</p>`);
}
function panelEmprego(poi){
  const job=JOBS.find(j=>poi.name.toLowerCase().includes(j.place.split(' ')[0].toLowerCase())||j.place===poi.name) || JOBS[parseInt(poi.id.slice(-1))%JOBS.length];
  UI.showPanel('💼 '+poi.name,`
    <p>${poi.desc}</p>
    ${job?row(`Vaga: ${job.name}`,`${job.desc} · base ${fmtBRL(job.base)}`,`<button class="btn primary" data-act="job-start" data-arg="${job.id}">Começar trabalho</button>`):''}
    <p class="hint">Todos os empregos também estão no celular › Empregos.</p>`);
}
function openProperty(prop,keep){
  currentProp=prop; currentPoi=null;
  const owned=S.ownedHouses[prop.id], rented=S.rentedHouses[prop.id];
  const mine=owned||rented;
  let html=`<p><b>${prop.name}</b> · ${prop.kind} · garagem para ${prop.garage} veículo(s)</p><p>${prop.desc}</p>`;
  if(!mine){
    html+=row(`Comprar por ${fmtBRL(prop.price)}`,'definitivo — seu para sempre',`<button class="btn primary sm" data-act="house-buy" ${S.money+ S.bank>=prop.price?'':'disabled'}>Comprar</button>`)
        + row(`Alugar por ${fmtBRL(prop.rent)}/dia`,'pago toda manhã; sem pagamento = despejo',`<button class="btn sm" data-act="house-rent">Alugar</button>`);
  } else {
    html+=`<p class="hint">${owned?'🏠 Imóvel seu.':'🔑 Alugado — pague o aluguel em dia!'}</p>`;
    html+=row('Entrar em casa','teleporta para o interior decorado',`<button class="btn primary sm" data-act="house-enter">Entrar</button>`);
    html+=row('Dormir até 7h','recupera energia e avança o relógio',`<button class="btn sm" data-act="house-sleep">Dormir</button>`);
    const parked=ownedEnts.filter(e=>e!==playerEnt);
    html+=`<div class="sect">Garagem (${prop.garage} vagas)</div>`;
    if(playerEnt&&playerEnt.owned) html+=row(`Guardar ${playerEnt.spec.name}`,'estaciona na garagem',`<button class="btn sm" data-act="garage-store-house">Guardar</button>`);
    html+=parked.map(e=>row(e.spec.name,`${Math.round(Math.hypot(e.mesh.position.x-player.pos.x,e.mesh.position.z-player.pos.z))} m daqui`,`<button class="btn sm" data-act="garage-retrieve" data-arg="${e.id}">Trazer</button>`)).join('')||'<p class="hint">Nenhum outro veículo.</p>';
    html+=`<div class="sect">🛋️ Móveis (${(S.furniture||[]).length})</div>`;
    (S.furniture||[]).forEach((f,i)=>{ const cat=FURNITURE_CATALOG.find(c=>c.id===f.type);
      html+=row(cat?cat.name:f.type,'na sua casa',`<div class="row wrap"><button class="btn sm" data-act="furn-rotate" data-arg="${i}">↻ Girar</button><button class="btn sm" data-act="furn-move" data-arg="${i}">Mover</button><button class="btn sm danger" data-act="furn-sell" data-arg="${i}">Vender</button></div>`); });
    if(!(S.furniture||[]).length) html+=`<p class="hint">Nenhum móvel comprado ainda — loja Móveis & Decoração (centro-leste).</p>`;
    if(owned) html+=row(`Vender por ${fmtBRL(Math.round(prop.price*0.8))}`,'os veículos/móveis ficam onde estão',`<button class="btn danger sm" data-act="house-sell">Vender</button>`);
    if(rented) html+=row('Devolver as chaves','encerra o aluguel',`<button class="btn danger sm" data-act="house-cancel">Devolver</button>`);
  }
  UI.showPanel('🏠 '+prop.name,html);
}

// ---------- quests / empregos / campanha ----------
let quest=null;
let pixAmount=100;
Object.defineProperty(window,'__noop',{value:1});
const APP={
  state, player, audio, world, renderer,
  get fps(){ return fpsNow; },
  get playerVehicleEnt(){ return playerEnt; },
  get quest(){ return quest; },
  get questMarker(){ return quest? quest.marker : null; },
  get camMode(){ return camMode; },
  get ownedEnts(){ return ownedEnts; },
  get sketchfabPeople(){ return sketchfabPeople; },
  get sketchfabRoads(){ return world.sketchfabRoads; },
  get pixAmount(){ return pixAmount; },
  workState(){ return workState(); },
  setCamMode(m){ camMode=m; document.body.classList.toggle('photo-mode', m==='photo'); },
  getSocial(){
    if(!S.social){
      S.social=[
        {author:'Moto1 News', text:'🏍️ Encontro de motos reúne centenas na praça central neste fim de semana!', likes:47, liked:false},
        {author:'Lúcia · Favela Alta', text:'Quem puder ajudar com compras da vizinhança, toda ajuda é bem-vinda 🙏', likes:23, liked:false},
        {author:'Tio Beto', text:'Pneu furado? Freio chiando? Passa aqui na oficina que a gente resolve 🔧', likes:31, liked:false},
        {author:'Sargento Rocha', text:'Blitz educativa na rodovia norte. Dirijam com calma, pessoal.', likes:18, liked:false},
      ];
    }
    return S.social;
  },
  get gpsTarget(){ return gpsTarget; },
  get navHeading(){ return angleNorm(camYaw+Math.PI); },
  setGPS(pos,label){ gpsTarget={x:pos.x,z:pos.z,label:label||'Destino'}; UI.notify(`🗺️ GPS: <b>${gpsTarget.label}</b> — ${Math.round(Math.hypot(gpsTarget.x-player.pos.x,gpsTarget.z-player.pos.z))} m`); },
  onSetting:(k,v)=>applySetting(k,v),
  touch:(a,down)=>{ if(a==='accel')touch.accel=down; if(a==='brake')touch.brake=down; if(a==='clutch')touch.clutch=down; if(a==='gearup'&&down)shiftQueued=1; if(a==='geardown'&&down)shiftQueued=-1; if(a==='interact'&&down)doInteract(); if(a==='camera'&&down){cycleCamera();} if(a==='horn'&&down&&playerEnt)audio.honk(); },
  touchJoy:(x,y)=>{ touchJoyVec={x,y}; },
  getNews:()=>newsItems,
  refreshHUD:()=>UI.updateHUD(),
  enterHouse:(id)=>{ const p=PROPERTIES.find(x=>x.id===id); if(p) enterHouse(p); },
  openPoi:(id)=>{ const p=POIS.find(x=>x.id===id); if(p) openPoi(p); },
  get insideHouse(){ return insideHouse; },
  onUIAction:(act,arg,el)=>handleAction(act,arg,el),
};
let gpsTarget=null;
window.APP=APP; // acesso para testes/debug e integrações
function applySetting(k,v){
  if(k==='volume'){ S.settings.volume=clamp(parseInt(v)/100,0,1); if(audio.master) audio.master.gain.value=S.settings.volume; }
  if(k==='quality'){ applyQuality(v); }
  if(k==='weather'){ if(v==='auto'){ weatherLock=false; notify('🌤️ Clima automático ligado'); } else { weatherLock=true; S.weather=v; notify('🌦️ Clima definido: '+v); } }
  if(k==='gearmode'){ S.settings.gearMode = v==='manual'?'manual':'auto'; notify('⚙️ Marchas: '+(S.settings.gearMode==='manual'?'MANUAL — . sobe, , desce, X embreagem':'AUTOMÁTICO')); }
  if(k==='traction'){ S.settings.traction = v==='true'; notify('🛞 Controle de tração '+(S.settings.traction?'ligado':'desligado')); }
  if(k==='creative'){ S.settings.creative = v==='true'; notify('🎨 Modo criativo '+(S.settings.creative?'ATIVADO — veículos grátis, sem consumo/multas':'desativado')); }
  if(k==='wallpaper'){ S.settings.wallpaper = v; notify('🖼️ Papel de parede do celular atualizado.'); }
  state.save();
}
function setQuestMarker(p,label){ if(quest) quest.marker=p||null; }
function baseQuest(type,title){
  return {type,title,step:0,objective:'',timer:null,marker:null,tempEnts:[],reward:0,xp:40,fmtObjective:''};
}
function startQuest(q){ 
  if(quest) cleanupQuest(false);
  quest=q; S.questLight={type:q.type,title:q.title};
  APP.setGPS(q.marker||player.pos,q.title);
  notify(`🎯 <b>${q.title}</b>`,'gold');
  UI.updateHUD();
  return q;
}
function cleanupQuest(rewarded){
  if(!quest) return;
  quest.tempEnts?.forEach(e=>{ if(e===playerEnt) return; scene.remove(e.mesh); if(e.passengerMesh) scene.remove(e.passengerMesh); });
  if(quest.passengerMesh){ scene.remove(quest.passengerMesh); quest.passengerMesh=null; }
  if(quest.cargoMesh){ quest.cargoMesh.removeFromParent(); }
  if(quest.towedEnt && quest.towedEnt!==playerEnt){ /* fica estacionado onde estava */ quest.towedEnt.driver='parked'; }
  if(quest.rivals){ quest.rivals.forEach(r=>{ if(r!==playerEnt){ scene.remove(r.mesh); } }); }
  if(quest.customer && quest.customer!==playerEnt){ scene.remove(quest.customer.mesh); }
  tempEntsCleanup(quest);
  quest=null; S.questLight=null; UI.hideDialog();
}
function tempEntsCleanup(q){
  for(let i=tempEnts.length-1;i>=0;i--){ if(q.tempEnts?.includes(tempEnts[i])) tempEnts.splice(i,1); }
}
function bumpDailyProgress(stat,amt){
  S.daily=S.daily||{day:S.day,done:{},progress:{}};
  S.daily.progress=S.daily.progress||{}; S.daily.done=S.daily.done||{};
  S.daily.progress[stat]=(S.daily.progress[stat]||0)+amt;
  for(const ch of DAILY_CHALLENGES){ if(ch.stat===stat && !S.daily.done[ch.id] && S.daily.progress[stat]>=ch.need){ S.daily.done[ch.id]=true; S.money+=ch.reward; S.stats.earned+=ch.reward; notify(`🎯 Desafio diário "${ch.name}" completo! +${fmtBRL(ch.reward)}`,'gold'); audio.cash(); } }
}
function finishQuest(reward,xp){
  if(!quest) return;
  const q=quest;
  const clean = (S._lastFineAt===undefined || elapsed-(S._lastFineAt||0)>30);
  if(reward>0){
    S.money+=reward; S.stats.earned+=reward;
    notify(`💰 <b>${fmtBRL(reward)}</b> — ${q.title} concluído!`,'money'); audio.cash();
  }
  if(xp) state.xpGain(xp,(m,t)=>notify(m,t));
  S.stats.jobs++; if(clean) S.stats.jobsNoFine++;
  // desafios diários (seção 11)
  S.daily=S.daily||{day:S.day,done:{},progress:{}};
  S.daily.progress=S.daily.progress||{}; S.daily.done=S.daily.done||{};
  const bumpDaily=(stat,amt)=>{ S.daily.progress[stat]=(S.daily.progress[stat]||0)+amt;
    for(const ch of DAILY_CHALLENGES){ if(ch.stat===stat && !S.daily.done[ch.id] && (S.daily.progress[stat]||0)>=ch.need){ S.daily.done[ch.id]=true; S.money+=ch.reward; S.stats.earned+=ch.reward; notify(`🎯 Desafio diário "${ch.name}" completo! +${fmtBRL(ch.reward)}`,'gold'); audio.cash(); } } };
  if(q.jobId){ bumpDailyProgress('jobsToday',1); if(clean) bumpDailyProgress('cleanToday',1); }
  S.reputation=clamp(S.reputation+2,0,100);
  if(q.jobId){
    S.jobDone[q.jobId]=(S.jobDone[q.jobId]||0)+1;
    if(S.jobDone[q.jobId]%3===0){ S.jobLevels[q.jobId]=(S.jobLevels[q.jobId]||0)+1; notify(`📈 Nível de <b>${JOBS.find(j=>j.id===q.jobId)?.name}</b> subiu para ${S.jobLevels[q.jobId]}! Pagamentos maiores.`,'gold'); }
    checkAchievements();
  }
  if(q.isStory){
    S.storyIndex++; S.storyDone.push(q.storyId);
    checkAchievements();
    const next=STORY[S.storyIndex];
    if(next){ S.messages.unshift({from:next.npc,text:`“${next.text}” — aceite pelo celular › Missões.`,time:state.clock()}); UI.setBadge(); notify(`📖 Próximo capítulo: <b>${next.cap} — ${next.title}</b> (celular › Missões)`,'gold'); }
    else { pushNews('Herói local conclui saga e vira lenda de Moto City!'); notify('🏆 <b>Campanha concluída!</b> Você é uma lenda de Moto City. Continue trabalhando e correndo!','gold'); }
  }
  // App Trabalho: gorjeta + avaliacao durante o expediente
  const wk=S.work;
  if(wk && wk.status==='shift' && q.jobId && q.jobId===wk.jobId){
    const tip=Math.round(reward*0.15);
    if(tip>0){ S.money+=tip; S.stats.earned+=tip; notify(`⭐ Gorjeta do cliente: +${fmtBRL(tip)} (avaliação ${wk.rating.toFixed(1)} ★)`,'money'); }
    wk.earnedToday=(wk.earnedToday||0)+reward+tip; wk.gigsDone=(wk.gigsDone||0)+1;
    wk.rating=clamp((wk.rating??5)+0.1,1,5); wk.offer=null;
  }
  const title=q.title;
  cleanupQuest(true);
  S.questLight=null;
  state.save(); UI.updateHUD();
}
function failQuest(msg){
  if(!quest) return;
  const wk=S.work;
  if(wk && wk.status==='shift' && quest.jobId && quest.jobId===wk.jobId){
    wk.rating=clamp((wk.rating??5)-0.3,1,5); wk.earnedToday=Math.max(0,(wk.earnedToday||0)-30); wk.offer=null;
    notify(`📉 Cancelar em expediente: avaliação caiu para ${wk.rating.toFixed(1)} ★ e R$ 30 de multa do contratante.`,'bad');
  }
  notify(`❌ ${msg}`,'bad'); pushNews(`Trabalho cancelado: ${quest.title}.`);
  cleanupQuest(false); UI.updateHUD();
}
function spawnPersonAt(x,z,shirt=0xff9800){
  const m=makePerson({shirt,pants:0x263238,helmet:playerEnt?0xff9800:undefined});
  m.position.set(x,0,z); scene.add(m); return m;
}
function vehicleTypeOk(req){
  if(req==='qualquer') return true;
  if(!playerEnt) return false;
  if(req==='moto') return playerEnt.spec.type==='moto';
  if(req==='carro') return playerEnt.spec.type==='carro'||playerEnt.spec.type==='truck';
  if(req==='caminhao') return playerEnt.model==='caminhao';
  if(req==='viatura') return playerEnt.spec.police;
  return true;
}
function vehicleTypeOkForJob(req,e){
  if(req==='qualquer') return true;
  if(!e) return false;
  if(req==='moto') return e.spec.type==='moto';
  if(req==='carro') return e.spec.type==='carro'||e.spec.type==='truck';
  if(req==='caminhao') return e.model==='caminhao';
  if(req==='viatura') return e.spec.police;
  return true;
}
function reqHint(req){ return {moto:'uma MOTO 🏍️',carro:'um CARRO 🚗',caminhao:'um CAMINHÃO 🚚',viatura:'a VIATURA da PM 🚓',qualquer:'qualquer veículo'}[req]||req; }

// construtores de quest
function buildDelivery(opts){
  const q=baseQuest('delivery',opts.title);
  q.jobId=opts.jobId; q.isStory=opts.isStory; q.storyId=opts.storyId;
  q.pickup={...opts.pickup}; q.dest=opts.dest? {...opts.dest}:randomDest(q.pickup,opts.minKm??0.3);
  q.req=opts.req||'qualquer'; q.timer=opts.timed||null; q.timerMax=q.timer;
  q.fixedReward=opts.reward||null; q.fixedXp=opts.xp||null;
  const km=Math.hypot(q.dest.x-q.pickup.x,q.dest.z-q.pickup.z)/1000;
  q.km=km;
  const lvlF=1+((S.jobLevels[opts.jobId]||0)*0.25);
  q.reward=q.fixedReward||Math.round(((opts.base||90)+(opts.perKm||20)*km)*lvlF);
  q.xp=q.fixedXp||Math.round(35+km*45);
  q.step='pickup'; q.marker=q.pickup;
  q.objective=`Pegue a ${opts.cargo||'encomenda'} em <b>${opts.from||'no ponto de coleta'}</b> ${q.req!=='qualquer'?`com ${reqHint(q.req)}`:''} e entregue.`;
  return q;
}
function buildTaxi(opts){
  const q=baseQuest('taxi',opts.title);
  q.jobId=opts.jobId; q.isStory=opts.isStory; q.storyId=opts.storyId;
  q.pickup={...opts.pickup}; q.dest=opts.dest?{...opts.dest}:randomDest(q.pickup,0.35);
  q.req=opts.req||'carro';
  const km=Math.hypot(q.dest.x-q.pickup.x,q.dest.z-q.pickup.z)/1000; q.km=km;
  const lvlF=1+((S.jobLevels[opts.jobId]||0)*0.25);
  q.reward=q.fixedReward||Math.round(((opts.base||60)+(opts.perKm||18)*km)*lvlF);
  q.xp=q.fixedXp||Math.round(35+km*40);
  q.step='pickupPassenger'; q.marker=q.pickup;
  q.objective=`Busque o passageiro no ponto marcado com ${reqHint(q.req)}.`;
  return q;
}
function buildTow(opts){
  const q=baseQuest('tow',opts.title);
  q.jobId=opts.jobId; q.isStory=opts.isStory; q.storyId=opts.storyId;
  q.breakPos=opts.point?{...opts.point}:randomDest(player.pos,0.3);
  q.workshop=POIS.find(p=>p.id==='oficina1');
  const km=Math.hypot(q.workshop.x-q.breakPos.x,q.workshop.z-q.breakPos.z)/1000; q.km=km;
  q.reward=q.fixedReward||Math.round(200+km*26*(1+(S.jobLevels[opts.jobId]||0)*0.25));
  q.xp=q.fixedXp||90;
  q.step='goBreak'; q.marker=q.breakPos;
  q.objective='Chegue ao veículo quebrado com um veículo (para rebocar).';
  // spawna o quebrado
  const models=['carro_popular','caminhonete','moto_popular','carro_sedan'];
  const e=createVehicle(scene,pick(models),{x:q.breakPos.x,z:q.breakPos.z,heading:pick([0,Math.PI/2,Math.PI]),driver:'parked',damage:100,fuel:0});
  cloneMats(e.mesh); addSmoke(e); tempEnts.push(e); q.tempEnts.push(e); q.broken=e;
  return q;
}
function buildPoliceJob(opts){
  const q=baseQuest('police',opts.title);
  q.jobId=opts.jobId; q.isStory=opts.isStory; q.storyId=opts.storyId;
  q.step='getViatura'; q.marker={x:372,z:-132};
  q.reward=opts.reward||450; q.xp=opts.xp||120;
  q.objective='Pegue a viatura estacionada na Delegacia Central.';
  q.policeJob=true;
  return q;
}
function buildFuelJob(opts){
  const q=baseQuest('fuel',opts.title);
  q.jobId=opts.jobId; q.posto=POIS.find(p=>p.id==='posto1');
  q.step='gotoPosto'; q.marker={x:q.posto.x,z:q.posto.z};
  q.reward=opts.reward||420; q.xp=opts.xp||80; q.served=0; q.need=3;
  q.objective='Vá ao Posto Central e assuma a bomba.';
  return q;
}
function buildRace(opts){
  const q=baseQuest('race',opts.title||'Corrida — Grande Prêmio Moto 1');
  q.isStory=opts.isStory; q.storyId=opts.storyId; q.jobId=opts.jobId||null;
  q.step='gotoStart'; q.marker={x:HIGHWAY-6,z:300};
  q.reward=opts.reward||2200; q.xp=opts.xp||160;
  q.cpIndex=0; q.rivals=[]; q.rivalFinished=0; q.started=false;
  q.objective='Vá com seu veículo até a linha de largada (anel rodoviário leste) para alinhar.';
  return q;
}

// ---------- App Trabalho (secao 7) + tutorial (secao 1) ----------
function workState(){
  if(!S.work) S.work={jobId:null,status:'idle',shiftMin:0,earnedToday:0,gigsDone:0,rating:5,history:[],offer:null,lastDay:S.day};
  if(S.work.lastDay!==S.day){ S.work.earnedToday=0; S.work.gigsDone=0; S.work.lastDay=S.day; }
  return S.work;
}
function genWorkOffer(){
  const w=workState(); const job=JOBS.find(j=>j.id===w.jobId); if(!job) return;
  const placePoi=POIS.find(p=>p.name===job.place);
  const pickup=placePoi?{x:placePoi.x,z:placePoi.z}:{x:0,z:0};
  const dest=randomDest(pickup,0.3);
  const km=Math.hypot(dest.x-pickup.x,dest.z-pickup.z)/1000;
  const pay=Math.round((job.base+job.perKm*km)*(1+(S.jobLevels[job.id]||0)*0.25));
  w.offer={dest, km:Math.round(km*10)/10, pay, deadlineMin: job.kind==='delivery'? Math.max(3,Math.round(km*5)):null};
  notify(`📋 Novo pedido (${job.name}): ${km.toFixed(1)} km · ${fmtBRL(pay)}${w.offer.deadlineMin?` · prazo ~${w.offer.deadlineMin} min`:''}. Aceite no app Trabalho.`,'gold');
  state.save();
}
function startTutorial(){
  if(S.tutorialDone || quest) return;
  const q=baseQuest('tutorial','🎓 Tutorial — primeiros passos');
  q.step='walk';
  const startVeh=S.vehicles[0];
  q.marker=startVeh? {x:startVeh.x,z:startVeh.z} : {x:11,z:72};
  q.objective='🚶 Ande até sua moto com <b>WASD/Setas</b> (marcador amarelo).';
  startQuest(q);
}
function startJob(jobId, destOverride=null){
  if(quest?.type==='tutorial'){ S.tutorialDone=true; cleanupQuest(false); notify('🎓 Tutorial concluído — bora trabalhar!','gold'); }
  if(quest){ notify('⚠ Termine ou cancele o trabalho atual para pegar outro (celular › Missões › Cancelar).','bad'); return; }
  const job=JOBS.find(j=>j.id===jobId); if(!job) return;
  UI.closePhone(); UI.hidePanel();
  let q=null;
  const placePoi=POIS.find(p=>p.name===job.place);
  if(job.kind==='delivery'){
    q=buildDelivery({title:job.name+' — entrega',jobId:job.id,pickup:placePoi?{x:placePoi.x,z:placePoi.z}:{x:0,z:0},dest:destOverride||undefined,from:job.place,base:job.base,perKm:job.perKm,req:job.req,timed:job.id==='pizza'?150:null,cargo:job.id==='pizza'?'pizza 🍕':'carga'});
  } else if(job.kind==='taxi'){
    q=buildTaxi({title:job.name+' — corrida',jobId:job.id,pickup:placePoi?{x:placePoi.x,z:placePoi.z}:{x:0,z:0},dest:destOverride||undefined,base:job.base,perKm:job.perKm,req:job.req});
  } else if(job.kind==='tow'){
    q=buildTow({title:'Mecânico — reboque',jobId:job.id});
  } else if(job.kind==='police'){
    q=buildPoliceJob({title:'Policial — ocorrência',jobId:job.id});
  } else if(job.kind==='fuel'){
    q=buildFuelJob({title:'Frentista — turno no posto',jobId:job.id});
  }
  if(q) startQuest(q);
}
function startStoryQuest(){
  if(quest?.type==='tutorial'){ S.tutorialDone=true; cleanupQuest(false); notify('🎓 Tutorial concluído — bem-vindo(a) à campanha!','gold'); }
  else if(quest){ notify('⚠ Conclua o trabalho atual antes do próximo capítulo.','bad'); return; }
  const cap=STORY[S.storyIndex]; if(!cap){ notify('🏆 Campanha concluída!'); return; }
  UI.closePhone(); UI.hidePanel();
  let q=null;
  const point=cap.point? {...cap.point}:{x:0,z:0};
  if(cap.type==='delivery'){
    const req=cap.req||(cap.id==='cap2'?'qualquer':'qualquer');
    q=buildDelivery({title:`📖 ${cap.cap}: ${cap.title}`,isStory:true,storyId:cap.id,pickup:point,dest:cap.to,from:cap.from||cap.npc,reward:cap.reward,xp:cap.xp,timed:cap.timed||null,req:cap.id==='cap7'?'caminhao':'qualquer',cargo:cap.id==='cap2'?'pizza 🍕':cap.id==='cap5'?'remédio 💊':'encomenda'});
  } else if(cap.type==='taxi'){
    q=buildTaxi({title:`📖 ${cap.cap}: ${cap.title}`,isStory:true,storyId:cap.id,pickup:point,dest:cap.to,reward:cap.reward,xp:cap.xp,req:'carro'});
  } else if(cap.type==='tow'){
    q=buildTow({title:`📖 ${cap.cap}: ${cap.title}`,isStory:true,storyId:cap.id,point,fixedReward:cap.reward,fixedXp:cap.xp});
    if(q) q.reward=cap.reward;
  } else if(cap.type==='police'){
    q=baseQuest('policeassist',`📖 ${cap.cap}: ${cap.title}`);
    q.isStory=true; q.storyId=cap.id; q.reward=cap.reward; q.xp=cap.xp;
    q.step='chase'; q.marker={x:548,z:-548};
    q.objective='Persiga o suspeito de moto na rodovia norte e encurrale-o (bata ou feche a frente dele até ele parar).';
    q.suspectSpawnAt={x:420,z:-548};
    spawnSuspect(q);
  } else if(cap.type==='race'){
    q=buildRace({title:`📖 ${cap.cap}: ${cap.title}`,isStory:true,storyId:cap.id,reward:cap.reward,xp:cap.xp});
  }
  if(q) startQuest(q);
}
function spawnSuspect(q){
  const at=q.suspectSpawnAt||{x:300,z:-548};
  const e=createVehicle(scene,pick(['moto_esportiva','moto_popular','carro_esporte']),{x:at.x,z:at.z,heading:Math.PI/2,driver:'suspect',color:0x111111});
  cloneMats(e.mesh); attachDriver(e);
  e.ai={cruise:rand(26,33),hp:0};
  tempEnts.push(e); q.tempEnts.push(e); q.suspect=e;
  q.marker={x:at.x,z:at.z};
}
function startRaceFromUI(){
  if(quest){ notify('⚠ Termine o trabalho atual antes da corrida.','bad'); return; }
  UI.closePhone(); UI.hidePanel();
  const q=buildRace({title:'🏁 Corrida — Grande Prêmio Moto 1'});
  startQuest(q);
  notify('🏁 Vá até a largada no anel rodoviário leste (marcador vermelho).');
}

// atualização da quest
function questInteract(){
  if(!quest) return null;
  const q=quest;
  const near=(p,r)=>{ if(!p) return false; const d1=Math.hypot(p.x-player.pos.x,p.z-player.pos.z); if(d1<r) return true; const vp=playerEnt?.mesh.position; return !!vp && Math.hypot(p.x-vp.x,p.z-vp.z)<r; };
  if(q.type==='delivery'&&q.step==='pickup'&&near(q.pickup,11)){
    if(q.req!=='qualquer'&&playerEnt&&!vehicleTypeOk(q.req)) return {label:`Você precisa de ${reqHint(q.req)} para esta carga`,fn:null};
    if(!playerEnt) return {label:'Traga um veículo para carregar',fn:null};
    return {label:`Carregar ${q.req==='caminhao'?'carga no caminhão':'a encomenda'}`,fn:()=>pickupDelivery()};
  }
  if(q.type==='taxi'&&q.step==='pickupPassenger'&&near(q.pickup,11)){
    if(!playerEnt||!vehicleTypeOk(q.req)) return {label:`Busque o passageiro num ${reqHint(q.req)}`,fn:null};
    return {label:'Passageiro entrando...',fn:()=>boardPassenger()};
  }
  if(q.type==='tow'&&q.step==='goBreak'&&q.broken&&near(q.broken.mesh.position,10)){
    if(!playerEnt) return {label:'Você precisa de um veículo para rebocar',fn:null};
    if(playerEnt===q.broken) return {label:'Esse é o veículo quebrado!',fn:null};
    return {label:'Engatar o reboque',fn:()=>attachTow()};
  }
  if(q.type==='fuel'&&q.step==='serve'){
    return {label:`Atender cliente ${q.served+1}/${q.need} — abastecer`,fn:()=>serveCustomer()};
  }
  if(q.type==='policeassist'&&q.suspect&&near(q.suspect.mesh.position,10)&&Math.abs(q.suspect.speed)<2){
    return {label:'Prender o suspeito',fn:()=>arrestSuspect()};
  }
  if(q.type==='race'&&q.step==='gotoStart'&&near(q.marker,16)&&playerEnt){
    return {label:'Alinhar no grid e LARGAR! 🏁',fn:()=>beginRace()};
  }
  if(q.type==='drag'&&q.step==='gotoStart'&&near(q.marker,16)&&playerEnt){
    return {label:'Alinhar e acelerar! 🏁',fn:()=>beginDrag()};
  }
  if(q.type==='mx'&&q.step==='gotoStart'&&near(q.marker,18)&&playerEnt){
    return {label:'Largar no circuito! 🏍️',fn:()=>beginMX()};
  }
  if(q.type==='stunt'&&q.step==='running'){
    return {label:'Encerrar desafio de manobras',fn:()=>endStunt()};
  }
  return null;
}
function pickupDelivery(){
  const q=quest; if(!q) return;
  // caixa visível
  const box=new THREE.Mesh(new THREE.BoxGeometry(0.7,0.6,0.7),new THREE.MeshStandardMaterial({color:0xb07a3f,roughness:0.9}));
  box.position.set(0,1.5,-0.4); playerEnt.mesh.add(box); q.cargoMesh=box;
  q.step='deliver'; q.marker={...q.dest}; setQuestMarker(q.marker);
  APP.setGPS(q.dest,q.title);
  q.objective=`Entregue no destino marcado (${Math.round(Math.hypot(q.dest.x-q.pickup.x,q.dest.z-q.pickup.z))} m).${q.timer?' Contra o relógio!':''}`;
  notify('📦 Carga a bordo! Siga o marcador amarelo.');
  audio.beep(660,0.12,'triangle',0.15);
}
function boardPassenger(){
  const q=quest; if(!q) return;
  if(!q.passengerMesh){ q.passengerMesh=spawnPersonAt(q.pickup.x+3,q.pickup.z+2,pick([0xe91e63,0x2196f3,0x4caf50])); }
  q.passengerMesh.visible=false;
  q.step='drivePassenger'; q.marker={...q.dest}; setQuestMarker(q.marker);
  APP.setGPS(q.dest,'Passageiro');
  q.objective=`Leve o passageiro ao destino (${(q.km||0).toFixed(1)} km). Dirija com cuidado!`;
  notify('🧍 Passageiro a bordo!'); audio.beep(880,0.1,'triangle',0.14);
}
function attachTow(){
  const q=quest; if(!q||!q.broken) return;
  q.step='towing'; q.towedEnt=q.broken; q.broken.driver='towed';
  q.marker={x:q.workshop.x,z:q.workshop.z}; setQuestMarker(q.marker); APP.setGPS(q.marker,'Oficina do Zé');
  q.objective='Reboque o veículo até a Oficina do Zé (marcador). Devagar nas curvas!';
  notify('🔗 Reboque engatado!'); audio.beep(520,0.15,'square',0.12);
}
function serveCustomer(){
  const q=quest; if(!q) return;
  q.served++;
  const pay=Math.round(q.reward/q.need);
  S.money+=pay; audio.cash();
  notify(`⛽ Cliente atendido +${fmtBRL(pay)} (${q.served}/${q.need})`,'money');
  if(q.customer){ const c=q.customer; scene.remove(c.mesh); tempEnts.splice(tempEnts.indexOf(c),1); q.customer=null; }
  if(q.served>=q.need){ finishQuest(q.reward,q.xp); return; }
  spawnFuelCustomer(q);
}
function spawnFuelCustomer(q){
  const posto=q.posto;
  const model=pick(['carro_popular','caminhonete','carro_sedan']);
  const e=createVehicle(scene,model,{x:posto.x+10,z:posto.z+14,heading:Math.PI,driver:'parked'});
  cloneMats(e.mesh); tempEnts.push(e); q.tempEnts.push(e); q.customer=e;
  q.step='serve'; q.marker={x:e.mesh.position.x,z:e.mesh.position.z}; setQuestMarker(q.marker);
  q.objective=`Atenda o cliente na bomba (${q.served}/${q.need}). Aperte E ao lado do veículo.`;
  APP.setGPS(q.marker,'Cliente no posto');
}
function arrestSuspect(){
  const q=quest; if(!q) return;
  notify('🚔 Suspeito preso! A PM agradece seu apoio.','good');
  pushNews('Suspeito de fuga preso com ajuda de um civil na rodovia norte.');
  S.reputation=clamp(S.reputation+6,0,100);
  finishQuest(q.reward,q.xp);
}
function beginRace(){
  const q=quest; if(!q||!playerEnt) return;
  q.step='racing'; q.started=true; q.timer=0; q.cpIndex=0; q.rivalFinished=0;
  // rivais
  q.rivals=[];
  const models=['moto_esportiva','carro_esporte','moto_corrida'];
  models.forEach((m,i)=>{
    const e=createVehicle(scene,m,{x:HIGHWAY-6-(i%2)*4,z:318+i*11,heading:Math.PI,driver:'rival',color:pick([0xc62828,0x1565c0,0xffc107])});
    cloneMats(e.mesh); attachDriver(e);
    e.ai={cp:0,cruise:rand(31,38),finished:false};
    tempEnts.push(e); q.tempEnts.push(e); q.rivals.push(e);
  });
  q.marker={...RACE_CPS[0]}; setQuestMarker(q.marker);
  q.objective=`🏁 LARGADA! Passe pelos checkpoints (${q.cpIndex+1}/16).`;
  notify('🏁 <b>LARGOU!</b> Siga o checkpoint vermelho no anel rodoviário!','gold');
  audio.honk(); audio.beep(440,0.4,'square',0.15);
  gpsTarget={x:RACE_CPS[0].x,z:RACE_CPS[0].z,label:'Checkpoint 1/16'};
}
function updateQuest(dt){
  if(!quest) return;
  const q=quest;
  // timer missões cronometradas
  if(q.timer!==undefined&&q.timer!==null&&q.step!=='pickup'){
    q.timer-=dt;
  }
  const near=(p,r)=>{ if(!p) return false; if(Math.hypot(p.x-player.pos.x,p.z-player.pos.z)<r) return true; const vp=playerEnt?.mesh.position; return !!vp && Math.hypot(p.x-vp.x,p.z-vp.z)<r; };
  if(q.type==='tutorial'){
    if(q.step==='walk' && !playerEnt && q.marker && near(q.marker,5)){
      q.step='enter'; q.marker=null;
      q.objective='🏍️ Aperte <b>E</b> para subir na sua moto.';
    } else if(q.step==='enter' && playerEnt){
      q.step='phone'; q.marker=null;
      q.objective='📱 Abra o celular com <b>P</b> › Missões e aceite o <b>Capítulo 1</b>.';
    } else if(q.step==='phone'){
      // conclui ao aceitar a missao/bico (hooks em startStoryQuest/startJob) ou pelo botao Pular
      if(!UI.phoneOpen()) q.objective='📱 Abra o celular com <b>P</b> › Missões e aceite o <b>Capítulo 1</b> (ou pule abaixo).';
    }
    return;
  }
  if(q.type==='delivery'){
    if(q.step==='deliver'&&near(q.dest,12)&&playerEnt){
      let reward=q.reward;
      if(q.timerMax){ reward=Math.round(q.reward*(q.timer>0?1:0.55)); if(q.timer>0){ const bonus=Math.round(q.reward*0.25); reward+=bonus; notify(`⏱ Chegou no prazo! Bônus +${fmtBRL(bonus)}`,'money'); } }
      if(q.req==='moto') S.stats.deliveries++;
      finishQuest(reward,q.xp);
      return;
    }
  }
  if(q.type==='taxi'){
    if(q.step==='drivePassenger'){
      if(q.passengerMesh&&playerEnt){ q.passengerMesh.position.copy(playerEnt.mesh.position); q.passengerMesh.position.y=0.5; q.passengerMesh.rotation.y=playerEnt.heading; }
      if(near(q.dest,13)&&playerEnt){
        let reward=q.reward;
        // cuidado: batidas recentes reduzem? simples: se dano alto, desconto
        if(playerEnt.damage>55){ reward=Math.round(reward*0.7); notify('🧍 Passageiro reclamou da direção... -30%','bad'); }
        if(q.passengerMesh){ q.passengerMesh.visible=true; q.passengerMesh.position.set(q.dest.x+3,0,q.dest.z+2); }
        finishQuest(reward,q.xp);
        return;
      }
    }
    if(q.step==='pickupPassenger'&&!q.passengerMesh&&near(q.pickup,30)){
      q.passengerMesh=spawnPersonAt(q.pickup.x+2,q.pickup.z+2,pick([0xe91e63,0x2196f3,0x4caf50,0xffeb3b]));
    }
  }
  if(q.type==='tow'){
    if(q.step==='towing'&&q.towedEnt&&playerEnt&&playerEnt!==q.towedEnt){
      const b=q.towedEnt, f=forwardOf(playerEnt.heading);
      const back={x:playerEnt.mesh.position.x-f.x*(playerEnt.spec.len/2+b.spec.len/2+2.2), z:playerEnt.mesh.position.z-f.z*(playerEnt.spec.len/2+b.spec.len/2+2.2)};
      b.mesh.position.x=lerp(b.mesh.position.x,back.x,clamp(dt*3.2,0,1));
      b.mesh.position.z=lerp(b.mesh.position.z,back.z,clamp(dt*3.2,0,1));
      b.heading=angleLerp(b.heading,playerEnt.heading,clamp(dt*3,0,1)); b.mesh.rotation.y=b.heading; b.speed=playerEnt.speed;
      if(near({x:q.workshop.x,z:q.workshop.z},17)){
        q.towedEnt.driver='parked'; q.towedEnt=null;
        finishQuest(q.reward,q.xp); return;
      }
    }
  }
  if(q.type==='police'){
    if(q.step==='getViatura'){
      if(!q.vehicle){
        // cria viatura na delegacia se ainda não existe
        if(!q.spawnedViatura){
          const d=POIS.find(p=>p.id==='deleg1');
          const v=createVehicle(scene,'viatura',{x:d.x+8,z:d.z+4,heading:Math.PI/2,driver:'parked',color:0xffffff});
          cloneMats(v.mesh); v.lightbars=[]; v.mesh.traverse(o=>{ if(o.name.startsWith('lightbar')) v.lightbars.push(o.material); });
          tempEnts.push(v); q.tempEnts.push(v); q.vehicle=v; q.spawnedViatura=true;
          notify('🚓 Sua viatura está estacionada na delegacia (marcador). Entre nela e aperte E na ocorrência.');
        }
        q.marker={x:q.vehicle.mesh.position.x,z:q.vehicle.mesh.position.z}; setQuestMarker(q.marker);
      }
      if(playerEnt===q.vehicle){
        q.step='chase'; q.policeJob=true;
        q.suspectSpawnAt={x:rand(200,400),z:-548};
        spawnSuspect(q); APP.setGPS(q.marker,'Perseguição!');
        q.objective='Persiga o suspeito na rodovia e encurrale-o até parar (bata na traseira ou feche a frente). Aperte E perto dele para prender.';
        notify('🚔 Ocorrência! Suspeito em fuga na rodovia norte!','bad'); audio.setSiren(true,0.06);
      }
    }
  }
  if((q.type==='police'||q.type==='policeassist')&&q.suspect){
    const s=q.suspect;
    updateSuspectDriving(s,dt);
    // marcador segue o suspeito
    q.marker={x:s.mesh.position.x,z:s.mesh.position.z}; setQuestMarker(q.marker);
    if(playerEnt) gpsTarget={x:s.mesh.position.x,z:s.mesh.position.z,label:'Suspeito'};
    const nearSuspect=Math.hypot(s.mesh.position.x-player.pos.x,s.mesh.position.z-player.pos.z)<22;
    const blockedTime=(q._blockT||0);
    if(nearSuspect&&Math.abs(s.speed)<2.5){
      q._blockT=blockedTime+dt;
      q.objective=`Suspeito encurralado! Segure ${Math.max(0,3-q._blockT).toFixed(1)}s... (fique perto)`;
      if(q._blockT>2.4){ q.objective='Suspeito parado — aperte E para prender!'; }
    } else { q._blockT=0; if(!q.objective.includes('aperte E')) q.objective='Persiga o suspeito e encurrale-o até ele parar. Bata na traseira para danificá-lo.'; }
    if(s.damage>=60 && Math.abs(s.speed)<4 && nearSuspect) q._blockT=(q._blockT||0)+dt*2;
  }
  if(q.type==='fuel'){
    if(q.step==='gotoPosto'&&near(q.marker,20)){
      q.step='serve'; spawnFuelCustomer(q);
      notify('⛽ Turno iniciado! Atenda os clientes na bomba (E).');
    }
  }
  if(q.type==='race'){
    if(q.step==='gotoStart'&&playerEnt&&near(q.marker,14)){
      // alinhamento automático próximo: avisa para apertar E (interact)
      q.objective='Você está no grid! Aperte <b>E</b> para LARGAR! 🏁';
    }
    if(q.step==='racing'){
      q.timer+=dt;
      // jogador checkpoints
      const cp=RACE_CPS[q.cpIndex];
      if(cp&&Math.hypot(cp.x-player.pos.x,cp.z-player.pos.z)<22){
        q.cpIndex++;
        audio.beep(1200,0.12,'triangle',0.16);
        if(q.cpIndex>=RACE_CPS.length){
          const rank=1+q.rivalFinished;
          const rewards=[3000,1800,1000,600]; const reward=Math.round((rewards[rank-1]||400)*(q.isStory?1.6:1));
          if(rank===1){ S.stats.racesWon++; const fixed=q.isStory?q.reward:reward; finishQuest(fixed,q.xp); notify(`🏆 <b>VOCÊ VENCEU O GRANDE PRÊMIO!</b> Tempo ${fmtTime(q.timer)}`,'gold'); }
          else { notify(`🏁 Você terminou em ${rank}º! Tempo ${fmtTime(q.timer)}`,'good'); finishQuest(q.isStory?q.reward:reward,q.xp); }
          checkAchievements();
          return;
        }
        const next=RACE_CPS[q.cpIndex];
        q.marker={...next}; setQuestMarker(q.marker);
        gpsTarget={x:next.x,z:next.z,label:`Checkpoint ${q.cpIndex+1}/16`};
        q.objective=`🏁 Checkpoint ${q.cpIndex}/16 · ${fmtTime(q.timer)}`;
      } else {
        q.objective=`🏁 Checkpoint ${q.cpIndex+1}/16 · ${fmtTime(q.timer)} — siga o marcador vermelho!`;
      }
      // rivais
      for(const r of q.rivals||[]){
        if(r.ai.finished) continue;
        const target=RACE_CPS[r.ai.cp];
        if(!target){ r.ai.finished=true; q.rivalFinished++; notify('🏁 Um rival cruzou a linha de chegada!','bad'); continue; }
        driveTo(r,target,r.ai.cruise,dt,true);
        r.mesh.position.x=clamp(r.mesh.position.x,-575,575); r.mesh.position.z=clamp(r.mesh.position.z,-575,575);
        if(Math.hypot(target.x-r.mesh.position.x,target.z-r.mesh.position.z)<24) r.ai.cp++;
      }
    }
  }
  if(q.type==='drag'&&q.step==='running'&&playerEnt){
    q.timer=(q.timer||0)+dt;
    const vp=playerEnt.mesh.position;
    const passed=Math.hypot(DRAG_END.x-vp.x,DRAG_END.z-vp.z)<16 || Math.hypot(DRAG_END.x-player.pos.x,DRAG_END.z-player.pos.z)<16;
    q.objective=`🏁 Arrancada: ${q.timer.toFixed(2)}s — até a linha dos 400 m!`;
    if(passed){ finishDrag(); return; }
    if(q.timer>25){ notify('⏱️ Tempo esgotado na arrancada.','bad'); finishQuest(0,0); return; }
  }
  if(q.type==='mx'&&q.step==='running'&&playerEnt){
    q.timer=(q.timer||0)+dt;
    const cp=(MX_CPS||[])[q.cpIndex];
    const vp2=playerEnt.mesh.position;
    if(cp&&(Math.hypot(cp.x-vp2.x,cp.z-vp2.z)<20 || Math.hypot(cp.x-player.pos.x,cp.z-player.pos.z)<20)){
      q.cpIndex++; audio.beep(1200,0.12,'triangle',0.16);
      if(q.cpIndex>=(MX_CPS||[]).length){ finishQuest(q.reward,q.xp); notify(`🏍️ Circuito completo em ${q.timer.toFixed(1)}s! +${fmtBRL(q.reward)}`,'gold'); return; }
      const nxt=MX_CPS[q.cpIndex]; if(nxt){ q.marker={...nxt}; setQuestMarker(q.marker); gpsTarget={x:nxt.x,z:nxt.z,label:`Checkpoint ${q.cpIndex+1}/${MX_CPS.length}`}; }
    }
    q.objective=`🏍️ Motocross ${q.cpIndex}/${MX_CPS.length} · ${q.timer.toFixed(1)}s — siga o marcador!`;
  }
  if(q.type==='stunt'&&q.step==='running'&&playerEnt){
    q.timer=(q.timer||0)+dt;
    const e=playerEnt;
    const wheelie=e.wheelie||0, slip=Math.abs(e.slip||0), air=e.mesh.position.y>1.2;
    let pts=0;
    if(Math.abs(e.speed)>3&&wheelie>0.25) pts+=Math.round(dt*22*wheelie);
    if(Math.abs(e.speed)>5&&slip>0.55) pts+=Math.round(dt*16*slip);
    if(air) pts+=Math.round(dt*30);
    q.score=(q.score||0)+pts;
    const remain=Math.max(0,(q.duration||60)-q.timer);
    q.objective=`🛞 Manobras: ${q.score} pontos · ${remain.toFixed(0)}s — empina (Shift), derrapa e pula!`;
    if(q.timer>=(q.duration||60)) endStunt();
  }
  // marcador pulsante genérico: mantém gps no marcador da quest quando não é race/perseguição
  if(q.marker&&q.type!=='race'&&q.type!=='police'&&q.type!=='policeassist'){
    gpsTarget={x:q.marker.x,z:q.marker.z,label:q.title};
  }
}
function startDrag(){
  if(quest?.type==='tutorial'){ S.tutorialDone=true; cleanupQuest(false); }
  if(quest){ notify('⚠ Termine o trabalho atual primeiro.','bad'); return; }
  if(!playerEnt){ notify('🏁 Entre num veículo para disputar a arrancada.','bad'); return; }
  const q=baseQuest('drag','🏁 Arrancada — 400 m');
  q.step='gotoStart'; q.marker={...DRAG_START}; q.reward=800; q.xp=60; q.timer=0;
  q.objective='Vá até a linha de largada da arrancada (rodovia norte, x=120).';
  startQuest(q);
}
function beginDrag(){
  const q=quest; if(!q) return;
  q.step='running'; q.timer=0;
  q.marker={...DRAG_END}; setQuestMarker(q.marker);
  APP.setGPS(DRAG_END,'Linha de chegada (400 m)');
  q.objective='🏁 VERDE! Acelere até o fim da reta!';
  audio.honk(); audio.beep(660,0.3,'square',0.16);
}
function finishDrag(){
  const q=quest; if(!q) return;
  const t=Math.max(1,Math.round((q.timer||0)*1000));
  const best=S.bestDrag||Infinity;
  const isBest=t<best; if(isBest) S.bestDrag=t;
  const bonus=isBest?300:0;
  notify(`🏁 <b>${(q.timer).toFixed(2)}s</b> nos 400 m! ${isBest?'🏆 Novo recorde! +'+fmtBRL(bonus):'Recorde: '+(best/1000).toFixed(2)+'s'} +${fmtBRL(q.reward+bonus)}`,'gold');
  finishQuest(q.reward+bonus,q.xp);
  state.save();
}
function startMX(){
  if(quest?.type==='tutorial'){ S.tutorialDone=true; cleanupQuest(false); }
  if(quest){ notify('⚠ Termine o trabalho atual primeiro.','bad'); return; }
  if(!playerEnt){ notify('🏍️ Entre numa moto para o motocross.','bad'); return; }
  const q=baseQuest('mx','🏍️ Motocross da Serra');
  q.step='gotoStart'; q.marker={...(MX_CPS[0]||{x:-492,z:-492})}; q.reward=700; q.xp=80; q.timer=0; q.cpIndex=0;
  q.objective='Vá até a largada do circuito na serra noroeste.';
  startQuest(q);
}
function beginMX(){
  const q=quest; if(!q) return;
  q.step='running'; q.cpIndex=1; q.timer=0;
  const nxt=MX_CPS[Math.min(1,MX_CPS.length-1)]||MX_CPS[0];
  q.marker={...nxt}; setQuestMarker(q.marker);
  APP.setGPS(nxt,'Checkpoint 2/'+MX_CPS.length);
  q.objective='🏍️ Largou! Passe pelos checkpoints da serra!';
  audio.honk();
}
function startStunt(){
  if(quest?.type==='tutorial'){ S.tutorialDone=true; cleanupQuest(false); }
  if(quest){ notify('⚠ Termine o trabalho atual primeiro.','bad'); return; }
  if(!playerEnt){ notify('🛞 Entre num veículo para o desafio de manobras.','bad'); return; }
  const nearZone=Math.hypot(player.pos.x-(STUNT_ZONE?.x??492),player.pos.z-(STUNT_ZONE?.z??132))<(STUNT_ZONE?.r||45);
  if(!nearZone){ notify('🛞 Vá até a Praça de Manobras (leste) para começar.','bad'); APP.setGPS({x:STUNT_ZONE?.x??492,z:STUNT_ZONE?.z??132},'Praça de Manobras'); return; }
  const q=baseQuest('stunt','🛞 Desafio de Manobras');
  q.step='running'; q.timer=0; q.duration=60; q.score=0; q.reward=0; q.xp=100;
  q.marker={x:STUNT_ZONE.x,z:STUNT_ZONE.z};
  q.objective='🛞 60s de manobras: empina, derrapa e pula!';
  startQuest(q);
  notify('🛞 <b>Desafio de manobras!</b> Empina (Shift), freio de mão nas curvas e voe nas rampas!','gold');
}
function endStunt(){
  const q=quest; if(!q) return;
  const score=q.score||0;
  const best=S.bestStunt||0; const isBest=score>best; if(isBest) S.bestStunt=score;
  const reward=Math.round(score*2.2)+(isBest?200:0);
  notify(`🛞 Manobras: <b>${score} pontos</b> → ${fmtBRL(reward)}${isBest?' (recorde! 🏆)':''}`,'gold');
  finishQuest(reward,q.xp||100);
  state.save();
}
function fmtTime(t){ const m=Math.floor(t/60),s=Math.floor(t%60); return m+':'+String(s).padStart(2,'0'); }
// direção automática simples para um ponto (rivais/suspeito)
function driveTo(e,target,cruiseMs,dt,wet=false){
  const p=e.mesh.position;
  const desired=Math.atan2(target.x-p.x,target.z-p.z);
  const diff=angleDiff(e.heading,desired);
  const steer=clamp(diff*1.8,-1,1);
  let throttle=1,brake=0;
  if(e.speed>cruiseMs){ throttle=0.2; brake=0.35; }
  if(Math.abs(diff)>0.9){ throttle=0.55; brake=Math.max(brake,0.25); }
  if(e.fuel<=0){ throttle=0; }
  drivePhysics(e,throttle*(e.fuel>0?1:0),brake,steer,dt,{wet});
  collideCircle(world.colliders,p,e.radius);
}
function updateSuspectDriving(s,dt){
  // foge pelos cruzamentos: mira próximo cruzamento, evitando voltar
  const p=s.mesh.position;
  if(!s.ai.target||Math.hypot(s.ai.target.x-p.x,s.ai.target.z-p.z)<14){
    const roads=[-480,-360,-240,-120,0,120,240,360,480];
    const f=forwardOf(s.heading); const vertical=Math.abs(f.z)>Math.abs(f.x);
    const nxt=(v,sg)=>{ const arr=sg>0?roads:[...roads].reverse(); return arr.find(r=>sg>0?r>v+10:r<v-10)??(sg>0?540:-540); };
    let tx=p.x,tz=p.z;
    if(vertical) tz=nxt(p.z,Math.sign(f.z)||1); else tx=nxt(p.x,Math.sign(f.x)||1);
    // 30% curva
    if(Math.random()<0.3){ s.heading=angleNorm(s.heading+(Math.random()>0.5?Math.PI/2:-Math.PI/2)); }
    s.ai.target={x:tx,z:tz};
  }
  // dano alto = motor morre
  const cruise=s.damage>=60? 0 : (s.ai.cruise||28);
  driveTo(s,s.ai.target,cruise,dt,isWet());
  if(s.damage>=60&&Math.abs(s.speed)<1){ /* parado aguardando prisão */ }
}

// Alvo das acoes de preparacao (upgrades, pecas, estetica, manutencao):
//   "idDoVeiculo|resto"  -> app Veiculos do celular (qualquer veiculo da garagem)
//   "resto" (ou vazio)   -> painel da oficina (veiculo atual)
function tuneTarget(a){
  if(typeof a==='string' && a.includes('|')){
    const i=a.indexOf('|'); const vid=a.slice(0,i), rest=a.slice(i+1);
    const v=ownedEnts.find(e=>e.id===vid); if(!v) return null;
    return {v, arg:rest};
  }
  if(typeof a==='string'){ const own=ownedEnts.find(e=>e.id===a); if(own) return {v:own, arg:''}; }
  return playerEnt? {v:playerEnt, arg:a===undefined||a===null?'':String(a)} : null;
}
function refreshTune(){
  refreshPanel();
  if(UI.phoneOpen()) UI.renderPhone(UI.currentPhoneApp?UI.currentPhoneApp():'veiculos');
}
// ---------- ações da UI ----------
function handleAction(act,arg,el){
  const a=arg;
  switch(act){
    case 'phone-home': UI.renderPhone('home'); break;
    case 'dialog-close': UI.hideDialog(); break;
    case 'bank-deposit': { const v=parseInt(a); if(S.money>=v){ S.money-=v; S.bank+=v; state.logTx('Depósito na poupança',v,'Poupança'); notify(`🏦 Depositado ${fmtBRL(v)}`,'money'); audio.cash(); } else notify('💸 Saldo insuficiente na conta.','bad'); state.save(); break; }
    case 'bank-withdraw': { const v=parseInt(a); if(S.bank>=v){ S.bank-=v; S.money+=v; state.logTx('Saque da poupança',v,'Conta'); notify(`💵 Sacado ${fmtBRL(v)}`,'money'); audio.cash(); } else notify('💸 Saldo insuficiente na poupança.','bad'); state.save(); break; }
    case 'bank-loan': { const v=parseInt(a); S.bank+=v; S.debt=(S.debt||0)+v; state.logTx('Empréstimo recebido',v,'Poupança'); notify(`🏦 Empréstimo de ${fmtBRL(v)} creditado na poupança. Juros de 8%/dia — pague logo!`,'money'); audio.cash(); state.save(); break; }
    case 'bank-payloan': { const d=S.debt||0; const pay=Math.min(d,S.bank); if(pay>0){ S.bank-=pay; S.debt-=pay; state.logTx('Pagamento de empréstimo',-pay,'Poupança'); notify(`✅ Empréstimo quitado: ${fmtBRL(pay)}`,'money'); } else if(S.money>0){ const p2=Math.min(d,S.money); S.money-=p2; S.debt-=p2; state.logTx('Pagamento de empréstimo',-p2,'Conta'); notify(`✅ Empréstimo quitado: ${fmtBRL(p2)}`,'money'); } else notify('💸 Sem saldo para pagar o empréstimo.','bad'); state.save(); break; }
    case 'contact-call': {
      const responses={'Tio Beto':'“Fala, sobrinho! Traz a moto pra oficina quando bater. E ó: não cai na mão da PM de bobeira.”','Dona Marta':'“Olá! Pizza saindo do forno, entregador. Bora trampar!”','Sargento Rocha':'“190 na escuta. Ocorrência no anel rodoviário norte precisando de apoio civil...”','Lúcia':'“Oi! A Vila Alta agradece quem ajuda por aqui.”','Gerente Truckplan':'“Carga tá no pátio. Caminhão bom, estrada boa, pagamento ótimo.”','SAMU':'“SAMU 192. Descreva o local — a ambulância está a caminho da sua ocorrência.”','Seu Jorge':'“Alô! O táxi tá chamando, hein.”'};
      S.calls=S.calls||[]; S.calls.unshift({name:a, time:`Dia ${S.day} ${state.clock()}`, dur:pick(['12s','24s','37s','48s','1m05s'])});
      S.calls=S.calls.slice(0,20);
      UI.showDialog('📞 '+a, responses[a]||'“Alô? Quem fala?”',[{label:'Desligar',act:'dialog-close',primary:true}]);
      S.messages.unshift({from:a,text:'Chamada realizada pelo celular.',time:state.clock()}); UI.setBadge();
      break; }
    case 'gps-set': { const p=POIS.find(x=>x.id===a); if(p) APP.setGPS({x:p.x,z:p.z},p.name); UI.closePhone(); break; }
    case 'gps-clear': gpsTarget=null; notify('🗺️ GPS limpo.'); break;
    case 'gps-veh': { const e=ownedEnts.find(x=>x.id===a); if(e){ APP.setGPS({x:e.mesh.position.x,z:e.mesh.position.z}, e.spec.name+' ('+e.plate+')'); UI.closePhone(); } break; }
    case 'job-start': startJob(a); break;
    case 'story-start': {
      const cap=STORY[S.storyIndex]; if(!cap) break;
      UI.showDialog(`${cap.npc} — ${cap.cap}`,`“${cap.text}”\n\n💰 Recompensa: ${fmtBRL(cap.reward)} · +${cap.xp} XP`,[{label:'Aceitar missão',act:'story-accept',arg:'1',primary:true},{label:'Agora não',act:'dialog-close'}]);
      break; }
    case 'story-accept': UI.hideDialog(); startStoryQuest(); break;
    case 'quest-cancel': failQuest('Trabalho cancelado. O contratante ficou chateado.'); break;
    case 'race-start': startRaceFromUI(); break;
    case 'drag-start': { UI.hidePanel(); startDrag(); break; }
    case 'mx-start': { UI.hidePanel(); startMX(); break; }
    case 'stunt-start': { UI.hidePanel(); startStunt(); break; }
    case 'toll-pay': {
      const poi=POIS.find(p=>p.id===a);
      if(poi&&playerEnt&&playerEnt.spec.police){ notify('🚓 Viatura isenta de pedágio. Siga!','good'); break; }
      if(!state.spend(12)){ notify('💸 Pedágio custa R$ 12 — sem saldo, a cancela não abre (fure por sua conta e risco...).','bad'); break; }
      const today=S.tollDay||{}; today[(S.day||1)+':'+(a||'')]=true; S.tollDay=today;
      notify('🛣️ Pedágio pago (-R$ 12). Boa viagem!','money'); audio.cash(); state.save(); break; }
    case 'toll-run': {
      notify('🚨 Você furou o pedágio!','bad');
      addInfraction('toll_'+(a||''),'Furou o pedágio',2,validatedFine(240));
      state.save(); break; }
    case 'serra-photo': {
      APP.setCamMode('photo');
      notify('📸 Modo foto ligado! Aperte 📷 para salvar o pôr do sol da serra.','gold'); break; }
    case 'fines-pay': {
      const un=state.unpaidFines(); const tot=un.reduce((x,f)=>x+f.amount,0);
      if(!un.length){ notify('✅ Nenhuma multa pendente.'); break; }
      if(S.money>=tot){ S.money-=tot; un.forEach(f=>f.paid=true); notify(`🧾 Multas pagas: ${fmtBRL(tot)}`,'money'); audio.cash(); }
      else if(S.bank>=tot-S.money){ const fromBank=tot-S.money; S.money=0; S.bank-=fromBank; un.forEach(f=>f.paid=true); notify(`🧾 Multas pagas: ${fmtBRL(tot)} (usando poupança)`,'money'); }
      else notify(`💸 Faltam ${fmtBRL(tot-(S.money+S.bank))} para quitar as multas. Trabalhe pelo celular!`,'bad');
      state.save(); refreshPanel(); break; }
    case 'surrender': {
      const un=state.unpaidFines(); const tot=Math.round(un.reduce((x,f)=>x+f.amount,0)*0.8);
      if(state.spend(tot)){ un.forEach(f=>f.paid=true); notify(`🚔 Você se entregou e pagou ${fmtBRL(tot)} (20% de desconto). Ficha limpa... por enquanto.`,'good'); }
      else notify('💸 Sem dinheiro para o acordo. Trabalhe e volte.','bad');
      S.wanted=0; S.wantedPoints=0; UI.hidePanel(); state.save(); break; }
    case 'emerg-police': {
      UI.closePhone();
      if(S.wanted>0){ caughtByPolice(); }
      else { const d=POIS.find(p=>p.id==='deleg1'); APP.setGPS({x:d.x,z:d.z},'Delegacia Central'); UI.showDialog('👮 Polícia (190)','“Aqui é o COPOM. Nenhuma ocorrência contra você no momento, cidadão. Se precisar de ajuda, a delegacia fica marcada no GPS. E dirige direito, hein!”',[{label:'Entendido',act:'dialog-close',primary:true}]); }
      break; }
    case 'emerg-samu': {
      UI.closePhone();
      if(S.money<150){ notify('💸 O SAMU custa R$ 150 — sem saldo. Vá ao hospital quando puder.','bad'); break; }
      S.money-=150; S.health=100; S.hunger=clamp(S.hunger+10,0,100);
      notify('🚑 SAMU chegou e te tratou! Saúde restaurada. (-R$ 150)','good'); audio.cash();
      pushNews('SAMU atendeu cidadão em Moto City.');
      break; }
    case 'emerg-mechanic': {
      UI.closePhone();
      const target=playerEnt&&playerEnt.owned?playerEnt:ownedEnts.find(e=>e!==playerEnt);
      if(!target){ notify('🔧 Você não tem veículo para o guincho. Pegue o seu primeiro veículo na concessionária!','bad'); break; }
      if(S.money<300&&(S.money+S.bank)<300){ notify('💸 Guincho custa R$ 300.','bad'); break; }
      if(S.money>=300) S.money-=300; else { S.bank-=300-S.money; S.money=0; }
      target.damage=0; target.speed=0; target.oil=100; target.brakeWear=100; target.tireFlat=false; if(target.vel) target.vel={x:0,z:0};
      target.mesh.position.set(player.pos.x+8,0,player.pos.z+6); target.heading=player.heading;
      notify(`🔧 Guincho levou <b>${target.spec.name}</b> e o devolveu reparado! (-R$ 300)`,'money'); audio.cash();
      syncOwned(); state.save(); break; }
    case 'emerg-fuel': {
      UI.closePhone();
      const target=playerEnt;
      if(!target){ notify('⛽ Entre no veículo para receber combustível.','bad'); break; }
      if(S.money<200){ notify('💸 Guincho de combustível custa R$ 200.','bad'); break; }
      S.money-=200; target.fuel=Math.min(target.spec.tank,target.fuel+25);
      notify(`⛽ Guincho entregou 25L. (-R$ 200)`,'money'); audio.cash(); break; }
    case 'radio-set': S.settings.radio=a; notify('📻 Estação trocada.'); state.save(); break;
    case 'radio-toggle': S.settings.music=!S.settings.music; notify(S.settings.music?'📻 Rádio ligado':'🔇 Rádio desligado'); state.save(); break;
    case 'food-buy': {
      const f=FOODS.find(x=>x.id===a); if(!f) break;
      if(!state.spend(f.price)){ notify('💸 Dinheiro insuficiente.','bad'); break; }
      S.hunger=clamp(S.hunger+f.hunger,0,100); S.thirst=clamp(S.thirst+f.thirst,0,100); S.energy=clamp(S.energy+f.energy,0,100);
      notify(`😋 ${f.name}: fome ${Math.round(S.hunger)}% · sede ${Math.round(S.thirst)}% · energia ${Math.round(S.energy)}%`,'good'); audio.cash();
      break; }
    case 'outfit-buy': {
      const o=OUTFITS.find(x=>x.id===a); if(!o) break;
      if(S.outfit===a){ notify('Você já está vestindo este visual.'); break; }
      S.ownedOutfits=S.ownedOutfits||{};
      if(S.ownedOutfits[a]){ S.outfit=a; applyOutfit(); applyCharacter(); applyAccessories(); notify(`👕 Vestindo <b>${o.name}</b> (já é seu).`,'good'); refreshPanel(); state.save(); break; }
      if(!state.spend(o.price)){ notify('💸 Dinheiro insuficiente.','bad'); break; }
      S.ownedOutfits[a]=true;
      S.outfit=a; applyOutfit(); applyCharacter(); applyAccessories(); notify(`👕 Novo visual: <b>${o.name}</b>! Agora é seu no guarda-roupa.`,'good'); audio.cash(); refreshPanel(); state.save(); break; }
    case 'outfit-wear': {
      if(!S.ownedOutfits?.[a] && S.outfit!==a) break;
      S.outfit=a; applyOutfit(); applyCharacter(); applyAccessories();
      notify('👕 Visual trocado no guarda-roupa.','good'); refreshPanel(); state.save(); break; }
    case 'acc-glasses': {
      if(!state.spend(150)){ notify('💸 Óculos custam R$ 150.','bad'); break; }
      S.accessories=S.accessories||{}; S.accessories.glasses=true; applyAccessories();
      notify('🕶️ Óculos escuros novos!','good'); audio.cash(); refreshPanel(); state.save(); break; }
    case 'acc-glasses-off': S.accessories.glasses=false; applyAccessories(); refreshPanel(); state.save(); break;
    case 'acc-gloves': {
      const cores=[0,0x212121,0xc62828,0x1565c0,0x795548];
      const cur=S.accessories?.gloves||0; const nxt=cores[(cores.indexOf(cur)+1)%cores.length];
      if(!cur && nxt){ if(!state.spend(90)){ notify('💸 Luvas custam R$ 90.','bad'); break; } audio.cash(); }
      S.accessories=S.accessories||{}; S.accessories.gloves=nxt; applyAccessories();
      notify(nxt?'🧤 Luvas de pilotagem equipadas.':'🧤 Luvas guardadas.','good'); refreshPanel(); state.save(); break; }
    case 'acc-cap': {
      const cores=[0,0xc62828,0x1565c0,0x2e7d32,0x212121,0xffc107];
      const cur=S.accessories?.cap||0; const nxt=cores[(cores.indexOf(cur)+1)%cores.length];
      if(!cur && nxt){ if(!state.spend(120)){ notify('💸 Boné custa R$ 120.','bad'); break; } audio.cash(); }
      S.accessories=S.accessories||{}; S.accessories.cap=nxt; applyAccessories();
      notify(nxt?'🧢 Boné novo!':'🧢 Boné guardado.','good'); refreshPanel(); state.save(); break; }
    case 'fridge-snack': {
      if(S.fridgeDay===S.day){ notify('🧊 Já pegou o lanche de hoje. Coma no mercado ou cozinhe no fogão.'); break; }
      S.fridgeDay=S.day; S.hunger=clamp(S.hunger+35,0,100); S.thirst=clamp(S.thirst+25,0,100);
      notify('🧊 Lanche da geladeira: fome e sede recuperadas.','good'); refreshPanel(); state.save(); break; }
    case 'heal': {
      const full=a==='full', cost=full?250:120;
      if(!state.spend(cost)){ notify('💸 Dinheiro insuficiente para o tratamento.','bad'); break; }
      S.health=clamp(full?100:S.health+50,0,100);
      notify(full?'🏥 Tratamento completo! Saúde 100%.':'🏥 Emergência tratada. Saúde '+Math.round(S.health)+'%','good'); audio.cash(); refreshPanel(); break; }
    case 'fuel-buy': {
      if(!playerEnt) break;
      const v=playerEnt; const price=v.spec.type==='truck'?5.89:5.29;
      let liters=a==='full'?Math.max(0,v.spec.tank-v.fuel):parseInt(a);
      liters=Math.min(liters, v.spec.tank-v.fuel);
      const cost=Math.round(liters*price);
      if(liters<=0.1){ notify('⛽ Tanque já cheio!'); break; }
      if(!state.spend(cost)){ notify(`💸 Precisa de ${fmtBRL(cost)} (${liters.toFixed(1)}L).`,'bad'); break; }
      v.fuel+=liters; notify(`⛽ +${liters.toFixed(1)}L por ${fmtBRL(cost)}`,'money'); audio.cash(); refreshPanel();
      syncOwned(); state.save(); break; }
    case 'repair': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      const cost=Math.max(120,Math.round(v.damage*16));
      if(v.damage<1 && !v.tireFlat && (v.oil??100)>95 && (v.brakeWear??100)>95){ notify('🔧 Veículo já está inteiro!'); break; }
      if(!state.spend(cost)){ notify(`💸 Reparo custa ${fmtBRL(cost)}.`,'bad'); break; }
      v.damage=0; v.oil=100; v.brakeWear=100; v.tireFlat=false;
      if(v.smoke) v.smoke.visible=false;
      notify(`🔧 ${v.spec.name} revisado por completo! (-${fmtBRL(cost)})`,'money'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'oil-change': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      if((v.oil??100)>95){ notify('🛢️ Óleo já está bom.'); break; }
      if(!state.spend(150)){ notify('💸 Troca de óleo custa R$ 150.','bad'); break; }
      v.oil=100; notify('🛢️ Óleo trocado! (-R$ 150)','money'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'tire-fix': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      if(!v.tireFlat){ notify('🛞 Pneu está inteiro.'); break; }
      if(!state.spend(220)){ notify('💸 Pneu novo custa R$ 220.','bad'); break; }
      v.tireFlat=false; notify('🛞 Pneu novo instalado! (-R$ 220)','money'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'traction-toggle': {
      S.settings.traction = S.settings.traction===false;
      notify('🛞 Controle de tração '+(S.settings.traction?'LIGADO':'DESLIGADO')); state.save(); break; }
    case 'paint': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      if(!state.spend(250)){ notify('💸 Pintura custa R$ 250.','bad'); break; }
      const c=parseInt(t.arg); const old=v.color; v.color=c;
      v.mesh.traverse(o=>{ if(o.isMesh&&o.material.color&&o.material.color.getHex()===old) o.material.color.setHex(c); });
      notify('🎨 Pintura nova! (-R$ 250)','good'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'upgrade': {
      const t=tuneTarget(a); if(!t) break; const v=t.v, k=t.arg;
      v.upgrades=v.upgrades||{motor:0,freio:0,pneu:0};
      const costs=[900,1800,3200]; const lvl=v.upgrades[k]||0;
      if(lvl>=3) break;
      if(!state.spend(costs[lvl])){ notify(`💸 Upgrade custa ${fmtBRL(costs[lvl])}.`,'bad'); break; }
      v.upgrades[k]=lvl+1;
      notify(`🔧 Upgrade ${k} nível ${lvl+1} instalado em ${v.spec.name}!`,'gold'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'buy-vehicle': {
      const spec=VEHICLES[a]; if(!spec) break;
      if(!state.spend(spec.price)){ notify(`💸 ${spec.name} custa ${fmtBRL(spec.price)} — trabalhe e junte!`,'bad'); break; }
      purchaseVehicle(a);
      notify(`🏍️ <b>${spec.name}</b> comprado por ${fmtBRL(spec.price)}! Está estacionado na frente da loja.`,'money'); audio.cash();
      checkAchievements(); refreshPanel(); state.save(); break; }
    case 'buy-financed': {
      const spec=VEHICLES[a]; if(!spec) break;
      const down=Math.round(spec.price*0.2), per=Math.round(spec.price*0.8*1.05/10);
      if(S.money>=down) S.money-=down;
      else if(S.money+S.bank>=down){ S.bank-=(down-S.money); S.money=0; }
      else { notify(`💸 Entrada de ${fmtBRL(down)} (20%) necessária para financiar ${spec.name}.`,'bad'); break; }
      purchaseVehicle(a,{financing:{per,left:10}});
      notify(`📝 <b>${spec.name}</b> financiado! Entrada ${fmtBRL(down)} + 10x de ${fmtBRL(per)} (diárias). Atrasar = apreensão.`,'money'); audio.cash();
      checkAchievements(); refreshPanel(); state.save(); break; }
    case 'buy-used': {
      const off=ensureUsedOffers()[parseInt(a)]; if(!off) break;
      const spec=VEHICLES[off.model]; if(!spec) break;
      if(!state.spend(off.price)){ notify(`💸 Seminovo custa ${fmtBRL(off.price)}.`,'bad'); break; }
      purchaseVehicle(off.model,{damage:off.damage, km:off.km, color:off.color});
      notify(`🛞 Seminovo <b>${spec.name}</b> por ${fmtBRL(off.price)} (${off.km.toLocaleString('pt-BR')} km rodados, dano ${off.damage}%).`,'money'); audio.cash();
      checkAchievements(); refreshPanel(); state.save(); break; }
    case 'testdrive': startTestDrive(a); break;
    case 'testdrive-end': endTestDrive('devolvido pelo jogador'); state.save(); break;
    case 'view3d': {
      const spec=VEHICLES[a]; if(!spec?.sketchfab) break;
      const sf=spec.sketchfab;
      UI.showPanel('👀 '+spec.name,`
        <p>Vista 3D interativa (Sketchfab) — arraste para girar:</p>
        <iframe src="https://sketchfab.com/models/${sf.uid}/embed?autostart=1&preload=1" title="Modelo 3D ${sf.title}" width="100%" height="300" frameborder="0" allowfullscreen allow="autoplay; fullscreen; xr-spatial-tracking" style="border-radius:12px;background:#111"></iframe>
        <p class="hint">Modelo “<b>${sf.title}</b>” por <b>${sf.author}</b> no Sketchfab (CC Attribution — lista completa no celular › Ajustes › Créditos dos modelos 3D). ${spec.desc}</p>
        <p><b>Ficha:</b> ${spec.top} km/h · tanque ${spec.tank}L · ${spec.seats} lugares · ${fmtBRL(spec.price)}</p>
        <div class="row wrap"><button class="btn primary" data-act="buy-vehicle" data-arg="${a}">Comprar</button><button class="btn" data-act="testdrive" data-arg="${a}">🧪 Test drive</button></div>`);
      break; }
    case 'creative-spawn': {
      if(!S.settings.creative){ notify('🎨 Ative o Modo Criativo em Ajustes (celular › ⚙️) para gerar veículos grátis.','bad'); break; }
      const spec=VEHICLES[a]; if(!spec) break;
      if(playerEnt) exitVehicle();
      const e=purchaseVehicle(a,{creative:true});
      if(e){
        const rp=nearestRoadPoint(player.pos.x+9,player.pos.z+4);
        e.mesh.position.set(rp.x,0,rp.z); e.heading=player.heading; e.speed=0; e.vel={x:0,z:0};
        notify(`🎨 <b>${spec.name}</b> gerado (modo criativo). Aperte E para entrar.`,'gold');
        syncOwned(); state.save(); refreshPanel();
      }
      break; }
    case 'vehicle-call': {
      const e=ownedEnts.find(x=>x.id===a);
      if(!e||e===playerEnt){ notify('📱 Esse veículo já está com você.','bad'); break; }
      if(e.driver!=='parked'){ notify('📱 O veículo precisa estar estacionado para ser chamado.','bad'); break; }
      const rp=nearestRoadPoint(player.pos.x+9,player.pos.z+4);
      e.mesh.position.set(rp.x,0,rp.z); e.heading=player.heading; e.speed=0; e.vel={x:0,z:0}; e.fallen=0;
      notify(`📱 <b>${e.spec.name}</b> entregue em um ponto livre da rua, pertinho de você.`,'good');
      syncOwned(); state.save(); refreshPanel(); break; }
    case 'sell-vehicle': {
      if(!playerEnt||!playerEnt.owned) break;
      const val=Math.round(playerEnt.spec.price*0.6*(1-playerEnt.damage/160));
      UI.showDialog('Vender veículo?',`Vender ${playerEnt.spec.name} por ${fmtBRL(val)} (60% da tabela, menos danos)?`,[{label:`Vender por ${fmtBRL(val)}`,act:'sell-confirm',primary:true},{label:'Cancelar',act:'dialog-close'}]);
      break; }
    case 'sell-confirm': {
      UI.hideDialog();
      if(!playerEnt||!playerEnt.owned) break;
      const val=Math.round(playerEnt.spec.price*0.6*(1-playerEnt.damage/160));
      const e=playerEnt; const name=e.spec.name;
      S.money+=val; audio.cash();
      exitVehicle();
      scene.remove(e.mesh); ownedEnts.splice(ownedEnts.indexOf(e),1);
      S.vehicles=S.vehicles.filter(v=>v.id!==e.id);
      notify(`💰 ${name} vendido por ${fmtBRL(val)}.`,'money');
      UI.hidePanel(); state.save(); break; }
    case 'garage-store': case 'garage-store-house': {
      if(!playerEnt||!playerEnt.owned) break;
      const poi=currentPoi||(currentProp?{x:currentProp.x,z:currentProp.z}:null);
      if(poi&&poi.x!==undefined){
        playerEnt.mesh.position.set(poi.x+ (act==='garage-store-house'?10:16),0,poi.z+ (act==='garage-store-house'?8:10));
        playerEnt.heading=0; playerEnt.speed=0;
      }
      const nm=playerEnt.spec.name; exitVehicle();
      notify(`🚗 <b>${nm}</b> guardado na garagem.`,'good'); syncOwned(); state.save(); UI.hidePanel(); break; }
    case 'garage-retrieve': {
      const e=ownedEnts.find(x=>x.id===a); if(!e||e===playerEnt) break;
      let spot={x:player.pos.x+8,z:player.pos.z+4};
      e.mesh.position.set(spot.x,0,spot.z); e.heading=player.heading; e.speed=0;
      notify(`🚗 <b>${e.spec.name}</b> entregue aqui na garagem.`,'good'); syncOwned(); state.save(); refreshPanel(); break; }
    case 'house-info': { const p=PROPERTIES.find(x=>x.id===a); if(p){ UI.closePhone(); openProperty(p); } break; }
    case 'house-goto': { const p=PROPERTIES.find(x=>x.id===a); if(p){ UI.closePhone(); APP.setGPS({x:p.x,z:p.z},p.name); } break; }
    case 'house-buy': {
      const p=currentProp; if(!p) break;
      const total=S.money+S.bank;
      if(total<p.price){ notify(`💸 ${p.name} custa ${fmtBRL(p.price)}.`,'bad'); break; }
      if(S.money>=p.price) S.money-=p.price; else { S.bank-=(p.price-S.money); S.money=0; }
      S.ownedHouses[p.id]=true; delete S.rentedHouses[p.id];
      notify(`🏠 <b>${p.name}</b> é SEU! Entre pela porta (E) e use a garagem.`,'money'); audio.cash();
      checkAchievements(); refreshPanel(); state.save(); break; }
    case 'house-rent': {
      const p=currentProp; if(!p) break;
      if(S.money<p.rent){ notify(`💸 Primeiro aluguel: ${fmtBRL(p.rent)} (pago agora, depois toda manhã).`,'bad'); break; }
      S.money-=p.rent; S.rentedHouses[p.id]=true;
      notify(`🔑 Você alugou <b>${p.name}</b>! ${fmtBRL(p.rent)}/dia toda manhã.`,'money'); audio.cash();
      checkAchievements(); refreshPanel(); state.save(); break; }
    case 'house-enter': { const p=currentProp; if(p){ UI.hidePanel(); enterHouse(p); } break; }
    case 'house-sleep': sleepAtHouse(); refreshPanel(); break;
    case 'house-sell': {
      const p=currentProp; if(!p) break;
      const val=Math.round(p.price*0.8); S.money+=val; delete S.ownedHouses[p.id];
      notify(`💰 ${p.name} vendido por ${fmtBRL(val)}.`,'money'); audio.cash(); state.save(); UI.hidePanel(); break; }
    case 'house-cancel': { const p=currentProp; if(p){ delete S.rentedHouses[p.id]; notify(`🔑 Chaves devolvidas: ${p.name}.`); state.save(); UI.hidePanel(); } break; }
    case 'flight': {
      const p=POIS.find(x=>x.id===a); if(!p) break;
      if(!state.spend(250)){ notify('💸 Voo custa R$ 250.','bad'); break; }
      if(playerEnt) exitVehicle();
      player.pos.set(p.x-6,0,p.z+8); player.heading=0;
      notify(`✈️ Bom voo até <b>${p.name}</b>! (-R$ 250)`,'money'); audio.cash(); UI.hidePanel(); state.save(); break; }
    case 'fasttravel': {
      const p=POIS.find(x=>x.id===a); if(!p) break;
      const km=Math.hypot(p.x-player.pos.x,p.z-player.pos.z)/1000;
      const cost=Math.max(30,Math.round(km*18));
      if(!state.spend(cost)){ notify(`💸 Viagem curta ${fmtBRL(cost)}. Sem saldo!`,'bad'); break; }
      const dx=p.x+8, dz=p.z+10;
      if(playerEnt){ playerEnt.mesh.position.set(dx,0,dz); playerEnt.mesh.position.y=0; if(playerEnt.vel) playerEnt.vel={x:0,z:0}; playerEnt.speed=0; }
      else player.pos.set(dx,0,dz);
      notify(`🧳 Viagem rápida até <b>${p.name}</b> (${km.toFixed(1)} km) — ${fmtBRL(cost)}.`,'money'); audio.cash(); UI.hidePanel(); state.save(); break; }
    case 'biz-buy': {
      const def=BUSINESSES_DEF.find(b=>b.id===a); if(!def) break;
      S.businesses=S.businesses||{};
      if(S.businesses[a]){ notify('🏢 Você já é dono desse negócio.','bad'); break; }
      if(!state.spend(def.price)){ notify(`💸 ${def.name} custa ${fmtBRL(def.price)}. Junte grana trabalhando!`,'bad'); break; }
      S.businesses[a]={employees:0,lastProfit:0,totalProfit:0};
      notify(`🏢 <b>${def.name}</b> é seu! Lucro todo dia de manhã. Contrate funcionários aqui mesmo.`,'gold'); audio.cash();
      state.save(); refreshPanel(); break; }
    case 'biz-hire': {
      const def=BUSINESSES_DEF.find(b=>b.id===a); const biz=S.businesses?.[a]; if(!def||!biz) break;
      biz.employees=(biz.employees||0)+1;
      notify(`👥 +1 funcionário na ${def.name} (salário ${fmtBRL(def.wageEach)}/dia). Receita sobe ~35%.`,'good');
      state.save(); refreshPanel(); break; }
    case 'biz-sell': {
      const def=BUSINESSES_DEF.find(b=>b.id===a); if(!def||!S.businesses?.[a]) break;
      const val=Math.round(def.price*0.8); S.money+=val; delete S.businesses[a];
      notify(`💰 ${def.name} vendido por ${fmtBRL(val)}.`,'money'); audio.cash();
      state.save(); refreshPanel(); break; }
    case 'pix-amount': pixAmount=parseInt(a)||100; notify(`💸 Pix: valor ${fmtBRL(pixAmount)} selecionado.`); break;
    case 'pix-send': {
      const v=pixAmount||100;
      if(S.money>=v){ S.money-=v; state.logTx(`Pix enviado para ${a}`,-v,'Conta'); }
      else if(S.money+S.bank>=v){ const fromBank=v-S.money; S.bank-=fromBank; S.money=0; state.logTx(`Pix enviado para ${a}`,-v,'Conta/Poupança'); }
      else { notify('💸 Saldo insuficiente para o Pix.','bad'); break; }
      S.messages.unshift({from:a, text:`💸 Você enviou ${fmtBRL(v)} via Pix. Obrigado!`, time:state.clock()});
      S.messages.unshift({from:'Banco Moto1', text:`Pix de ${fmtBRL(v)} enviado para ${a}.`, time:state.clock()});
      UI.setBadge();
      notify(`💸 Pix de ${fmtBRL(v)} enviado para <b>${a}</b>.`,'money'); audio.cash(); state.save(); break; }
    case 'social-like': {
      const posts=APP.getSocial(); const p=posts[parseInt(a)]; if(!p) break;
      p.liked=!p.liked; p.likes+=p.liked?1:-1; state.save(); break; }
    case 'social-post': {
      const posts=APP.getSocial();
      const nome=S.character?.name||'Piloto(a)';
      const textos=[`🏍️ Rodando por Moto City com a ${playerEnt?playerEnt.spec.name:'minha moto'} hoje!`,`💼 Mais um dia de corre atrás do ganha-pão. Bora!`,`🌆 O pôr do sol na rodovia sul é surreal.`,`🔧 Oficina do Zé resolve tudo, recomendo!`];
      posts.unshift({author:nome, text:pick(textos), likes:0, liked:false});
      notify('🌐 Post publicado na rede social!','good'); state.save(); break; }
    case 'camera-open': UI.closePhone(); APP.setCamMode('photo'); notify('📸 Modo foto: arraste para orbitar e salve com o botão amarelo.','gold'); break;
    case 'photo-del': {
      if(Array.isArray(S.photos)) S.photos.splice(parseInt(a),1);
      state.save(); break; }
    case 'tutorial-skip': {
      if(quest?.type==='tutorial'){ S.tutorialDone=true; cleanupQuest(false); notify('🎓 Tutorial pulado. Boa sorte em Moto City!','gold'); state.save(); }
      break; }
    case 'work-apply': {
      const w=workState(); const job=JOBS.find(j=>j.id===a); if(!job) break;
      w.jobId=a; w.status='idle'; w.offer=null; w.rating=w.rating??5;
      notify(`✅ Você se candidatou a <b>${job.name}</b>. Inicie o expediente no app Trabalho.`,'gold');
      state.save(); break; }
    case 'work-quit': {
      const w=workState();
      if(w.status==='shift'){ notify('📋 Encerre o expediente antes de pedir demissão.','bad'); break; }
      const job=JOBS.find(j=>j.id===w.jobId);
      w.jobId=null; w.status='idle'; w.offer=null;
      notify(`👋 Você pediu demissão de ${job?job.name:'do trabalho'}.`,'bad'); state.save(); break; }
    case 'work-shift-start': {
      const w=workState(); const job=JOBS.find(j=>j.id===w.jobId); if(!job) break;
      if(quest?.type==='tutorial'){ S.tutorialDone=true; cleanupQuest(false); }
      if(quest){ notify('📋 Termine o trabalho atual antes de iniciar o expediente.','bad'); break; }
      const hasVeh = ownedEnts.some(e=> vehicleTypeOkForJob(job.req, e));
      if(job.req!=='qualquer' && !hasVeh && !vehicleTypeOkForJob(job.req, playerEnt)){
        notify(`🚗 Este trabalho exige ${reqHint(job.req)}. Compre/chame um veículo adequado (Garagem) e tente de novo.`,'bad'); break;
      }
      w.status='shift'; w.shiftMin=0;
      UI.closePhone();
      notify(`⏱️ Expediente iniciado: <b>${job.name}</b>. Meta do dia: ${fmtBRL(800)}. Bom turno!`,'gold');
      genWorkOffer(); state.save(); break; }
    case 'work-new-offer': { const w=workState(); if(w.status==='shift' && !quest) genWorkOffer(); break; }
    case 'work-accept': {
      const w=workState(); if(!w.offer) break;
      const dest=w.offer.dest; w.offer=null;
      startJob(w.jobId, dest);
      break; }
    case 'work-refuse': {
      const w=workState(); w.rating=clamp((w.rating??5)-0.1,1,5); w.offer=null;
      notify('📋 Pedido recusado. A plataforma pode passar outro...','bad');
      genWorkOffer(); state.save(); break; }
    case 'work-pause': { const w=workState(); if(w.status==='shift'){ w.status='paused'; notify('⏸️ Expediente pausado (o cronômetro para; o trabalho atual continua).'); state.save(); } break; }
    case 'work-resume': { const w=workState(); if(w.status==='paused'){ w.status='shift'; notify('▶️ Expediente retomado.'); state.save(); } break; }
    case 'work-end': {
      const w=workState(); const job=JOBS.find(j=>j.id===w.jobId);
      w.history.unshift({day:S.day, earned:w.earnedToday||0, gigs:w.gigsDone||0, mins:Math.round(w.shiftMin||0)});
      w.history=w.history.slice(0,30);
      const resumo=`Expediente encerrado (${job?job.name:'trabalho'}):\n💰 Ganho hoje: ${fmtBRL(w.earnedToday||0)}\n🧾 Serviços: ${w.gigsDone||0}\n⏱️ Tempo: ${Math.round(w.shiftMin||0)} min de jogo\n⭐ Avaliação: ${(w.rating??5).toFixed(1)}`;
      w.status='idle'; w.offer=null;
      UI.showDialog('🧾 Extrato do expediente', resumo, [{label:'Ver app Trabalho', act:'work-open-app', primary:true},{label:'Fechar', act:'dialog-close'}]);
      state.save(); break; }
    case 'work-open-app': UI.hideDialog(); UI.openPhone('trabalho'); break;
    case 'newgame-confirm': state.resetAllSlots(); location.reload(); break;
    case 'furn-buy': {
      const cat=FURNITURE_CATALOG.find(c=>c.id===a); if(!cat) break;
      const slot=freeFurnSlot(); if(slot<0){ notify('🛋️ Sem espaço livre na casa para mais um móvel. Venda ou mova algum.','bad'); break; }
      if(!state.spend(cat.price)){ notify(`💸 ${cat.name} custa ${fmtBRL(cat.price)}.`,'bad'); break; }
      S.furniture=S.furniture||[];
      S.furniture.push({type:a, slot, x:FURN_SLOTS[slot].x, z:FURN_SLOTS[slot].z, rot:0});
      applyFurniture();
      notify(`🛋️ <b>${cat.name}</b> entregue na sua casa (posição livre — gire/mova pelo painel do imóvel).`,'money'); audio.cash();
      refreshPanel(); state.save(); break; }
    case 'furn-rotate': {
      const f=(S.furniture||[])[parseInt(a)]; if(!f) break;
      f.rot=((f.rot||0)+Math.PI/4)%(Math.PI*2); applyFurniture(); refreshPanel(); state.save(); break; }
    case 'furn-move': {
      const idx=parseInt(a); const f=(S.furniture||[])[idx]; if(!f) break;
      const used=new Set((S.furniture||[]).filter((_,i)=>i!==idx).map(x=>x.slot)); used.add(f.slot);
      const slot=FURN_SLOTS.findIndex((_,i)=>!used.has(i)); if(slot<0){ notify('🛋️ Sem outro espaço livre.','bad'); break; }
      f.slot=slot; f.x=FURN_SLOTS[slot].x; f.z=FURN_SLOTS[slot].z; applyFurniture();
      notify('🛋️ Móvel movido.','good'); refreshPanel(); state.save(); break; }
    case 'furn-sell': {
      const idx=parseInt(a); const f=(S.furniture||[])[idx]; if(!f) break;
      const cat=FURNITURE_CATALOG.find(c=>c.id===f.type);
      const val=Math.round((cat?cat.price:200)*0.5);
      S.furniture.splice(idx,1); applyFurniture(); S.money+=val; audio.cash();
      notify(`🛋️ Móvel vendido por ${fmtBRL(val)}.`,'money'); refreshPanel(); state.save(); break; }
    case 'part-exhaust': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      const lvl=v.exhaustLvl||0; if(lvl>=2){ notify('🔩 Escapamento já é nível máximo.'); break; }
      const cost=[700,1400][lvl];
      if(!state.spend(cost)){ notify(`💸 Escapamento nível ${lvl+1} custa ${fmtBRL(cost)}.`,'bad'); break; }
      v.exhaustLvl=lvl+1; applyVehicleCosmetics(v);
      notify(`🔩 Escapamento esportivo nível ${lvl+1} instalado em ${v.spec.name}! Ronco e torque maiores.`,'gold'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'part-susp': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      const lvl=v.suspLvl||0; if(lvl>=2){ notify('🔩 Suspensão já é nível máximo.'); break; }
      const cost=[800,1600][lvl];
      if(!state.spend(cost)){ notify(`💸 Suspensão nível ${lvl+1} custa ${fmtBRL(cost)}.`,'bad'); break; }
      v.suspLvl=lvl+1;
      notify(`🔩 Suspensão preparada nível ${lvl+1} em ${v.spec.name}: mais aderência nas curvas.`,'gold'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'rim-color': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      let found=0; v.mesh.traverse(o=>{ if(o.name==='rim') found++; });
      if(!found){ notify('🛞 As rodas deste modelo são integradas (GLB) e não aceitam pintura de roda — o visual vem do modelo 3D.','bad'); break; }
      if(!state.spend(200)){ notify('💸 Pintura de rodas custa R$ 200.','bad'); break; }
      v.rimColor=parseInt(t.arg); applyVehicleCosmetics(v);
      notify(`🛞 Rodas de ${v.spec.name} pintadas! (-R$ 200)`,'good'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'neon-set': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      const cost=v.neon?150:600;
      if(!state.spend(cost)){ notify(`💸 Neon custa ${fmtBRL(cost)}.`,'bad'); break; }
      v.neon=parseInt(t.arg); applyVehicleCosmetics(v);
      notify('💜 Neon instalado! A cidade vai te ver chegando.','gold'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'neon-off': { const t=tuneTarget(a); if(t){ const v=t.v; v.neon=0; applyVehicleCosmetics(v); notify('💡 Neon desligado.'); refreshTune(); syncOwned(); state.save(); } } break;
    case 'decal-cycle': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      const cur=v.decal||0; const nxt=(cur+1)%3;
      if(nxt===1 && !state.spend(300)){ notify('💸 Adesivos custam R$ 300.','bad'); break; }
      v.decal=nxt; applyVehicleCosmetics(v);
      notify(nxt?`🏷️ Adesivos nível ${nxt} aplicados em ${v.spec.name}!`:'🏷️ Adesivos removidos.','good'); if(nxt===1)audio.cash();
      refreshTune(); syncOwned(); state.save(); break; }
    case 'plate-set': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      const inp=el?.parentElement?.querySelector('input')||document.getElementById('plateInput');
      const txt=((inp?.value||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,7));
      if(txt.length<4){ notify('🔤 Placa precisa de 4 a 7 letras/números.','bad'); break; }
      if(!state.spend(100)){ notify('💸 Placa personalizada custa R$ 100.','bad'); break; }
      v.plate=txt; applyVehicleCosmetics(v);
      notify(`🔤 Placa <b>${txt}</b> instalada em ${v.spec.name}! (-R$ 100)`,'gold'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'wash': {
      const t=tuneTarget(a); if(!t) break; const v=t.v;
      if((v.dirt||0)<5){ notify('🚿 O veículo já está limpo.'); break; }
      if(!state.spend(40)){ notify('💸 Lavagem custa R$ 40.','bad'); break; }
      v.dirt=0; notify('🚿 Lavagem completa! Veículo brilhando. (-R$ 40)','good'); audio.cash(); refreshTune(); syncOwned(); state.save(); break; }
    case 'gym-train': {
      if(!state.spend(25)){ notify('💸 Aula custa R$ 25.','bad'); break; }
      S.energy=clamp(S.energy+20,0,100); S.health=clamp(S.health+8,0,100); S.hunger=clamp(S.hunger-8,0,100); S.hygiene=clamp((S.hygiene??90)-12,0,100);
      advanceTimeMinutes(30);
      notify('🏋️ Treino completo! Energia e saúde lá em cima (tome um banho depois 🧼).','good'); audio.cash(); refreshPanel(); state.save(); break; }
    case 'cinema-watch': {
      if(!state.spend(35)){ notify('💸 Cinema custa R$ 35 (com pipoca).','bad'); break; }
      advanceTimeMinutes(90);
      S.energy=clamp(S.energy+15,0,100); S.hunger=clamp(S.hunger+10,0,100);
      UI.showDialog('🍿 Cine MotoCity',`Você assistiu “${a}” e saiu renovado(a) da sessão.`,[{label:'👍 Bom filme!',act:'dialog-close',primary:true}]);
      audio.cash(); refreshPanel(); state.save(); break; }
    case 'save-now': state.save(); notify('💾 Jogo salvo!','good'); break;
    case 'reset-save': UI.showDialog('Apagar salvamento?','Isso apaga dinheiro, veículos, casas e progresso de TODOS os slots. Tem certeza?',[{label:'Apagar tudo',act:'reset-confirm',primary:true},{label:'Cancelar',act:'dialog-close'}]); break;
    case 'reset-confirm': state.resetAllSlots(); location.reload(); break;
    case 'help-open': $('helpOverlay').classList.remove('hidden'); break;
    case 'credits-open': {
      UI.closePhone();
      fetch('assets/sketchfab/CREDITS.json').then(r=>r.json()).then(list=>{
        const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
        const by=re=>list.filter(e=>re.test(e.category||'')).sort((a,b)=>String(a.author).localeCompare(String(b.author)));
        const sec=(t,arr)=>arr.length?`<div class="sect">${t} (${arr.length})</div>`+arr.map(e=>`<div class="row"><span>${esc(e.name)} — <b>${esc(e.author)}</b></span>${e.viewerUrl?`<a href="${esc(e.viewerUrl)}" target="_blank" rel="noopener" style="color:#42a5f5;font-size:12px">Sketchfab</a>`:''}</div>`).join(''):'';
        UI.showPanel('🏆 Créditos dos modelos 3D', `<p class="hint">Modelos 3D do Sketchfab (CC Attribution) — ${list.length} modelos no total. Toque em “Sketchfab” para abrir a página do modelo.</p>${sec('Carros',by(/carro/))}${sec('Motos',by(/moto/))}${sec('Personagens',by(/personagem/))}${sec('Cenário',by(/chao/))}`);
      }).catch(()=>notify('Não foi possível carregar os créditos.','bad'));
      break; }
  }
  UI.updateHUD();
}

// ---------- eventos aleatórios do mundo ----------
let eventTimer=rand(35,70);
const activeEvents=[];
function spawnEvent(){
  const kind=pick(['accident','accident','chase','help','jam']);
  const inter=world.nearestIntersection(player.pos.x+rand(-260,260),player.pos.z+rand(-260,260));
  const at={x:clamp(inter.x,-540,540),z:clamp(inter.z,-540,540)};
  const ttl=rand(60,100);
  if(kind==='accident'){
    const e1=createVehicle(scene,pick(['carro_popular','carro_sedan']),{x:at.x+5,z:at.z-4,heading:rand(0,6),driver:'parked',damage:rand(55,85),fuel:5});
    const e2=createVehicle(scene,pick(['moto_popular','carro_popular']),{x:at.x-6,z:at.z+3,heading:rand(0,6),driver:'parked',damage:rand(40,75),fuel:3});
    cloneMats(e1.mesh); cloneMats(e2.mesh); addSmoke(e1); addSmoke(e2);
    tempEnts.push(e1,e2); activeEvents.push({ents:[e1,e2],ttl});
    peds.scare(at,26);
    pushNews(`Acidente na região de ${districtAt(at)}. Trânsito lento no local.`);
    if(Math.hypot(at.x-player.pos.x,at.z-player.pos.z)<260) notify('🚨 Acidente logo ali — cuidado ao passar!','bad');
  } else if(kind==='chase'){
    const s=createVehicle(scene,'moto_esportiva',{x:at.x,z:at.z,heading:0,driver:'rival',color:0x111111});
    cloneMats(s.mesh); attachDriver(s); s.ai={cruise:30};
    const cp=spawnPolice(at.x+40,at.z+30,0); cp.ai.chaser=true;
    tempEnts.push(s); activeEvents.push({ents:[s],ttl:45,police:cp,update:(dt)=>{ driveTo(s,{x:s.mesh.position.x+Math.sin(s.heading)*120,z:s.mesh.position.z+Math.cos(s.heading)*120},30,dt); driveTo(cp,s.mesh.position,34,dt); }});
    pushNews(`Perseguição policial movimenta ${districtAt(at)}.`);
  } else if(kind==='help'){
    const ped=spawnPersonAt(at.x+12,at.z+12,0xffeb3b);
    const car=createVehicle(scene,'carro_popular',{x:at.x+8,z:at.z+8,heading:0,driver:'parked',damage:100,fuel:0});
    cloneMats(car.mesh); addSmoke(car); tempEnts.push(car);
    activeEvents.push({ents:[car],ttl:90,pedMesh:ped,at});
    pushNews(`Motorista pede ajuda com carro quebrado em ${districtAt(at)}.`);
    if(Math.hypot(at.x-player.pos.x,at.z-player.pos.z)<300) notify('🆘 Alguém pede ajuda com um carro quebrado por perto! (Use o trabalho de Mecânico)','good');
  } else if(kind==='jam'){
    const ents=[];
    for(let i=0;i<3;i++){ const e=createVehicle(scene,pick(['carro_popular','caminhonete']),{x:at.x-10+i*9,z:at.z-7,heading:Math.PI/2,driver:'parked'}); cloneMats(e.mesh); tempEnts.push(e); ents.push(e); }
    activeEvents.push({ents,ttl:50});
    pushNews(`Engarrafamento em ${districtAt(at)}. Evite a região.`);
  }
}
function updateEvents(dt){
  eventTimer-=dt;
  if(eventTimer<=0){ eventTimer=rand(55,110); if(playing) spawnEvent(); }
  for(let i=activeEvents.length-1;i>=0;i--){
    const ev=activeEvents[i]; ev.ttl-=dt;
    ev.update?.(dt);
    if(ev.ttl<=0){
      ev.ents.forEach(e=>{ if(e===playerEnt){ exitVehicle(); e.driver='parked'; tempEnts.push(e); return; } scene.remove(e.mesh); const ti=tempEnts.indexOf(e); if(ti>=0)tempEnts.splice(ti,1); const pi=policeEnts.indexOf(e); if(pi>=0)policeEnts.splice(pi,1); });
      if(ev.police){ const pi=policeEnts.indexOf(ev.police); if(pi>=0){ scene.remove(ev.police.mesh); policeEnts.splice(pi,1);} }
      if(ev.pedMesh) scene.remove(ev.pedMesh);
      activeEvents.splice(i,1);
    }
  }
}

// ---------- farol ----------
function updateHeadlight(){
  if(!headlight) return;
  if(!lightsOn||!playerEnt){ headlight.intensity=0; return; }
  const p=playerEnt.mesh.position, f=forwardOf(playerEnt.heading);
  headlight.position.set(p.x+f.x*2,2.2,p.z+f.z*2);
  headlight.target.position.set(p.x+f.x*35,0,p.z+f.z*35);
  headlight.intensity=2.6;
}

// ---------- movimento do jogador ----------
let onFootSpeed=0, shake=0, lastFineCheck=0;
function updatePlayer(dt){
  const blocked=overlaysBlocked();
  if(playerEnt){
    const e=playerEnt;
    let throttle=0,brake=0,steer=0;
    const isMotoP=e.spec.type==='moto';
    let frontBrake=0, handbrake=false, clutch=false, wheelieIn=false;
    let up=false, down=false, left=false, right=false, shiftKey=false;
    if(!blocked){
      up=keys['KeyW']||keys['ArrowUp']||touch.accel;
      down=keys['KeyS']||keys['ArrowDown']||touch.brake;
      left=keys['KeyA']||keys['ArrowLeft'];
      right=keys['KeyD']||keys['ArrowRight'];
      if(up) throttle=1;
      if(down){ if(e.speed>0.5) brake=1; else throttle=-0.7; }
      if(keys['Space']){ if(isMotoP) frontBrake=1; else { brake=Math.max(brake,1.2); handbrake=true; } }
      if(left) steer+=1;
      if(right) steer-=1;
      if(touchJoyVec.x) steer=clamp(-touchJoyVec.x*1.4,-1,1);
      if(touchJoyVec.y<-0.25) throttle=1; else if(touchJoyVec.y>0.25){ if(e.speed>0.5) brake=1; else throttle=-0.7; }
      clutch = !!keys['KeyX'] || !!touch.clutch;
      shiftKey = !!keys['ShiftLeft']||!!keys['ShiftRight'];
      wheelieIn = isMotoP && shiftKey;              // Shift em moto = empinada
      if(!isMotoP && shiftKey && throttle>0) throttle=1.35; // Shift em carro = nitro
    }
    if(e.fuel<=0){ throttle=0; if(Math.abs(e.speed)<0.1) notifyOnce('nofuel','⛽ Sem combustível! Ligue para o guincho (celular › Emergência) por R$ 200.','bad'); }
    const gearMode = S.settings.gearMode==='manual' ? 'manual' : 'auto';
    if(e.spec.type==='heli'){
      // --- helicoptero: voo proprio (W/S frente/tras, A/D gira, Espaco sobe, Shift desce) ---
      const f=forwardOf(e.heading);
      e.vel=e.vel||{x:0,z:0};
      if(e.fuel>0 && !blocked){
        if(up){ e.vel.x+=f.x*15*dt; e.vel.z+=f.z*15*dt; }
        if(down){ e.vel.x-=f.x*9*dt; e.vel.z-=f.z*9*dt; }
        if(left) e.heading=angleNorm(e.heading+dt*1.5);
        if(right) e.heading=angleNorm(e.heading-dt*1.5);
        if(keys['Space']) e.vy=(e.vy||0)+15*dt;
        if(keys['ShiftLeft']||keys['ShiftRight']) e.vy=(e.vy||0)-15*dt;
      }
      e.vy=(e.vy||0)*Math.exp(-1.7*dt);
      if(e.fuel<=0) e.vy-=5*dt;
      const dr=Math.exp(-0.9*dt); e.vel.x*=dr; e.vel.z*=dr;
      const hs=Math.hypot(e.vel.x,e.vel.z), topHs=e.spec.top/3.6;
      if(hs>topHs){ e.vel.x*=topHs/hs; e.vel.z*=topHs/hs; }
      e.mesh.position.x=clamp(e.mesh.position.x+e.vel.x*dt,-700,700);
      e.mesh.position.z=clamp(e.mesh.position.z+e.vel.z*dt,-700,700);
      e.mesh.position.y=clamp(e.mesh.position.y+(e.vy||0)*dt, 0, 55);
      if(e.mesh.position.y<=0){ e.mesh.position.y=0; e.vy=0; }
      e.mesh.rotation.y=e.heading;
      e.mesh.rotation.z=clamp(-steer*0.2,-0.32,0.32);
      e.mesh.rotation.x=clamp((up?-0.15:0)+(down?0.09:0),-0.28,0.28);
      e.pitchVis=e.mesh.rotation.x;
      e.speed=e.vel.x*f.x+e.vel.z*f.z;
      e.rpm=clamp(0.62+Math.abs(throttle)*0.3+(e.mesh.position.y>0.2?0.08:0),0,1);
      if(e.fuel>0 && !S.settings.creative) e.fuel=Math.max(0,e.fuel-dt*e.spec.cons*0.7);
      e.oil=clamp((e.oil??100)-dt*0.012,0,100);
      e.kmAccum=(e.kmAccum||0)+Math.hypot(e.vel.x,e.vel.z)*dt/1000;
    } else {
      drivePhysics(e,throttle,brake,steer,dt,{wet:isWet(), frontBrake, handbrake, clutch, wheelie:wheelieIn,
        gearMode, tractionControl:S.settings.traction!==false, shift: gearMode==='manual'?shiftQueued:0,
        consumeFuel: !S.settings.creative});
      e.kmAccum=(e.kmAccum||0)+Math.abs(e.speed)*dt/1000;
    }
    shiftQueued=0;
    if(e._fallHurt){ e._fallHurt=false; S.health=clamp(S.health-6,1,100); damageVehicle(e,6); audio.crash(); notify('🤕 Você caiu! Espere levantar... cuidado com as manobras.','bad'); }
    const kmh=Math.abs(e.speed)*3.6;
    player.speedKmh=kmh;
    if(kmh>S.stats.topSpeed) S.stats.topSpeed=kmh;
    S.stats.kmDriven+=Math.abs(e.speed)*dt/1000;
    { const dkm=Math.abs(e.speed)*dt/1000; S._kmAcc=(S._kmAcc||0)+dkm; if(S._kmAcc>=0.25){ bumpDailyProgress('kmToday',S._kmAcc); S._kmAcc=0; } }
    player.heading=e.heading;
    // jogador sentado na moto/carro (ou caído ao lado dela)
    if(e.fallen>0){
      const r={x:Math.cos(e.heading),z:-Math.sin(e.heading)};
      playerMesh.visible=true;
      playerMesh.position.set(e.mesh.position.x+r.x*e.fallSide*1.5, 0.25, e.mesh.position.z+r.z*e.fallSide*1.5);
      playerMesh.rotation.set(e.fallPitch||0, e.heading, e.fallSide*1.35);
      if(playerMesh.userData.helmet) playerMesh.userData.helmet.visible=true;
    } else {
      const seatY=e.spec.type==='moto'?0.45:0.55;
      if(!playerPose) playerMesh.position.set(e.mesh.position.x,e.mesh.position.y+seatY,e.mesh.position.z);
      else { updatePlayerPose(dt); }
      playerMesh.rotation.y=e.heading;
      playerMesh.rotation.x=e.mesh.rotation.x*0.85; // piloto acompanha empinada/stoppie
      playerMesh.rotation.z=e.mesh.rotation.z*0.7;
      animatePerson(playerMesh,elapsed,0,true);
      if(playerMesh.userData.helmet) playerMesh.userData.helmet.visible=e.spec.type==='moto'||e.model==='scooter';
      const fpView = camMode==='handlebar'||camMode==='interior';
      playerMesh.visible = !fpView && e.spec.type!=='carro'&&e.spec.type!=='truck'&&e.spec.type!=='police'&&e.spec.type!=='ambulance'&&e.spec.type!=='heli';
      if(wasFallen) notify('🧍 Você se levantou. A moto está de pé — pilote com cuidado!','good');
    }
    wasFallen = e.fallen>0;
    onFootSpeed=0;
  } else {
    playerMesh.visible=true;
    playerMesh.rotation.z=0; playerMesh.rotation.x=0;
    if(playerMesh.userData.helmet) playerMesh.userData.helmet.visible=false;
    let mx=0,mz=0;
    if(!blocked){
      const fwd={x:-Math.sin(camYaw),z:-Math.cos(camYaw)};
      const right={x:-fwd.z,z:fwd.x};
      let ix=0,iz=0;
      if(keys['KeyW']||keys['ArrowUp']) iz+=1;
      if(keys['KeyS']||keys['ArrowDown']) iz-=1;
      if(keys['KeyD']||keys['ArrowRight']) ix+=1;
      if(keys['KeyA']||keys['ArrowLeft']) ix-=1;
      if(Math.abs(touchJoyVec.x)>0.12||Math.abs(touchJoyVec.y)>0.12){ ix+=touchJoyVec.x; iz+=-touchJoyVec.y; }
      const len=Math.hypot(ix,iz);
      if(len>0.05){ const n=len>1?1:len; mx=(fwd.x*iz+right.x*ix)/Math.max(1,len)*n; mz=(fwd.z*iz+right.z*ix)/Math.max(1,len)*n; }
    }
    const sprint=(keys['ShiftLeft']||keys['ShiftRight'])&&S.energy>4;
    const tired=S.energy<15?0.55:1;
    const spd=(sprint?8.2:4.9)*tired*(S.hunger<8?0.7:1);
    onFootSpeed=Math.hypot(mx,mz)*spd;
    player.pos.x+=mx*spd*dt; player.pos.z+=mz*spd*dt;
    if(onFootSpeed>0.2){
      player.heading=angleLerp(player.heading,Math.atan2(mx,mz),clamp(dt*10,0,1));
      player.walkPhase+=dt*onFootSpeed*1.6;
      S.stats.kmDriven+=onFootSpeed*dt/1000;
    }
    if(playerPose) updatePlayerPose(dt);
    playerMesh.rotation.y=player.heading;
    animatePerson(playerMesh,player.walkPhase,clamp(onFootSpeed/4,0,1.3));
    player.speedKmh=onFootSpeed*3.6;
  }
  S._lastFineAt = S._lastFineAt||0;
  if(S.wantedPoints>0) {}
}
const onceFlags={};
function notifyOnce(k,m,t){ if(onceFlags[k])return; onceFlags[k]=1; notify(m,t); setTimeout(()=>onceFlags[k]=0,8000); }

// câmera: 3ª pessoa | guidão | interior | foto (tecla V / botão 🎥)
function cycleCamera(){
  const modes = playerEnt ? ['third','handlebar','interior','photo'] : ['third','photo'];
  let i = modes.indexOf(camMode); if(i<0) i = 0;
  camMode = modes[(i+1)%modes.length];
  document.body.classList.toggle('photo-mode', camMode==='photo');
  const base = playerEnt ? playerEnt.heading : player.heading;
  camYaw = angleNorm(base+Math.PI);
  const names = {third:'3ª pessoa (C = distância)', handlebar:'Guidão (1ª pessoa)', interior:'Interior / capacete', photo:'📸 Modo foto'};
  notify('🎥 Câmera: '+names[camMode]+(camMode==='photo'?' — arraste para orbitar e salve a foto no botão 📸':''));
}
$('photoBtn')?.addEventListener('click',()=>{
  renderer.render(scene,camera);
  const a=document.createElement('a');
  a.download='projeto-moto-1-foto.png';
  a.href=renderer.domElement.toDataURL('image/png');
  a.click();
  try{
    const c=document.createElement('canvas');
    c.width=320; c.height=Math.max(60,Math.round(320*renderer.domElement.height/Math.max(1,renderer.domElement.width)));
    c.getContext('2d').drawImage(renderer.domElement,0,0,c.width,c.height);
    S.photos=S.photos||[];
    S.photos.unshift({date:`Dia ${S.day} · ${state.clock()}`, img:c.toDataURL('image/jpeg',0.65)});
    S.photos=S.photos.slice(0,12);
    bumpDailyProgress('photosToday',1);
    state.save();
  }catch(e){}
  notify('📸 Foto salva e guardada na galeria do celular!','good');
});
function updateCamera(dt){
  const target=playerEnt?playerEnt.mesh.position:player.pos;
  // modo foto: orbita devagar ao redor do personagem/veiculo
  if(camMode==='photo'){
    if(!dragging) camYaw += dt*0.14;
    const dist = playerEnt?12:9;
    camera.position.set(
      target.x+Math.sin(camYaw)*Math.cos(camPitch)*dist,
      Math.max(1.2, target.y+Math.sin(camPitch)*dist+0.8),
      target.z+Math.cos(camYaw)*Math.cos(camPitch)*dist);
    camera.lookAt(target.x, target.y+1.4, target.z);
    return;
  }
  // guidão / interior: primeira pessoa
  if(playerEnt && (camMode==='handlebar'||camMode==='interior')){
    if(!dragging) camYaw = angleLerp(camYaw, angleNorm(playerEnt.heading+Math.PI), clamp(dt*2.5,0,1));
    const lookF = forwardOf(angleNorm(camYaw+Math.PI));
    const vehF = forwardOf(playerEnt.heading);
    const r = {x:Math.cos(playerEnt.heading), z:-Math.sin(playerEnt.heading)};
    const moto = playerEnt.spec.type==='moto';
    let lf=0.15, lr=0, h=1.5;
    if(camMode==='handlebar'){ lf = moto?0.8:1.35; h = moto?1.3:1.05; }
    else if(moto){ lf=0.05; h=1.62; }                 // capacete
    else { lf=0.3; lr=-0.38; h=1.48; }                // banco do motorista
    const p=playerEnt.mesh.position;
    camera.position.set(p.x+vehF.x*lf+r.x*lr, p.y+h, p.z+vehF.z*lf+r.z*lr);
    camera.lookAt(p.x+lookF.x*16, p.y+h-0.18, p.z+lookF.z*16);
    return;
  }
  if(playerEnt&&!dragging&&Math.abs(playerEnt.speed)>1 && camMode==='third'){
    const desired=angleNorm(playerEnt.heading+Math.PI);
    let d=angleDiff(camYaw,desired);
    camYaw+=d*clamp(dt*2.2,0,1);
  }
  if(!playerEnt&&!dragging&&onFootSpeed>1){
    const desired=angleNorm(player.heading+Math.PI);
    camYaw=angleLerp(camYaw,desired,clamp(dt*1.2,0,1));
  }
  const insideNow = target.x>850 && target.z>850;
  const dist=insideNow? 3.2 : (playerEnt?camDist*1.35:camDist);
  const cxp=target.x+Math.sin(camYaw)*Math.cos(camPitch)*dist;
  const czp=target.z+Math.cos(camYaw)*Math.cos(camPitch)*dist;
  const cyp=target.y+Math.sin(camPitch)*dist+1.2;
  camera.position.lerp(new THREE.Vector3(cxp,Math.max(1.6,cyp),czp),clamp(dt*9,0,1));
  if(shake>0){ camera.position.x+=rand(-shake,shake); camera.position.y+=rand(-shake,shake)*0.6; shake=Math.max(0,shake-dt*1.4); }
  camera.lookAt(target.x,target.y+1.6,target.z);
}

// ---------- áudio ambiente ----------
function updateAudio(dt){
  if(!audio.started) return;
  if(playerEnt&&playing){
    const top=playerEnt.spec.top/3.6;
    const rpm=clamp(playerEnt.rpm||0.25,0,1.05);
    const profile=audio.engineProfileFor(playerEnt.spec, playerEnt.upgrades, playerEnt.exhaustLvl||0);
    audio.setEngine(rpm,true,Math.abs(playerEnt.speed)>1?1:0.5,profile);
  } else audio.setEngine(0,false);
  const nearCop=S.wanted>0&&policeEnts.some(p=>Math.hypot(p.mesh.position.x-player.pos.x,p.mesh.position.z-player.pos.z)<220);
  audio.setSiren(nearCop, nearCop?0.045:0);
  audio.setRain(isWet());
  audio.updateRadio(dt,S.settings.radio,S.settings.music&&playing,!!playerEnt);
}

// ---------- menu / pausa / slots / criacao de personagem (secoes 1 e 7) ----------
let charSel={skin:0xf2c79b, hair:0x3e2723};
function renderSaveSlots(){
  const box=$('saveSlots'); if(!box) return;
  box.innerHTML='';
  ['slot1','slot2','slot3'].forEach((slot,i)=>{
    let info='Slot vazio — toque para jogar aqui';
    let data=null;
    try{ const raw=localStorage.getItem(slotKey(slot)); if(raw) data=JSON.parse(raw); }catch(e){}
    if(data && data.version===1){
      info=`Dia ${data.day} · Nv ${data.level} · ${fmtBRL(data.money||0)}${data.character?.name?` · ${data.character.name}`:''}`;
    }
    const b=document.createElement('button');
    b.className='slotCard'+(state.slot===slot?' sel':'');
    b.innerHTML=`<b>💾 Slot ${i+1}${state.slot===slot?' ✓':''}</b><small>${info}</small>`;
    b.addEventListener('click',()=>{
      if(state.slot!==slot){ localStorage.setItem('projetoMoto1Slot',slot); location.reload(); }
    });
    box.appendChild(b);
  });
}
function openCharCreate(){
  const el=$('charCreate'); if(!el) return;
  el.classList.remove('hidden');
  const skinsBox=$('charSkins'), hairBox=$('charHairColors');
  if(skinsBox && !skinsBox.children.length){
    [0xffdbac,0xf2c79b,0xe0ac69,0xc68863,0x8d5524,0x6b4423].forEach(c=>{
      const b=document.createElement('button');
      b.className='swatchBtn'; b.style.background='#'+c.toString(16).padStart(6,'0'); b.dataset.skin=c;
      b.addEventListener('click',()=>{ charSel.skin=c; document.querySelectorAll('#charSkins .swatchBtn').forEach(x=>x.classList.toggle('sel',x.dataset.skin==String(c))); applyCharacter({...charSel, style:$('charStyle').value}); });
      skinsBox.appendChild(b);
    });
    [0x3e2723,0x212121,0x795548,0xd7ccc8,0xc62828,0xf9a825,0x4fc3f7].forEach(c=>{
      const b=document.createElement('button');
      b.className='swatchBtn'; b.style.background='#'+c.toString(16).padStart(6,'0'); b.dataset.hair=c;
      b.addEventListener('click',()=>{ charSel.hair=c; document.querySelectorAll('#charHairColors .swatchBtn').forEach(x=>x.classList.toggle('sel',x.dataset.hair==String(c))); applyCharacter({...charSel, style:$('charStyle').value}); });
      hairBox.appendChild(b);
    });
    const outSel=$('charOutfit');
    OUTFITS.forEach(o=>{ const op=document.createElement('option'); op.value=o.id; op.textContent=o.name; outSel.appendChild(op); });
    $('charStyle').addEventListener('change',e=>applyCharacter({...charSel, style:e.target.value}));
    $('charRandom').addEventListener('click',()=>{
      charSel={skin:pick([0xffdbac,0xf2c79b,0xe0ac69,0xc68863,0x8d5524]), hair:pick([0x3e2723,0x212121,0x795548,0xd7ccc8,0xc62828,0xf9a825])};
      $('charStyle').value=pick(['curto','longo','moicano','careca']);
      $('charName').value=pick(['Rafa','Gabi','Leo','Nina','Caio','Bia','Ruan','Lara']);
      applyCharacter({...charSel, style:$('charStyle').value});
      document.querySelectorAll('#charSkins .swatchBtn').forEach(x=>x.classList.toggle('sel',x.dataset.skin==String(charSel.skin)));
      document.querySelectorAll('#charHairColors .swatchBtn').forEach(x=>x.classList.toggle('sel',x.dataset.hair==String(charSel.hair)));
    });
    $('charStart').addEventListener('click',()=>{
      const nome=($('charName').value||'').trim() || 'Piloto(a)';
      S.character={name:nome, gender:$('charGender').value, skin:charSel.skin, hair:charSel.hair, style:$('charStyle').value};
      S.outfit=$('charOutfit').value||'casual';
      S.tutorialDone=false;
      applyOutfit(); applyCharacter();
      el.classList.add('hidden');
      state.save();
      notify(`👋 Bem-vindo(a) a Moto City, <b>${nome}</b>! Tutorial rápido começando...`,'gold');
      startTutorial();
    });
  }
  applyCharacter({...charSel, style:$('charStyle')?.value||'curto'});
}
$('btnPlay').addEventListener('click',()=>{
  if(hadSave){
    UI.showDialog('▶ Novo jogo',`Já existe progresso neste slot (Dia ${S.day} · Nível ${S.level}). Começar de novo apaga esse progresso. Troque de slot acima para manter os dois.`,[{label:'🗑️ Apagar e começar de novo',act:'newgame-confirm',primary:true},{label:'Cancelar',act:'dialog-close'}]);
    return;
  }
  startGame(false);
  if(!S.character) openCharCreate();
  else if(!S.tutorialDone) startTutorial();
});
$('btnContinue').addEventListener('click',()=>{
  startGame(true);
  if(!S.character){ S.character={name:'Piloto(a)', gender:'outro', skin:0xf2c79b, hair:0x3e2723, style:'curto'}; S.tutorialDone=true; applyCharacter(); state.save(); }
});
$('btnMenuConfig')?.addEventListener('click',()=>{
  const mc=$('menuConfig'); mc.classList.remove('hidden');
  $('mcVolume').value=Math.round((S.settings.volume??0.7)*100);
  $('mcQuality').value=S.settings.quality||'alta';
  $('mcGear').value=S.settings.gearMode||'auto';
  $('mcCreative').value=String(!!S.settings.creative);
});
$('mcVolume')?.addEventListener('change',e=>applySetting('volume',e.target.value));
$('mcQuality')?.addEventListener('change',e=>applySetting('quality',e.target.value));
$('mcGear')?.addEventListener('change',e=>applySetting('gearmode',e.target.value));
$('mcCreative')?.addEventListener('change',e=>applySetting('creative',e.target.value));
$('btnHow').addEventListener('click',()=>$('helpOverlay').classList.remove('hidden'));
$('btnResume').addEventListener('click',()=>togglePause(false));
$('btnSavePause').addEventListener('click',()=>{ syncOwned(); state.save(); notify('💾 Salvo!','good'); });
$('btnHelpPause').addEventListener('click',()=>$('helpOverlay').classList.remove('hidden'));
$('btnResetPause').addEventListener('click',()=>{ UI.showDialog('Apagar salvamento?','Progresso de TODOS os slots apagado para sempre.',[{label:'Apagar tudo',act:'reset-confirm',primary:true},{label:'Cancelar',act:'dialog-close'}]); });
$('btnResetAllSlots')?.addEventListener('click',()=>{ UI.showDialog('🗑️ Resetar todos os slots?','Isso apaga Slot 1, Slot 2, Slot 3 e o save antigo — dinheiro, veículos, casas e progresso. Não dá para desfazer.',[{label:'Apagar tudo do zero',act:'reset-confirm',primary:true},{label:'Cancelar',act:'dialog-close'}]); });
function startGame(cont){
  audio.init(S.settings.volume);
  playing=true; paused=false;
  $('startScreen').classList.add('hidden');
  $('pauseOverlay').classList.add('hidden');
  $('hud').classList.remove('hidden');
  if('ontouchstart' in window) $('touchControls').classList.remove('hidden');
  if(!hadSave) UI.notify('👋 Bem-vindo a Moto City!<br>Use <b>WASD</b> para se mover, <b>E</b> para entrar na sua moto.<br>Abra o celular com <b>P</b> para trabalhar!','gold');
  if(S.storyIndex<STORY.length&&!quest){
    const cap=STORY[S.storyIndex];
    setTimeout(()=>{ if(playing&&!quest) UI.notify(`📖 Nova missão da campanha:<br><b>${cap.cap} — ${cap.title}</b> com ${cap.npc}.<br>Abra o celular (P) › Missões › Aceitar.`,'gold'); },1200);
  }
  UI.setBadge();
}
renderSaveSlots();
if(hadSave){
  $('btnContinue').classList.remove('hidden');
  $('btnPlay').textContent='▶ Novo jogo (neste slot)';
  $('saveInfo').textContent=`💾 Slot atual: Dia ${S.day} · ${state.clock()} · Nível ${S.level} · ${fmtBRL(S.money)} · ${S.vehicles.length} veículo(s)${S.character?.name?` · ${S.character.name}`:''}`;
} else {
  $('saveInfo').textContent='Slot vazio — Jogar cria seu personagem e começa a jornada!';
}

// ---------- loop principal ----------
const clock=new THREE.Clock();
let saveTimer=0, hudTimer=0, minimapTimer=0;
let fpsNow=0, fpsFrames=0, fpsLast=performance.now(); // Fase 1: medicao p/ testes e p/ o dono (APP.fps)
const wetTemp={};
function loop(){
  requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),0.05);
  fpsFrames++;
  { const now=performance.now(); if(now-fpsLast>=500){ fpsNow=Math.round(fpsFrames*1000/(now-fpsLast)); fpsFrames=0; fpsLast=now; } }
  elapsed+=dt;
  const tSec=elapsed;
  // mundo sempre vivo (menu também)
  if(!paused){
    traffic.update(dt,{playerPos:player.pos,playerEnt,tSec,wet:isWet(),peds:peds.peds,onHonk:()=>{ if(Math.random()<0.5) audio.honk(); }});
    peds.update(dt,{time:elapsed,playerPos:player.pos,dangerPos:playerEnt?player.pos:null,dangerSpeed:playerEnt?Math.abs(playerEnt.speed):0});
    updateEffects(dt);
    updateEvents(dt);
  }
  if(playing&&!paused){
    updatePlayer(dt);
    handleCollisions(dt);
    detectInfractions(dt);
    updatePolice(dt);
    updateQuest(dt);
    updatePrompt();
    // relógio e necessidades
    const gameMin=dt*0.5; // 1s real = 0.5min de jogo
    advanceTimeMinutes(gameMin);
    if(S.work?.status==='shift') S.work.shiftMin=(S.work.shiftMin||0)+gameMin;
    if(testDrive && elapsed>testDrive.until) endTestDrive('tempo esgotado');
    // necessidades por hora de jogo
    S.hunger=clamp(S.hunger-gameMin*(5/60),0,100);
    S.thirst=clamp(S.thirst-gameMin*(7/60),0,100);
    S.energy=clamp(S.energy-gameMin*(4/60)*(playerEnt?0.6:1),0,100);
    S.hygiene=clamp((S.hygiene??90)-gameMin*0.02-((!playerEnt&&onFootSpeed>6)?dt*0.35:0),0,100);
    if(S.hunger<=0||S.thirst<=0){ S.health=clamp(S.health-dt*0.6,1,100); if(Math.random()<dt*0.05) notify('⚠ Você está morrendo de fome/sede! Compre comida no mercado.','bad'); }
    else if(S.hunger>35&&S.thirst>35&&S.health<100){ S.health=clamp(S.health+dt*0.5,0,100); }
    if(S.energy<=0){ S.health=clamp(S.health-dt*0.25,1,100); }
    if(S.health<=2){ S.health=15; const h=POIS.find(p=>p.id==='hosp1'); if(playerEnt)exitVehicle(); player.pos.set(h.x-6,0,h.z+4); notify('🏥 Você desmaiou e acordou no hospital (conta de R$ 120). Descanse e coma!','bad'); if(S.money>=120)S.money-=120; }
    // clima
    if(!weatherLock){
      weatherTimer-=gameMin;
      if(weatherTimer<=0){
        weatherTimer=rand(180,420);
        const r=Math.random();
        S.weather=r<0.5?'sol':r<0.7?'nublado':r<0.92?'chuva':'tempestade';
        notify(`🌦️ O tempo mudou: <b>${S.weather}</b>${isWet()?' — pista molhada, cuidado!':''}`);
        if(isWet()) pushNews(`Chuva em Moto City. Direção exige atenção redobrada.`);
      }
    }
    // conquista de velocidade etc
    checkAchievements();
    saveTimer+=dt; if(saveTimer>15){ saveTimer=0; syncOwned(); state.save(); }
    hudTimer+=dt; if(hudTimer>0.12){ hudTimer=0; UI.updateHUD(); }
    minimapTimer+=dt; if(minimapTimer>0.1){ minimapTimer=0; UI.drawMinimap(); }
  }
  world.update(dt,S.timeMin,S.weather,player.pos,tSec);
  sketchfabPeople.forEach((p,i)=>{ p.rotation.y=p.userData.baseRot+Math.sin(elapsed*0.6+i*1.7)*0.18; p.position.y=Math.abs(Math.sin(elapsed*1.8+i))*0.025; });
  furnitureGroup.visible = player.pos.x>850;
  updateCamera(dt);
  updateAudio(dt);
  updateHeadlight();
  if(UI.mapOpen()&&playing) UI.drawBigMap();
  renderer.render(scene,camera);
}
addEventListener('resize',()=>{ camera.aspect=innerWidth/innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth,innerHeight); });
addEventListener('beforeunload',()=>{ if(playing){ syncOwned(); state.save(); } });

UI.initUI(APP);
UI.updateHUD();
loop();
