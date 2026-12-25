// PROJETO MOTO 1 — modelos procedurais (motos, carros, caminhões, pessoas, prédios)
import * as THREE from '../vendor/three.module.js';

const matCache = new Map();
export function mat(color, opt={}){
  const key = color+'_'+JSON.stringify(opt);
  if(!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({color, roughness:opt.r??0.55, metalness:opt.m??0.35, emissive:opt.e||0x000000, emissiveIntensity:opt.ei||1}));
  return matCache.get(key);
}
function box(w,h,d,color,x=0,y=0,z=0,opt={}){
  const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d), opt.mat||mat(color,opt));
  m.position.set(x,y,z); m.castShadow=!opt.noShadow; m.receiveShadow=true; return m;
}
function cyl(rt,rb,h,color,x=0,y=0,z=0,rx=0,rz=0,seg=14){
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg), mat(color));
  m.position.set(x,y,z); m.rotation.set(rx,0,rz); m.castShadow=true; return m;
}
function wheel(r, w){
  const g = new THREE.Group();
  const tire = cyl(r,r,w,0x151515,0,0,0,0,Math.PI/2,20); tire.material=mat(0x151515,{r:0.9,m:0});
  const hub = cyl(r*0.45,r*0.45,w+0.02,0xbdbdbd,0,0,0,0,Math.PI/2,12);
  g.add(tire,hub); return g;
}

export function makeVehicleMesh(key, color){
  const g = new THREE.Group(); const wheels=[];
  const isMoto = key.startsWith('moto')||key==='scooter';
  const paint = mat(color,{r:0.3,m:0.65});
  const darkGlass = mat(0x10202e,{r:0.12,m:0.8});
  const chrome = mat(0xd7dde3,{r:0.15,m:0.9});
  // painel + volante (visiveis na camera de interior)
  function addDashboard(z, y){
    const dash = box(1.5,0.22,0.45,0x1c2126,0,y,z); dash.castShadow=false; g.add(dash);
    const screen = box(0.5,0.3,0.05,0x0d2f45,0.15,y+0.22,z-0.12,{e:0x1e88e5,ei:0.9}); screen.rotation.x=-0.25; screen.castShadow=false; g.add(screen);
    const gauge = box(0.55,0.12,0.04,0x111111,-0.38,y+0.16,z-0.1,{e:0xff7043,ei:0.7}); gauge.rotation.x=-0.25; gauge.castShadow=false; g.add(gauge);
    const wheelM = new THREE.Mesh(new THREE.TorusGeometry(0.21,0.035,8,20), mat(0x212121,{r:0.7,m:0.1}));
    wheelM.position.set(-0.38,y+0.05,z-0.42); wheelM.rotation.x=-0.45; wheelM.name='steeringWheel'; g.add(wheelM);
    const column = cyl(0.03,0.03,0.4,0x333333,-0.38,y-0.02,z-0.28,Math.PI/2.6,0); g.add(column);
  }
  if(key==='caminhao'){
    g.add(box(2.4,2.2,2.2,color,0,1.55,2.6,{mat:paint})); // cabine (frente +Z)
    g.add(box(2.25,0.9,0.15,0x10202e,0,2.0,3.72,{mat:darkGlass}));
    g.add(box(2.3,0.35,0.3,0x212121,0,0.75,3.8));
    addDashboard(3.15, 1.62);
    g.add(box(2.5,2.9,5.6,0xf5f5f5,0,1.95,-1.6)); // baú
    g.add(box(2.52,0.5,5.62,color,0,3.15,-1.6,{mat:paint}));
    [[-1.05,3.1],[1.05,3.1],[-1.05,-0.6],[1.05,-0.6],[-1.05,-2.4],[1.05,-2.4]].forEach(p=>{
      const w=wheel(0.52,0.35); w.position.set(p[0],0.52,p[1]); g.add(w); wheels.push(w);
    });
  } else if(isMoto){
    const sporty = key.includes('esportiva')||key.includes('corrida');
    const scooter = key==='scooter'; const trilha = key==='moto_trilha';
    // rodas
    const wf=wheel(scooter?0.28:0.33,0.09); wf.position.set(0,0.33,0.95); g.add(wf);
    const wb=wheel(scooter?0.26:0.33,0.11); wb.position.set(0,0.33,-0.85); g.add(wb); wheels.push(wf,wb);
    // corpo
    g.add(box(0.34,0.42,1.15,color,0,0.62,-0.1,{mat:paint}));
    g.add(box(0.3,0.18,0.65,0x212121,0,0.88,-0.42)); // banco
    if(scooter){
      g.add(box(0.22,0.55,0.4,color,0,0.85,0.62,{mat:paint}));
      g.add(box(0.3,0.08,0.5,0x212121,0,0.45,0.28));
    } else if(sporty){
      g.add(box(0.4,0.5,0.85,color,0,0.78,0.42,{mat:paint})); // carenagem
      const shield = box(0.36,0.5,0.08,0x10202e,0,1.02,0.72,{mat:darkGlass}); shield.rotation.x=-0.5; g.add(shield);
      g.add(box(0.42,0.12,0.5,color,0,0.62,-0.78,{mat:paint})); // rabeta
    } else {
      g.add(box(0.36,0.3,0.5,color,0,0.95,-0.75,{mat:paint})); // rabeta/top case base
      if(!trilha) g.add(box(0.55,0.4,0.55,color,0,1.05,-1.0,{mat:paint})); // baú delivery
      const shield = box(0.34,0.42,0.06,0x10202e,0,1.08,0.66,{mat:darkGlass}); shield.rotation.x=-0.35; g.add(shield);
    }
    // garfo + guidão + farol
    const fork = cyl(0.035,0.035,0.95,0xbdbdbd,0,0.78,0.88,0.35,0); g.add(fork);
    const bar = cyl(0.03,0.03,0.62,0x212121,0,1.18,0.62,0,Math.PI/2); g.add(bar);
    g.add(box(0.2,0.14,0.06,0xfff9c4,0,0.92,0.98,{e:0xffee88,ei:1.6}));
    g.add(box(0.16,0.1,0.05,0xc62828,0,0.72,-1.05,{e:0xff0000,ei:1.2}));
    // escapamento
    const ex = cyl(0.05,0.06,0.7,0x9e9e9e,0.22,0.42,-0.55,Math.PI/2,0); g.add(ex);
  } else {
    const pickup = key==='caminhonete'; const amb = key==='ambulancia'; const pol = key==='viatura';
    const L = pickup?5.1:(amb?5.2:4.5), sport = key==='carro_esporte';
    g.add(box(1.85,0.62,L,color,0,0.72,0,{mat:paint})); // carroceria
    g.add(box(1.7,0.18,0.25,0x212121,0,0.55,L/2+0.05)); // para-choque
    g.add(box(1.7,0.16,0.2,0x212121,0,0.55,-L/2-0.03));
    if(!pickup){
      const cabZ = sport?-0.2:0.1, cabH = sport?0.42:0.55, cabL = sport?2.0:2.3;
      g.add(box(1.66,cabH,cabL,color,0,1.28,cabZ,{mat:paint}));
      g.add(box(1.68,cabH*0.62,cabL*0.92,0x10202e,0,1.32,cabZ,{mat:darkGlass}));
      g.add(box(1.6,0.08,cabL*0.9,color,0,1.58,cabZ,{mat:paint}));
    } else {
      g.add(box(1.8,0.65,1.9,color,0,1.32,1.35,{mat:paint}));
      g.add(box(1.82,0.45,1.75,0x10202e,0,1.38,1.35,{mat:darkGlass}));
      g.add(box(1.85,0.5,2.3,0x333333,0,0.95,-1.35)); // caçamba
    }
    if(amb){
      g.add(box(2.0,1.5,2.6,0xffffff,0,1.55,-1.15));
      g.add(box(2.02,1.1,2.4,0xe53935,0,1.65,-1.15,{e:0x550000,ei:0.3}));
      g.add(box(0.7,0.7,0.05,0xffffff,0,1.0,L/2,{e:0xff0000,ei:0.5}));
      g.add(box(0.25,0.8,0.05,0xffffff,0,1.0,L/2,{e:0xff0000,ei:0.5}));
    }
    if(pol){
      g.add(box(1.87,0.22,L*0.96,0x1565c0,0,0.78,0,{mat:mat(0x1565c0,{r:0.3,m:0.6})}));
      g.add(box(1.2,0.16,0.32,0x212121,0,1.76,0.1));
      const lb = box(0.55,0.14,0.26,0xff1744,-0.3,1.85,0.1,{e:0xff1744,ei:2}); lb.name='lightbarR';
      const lb2 = box(0.55,0.14,0.26,0x2979ff,0.3,1.85,0.1,{e:0x2979ff,ei:2}); lb2.name='lightbarB';
      g.add(lb,lb2);
    }
    addDashboard(pickup?1.98:(sport?0.52:0.98), pickup?1.38:1.3);
    if(sport){
      g.add(box(1.95,0.1,0.5,0x212121,0,1.12,-L/2-0.1)); // aerofólio
      g.add(box(0.08,0.25,0.3,0x212121,-0.7,0.98,-L/2-0.05)); g.add(box(0.08,0.25,0.3,0x212121,0.7,0.98,-L/2-0.05));
    }
    g.add(box(0.42,0.16,0.06,0xfff9c4,-0.62,0.82,L/2,{e:0xffee88,ei:1.8}));
    g.add(box(0.42,0.16,0.06,0xfff9c4,0.62,0.82,L/2,{e:0xffee88,ei:1.8}));
    g.add(box(0.42,0.15,0.06,0xc62828,-0.62,0.82,-L/2,{e:0xff0000,ei:1.4}));
    g.add(box(0.42,0.15,0.06,0xc62828,0.62,0.82,-L/2,{e:0xff0000,ei:1.4}));
    // retrovisores
    g.add(box(0.08,0.12,0.04,0x212121,-0.98,1.3,1.35)); g.add(box(0.08,0.12,0.04,0x212121,0.98,1.3,1.35));
    const wy = sport?0.36:0.38, wx = pickup?0.92:0.88;
    const wzf = pickup?1.65:(amb?1.7:1.45), wzb = pickup?-1.7:(amb?-1.8:-1.5);
    [[-wx,wzf],[wx,wzf],[-wx,wzb],[wx,wzb]].forEach(p=>{ const w=wheel(wy,0.26); w.position.set(p[0],wy,p[1]); g.add(w); wheels.push(w); });
  }
  g.userData.wheels = wheels;
  if(color!==undefined && key.startsWith('carro')||key==='caminhonete'){ /* paint parts added via paint material */ }
  return g;
}

export function makePerson(opt={}){
  const g = new THREE.Group();
  const skin = opt.skin||0xf2c79b, shirt = opt.shirt||0x2196f3, pants = opt.pants||0x263238, shoes = opt.shoes||0xffffff;
  const legL = box(0.16,0.72,0.18,pants,-0.11,0.36,0); const legR = box(0.16,0.72,0.18,pants,0.11,0.36,0);
  legL.geometry.translate(0,-0.28,0); legL.position.y=0.72; legR.geometry.translate(0,-0.28,0); legR.position.y=0.72;
  const torso = box(0.44,0.62,0.24,shirt,0,1.12,0);
  const armL = box(0.11,0.58,0.13,shirt,-0.29,1.12,0); armL.geometry.translate(0,-0.2,0); armL.position.y=1.34;
  const armR = box(0.11,0.58,0.13,shirt,0.29,1.12,0); armR.geometry.translate(0,-0.2,0); armR.position.y=1.34;
  const head = box(0.3,0.32,0.3,skin,0,1.62,0);
  const hair = box(0.32,0.12,0.32,opt.hair||0x3e2723,0,1.82,0);
  const shoeL = box(0.17,0.09,0.3,shoes,-0.11,0.05,0.03); const shoeR = box(0.17,0.09,0.3,shoes,0.11,0.05,0.03);
  g.add(legL,legR,torso,armL,armR,head,hair,shoeL,shoeR);
  let helmet=null;
  if(opt.helmet){
    helmet = new THREE.Group();
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.24,16,12,0,Math.PI*2,0,Math.PI*0.62), mat(opt.helmet,{r:0.25,m:0.6}));
    dome.position.y=0.08; dome.castShadow=true;
    const visor = box(0.34,0.1,0.05,0x10202e,0,0.06,0.2,{mat:mat(0x10202e,{r:0.1,m:0.8})});
    helmet.add(dome,visor); helmet.position.set(0,1.68,0); g.add(helmet);
  }
  g.userData={legL,legR,armL,armR,helmet,head,torso};
  return g;
}

export function animatePerson(mesh, t, speed01=0.5, riding=false){
  const u=mesh.userData; if(!u.legL) return;
  if(riding){
    u.legL.rotation.x=-1.25; u.legR.rotation.x=-1.25;
    u.armL.rotation.x=-0.85; u.armR.rotation.x=-0.85;
    return;
  }
  const sw = Math.sin(t*9)*0.65*speed01;
  u.legL.rotation.x=sw; u.legR.rotation.x=-sw;
  u.armL.rotation.x=-sw*0.8; u.armR.rotation.x=sw*0.8;
}
