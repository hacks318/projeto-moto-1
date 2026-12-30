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
await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'networkidle0', timeout:60000});
await new Promise(r=>setTimeout(r,3500));
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await new Promise(r=>setTimeout(r,600));
// entra na moto
await page.evaluate(()=>window.APP.player.pos.set(11,0,75));
await new Promise(r=>setTimeout(r,1500));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,2000));
// --- CAMPANHA cap1 via celular (funções da UI) ---
await page.evaluate(()=>window.APP.onUIAction('story-start'));
await new Promise(r=>setTimeout(r,800));
console.log('DIALOGO:', await page.evaluate(()=>document.getElementById('dialogTitle')?.textContent));
await page.evaluate(()=>window.APP.onUIAction('story-accept'));
await new Promise(r=>setTimeout(r,1000));
console.log('QUEST CAP1:', await page.evaluate(()=>{const q=window.APP.quest; return q? q.title+' | step='+q.step+' | reward='+q.reward : 'nenhuma';}));
const cap1 = await page.evaluate(()=>({pickup:window.APP.quest.pickup, dest:window.APP.quest.dest}));
await page.evaluate((c)=>{ const A=window.APP; A.playerVehicleEnt.mesh.position.set(c.pickup.x,0,c.pickup.z+2); A.playerVehicleEnt.speed=0; A.player.pos.set(c.pickup.x,0,c.pickup.z+2); }, cap1);
await new Promise(r=>setTimeout(r,4000)); // headless ~1 FPS: espera o loop atualizar o prompt
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,2500));
if(await page.evaluate(()=>window.APP.quest?.step)!=='deliver'){ await page.keyboard.press('KeyE'); await new Promise(r=>setTimeout(r,2500)); }
console.log('APOS COLETA step:', await page.evaluate(()=>window.APP.quest?.step));
await page.evaluate((c)=>{ const A=window.APP; A.playerVehicleEnt.mesh.position.set(c.dest.x,0,c.dest.z); A.playerVehicleEnt.speed=0; A.player.pos.set(c.dest.x,0,c.dest.z); }, cap1);
await new Promise(r=>setTimeout(r,4500));
console.log('CAP1 CONCLUIDO quest=', await page.evaluate(()=>window.APP.quest?'ainda ativa':'nenhuma'), '| storyIndex=', await page.evaluate(()=>window.APP.state.s.storyIndex), '| dinheiro=', await page.evaluate(()=>window.APP.state.s.money));
// --- cancela qualquer coisa e testa corrida: vai ao grid e larga ---
await page.evaluate(()=>window.APP.onUIAction('race-start'));
await new Promise(r=>setTimeout(r,800));
console.log('RACE QUEST:', await page.evaluate(()=>{const q=window.APP.quest; return q? q.type+' step='+q.step : 'nenhuma';}));
await page.evaluate(()=>{ const A=window.APP; A.playerVehicleEnt.mesh.position.set(542,0,300); A.playerVehicleEnt.speed=0; A.playerVehicleEnt.heading=Math.PI; A.player.pos.set(542,0,300); });
await new Promise(r=>setTimeout(r,4000));
console.log('PROMPT GRID:', await page.evaluate(()=>document.getElementById('prompt')?.textContent));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,2500));
console.log('RACE APOS LARGADA step:', await page.evaluate(()=>window.APP.quest?.step), '| rivais:', await page.evaluate(()=>window.APP.quest?.rivals?.length));
await page.screenshot({path:process.env.TEMP+'\\moto-race.png'});
// acelera um pouco com um rival por perto p/ exercitar IA
await page.keyboard.down('KeyW');
await new Promise(r=>setTimeout(r,2500));
await page.keyboard.up('KeyW');
console.log('RACE velocidade:', await page.evaluate(()=>document.getElementById('speedNum')?.textContent), '| quest:', await page.evaluate(()=>window.APP.quest?.step));
await page.evaluate(()=>window.APP.onUIAction('quest-cancel'));
await new Promise(r=>setTimeout(r,300));
// --- procurado: simula infrações e confirma HUD/policia ---
await page.evaluate(()=>{ const s=window.APP.state.s; s.wantedPoints=7; s.wanted=3; });
await new Promise(r=>setTimeout(r,2500));
console.log('PROCURADO HUD:', await page.evaluate(()=>document.getElementById('wantedStars')?.textContent), '| box visivel:', await page.evaluate(()=>!document.getElementById('wantedBox').classList.contains('hidden')));
await page.screenshot({path:process.env.TEMP+'\\moto-police.png'});
console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
await browser.close();
