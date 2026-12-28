import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800','--mute-audio'],
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:800});
const errors=[];
page.on('pageerror', e=>errors.push('PAGEERROR: '+(e.stack||e.message).split('\n')[0]+' | '+(e.stack||'').split('\n')[1]));
await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'networkidle0', timeout:60000});
await new Promise(r=>setTimeout(r,3500));
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await new Promise(r=>setTimeout(r,800));
// entra na moto inicial
await page.evaluate(()=>{ window.APP.player.pos.set(11,0,75); });
await new Promise(r=>setTimeout(r,400));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,400));
const money0 = await page.evaluate(()=>window.APP.state.s.money);
console.log('DIRIGINDO:', await page.evaluate(()=>window.APP.playerVehicleEnt?.spec.name||'nenhum'), 'dinheiro=',money0);
// inicia motoboy
await page.evaluate(()=>window.APP.onUIAction('job-start','motoboy'));
await new Promise(r=>setTimeout(r,500));
const q1 = await page.evaluate(()=>{ const q=window.APP.quest; return q? {title:q.title, step:q.step, pickup:q.pickup, dest:q.dest, reward:q.reward}:null; });
console.log('QUEST:', JSON.stringify(q1));
// teleporta veículo até a coleta e aperta E
await page.evaluate(()=>{ const A=window.APP; const v=A.playerVehicleEnt; v.mesh.position.set(A.quest.pickup.x,0,A.quest.pickup.z+3); v.speed=0; });
await new Promise(r=>setTimeout(r,600));
console.log('PROMPT COLETA:', await page.evaluate(()=>document.getElementById('prompt')?.textContent));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,600));
console.log('STEP:', await page.evaluate(()=>window.APP.quest?.step), '| OBJ:', await page.evaluate(()=>window.APP.quest?.objective));
// entrega
await page.evaluate(()=>{ const A=window.APP; const v=A.playerVehicleEnt; v.mesh.position.set(A.quest.dest.x,0,A.quest.dest.z); v.speed=0; });
await new Promise(r=>setTimeout(r,1200));
console.log('QUEST APOS ENTREGA:', await page.evaluate(()=>window.APP.quest? window.APP.quest.step+' '+window.APP.quest.title : 'nenhuma (concluída)'));
console.log('DINHEIRO:', money0, '->', await page.evaluate(()=>window.APP.state.s.money), '| jobs:', await page.evaluate(()=>window.APP.state.s.stats.jobs));
// painel do posto: desce, teleporta p/ Posto Central e aperta E
await page.evaluate(()=>{ const A=window.APP; A.touch('interact', true); });
await new Promise(r=>setTimeout(r,800));
await page.evaluate(()=>{ window.APP.player.pos.set(-60,0,-128); });
await new Promise(r=>setTimeout(r,1500));
console.log('PROMPT POSTO:', await page.evaluate(()=>document.getElementById('prompt')?.textContent));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,1200));
console.log('PAINEL:', await page.evaluate(()=>document.getElementById('panelTitle')?.textContent), '| aberto:', await page.evaluate(()=>!document.getElementById('panel').classList.contains('hidden')));
await page.screenshot({path:process.env.TEMP+'\\moto-posto.png'});
// salvamento (3 slots: chave do slot atual)
const saved = await page.evaluate(()=>{ window.APP.state.save(); const k=localStorage.getItem('projetoMoto1Slot')||'slot1'; return !!localStorage.getItem('projetoMoto1Save_'+k) || !!localStorage.getItem('projetoMoto1SaveV1'); });
console.log('SAVE PERSISTIDO:', saved);
console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,6).join('\n') : 'nenhum');
await browser.close();
