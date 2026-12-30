// Auditoria visual EM LOTE (uma sessao so): para cada chave -> spawn criativo, espera GLB aplicar,
// teleporta o jogador para tras, aperta E para entrar, espera a camera e tira print %TEMP%\moto-f2b-<chave>.png
// Leitura: ve traseira = rotY certo | ve frente = rotY+PI | ve lateral = rotY±PI/2.
// Uso: node tests/test-fase2-lote.mjs chave1,chave2,... [pasta_saida]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
const KEYS = process.argv[2].split(',');
const OUT = process.argv[3] || process.env.TEMP;
fs.mkdirSync(OUT, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));
const results = []; const errors = [];
const check = (n, c, x = '') => { results.push(`${c ? 'PASS' : 'FAIL'} ${n} ${x}`); console.log(results[results.length - 1]); };

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--window-size=1280,800', '--mute-audio'],
});
const ctx = await browser.createBrowserContext();
const page = await ctx.newPage();
page.on('pageerror', e => errors.push('PAGEERROR: ' + (e.message || '').slice(0, 160)));
const ev = (fn, ...a) => page.evaluate(fn, ...a);
await page.setViewport({ width: 1280, height: 800 });
await page.goto('http://127.0.0.1:8765/game.html', { waitUntil: 'domcontentloaded', timeout: 180000 });
await wait(5000);
await page.click('#btnPlay');
await ev(() => { const c = document.getElementById('charCreate'); if (c && !c.classList.contains('hidden')) { document.getElementById('charName').value = 'Fase2'; document.getElementById('charStart').click(); } });
await wait(1200);
await ev(() => { window.APP.state.s.settings.creative = true; });

let idx = 0;
for (const key of KEYS) {
  idx++;
  try {
    // afasta os veiculos ja spawnados (todos nascem no mesmo ponto; senao o E pega o antigo)
    await ev(() => { for (const e of window.APP.ownedEnts) { e.mesh.position.x += 260; e.mesh.position.z += 260; } });
    const antes = await ev(() => window.APP.ownedEnts.length);
    await ev((k) => window.APP.onUIAction('creative-spawn', k), key);
    let glb = false;
    for (let i = 0; i < 45; i++) {
      await wait(1000);
      glb = await ev((k) => { const e = window.APP.ownedEnts.slice().reverse().find(x => x.model === k); return !!(e && e._glbApplied && e.glbWheels !== undefined); }, key);
      if (glb) break;
    }
    const entInfo = await ev((k) => {
      const A = window.APP; const e = A.ownedEnts.slice().reverse().find(x => x.model === k);
      const v = A.state.s.vehicles.slice().reverse().find(x => x.model === k);
      if (!e || !v) return null;
      return { x: e.mesh.position.x, z: e.mesh.position.z, rx: v.x, rz: v.z, wheels: e.glbWheels ? e.glbWheels.length : -1 };
    }, key);
    check(`${key}: GLB aplicado`, glb, entInfo ? `(roda:${entInfo.wheels})` : '');
    let entered = false;
    for (let i = 0; i < 10 && !entered; i++) {
      await ev((k) => { const A = window.APP; const v = A.state.s.vehicles.slice().reverse().find(x => x.model === k); const e = A.ownedEnts.slice().reverse().find(x => x.model === k); if (e) A.player.pos.set(e.mesh.position.x + 2, 0, e.mesh.position.z + 3); else if (v) A.player.pos.set(v.x + 2, 0, v.z + 3); }, key);
      await wait(900);
      await page.keyboard.press('KeyE');
      await wait(900);
      entered = await ev((k) => window.APP.playerVehicleEnt?.model === k, key);
    }
    check(`${key}: entrou`, entered);
    if (entered) {
      await wait(1800); // camera de tras estabilizar
      await page.screenshot({ path: path.join(OUT, `moto-f2b-${key}.png`) });
      await page.keyboard.press('KeyE'); // descer
      await wait(700);
    } else {
      await page.screenshot({ path: path.join(OUT, `moto-f2b-${key}-fail.png`) });
    }
  } catch (e) {
    check(`${key}: excecao`, false, String((e && e.message) || e).slice(0, 90));
  }
}
console.log('ERROS:', errors.length ? [...new Set(errors)].slice(0, 8).join('\n') : 'nenhum');
const fails = results.filter(r => r.startsWith('FAIL')).length;
console.log(fails ? `\n${fails} FALHAS` : '\nOK — ver screenshots em ' + OUT);
await browser.close();
process.exit(fails ? 1 : 0);
