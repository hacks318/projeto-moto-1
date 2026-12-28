// Teste da Seção 4 — veículos: modelos Sketchfab (GLTF), test drive, financiamento, usados, criativo, chamar veículo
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
page.on('console', m=>{ if(m.type()==='error') errors.push('console: '+m.text().slice(0,160)); });
const ev = fn => page.evaluate(fn);
const wait = ms => new Promise(r=>setTimeout(r,ms));
const results=[];
const check=(n,c,x='')=>{ results.push(`${c?'PASS':'FAIL'} ${n} ${x}`); console.log(results[results.length-1]); };

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:60000});
await wait(5000);
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await wait(800);
// moto inicial: entra e espera o GLB do Sketchfab aplicar
await ev(()=>window.APP.player.pos.set(11,0,75));
await wait(600);
await page.keyboard.press('KeyE');
await wait(1000);
let glbOk=false;
for(let i=0;i<16;i++){
  await wait(1000);
  glbOk = await ev(()=>{ const e=window.APP.playerVehicleEnt; return !!(e && e.glbWheels!==undefined); });
  if(glbOk) break;
}
check('GLB Sketchfab aplicado na moto inicial', glbOk);
await page.keyboard.down('KeyW'); await wait(5000); await page.keyboard.up('KeyW');
await page.screenshot({path:process.env.TEMP+'\\moto-s4-popular.png'});
check('dirige com modelo GLB (speed>0)', await ev(()=>Math.abs(window.APP.playerVehicleEnt?.speed||0)>0.5));
// para e desce
await page.keyboard.down('Space'); await wait(1500); await page.keyboard.up('Space');
await page.keyboard.press('KeyE'); await wait(1600);

// --- modo criativo: gera SUV gratis ---
await ev(()=>{ window.APP.state.s.settings.creative=true; });
await ev(()=>window.APP.onUIAction('creative-spawn','suv'));
await wait(800);
check('criativo gera SUV de graca', await ev(()=>window.APP.state.s.vehicles.some(v=>v.model==='suv'&&v.creative)));
// entra no SUV (teleporta ate ele)
await ev(()=>{ const A=window.APP; const rec=A.state.s.vehicles.find(v=>v.model==='suv'); A.player.pos.set(rec.x,0,rec.z+4); });
await wait(2500);
await page.keyboard.press('KeyE');
await wait(2000);
check('dirige SUV novo', await ev(()=>window.APP.playerVehicleEnt?.model==='suv'));
await page.keyboard.down('KeyW'); await wait(2000); await page.keyboard.up('KeyW');
await page.screenshot({path:process.env.TEMP+'\\moto-s4-suv.png'});
await page.keyboard.down('Space'); await wait(1500); await page.keyboard.up('Space');
await page.keyboard.press('KeyE'); await wait(500);

// --- financiamento de moto_custom ---
await ev(()=>{ window.APP.state.s.money=200000; window.APP.onUIAction('buy-financed','moto_custom'); });
await wait(600);
check('financiamento criou veiculo+parcelas', await ev(()=>{ const A=window.APP; const rec=A.state.s.vehicles.find(v=>v.model==='moto_custom'); return !!rec && !!rec.fin && rec.fin.left===10 && A.state.s.money<200000; }));

// --- vista 3D Sketchfab ---
await ev(()=>window.APP.onUIAction('view3d','moto_custom'));
await wait(1200);
check('view3d mostra embed Sketchfab', await ev(()=>!!document.querySelector('#panelBody iframe[src*="sketchfab.com"]')));
await page.screenshot({path:process.env.TEMP+'\\moto-s4-view3d.png'});
await page.keyboard.press('Escape'); await wait(400);

// --- test drive do superesportivo (GLB RX7) ---
await ev(()=>window.APP.onUIAction('testdrive','superesportivo'));
await wait(1500);
check('test drive com superesportivo', await ev(()=>window.APP.playerVehicleEnt?.model==='superesportivo'));
await page.keyboard.down('KeyW'); await wait(2500); await page.keyboard.up('KeyW');
await page.screenshot({path:process.env.TEMP+'\\moto-s4-super.png'});
await ev(()=>window.APP.onUIAction('testdrive-end'));
await wait(600);
check('test drive encerrado e veiculo removido', await ev(()=>!window.APP.playerVehicleEnt && !window.APP.state.s.vehicles.some(v=>v.model==='superesportivo')));

// --- seminovo do dia ---
await ev(()=>{ window.APP.state.s.money=500000; window.APP.onUIAction('buy-used','0'); });
await wait(600);
check('compra seminovo com dano/km', await ev(()=>window.APP.state.s.vehicles.length>=4));

// --- chamar veiculo pelo "celular" (acao vehicle-call) ---
await ev(()=>{ const A=window.APP; const rec=A.state.s.vehicles.find(v=>v.model==='suv'); const ent=A.ownedEnts.find(e=>e.id===rec.id); ent.mesh.position.set(400,0,400); ent.driver='parked'; A.player.pos.set(0,0,60); });
await wait(1200);
await ev(()=>{ const A=window.APP; const rec=A.state.s.vehicles.find(v=>v.model==='suv'); A.onUIAction('vehicle-call', rec.id); });
await wait(1200);
check('chamar veiculo entrega perto do jogador', await ev(()=>{ const A=window.APP; const rec=A.state.s.vehicles.find(v=>v.model==='suv'); const d=Math.hypot(rec.x-A.player.pos.x, rec.z-A.player.pos.z); return d<80 && Math.hypot(rec.x-400,rec.z-400)>200; }));

console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails=results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nTODOS OS CHECKS DA SEÇÃO 4 PASSARAM');
await browser.close();
process.exit(fails?1:0);
