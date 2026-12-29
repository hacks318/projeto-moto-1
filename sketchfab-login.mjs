// Abre Chrome VISIVEL com perfil temporario limpo (sem conta) na tela de login do Sketchfab.
// O dono faz login manualmente nessa janela; a sessao fica salva no perfil em
// %TEMP%\opencode\sketchfab-profile e o agente reutiliza via porta de depuracao 9223
// para baixar os modelos. Encerre com Ctrl+C / fechando a janela quando terminar.
import puppeteer from 'puppeteer-core';
import os from 'node:os';
import path from 'node:path';

const profile = path.join(os.tmpdir(), 'opencode', 'sketchfab-profile');
const browser = await puppeteer.launch({
  executablePath: 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: false,
  userDataDir: profile,
  args: ['--no-sandbox', '--window-size=1280,900', '--window-position=60,30', '--remote-debugging-port=9223', '--mute-audio'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1240, height: 840 });
console.log('ABRINDO https://sketchfab.com/login — perfil limpo:', profile);
try { await page.goto('https://sketchfab.com/login', { waitUntil: 'domcontentloaded', timeout: 60000 }); }
catch (e) { console.log('login nao carregou de primeira:', e.message); }
console.log('PRONTO: faca login nessa janela e avise "logado". Nao feche a janela.');
await new Promise(() => {});
