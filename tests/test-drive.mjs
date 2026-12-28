import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800','--mute-audio'],
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:800});
const errors=[];
page.on('console', m=>{ if(m.type()==='error'||m.type()==='warning') errors.push(m.type()+': '+m.text()); });
page.on('pageerror', e=>errors.push('PAGEERROR: '+(e.stack||e.message)));
await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'networkidle0', timeout:60000});
await new Promise(r=>setTimeout(r,4000));
await page.screenshot({path:process.env.TEMP+'\\moto-menu.png'});
// Jogar
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await new Promise(r=>setTimeout(r,1500));
// posiciona ao lado da moto inicial (headless roda em câmera lenta) e entra com E
await page.evaluate(()=>{ const A=window.APP; A.player.pos.set(11,0,75); A.player.heading=0; });
await new Promise(r=>setTimeout(r,500));
console.log('PROMPT:', await page.evaluate(()=>document.getElementById('prompt')?.textContent));
await page.keyboard.press('KeyE');
await new Promise(r=>setTimeout(r,600));
const state1 = await page.evaluate(()=>{
  const el=document.getElementById('gearInfo');
  return {gear: el?el.textContent:'?', prompt: document.getElementById('prompt')?.textContent||''};
});
console.log('APOS E:', JSON.stringify(state1));
// acelera de moto
await page.keyboard.down('KeyW'); await new Promise(r=>setTimeout(r,3500));
await page.keyboard.down('KeyA'); await new Promise(r=>setTimeout(r,700)); await page.keyboard.up('KeyA');
await new Promise(r=>setTimeout(r,2000));
const speed = await page.evaluate(()=>document.getElementById('speedNum')?.textContent);
console.log('VELOCIDADE:', speed);
await page.screenshot({path:process.env.TEMP+'\\moto-drive.png'});
await page.keyboard.up('KeyW');
// abre celular
await page.keyboard.press('KeyP');
await new Promise(r=>setTimeout(r,700));
await page.screenshot({path:process.env.TEMP+'\\moto-phone.png'});
const phoneVisible = await page.evaluate(()=>!document.getElementById('phone').classList.contains('hidden'));
console.log('CELULAR ABERTO:', phoneVisible);
// clica em Empregos
await page.evaluate(()=>{ document.querySelector('[data-act="phone-open"][data-arg="empregos"]')?.click(); });
await new Promise(r=>setTimeout(r,500));
await page.screenshot({path:process.env.TEMP+'\\moto-jobs.png'});
const jobsText = await page.evaluate(()=>document.getElementById('phoneBody')?.textContent?.slice(0,300));
console.log('JOBS:', jobsText);
// fecha celular e abre mapa
await page.keyboard.press('KeyP');
await page.keyboard.press('KeyM');
await new Promise(r=>setTimeout(r,700));
await page.screenshot({path:process.env.TEMP+'\\moto-map.png'});
const mapVisible = await page.evaluate(()=>!document.getElementById('mapOverlay').classList.contains('hidden'));
console.log('MAPA ABERTO:', mapVisible);
console.log('ERROS:', errors.length? errors.slice(0,12).join('\n') : 'nenhum');
await browser.close();
