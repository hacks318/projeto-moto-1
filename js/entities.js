// PROJETO MOTO 1 — veículos, trânsito (IA), pedestres e física arcade
import * as THREE from '../vendor/three.module.js';
import { VEHICLES, TRAFFIC_MODELS, TRAFFIC_COLORS, ROAD_XS, HIGHWAY } from './data.js';
import { makeVehicleMesh, makePerson, animatePerson } from './models.js';
import { clamp, rand, pick } from './state.js';

let vehSeq=0;
export function createVehicle(scene, model, opt={}){
  const spec = VEHICLES[model];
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
    radius: Math.max(spec.wid, spec.len*0.32),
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

// Física de direção usada por jogador e IA
export function drivePhysics(e, throttle, brake, steer, dt, opts={}){
  const spec=e.spec;
  const up=e.upgrades||{motor:0,freio:0,pneu:0};
  const topMs = (spec.top*(1+up.motor*0.08)) / 3.6;
  const gripMul = opts.wet? 0.62 : 1;
  const accel = spec.accel*(1+up.motor*0.12)*(1-(e.damage/140))*(throttle>0?1:0);
  if(throttle>0){
    e.speed += accel*throttle*dt * Math.max(0, 1 - Math.abs(e.speed)/topMs);
  } else if(throttle<0) { // ré
    e.speed += throttle*spec.accel*0.6*dt;
  }
  if(brake>0){
    const b = spec.brake*(1+up.freio*0.15)*gripMul;
    if(e.speed>0.3) e.speed -= b*brake*dt;
    else if(e.speed<-0.3) e.speed += b*brake*dt;
    else e.speed=0;
  }
  // arrasto + rolamento
  e.speed -= e.speed*0.35*dt*(spec.type==='truck'||spec.type==='ambulance'?0.5:1);
  if(Math.abs(e.speed)>topMs) e.speed = Math.sign(e.speed)*topMs;
  if(Math.abs(e.speed)<0.02 && throttle===0) e.speed=0;
  const going = e.speed;
  const steerMax = clamp(2.4/Math.max(1,Math.abs(going)*0.35),0.12,1.6) * (spec.type.startsWith('moto')||spec.model==='scooter'?1.25:1);
  const steerRate = 2.2*(1+up.pneu*0.1)*gripMul;
  e.steerVis = clamp(steer, -1,1);
  if(Math.abs(going)>0.15){
    e.heading += steer * steerMax * clamp(going/ (spec.len*1.4), -1.4, 1.4) * dt * steerRate*0.55 * Math.sign(going>=0?1:-1) * (going<0?-1:1) * (going<0?-1:1);
    // simplificação estável:
    e.heading = e.heading; // (acima já aplicado)
  }
  const f=forwardOf(e.heading);
  e.mesh.position.x += f.x*e.speed*dt;
  e.mesh.position.z += f.z*e.speed*dt;
  e.mesh.rotation.y = e.heading;
  // rodas + inclinação de moto
  const spin = e.speed*dt/0.35;
  e.mesh.userData.wheels?.forEach(w=>{ w.rotation.x += spin; });
  const isMoto = spec.type==='moto';
  if(isMoto) e.mesh.rotation.z = -e.steerVis*clamp(Math.abs(e.speed)/28,0,1)*0.38;
  else e.mesh.rotation.z = -e.steerVis*clamp(Math.abs(e.speed)/30,0,1)*0.045;
  e.mesh.rotation.x = clamp((spec.type==='truck'?0.01:0.02),0,1) * (throttle>0? -0.4*throttle : throttle*0.3) * clamp(Math.abs(e.speed)/20,0,1);
  if(e.speed!==0 && throttle===0 && brake===0 && opts.coastBrake!==false){
    // freio motor suave
  }
  // consumo
  if(opts.consumeFuel!==false && e.speed!==0){ e.fuel -= Math.abs(throttle)*spec.cons*dt*0.9; if(e.fuel<0)e.fuel=0; }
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
