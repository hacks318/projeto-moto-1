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
await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:60000});
await new Promise(r=>setTimeout(r,4500));
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await new Promise(r=>setTimeout(r,500));
const ev = (fn)=>page.evaluate(fn);
// entra na moto p/ posto/oficina
await ev(()=>window.APP.player.pos.set(11,0,75));
await new Promise(r=>setTimeout(r,300));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,300));
// banco: deposita 1000
await ev(()=>window.APP.onUIAction('bank-deposit','1000'));
console.log('BANCO apos depositar:', await ev(()=>({money:window.APP.state.s.money,bank:window.APP.state.s.bank})));
// emprestimo + pagar
await ev(()=>window.APP.onUIAction('bank-loan','1000'));
await ev(()=>window.APP.onUIAction('bank-payloan'));
console.log('EMPRESIMO apos quitar:', await ev(()=>({bank:window.APP.state.s.bank,debt:window.APP.state.s.debt||0})));
// posto: teleporta p/ posto central de moto e abre painel via E
await ev(()=>{ const A=window.APP; A.playerVehicleEnt.mesh.position.set(-60,0,-128); A.playerVehicleEnt.speed=0; A.player.pos.set(-60,0,-128); });
await new Promise(r=>setTimeout(r,1500));
console.log('PROMPT POSTO:', await ev(()=>document.getElementById('prompt')?.textContent), '| veiculo:', await ev(()=>window.APP.playerVehicleEnt?.spec.name), '| pos:', await ev(()=>({x:Math.round(window.APP.player.pos.x),z:Math.round(window.APP.player.pos.z)})));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,500));
console.log('PAINEL POSTO:', await ev(()=>document.getElementById('panelTitle')?.textContent));
await ev(()=>window.APP.onUIAction('fuel-buy','10'));
console.log('COMBUSTIVEL:', await ev(()=>window.APP.playerVehicleEnt?window.APP.playerVehicleEnt.fuel.toFixed(1)+'L':'SEM VEICULO'));
await page.keyboard.press('Escape');
await new Promise(r=>setTimeout(r,300));
// oficina: repara (danifica antes) + pintura + upgrade
await ev(()=>{ const A=window.APP; A.playerVehicleEnt.damage=50; A.playerVehicleEnt.mesh.position.set(132,0,-56); A.playerVehicleEnt.speed=0; A.player.pos.set(132,0,-56); });
await new Promise(r=>setTimeout(r,500));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,500));
console.log('PAINEL OFICINA:', await ev(()=>document.getElementById('panelTitle')?.textContent));
await ev(()=>window.APP.onUIAction('repair'));
console.log('REPARO dano:', await ev(()=>window.APP.playerVehicleEnt.damage));
await ev(()=>window.APP.onUIAction('paint','255'));
console.log('PINTURA cor:', await ev(()=>window.APP.playerVehicleEnt.color));
await ev(()=>window.APP.onUIAction('upgrade','motor'));
console.log('UPGRADE motor:', await ev(()=>window.APP.playerVehicleEnt.upgrades.motor));
console.log('PAINEL antes Esc:', await ev(()=>!document.getElementById('panel').classList.contains('hidden')));
await page.keyboard.press('Escape');
await new Promise(r=>setTimeout(r,400));
console.log('PAINEL depois Esc:', await ev(()=>!document.getElementById('panel').classList.contains('hidden')));
// mercado: compra comida (a pé)
await ev(()=>{ const A=window.APP; A.onUIAction('quest-cancel'); if(A.playerVehicleEnt){ A.playerVehicleEnt.mesh.position.set(100,0,-56); A.playerVehicleEnt.speed=0; } });
await new Promise(r=>setTimeout(r,900));
await page.keyboard.press('KeyE'); // descer (longe dos POIs = prompt de sair)
await new Promise(r=>setTimeout(r,400));
console.log('DESCEU do veiculo:', await ev(()=>window.APP.playerVehicleEnt===null));
await ev(()=>window.APP.player.pos.set(-132,0,-56));
await new Promise(r=>setTimeout(r,500));
const fome0 = await ev(()=>window.APP.state.s.hunger);
await ev(()=>window.APP.onUIAction('food-buy','marmita'));
console.log('COMIDA fome:', fome0.toFixed(0), '->', await ev(()=>Math.round(window.APP.state.s.hunger)));
// multas: cria uma e paga
await ev(()=>{ window.APP.state.addFine('Teste',100); window.APP.onUIAction('fines-pay'); });
console.log('MULTAS pendentes:', await ev(()=>window.APP.state.unpaidFines().length));
// SAMU
await ev(()=>{ window.APP.state.s.money=5000; window.APP.state.s.health=30; window.APP.onUIAction('emerg-samu'); });
console.log('SAMU saude:', await ev(()=>window.APP.state.s.health));
// roupa
await ev(()=>window.APP.onUIAction('outfit-buy','motoboy'));
console.log('OUTFIT:', await ev(()=>window.APP.state.s.outfit));
// casa: teleporta a pé até a kitnet e abre o painel da casa
await ev(()=>{ window.APP.state.s.money=200000; window.APP.player.pos.set(-60,0,-368); });
await new Promise(r=>setTimeout(r,4000));
console.log('PROMPT CASA:', await ev(()=>document.getElementById('prompt')?.textContent), '| pos=', await ev(()=>({x:Math.round(window.APP.player.pos.x),z:Math.round(window.APP.player.pos.z)})), '| veiculo=', await ev(()=>window.APP.playerVehicleEnt?.spec.name||'nenhum'));
await ev(()=>window.APP.player.pos.set(-60,0,-368));
await new Promise(r=>setTimeout(r,2500));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,500));
console.log('PAINEL CASA:', await ev(()=>document.getElementById('panelTitle')?.textContent));
await ev(()=>window.APP.onUIAction('house-buy'));
console.log('CASA propria:', await ev(()=>Object.keys(window.APP.state.s.ownedHouses)));
await ev(()=>window.APP.onUIAction('house-enter'));
await new Promise(r=>setTimeout(r,600));
console.log('DENTRO DE CASA pos:', await ev(()=>({x:Math.round(window.APP.player.pos.x),z:Math.round(window.APP.player.pos.z)})));
await page.screenshot({path:process.env.TEMP+'\\moto-house.png'});
await page.keyboard.press('KeyE'); // sair
await new Promise(r=>setTimeout(r,500));
console.log('APOS SAIR pos:', await ev(()=>({x:Math.round(window.APP.player.pos.x),z:Math.round(window.APP.player.pos.z)})));
console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
await browser.close();
