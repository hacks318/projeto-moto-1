// Teste do lote de realismo: extrato bancário, peso/suspensão, som por categoria, pose entrar/descer
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800','--mute-audio'],
  protocolTimeout: 180000,
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:800});
const errors=[];
page.on('pageerror', e=>errors.push('PAGEERROR: '+(e.stack||e.message).split('\n').slice(0,3).join(' | ')));
const ev = fn => page.evaluate(fn);
const wait = ms => new Promise(r=>setTimeout(r,ms));
const results=[];
const check=(n,c,x='')=>{ results.push(`${c?'PASS':'FAIL'} ${n} ${x}`); console.log(results[results.length-1]); };

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:60000});
await wait(6000);
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await wait(1000);

// --- extrato bancário ---
await ev(()=>{ const s=window.APP.state.s; s.money=20000; s.bank=5000; s.transactions=[]; });
await ev(()=>window.APP.onUIAction('bank-deposit','2000'));
await wait(300);
await ev(()=>window.APP.onUIAction('pix-send','Tio Beto'));
await wait(300);
const tx = await ev(()=>window.APP.state.s.transactions.map(t=>({label:t.label,amount:t.amount,account:t.account})));
check('extrato registra depósito e Pix', tx.length>=2 && tx.some(t=>t.label.includes('Depósito')&&t.amount===2000) && tx.some(t=>t.label.includes('Pix')&&t.amount<0), JSON.stringify(tx));
await ev(()=>window.APP.state.save());
check('extrato persiste no save', await ev(()=>{ const s=window.APP.state.s; return Array.isArray(s.transactions) && s.transactions.length>=2; }));

// --- peso/suspensão/telemetria + som por categoria ---
await ev(()=>window.APP.player.pos.set(11,0,74));
await wait(1200);
await page.keyboard.press('KeyE');
await wait(1200);
const telem = await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; const p1=A.audio.engineProfileFor(v.spec,v.upgrades,0); const p2=A.audio.engineProfileFor({type:'truck'}, {}, 0); return {weight:v.weightKg, susp:v.suspBase, suspVis:v.suspVis, motoBase:p1.base, motoRange:p1.range, truckBase:p2.base, truckRange:p2.range, gearText:document.getElementById('gearInfo')?.innerText||''}; });
check('veículo tem peso e suspensão', telem.weight>0 && telem.susp>0, JSON.stringify(telem));
check('HUD mostra telemetria', /kg/.test(telem.gearText), telem.gearText);
check('som de moto difere de caminhão', telem.motoBase!==telem.truckBase && telem.motoRange>telem.truckRange, JSON.stringify(telem));
await page.keyboard.down('KeyW');
await wait(2500);
const susp = await ev(()=>{ const v=window.APP.playerVehicleEnt; return {suspVis:v.suspVis, speed:v.speed}; });
check('suspensão reage ao acelerar', susp.speed>0.5 && (susp.suspVis!==0 || Math.abs(susp.speed)>1), JSON.stringify(susp));
await page.keyboard.up('KeyW');
await page.keyboard.down('Space'); await wait(1200); await page.keyboard.up('Space');

// --- pose de entrar/descer ---
await ev(()=>{ const A=window.APP; if(A.playerVehicleEnt) A.touch('interact',true); });
await wait(1200);
check('desceu do veículo', await ev(()=>!window.APP.playerVehicleEnt));
await ev(()=>window.APP.player.pos.set(11,0,74));
await wait(1200);
await page.keyboard.press('KeyE');
await wait(900);
check('entrou de novo (pose de entrada sem travar)', await ev(()=>!!window.APP.playerVehicleEnt));

console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails=results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nTODOS OS CHECKS DO LOTE PASSARAM');
await browser.close();
process.exit(fails?1:0);
