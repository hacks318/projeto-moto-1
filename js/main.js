// PROJETO MOTO 1 — núcleo do jogo: jogador, física, polícia, missões, empregos, economia, eventos e loop
import * as THREE from '../vendor/three.module.js';
import { GameState, clamp, rand, pick, lerp } from './state.js';
import { AudioEngine } from './audio.js';
import { createWorld, collideCircle } from './world.js';
import { makeVehicleMesh, makePerson, animatePerson } from './models.js';
import { createVehicle, drivePhysics, forwardOf, angleDiff, angleNorm, angleLerp, TrafficSystem, PedSystem, knockFall } from './entities.js';
import { VEHICLES, POIS, JOBS, STORY, FOODS, OUTFITS, PROPERTIES, DISTRICTS, RACE_CPS, ACHIEVEMENTS, NEWS_TEMPLATES, fmtBRL, HIGHWAY, WORLD } from './data.js';
import * as UI from './ui.js';
const notify = UI.notify;

const $=id=>document.getElementById(id);
const state=new GameState();
const hadSave=state.load();
const S=state.s;
// defaults novos (secoes futuras) sem quebrar saves antigos
S.settings.gearMode = S.settings.gearMode==='manual' ? 'manual' : 'auto';
if(S.settings.traction === undefined) S.settings.traction = true;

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
const audio=new AudioEngine();

// ---------- jogador ----------
const outfitDef=()=>OUTFITS.find(o=>o.id===S.outfit)||OUTFITS[0];
const playerMesh=makePerson({skin:outfitDef().skin,shirt:outfitDef().shirt,pants:outfitDef().pants,shoes:outfitDef().shoes,helmet:outfitDef().helmet});
playerMesh.traverse(o=>{ if(o.isMesh) o.material=o.material.clone(); });
playerMesh.position.set(S.pos.x,0,S.pos.z);
scene.add(playerMesh);
function applyOutfit(){
  const o=outfitDef(), u=playerMesh.userData;
  u.torso.material.color.set(o.shirt); u.armL.material.color.set(o.shirt); u.armR.material.color.set(o.shirt);
  u.legL.material.color.set(o.pants); u.legR.material.color.set(o.pants);
  u.head.material.color.set(o.skin);
  // sapatos
  playerMesh.children.forEach(c=>{ if(c.geometry?.parameters?.width===0.17) c.material.color.set(o.shoes); });
  if(u.helmet){ u.helmet.children.forEach((c,i)=>{ if(i===0) c.material.color.set(o.helmet); }); }
}
applyOutfit();

const player={ pos:playerMesh.position, heading:S.heading||0, speedKmh:0, inVehicle:false, walkPhase:0, moving:0 };
let playerEnt=null; // veículo atual
let camYaw=player.heading+Math.PI, camPitch=0.42, camDist=9, camDistMode=0;
let camMode='third'; // third | handlebar | interior | photo
let shiftQueued=0, wasFallen=false;
let playing=false, paused=false;
let elapsed=0;

// ---------- veículos do mundo ----------
const traffic=new TrafficSystem(scene,world);
traffic.spawnInitial(26);
const peds=new PedSystem(scene); peds.spawnInitial(46);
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
// veículos do jogador (salvos)
S.vehicles.forEach(v=>{
  const e=createVehicle(scene,v.model,{id:v.id,color:v.color,x:v.x,z:v.z,heading:v.heading,fuel:v.fuel,damage:v.damage,upgrades:v.upgrades,owned:true,driver:'parked',plate:v.plate,oil:v.oil??100,brakeWear:v.brakeWear??100,tireFlat:!!v.tireFlat});
  cloneMats(e.mesh); ownedEnts.push(e); attachDriver(e); e.driverMesh.visible=false;
});
// estacionados roubáveis / cenário
{
  const spots=[[-108,60],[108,-180],[-300,108],[180,300],[-180,-300],[360,108],[-60,480],[480,-180],[-420,180],[240,-420],[-492,-60],[60,-420]];
  spots.forEach(([x,z],i)=>{
    const model=pick(['carro_popular','moto_popular','caminhonete','scooter','carro_sedan']);
    const e=createVehicle(scene,model,{x:x+rand(-4,4),z:z+rand(-3,3),heading:pick([0,Math.PI/2,Math.PI,-Math.PI/2]),driver:'parked'});
    cloneMats(e.mesh); attachDriver(e); if(e.driverMesh) e.driverMesh.visible=false;
    parkedEnts.push(e);
  });
}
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
    rec.oil=e.oil??100; rec.brakeWear=e.brakeWear??100; rec.tireFlat=!!e.tireFlat;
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
  if(e.fuel<=0) notify('⛽ Sem combustível! Chame o guincho pelo celular (Emergência) ou empurre até um posto.','bad');
  UI.updateHUD();
}
function exitVehicle(){
  if(!playerEnt) return;
  const e=playerEnt;
  const f=forwardOf(e.heading);
  player.pos.set(e.mesh.position.x+f.x*2.6*Math.cos(e.heading)-f.z*2.2,0,e.mesh.position.z+f.z*2.6*Math.cos(e.heading)*-1+f.x*2.2);
  // posição lateral simples:
  player.pos.set(e.mesh.position.x+Math.cos(e.heading)*2.4,0,e.mesh.position.z-Math.sin(e.heading)*2.4);
  player.heading=e.heading; e.speed=0; e.driver=e.owned?'parked':'parked';
  e.fallen=0; e.wheelie=0; e.stoppie=0; e.mesh.rotation.z=0; e.mesh.rotation.x=0; wasFallen=false;
  if(e.vel) e.vel={x:0,z:0};
  if(e.owned && e.driverMesh) e.driverMesh.visible=false;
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
    if(p.x>880&&p.z>880){ p.x=clamp(p.x,893,907); p.z=clamp(p.z,895,905); }
    else { p.x=clamp(p.x,-592,592); p.z=clamp(p.z,-592,592); }
  };
  // jogador / veículo do jogador
  const body = playerEnt? playerEnt.mesh.position : player.pos;
  const radius = playerEnt? playerEnt.radius : 0.7;
  const prevSpeed = playerEnt? Math.abs(playerEnt.speed): onFootSpeed;
  const hitB = inside? false : collideCircle(colliders, body, radius);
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
    UI.setPrompt('<b>E</b> Sair de casa');
    currentInteract={fn:()=>exitHouse()};
    return;
  }
  // ação de quest
  const qi=questInteract();
  if(qi){ UI.setPrompt(`<b>E</b> ${qi.label}`); currentInteract=qi; return; }
  if(playerEnt){
    // de dentro do veículo dá para usar posto/oficina/concessionária/garagem/banco/delegacia
    const pn2=poiNear(player.pos,17);
    if(pn2 && ['posto','oficina','motos','garagem','delegacia','banco'].includes(pn2.poi.kind)){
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
  player.pos.set(906,0,901); player.heading=-Math.PI/2;
  camYaw=player.heading+Math.PI;
  snapCameraBehind();
  UI.hidePanel(); UI.closePhone();
  notify(`🏠 <b>${prop.name}</b> — sua casa. Descanse: durma no quarto (perto da cama aperte E? use o painel da casa na rua). Saia pela porta leste (E).`);
  state.save();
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
    <div class="sect">Trabalho</div>
    ${row('Vaga: Mecânico','Reboque veículos quebrados para cá',`<button class="btn" data-act="job-start" data-arg="mecanico">Trabalhar</button>`)}
    <p class="hint">Dica: o Sargento da oficina (Tio Beto) te ajuda no comecinho da campanha pelo celular.</p>`);
}
function panelConcessionaria(poi){
  const list=Object.entries(VEHICLES).filter(([k,v])=>!v.police && v.price>0);
  const cur=playerEnt;
  const sellVal=cur&&cur.owned? Math.round(cur.spec.price*0.6*(1-cur.damage/160)):0;
  UI.showPanel('🏍️ '+poi.name,`
    ${cur?`<div class="ph-card">No seu veículo (<b>${cur.spec.name}</b>): ${cur.owned?`venda por <b>${fmtBRL(sellVal)}</b> <button class="btn sm danger" data-act="sell-vehicle">Vender</button>`:'<span class="warn">veículo não é seu — venda só o que é seu!</span>'}</div>`:''}
    <div class="sect">Veículos novos</div>
    ${list.map(([k,v])=>row(`${v.name} — ${fmtBRL(v.price)}`,`${v.top} km/h · ${v.tank}L · ${v.desc}`,`<button class="btn ${S.money>=v.price?'primary':''}" data-act="buy-vehicle" data-arg="${k}">Comprar</button>`)).join('')}
    <p class="hint">Comprando, o veículo aparece estacionado aqui na frente. Guarde na garagem pública ou na sua casa.</p>`);
}
function panelFood(poi,note){
  UI.showPanel((poi.kind==='mercado'?'🛒 ':'🍔 ')+poi.name,`
    <p>${note}. Comer agora recupera fome/sede/energia.</p>
    ${FOODS.map(f=>row(`${f.name} — <span class="price">${fmtBRL(f.price)}</span>`,`fome +${f.hunger} · sede +${f.thirst} · energia +${f.energy}`,`<button class="btn primary sm" data-act="food-buy" data-arg="${f.id}">Comprar</button>`)).join('')}`);
}
function panelRoupas(poi){
  UI.showPanel('👕 '+poi.name,`
    <p>Troque de visual e capacete:</p>
    ${OUTFITS.map(o=>row(`<span class="swatch" style="background:#${o.helmet.toString(16).padStart(6,'0')}"></span>${o.name} ${S.outfit===o.id?'✅':''}`, fmtBRL(o.price),`<button class="btn sm ${S.outfit===o.id?'':'primary'}" data-act="outfit-buy" data-arg="${o.id}">${S.outfit===o.id?'Vestindo':'Vestir'}</button>`)).join('')}`);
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
    </div><p class="hint">Tudo também no app Banco do celular.</p>`);
}
function panelGaragem(poi){
  const items=ownedEnts.map(e=>{
    const here=Math.hypot(e.mesh.position.x-player.pos.x,e.mesh.position.z-player.pos.z)<30;
    return row(`${e.spec.name} (${e.plate})`,`${here?'📍 aqui pertinho':Math.round(Math.hypot(e.mesh.position.x-player.pos.x,e.mesh.position.z-player.pos.z))+' m'} · ⛽ ${e.fuel.toFixed(0)}L · 🔧 ${Math.round(e.damage)}%`, e===playerEnt?'':`<button class="btn sm" data-act="garage-retrieve" data-arg="${e.id}">Trazer</button>`);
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
    if(owned) html+=row(`Vender por ${fmtBRL(Math.round(prop.price*0.8))}`,'os veículos ficam onde estão',`<button class="btn danger sm" data-act="house-sell">Vender</button>`);
    if(rented) html+=row('Devolver as chaves','encerra o aluguel',`<button class="btn danger sm" data-act="house-cancel">Devolver</button>`);
  }
  UI.showPanel('🏠 '+prop.name,html);
}

// ---------- quests / empregos / campanha ----------
let quest=null;
Object.defineProperty(window,'__noop',{value:1});
const APP={
  state, player, audio, world,
  get playerVehicleEnt(){ return playerEnt; },
  get quest(){ return quest; },
  get questMarker(){ return quest? quest.marker : null; },
  get camMode(){ return camMode; },
  get gpsTarget(){ return gpsTarget; },
  get navHeading(){ return angleNorm(camYaw+Math.PI); },
  setGPS(pos,label){ gpsTarget={x:pos.x,z:pos.z,label:label||'Destino'}; UI.notify(`🗺️ GPS: <b>${gpsTarget.label}</b> — ${Math.round(Math.hypot(gpsTarget.x-player.pos.x,gpsTarget.z-player.pos.z))} m`); },
  onSetting:(k,v)=>applySetting(k,v),
  touch:(a,down)=>{ if(a==='accel')touch.accel=down; if(a==='brake')touch.brake=down; if(a==='clutch')touch.clutch=down; if(a==='gearup'&&down)shiftQueued=1; if(a==='geardown'&&down)shiftQueued=-1; if(a==='interact'&&down)doInteract(); if(a==='camera'&&down){cycleCamera();} if(a==='horn'&&down&&playerEnt)audio.honk(); },
  touchJoy:(x,y)=>{ touchJoyVec={x,y}; },
  getNews:()=>newsItems,
  refreshHUD:()=>UI.updateHUD(),
  onUIAction:(act,arg,el)=>handleAction(act,arg,el),
};
let gpsTarget=null;
window.APP=APP; // acesso para testes/debug e integrações
function applySetting(k,v){
  if(k==='volume'){ S.settings.volume=clamp(parseInt(v)/100,0,1); if(audio.master) audio.master.gain.value=S.settings.volume; }
  if(k==='quality'){ S.settings.quality=v; renderer.shadowMap.enabled=v!=='baixa'; renderer.setPixelRatio(v==='baixa'?1:Math.min(devicePixelRatio,2)); scene.traverse(o=>{ if(o.material) o.material.needsUpdate=true; }); }
  if(k==='weather'){ if(v==='auto'){ weatherLock=false; notify('🌤️ Clima automático ligado'); } else { weatherLock=true; S.weather=v; notify('🌦️ Clima definido: '+v); } }
  if(k==='gearmode'){ S.settings.gearMode = v==='manual'?'manual':'auto'; notify('⚙️ Marchas: '+(S.settings.gearMode==='manual'?'MANUAL — . sobe, , desce, X embreagem':'AUTOMÁTICO')); }
  if(k==='traction'){ S.settings.traction = v==='true'; notify('🛞 Controle de tração '+(S.settings.traction?'ligado':'desligado')); }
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
  const title=q.title;
  cleanupQuest(true);
  S.questLight=null;
  state.save(); UI.updateHUD();
}
function failQuest(msg){
  if(!quest) return;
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

function startJob(jobId){
  if(quest){ notify('⚠ Termine ou cancele o trabalho atual para pegar outro (celular › Missões › Cancelar).','bad'); return; }
  const job=JOBS.find(j=>j.id===jobId); if(!job) return;
  UI.closePhone(); UI.hidePanel();
  let q=null;
  const placePoi=POIS.find(p=>p.name===job.place);
  if(job.kind==='delivery'){
    q=buildDelivery({title:job.name+' — entrega',jobId:job.id,pickup:placePoi?{x:placePoi.x,z:placePoi.z}:{x:0,z:0},from:job.place,base:job.base,perKm:job.perKm,req:job.req,timed:job.id==='pizza'?150:null,cargo:job.id==='pizza'?'pizza 🍕':'carga'});
  } else if(job.kind==='taxi'){
    q=buildTaxi({title:job.name+' — corrida',jobId:job.id,pickup:placePoi?{x:placePoi.x,z:placePoi.z}:{x:0,z:0},base:job.base,perKm:job.perKm,req:job.req});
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
  if(quest){ notify('⚠ Conclua o trabalho atual antes do próximo capítulo.','bad'); return; }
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
  const near=(p,r)=>p&&Math.hypot(p.x-player.pos.x,p.z-player.pos.z)<r;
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
  const near=(p,r)=>p&&Math.hypot(p.x-player.pos.x,p.z-player.pos.z)<r;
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
  // marcador pulsante genérico: mantém gps no marcador da quest quando não é race/perseguição
  if(q.marker&&q.type!=='race'&&q.type!=='police'&&q.type!=='policeassist'){
    gpsTarget={x:q.marker.x,z:q.marker.z,label:q.title};
  }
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

// ---------- ações da UI ----------
function handleAction(act,arg,el){
  const a=arg;
  switch(act){
    case 'phone-home': UI.renderPhone('home'); break;
    case 'dialog-close': UI.hideDialog(); break;
    case 'bank-deposit': { const v=parseInt(a); if(S.money>=v){ S.money-=v; S.bank+=v; notify(`🏦 Depositado ${fmtBRL(v)}`,'money'); audio.cash(); } else notify('💸 Saldo insuficiente na conta.','bad'); state.save(); break; }
    case 'bank-withdraw': { const v=parseInt(a); if(S.bank>=v){ S.bank-=v; S.money+=v; notify(`💵 Sacado ${fmtBRL(v)}`,'money'); audio.cash(); } else notify('💸 Saldo insuficiente na poupança.','bad'); state.save(); break; }
    case 'bank-loan': { const v=parseInt(a); S.bank+=v; S.debt=(S.debt||0)+v; notify(`🏦 Empréstimo de ${fmtBRL(v)} creditado na poupança. Juros de 8%/dia — pague logo!`,'money'); audio.cash(); state.save(); break; }
    case 'bank-payloan': { const d=S.debt||0; const pay=Math.min(d,S.bank); if(pay>0){ S.bank-=pay; S.debt-=pay; notify(`✅ Empréstimo quitado: ${fmtBRL(pay)}`,'money'); } else if(S.money>0){ const p2=Math.min(d,S.money); S.money-=p2; S.debt-=p2; notify(`✅ Empréstimo quitado: ${fmtBRL(p2)}`,'money'); } else notify('💸 Sem saldo para pagar o empréstimo.','bad'); state.save(); break; }
    case 'contact-call': {
      const responses={'Tio Beto':'“Fala, sobrinho! Traz a moto pra oficina quando bater. E ó: não cai na mão da PM de bobeira.”','Dona Marta':'“Olá! Pizza saindo do forno, entregador. Bora trampar!”','Sargento Rocha':'“190 na escuta. Ocorrência no anel rodoviário norte precisando de apoio civil...”','Lúcia':'“Oi! A Vila Alta agradece quem ajuda por aqui.”','Gerente Truckplan':'“Carga tá no pátio. Caminhão bom, estrada boa, pagamento ótimo.”','SAMU':'“SAMU 192. Descreva o local — a ambulância está a caminho da sua ocorrência.”','Seu Jorge':'“Alô! O táxi tá chamando, hein.”'};
      UI.showDialog('📞 '+a, responses[a]||'“Alô? Quem fala?”',[{label:'Desligar',act:'dialog-close',primary:true}]);
      S.messages.unshift({from:a,text:'Chamada realizada pelo celular.',time:state.clock()}); UI.setBadge();
      break; }
    case 'gps-set': { const p=POIS.find(x=>x.id===a); if(p) APP.setGPS({x:p.x,z:p.z},p.name); UI.closePhone(); break; }
    case 'gps-clear': gpsTarget=null; notify('🗺️ GPS limpo.'); break;
    case 'job-start': startJob(a); break;
    case 'story-start': {
      const cap=STORY[S.storyIndex]; if(!cap) break;
      UI.showDialog(`${cap.npc} — ${cap.cap}`,`“${cap.text}”\n\n💰 Recompensa: ${fmtBRL(cap.reward)} · +${cap.xp} XP`,[{label:'Aceitar missão',act:'story-accept',arg:'1',primary:true},{label:'Agora não',act:'dialog-close'}]);
      break; }
    case 'story-accept': UI.hideDialog(); startStoryQuest(); break;
    case 'quest-cancel': failQuest('Trabalho cancelado. O contratante ficou chateado.'); break;
    case 'race-start': startRaceFromUI(); break;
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
      if(!state.spend(o.price)){ notify('💸 Dinheiro insuficiente.','bad'); break; }
      S.outfit=a; applyOutfit(); notify(`👕 Novo visual: <b>${o.name}</b>!`,'good'); audio.cash(); refreshPanel(); state.save(); break; }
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
      if(!playerEnt) break;
      const cost=Math.max(120,Math.round(playerEnt.damage*16));
      if(playerEnt.damage<1 && !playerEnt.tireFlat && (playerEnt.oil??100)>95 && (playerEnt.brakeWear??100)>95){ notify('🔧 Veículo já está inteiro!'); break; }
      if(!state.spend(cost)){ notify(`💸 Reparo custa ${fmtBRL(cost)}.`,'bad'); break; }
      playerEnt.damage=0; playerEnt.oil=100; playerEnt.brakeWear=100; playerEnt.tireFlat=false;
      if(playerEnt.smoke) playerEnt.smoke.visible=false;
      notify(`🔧 ${playerEnt.spec.name} revisado por completo! (-${fmtBRL(cost)})`,'money'); audio.cash(); refreshPanel(); syncOwned(); state.save(); break; }
    case 'oil-change': {
      if(!playerEnt) break;
      if((playerEnt.oil??100)>95){ notify('🛢️ Óleo já está bom.'); break; }
      if(!state.spend(150)){ notify('💸 Troca de óleo custa R$ 150.','bad'); break; }
      playerEnt.oil=100; notify('🛢️ Óleo trocado! (-R$ 150)','money'); audio.cash(); refreshPanel(); syncOwned(); state.save(); break; }
    case 'tire-fix': {
      if(!playerEnt) break;
      if(!playerEnt.tireFlat){ notify('🛞 Pneu está inteiro.'); break; }
      if(!state.spend(220)){ notify('💸 Pneu novo custa R$ 220.','bad'); break; }
      playerEnt.tireFlat=false; notify('🛞 Pneu novo instalado! (-R$ 220)','money'); audio.cash(); refreshPanel(); syncOwned(); state.save(); break; }
    case 'traction-toggle': {
      S.settings.traction = S.settings.traction===false;
      notify('🛞 Controle de tração '+(S.settings.traction?'LIGADO':'DESLIGADO')); state.save(); break; }
    case 'paint': {
      if(!playerEnt) break;
      if(!state.spend(250)){ notify('💸 Pintura custa R$ 250.','bad'); break; }
      const c=parseInt(a); const old=playerEnt.color; playerEnt.color=c;
      playerEnt.mesh.traverse(o=>{ if(o.isMesh&&o.material.color&&o.material.color.getHex()===old) o.material.color.setHex(c); });
      notify('🎨 Pintura nova! (-R$ 250)','good'); audio.cash(); refreshPanel(); syncOwned(); state.save(); break; }
    case 'upgrade': {
      if(!playerEnt) break;
      const costs=[900,1800,3200]; const lvl=playerEnt.upgrades[a]||0;
      if(lvl>=3) break;
      if(!state.spend(costs[lvl])){ notify(`💸 Upgrade custa ${fmtBRL(costs[lvl])}.`,'bad'); break; }
      playerEnt.upgrades[a]=lvl+1;
      notify(`🔧 Upgrade ${a} nível ${lvl+1} instalado!`,'gold'); audio.cash(); refreshPanel(); syncOwned(); state.save(); break; }
    case 'buy-vehicle': {
      const spec=VEHICLES[a]; if(!spec) break;
      if(!state.spend(spec.price)){ notify(`💸 ${spec.name} custa ${fmtBRL(spec.price)} — trabalhe e junte!`,'bad'); break; }
      const poi=currentPoi||POIS.find(p=>p.id==='concess1');
      const idx=ownedEnts.length;
      const e=createVehicle(scene,a,{x:poi.x-14+(idx%3)*7,z:poi.z+2,heading:Math.PI,color:spec.color,fuel:spec.tank,owned:true,driver:'parked',upgrades:{motor:0,freio:0,pneu:0},plate:'MTO-'+(1000+idx*7)});
      cloneMats(e.mesh); attachDriver(e); if(e.driverMesh)e.driverMesh.visible=false;
      ownedEnts.push(e);
      S.vehicles.push({id:e.id,model:a,color:spec.color,x:e.mesh.position.x,z:e.mesh.position.z,heading:Math.PI,fuel:spec.tank,damage:0,upgrades:{motor:0,freio:0,pneu:0},plate:e.plate,oil:100,brakeWear:100,tireFlat:false});
      notify(`🏍️ <b>${spec.name}</b> comprado por ${fmtBRL(spec.price)}! Está estacionado na frente da loja.`,'money'); audio.cash();
      checkAchievements(); refreshPanel(); state.save(); break; }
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
    case 'house-sleep': {
      const now=S.timeMin; let adv;
      if(now<7*60) adv=7*60-now; else adv=(1440-now)+7*60;
      advanceTimeMinutes(adv);
      S.energy=100; S.hunger=clamp(S.hunger-18,0,100); S.thirst=clamp(S.thirst-22,0,100); S.health=clamp(S.health+15,0,100);
      notify('😴 Você dormiu e acordou às 7h renovado. Bom dia, Moto City!','good');
      state.save(); refreshPanel(); break; }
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
    case 'save-now': state.save(); notify('💾 Jogo salvo!','good'); break;
    case 'reset-save': UI.showDialog('Apagar salvamento?','Isso apaga dinheiro, veículos, casas e progresso. Tem certeza?',[{label:'Apagar tudo',act:'reset-confirm',primary:true},{label:'Cancelar',act:'dialog-close'}]); break;
    case 'reset-confirm': state.reset(); localStorage.removeItem('projetoMoto1SaveV1'); location.reload(); break;
    case 'help-open': $('helpOverlay').classList.remove('hidden'); break;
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
    if(!blocked){
      const up=keys['KeyW']||keys['ArrowUp']||touch.accel;
      const down=keys['KeyS']||keys['ArrowDown']||touch.brake;
      const left=keys['KeyA']||keys['ArrowLeft'];
      const right=keys['KeyD']||keys['ArrowRight'];
      if(up) throttle=1;
      if(down){ if(e.speed>0.5) brake=1; else throttle=-0.7; }
      if(keys['Space']){ if(isMotoP) frontBrake=1; else { brake=Math.max(brake,1.2); handbrake=true; } }
      if(left) steer+=1;
      if(right) steer-=1;
      if(touchJoyVec.x) steer=clamp(-touchJoyVec.x*1.4,-1,1);
      if(touchJoyVec.y<-0.25) throttle=1; else if(touchJoyVec.y>0.25){ if(e.speed>0.5) brake=1; else throttle=-0.7; }
      clutch = !!keys['KeyX'] || !!touch.clutch;
      const shiftKey = !!keys['ShiftLeft']||!!keys['ShiftRight'];
      wheelieIn = isMotoP && shiftKey;              // Shift em moto = empinada
      if(!isMotoP && shiftKey && throttle>0) throttle=1.35; // Shift em carro = nitro
    }
    if(e.fuel<=0){ throttle=0; if(Math.abs(e.speed)<0.1) notifyOnce('nofuel','⛽ Sem combustível! Ligue para o guincho (celular › Emergência) por R$ 200.','bad'); }
    const gearMode = S.settings.gearMode==='manual' ? 'manual' : 'auto';
    drivePhysics(e,throttle,brake,steer,dt,{wet:isWet(), frontBrake, handbrake, clutch, wheelie:wheelieIn,
      gearMode, tractionControl:S.settings.traction!==false, shift: gearMode==='manual'?shiftQueued:0});
    shiftQueued=0;
    if(e._fallHurt){ e._fallHurt=false; S.health=clamp(S.health-6,1,100); damageVehicle(e,6); audio.crash(); notify('🤕 Você caiu! Espere levantar... cuidado com as manobras.','bad'); }
    const kmh=Math.abs(e.speed)*3.6;
    player.speedKmh=kmh;
    if(kmh>S.stats.topSpeed) S.stats.topSpeed=kmh;
    S.stats.kmDriven+=Math.abs(e.speed)*dt/1000;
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
      playerMesh.position.set(e.mesh.position.x,e.mesh.position.y+seatY,e.mesh.position.z);
      playerMesh.rotation.y=e.heading;
      playerMesh.rotation.x=e.mesh.rotation.x*0.85; // piloto acompanha empinada/stoppie
      playerMesh.rotation.z=e.mesh.rotation.z*0.7;
      animatePerson(playerMesh,elapsed,0,true);
      if(playerMesh.userData.helmet) playerMesh.userData.helmet.visible=e.spec.type==='moto'||e.model==='scooter';
      const fpView = camMode==='handlebar'||camMode==='interior';
      playerMesh.visible = !fpView && e.spec.type!=='carro'&&e.spec.type!=='truck'&&e.spec.type!=='police'&&e.spec.type!=='ambulance';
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
  notify('📸 Foto salva!','good');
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
    audio.setEngine(rpm,true,Math.abs(playerEnt.speed)>1?1:0.5);
  } else audio.setEngine(0,false);
  const nearCop=S.wanted>0&&policeEnts.some(p=>Math.hypot(p.mesh.position.x-player.pos.x,p.mesh.position.z-player.pos.z)<220);
  audio.setSiren(nearCop, nearCop?0.045:0);
  audio.setRain(isWet());
  audio.updateRadio(dt,S.settings.radio,S.settings.music&&playing,!!playerEnt);
}

// ---------- menu / pausa ----------
$('btnPlay').addEventListener('click',()=>{ startGame(false); });
$('btnContinue').addEventListener('click',()=>{ startGame(true); });
$('btnHow').addEventListener('click',()=>$('helpOverlay').classList.remove('hidden'));
$('btnResume').addEventListener('click',()=>togglePause(false));
$('btnSavePause').addEventListener('click',()=>{ syncOwned(); state.save(); notify('💾 Salvo!','good'); });
$('btnHelpPause').addEventListener('click',()=>$('helpOverlay').classList.remove('hidden'));
$('btnResetPause').addEventListener('click',()=>{ UI.showDialog('Apagar salvamento?','Progresso apagado para sempre.',[{label:'Apagar tudo',act:'reset-confirm',primary:true},{label:'Cancelar',act:'dialog-close'}]); });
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
if(hadSave){
  $('btnContinue').classList.remove('hidden');
  $('btnPlay').textContent='▶ Novo jogo (continua o save)';
  $('saveInfo').textContent=`💾 Save encontrado: Dia ${S.day} · ${state.clock()} · Nível ${S.level} · ${fmtBRL(S.money)} · ${S.vehicles.length} veículo(s)`;
} else {
  $('saveInfo').textContent='Sem salvamento ainda — sua jornada começa agora!';
}

// ---------- loop principal ----------
const clock=new THREE.Clock();
let saveTimer=0, hudTimer=0, minimapTimer=0;
const wetTemp={};
function loop(){
  requestAnimationFrame(loop);
  const dt=Math.min(clock.getDelta(),0.05);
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
    // necessidades por hora de jogo
    S.hunger=clamp(S.hunger-gameMin*(5/60),0,100);
    S.thirst=clamp(S.thirst-gameMin*(7/60),0,100);
    S.energy=clamp(S.energy-gameMin*(4/60)*(playerEnt?0.6:1),0,100);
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
