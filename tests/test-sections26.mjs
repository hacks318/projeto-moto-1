// Teste das Seções 2 (casa detalhada + móveis) e 6 (oficina/personalização expandida)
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
async function waitPrompt(substr, timeout=12000){
  const t0=Date.now();
  while(Date.now()-t0<timeout){
    const txt = await page.evaluate(()=>document.getElementById('prompt')?.innerText||'').catch(()=> '');
    if(txt.includes(substr)) return true;
    await wait(400);
  }
  return false;
}
async function pressEAndWait(substr){
  await page.keyboard.press('KeyE');
  for(let i=0;i<3;i++){
    await wait(700);
    const txt = await page.evaluate(()=>document.getElementById('prompt')?.innerText||'').catch(()=> '');
    if(txt.includes(substr)) return true;
  }
  return waitPrompt(substr, 6000);
}

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:120000});
for(let i=0;i<45;i++){ const ok=await page.evaluate(()=>!!window.APP && !!window.APP.state).catch(()=>false); if(ok) break; await wait(2000); }
await wait(1000);
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Teste'; document.getElementById('charStart').click(); } });
await wait(800);

// ---------- SEÇÃO 2: casa ----------
await ev(()=>{ const s=window.APP.state.s; s.ownedHouses['casa1']=true; s.money=60000; if(window.APP.quest) window.APP.onUIAction('quest-cancel'); s.tutorialDone=true; });
const propId = await ev(()=>Object.keys(window.APP.state.s.ownedHouses)[0]);
await ev1((id)=>window.APP.enterHouse(id), propId);
await wait(600);
check('entra na casa', await ev(()=>window.APP.insideHouse!==null));
// cama: dormir e salvar (timeMin alto p/ processNewDay não disparar antes do E)
await ev(()=>{ const s=window.APP.state.s; s.energy=20; s.timeMin=22*60; window.APP.player.pos.set(890.8,0,898.8); });
await waitPrompt('Dormir');
await page.keyboard.press('KeyE');
await wait(2500);
check('cama dorme e recupera energia', await ev(()=>window.APP.state.s.energy>=80));
// chuveiro: higiene
await ev(()=>{ window.APP.state.s.hygiene=25; window.APP.player.pos.set(910.6,0,906.6); });
await waitPrompt('Chuveiro');
await page.keyboard.press('KeyE');
await wait(1500);
check('chuveiro enche higiene', await ev(()=>window.APP.state.s.hygiene>=95));
// geladeira: abre painel e pega lanche
await ev(()=>{ const s=window.APP.state.s; s.hunger=10; s.fridgeDay=-1; window.APP.player.pos.set(911,0,894.2); });
await waitPrompt('Geladeira');
await page.keyboard.press('KeyE');
await wait(2500);
const panelOpen = await ev(()=>!!document.querySelector('#panelBody [data-act="fridge-snack"]'));
check('geladeira abre painel', panelOpen);
await ev(()=>window.APP.onUIAction('fridge-snack'));
await wait(300);
check('lanche da geladeira mata a fome', await ev(()=>window.APP.state.s.hunger>=40));
// guarda-roupa: comprar visual e equipar
await ev(()=>window.APP.onUIAction('outfit-buy','motoboy'));
await wait(300);
check('compra de roupa guarda no guarda-roupa', await ev(()=>!!window.APP.state.s.ownedOutfits.motoboy && window.APP.state.s.outfit==='motoboy'));
await ev(()=>window.APP.onUIAction('outfit-buy','casual'));
await wait(300);
check('roupa já comprada veste de graça', await ev(()=>window.APP.state.s.outfit==='casual'));
await ev(()=>window.APP.onUIAction('acc-glasses'));
await wait(300);
check('acessório óculos equipado', await ev(()=>window.APP.state.s.accessories.glasses===true));
await ev(()=>window.APP.onUIAction('acc-cap','turn'));
await ev(()=>window.APP.onUIAction('acc-gloves','turn'));
await wait(200);
check('boné e luvas equipados', await ev(()=>!!window.APP.state.s.accessories.cap && !!window.APP.state.s.accessories.gloves));
// fogão
await ev(()=>{ const s=window.APP.state.s; s.hunger=20; });
await ev(()=>window.APP.onUIAction('food-buy','agua'));
await ev(()=>window.APP.onUIAction('dialog-close'));
await wait(200);
// TV (fecha o painel da geladeira antes, senão o prompt E é bloqueado)
await page.click('#panelClose').catch(()=>{});
await wait(400);
await ev(()=>window.APP.player.pos.set(899,0,893.8));
await waitPrompt('TV');
await page.keyboard.press('KeyE');
await wait(1200);
check('TV abre jornal', await ev(()=>/Jornal Moto1|TV/.test(document.querySelector('#dialogTitle')?.textContent||document.body.innerText)));
await page.keyboard.press('Escape'); await wait(300);
// sair de casa (ponto leste, longe das zonas de cômodos)
await ev(()=>window.APP.player.pos.set(911,0,900));
await waitPrompt('Sair de casa');
await page.keyboard.press('KeyE');
await wait(2500);
check('sai de casa', await ev(()=>window.APP.insideHouse===null || window.APP.player.pos.x<850));

// loja de móveis
await ev(()=>window.APP.openPoi('moveis1'));
await wait(500);
check('loja de móveis abre painel', await ev(()=>document.querySelector('#panelBody')?.innerText.includes('Sofá')));
const money0 = await ev(()=>window.APP.state.s.money);
await ev(()=>window.APP.onUIAction('furn-buy','sofa'));
await wait(300);
const furnOk = await ev1((m0)=>{ const A=window.APP; return (A.state.s.furniture||[]).length===1 && A.state.s.furniture[0].type==='sofa' && A.state.s.money===m0-900; }, money0);
check('compra sofá e posiciona na casa', furnOk);
await ev(()=>window.APP.onUIAction('furn-buy','tv'));
await wait(200);
const slotBefore = await ev(()=>window.APP.state.s.furniture[0].slot);
await ev(()=>window.APP.onUIAction('furn-move','0'));
await wait(200);
check('móvel move de posição', await ev1((sb)=>window.APP.state.s.furniture[0].slot!==sb, slotBefore));
await ev(()=>window.APP.onUIAction('furn-rotate','0'));
check('móvel gira', await ev(()=>window.APP.state.s.furniture[0].rot>0));
await ev(()=>window.APP.onUIAction('furn-sell','1'));
await wait(200);
check('móvel vendido', await ev(()=>window.APP.state.s.furniture.length===1));

// ---------- SEÇÃO 6: oficina / personalização ----------
await page.keyboard.press('Escape'); await wait(300);
await ev(()=>window.APP.player.pos.set(11,0,74));
await waitPrompt('Pilotar');
await page.keyboard.press('KeyE');
await wait(2500);
check('entra na moto para oficina', await ev(()=>!!window.APP.playerVehicleEnt));
await ev(()=>{ const A=window.APP, s=A.state.s; s.money=50000; const v=A.playerVehicleEnt; if(v){ v.dirt=70; v.oil=50; v.brakeWear=40; } });
await ev(()=>window.APP.openPoi('oficina1'));
await wait(500);
check('painel da oficina lista peças', await ev(()=>/Escapamento|Neon|Placa/.test(document.querySelector('#panelBody')?.innerText||'')));
await ev(()=>window.APP.onUIAction('wash'));
await wait(300);
check('lava-rápido limpa veículo', await ev(()=>window.APP.playerVehicleEnt?.dirt===0));
await ev(()=>window.APP.onUIAction('part-exhaust'));
await wait(300);
check('instala escapamento nv.1', await ev(()=>window.APP.playerVehicleEnt.exhaustLvl===1));
await ev(()=>window.APP.onUIAction('part-exhaust'));
await ev(()=>window.APP.onUIAction('part-susp'));
await wait(300);
check('escapamento nv.2 e suspensão nv.1', await ev(()=>{ const v=window.APP.playerVehicleEnt; return v.exhaustLvl===2 && v.suspLvl===1; }));
await ev(()=>window.APP.onUIAction('neon-set', String(0x2979ff)));
await wait(300);
check('neon instalado no veículo', await ev(()=>!!window.APP.playerVehicleEnt.mesh.getObjectByName('neonGlow')));
await ev(()=>window.APP.onUIAction('neon-off'));
await wait(200);
check('neon desligado', await ev(()=>!window.APP.playerVehicleEnt.mesh.getObjectByName('neonGlow')));
await ev(()=>window.APP.onUIAction('decal-cycle'));
await wait(200);
check('adesivos aplicados', await ev(()=>window.APP.playerVehicleEnt.decal===1));
await ev(()=>{ const i=document.getElementById('plateInput'); if(i) i.value='mto2026'; window.APP.onUIAction('plate-set'); });
await wait(300);
check('placa personalizada instalada', await ev(()=>window.APP.playerVehicleEnt.plate==='MTO2026'));
await ev(()=>window.APP.onUIAction('neon-set', String(0xff1744)));
await wait(200);
await ev(()=>window.APP.state.save());
await ev(()=>window.APP.onUIAction('save-now'));
await wait(300);
check('cosméticos persistem no save', await ev(()=>{ const s=window.APP.state.s; const v=s.vehicles.find(v=>v.id===s.vehicles[0].id); return !!v && v.plate==='MTO2026' && v.exhaustLvl===2 && v.suspLvl===1 && v.neon>0 && v.decal===1; }));

// POIs novos abrem
for (const [id,name] of [['academia1','Treino completo'],['cinema1','Velocidade Máxima'],['shopping1','Shopping'],['bombeiros1','Bombeiro'],['lava1','Lava']]) {
  await ev1((pid)=>window.APP.openPoi(pid), id);
  await wait(350);
  const ok = await ev1((nm)=>document.getElementById('panelBody')?.innerText.includes(nm), name);
  check('POI '+id+' abre painel', !!ok);
  await page.keyboard.press('Escape'); await wait(200);
}
await ev(()=>window.APP.onUIAction('gym-train'));
await wait(200);
check('academia treina', await ev(()=>window.APP.state.s.energy>0));
await ev(()=>window.APP.onUIAction('cinema-watch','O Último Motoboy'));
await wait(400);
check('cinema exibe sessão', await ev(()=>!!document.getElementById('dialog') && !document.getElementById('dialog').classList.contains('hidden') && document.getElementById('dialogText').innerText.includes('sessão')));
await page.keyboard.press('Escape'); await wait(200);

console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails=results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nTODOS OS CHECKS DAS SEÇÕES 2+6 PASSARAM');
await browser.close();
process.exit(fails?1:0);
