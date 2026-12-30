// Baixa modelos do Sketchfab pela UI LOGADA (Chrome porta 9223) usando CDP direto (Page.navigate).
// Fluxo: feed -> pagina do modelo -> espera hidratar (~9s) -> clica "Baixar Modelo 3D" -> espera o
// dialogo montar (screenshot forca render) -> escolhe o melhor formato:
//   GLB convertido (linha com "Tamanho da textura"/"Texture size": 2k > 1k > outro)  [score 20+]
//   > GLB convertido sem rotulo (quando ha 2 linhas .glb: a ultima e a convertida) [score 10]
//   > glTF convertido (.gltf, zip com scene.gltf)                                   [score 8]
//   > GLB sem rotulo unico (provavel original)                                      [score 5, ultimo recurso]
// Uso: node sketchfab-baixar.mjs lote [lista.json] | node sketchfab-baixar.mjs <uid|url> <slug>
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const dlDir = path.join(process.cwd(), 'sketchfab-downloads');
fs.mkdirSync(dlDir, { recursive: true });
const wait = ms => new Promise(r => setTimeout(r, ms));

async function downloadOne(page, c, uid, slug) {
  const destGlb = path.join(dlDir, slug + '.glb');
  const destZip = path.join(dlDir, slug + '.zip');
  if ((fs.existsSync(destGlb) && fs.statSync(destGlb).size > 10000) || (fs.existsSync(destZip) && fs.statSync(destZip).size > 10000)) {
    console.log('  ja existe, pulando:', slug); return 'skip';
  }
  const seval = async (fn, ...a) => { try { return await page.evaluate(fn, ...a); } catch (e) { return undefined; } };
  const antes = new Set(fs.readdirSync(dlDir));

  // --- navega (CDP) feed -> pagina do modelo ---
  await c.send('Page.navigate', { url: 'https://sketchfab.com/feed' }).catch(() => {});
  for (let t = 0; t < 30; t++) { await wait(500); const u = await seval(() => location.pathname === '/feed' && document.readyState === 'complete'); if (u) break; }
  await wait(1200);
  const url = 'https://sketchfab.com/3d-models/none-' + uid;
  await c.send('Page.navigate', { url }).catch(() => {});
  let pronto = false;
  for (let t = 0; t < 90 && !pronto; t++) {
    await wait(500);
    pronto = await seval((uid) => location.href.includes(uid) && document.readyState === 'complete', uid);
  }
  if (!pronto) { console.log('  pagina nao carregou'); return 'fail'; }
  await wait(9000); // hidratacao completa antes do clique

  // --- acha e clica o botao "Baixar Modelo 3D"/"Download 3D Model" (so clica se o dialogo ainda nao abriu) ---
  const clicarBotao = () => seval(() => {
    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    const dialogAberto = [...document.querySelectorAll('button, a')].filter(x => /^(download|baixar)$/i.test(norm(x.innerText))).length >= 4;
    if (dialogAberto) return 'ja-aberto';
    const todos = [...document.querySelectorAll('button, a')];
    const b = todos.find(x => { const t = norm(x.innerText).toLowerCase(); return /(baixar|baixe|download)/.test(t) && /(modelo|model|3d)/.test(t) && !/cookie/.test(t); });
    if (b) { b.scrollIntoView({ block: 'center' }); b.click(); return 'clicado:' + norm(b.innerText).slice(0, 40); }
    return null;
  });
  let clicou = null;
  for (let t = 0; t < 20 && !clicou; t++) {
    clicou = await clicarBotao();
    if (!clicou) await wait(1500);
  }
  console.log('  botao:', clicou);
  if (!clicou) return 'fail';

  // --- espera o dialogo e escolhe o formato ---
  const pick = (click) => seval((click) => {
    const norm = s => (s || '').replace(/\s+/g, ' ').trim();
    const btns = [...document.querySelectorAll('button, a')].filter(x => /^(download|baixar)$/i.test(norm(x.innerText)));
    const rows = [];
    for (const btn of btns) {
      let p = btn;
      for (let i = 0; i < 7 && p; i++) {
        const txt = norm(p.innerText);
        if (/^\.(glb|gltf|usdz|blend|fbx|obj|zip)\b/i.test(txt)) { rows.push({ btn, txt: txt.slice(0, 110) }); break; }
        p = p.parentElement;
      }
    }
    if (!rows.length) return { rows: 0 };
    const glbCount = rows.filter(r => /^\.glb\b/i.test(r.txt)).length;
    const ranked = rows.map((r, i) => {
      const low = r.txt.toLowerCase(); let score = 0;
      const hasTex = /(tamanho da textura|texture size|resolu)/i.test(low);
      if (/^\.glb\b/.test(low)) {
        if (hasTex) score = 20 + (/:\s*2k\b/.test(low) ? 2 : /:\s*1k\b/.test(low) ? 1 : 0);
        else score = glbCount >= 2 ? 10 : 5;
      } else if (/^\.gltf\b/.test(low)) score = 8;
      return { btn: r.btn, txt: r.txt, i, score };
    }).sort((a, b) => b.score - a.score || b.i - a.i);
    const best = ranked[0];
    if (click) { best.btn.scrollIntoView({ block: 'center' }); best.btn.click(); }
    return { rows: rows.length, best: best.txt, score: best.score, all: rows.map(r => r.txt) };
  }, click);

  let firstSeen = 0, info = null, escolhido = null;
  for (let t = 0; t < 45 && !escolhido; t++) {
    await page.screenshot({ path: path.join(process.env.TEMP, 'sf-poll.jpg'), type: 'jpeg', quality: 20 }).catch(() => {});
    info = await pick(false);
    if (info && info.rows > 0) {
      if (!firstSeen) { firstSeen = Date.now(); console.log('  dialogo:', info.rows, 'linhas ->', info.all.join(' | ')); }
      if (info.score >= 20 || Date.now() - firstSeen > 10000) {
        escolhido = await pick(true);
      }
    }
    if (!escolhido) await wait(2000);
  }
  console.log('  formato:', escolhido ? ('score' + escolhido.score + ': ' + escolhido.best) : 'dialogo nao apareceu');
  if (!escolhido) return 'fail';

  // --- espera o arquivo novo ---
  const t0 = Date.now(); let novo = null;
  while (Date.now() - t0 < 150000) {
    await wait(2500);
    novo = fs.readdirSync(dlDir).find(f => !f.endsWith('.crdownload') && !antes.has(f) && fs.statSync(path.join(dlDir, f)).isFile());
    if (novo) break;
  }
  if (!novo) { console.log('  arquivo nao apareceu'); return 'fail'; }
  const dest = path.join(dlDir, slug + path.extname(novo));
  fs.renameSync(path.join(dlDir, novo), dest);
  console.log('  OK', slug + path.extname(novo), '(' + fs.statSync(dest).size + ' bytes)');
  return 'ok';
}

const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9223', defaultViewport: null });
const pages = await browser.pages();
const page = pages.find(p => p.url().includes('sketchfab.com') && !p.url().includes('/embed')) || pages[0] || await browser.newPage();
await page.bringToFront().catch(() => {});
const c = await page.createCDPSession();
try {
  const c2 = await page.createCDPSession().catch(() => null);
  if (c2) await c2.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: dlDir }).catch(e => console.log('setDownloadBehavior:', e.message));
} catch (e) {}

const [modo, a2] = process.argv.slice(2);
if (modo === 'lote') {
  const lista = JSON.parse(fs.readFileSync(path.join(process.cwd(), a2 || 'sketchfab-lista-fase2.json'), 'utf8'));
  const resumo = {};
  for (const m of lista.modelos) {
    if (!m.uid) { console.log('PULAR (sem uid):', m.chave); continue; }
    console.log('==', m.chave, m.slug);
    try { resumo[m.slug] = await downloadOne(page, c, m.uid, m.slug); }
    catch (e) { console.log('  ERRO:', e.message); resumo[m.slug] = 'erro'; }
    await wait(2500);
  }
  console.log('RESUMO:', JSON.stringify(resumo));
} else if (modo) {
  const uid = modo.startsWith('http') ? modo.split('-').pop() : modo;
  console.log('UM:', await downloadOne(page, c, uid, a2));
} else {
  console.log('uso: node sketchfab-baixar.mjs lote [lista.json] | <uid> <slug>');
}
browser.disconnect();
console.log('desconectado (Chrome continua aberto/logado)');
