// Teste do app Veiculos do celular: icones desenhados (SVG, sem emoji), preparacao de veiculo pela garagem
// (upgrades, pecas, estetica, manutencao em qualquer veiculo) + persistencia no save.
import puppeteer from 'puppeteer-core';
import path from 'node:path';
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--window-size=1280,800','--mute-audio'],
});
const page = await browser.newPage();
await page.setViewport({width:1280,height:800});
const errors=[];
page.on('pageerror', e=>errors.push('PAGEERROR: '+(e.stack||e.message).split('\n').slice(0,3).join(' | ')));
const ev = (fn,...args) => page.evaluate(fn,...args);
const wait = ms => new Promise(r=>setTimeout(r,ms));
const results = [];
const check = (name, cond, extra='') => { results.push(`${cond?'PASS':'FAIL'} ${name} ${extra}`); console.log(results[results.length-1]); };
const shot = name => page.screenshot({ path: path.join(process.env.TEMP, 'moto-phone-'+name+'.png') });

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:90000});
await wait(5000);
await page.click('#btnPlay');
await ev(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await wait(1500);
// garante estado limpo de teste: dinheiro alto para as compras do app
await ev(()=>{ window.APP.state.s.money=50000; });

// --- 1. Capa do celular: icones desenhados (SVG), nenhum emoji nos icones ---
await ev(()=>window.UI?.openPhone ? null : document.getElementById('btnPhone').click());
await ev(()=>{ const p=document.getElementById('phone'); if(p && p.classList.contains('hidden')) document.getElementById('btnPhone').click(); });
await wait(500);
const home = await ev(()=>{
  const apps=[...document.querySelectorAll('.ph-app .ph-ico')];
  return {
    apps: apps.length,
    withSvg: apps.filter(a=>a.querySelector('svg')).length,
    emojiText: apps.filter(a=>/\p{Extended_Pictographic}/u.test(a.textContent||'')).length,
    statusSvg: document.querySelectorAll('#phoneStatus svg').length,
    widgetSvg: !!document.querySelector('.ph-widget svg'),
  };
});
check('capa: 26 apps com icone SVG desenhado', home.apps>=26 && home.withSvg===home.apps, JSON.stringify(home));
check('capa: sem emoji nos icones', home.emojiText===0);
check('status/widget com icones desenhados', home.statusSvg>=2 && home.widgetSvg, `status=${home.statusSvg}`);
await shot('home');

// --- 2. Abre app Veiculos ---
await page.click('[data-act="phone-open"][data-arg="veiculos"]');
await wait(400);
const app0 = await ev(()=>{
  const body=document.getElementById('phoneBody');
  const list=window.APP.ownedEnts||[];
  return {
    title: body.querySelector('.ph-head')?.textContent||'',
    hasPreparar: /Preparar veículo/.test(body.textContent||''),
    hasLoja: !!body.querySelector('details.ph-details'),
    list: list.map(e=>({id:e.id,model:e.model,name:e.spec.name})),
    headIcoSvg: !!body.querySelector('.ph-headIco svg'),
    selects: body.querySelectorAll('[data-act="tune-select"]').length,
  };
});
check('app Veiculos abre com Preparar veiculo + Loja', app0.hasPreparar && app0.hasLoja && app0.headIcoSvg, JSON.stringify({title:app0.title, list:app0.list}));
check('lista de veiculos da garagem como chips', app0.list.length>0 && app0.selects>=app0.list.length, `chips=${app0.selects}`);
await shot('veiculos');

const vid = app0.list[0].id;
const arg = a => a ? `${vid}|${a}` : vid;

// --- 3. Upgrade motor pelo celular (em veiculo da garagem) ---
await page.evaluate(a=>document.querySelector(`[data-act="upgrade"][data-arg="${a}"]`)?.click(), arg('motor'));
await wait(600);
let r = await ev(id=>{
  const e=(window.APP.ownedEnts||[]).find(x=>x.id===id);
  const rec=window.APP.state.s.vehicles.find(v=>v.id===id);
  return {entLvl:e?.upgrades?.motor, recLvl:rec?.upgrades?.motor, money:window.APP.state.s.money,
    btnTxt:document.querySelector(`[data-act="upgrade"][data-arg="${id}|motor"]`)?.textContent};
}, vid);
check('upgrade motor nivel 1 no veiculo escolhido', r.entLvl===1 && r.recLvl===1, JSON.stringify(r));
check('celular re-renderizou mostrando nv.1', /nv\.1\/3/.test(await ev(()=>document.getElementById('phoneBody').textContent)) );

// --- 4. Peca (escapamento) + neon + adesivos + placa ---
await page.evaluate(a=>document.querySelector(`[data-act="part-exhaust"][data-arg="${a}"]`)?.click(), arg(''));
await wait(500);
await page.evaluate(a=>document.querySelector(`[data-act="neon-set"][data-arg="${a}"]`)?.click(), arg(String(0x2979ff)));
await wait(500);
await page.evaluate(a=>document.querySelector(`[data-act="decal-cycle"][data-arg="${a}"]`)?.click(), arg(''));
await wait(500);
await ev(id=>{ const i=document.getElementById('plateInputPhone'); if(i) i.value='MTO7X21'; }, vid);
await page.evaluate(a=>document.querySelector(`[data-act="plate-set"][data-arg="${a}"]`)?.click(), arg(''));
await wait(600);
r = await ev(id=>{
  const e=(window.APP.ownedEnts||[]).find(x=>x.id===id);
  const rec=window.APP.state.s.vehicles.find(v=>v.id===id);
  return {exhaust:e?.exhaustLvl, neon:e?.neon, decal:e?.decal, plate:e?.plate, recExhaust:rec?.exhaustLvl, recNeon:rec?.neon, recDecal:rec?.decal, recPlate:rec?.plate, hasNeonGlow:!!e?.mesh.getObjectByName('neonGlow')};
}, vid);
check('escapamento + neon + adesivo + placa aplicados e persistidos', r.exhaust===1 && r.neon===0x2979ff && r.decal===1 && r.plate==='MTO7X21' && r.recExhaust===1 && r.recNeon===0x2979ff && r.recDecal===1 && r.recPlate==='MTO7X21', JSON.stringify(r));
check('neon visivel no veiculo (malha neonGlow)', r.hasNeonGlow===true);
await shot('veiculos-preparado');

// --- 5. Trocar para outro veiculo (compra 2a moto) e preparar o outro ---
await ev(()=>{ window.APP.state.s.money=80000; });
await page.evaluate(()=>{ const b=document.querySelector('[data-act="buy-vehicle"][data-arg="moto_popular"]'); if(b) b.click(); });
await wait(900);
const list2 = await ev(()=> (window.APP.ownedEnts||[]).map(e=>({id:e.id,model:e.model})));
check('compra pelo celular adiciona veiculo e atualiza a garagem', list2.length>=2, JSON.stringify(list2.map(x=>x.model)));
const other = list2.find(x=>x.id!==vid);
if(other){
  await page.evaluate(id=>document.querySelector(`[data-act="tune-select"][data-arg="${id}"]`)?.click(), other.id);
  await wait(400);
  await page.evaluate(a=>document.querySelector(`[data-act="upgrade"][data-arg="${a}"]`)?.click(), `${other.id}|freio`);
  await wait(500);
  r = await ev(id=>{
    const e=(window.APP.ownedEnts||[]).find(x=>x.id===id);
    const first=(window.APP.ownedEnts||[]).find(x=>x.id!=='__');
    return {freio:e?.upgrades?.freio, firstMotor:(window.APP.ownedEnts||[]).find(x=>x.id!==id)?.upgrades?.motor};
  }, other.id);
  check('preparar outro veiculo nao mexe no primeiro', r.freio===1 && r.firstMotor===1, JSON.stringify(r));
} else check('preparar outro veiculo nao mexe no primeiro', false, 'sem 2o veiculo');

// --- 6. Manutencao: estraga e repara pelo celular ---
await ev(id=>{ const e=window.APP.ownedEnts.find(x=>x.id===id); e.damage=40; e.tireFlat=true; e.oil=50; }, vid);
await ev(()=>{ const app=window.UI; }); 
await page.click('[data-act="phone-home"]'); await wait(200);
await page.click('[data-act="phone-open"][data-arg="veiculos"]'); await wait(400);
await page.evaluate(id=>document.querySelector(`[data-act="tune-select"][data-arg="${id}"]`)?.click(), vid);
await wait(400);
await page.evaluate(a=>document.querySelector(`[data-act="repair"][data-arg="${a}"]`)?.click(), arg(''));
await wait(600);
r = await ev(id=>{ const e=window.APP.ownedEnts.find(x=>x.id===id); return {damage:e.damage, tireFlat:e.tireFlat, oil:e.oil, brakeWear:e.brakeWear}; }, vid);
check('reparo completo pelo celular', r.damage===0 && r.tireFlat===false && r.oil===100 && r.brakeWear===100, JSON.stringify(r));

// --- 7. Save manual + checagem no localStorage ---
await ev(()=>window.APP.state.save());
await wait(300);
const saved = await ev(id=>{
  for(const k of Object.keys(localStorage)){ if(!/projetoMoto1Save/i.test(k)) continue; try{ const j=JSON.parse(localStorage.getItem(k)); const key=j?.vehicles||j?.s?.vehicles||j?.data?.vehicles; if(Array.isArray(key)){ const rec=key.find(v=>v.id===id); if(rec) return {k, rec}; } }catch(e){} }
  return null;
}, vid);
check('save gravou upgrade/placa do veiculo', !!saved && saved.rec.upgrades?.motor===1 && saved.rec.plate==='MTO7X21', saved? saved.k+' '+JSON.stringify({up:saved.rec.upgrades,plate:saved.rec.plate,neon:saved.rec.neon}):'nao achei registro');

// --- 8. Creditos 3D no celular (Ajustes > Creditos dos modelos 3D): le assets/sketchfab/CREDITS.json ---
await page.click('[data-act="phone-home"]'); await wait(200);
await page.click('[data-act="phone-open"][data-arg="config"]'); await wait(400);
const hasCredBtn = await ev(()=>!!document.querySelector('[data-act="credits-open"]'));
await page.evaluate(()=>document.querySelector('[data-act="credits-open"]')?.click());
await wait(1500);
const cred = await ev(()=>({
  panel: !document.getElementById('panel')?.classList.contains('hidden'),
  title: document.getElementById('panelTitle')?.textContent||'',
  rows: document.querySelectorAll('#panelBody .row').length,
  txt: document.getElementById('panelBody')?.textContent||'',
  links: document.querySelectorAll('#panelBody a[href^="https://sketchfab.com"]').length,
  phoneClosed: document.getElementById('phone')?.classList.contains('hidden'),
}));
check('creditos 3D no celular: le CREDITS.json (75 modelos, links Sketchfab)', hasCredBtn && cred.panel && cred.rows===75 && cred.links>=74 && /Volkswagen Gol G4/.test(cred.txt) && /Red Touring Motorcycle Detailed/.test(cred.txt) && cred.phoneClosed, JSON.stringify({rows:cred.rows, links:cred.links, title:cred.title}));

check('sem erros de pagina', errors.length===0, errors.slice(0,3).join(' || '));
console.log('\nRESUMO:', results.filter(x=>x.startsWith('PASS')).length+'/'+results.length+' PASS');
await browser.close();
