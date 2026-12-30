// PROJETO MOTO 1 — interface: HUD, celular, mapa, painéis e notificações
import { POIS, JOBS, STORY, FOODS, OUTFITS, VEHICLES, PROPERTIES, CONTACTS, fmtBRL, DISTRICTS } from './data.js';
import { clamp } from './state.js';

const $ = id => document.getElementById(id);
let APP=null;

export function notify(text, type='info'){
  const box=$('toasts'); if(!box) return;
  const el=document.createElement('div');
  el.className='toast '+type; el.innerHTML=text;
  box.appendChild(el);
  setTimeout(()=>{ el.classList.add('out'); setTimeout(()=>el.remove(),400); }, 4200);
  while(box.children.length>5) box.firstChild.remove();
}
export function setPrompt(html){ const p=$('prompt'); if(!p) return; if(html){ p.innerHTML=html; p.classList.remove('hidden'); } else p.classList.add('hidden'); }
export function showPanel(title, html){
  $('panelTitle').textContent=title; $('panelBody').innerHTML=html; $('panel').classList.remove('hidden');
}
export function hidePanel(){ $('panel')?.classList.add('hidden'); }
export function panelOpen(){ return !$('panel')?.classList.contains('hidden'); }
export function showDialog(title, text, buttons=[]){
  $('dialogTitle').textContent=title; $('dialogText').textContent=text;
  const b=$('dialogBtns'); b.innerHTML='';
  buttons.forEach(btn=>{
    const el=document.createElement('button'); el.className='btn '+ (btn.primary?'primary':'');
    el.textContent=btn.label; el.dataset.act=btn.act; if(btn.arg!==undefined) el.dataset.arg=btn.arg;
    b.appendChild(el);
  });
  $('dialog').classList.remove('hidden');
}
export function hideDialog(){ $('dialog')?.classList.add('hidden'); }
export function dialogOpen(){ return !$('dialog')?.classList.contains('hidden'); }

function stars(n){ return '★'.repeat(n)+'<span class="dim">'+'★'.repeat(Math.max(0,5-n))+'</span>'; }

export function updateHUD(){
  if(!APP) return;
  const s=APP.state.s, p=APP.player;
  $('hudMoney').textContent = fmtBRL(s.money) + (s.bank? `  ·  🏦 ${fmtBRL(s.bank)}`:'');
  $('hudClock').textContent = `Dia ${s.day} · ${APP.state.clock()}`;
  const isNight = s.timeMin<360 || s.timeMin>1140;
  $('hudWeather').textContent = isNight && s.weather==='sol' ? '🌙' : (({sol:'☀️', nublado:'☁️', chuva:'🌧️', tempestade:'⛈️'})[s.weather]||'☀️');
  $('wantedStars').innerHTML = s.wanted>0? stars(s.wanted):'';
  $('wantedBox').classList.toggle('hidden', !(s.wanted>0));
  const setBar=(id,v)=>{ const el=$(id); if(el) el.style.width=clamp(v,0,100)+'%'; };
  setBar('barHealth',s.health); setBar('barHunger',s.hunger); setBar('barThirst',s.thirst); setBar('barEnergy',s.energy); setBar('barHygiene',s.hygiene??90);
  // velocímetro
  const kmh = Math.round(Math.abs(p.speedKmh||0));
  $('speedNum').textContent=kmh;
  const needle=$('needle'); if(needle) needle.style.transform=`rotate(${-120 + clamp(kmh/300,0,1)*240}deg)`;
  // marcha + giro (secao 5)
  if(p.inVehicle && APP.playerVehicleEnt){
    const v=APP.playerVehicleEnt;
    const mode = s.settings.gearMode==='manual'?'M':'A';
    const warns = [v.tireFlat?'🛞 pneu furado':'', (v.oil??100)<25?'🛢️ óleo baixo':'', Math.abs(v.slip||0)>3.5?'💨 derrapando':''].filter(Boolean).join(' ');
    const telem = `${Math.round(v.weightKg||0)} kg · susp ${Math.round((v.suspBase||0)*100)}%`;
    $('gearInfo').textContent = `${v.spec.name} · ${mode}${v.gear<0?'R':v.gear} · ${Math.round((v.rpm||0)*9)}k rpm · ${telem}${v.fallen>0?' · 🤕 CAÍDO':''} ${warns}`;
  } else $('gearInfo').textContent = 'A pé';
  // combustível / dano / oficina
  if(p.inVehicle && APP.playerVehicleEnt){
    const v=APP.playerVehicleEnt;
    $('fuelBox').classList.remove('hidden');
    $('fuelBar').style.width=clamp(v.fuel/Math.max(1,v.spec.tank)*100,0,100)+'%';
    $('fuelBar').classList.toggle('low', v.fuel<v.spec.tank*0.18);
    $('fuelText').textContent=`⛽ ${v.fuel.toFixed(1)}L · 🔧 ${Math.round(v.damage)}% · 🛢️ ${Math.round(v.oil??100)}% · 🛞 ${Math.round(v.weightKg||0)}kg${v.tireFlat?' · 🛞 FURADO':''}`;
    $('damageBar').style.width=clamp(v.damage,0,100)+'%';
    const rb=$('rpmBar'); if(rb){ rb.style.width=clamp((v.rpm||0)*100,0,100)+'%'; rb.classList.toggle('redline',(v.rpm||0)>0.92); }
  } else $('fuelBox').classList.add('hidden');
  // missão atual
  const q=APP.quest;
  const mt=$('missionTracker');
  if(q){
    mt.classList.remove('hidden');
    $('missionTitle').textContent=q.title;
    $('missionObj').innerHTML=q.objective||'';
    if(q.type==='tutorial') $('missionObj').innerHTML+='<br><button class="btn sm" data-act="tutorial-skip">⏩ Pular tutorial</button>';
    if(q.timer!==undefined && q.timer!==null){
      $('missionTimer').textContent = q.timer>0? `⏱ ${Math.floor(q.timer/60)}:${String(Math.floor(q.timer%60)).padStart(2,'0')}` : '⏰ ATRASADO (recompensa menor)';
      $('missionTimer').classList.toggle('late', q.timer<=0);
    } else $('missionTimer').textContent='';
  } else if(s.storyIndex < STORY.length){
    mt.classList.remove('hidden');
    const cap=STORY[s.storyIndex];
    $('missionTitle').textContent='📖 '+cap.cap+': '+cap.title;
    $('missionObj').innerHTML=`Fale com <b>${cap.npc}</b> — abra o celular (P) › Missões`;
    $('missionTimer').textContent='';
  } else {
    mt.classList.remove('hidden');
    $('missionTitle').textContent='🏙️ Vida livre em Moto City';
    $('missionObj').innerHTML='Trabalhe pelo celular (P), corra na rodovia ou explore o mapa (M).';
    $('missionTimer').textContent='';
  }
  // GPS
  const gps=$('gpsInfo');
  if(APP.gpsTarget){
    const d=Math.hypot(APP.gpsTarget.x-p.pos.x, APP.gpsTarget.z-p.pos.z);
    gps.classList.remove('hidden');
    $('gpsDist').textContent = d>=1000? (d/1000).toFixed(1)+' km' : Math.round(d)+' m';
    $('gpsLabel').textContent = APP.gpsTarget.label||'Destino';
    const rel = angleDelta(APP.navHeading??p.heading, Math.atan2(APP.gpsTarget.x-p.pos.x, APP.gpsTarget.z-p.pos.z));
    const arrow=$('gpsArrow'); if(arrow) arrow.style.transform=`rotate(${rel*180/Math.PI}deg)`;
  } else gps.classList.add('hidden');
  // nível/xp
  $('hudLevel').textContent=`Nv ${s.level}`;
  $('xpBar').style.width=clamp(s.xp/APP.state.levelNeed(s.level)*100,0,100)+'%';
}
function angleDelta(a,b){ let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return d; }

export function drawMinimap(){
  if(!APP) return;
  const cv=$('minimap'); if(!cv||cv.offsetParent===null && cv.style.display==='none') { /* continua */ }
  const ctx=cv.getContext('2d'); const W=cv.width,H=cv.height;
  const p=APP.player.pos; const scale=0.35; // metros->px
  ctx.fillStyle='#1d2b1f'; ctx.fillRect(0,0,W,H);
  const toPx=(x,z)=>[W/2+(x-p.x)*scale, H/2+(z-p.z)*scale];
  // quarteirões
  ctx.fillStyle='#3d5a3a';
  for(let x=-540;x<=540;x+=120) for(let z=-540;z<=540;z+=120){ const [px,pz]=toPx(x,z); ctx.fillRect(px-18,pz-18,36,36); }
  // estradas
  ctx.strokeStyle='#cfd8dc'; ctx.lineWidth=5;
  for(let v=-540;v<=540;v+=120){ let [ax,az]=toPx(v,-600); ctx.beginPath(); ctx.moveTo(ax,az); [ax,az]=toPx(v,600); ctx.lineTo(ax,az); ctx.stroke(); }
  for(let v=-540;v<=540;v+=120){ let [ax,az]=toPx(-600,v); ctx.beginPath(); ctx.moveTo(ax,az); [ax,az]=toPx(600,v); ctx.lineTo(ax,az); ctx.stroke(); }
  ctx.strokeStyle='#ffca28'; ctx.lineWidth=4; ctx.strokeRect(...toPx(-548-10,-548-10), (20+1096)*scale/2*2*0.5*2, (20+1096)*scale/2*2*0.5*2);
  // POIs próximos
  const icons={posto:'#ff9800',oficina:'#90a4ae',motos:'#42a5f5',mercado:'#66bb6a',restaurante:'#ec407a',roupas:'#ab47bc',hospital:'#ef5350',delegacia:'#5c6bc0',banco:'#26a69a',garagem:'#ffa726',aeroporto:'#ffee58',emprego:'#26c6da'};
  POIS.forEach(poi=>{
    const [px,pz]=toPx(poi.x,poi.z); if(px<-10||px>W+10||pz<-10||pz>H+10) return;
    ctx.fillStyle=icons[poi.kind]||'#fff'; ctx.beginPath(); ctx.arc(px,pz,4,0,7); ctx.fill();
    ctx.strokeStyle='#111'; ctx.lineWidth=1; ctx.stroke();
  });
  // alvo GPS / quest
  const drawTarget=(t,color)=>{
    if(!t) return; const [px,pz]=toPx(t.x,t.z);
    ctx.fillStyle=color; ctx.beginPath(); ctx.arc(clamp(px,8,W-8),clamp(pz,8,H-8),6,0,7); ctx.fill();
    ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
  };
  drawTarget(APP.gpsTarget,'#00e5ff');
  if(APP.questMarker) drawTarget(APP.questMarker,'#ffc400');
  // jogador (seta)
  ctx.save(); ctx.translate(W/2,H/2); ctx.rotate(-(APP.player.heading||0)+Math.PI);
  ctx.fillStyle='#fff'; ctx.strokeStyle='#111';
  ctx.beginPath(); ctx.moveTo(0,-9); ctx.lineTo(6,7); ctx.lineTo(-6,7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  const d=DISTRICTS.find(d0=>Math.hypot(p.x-d0.x,p.z-d0.z)<d0.r && d0.r<300);
  $('districtName').textContent = d? d.name : 'Rodovias de Moto City';
}

// ---------------- MAPA COMPLETO ----------------
let mapView={cx:0,cz:0,scale:0.55};
export function openMap(){
  $('mapOverlay').classList.remove('hidden');
  if(APP){ mapView.cx=APP.player.pos.x; mapView.cz=APP.player.pos.z; }
  drawBigMap();
}
export function closeMap(){ $('mapOverlay')?.classList.add('hidden'); }
export function mapOpen(){ return !$('mapOverlay')?.classList.contains('hidden'); }
export function drawBigMap(){
  if(!APP) return;
  const cv=$('bigmap'); const ctx=cv.getContext('2d'); const W=cv.width,H=cv.height;
  const {cx,cz,scale}=mapView;
  const toPx=(x,z)=>[W/2+(x-cx)*scale, H/2+(z-cz)*scale];
  ctx.fillStyle='#20361f'; ctx.fillRect(0,0,W,H);
  // fundo por bairro
  DISTRICTS.filter(d=>d.r<300).forEach(d=>{
    const [px,pz]=toPx(d.x,d.z); ctx.fillStyle=d.color+'33'; ctx.beginPath(); ctx.arc(px,pz,d.r*scale,0,7); ctx.fill();
  });
  // água lago
  ctx.fillStyle='#29b6f6'; const [lx,lz]=toPx(500,-470); ctx.beginPath(); ctx.ellipse(lx,lz,55*1.4*scale,55*0.75*scale,0,0,7); ctx.fill();
  // pista aeroporto
  ctx.fillStyle='#37474f'; const [ax,az]=toPx(360,420); ctx.fillRect(ax-180*scale,az-21*scale,360*scale,42*scale);
  ctx.fillStyle='#fff'; ctx.fillRect(ax-170*scale,az-1.5*scale,340*scale,3*scale);
  // estradas
  ctx.strokeStyle='#eceff1'; ctx.lineWidth=Math.max(2,18*scale);
  for(let v=-540;v<=540;v+=120){ const [x1,z1]=toPx(v,-600),[x2,z2]=toPx(v,600); ctx.beginPath(); ctx.moveTo(x1,z1); ctx.lineTo(x2,z2); ctx.stroke(); }
  for(let v=-540;v<=540;v+=120){ const [x1,z1]=toPx(-600,v),[x2,z2]=toPx(600,v); ctx.beginPath(); ctx.moveTo(x1,z1); ctx.lineTo(x2,z2); ctx.stroke(); }
  ctx.strokeStyle='#ffca28'; ctx.lineWidth=Math.max(3,27*scale); ctx.strokeRect(...toPx(-548,-548), 1096*scale, 1096*scale);
  // túnel/ponte labels
  ctx.font='bold 13px Arial'; ctx.fillStyle='#fff';
  const [tx,tz]=toPx(0,-548); ctx.fillText('TÚNEL',tx-22,tz-10);
  // casas do jogador
  Object.keys(APP.state.s.ownedHouses||{}).concat(Object.keys(APP.state.s.rentedHouses||{})).forEach(id=>{
    const prop=PROPERTIES.find(p=>p.id===id); if(!prop) return;
    const [px,pz]=toPx(prop.x,prop.z); ctx.fillStyle='#00e676'; ctx.font='bold 16px Arial'; ctx.fillText('⌂',px-8,pz+5);
  });
  // POIs
  const icons={posto:'⛽',oficina:'🔧',motos:'🏍️',mercado:'🛒',restaurante:'🍔',roupas:'👕',hospital:'🏥',delegacia:'👮',banco:'🏦',garagem:'🚗',aeroporto:'✈️',emprego:'💼'};
  ctx.font='15px Arial';
  POIS.forEach(poi=>{
    const [px,pz]=toPx(poi.x,poi.z); if(px<-20||px>W+20||pz<-20||pz>H+20) return;
    ctx.fillStyle='#fff'; ctx.fillText(icons[poi.kind]||'📍',px-8,pz+5);
  });
  // destino GPS
  if(APP.gpsTarget){
    const [px,pz]=toPx(APP.gpsTarget.x,APP.gpsTarget.z);
    ctx.strokeStyle='#00e5ff'; ctx.lineWidth=3; ctx.setLineDash([8,6]);
    const [jx,jz]=toPx(APP.player.pos.x,APP.player.pos.z);
    ctx.beginPath(); ctx.moveTo(jx,jz); ctx.lineTo(px,pz); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle='#00e5ff'; ctx.beginPath(); ctx.arc(px,pz,9,0,7); ctx.fill();
  }
  if(APP.questMarker){
    const [px,pz]=toPx(APP.questMarker.x,APP.questMarker.z);
    ctx.fillStyle='#ffc400'; ctx.beginPath(); ctx.arc(px,pz,10,0,7); ctx.fill();
    ctx.fillStyle='#111'; ctx.font='bold 13px Arial'; ctx.fillText('!',px-2,pz+5);
  }
  // jogador
  const [jx,jz]=toPx(APP.player.pos.x,APP.player.pos.z);
  ctx.save(); ctx.translate(jx,jz); ctx.rotate(-(APP.player.heading||0)+Math.PI);
  ctx.fillStyle='#fff'; ctx.strokeStyle='#111'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(0,-13); ctx.lineTo(9,10); ctx.lineTo(-9,10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  ctx.fillStyle='#fff'; ctx.font='bold 12px Arial'; ctx.fillText('N',W-30,22);
  $('mapInfo').textContent = `Você está em ${$('districtName')?.textContent||''} · clique no mapa para marcar o GPS · roda do mouse = zoom · M fecha`;
}
export function mapWheel(e){
  e.preventDefault();
  mapView.scale=clamp(mapView.scale*(e.deltaY<0?1.15:0.87),0.12,2.2); drawBigMap();
}
export function mapClick(e){
  if(!APP) return;
  const cv=$('bigmap'); const r=cv.getBoundingClientRect();
  const px=(e.clientX-r.left)*cv.width/r.width, pz=(e.clientY-r.top)*cv.height/r.height;
  const x=mapView.cx+(px-cv.width/2)/mapView.scale;
  const z=mapView.cz+(pz-cv.height/2)/mapView.scale;
  // snap numa via próxima
  const snap=v=>{ let best=v,bd=1e9; for(let a=-540;a<=540;a+=120){ const d=Math.abs(a-v); if(d<bd){bd=d;best=a;} } return bd<40?best:v; };
  const gx=clamp(snap(x),-590,590), gz=clamp(snap(z),-590,590);
  APP.setGPS({x:gx,z:gz},'Destino marcado');
  notify(`📍 GPS marcado — ${Math.round(Math.hypot(gx-APP.player.pos.x,gz-APP.player.pos.z))} m`);
  drawBigMap();
}

// ---------------- CELULAR ----------------
let phoneApp='home';
let phoneTune=null; // veiculo selecionado no app Veiculos (preparacao)
export function currentPhoneApp(){ return phoneApp; }
export function phoneOpen(){ return !$('phone')?.classList.contains('hidden'); }
export function openPhone(app='home'){ $('phone').classList.remove('hidden'); renderPhone(app); }
export function closePhone(){ $('phone')?.classList.add('hidden'); }
export function togglePhone(force){ if(force===true||(force===undefined&&!phoneOpen())) openPhone(phoneApp); else closePhone(); }

// Icones desenhados (SVG proprio, sem emoji) para a capa de cada app do celular.
const PHONE_ICONS={
  banco:'<path d="M3 9.5 12 4l9 5.5"/><path d="M5.2 10.5v6.6M9.8 10.5v6.6M14.2 10.5v6.6M18.8 10.5v6.6"/><path d="M3.2 19.6h17.6"/>',
  contatos:'<circle cx="9" cy="8.2" r="3"/><path d="M3.6 19c.4-3 2.5-4.6 5.4-4.6s5 1.6 5.4 4.6"/><circle cx="17.2" cy="9.2" r="2.2"/><path d="M16.3 14.6c2.3-.2 3.9 1.2 4.3 3.5"/>',
  mensagens:'<path d="M4 5.2h16v11H10.2L5.4 19.8v-3.6H4z"/><circle cx="8.3" cy="10.7" r=".95" fill="#fff" stroke="none"/><circle cx="12" cy="10.7" r=".95" fill="#fff" stroke="none"/><circle cx="15.7" cy="10.7" r=".95" fill="#fff" stroke="none"/>',
  gps:'<path d="M12 21.2c4.3-4.6 6.6-8 6.6-11.2a6.6 6.6 0 0 0-13.2 0c0 3.2 2.3 6.6 6.6 11.2z"/><circle cx="12" cy="9.9" r="2.4"/>',
  empregos:'<rect x="3" y="7.4" width="18" height="12.4" rx="2.2"/><path d="M8.6 7.4V5.7c0-.9.7-1.6 1.6-1.6h3.6c.9 0 1.6.7 1.6 1.6v1.7M3.3 12.6h17.4"/>',
  trabalho:'<rect x="5" y="4.4" width="14" height="16.2" rx="2.2"/><rect x="8.8" y="2.8" width="6.4" height="3.2" rx="1" fill="#fff" stroke="none"/><path d="M8.4 12.2l2.4 2.4 4.8-5"/>',
  pix:'<path d="M12 3 21 12l-9 9-9-9z"/><path d="M8.4 12l3.6-3.6 3.6 3.6-3.6 3.6z"/>',
  garagem:'<path d="M3 11 12 3.8 21 11v9.2H3z"/><path d="M6.4 20.2v-6.7h11.2v6.7M6.4 16.6h11.2"/>',
  veiculos:'<path d="M2.9 15.8v-2.3l1.9-1 1.4-3.4c.3-.7 1-1.2 1.8-1.2h5.3c.7 0 1.4.3 1.8.9l2.1 3 2.8.8c.8.2 1.3.9 1.3 1.7v1.5h-2.3"/><path d="M2.9 15.8h2.4M8.6 15.8h6.6M18.5 15.8h1.4"/><circle cx="7.1" cy="16.6" r="2"/><circle cx="17.1" cy="16.6" r="2"/><path d="M8.3 9.9h5.5l1.9 2.6H7.5z"/>',
  imobiliaria:'<path d="M3 11.4 12 4l9 7.4"/><path d="M5.6 10.2V20h12.8v-9.8"/><path d="M10 20v-5.2h4V20"/>',
  delivery:'<circle cx="5.6" cy="17.2" r="2.2"/><circle cx="18.4" cy="17.2" r="2.2"/><path d="M7.8 17.2h7.1l-2.1-6.2H9.5"/><path d="M12.8 11h3.2l2.4 3.9"/><rect x="12.8" y="4.8" width="5.6" height="4.6" rx=".9"/><path d="M3.8 13h2.9"/>',
  taxiapp:'<rect x="8.2" y="2.6" width="7.6" height="3.2" rx=".9"/><path d="M3.4 16.2v-2.4l1.6-1 1.1-2.8c.3-.7.9-1.1 1.7-1.1h8.4c.7 0 1.4.4 1.7 1.1l1.1 2.8 1.6 1v2.4h-1.8M5.2 16.2h1.6M12 16.2h.1M17.2 16.2h1.8"/><circle cx="7.6" cy="17.2" r="1.9"/><circle cx="16.4" cy="17.2" r="1.9"/><path d="M6.8 12.4h10.4"/>',
  mecanico:'<path d="M19.9 6.4a4.7 4.7 0 0 1-6.2 6L6.3 19.8a2 2 0 0 1-2.9-2.9l7.4-7.4a4.7 4.7 0 0 1 6-6.2l-2.8 2.8.5 2.6 2.6.5z"/>',
  social:'<circle cx="12" cy="12" r="8.6"/><path d="M3.4 12h17.2M12 3.4c2.6 2.4 4 5.2 4 8.6s-1.4 6.2-4 8.6c-2.6-2.4-4-5.2-4-8.6s1.4-6.2 4-8.6z"/>',
  camera:'<rect x="3" y="7" width="18" height="13" rx="2.4"/><path d="M8.4 7l1.5-2.5h4.2L15.6 7"/><circle cx="12" cy="13.3" r="3.4"/>',
  galeria:'<rect x="3" y="4.5" width="18" height="15" rx="2.2"/><circle cx="8.4" cy="9.5" r="1.5"/><path d="M4 17.4l4.6-4.4 3.2 2.8 3.3-3.2 5 4.8"/>',
  ligacoes:'<path d="M7.1 3.6 9.6 8 7.8 9.9c1 2.4 2.9 4.3 5.3 5.4l1.9-1.8 4.4 2.4-.4 2.4c-.2 1-1.1 1.7-2.1 1.6C10 19.2 4.8 13.9 4 6.1c-.1-1 .6-1.9 1.6-2.1z"/>',
  relogio:'<circle cx="12" cy="12" r="8.6"/><path d="M12 7.2v5l3.3 2"/>',
  notificacoes:'<path d="M6.2 16.5V11a5.8 5.8 0 0 1 11.6 0v5.5l1.6 2H4.6z"/><path d="M9.9 20.4a2.3 2.3 0 0 0 4.2 0M12 3.2v2"/>',
  missoes:'<circle cx="12" cy="12" r="8.4"/><circle cx="12" cy="12" r="4.7"/><circle cx="12" cy="12" r="1.4" fill="#fff" stroke="none"/>',
  loja:'<path d="M5.2 8h13.6l-1 12H6.2z"/><path d="M9 8V6.4a3 3 0 0 1 6 0V8"/>',
  multas:'<path d="M6 3.4h12v17l-2-1.4-2 1.4-2-1.4-2 1.4-2-1.4-2 1.4z"/><path d="M9 8.4h6M9 11.8h6M9 15.2h4"/>',
  emergencia:'<path d="M12 3.6 21.3 19.6H2.7z"/><path d="M12 9.2v4.7"/><circle cx="12" cy="16.7" r="1.05" fill="#fff" stroke="none"/>',
  noticias:'<rect x="3.2" y="5" width="17.6" height="14" rx="1.8"/><rect x="6.2" y="8.2" width="5.4" height="4" rx=".6"/><path d="M6.2 14.8h11.6M6.2 17.2h8.2M14.2 8.4h3.8M14.2 11.2h3.8"/>',
  radio:'<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M6.5 8l9.5-4.2"/><circle cx="8.5" cy="14" r="2.6"/><path d="M14.2 12.2h4M14.2 15h4M14.2 17.8h2.6"/>',
  config:'<path d="M19.4 13.5c.1-.5.1-1 .1-1.5s0-1-.1-1.5l2-1.5-2-3.4-2.4 1a7.4 7.4 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.6a7.4 7.4 0 0 0-2.6 1.5l-2.4-1-2 3.4 2 1.5c-.1.5-.1 1-.1 1.5s0 1 .1 1.5l-2 1.5 2 3.4 2.4-1a7.4 7.4 0 0 0 2.6 1.5l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 2.6-1.5l2.4 1 2-3.4z"/><circle cx="12" cy="12" r="2.8"/>',
};
function phoneIcon(id){
  return `<svg class="ph-svg" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PHONE_ICONS[id]||'<circle cx="12" cy="12" r="8"/>'}</svg>`;
}
const PHONE_APPS=[
  {id:'banco',label:'Banco',color:'#00897b'},
  {id:'contatos',label:'Contatos',color:'#5e35b1'},
  {id:'mensagens',label:'Mensagens',color:'#fb8c00',badge:()=>APP?.state.s.messages.filter(m=>!m.read).length||0},
  {id:'gps',label:'GPS',color:'#1e88e5'},
  {id:'empregos',label:'Empregos',color:'#43a047'},
  {id:'trabalho',label:'Trabalho',color:'#ef6c00',badge:()=>APP?.state.s.work?.offer?1:0},
  {id:'pix',label:'Pix',color:'#00bfa5'},
  {id:'garagem',label:'Garagem',color:'#546e7a'},
  {id:'veiculos',label:'Veículos',color:'#e65100'},
  {id:'imobiliaria',label:'Imóveis',color:'#8e24aa'},
  {id:'delivery',label:'Delivery',color:'#2e7d32'},
  {id:'taxiapp',label:'Táxi/App',color:'#f9a825'},
  {id:'mecanico',label:'Mecânico',color:'#546e7a'},
  {id:'social',label:'Social',color:'#1565c0'},
  {id:'camera',label:'Câmera',color:'#5e35b1'},
  {id:'galeria',label:'Galeria',color:'#00838f'},
  {id:'ligacoes',label:'Ligações',color:'#2e7d32'},
  {id:'relogio',label:'Relógio',color:'#37474f'},
  {id:'notificacoes',label:'Avisos',color:'#fb8c00',badge:()=>APP?.state.s.messages.filter(m=>!m.read).length||0},
  {id:'missoes',label:'Missões',color:'#c62828'},
  {id:'loja',label:'Loja',color:'#8e24aa'},
  {id:'multas',label:'Multas',color:'#ef6c00'},
  {id:'emergencia',label:'Emergência',color:'#c62828'},
  {id:'noticias',label:'Notícias',color:'#00838f'},
  {id:'radio',label:'Rádio',color:'#558b2f'},
  {id:'config',label:'Ajustes',color:'#455a64'},
];
// icones pequenos do status/widget (tambem desenhados, sem emoji)
const ICO_SIGNAL='<svg class="ph-svgsm" viewBox="0 0 18 12" fill="#fff" aria-hidden="true"><rect x="0" y="8" width="3" height="4" rx=".6"/><rect x="5" y="5.5" width="3" height="6.5" rx=".6"/><rect x="10" y="3" width="3" height="9" rx=".6"/><rect x="15" y=".5" width="3" height="11.5" rx=".6" opacity=".45"/></svg>';
function icoBattery(pct){
  const w=Math.max(1,Math.min(18,Math.round(18*(pct/100))));
  return `<svg class="ph-svgsm" viewBox="0 0 26 12" aria-hidden="true"><rect x="1" y="1" width="21" height="10" rx="2.4" fill="none" stroke="#cfd8dc" stroke-width="1.4"/><rect x="23" y="4" width="2" height="4" rx=".8" fill="#cfd8dc"/><rect x="3" y="3" width="${w}" height="6" rx="1" fill="#8bc34a"/></svg>`;
}
function phoneHeader(title, appId){
  const a=PHONE_APPS.find(x=>x.id===appId);
  const ico=a?`<span class="ph-headIco" style="background:${a.color}">${phoneIcon(a.id)}</span>`:'';
  return `<div class="ph-head"><button class="ph-back" data-act="phone-home">‹</button>${ico}<span>${title}</span><span>${APP.state.clock()}</span></div>`;
}
const phRow=(title,sub,btn)=>`<div class="ph-item"><div><b>${title}</b>${sub?`<small>${sub}</small>`:''}</div>${btn||''}</div>`;
const hexCol=c=>'#'+Number(c).toString(16).padStart(6,'0');
export function renderPhone(appId){
  if(!APP) return; phoneApp=appId||'home';
  const body=$('phoneBody'); const s=APP.state.s;
  const WALLS={padrao:'', moto:'radial-gradient(circle at 50% 0%,#7a3c00,#101c30 70%)', policia:'linear-gradient(160deg,#0d2a5e,#5e0d16 85%)', praia:'linear-gradient(180deg,#0077b6,#90e0c8 70%,#e8d8a0)', noite:'radial-gradient(circle at 50% 0%,#311b92,#0a0a1f 75%)'};
  body.style.background = WALLS[s.settings.wallpaper]||'';
  const head=$('phoneStatus');
  head.innerHTML=`<span>${APP.state.clock()} · Dia ${s.day}</span><span class="ph-statusIco">${ICO_SIGNAL}${icoBattery(s.energy)} ${Math.round(s.energy)}%</span>`;
  if(phoneApp==='home'){
    body.innerHTML=`<div class="ph-grid">${PHONE_APPS.map(a=>{
      const b=a.badge?a.badge():0;
      return `<button class="ph-app" data-act="phone-open" data-arg="${a.id}"><span class="ph-ico" style="background:${a.color}">${phoneIcon(a.id)}${b?`<i class="ph-badge">${b}</i>`:''}</span><span>${a.label}</span></button>`;
    }).join('')}</div>
    <div class="ph-widget"><b><svg class="ph-svgsm" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#ffcc80" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-4px">${PHONE_ICONS.veiculos}</svg> ${APP.player.inVehicle&&APP.playerVehicleEnt?APP.playerVehicleEnt.spec.name:'A pé'}</b> · ${fmtBRL(s.money)}<br><small>${APP.quest?APP.quest.objective:'Sem trabalho ativo — pegue um bico!'} </small></div>`;
    return;
  }
  let html=phoneHeader(PHONE_APPS.find(a=>a.id===phoneApp)?.label||'App', phoneApp);
  if(phoneApp==='banco'){
    const debt=s.debt||0;
    html+=`<div class="ph-card"><h3>Banco Moto1</h3>
      <p>💵 Conta: <b>${fmtBRL(s.money)}</b></p><p>🏦 Poupança (+juros/dia): <b>${fmtBRL(s.bank)}</b></p>
      ${debt?`<p class="warn">💸 Empréstimo: ${fmtBRL(debt)} (${fmtBRL(debt*0.12)}/dia de juros)</p>`:''}
      <div class="row wrap">
        <button class="btn sm" data-act="bank-deposit" data-arg="500">Depositar 500</button>
        <button class="btn sm" data-act="bank-deposit" data-arg="2000">Depositar 2k</button>
        <button class="btn sm" data-act="bank-withdraw" data-arg="500">Sacar 500</button>
        <button class="btn sm" data-act="bank-withdraw" data-arg="2000">Sacar 2k</button>
        <button class="btn sm" data-act="bank-loan" data-arg="5000">Empréstimo +5k</button>
        ${debt?`<button class="btn sm primary" data-act="bank-payloan">Pagar empréstimo</button>`:''}
      </div><p class="hint">Transferência: use Depositar/Sacar entre conta e poupança. A poupança rende 1% ao amanhecer.</p></div>
      <div class="ph-card"><h3>🧾 Extrato</h3><div class="ph-list">${(s.transactions||[]).slice(0,12).map(t=>`<div class="ph-item"><div><b>${t.label}</b><small>Dia ${t.day} · ${t.time||''} · ${t.account||''}</small></div><b style="color:${t.amount>=0?'#69f0ae':'#ff8a80'}">${t.amount>=0?'+':'-'}${fmtBRL(Math.abs(t.amount))}</b></div>`).join('')||'<p class="hint">Nenhuma movimentação registrada ainda. Deposite, saque ou use o Pix.</p>'}</div></div>`;
  }
  if(phoneApp==='contatos'){
    html+=`<div class="ph-list">${CONTACTS.map(c=>`<div class="ph-item"><div><b>${c.name}</b><small>${c.role} · ${c.phone}</small></div><button class="btn sm" data-act="contact-call" data-arg="${c.name}">Ligar</button></div>`).join('')}</div>`;
  }
  if(phoneApp==='mensagens'){
    const msgs=[...s.messages].reverse();
    s.messages.forEach(m=>m.read=true); setBadge();
    html+=`<div class="ph-list">${msgs.map(m=>`<div class="ph-msg"><b>${m.from}</b> <small>${m.time||''}</small><p>${m.text}</p></div>`).join('')||'<p class="ph-empty">Nenhuma mensagem.</p>'}</div>`;
    if(s.storyIndex<STORY.length && !APP.quest){
      const cap=STORY[s.storyIndex];
      html+=`<div class="ph-card accent"><b>📖 ${cap.cap}: ${cap.title}</b><p>${cap.text}</p><button class="btn primary" data-act="story-start">Aceitar missão</button></div>`;
    }
  }
  if(phoneApp==='gps'){
    html+=`<div class="ph-list"><div class="ph-card"><b>📍 Destino atual:</b> ${APP.gpsTarget? `${APP.gpsTarget.label} (${Math.round(Math.hypot(APP.gpsTarget.x-APP.player.pos.x,APP.gpsTarget.z-APP.player.pos.z))} m)`:'nenhum'} <button class="btn sm danger" data-act="gps-clear">Limpar</button></div>`;
    POIS.forEach(p=>{ html+=`<div class="ph-item"><div><b>${p.name}</b><small>${p.desc} · ${Math.round(Math.hypot(p.x-APP.player.pos.x,p.z-APP.player.pos.z))} m</small></div><button class="btn sm" data-act="gps-set" data-arg="${p.id}">Ir</button></div>`; });
    html+=`</div>`;
  }
  if(phoneApp==='empregos'){
    html+=`<div class="ph-list">${JOBS.map(j=>{
      const lvl=s.jobLevels[j.id]||0, done=s.jobDone[j.id]||0;
      return `<div class="ph-item"><div><b>${j.name}</b><small>${j.desc}<br>📍 ${j.place} · Nv ${lvl} · ${done} serviços · base ${fmtBRL(j.base*lvlFactor(lvl))}</small></div><button class="btn sm primary" data-act="job-start" data-arg="${j.id}">Trabalhar</button></div>`;
    }).join('')}</div>`;
  }
  if(phoneApp==='missoes'){
    const cap = s.storyIndex<STORY.length? STORY[s.storyIndex]:null;
    html+=`<div class="ph-card"><h3>🎯 Missões</h3>
      ${APP.quest? `<p><b>${APP.quest.title}</b></p><p>${APP.quest.objective}</p><button class="btn danger" data-act="quest-cancel">Cancelar trabalho</button>` : '<p>Nenhum trabalho ativo.</p>'}
      ${cap? `<hr><b>📖 Campanha — ${cap.cap}: ${cap.title}</b><p><i>${cap.npc}</i>: “${cap.text}”</p><p>Recompensa: ${fmtBRL(cap.reward)} + ${cap.xp} XP</p><button class="btn primary" data-act="story-start">Aceitar capítulo</button>`:'<hr><p>🏆 Campanha concluída! Continue trabalhando e correndo.</p>'}
      <hr><b>🏁 Corrida na rodovia</b><p>16 checkpoints no anel rodoviário contra 3 pilotos.</p><button class="btn" data-act="race-start">Iniciar corrida</button>
      <hr><b>🏠 Imóveis</b>${PROPERTIES.map(p=>{ const owned=s.ownedHouses[p.id], rented=s.rentedHouses[p.id];
        return `<div class="ph-item"><div><b>${p.name}</b><small>${p.kind} · comprar ${fmtBRL(p.price)} · alugar ${fmtBRL(p.rent)}/dia · garagem ${p.garage}</small></div>${owned?`<button class="btn sm" data-act="house-goto" data-arg="${p.id}">Ir / Entrar</button>`:rented?`<button class="btn sm" data-act="house-goto" data-arg="${p.id}">Ir / Entrar</button>`:`<button class="btn sm" data-act="house-info" data-arg="${p.id}">Ver</button>`}</div>`;}).join('')}
    </div>`;
  }
  if(phoneApp==='loja'){
    html+=`<div class="ph-card"><h3>🛍️ Lojas da cidade (vá até o local)</h3>${POIS.filter(p=>['motos','roupas','mercado','restaurante','oficina','posto'].includes(p.kind)).map(p=>`<div class="ph-item"><div><b>${p.name}</b><small>${p.desc}</small></div><button class="btn sm" data-act="gps-set" data-arg="${p.id}">GPS</button></div>`).join('')}</div>`;
  }
  if(phoneApp==='multas'){
    const un=s.fines.filter(f=>!f.paid); const total=un.reduce((a,f)=>a+f.amount,0);
    html+=`<div class="ph-card"><h3>🧾 Histórico de multas</h3>${un.length?`<p class="warn">${un.length} pendentes · total ${fmtBRL(total)}</p><button class="btn primary" data-act="fines-pay">Pagar tudo (${fmtBRL(total)})</button>`:'<p>✅ Nenhuma multa pendente. Cidadão exemplar!</p>'}
    <div class="ph-list">${s.fines.slice(0,15).map(f=>`<div class="ph-item"><div><b>${f.label}</b><small>Dia ${f.day} às ${f.time} · ${f.paid?'paga ✅':fmtBRL(f.amount)}</small></div></div>`).join('')}</div></div>`;
  }
  if(phoneApp==='emergencia'){
    html+=`<div class="ph-card"><h3>🚨 Chamadas de emergência</h3>
      <button class="btn danger block" data-act="emerg-police">👮 Polícia — se entregar / pedir ajuda</button>
      <button class="btn block" data-act="emerg-samu">🚑 SAMU — atendimento (R$ 150)</button>
      <button class="btn block" data-act="emerg-mechanic">🔧 Mecânico 24h — guincho + reparo (R$ 300)</button>
      <button class="btn block" data-act="emerg-fuel">⛽ Guincho de combustível (R$ 200)</button>
      <p class="hint">A polícia também patrulha a cidade — infrações geram multas e procurado.</p></div>`;
  }
  if(phoneApp==='noticias'){
    const news=APP.getNews?APP.getNews():[];
    html+=`<div class="ph-list"><h3 class="ph-h">📰 Moto1 News — ao vivo</h3>${news.map(n=>`<div class="ph-msg"><b>${n.t}</b><p>${n.text}</p></div>`).join('')}</div>`;
  }
  if(phoneApp==='radio'){
    const stations=[['pop','🎵 Pop Hits'],['rock','🎸 Rock & Motor'],['sertanejo','🤠 Sertanejo Universitário'],['jazz','🎷 Jazz Night'],['noticias','🎙️ Moto1 Notícias']];
    html+=`<div class="ph-card"><h3>📻 Rádio do veículo</h3>${stations.map(([id,label])=>`<button class="btn block ${s.settings.radio===id?'primary':''}" data-act="radio-set" data-arg="${id}">${label} ${s.settings.radio===id?'▶':''}</button>`).join('')}
    <button class="btn block" data-act="radio-toggle">${s.settings.music?'🔊 Música ligada':'🔇 Música desligada'}</button>
    <p class="hint">O rádio toca dentro dos veículos. Tecla H = buzina.</p></div>`;
  }
  if(phoneApp==='trabalho'){
    const w=APP.workState();
    const job=JOBS.find(j=>j.id===w.jobId);
    const reqTxt={moto:'🏍️ moto',carro:'🚗 carro',caminhao:'🚚 caminhão',viatura:'🚓 viatura',qualquer:'qualquer'} ;
    const weekSum=(w.history||[]).reduce((a,h)=>a+(h.earned||0),0);
    const fmtMin=m=>`${Math.floor(m/60)}h${String(Math.round(m%60)).padStart(2,'0')}`;
    html+=`<div class="ph-card"><h3>🧾 Central de Trabalho</h3>`;
    if(!job){
      html+=`<p>Escolha uma vaga para se candidatar:</p>`+JOBS.map(j=>{
        const lvl=s.jobLevels[j.id]||0;
        const est=Math.round((j.base+j.perKm*3)*lvlFactor(lvl));
        return `<div class="ph-item"><div><b>${j.name}</b><small>${j.desc}<br>💰 ~${fmtBRL(est)}/serviço · Nv ${lvl} · exige ${reqTxt[j.req]||j.req}</small></div><button class="btn sm primary" data-act="work-apply" data-arg="${j.id}">Candidatar</button></div>`;
      }).join('');
    } else {
      html+=`<p><b>${job.name}</b> ${w.status==='shift'?'<span class="warn">● em expediente</span>':w.status==='paused'?'<span class="warn">● pausado</span>':'● folga'}</p>
      <p>⭐ Avaliação: <b>${(w.rating??5).toFixed(1)}</b> · Serviços hoje: <b>${w.gigsDone||0}</b> · Ganho hoje: <b>${fmtBRL(w.earnedToday||0)}</b></p>
      <div class="bar" style="margin:8px 0"><div style="height:100%;width:${clamp((w.earnedToday||0)/800*100,0,100)}%;background:#ffa726"></div></div>
      <p class="hint">Meta do dia: ${fmtBRL(800)} · ⏱️ ${fmtMin(w.shiftMin||0)} de expediente</p>`;
      if(w.status==='idle') html+=`<button class="btn primary block" data-act="work-shift-start">▶ Iniciar expediente</button>`;
      if(w.status==='shift'){
        if(APP.quest) html+=`<p>🛵 Serviço em andamento: <b>${APP.quest.title}</b></p>`;
        else if(w.offer) html+=`<div class="ph-msg" style="border:2px solid #ffa726"><b>📋 Pedido:</b> ${w.offer.km} km · <b>${fmtBRL(w.offer.pay)}</b>${w.offer.deadlineMin?` · prazo ~${w.offer.deadlineMin} min`:''}
          <div class="row wrap" style="margin-top:8px"><button class="btn sm primary" data-act="work-accept">Aceitar</button><button class="btn sm danger" data-act="work-refuse">Recusar</button></div></div>`;
        else html+=`<button class="btn primary block" data-act="work-new-offer">📋 Pegar pedido</button>`;
        html+=`<div class="row wrap"><button class="btn sm" data-act="work-pause">⏸️ Pausar</button><button class="btn sm danger" data-act="work-end">Encerrar expediente</button></div>`;
      }
      if(w.status==='paused') html+=`<div class="row wrap"><button class="btn sm primary" data-act="work-resume">▶ Continuar</button><button class="btn sm danger" data-act="work-end">Encerrar</button></div>`;
      html+=`<button class="btn block danger" data-act="work-quit">Pedir demissão</button>`;
    }
    html+=`<hr><b>📊 Extrato</b><p>Hoje: ${fmtBRL(w.earnedToday||0)} · Últimos expedientes: ${fmtBRL(weekSum)}</p>
      <div class="ph-list">${(w.history||[]).slice(0,5).map(h=>`<div class="ph-item"><div><b>Dia ${h.day}</b><small>${h.gigs} serviços · ${h.mins} min</small></div><b>${fmtBRL(h.earned)}</b></div>`).join('')||'<p class="hint">Nenhum expediente encerrado ainda.</p>'}</div></div>`;
  }
  if(phoneApp==='pix'){
    html+=`<div class="ph-card"><h3>💸 Pix</h3><p>Saldo em conta: <b>${fmtBRL(s.money)}</b></p>
      <p>Valor:</p><div class="row wrap">${[50,100,500,1000].map(v=>`<button class="btn sm ${APP.pixAmount===v?'primary':''}" data-act="pix-amount" data-arg="${v}">${fmtBRL(v)}</button>`).join('')}</div>
      <p style="margin-top:10px">Enviar ${fmtBRL(APP.pixAmount||100)} para:</p>
      <div class="ph-list">${CONTACTS.map(c=>`<div class="ph-item"><div><b>${c.name}</b><small>${c.role}</small></div><button class="btn sm primary" data-act="pix-send" data-arg="${c.name}">Pix</button></div>`).join('')}</div></div>`;
  }
  if(phoneApp==='garagem'){
    const list=APP.ownedEnts||[];
    html+=`<div class="ph-card"><h3>🚗 Minha garagem</h3>`+(list.length? list.map(e=>`<div class="ph-item"><div><b>${e.spec.name} (${e.plate})</b><small>⛽ ${e.fuel.toFixed(0)}L · 🔧 ${Math.round(e.damage)}% · 🛣️ ${Math.round(e.kmAccum||0).toLocaleString('pt-BR')} km · ${e===APP.playerVehicleEnt?'com você':'a '+Math.round(Math.hypot(e.mesh.position.x-APP.player.pos.x,e.mesh.position.z-APP.player.pos.z))+' m'}</small></div><div class="row wrap">${e===APP.playerVehicleEnt?'':`<button class="btn sm" data-act="vehicle-call" data-arg="${e.id}">📱 Chamar</button><button class="btn sm" data-act="gps-veh" data-arg="${e.id}">GPS</button>`}</div></div>`).join('') : '<p>Nenhum veículo ainda. Compre na concessionária ou pelo app Veículos.</p>')+`</div>`;
  }
  if(phoneApp==='veiculos'){
    const list=APP.ownedEnts||[];
    const upN={motor:'Motor',freio:'Freios',pneu:'Pneus/aderência'}, costs=[900,1800,3200];
    html+=`<div class="ph-card"><h3>${phoneIcon('mecanico')} Preparar veículo</h3>`;
    if(!list.length){
      html+=`<p class="hint">Você ainda não tem veículo. Compre um na loja abaixo (ou ganhe um trabalhando) para preparar motor, freios, pneus, escapamento, suspensão, pintura, neon, rodas, adesivos e placa por aqui.</p>`;
    } else {
      const sel=list.find(e=>e.id===phoneTune)||list.find(e=>e===APP.playerVehicleEnt)||list[0];
      phoneTune=sel.id;
      const v=sel, vid=v.id;
      html+=`<div class="ph-chips">${list.map(e=>`<button class="btn sm ${e===sel?'primary':''}" data-act="tune-select" data-arg="${e.id}">${e.spec.name}</button>`).join('')}</div>
      <div class="ph-tuneVeh"><b>${v.spec.name}</b> · placa ${v.plate||'—'}${v===APP.playerVehicleEnt?' · <span class="ph-ok">com você</span>':''}<br>
        <small>⛽ ${v.fuel.toFixed(0)}/${v.spec.tank}L · dano ${Math.round(v.damage)}% · óleo ${Math.round(v.oil??100)}% · freios ${Math.round(v.brakeWear??100)}% · pneu ${v.tireFlat?'<span class="warn">FURADO</span>':'ok'} · sujeira ${Math.round(v.dirt||0)}% · ${Math.round(v.kmAccum||0).toLocaleString('pt-BR')} km</small></div>`;
      html+=`<div class="sect">Upgrades</div>`+['motor','freio','pneu'].map(k=>{
        const lvl=v.upgrades?.[k]||0, p=lvl>=3?null:costs[lvl];
        return phRow(`${upN[k]} nv.${lvl}/3`, lvl>=3?'nível máximo':`+${k==='motor'?'motor e aceleração':k==='freio'?'frenagem':'aderência'} · ${fmtBRL(p)}`, lvl>=3?'<span class="ph-ok">máx.</span>':`<button class="btn sm primary" data-act="upgrade" data-arg="${vid}|${k}">Melhorar</button>`);
      }).join('');
      html+=`<div class="sect">Peças</div>`
        +phRow(`Escapamento nv.${v.exhaustLvl||0}/2`,'mais torque e ronco', (v.exhaustLvl||0)>=2?'<span class="ph-ok">máx.</span>':`<button class="btn sm" data-act="part-exhaust" data-arg="${vid}">${fmtBRL([700,1400][v.exhaustLvl||0])}</button>`)
        +phRow(`Suspensão nv.${v.suspLvl||0}/2`,'mais aderência nas curvas', (v.suspLvl||0)>=2?'<span class="ph-ok">máx.</span>':`<button class="btn sm" data-act="part-susp" data-arg="${vid}">${fmtBRL([800,1600][v.suspLvl||0])}</button>`);
      const repCost=Math.max(120,Math.round(v.damage*16));
      const repOk=v.damage>=1||v.tireFlat||(v.oil??100)<=95||(v.brakeWear??100)<=95;
      html+=`<div class="sect">Manutenção</div>`
        +phRow('Reparo completo', repOk?`${fmtBRL(repCost)} · dano, óleo, freios e pneu`:'veículo inteiro', `<button class="btn sm ${repOk?'primary':''}" data-act="repair" data-arg="${vid}" ${repOk?'':'disabled'}>${repOk?'Reparar':'ok'}</button>`)
        +phRow('Troca de óleo','R$ 150', `<button class="btn sm" data-act="oil-change" data-arg="${vid}" ${(v.oil??100)>95?'disabled':''}>${(v.oil??100)>95?'ok':'Trocar'}</button>`)
        +phRow('Pneu novo','R$ 220 · troca pneu furado', `<button class="btn sm" data-act="tire-fix" data-arg="${vid}" ${v.tireFlat?'':'disabled'}>${v.tireFlat?'Trocar':'ok'}</button>`)
        +phRow('Lavar', `R$ 40 · sujeira ${Math.round(v.dirt||0)}%`, `<button class="btn sm" data-act="wash" data-arg="${vid}" ${(v.dirt||0)<5?'disabled':''}>Lavar</button>`);
      html+=`<div class="sect">Estética</div>
        <p class="ph-sub">Pintura · ${fmtBRL(250)} <span class="swatch" style="background:${hexCol(v.color)}"></span>atual</p>
        <div class="row wrap ph-sw">${[0xd23b2e,0x1565c0,0x2e7d32,0xffc107,0x212121,0xffffff,0x6a1b9a,0xef6c00,0x00838f,0xec407a].map(c=>`<button class="btn sm" data-act="paint" data-arg="${vid}|${c}"><span class="swatch" style="background:${hexCol(c)}"></span></button>`).join('')}</div>
        <p class="ph-sub">Neon underglow · ${v.neon?fmtBRL(150):fmtBRL(600)}${v.neon?' · ligado':''}</p>
        <div class="row wrap ph-sw">${[0xff1744,0x2979ff,0x00e676,0xd500f9,0xffc400].map(c=>`<button class="btn sm" data-act="neon-set" data-arg="${vid}|${c}"><span class="swatch" style="background:${hexCol(c)}"></span></button>`).join('')}${v.neon?`<button class="btn sm danger" data-act="neon-off" data-arg="${vid}">Desligar</button>`:''}</div>
        <p class="ph-sub">Cor das rodas · ${fmtBRL(200)}</p>
        <div class="row wrap ph-sw">${[0x212121,0xd7dde3,0xffc107,0xc62828,0x1565c0].map(c=>`<button class="btn sm" data-act="rim-color" data-arg="${vid}|${c}"><span class="swatch" style="background:${hexCol(c)}"></span></button>`).join('')}</div>
        ${phRow('Adesivos',`estilo atual: ${['sem adesivos','faixas amarelas','chamas'][v.decal||0]}`, `<button class="btn sm" data-act="decal-cycle" data-arg="${vid}">${(v.decal||0)?'Trocar':'R$ 300'}</button>`)}
        <p class="ph-sub">Placa personalizada · ${fmtBRL(100)} · máx. 7 letras/números</p>
        <div class="row wrap"><input class="ph-input" id="plateInputPhone" maxlength="7" value="${v.plate||''}" placeholder="MTO1001"><button class="btn sm primary" data-act="plate-set" data-arg="${vid}">Instalar</button></div>
        <p class="hint">Cores de pintura/rodas aparecem nos modelos procedurais; neon, adesivos e placa valem para todos.</p>`;
    }
    html+=`</div>`;
    const store=Object.entries(VEHICLES).filter(([k,v])=>v.price>0);
    html+=`<details class="ph-card ph-details"><summary>Loja de veículos (${store.length})</summary>`+store.map(([k,v])=>`<div class="ph-item"><div><b>${v.name} — ${fmtBRL(v.price)}</b><small>${v.top} km/h · ${v.seats} lugares · ${v.desc}</small></div><div class="row wrap"><button class="btn sm primary" data-act="buy-vehicle" data-arg="${k}">Comprar</button><button class="btn sm" data-act="testdrive" data-arg="${k}">🧪</button>${v.sketchfab?`<button class="btn sm" data-act="view3d" data-arg="${k}">👀 3D</button>`:''}</div></div>`).join('')+`</details>`;
  }
  if(phoneApp==='imobiliaria'){
    html+=`<div class="ph-card"><h3>🏠 Imobiliária Moto1</h3>`+PROPERTIES.map(p=>{ const own=s.ownedHouses[p.id], rent=s.rentedHouses[p.id];
      return `<div class="ph-item"><div><b>${p.name}</b><small>${p.kind} · comprar ${fmtBRL(p.price)} · alugar ${fmtBRL(p.rent)}/dia</small></div>${own?`<button class="btn sm" data-act="house-goto" data-arg="${p.id}">🏠 Minha</button>`:rent?`<button class="btn sm" data-act="house-goto" data-arg="${p.id}">🔑 Alugada</button>`:`<button class="btn sm primary" data-act="house-info" data-arg="${p.id}">Ver</button>`}</div>`; }).join('')+`</div>`;
  }
  if(phoneApp==='delivery'){
    html+=`<div class="ph-card"><h3>🛵 Delivery</h3>`+JOBS.filter(j=>j.kind==='delivery').map(j=>`<div class="ph-item"><div><b>${j.name}</b><small>${j.desc} · base ${fmtBRL(j.base)}</small></div><button class="btn sm primary" data-act="job-start" data-arg="${j.id}">Trabalhar</button></div>`).join('')+`<p class="hint">Expediente com metas e gorjetas: app 🧾 Trabalho.</p></div>`;
  }
  if(phoneApp==='taxiapp'){
    html+=`<div class="ph-card"><h3>🚕 Táxi & Apps</h3>`+JOBS.filter(j=>j.kind==='taxi').map(j=>`<div class="ph-item"><div><b>${j.name}</b><small>${j.desc} · base ${fmtBRL(j.base)}</small></div><button class="btn sm primary" data-act="job-start" data-arg="${j.id}">Trabalhar</button></div>`).join('')+`</div>`;
  }
  if(phoneApp==='mecanico'){
    html+=`<div class="ph-card"><h3>🔧 Mecânico 24h</h3>
      <button class="btn block" data-act="emerg-mechanic">Guincho + reparo do seu veículo (R$ 300)</button>
      <button class="btn block" data-act="emerg-fuel">Combustível de emergência (R$ 200)</button>
      <button class="btn block" data-act="job-start" data-arg="mecanico">Trabalhar: reboque de quebrados</button>
      <button class="btn block" data-act="gps-set" data-arg="oficina1">GPS: Oficina do Zé</button></div>`;
  }
  if(phoneApp==='social'){
    const posts=APP.getSocial?APP.getSocial():[];
    html+=`<div class="ph-list"><h3 class="ph-h">🌐 MotoSocial</h3>
      <button class="btn primary block" data-act="social-post">✍️ Postar algo</button>
      ${posts.map((p,i)=>`<div class="ph-msg"><b>${p.author}</b><p>${p.text}</p><button class="btn sm" data-act="social-like" data-arg="${i}">${p.liked?'❤️':'🤍'} ${p.likes}</button></div>`).join('')}</div>`;
  }
  if(phoneApp==='camera'){
    html+=`<div class="ph-card"><h3>📷 Câmera</h3><p>Abre o <b>modo foto</b> do jogo: orbite, enquadre e salve a imagem (vai para a galeria 📸).</p>
      <button class="btn primary block" data-act="camera-open">📸 Abrir modo foto</button>
      <button class="btn block" data-act="phone-open" data-arg="galeria">🖼️ Ver galeria (${(s.photos||[]).length})</button></div>`;
  }
  if(phoneApp==='galeria'){
    const ph=s.photos||[];
    html+=`<div class="ph-card"><h3>🖼️ Galeria (${ph.length})</h3>`+(ph.length? `<div class="galleryGrid">${ph.map((p,i)=>`<figure><img src="${p.img}" alt="foto do jogo"><figcaption>${p.date}<br><a href="${p.img}" download="moto1-foto-${i}.jpg" style="color:#ffb74d">⬇ baixar</a> · <button class="btn sm danger" data-act="photo-del" data-arg="${i}">excluir</button></figcaption></figure>`).join('')}</div>` : '<p>Nenhuma foto ainda. Use o app Câmera 📷 (modo foto, tecla V) e salve uma!</p>')+`</div>`;
  }
  if(phoneApp==='ligacoes'){
    html+=`<div class="ph-list"><h3 class="ph-h">📞 Ligações recentes</h3>${(s.calls||[]).map(c=>`<div class="ph-item"><div><b>${c.name}</b><small>${c.time} · ${c.dur} de chamada</small></div></div>`).join('')||'<p class="ph-empty">Nenhuma ligação ainda. Ligue para um contato! 📱</p>'}</div>`;
  }
  if(phoneApp==='relogio'){
    const pct=Math.round((s.timeMin%1440)/1440*100);
    html+=`<div class="ph-card" style="text-align:center"><div style="font-size:44px;font-weight:900">${APP.state.clock()}</div>
      <p>Dia ${s.day} em Moto City · agora no seu aparelho: ${new Date().toLocaleTimeString('pt-BR')}</p>
      <div class="bar"><div style="height:100%;width:${pct}%;background:#ffa726"></div></div>
      <p class="hint">${pct}% do dia passou. Lojas abrem dia e noite; durma para pular o tempo.</p></div>`;
  }
  if(phoneApp==='notificacoes'){
    const msgs=[...s.messages].reverse().slice(0,20);
    html+=`<div class="ph-list"><h3 class="ph-h">🔔 Notificações</h3>${msgs.map(m=>`<div class="ph-msg"><b>${m.from}</b> <small>${m.time||''}</small><p>${m.text}</p></div>`).join('')||'<p class="ph-empty">Sem notificações.</p>'}</div>`;
  }
  if(phoneApp==='config'){
    html+=`<div class="ph-card"><h3>⚙️ Configurações</h3>
      <label>Volume <input type="range" min="0" max="100" value="${Math.round((s.settings.volume??0.7)*100)}" data-set="volume"></label>
      <label>Qualidade gráfica <select data-set="quality"><option ${s.settings.quality==='alta'?'selected':''} value="alta">Alta</option><option ${s.settings.quality==='media'?'selected':''} value="media">Média</option><option ${s.settings.quality==='baixa'?'selected':''} value="baixa">Baixa</option></select></label>
      <label>Marchas <select data-set="gearmode"><option ${s.settings.gearMode!=='manual'?'selected':''} value="auto">Automático</option><option ${s.settings.gearMode==='manual'?'selected':''} value="manual">Manual (. e , trocam · X = embreagem)</option></select></label>
      <label>Controle de tração <select data-set="traction"><option ${s.settings.traction!==false?'selected':''} value="true">Ligado</option><option ${s.settings.traction===false?'selected':''} value="false">Desligado</option></select></label>
      <label>Modo criativo <select data-set="creative"><option ${!s.settings.creative?'selected':''} value="false">Desligado</option><option ${s.settings.creative?'selected':''} value="true">Ligado (veículos grátis na concessionária, sem multas/consumo)</option></select></label>
      <label>Papel de parede do celular <select data-set="wallpaper"><option ${s.settings.wallpaper==='padrao'?'selected':''} value="padrao">Padrão</option><option ${s.settings.wallpaper==='moto'?'selected':''} value="moto">🏍️ Moto (laranja)</option><option ${s.settings.wallpaper==='policia'?'selected':''} value="policia">🚔 Polícia</option><option ${s.settings.wallpaper==='praia'?'selected':''} value="praia">🏖️ Praia</option><option ${s.settings.wallpaper==='noite'?'selected':''} value="noite">🌙 Noite</option></select></label>
      <label>Clima <select data-set="weather"><option value="auto">Automático</option><option ${s.weather==='sol'?'selected':''} value="sol">Ensolarado</option><option ${s.weather==='nublado'?'selected':''} value="nublado">Nublado</option><option ${s.weather==='chuva'?'selected':''} value="chuva">Chuva</option><option ${s.weather==='tempestade'?'selected':''} value="tempestade">Tempestade</option></select></label>
      <button class="btn primary block" data-act="save-now">💾 Salvar agora</button>
      <button class="btn block" data-act="credits-open">🏆 Créditos dos modelos 3D</button>
      <button class="btn block" data-act="help-open">🎮 Controles</button>
      <button class="btn danger block" data-act="reset-save">🗑️ Apagar salvamento e recomeçar</button>
      <p class="hint">Salvamento automático a cada 15s e ao fechar menus importantes.</p></div>`;
  }
  body.innerHTML=html;
  body.querySelectorAll('[data-set]').forEach(el=>{
    el.addEventListener('change',()=>{ APP.onSetting?.(el.dataset.set, el.value); renderPhone(phoneApp); });
  });
}
function lvlFactor(l){ return 1+(l||0)*0.25; }

export function setBadge(){
  const n=APP?.state.s.messages.filter(m=>!m.read).length||0;
  const b=$('phoneBadge'); if(b){ b.textContent=n; b.classList.toggle('hidden',!n); }
}

export function initUI(app){
  APP=app;
  document.addEventListener('click', e=>{
    const el=e.target.closest('[data-act]');
    if(!el) return;
    const act=el.dataset.act, arg=el.dataset.arg;
    APP.audio?.click();
    if(act==='phone-open'){ renderPhone(arg); return; }
    if(act==='phone-home'){ renderPhone('home'); return; }
    if(act==='tune-select'){ phoneTune=arg; renderPhone('veiculos'); return; }
    if(act==='tune-go'){ phoneTune=arg; renderPhone('veiculos'); return; }
    APP.onUIAction?.(act, arg, el);
    if(['bank-deposit','bank-withdraw','bank-loan','bank-payloan','fines-pay','job-start','story-start','race-start','quest-cancel','gps-set','gps-clear','radio-set','radio-toggle','emerg-police','emerg-samu','emerg-mechanic','emerg-fuel','contact-call','house-goto','house-info','save-now','buy-vehicle','buy-financed','buy-used','testdrive','view3d','sell-vehicle'].includes(act)){
      setTimeout(()=>{ if(phoneOpen()) renderPhone(phoneApp); },50);
    }
  });
  $('btnPhone')?.addEventListener('click',()=>togglePhone());
  $('phoneClose')?.addEventListener('click',()=>closePhone());
  $('btnMap')?.addEventListener('click',()=>{ mapOpen()?closeMap():(openMap(),APP.audio?.click()); });
  $('btnHelpHud')?.addEventListener('click',()=>$('helpOverlay')?.classList.toggle('hidden'));
  $('bigmap')?.addEventListener('wheel', mapWheel, {passive:false});
  $('bigmap')?.addEventListener('click', mapClick);
  $('mapClose')?.addEventListener('click',()=>closeMap());
  $('panelClose')?.addEventListener('click',()=>{ hidePanel(); APP.audio?.click(); });
  // toques
  document.querySelectorAll('[data-touch]').forEach(el=>{
    el.addEventListener('pointerdown', e=>{ e.preventDefault(); APP.touch?.(el.dataset.touch,true); });
    el.addEventListener('pointerup', ()=>APP.touch?.(el.dataset.touch,false));
    el.addEventListener('pointerleave', ()=>APP.touch?.(el.dataset.touch,false));
    el.addEventListener('pointercancel', ()=>APP.touch?.(el.dataset.touch,false));
  });
  const joy=$('joyBase'), knob=$('joyKnob');
  if(joy){
    let active=null;
    joy.addEventListener('pointerdown', e=>{ active=e.pointerId; joy.setPointerCapture(active); move(e); });
    joy.addEventListener('pointermove', e=>{ if(active===e.pointerId) move(e); });
    const end=()=>{ active=null; knob.style.transform='translate(-50%,-50%)'; APP.touchJoy?.(0,0); };
    joy.addEventListener('pointerup',end); joy.addEventListener('pointercancel',end);
    function move(e){
      const r=joy.getBoundingClientRect(); const cx=r.left+r.width/2, cy=r.top+r.height/2;
      let dx=(e.clientX-cx)/(r.width/2), dy=(e.clientY-cy)/(r.height/2);
      const m=Math.hypot(dx,dy); if(m>1){dx/=m;dy/=m;}
      knob.style.transform=`translate(calc(-50% + ${dx*34}px), calc(-50% + ${dy*34}px))`;
      APP.touchJoy?.(dx,dy);
    }
  }
  updateHUD();
}
