// Teste da Seção 3 (mapa expandido) + 8 (negócios) + 10 (pedágio/radar) + 11 (arrancada/desafios)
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
const ev = fn => page.evaluate(fn); const ev1 = (fn,arg) => page.evaluate(fn,arg);
const wait = ms => new Promise(r=>setTimeout(r,ms));
const results=[];
const check=(n,c,x='')=>{ results.push(`${c?'PASS':'FAIL'} ${n} ${x}`); console.log(results[results.length-1]); };

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:60000});
await wait(6000);
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await wait(1000);
await ev(()=>{ const s=window.APP.state.s; s.money=800000; s.bank=200000; });

// entra na moto
await ev(()=>window.APP.player.pos.set(11,0,74));
await wait(1200);
await page.keyboard.press('KeyE');
await wait(1200);
check('monta na moto', await ev(()=>!!window.APP.playerVehicleEnt));

// --- PEADÁGIO (sul): pagar e furar ---
await ev(()=>window.APP.openPoi('pedagio1'));
await wait(1500);
check('painel do pedágio abre', await ev(()=>/pedágio da rodovia/i.test(document.querySelector('#panelBody')?.innerText||'')));
const m0 = await ev(()=>window.APP.state.s.money);
await ev(()=>window.APP.onUIAction('toll-pay','pedagio1'));
await wait(400);
check('pedágio paga R$ 12', await ev1((v)=>window.APP.state.s.money===v-12, m0));
await page.keyboard.press('Escape'); await wait(300);
const fines0 = await ev(()=>(window.APP.state.s.fines||[]).length);
await ev(()=>window.APP.openPoi('pedagio1'));
await wait(500);
await ev(()=>window.APP.onUIAction('toll-run','pedagio1'));
await wait(400);
check('furar pedágio gera multa', await ev(()=>(window.APP.state.s.fines||[]).length)>fines0);
await page.keyboard.press('Escape'); await wait(300);

// --- RADAR: excesso de velocidade perto do radar autua ---
await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; v.mesh.position.set(548,0,180); v.speed=45; A.player.pos.set(548,0,180); });
await wait(3500);
check('radar autua excesso de velocidade', await ev1((f0)=>(window.APP.state.s.fines||[]).length>f0, fines0));

// --- ARRANCADA: inicia, alinha e cruza a linha ---
await ev(()=>{ window.APP.state.s.tutorialDone=true; });
await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; if(v){ v.mesh.position.set(120,0,-548); v.speed=0; A.player.pos.set(120,0,-548); } });
await wait(1500);
await ev(()=>window.APP.onUIAction('drag-start'));
await wait(1200);
check('arrancada cria quest', await ev(()=>window.APP.quest?.type==='drag'));
await page.keyboard.press('KeyE');
await wait(1500);
check('arrancada larga (running)', await ev(()=>window.APP.quest?.step==='running'));
await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; if(v){ v.mesh.position.set(120,0,-148); A.player.pos.set(120,0,-148); v.speed=20; } });
await wait(2000);
check('arrancada termina e grava recorde', await ev(()=>!window.APP.quest && window.APP.state.s.bestDrag>=0 && window.APP.state.s.bestDrag!==undefined));

// --- PRAIA / PORTO / SERRA / MANOBRAS / MOTOCROSS: painéis ---
for (const [id,txt] of [['praia1','mar aberto'],['porto1','contêineres'],['serra1','Mirante'],['manobras1','manobras'],['motocross1','Circuito de terra']]) {
  await ev1Open(id);
  await wait(500);
  check('POI '+id+' abre', await ev1((t)=>document.querySelector('#panelBody')?.innerText.includes(t), txt));
  await page.keyboard.press('Escape'); await wait(250);
}
async function ev1Open(id){ await page.evaluate((pid)=>window.APP.openPoi(pid), id); }

// --- MOTOCROSS: inicia e conclui um checkpoint ---
await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; if(v){ v.mesh.position.set(-492,0,-492); v.speed=0; A.player.pos.set(-492,0,-492); } });
await wait(2000);
await ev(()=>window.APP.onUIAction('mx-start'));
await wait(600);
check('motocross cria quest', await ev(()=>window.APP.quest?.type==='mx'));
await page.keyboard.press('KeyE');
await wait(1800);
check('motocross larga', await ev(()=>window.APP.quest?.step==='running'));
await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; if(v){ v.mesh.position.set(-430,0,-470); A.player.pos.set(-430,0,-470); } });
await wait(1800);
check('motocross avança checkpoint', await ev(()=>(window.APP.quest?.cpIndex||0)>=2 || !window.APP.quest));
await ev(()=>window.APP.onUIAction('quest-cancel'));
await wait(300);

// --- NEGÓCIOS PRÓPRIOS: comprar, contratar, lucro no dia seguinte ---
await ev(()=>window.APP.openPoi('banco1'));
await wait(600);
const mb = await ev(()=>window.APP.state.s.money);
await ev(()=>window.APP.onUIAction('biz-buy','lava'));
await wait(400);
check('compra negócio próprio', await ev1((v)=>{ const A=window.APP; return !!A.state.s.businesses.lava && A.state.s.money===v-90000; }, mb));
await ev(()=>window.APP.onUIAction('biz-hire','lava'));
await wait(300);
check('contrata funcionário', await ev(()=>window.APP.state.s.businesses.lava.employees===1));
await page.keyboard.press('Escape'); await wait(300);

// --- VIAGEM RÁPIDA PAGA ---
const mt = await ev(()=>window.APP.state.s.money);
await ev(()=>window.APP.onUIAction('fasttravel','praia1'));
await wait(700);
check('viagem rápida chega à praia cobrando', await ev1((v)=>{ const A=window.APP; return Math.hypot(A.player.pos.x-8,A.player.pos.z-650)<40 && A.state.s.money<v; }, mt));

// --- DESAFIOS DIÁRIOS: progresso de gasto registrado ---
const spendProg = await ev(()=>window.APP.state.s.daily?.progress?.spendToday||0);
check('desafio de gasto progrediu', spendProg>=30000, 'spendToday='+spendProg);

console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails=results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nTODOS OS CHECKS DA SEÇÃO 3 PASSARAM');
await browser.close();
process.exit(fails?1:0);
