// Teste da Fase 1 (realismo) — iluminacao/materiais: ACES, sRGB, ambiente PBR, asfalto molhado,
// postes/janelas a noite, qualidade Baixo/Medio/Alto, APP.fps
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
page.on('console', m=>{ if(m.type()==='error') errors.push('console: '+m.text().slice(0,160)); });
const ev = fn => page.evaluate(fn);
const wait = ms => new Promise(r=>setTimeout(r,ms));
const results=[];
const check=(n,c,x='')=>{ results.push(`${c?'PASS':'FAIL'} ${n} ${x}`); console.log(results[results.length-1]); };

await page.goto('http://127.0.0.1:8765/game.html', {waitUntil:'domcontentloaded', timeout:60000});
await wait(5000);
await page.click('#btnPlay');
await page.evaluate(()=>{ const c=document.getElementById('charCreate'); if(c && !c.classList.contains('hidden')){ document.getElementById('charName').value='Fase1'; document.getElementById('charStart').click(); } });
await wait(1500);

// renderer: ACES + sRGB + ambiente PBR
const rend = await ev(()=>{ const r=window.APP.renderer; return r? {tm:r.toneMapping, ocs:r.outputColorSpace, exp:r.toneMappingExposure}:null; });
check('tone mapping ACES (4) + exposure', rend?.tm===4, JSON.stringify(rend));
check('output sRGB', rend?.ocs==='srgb');
check('scene.environment (PMREM) gerado', await ev(()=>!!window.APP.world.scene.environment));
check('APP.fps exposto', await ev(()=>typeof window.APP.fps==='number'));

// noite: janelas/postes acesos + pool de luzes
await ev(()=>{ window.APP.state.s.timeMin=22*60; window.APP.state.s.weather='sol'; });
await wait(2500);
const night = await ev(()=>{ const w=window.APP.world;
  return { win: w.facadeMats?.[0]?.emissiveIntensity||0, poolLit: w.lampPool?.filter(p=>p.visible&&p.intensity>0).length||0, head: w.lampHeads?.[0]?.emissiveIntensity||0 }; });
check('janelas acesas a noite (emissive)', night.win>0.3, JSON.stringify(night));
check('cabecas de poste emissivas a noite', night.head>1);
check('pool de luzes reais de poste ativo', night.poolLit>0, 'poolLit='+night.poolLit);
await page.screenshot({path:process.env.TEMP+'\\moto-f1-noite.png'});

// chuva de dia: asfalto molhado (roughness cai)
await ev(()=>{ window.APP.state.s.timeMin=10*60; window.APP.state.s.weather='chuva'; });
await wait(6000);
const wet = await ev(()=>{ const w=window.APP.world; return { rough: w.wetMats?.[0]?.roughness, env: w.wetMats?.[0]?.envMapIntensity }; });
check('asfalto molhado na chuva (roughness<0.75)', wet.rough!==undefined && wet.rough<0.75, JSON.stringify(wet));
await page.screenshot({path:process.env.TEMP+'\\moto-f1-chuva.png'});

// volta sol: seca
await ev(()=>{ window.APP.state.s.weather='sol'; });
await wait(15000); // headless a ~1 FPS: secagem leva frames reais
const dry = await ev(()=>window.APP.world.wetMats[0].roughness);
check('asfalto seca com sol (roughness volta >0.8)', dry>0.8, 'rough='+dry.toFixed(2));

// qualidade media/alta/baixa
await ev(()=>window.APP.onSetting('quality','media'));
await wait(600);
const qm = await ev(()=>({map:window.APP.world.sun.shadow.mapSize.x, poolVis:window.APP.world.lampPool.filter(p=>p.visible).length, pr:window.APP.renderer.getPixelRatio()}));
check('qualidade MEDIA: sombra 1024', qm.map===1024, JSON.stringify(qm));
await ev(()=>window.APP.onSetting('quality','baixa'));
await wait(600);
const qb = await ev(()=>({en:window.APP.renderer.shadowMap.enabled, pr:window.APP.renderer.getPixelRatio()}));
check('qualidade BAIXA: sem sombra + pixelRatio 1', qb.en===false && qb.pr===1, JSON.stringify(qb));
await ev(()=>window.APP.onSetting('quality','alta'));
await wait(600);
const qa = await ev(()=>({map:window.APP.world.sun.shadow.mapSize.x, en:window.APP.renderer.shadowMap.enabled}));
check('qualidade ALTA: sombra 2048 ligada', qa.map===2048 && qa.en===true, JSON.stringify(qa));

const fps = await ev(()=>window.APP.fps);
console.log('FPS headless (SwiftShader, nao representa Android):', fps);

console.log('ERROS:', errors.length? [...new Set(errors)].slice(0,8).join('\n') : 'nenhum');
const fails=results.filter(r=>r.startsWith('FAIL')).length;
console.log(fails? `\n${fails} FALHAS` : '\nTODOS OS CHECKS DA FASE 1 PASSARAM');
await browser.close();
process.exit(fails?1:0);
