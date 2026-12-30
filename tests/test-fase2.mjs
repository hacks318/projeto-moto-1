// Teste Fase 2 — auditoria ISOLADA por modelo (contexto limpo por veiculo):
// spawn criativo, GLB aplicado, jogador a pe atras do veiculo olhando p/ ele -> screenshot %TEMP%\moto-f2b-<chave>.png
// Leitura: ve traseira = rotY certo | ve frente = rotY+PI | ve lateral = rotY±PI/2.
// Uso: node tests/test-fase2.mjs [chave1,chave2,...]  (sem arg = lote 1)
import puppeteer from 'puppeteer-core';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800','--mute-audio'],
});
const errors=[];
const results=[];
const check=(n,c,x='')=>{ results.push(`${c?'PASS':'FAIL'} ${n} ${x}`); console.log(results[results.length-1]); };
const wait = ms => new Promise(r=>setTimeout(r,ms));
const KEYS = (process.argv[2] ? process.argv[2].split(',') : ['carro_enferrujado','hatch_usado','sedan_antigo','perua','mobilete','cinquentinha','moto_enferrujada','scooter110','street110']);

for (const key of KEYS) {
  let ctx=null;
  try {
    ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    page.on('pageerror', e=>errors.push(key+': PAGEERROR: '+(e.message||'').slice(0,140)));
    await page.setViewport({width:1280,height:800});
    const ev = (fn, ...a) => page.evaluate(fn, ...a);
    await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:180000});
    await wait(5000);
    await page.click('#btnPlay');
    await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Fase2'; document.getElementById('charStart').click(); } });
    await wait(1000);
    await ev(()=>{ window.APP.state.s.settings.creative=true; });
    await ev((k)=>window.APP.onUIAction('creative-spawn', k), key);
    await wait(1000);
    let glb=false;
    for (let i=0;i<40;i++){
      await wait(1000);
      glb = await ev((k)=>{ const e=window.APP.ownedEnts.find(x=>x.model===k); return !!(e && e._glbApplied && e.glbWheels!==undefined); }, key);
      if (glb) break;
    }
    check(key+': GLB aplicado', glb);
    // entra (polling) e dirige: camera atras do veiculo mostra traseira se rotY certo
    let entered=false;
    for (let i=0;i<8 && !entered;i++){
      await ev((k)=>{ const A=window.APP; const rec=A.state.s.vehicles.find(v=>v.model===k); if(rec) A.player.pos.set(rec.x+2,0,rec.z+3); }, key);
      await wait(1200);
      await page.keyboard.press('KeyE');
      await wait(1200);
      entered = await ev((k)=>window.APP.playerVehicleEnt?.model===k, key);
    }
    check(key+': entrou', entered);
    await page.keyboard.down('KeyW');
    await wait(3000);
    await page.keyboard.up('KeyW');
    await page.screenshot({path:`${process.env.TEMP}\\moto-f2b-${key}.png`});
  } catch(e) {
    check(key+': excecao', false, String(e && e.message || e).slice(0,90));
  } finally {
    if (ctx) await ctx.close().catch(()=>{});
  }
}
console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails=results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nGLB APLICADO NOS MODELOS — ver screenshots %TEMP%\\moto-f2b-*.png p/ rotY');
await browser.close();
process.exit(fails?1:0);
