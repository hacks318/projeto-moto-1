// PROJETO MOTO 1 — veículos, trânsito (IA), pedestres e física arcade
import * as THREE from '../vendor/three.module.js';
import { VEHICLES, TRAFFIC_MODELS, TRAFFIC_COLORS, ROAD_XS, HIGHWAY, WATER_ZONES, vehicleTelemetry } from './data.js';
import { makeVehicleMesh, makePerson, animatePerson } from './models.js';
import { clamp, rand, pick } from './state.js';

let vehSeq=0;
export function createVehicle(scene, model, opt={}){
  const spec = VEHICLES[model];
  const telemetria = vehicleTelemetry(spec);
  const color = opt.color ?? pick(TRAFFIC_COLORS);
  const mesh = makeVehicleMesh(model, color);
  mesh.position.set(opt.x||0, 0, opt.z||0);
  mesh.rotation.y = opt.heading||0;
  scene.add(mesh);
  const ent = {
    id: opt.id || ('veh'+(++vehSeq)), model, spec, mesh, color,
    heading: opt.heading||0, speed: opt.speed||0, steerVis:0,
    fuel: opt.fuel ?? spec.tank, damage: opt.damage||0,
    owned: !!opt.owned, driver: opt.driver||'parked', plate: opt.plate || ('ABC-'+String(1000+vehSeq)),
    upgrades: opt.upgrades || {motor:0,freio:0,pneu:0},
    // --- fisica secao 5: vetor de velocidade, marchas, mecanica ---
    vel:null, gear:1, rpm:0.25, shiftTimer:0, oil:opt.oil ?? 100, brakeWear:opt.brakeWear ?? 100,
    tireFlat:!!opt.tireFlat, pitchVis:0, rollVis:0, leanVis:0, wheelie:0, stoppie:0, slip:0,
    exhaustLvl:opt.exhaustLvl||0, suspLvl:opt.suspLvl||0, neon:opt.neon||0, decal:opt.decal||0, dirt:opt.dirt||0, rimColor:opt.rimColor||0, kmAccum:opt.km||0,
    fallen:0, fallSide:1, fallPitch:0, instability:0, _lx:undefined, _lz:undefined, _physT:0, _fallHurt:false,
    radius: Math.max(spec.wid, spec.len*0.32),
    weightKg: telemetria.weight, suspBase: telemetria.susp, suspVis:0, suspVel:0, _baseY:0, _suspY:0,
    ai: opt.ai || {},
    honkCd: rand(4,20),
  };
  return ent;
}
export function vehPos(e){ return e.mesh.position; }
export function forwardOf(h){ return {x:Math.sin(h), z:Math.cos(h)}; }
export function angleLerp(a,b,t){
  let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return a+d*t;
}
export function angleDiff(a,b){ let d=(b-a)%(Math.PI*2); if(d>Math.PI)d-=Math.PI*2; if(d<-Math.PI)d+=Math.PI*2; return d; }

// ---------- Fisica secao 5: marchas, embreagem, RPM, tracao, inercia/derrapagem ----------
// Usada por jogador e IA. opts: {wet, handbrake, frontBrake (0..1), wheelie(bool),
//   clutch(bool), shift(+1/-1), gearMode('auto'|'manual'), tractionControl(bool), consumeFuel}
const GEAR_RATIOS = [0.18, 0.32, 0.47, 0.63, 0.80, 1.0];
export function gearLabel(e){ return e.gear<0 ? 'R' : (e.gear===0 ? 'N' : String(e.gear)); }
export function knockFall(e, side=1, pitch=0){
  if(!e || e.fallen>0) return;
  e.fallen = 1.5; e.fallSide = side>=0?1:-1; e.fallPitch = pitch;
  e.wheelie = 0; e.stoppie = 0; e.instability = 0; e._fallHurt = true;
}

export function drivePhysics(e, throttle, brake, steer, dt, opts={}){
  const spec = e.spec;
  const up = e.upgrades || {motor:0, freio:0, pneu:0};
  const isMoto = spec.type==='moto';
  const topMs = (spec.top*(1+up.motor*0.08)) / 3.6;
  const wet = !!opts.wet;
  e._physT = (e._physT||0) + dt;

  // vetor de velocidade (inercia): inicializa / ressincroniza apos teleporte
  if(!e.vel) e.vel = {x:0, z:0};
  const inWater = (WATER_ZONES||[]).some(zn=>e.mesh.position.x>=zn.x1 && e.mesh.position.x<=zn.x2 && e.mesh.position.z>=zn.z1 && e.mesh.position.z<=zn.z2);
  e.inWater = inWater;
  const fC0 = forwardOf(e.heading);
  if(e._lx === undefined || Math.hypot(e.mesh.position.x-e._lx, e.mesh.position.z-e._lz) > 14){
    e.vel = {x:fC0.x*(e.speed||0), z:fC0.z*(e.speed||0)};
  }

  // --- queda: desliza ate parar, moto tomba ---
  if(e.fallen > 0){
    e.fallen -= dt;
    const k = Math.exp(-2.8*dt); e.vel.x *= k; e.vel.z *= k;
    e.mesh.position.x += e.vel.x*dt; e.mesh.position.z += e.vel.z*dt;
    e.mesh.rotation.y = e.heading;
    e.mesh.rotation.z += ((e.fallSide*1.42) - e.mesh.rotation.z) * Math.min(1, dt*9);
    e.mesh.rotation.x += ((e.fallPitch||0) - e.mesh.rotation.x) * Math.min(1, dt*9);
    e.mesh.userData.wheels?.forEach(w=>{ w.rotation.x += e.vel.x*dt*0.1; });
    const f2 = forwardOf(e.heading);
    e.speed = e.vel.x*f2.x + e.vel.z*f2.z;
    e._lx = e.mesh.position.x; e._lz = e.mesh.position.z;
    if(e.fallen <= 0){ e.fallen = 0; e.wheelie = 0; e.stoppie = 0; }
    return e;
  }

  // decompoe a velocidade no referencial do veiculo
  let f = forwardOf(e.heading);
  let r = {x:Math.cos(e.heading), z:-Math.sin(e.heading)};
  let vf = e.vel.x*f.x + e.vel.z*f.z;   // longitudinal
  let vr = e.vel.x*r.x + e.vel.z*r.z;   // lateral (derrapagem)

  // --- marchas / embreagem ---
  if(e.gear === undefined) e.gear = 1;
  const manual = opts.gearMode === 'manual';
  e.shiftTimer = Math.max(0, (e.shiftTimer||0) - dt);
  if(opts.shift){
    const ng = clamp(e.gear + opts.shift, -1, GEAR_RATIOS.length);
    if(ng !== e.gear){ e.gear = ng; e.shiftTimer = 0.22; }
  }
  let gearTop = e.gear > 0 ? topMs*GEAR_RATIOS[e.gear-1] : 9;
  if(!manual && e.gear > 0){
    if(vf > gearTop*0.94 && e.gear < GEAR_RATIOS.length){
      e.gear++; e.shiftTimer = Math.max(e.shiftTimer, 0.25); gearTop = topMs*GEAR_RATIOS[e.gear-1];
    } else if(throttle >= 0 && vf < gearTop*0.34 && e.gear > 1){
      e.gear--; e.shiftTimer = Math.max(e.shiftTimer, 0.2); gearTop = topMs*GEAR_RATIOS[e.gear-1];
    }
  }
  const clutchOn = !!opts.clutch || e.shiftTimer > 0;
  e.clutchOn = clutchOn;

  // --- giro (RPM) ---
  let rpmTarget;
  if(e.gear <= 0) rpmTarget = 0.22 + Math.abs(throttle)*0.6;
  else {
    const frac = clamp(vf/Math.max(1, gearTop), 0, 1.15);
    rpmTarget = clutchOn ? 0.2 + 0.8*Math.max(0, throttle) : 0.3 + 0.78*frac;
  }
  e.rpm = clamp((e.rpm||0.25) + (rpmTarget-(e.rpm||0.25))*Math.min(1, dt*8), 0.12, 1.08);

  // --- forca do motor ---
  const dmgMul = clamp(1 - e.damage/240, 0.4, 1);
  const oilMul = ((e.oil ?? 100) < 25) ? 0.78 : 1;
  const wheelspin = throttle > 0.65 && e.gear >= 1 && e.gear <= 2 && vf < gearTop*0.55;
  e.wheelspin = wheelspin;
  let engForce = 0;
  if((spec.noFuel || e.fuel > 0) && !clutchOn){
    if(throttle > 0){
      const curve = 0.55 + 0.65*Math.sin(Math.PI*clamp(e.rpm, 0.05, 1));
      engForce = spec.accel*(1+up.motor*0.12)*(1+(e.exhaustLvl||0)*0.04)*dmgMul*oilMul*curve*throttle;
      if(wheelspin && opts.tractionControl !== false){ engForce *= 0.45; e.rpm = Math.min(e.rpm, 0.85); }
      else if(wheelspin){ e.rpm = Math.min(1.06, e.rpm + dt*1.6); }
      engForce *= Math.max(0.12, 1 - Math.max(0, vf)/Math.max(1, topMs)*0.75); // taper pela vel. maxima geral
      if(manual && vf >= gearTop) engForce = 0; // limitador
    } else if(throttle < 0){
      if(vf > 0.4) engForce = -spec.brake*(1+up.freio*0.15)*0.9*Math.abs(throttle); // freando com a re
      else { e.gear = -1; engForce = -spec.accel*0.55*Math.abs(throttle)*Math.max(0, 1-Math.abs(vf)/9); }
    }
  }
  vf += engForce*dt;

  // --- freios (dianteiro/traseiro) + desgaste ---
  const brakeWearMul = 0.55 + 0.45*clamp(e.brakeWear ?? 100, 0, 100)/100;
  const brakeBase = spec.brake*(1+up.freio*0.15)*(wet?0.8:1)*brakeWearMul;
  let brakeForce = brakeBase*clamp(brake, 0, 1.5);
  if(isMoto && opts.frontBrake) brakeForce += brakeBase*1.3*clamp(opts.frontBrake,0,1.5); // freio dianteiro e o freio forte da moto
  if(opts.handbrake) brakeForce += brakeBase*0.55;
  if(brakeForce > 0){
    const dec = brakeForce*dt;
    vf -= Math.sign(vf)*Math.min(Math.abs(vf), dec);
    if(Math.abs(vf) > 0.5) e.brakeWear = clamp((e.brakeWear ?? 100) - Math.abs(vf)*dt*0.045*clamp(brake,0,1.5), 0, 100);
  }

  // arrasto + freio-motor (embreagem engatada, sem acelerador)
  vf -= vf*0.3*dt;
  if(throttle <= 0 && !clutchOn && vf > 0.3) vf -= Math.min(vf-0.3, 2.4*dt);
  if(Math.abs(vf) < 0.03 && throttle === 0 && brake === 0) vf = 0;
  // teto por marcha
  if(e.gear > 0) vf = Math.min(vf, gearTop*1.03); else vf = Math.max(vf, -9.5);
  vf = clamp(vf, -topMs, topMs);
  // agua: barco so anda na agua; jet ski anda devagar na terra
  if(spec.waterOnly && !inWater){ vf *= Math.exp(-5*dt); vf = clamp(vf, -1.5, 1.5); }
  else if(spec.amphibious && !inWater){ vf = clamp(vf, -6, 6); }

  // --- direcao (guinada) ---
  e.steerVis = clamp(steer, -1, 1);
  const speedAbs = Math.abs(vf);
  const authority = clamp(speedAbs/6, 0, 1.15);
  let yaw = steer * (isMoto?2.05:1.55) * authority / (1+speedAbs*0.09);
  if(opts.handbrake) yaw *= 1.5;
  if(wet) yaw *= 0.9;
  if(e.tireFlat && speedAbs > 3) yaw += Math.sin(e._physT*9)*0.05*Math.min(1, speedAbs/18); // puxa p/ o lado furado
  if(speedAbs > 0.2) e.heading += yaw*dt*(vf >= 0 ? 1 : -1) * (e.tireFlat?0.9:1);
  e.heading = angleNorm(e.heading);

  // --- grip lateral / derrapagem ---
  let grip = spec.grip*(1+up.pneu*0.12)*(1+(e.suspLvl||0)*0.08)*(wet?0.62:1)*(e.tireFlat?0.5:1)*(inWater?0.35:1)*Math.max(0.7, 1-Math.max(0,(e.dirt||0)-50)*0.002);
  if(opts.handbrake) grip *= 0.3;
  if(wheelspin && opts.tractionControl === false) grip *= 0.72;
  vr *= Math.exp(-grip*dt);
  e.slip = vr;

  // recompoe no referencial anterior ao giro (inercia) e move
  e.vel.x = f.x*vf + r.x*vr;
  e.vel.z = f.z*vf + r.z*vr;
  e.mesh.position.x += e.vel.x*dt;
  e.mesh.position.z += e.vel.z*dt;
  e.speed = vf;

  // --- consumo, oleo e desgaste do motor ---
  if(opts.consumeFuel !== false && !spec.noFuel){
    const load = Math.abs(throttle)*(clutchOn?0.5:1);
    e.fuel = clamp(e.fuel - load*spec.cons*(0.35+(e.rpm||0.3))*dt*1.5, 0, spec.tank);
  }
  e.oil = clamp((e.oil ?? 100) - dt*(0.008 + Math.abs(throttle)*(e.rpm||0.3)*0.022)*(spec.type==='truck'?1.5:1), 0, 100);
  e.dirt = clamp((e.dirt||0) + Math.abs(vf)*dt*0.005*(wet?2.2:1), 0, 100); // poeira/chuva sujam o veiculo
  if(e.oil <= 0) e.damage = clamp(e.damage + dt*1.4, 0, 100);

  // --- visual: inclinacao, empinada, stoppie, suspensao ---
  const latG = clamp(Math.abs(yaw)*Math.abs(vf)/9.8, 0, 1.4);
  e.leanVis = (e.leanVis||0) + ((isMoto? clamp(-steer*clamp(speedAbs/30,0,1)*0.6,-0.9,0.9) : clamp(-steer*speedAbs*0.004,-0.12,0.12)) - (e.leanVis||0))*Math.min(1, dt*8);
  if(isMoto){
    if(opts.wheelie && throttle > 0.4 && vf > 2 && vf < 26 && e.gear >= 1 && e.gear <= 3 && !clutchOn)
      e.wheelie = clamp(e.wheelie + dt*0.95, 0, 0.85);
    else e.wheelie = clamp(e.wheelie - dt*1.9, 0, 0.85);
    if(opts.frontBrake > 0.4 && vf > 10) e.stoppie = clamp(e.stoppie + dt*1.5, 0, 0.8);
    else e.stoppie = clamp(e.stoppie - dt*2.2, 0, 0.8);
    let inst = 0;
    if(e.wheelie > 0.55) inst += (e.wheelie-0.55)*2.4;
    if(e.stoppie > 0.45) inst += (e.stoppie-0.45)*2.6;
    if(latG > 0.95) inst += (latG-0.95)*1.8;
    if(e.tireFlat && speedAbs > 14) inst += 0.3;
    e.instability = clamp((e.instability||0) + (inst > 0 ? inst*dt : -dt*1.6), 0, 1.2);
    if(e.instability >= 1){
      const side = latG > 0.8 ? (steer>=0?1:-1) : (steer>=0?1:-1);
      knockFall(e, side, e.wheelie > e.stoppie ? -0.9 : (e.stoppie > 0.3 ? 0.9 : 0));
    }
  } else { e.wheelie = 0; e.stoppie = 0; }

  e.mesh.rotation.y = e.heading;
  const spin = vf*dt/0.35;
  if(e.glbWheels?.length){ const ax=e.wheelAxis||'x'; e.glbWheels.forEach(w=>{ w.rotation[ax] += spin; }); }
  else e.mesh.userData.wheels?.forEach(w=>{ w.rotation.x += spin; });
  // suspensão: mergulho na aceleração/frenagem amortecido pelo nível instalado; peso muda a resposta
  const suspLvl = e.suspLvl||0;
  const weightMul = clamp(420/Math.max(80,(e.weightKg||420)), 0.55, 1.7);
  const suspTarget = clamp((brakeForce>0? brakeForce*0.012 : -engForce*0.010) * (1+suspLvl*0.45) * weightMul, -0.16, 0.20);
  const suspStiff = (5.5+suspLvl*3.5)*(e.suspBase||0.7);
  e.suspVel = ((e.suspVel||0) + ((suspTarget-(e.suspVis||0))*suspStiff - (e.suspVel||0)*7)*dt);
  e.suspVis = clamp((e.suspVis||0)+e.suspVel*dt, -0.22, 0.26);
  const pitchSquat = clamp((e.suspVis||0) + clamp(-engForce*0.004, -0.07, 0.09)*0.35, -0.16, 0.20);
  if(!isMoto){
    if(Math.abs((e.mesh.position.y||0)-(e._baseY||0))>0.8) e._baseY = Math.max(0, e.mesh.position.y||0);
    e.mesh.position.y = Math.max(0, (e._baseY||0) - Math.abs(e.suspVis||0)*0.10);
  } else {
    e.mesh.position.y = Math.max(0, e.mesh.position.y||0);
  }
  if(isMoto){
    e.mesh.rotation.z = -e.leanVis;
    e.mesh.rotation.x = -e.wheelie + e.stoppie + pitchSquat*0.5;
  } else {
    e.mesh.rotation.z = -e.leanVis;
    e.mesh.rotation.x = pitchSquat + (opts.handbrake?0:0);
  }
  e.pitchVis = e.mesh.rotation.x;
  const swheel = e.mesh.getObjectByName('steeringWheel');
  if(swheel) swheel.rotation.z = -e.steerVis*1.3;
  e._lx = e.mesh.position.x; e._lz = e.mesh.position.z;
  return e;
}

// ---------- Tráfego ----------
const DIRS=[0,Math.PI/2,Math.PI,-Math.PI/2]; // +Z,+X,-Z,-X
function laneOffset(h){ return 4.6; }
function nextRoadCoord(v, dirSign){
  const sorted=ROAD_XS;
  if(dirSign>0){ const n=sorted.find(r=>r>v+6); return n===undefined? 560:n; }
  const prev=[...sorted].reverse().find(r=>r<v-6); return prev===undefined? -560:prev;
}
export class TrafficSystem{
  constructor(scene, world){ this.scene=scene; this.world=world; this.vehicles=[]; }
  spawnInitial(count){
    for(let i=0;i<count;i++){
      const onHwy = i%3===0;
      let x,z,h,e;
      if(onHwy){
        const side=i%4; h=[Math.PI/2,Math.PI,-Math.PI/2,0][side]; // tangencial
        const along=rand(-500,500), off=HIGHWAY-6;
        if(side===0){x=off;z=along;} else if(side===1){x=along;z=off;} else if(side===2){x=-off;z=along;} else {x=along;z=-off;}
        const model=pick(['caminhao','carro_popular','carro_esporte','caminhonete','carro_sedan']);
        e=createVehicle(this.scene, model, {x,z,heading:h,driver:'traffic', ai:{highway:true, cruise:rand(23,30), ringDir: h}});
      } else {
        const vertical=Math.random()>0.5;
        const line=pick(ROAD_XS); const along=rand(-520,520); const dir=pick(DIRS);
        x=vertical? line : along; z=vertical? along: line; h=dir;
        e=createVehicle(this.scene, pick(TRAFFIC_MODELS), {x,z,heading:h,driver:'traffic', ai:{cruise:rand(10,15)}});
        this.snapToLane(e);
      }
      this.vehicles.push(e);
    }
  }
  addVehicle(e){ this.vehicles.push(e); }
  removeVehicle(e){ this.scene.remove(e.mesh); this.vehicles=this.vehicles.filter(v=>v!==e); }
  snapToLane(e){
    const f=forwardOf(e.heading); const r={x:Math.cos(e.heading), z:-Math.sin(e.heading)};
    const alongZ = Math.abs(f.z)>Math.abs(f.x);
    if(alongZ){ const line=ROAD_XS.reduce((a,b)=>Math.abs(b-e.mesh.position.x)<Math.abs(a-e.mesh.position.x)?b:a); e.mesh.position.x=line + r.x*laneOffset(e.heading); }
    else { const line=ROAD_XS.reduce((a,b)=>Math.abs(b-e.mesh.position.z)<Math.abs(a-e.mesh.position.z)?b:a); e.mesh.position.z=line + r.z*laneOffset(e.heading); }
  }
  nearestAheadIntersection(e){
    const p=e.mesh.position, f=forwardOf(e.heading);
    if(Math.abs(f.z)>Math.abs(f.x)){ return {x:p.x, z: nextRoadCoord(p.z, Math.sign(f.z)||1), vertical:true}; }
    return {x: nextRoadCoord(p.x, Math.sign(f.x)||1), z:p.z, vertical:false};
  }
  update(dt, ctx){
    const {playerEnt, playerPos, tSec, onNearMiss} = ctx;
    for(const e of this.vehicles){
      if(e.driver!=='traffic' || e===playerEnt) continue;
      if(e.fuel<=0){ e.speed=0; continue; }
      const p=e.mesh.position;
      // ---- obstáculo à frente?
      let brake=0, throttle=1;
      const f=forwardOf(e.heading);
      const checkPoint=(q,rad)=>{
        const rel={x:q.x-p.x,z:q.z-p.z}; const ahead=rel.x*f.x+rel.z*f.z; const side=Math.abs(-rel.x*f.z+rel.z*f.x);
        return ahead>0 && ahead<rad && side<3.2;
      };
      let blocked=false;
      if(playerPos && checkPoint(playerPos,13)) blocked=true;
      for(const o of this.vehicles){ if(o!==e && checkPoint(o.mesh.position,12)) { blocked=true; break; } }
      if(ctx.peds) for(const ped of ctx.peds){ if(checkPoint(ped.mesh.position,9)){ blocked=true; break; } }
      if(blocked){ throttle=0; brake=1; }
      // ---- semáforo
      const inter=this.nearestAheadIntersection(e);
      const distToInter = Math.hypot(inter.x-p.x, inter.z-p.z);
      const axisVertical = Math.abs(f.z)>Math.abs(f.x);
      const light = this.world.lightState(axisVertical?'ns':'ew', tSec);
      if(distToInter<30 && distToInter>9 && (light==='red'||light==='yellow')){
        // só para se ainda der para frear antes da linha
        if(e.speed>2){ throttle=0.2; brake=Math.max(brake, clamp((e.speed-1)/8,0.25,1)); }
        else { throttle=0; brake=1; }
      }
      // ---- destino / curvas
      let waypoint;
      if(e.ai.highway){
        // segue o anel: mira o canto seguinte no sentido da marcha
        const corners=[[-HIGHWAY,-HIGHWAY],[HIGHWAY,-HIGHWAY],[HIGHWAY,HIGHWAY],[-HIGHWAY,HIGHWAY]];
        // sentido por heading predominante
        let target=null,bd=1e18;
        corners.forEach(c=>{ const d=Math.hypot(c[0]-p.x,c[1]-p.z); const relx=c[0]-p.x,relz=c[1]-p.z; const ahead=relx*f.x+relz*f.z; if(ahead>5&&d<bd){bd=d;target=c;} });
        if(!target) target=[p.x+f.x*200,p.z+f.z*200];
        const r={x:Math.cos(e.heading),z:-Math.sin(e.heading)};
        waypoint={x:target[0]+r.x*6, z:target[1]+r.z*6};
        // clamp ao anel
        waypoint.x=clamp(waypoint.x,-HIGHWAY-9,HIGHWAY+9); waypoint.z=clamp(waypoint.z,-HIGHWAY-9,HIGHWAY+9);
      } else {
        waypoint={x:inter.x, z:inter.z};
        // na interseção, decide curva guardando o novo alvo
        e.ai.turnCd=(e.ai.turnCd||0)-dt;
        if(distToInter<13 && Math.abs(e.speed)<16){
          if((e.ai.turnCd||0)<=0){
            const vertical=Math.abs(f.z)>Math.abs(f.x);
            const cur = e.heading;
            const opts=[];
            opts.push(cur,cur,cur); // peso reto
            const left = cur+Math.PI/2, right=cur-Math.PI/2;
            opts.push(angleNorm(left), angleNorm(right));
            // reutiliza heading atual ou novo (normalizado)
            const h = opts[Math.floor(Math.random()*opts.length)];
            e.heading = angleNorm(h);
            e.ai.turnCd=3.5;
            this.snapToLane(e);
          }
        }
      }
      // steering para waypoint
      const desired=Math.atan2(waypoint.x-p.x, waypoint.z-p.z);
      const diff=angleDiff(e.heading, desired);
      const steer=clamp(diff*1.6,-1,1);
      const limit = e.ai.highway? e.ai.cruise : Math.min(e.ai.cruise||13, 15);
      const curveSlow = Math.abs(diff)>0.6? 0.55:1;
      if(e.speed > limit*curveSlow){ throttle=Math.min(throttle,0.25); brake=Math.max(brake,0.25); }
      if(Math.abs(diff)>1.9) { throttle=0.4; } // manobra em U
      drivePhysics(e, throttle*(e.speed<limit?1:0.3), brake, steer, dt, {wet:ctx.wet});
      // mantém no mundo
      p.x=clamp(p.x,-600,600); p.z=clamp(p.z,-600,600);
      // buzina ocasional
      e.honkCd-=dt; if(blocked && e.honkCd<0){ e.honkCd=rand(5,18); ctx.onHonk?.(e); }
    }
  }
}
export function angleNorm(a){ let x=a%(Math.PI*2); if(x>Math.PI)x-=Math.PI*2; if(x<-Math.PI)x+=Math.PI*2; return x; }

// ---------- Pedestres ----------
export class PedSystem{
  constructor(scene){ this.scene=scene; this.peds=[]; }
  spawnInitial(count){
    const skins=[0xf2c79b,0xc68863,0x8d5524,0xe0ac69];
    const shirts=[0x2196f3,0xe91e63,0xff9800,0x4caf50,0x9c27b0,0xffeb3b,0x00bcd4,0xf44336];
    const pants=[0x263238,0x3e2723,0x1a237e,0x37474f,0x616161];
    for(let i=0;i<count;i++){
      const bx=pick(ROAD_XS)+rand(-40,40), bz=pick(ROAD_XS)+rand(-40,40);
      const mesh=makePerson({skin:pick(skins),shirt:pick(shirts),pants:pick(pants),shoes:0xffffff,hair:pick([0x3e2723,0x212121,0x795548,0xd7ccc8])});
      const e={mesh, pos:mesh.position, heading:rand(0,Math.PI*2), speed:0, walkPhase:rand(0,10), state:'walk', fleeT:0, home:{x:bx,z:bz}, target:null, name:pick(['Maria','João','Ana','Carlos','Fernanda','Paulo','Juliana','Pedro','Camila','Rafael'])};
      mesh.position.set(bx,0,bz); this.scene.add(mesh); this.peds.push(e);
      this.assignTarget(e);
    }
  }
  assignTarget(e){
    // anda por calçadas: mira cruzamento próximo com offset de calçada
    const ix=ROAD_XS.reduce((a,b)=>Math.abs(b-e.pos.x)<Math.abs(a-e.pos.x)?b:a);
    const iz=ROAD_XS.reduce((a,b)=>Math.abs(b-e.pos.z)<Math.abs(a-e.pos.z)?b:a);
    const cornerX=ix+(Math.random()>0.5?-12:12)+(Math.random()-0.5)*8;
    const cornerZ=iz+(Math.random()>0.5?-12:12)+(Math.random()-0.5)*8;
    e.target={x:cornerX,z:cornerZ};
  }
  scare(pos, radius=18){
    this.peds.forEach(p=>{
      const d=Math.hypot(p.pos.x-pos.x,p.pos.z-pos.z);
      if(d<radius){ p.state='flee'; p.fleeT=rand(1.5,3.5); p.fleeFrom={x:pos.x,z:pos.z}; }
    });
  }
  update(dt, ctx){
    const t=ctx.time;
    for(const p of this.peds){
      let sp=0;
      if(p.state==='flee'){
        p.fleeT-=dt;
        const from=p.fleeFrom||ctx.playerPos||{x:0,z:0};
        p.heading=Math.atan2(p.pos.x-from.x, p.pos.z-from.z)+rand(-0.02,0.02);
        sp=4.6; if(p.fleeT<=0){ p.state='walk'; this.assignTarget(p); }
      } else if(p.state==='walk'){
        if(!p.target) this.assignTarget(p);
        const dx=p.target.x-p.pos.x, dz=p.target.z-p.pos.z, d=Math.hypot(dx,dz);
        if(d<2.2){ this.assignTarget(p); }
        else { p.heading=angleLerp(p.heading, Math.atan2(dx,dz), clamp(dt*4,0,1)); sp=1.5; }
        // foge de carro rápido perto
        if(ctx.dangerPos && ctx.dangerSpeed>7){
          const d2=Math.hypot(p.pos.x-ctx.dangerPos.x,p.pos.z-ctx.dangerPos.z);
          if(d2<10){ p.state='flee'; p.fleeT=2; p.fleeFrom={x:ctx.dangerPos.x,z:ctx.dangerPos.z}; }
        }
      }
      p.walkPhase += dt*(sp>0?1:0)* (sp>3?1.6:1);
      p.pos.x += Math.sin(p.heading)*sp*dt;
      p.pos.z += Math.cos(p.heading)*sp*dt;
      p.pos.x=clamp(p.pos.x,-595,595); p.pos.z=clamp(p.pos.z,-595,595);
      p.mesh.rotation.y=p.heading;
      animatePerson(p.mesh, p.walkPhase, sp>0? clamp(sp/2,0.3,1.4):0);
    }
  }
}
