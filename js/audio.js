// PROJETO MOTO 1 — áudio procedural (motor, sirene, rádio, chuva, UI)
export class AudioEngine{
  constructor(){ this.ctx=null; this.master=null; this.engineOsc=null; this.engineGain=null; this.engineFilter=null;
    this.sirenOsc=null; this.sirenGain=null; this.rainGain=null; this.radioTimer=0; this.noteIdx=0; this.started=false; }
  init(volume=0.7){
    if(this.started) { if(this.master) this.master.gain.value=volume||0.7; return; }
    try{
      const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = volume; this.master.connect(this.ctx.destination);
      // motor
      this.engineOsc = this.ctx.createOscillator(); this.engineOsc.type='sawtooth'; this.engineOsc.frequency.value=40;
      const osc2 = this.ctx.createOscillator(); osc2.type='square'; osc2.frequency.value=20;
      this.engineFilter = this.ctx.createBiquadFilter(); this.engineFilter.type='lowpass'; this.engineFilter.frequency.value=400;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value=0;
      this.engineOsc.connect(this.engineFilter); osc2.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain); this.engineGain.connect(this.master);
      this.engineOsc.start(); osc2.start(); this._osc2=osc2;
      // sirene
      this.sirenOsc = this.ctx.createOscillator(); this.sirenOsc.type='triangle'; this.sirenOsc.frequency.value=800;
      this.sirenGain = this.ctx.createGain(); this.sirenGain.gain.value=0;
      const lfo=this.ctx.createOscillator(); lfo.frequency.value=0.7; const lg=this.ctx.createGain(); lg.gain.value=250;
      lfo.connect(lg); lg.connect(this.sirenOsc.frequency); lfo.start();
      this.sirenOsc.connect(this.sirenGain); this.sirenGain.connect(this.master); this.sirenOsc.start();
      // chuva (ruído branco filtrado)
      const len=this.ctx.sampleRate*2, buf=this.ctx.createBuffer(1,len,this.ctx.sampleRate), d=buf.getChannelData(0);
      for(let i=0;i<len;i++) d[i]=Math.random()*2-1;
      const src=this.ctx.createBufferSource(); src.buffer=buf; src.loop=true;
      const rf=this.ctx.createBiquadFilter(); rf.type='bandpass'; rf.frequency.value=1200;
      this.rainGain=this.ctx.createGain(); this.rainGain.gain.value=0;
      src.connect(rf); rf.connect(this.rainGain); this.rainGain.connect(this.master); src.start();
      this.started=true;
    }catch(e){ console.warn(e); }
  }
  setEngine(rpm01, on, load=0.5){
    if(!this.started) return;
    const t=this.ctx.currentTime;
    const f = 35 + rpm01*165 + load*15;
    this.engineOsc.frequency.setTargetAtTime(f,t,0.05);
    this._osc2.frequency.setTargetAtTime(f*0.5,t,0.05);
    this.engineFilter.frequency.setTargetAtTime(250+rpm01*900,t,0.1);
    this.engineGain.gain.setTargetAtTime(on? 0.05+rpm01*0.10 : 0, t, 0.08);
  }
  setSiren(on, vol=0.05){ if(this.started) this.sirenGain.gain.setTargetAtTime(on?vol:0, this.ctx.currentTime, 0.15); }
  setRain(on){ if(this.started) this.rainGain.gain.setTargetAtTime(on?0.05:0, this.ctx.currentTime, 0.4); }
  beep(freq=880, dur=0.08, type='sine', vol=0.12){
    if(!this.started) return;
    const o=this.ctx.createOscillator(), g=this.ctx.createGain();
    o.type=type; o.frequency.value=freq; g.gain.value=vol;
    g.gain.exponentialRampToValueAtTime(0.001,this.ctx.currentTime+dur);
    o.connect(g); g.connect(this.master); o.start(); o.stop(this.ctx.currentTime+dur);
  }
  click(){ this.beep(1200,0.05,'sine',0.08); }
  cash(){ this.beep(980,0.09,'triangle',0.14); setTimeout(()=>this.beep(1470,0.14,'triangle',0.12),90); }
  honk(){ this.beep(370,0.28,'square',0.10); this.beep(440,0.28,'square',0.08); }
  crash(){ this.beep(90,0.25,'sawtooth',0.25); }
  // rádio: sequenciador leve por estação
  updateRadio(dt, station, enabled, inVehicle){
    if(!this.started || !enabled || !inVehicle){ return; }
    this.radioTimer -= dt;
    if(this.radioTimer>0) return;
    const S = {
      pop:   {tempo:0.32, notes:[261,329,392,523,493,392,329,261,293,349,440,587,523,440,349,293], type:'triangle'},
      rock:  {tempo:0.22, notes:[110,110,165,110, 131,131,196,131, 98,98,147,98, 165,165,247,165], type:'sawtooth'},
      sertanejo:{tempo:0.38, notes:[392,440,523,440,392,329,392,440, 349,392,440,523,587,523,440,392], type:'triangle'},
      jazz:  {tempo:0.45, notes:[523,587,659,784,880,784,659,587,440,523,587,659,784,659,587,523], type:'sine'},
      noticias:{tempo:0.9, notes:[440,440,523,440,392,440,523,659,587,523,440,392], type:'sine'},
    }[station] || {};
    if(!S.notes) return;
    this.radioTimer = S.tempo;
    const f = S.notes[this.noteIdx % S.notes.length]; this.noteIdx++;
    this.beep(f, S.tempo*0.85, S.type, station==='rock'?0.045:0.06);
    if(this.noteIdx%4===0) this.beep(f/2, S.tempo*1.6, 'sine', 0.05);
  }
}
