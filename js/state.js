// PROJETO MOTO 1 — estado do jogador, economia, progressão e salvamento
export const SAVE_KEY = 'projetoMoto1SaveV1';

export function defaultState(){
  return {
    version:1,
    money:3000, bank:500, transactions:[],
    pos:{x:6,z:60}, heading:0, // radianos (sobre a via x=0)
    timeMin:8*60, day:1, weather:'sol',
    health:100, hunger:85, thirst:85, energy:90,
    xp:0, level:1, reputation:50,
    vehicles:[{id:'v_start', model:'moto_popular', color:0xd23b2e, x:11,z:72, heading:Math.PI, fuel:11, damage:0, upgrades:{motor:0,freio:0,pneu:0}, plate:'MTO-1001'}],
    ownedHouses:{}, rentedHouses:{},
    outfit:'casual',
    jobLevels:{}, jobDone:{},
    storyIndex:0, storyDone:[],
    finsPaid:0, fines:[], // {label, amount, day, time}
    wanted:0, wantedPoints:0,
    stats:{earned:0, jobs:0, jobsNoFine:0, racesWon:0, kmDriven:0, topSpeed:0, finesCount:0, deliveries:0},
    achievements:{},
    messages:[{from:'Redação Moto1 News', text:'Bem-vindo a Moto City! Use o celular (tecla P) para trabalhos, missões e banco. Aperte M para o mapa.', time:'08:00', app:'noticias'}],
    settings:{volume:0.7, radio:'pop', quality:'alta', music:true, gearMode:'auto', traction:true, creative:false, wallpaper:'padrao'},
    quest:null,
    lastDaily:0,
    // --- expansao: personagem, tutorial, vida, trabalho, colecionaveis, negocios ---
    character:null, tutorialDone:false, hygiene:90,
    work:{jobId:null, status:'idle', shiftMin:0, earnedToday:0, gigsDone:0, rating:5, history:[], offer:null, lastDay:0},
    calls:[], photos:[], social:null, collectibles:[], businesses:{}, friendships:{},
    license:{level:0, points:0}, daily:{day:0, done:{}},
  };
}

export function slotKey(slot){ return 'projetoMoto1Save_' + slot; }
export class GameState{
  constructor(slot='slot1'){
    this.slot = slot;
    this.key = slotKey(slot);
    this.s = defaultState();
  }
  load(){
    try{
      let raw = localStorage.getItem(this.key);
      if(!raw && this.slot==='slot1'){
        const legacy = localStorage.getItem(SAVE_KEY); // migra save antigo (pre-slots)
        if(legacy){ try{ localStorage.setItem(this.key, legacy); }catch(e){} raw = legacy; }
      }
      if(!raw) return false;
      const parsed = JSON.parse(raw);
      if(parsed && parsed.version===1){ this.s = Object.assign(defaultState(), parsed); return true; }
    }catch(e){ console.warn('save load', e); }
    return false;
  }
  save(){
    try{ this.s.pos = this._pos || this.s.pos; localStorage.setItem(this.key, JSON.stringify(this.s)); return true; }
    catch(e){ console.warn('save', e); return false; }
  }
  reset(){ localStorage.removeItem(this.key); this.s = defaultState(); }
  resetAllSlots(){
    for(const slot of ['slot1','slot2','slot3']) localStorage.removeItem(slotKey(slot));
    localStorage.removeItem(SAVE_KEY);
    localStorage.removeItem('projetoMoto1Slot');
    this.s = defaultState();
  }
  get money(){ return this.s.money; }
  total(){ return this.s.money + this.s.bank; }
  logTx(label, amount, account='Conta'){ this.s.transactions=this.s.transactions||[]; this.s.transactions.unshift({label, amount:Math.round(amount), account, day:this.s.day, time:this.clock()}); this.s.transactions=this.s.transactions.slice(0,80); }
  addMoney(v, app){ this.s.money += v; if(v>0) this.s.stats.earned += v; if(app) app.refreshHUD?.(); }
  spend(v,label='Compra'){ if(this.s.money < v) return false; this.s.money -= v; this.logTx(label,-v,'Conta'); const s=this.s; s.daily=s.daily||{day:s.day,done:{},progress:{}}; s.daily.progress=s.daily.progress||{}; s.daily.progress.spendToday=(s.daily.progress.spendToday||0)+v; return true; }
  addBank(v,label){ this.s.bank += v; if(label) this.logTx(label,v,'Poupança'); }
  xpGain(amount, notify){
    this.s.xp += amount;
    const need = this.levelNeed(this.s.level);
    if(this.s.xp >= need){
      this.s.xp -= need; this.s.level++;
      this.s.reputation = Math.min(100, this.s.reputation+5);
      notify?.(`LEVEL UP! Você chegou ao nível ${this.s.level}!`, 'gold');
      return true;
    }
    return false;
  }
  levelNeed(l){ return 200 + (l-1)*150; }
  addFine(label, amount){
    const f = {label, amount, day:this.s.day, time:this.clock()};
    this.s.fines.unshift(f); this.s.fines = this.s.fines.slice(0,40);
    this.s.stats.finesCount++;
    return f;
  }
  unpaidFines(){ return this.s.fines.filter(f=>!f.paid); }
  clock(){
    const t = Math.floor(this.s.timeMin)%1440;
    return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
  }
  unlock(id, nameFn){
    if(this.s.achievements[id]) return false;
    this.s.achievements[id]=true; nameFn?.(id); return true;
  }
}
export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const lerp=(a,b,t)=>a+(b-a)*t;
export const rand=(a,b)=>a+Math.random()*(b-a);
export const randi=(a,b)=>Math.floor(rand(a,b+1));
export const pick=arr=>arr[Math.floor(Math.random()*arr.length)];
