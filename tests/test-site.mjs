import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--window-size=1280,900','--mute-audio'],
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:900});
const errors=[];
page.on('pageerror', e=>errors.push('PAGEERROR: '+(e.stack||e.message).split('\n').slice(0,3).join(' | ')));
page.on('console', m=>{ if(m.type()==='error') errors.push('console: '+m.text()); });
await page.goto('http://127.0.0.1:8765/index.html', {waitUntil:'networkidle0', timeout:60000});
await new Promise(r=>setTimeout(r,2500));
await page.screenshot({path:process.env.TEMP+'\\moto-site-hero.png'});
// rola até o download e gera o pacote APK (intercepta download via evaluate? só observa o log)
await page.evaluate(()=>document.getElementById('download').scrollIntoView());
await new Promise(r=>setTimeout(r,800));
await page.click('#btnApk');
await new Promise(r=>setTimeout(r,12000));
const log = await page.evaluate(()=>document.getElementById('genLog')?.textContent||'');
console.log('LOG APK:\n', log.slice(-1200));
await page.screenshot({path:process.env.TEMP+'\\moto-site-dl.png'});
// celular demo: clica em Empregos
await page.evaluate(()=>{ document.getElementById('celular').scrollIntoView(); });
await new Promise(r=>setTimeout(r,600));
await page.evaluate(()=>{ document.querySelector('[data-app="empregos"]')?.click(); });
await new Promise(r=>setTimeout(r,600));
console.log('PHONE DEMO:', await page.evaluate(()=>document.getElementById('phScreen')?.textContent?.slice(0,200)));
await page.screenshot({path:process.env.TEMP+'\\moto-site-phone.png'});
console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
await browser.close();
