// Teste da Seção 5 — pilotagem e física: marchas, embreagem, tração, empinada/queda, câmeras, pneu/óleo
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800','--mute-audio'],
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:800});
const errors=[];
page.on('pageerror', e=>errors.push('PAGEERROR: '+(e.stack||e.message).split('\n').slice(0,3).join(' | ')));
const ev = fn => page.evaluate(fn);
const wait = ms => new Promise(r=>setTimeout(r,ms));
const results = [];
const check = (name, cond, extra='') => { results.push(`${cond?'PASS':'FAIL'} ${name} ${extra}`); console.log(results[results.length-1]); };

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:60000});
await wait(4500);
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await wait(800);
await ev(()=>window.APP.player.pos.set(11,0,75));
await wait(600);
await page.keyboard.press('KeyE');
await wait(600);
check('entrou na moto', await ev(()=>!!window.APP.playerVehicleEnt));

// --- modo AUTOMATICO: acelera e deve subir marchas + RPM sobe ---
await page.keyboard.down('KeyW');
let sawGear2=false, maxGear=1, maxRpm=0;
for(let i=0;i<44;i++){
  await wait(600);
  const s = await ev(()=>{ const e=window.APP.playerVehicleEnt; return e? {gear:e.gear, rpm:e.rpm, kmh:Math.abs(e.speed)*3.6}:null; });
  if(s){ maxGear=Math.max(maxGear,s.gear); maxRpm=Math.max(maxRpm,s.rpm); if(s.gear>=2) sawGear2=true; }
  if(sawGear2 && s.kmh>45) break;
}
await page.keyboard.up('KeyW');
check('automatico sobe marchas', sawGear2, `maxGear=${maxGear} maxRpm=${maxRpm.toFixed(2)}`);
check('HUD mostra marcha/rpm', await ev(()=>/M?|A?/.test(document.getElementById('gearInfo')?.textContent||'') && /rpm/.test(document.getElementById('gearInfo')?.textContent||'')), await ev(()=>document.getElementById('gearInfo')?.textContent));

// --- freio de mao em carro/moto? (moto: freio dianteiro) para a moto ---
await page.keyboard.down('Space');
let spdStop = 99;
for(let i=0;i<12;i++){ await wait(600); spdStop = await ev(()=>Math.abs(window.APP.playerVehicleEnt.speed)); if(spdStop<2) break; }
await page.keyboard.up('Space');
check('arrega ao frear (espaco)', spdStop < 3, `speed=${spdStop.toFixed(1)}`);

// --- MANUAL: liga, troca com . e , ---
await ev(()=>{ window.APP.state.s.settings.gearMode='manual'; });
await wait(300);
const g0 = await ev(()=>window.APP.playerVehicleEnt.gear);
await page.keyboard.press('Period');
await wait(900);
const g1 = await ev(()=>window.APP.playerVehicleEnt.gear);
await page.keyboard.press('Comma');
await wait(2500);
const g2 = await ev(()=>window.APP.playerVehicleEnt.gear);
check('manual: . sobe marcha', g1===Math.min(6,g0+1) || g1>g0, `${g0}->${g1}`);
check('manual: , desce marcha', g2<g1, `${g1}->${g2}`);
// --- EMBREAGEM: segura X + W, giro sobe e velocidade nao dispara ---
await ev(()=>{ const e=window.APP.playerVehicleEnt; e.speed=0; e.vel={x:0,z:0}; });
await page.keyboard.down('KeyX'); await page.keyboard.down('KeyW');
await wait(2500);
const clutchState = await ev(()=>{ const e=window.APP.playerVehicleEnt; return {rpm:e.rpm, kmh:Math.abs(e.speed)*3.6, clutch:!!e.clutchOn}; });
await page.keyboard.up('KeyW'); await page.keyboard.up('KeyX');
check('embreagem: giro alto parado', clutchState.clutch && clutchState.rpm>0.55, JSON.stringify(clutchState));
check('embreagem: sem tracao (kmh baixo)', clutchState.kmh < 12, `kmh=${clutchState.kmh.toFixed(1)}`);
// volta ao automatico
await ev(()=>{ window.APP.state.s.settings.gearMode='auto'; });

// --- CONTROLE DE TRACAO (T) ---
const tr0 = await ev(()=>window.APP.state.s.settings.traction!==false);
await page.keyboard.press('KeyT');
await wait(300);
const tr1 = await ev(()=>window.APP.state.s.settings.traction!==false);
check('T alterna tracao', tr0!==tr1, `${tr0}->${tr1}`);
await page.keyboard.press('KeyT'); // restaura

// --- EMPINADA com Shift: amostra pitch/queda por alguns segundos ---
await ev(()=>{ const e=window.APP.playerVehicleEnt; e.speed=0; });
await page.keyboard.down('KeyW'); await page.keyboard.down('ShiftLeft');
let sawWheelie=false, sawFall=false;
for(let i=0;i<22;i++){
  await wait(550);
  const s = await ev(()=>{ const e=window.APP.playerVehicleEnt; return e? {w:e.wheelie, f:e.fallen, inst:e.instability, kmh:Math.abs(e.speed)*3.6}:null; });
  if(s && s.w>0.18) sawWheelie=true;
  if(s && s.f>0){ sawFall=true; break; }
}
check('empinada acontece (Shift+moto)', sawWheelie);
if(sawFall) console.log('  (queda por excesso de empinada tambem exercitada)');
await page.keyboard.up('ShiftLeft'); await page.keyboard.up('KeyW');
await wait(2500);
const recovered = await ev(()=>{ const e=window.APP.playerVehicleEnt; return e? e.fallen<=0 : true; });
check('levantou apos queda/empinada', recovered);
await page.screenshot({path:process.env.TEMP+'\\moto-s5-wheelie.png'});

// --- CAMERAS: V cicla third -> guidao -> interior -> foto ---
const modes=[];
let photoOk=false;
for(let i=0;i<4;i++){
  await page.keyboard.press('KeyV'); await wait(700);
  const m = await ev(()=>window.APP.camMode); modes.push(m);
  if(m==='photo'){
    photoOk = await ev(()=>document.body.classList.contains('photo-mode') && getComputedStyle(document.getElementById('photoBtn')).display!=='none');
    await page.screenshot({path:process.env.TEMP+'\\moto-s5-photo.png'});
  }
}
check('cameras ciclam', modes.includes('handlebar') && modes.includes('interior') && modes.includes('photo'), modes.join(','));
check('modo foto visivel (botao/HUD)', photoOk);
check('volta p/ 3a pessoa', await ev(()=>window.APP.camMode==='third'));

// --- PNEU FURADO + OLEO: oficina resolve ---
await ev(()=>{ const e=window.APP.playerVehicleEnt; e.tireFlat=true; e.oil=10; });
check('pneu furado registrado', await ev(()=>window.APP.playerVehicleEnt.tireFlat===true));
await ev(()=>window.APP.onUIAction('tire-fix'));
check('tire-fix troca pneu (precisa saldo)', await ev(()=>window.APP.playerVehicleEnt.tireFlat===false));
await ev(()=>window.APP.onUIAction('oil-change'));
check('oil-change troca oleo', await ev(()=>window.APP.playerVehicleEnt.oil>95));
await ev(()=>window.APP.state.save());
check('save persiste oleo/pneu/freios', await ev(()=>{ const k=localStorage.getItem('projetoMoto1Slot')||'slot1'; const rawS=localStorage.getItem('projetoMoto1Save_'+k)||localStorage.getItem('projetoMoto1SaveV1'); const raw=JSON.parse(rawS); const v=raw.vehicles.find(x=>x.id===window.APP.playerVehicleEnt.id); return !!v && v.oil!==undefined && v.brakeWear!==undefined; }));

console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails = results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nTODOS OS CHECKS DA SEÇÃO 5 PASSARAM');
await browser.close();
process.exit(fails?1:0);
