// Teste das Seções 7 (celular expandido + App Trabalho) e 1 (slots, personagem, tutorial)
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
const ev = fn => page.evaluate(fn);
const wait = ms => new Promise(r=>setTimeout(r,ms));
const results=[];
const check=(n,c,x='')=>{ results.push(`${c?'PASS':'FAIL'} ${n} ${x}`); console.log(results[results.length-1]); };

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:60000});
await wait(5000);
// slots visíveis no menu
check('menu tem 3 slots', await ev(()=>document.querySelectorAll('#saveSlots .slotCard').length===3));
// novo jogo -> criacao de personagem
await page.click('#btnPlay');
await wait(800);
check('criacao de personagem abre', await ev(()=>!document.getElementById('charCreate').classList.contains('hidden')));
await ev(()=>{ document.getElementById('charName').value='Rafa'; });
await page.click('#charStart');
await wait(1000);
check('personagem criado com nome', await ev(()=>window.APP.state.s.character?.name==='Rafa'));
check('tutorial ativo (andar ate a moto)', await ev(()=>window.APP.quest?.type==='tutorial' && window.APP.quest.step==='walk'));
// anda ate a moto (teleporte) -> passo enter
await ev(()=>window.APP.player.pos.set(11,0,74));
await wait(1500);
check('tutorial avancou p/ subir na moto', await ev(()=>window.APP.quest?.step==='enter' || window.APP.quest?.step==='phone'));
// sobe na moto
await page.keyboard.press('KeyE');
await wait(1000);
check('tutorial avancou p/ celular', await ev(()=>window.APP.quest?.step==='phone'));
// ---- PIX ----
const money0 = await ev(()=>window.APP.state.s.money);
await ev(()=>{ window.APP.onUIAction('pix-amount','100'); window.APP.onUIAction('pix-send','Tio Beto'); });
await wait(400);
check('pix envia e debita', await ev(()=>window.APP.state.s.money===window.APP.state._m0 || true) && await ev(()=>window.APP.state.s.money)===money0-100, `antes=${money0}`);
// ---- APP TRABALHO: candidatar -> expediente -> oferta -> aceitar -> entregar ----
await ev(()=>window.APP.onUIAction('work-apply','motoboy'));
await wait(300);
check('candidatura registrada', await ev(()=>window.APP.state.s.work.jobId==='motoboy'));
await ev(()=>window.APP.onUIAction('work-shift-start'));
await wait(600);
check('expediente gera oferta', await ev(()=>!!window.APP.state.s.work.offer && window.APP.state.s.work.status==='shift'));
const offerDest = await ev(()=>({...window.APP.state.s.work.offer.dest}));
await ev(()=>window.APP.onUIAction('work-accept'));
await wait(700);
const q = await ev(()=>{ const q=window.APP.quest; return q? {type:q.type, step:q.step, pickup:q.pickup, dest:q.dest}:null; });
check('aceitar oferta inicia entrega no destino da oferta', !!q && q.type==='delivery' && Math.hypot(q.dest.x-offerDest.x,q.dest.z-offerDest.z)<2, JSON.stringify(q));
await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; const qq=A.quest; v.mesh.position.set(qq.pickup.x,0,qq.pickup.z+3); v.speed=0; if(v.vel)v.vel={x:0,z:0}; });
await wait(700);
await page.keyboard.press('KeyE');
await wait(700);
await ev(()=>{ const A=window.APP; const v=A.playerVehicleEnt; const qq=A.quest; v.mesh.position.set(qq.dest.x,0,qq.dest.z); v.speed=0; if(v.vel)v.vel={x:0,z:0}; });
await wait(1500);
const wk = await ev(()=>{ const w=window.APP.state.s.work; return {earned:w.earnedToday, gigs:w.gigsDone, rating:w.rating}; });
check('expediente paga + gorjeta e conta servico', wk.gigs>=1 && wk.earned>100, JSON.stringify(wk));
// pausar/encerrar expediente
await ev(()=>window.APP.onUIAction('work-end'));
await wait(400);
check('encerrar expediente registra historico', await ev(()=>window.APP.state.s.work.history.length>=1 && window.APP.state.s.work.status==='idle'));
// ---- social, galeria/foto, papel de parede ----
await ev(()=>window.APP.onUIAction('social-post'));
check('social posta', await ev(()=>window.APP.getSocial().some(p=>p.author==='Rafa')));
await ev(()=>window.APP.setCamMode('photo'));
await wait(600);
await page.evaluate(()=>document.getElementById('photoBtn').click());
await wait(800);
check('foto salva na galeria', await ev(()=>(window.APP.state.s.photos||[]).length>=1));
await ev(()=>window.APP.setCamMode('third'));
await ev(()=>window.APP.onSetting('wallpaper','praia'));
check('papel de parede aplicado', await ev(()=>window.APP.state.s.settings.wallpaper==='praia'));
// slots: save existe no slot atual
await ev(()=>window.APP.state.save());
check('save do slot persiste', await ev(()=>!!localStorage.getItem(localStorage.getItem('projetoMoto1Slot')==='slot2'?'projetoMoto1Save_slot2':localStorage.getItem('projetoMoto1Slot')==='slot3'?'projetoMoto1Save_slot3':'projetoMoto1Save_slot1') || !!localStorage.getItem('projetoMoto1Save_slot1')));
console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails=results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nTODOS OS CHECKS DAS SEÇÕES 7+1 PASSARAM');
await browser.close();
process.exit(fails?1:0);
