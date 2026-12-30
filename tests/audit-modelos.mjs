// Auditoria visual rapida (fora do jogo): abre tests/audit-viewer.html e renderiza uma grade
// (3/4 frente-direita + inset lateral "esq = frente +Z") para cada chave.
// Uso: node tests/audit-modelos.mjs chave1,chave2,... [saida.png] [resultado.json] [cols]
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const KEYS = process.argv[2];
const OUT = process.argv[3] || path.join(process.env.TEMP, 'audit-' + KEYS.split(',')[0] + '.png');
const JSONOUT = process.argv[4];
const COLS = +(process.argv[5] || 2);
const list = KEYS.split(',').filter(Boolean);
const CW = +(process.env.AUDIT_CW || 520), CH = +(process.env.AUDIT_CH || 320);
const rows = Math.max(1, Math.ceil(list.length / COLS));
const W = CW * COLS, H = CH * rows;

const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: 'new',
  protocolTimeout: 900000,
  args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader', '--window-size=1000,1000', '--mute-audio'],
});
try {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => { const s = 'PAGEERROR: ' + (e.message || '').slice(0, 250); errors.push(s); console.log(s); });
  page.on('console', m => {
    const t = m.text().slice(0, 250);
    if (m.type() === 'error') { errors.push('CONSOLE: ' + t); console.log('CONSOLE ERROR:', t); }
    else if (t.startsWith('[audit]')) console.log(t);
  });
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  const t0 = Date.now();
  await page.goto(`http://127.0.0.1:8765/tests/audit-viewer.html?cols=${COLS}&cw=${CW}&ch=${CH}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForFunction('window.__auditReady === true', { timeout: 120000, polling: 500 });
  console.log(`viewer pronto em ${((Date.now() - t0) / 1000).toFixed(1)}s; rodando ${list.length} modelo(s)...`);
  await page.evaluate((keys, cols) => { window.__auditRun(keys, cols); }, list, COLS);
  await page.waitForFunction('window.__auditDone === true', { timeout: 840000, polling: 1000 });
  const res = await page.evaluate(() => window.__auditResults);
  const errGeral = await page.evaluate(() => window.__auditError || null);
  if (errGeral) console.log('ERRO GERAL:', errGeral);
  // espera fonts/labels pintarem e tira screenshot
  await new Promise(r => setTimeout(r, 300));
  await page.screenshot({ path: OUT, clip: { x: 0, y: 0, width: W, height: H } });
  console.log(`OK em ${((Date.now() - t0) / 1000).toFixed(1)}s -> ${OUT}`);
  for (const r of res) {
    if (r.ok) console.log(`  OK  ${r.key.padEnd(17)} rotY=${Number(r.rotY).toFixed(2)} tris=${String(r.tris).padStart(7)} rodas=${r.wheels} tam=${r.size.map(v => v.toFixed(2)).join('x')}`);
    else console.log(`  FALHOU ${r.key}: ${r.error}`);
  }
  if (errors.length) console.log('AVISOS:\n' + [...new Set(errors)].slice(0, 10).join('\n'));
  if (JSONOUT) fs.writeFileSync(JSONOUT, JSON.stringify({ keys: KEYS, results: res, errors: [...new Set(errors)] }, null, 1));
} finally {
  await browser.close();
}

