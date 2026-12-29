// PROJETO MOTO 1 — construção do mundo aberto 3D
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/addons/loaders/GLTFLoader.js';
import { ROAD_XS, HIGHWAY, POIS, WORLD } from './data.js';
import { clamp } from './state.js';

function mulberry(seed){ return function(){ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const rnd = mulberry(20261221);

function canvasTex(w,h,draw,rx=1,ry=1){
  const c=document.createElement('canvas'); c.width=w; c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.repeat.set(rx,ry); t.anisotropy=4; t.colorSpace=THREE.SRGBColorSpace; return t;
}
function signTexture(text, bg='#1565c0', fg='#fff'){
  return canvasTex(512,128,(x,w,h)=>{
    x.fillStyle=bg; x.fillRect(0,0,w,h); x.strokeStyle=fg; x.lineWidth=6; x.strokeRect(8,8,w-16,h-16);
    x.fillStyle=fg; x.font='bold 44px Arial'; x.textAlign='center'; x.textBaseline='middle';
    // quebra em 2 linhas se longo
    const words=text.split(' '); let lines=[''];
    words.forEach(word=>{ if((lines[lines.length-1]+' '+word).trim().length>18) lines.push(word); else lines[lines.length-1]=(lines[lines.length-1]+' '+word).trim(); });
    lines=lines.slice(0,2); lines.forEach((l,i)=>x.fillText(l,w/2,h/2+(i-(lines.length-1)/2)*48));
  });
}

export function createWorld(renderer){
  const scene = new THREE.Scene();
  // céu em degradê (shader simples, cor atualizada no ciclo dia/noite)
  const skyUniforms = { topColor:{value:new THREE.Color(0x3f7fbf)}, bottomColor:{value:new THREE.Color(0xbfe0f5)}, offset:{value:12}, exponent:{value:0.75}, sunDir:{value:new THREE.Vector3(0.4,0.6,-0.3)}, sunColor:{value:new THREE.Color(0xfff2cc)} };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms, side: THREE.BackSide, depthWrite:false, fog:false,
    vertexShader:`varying vec3 vWorldPosition; void main(){ vec4 wp=modelMatrix*vec4(position,1.0); vWorldPosition=wp.xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader:`uniform vec3 topColor; uniform vec3 bottomColor; uniform float offset; uniform float exponent; uniform vec3 sunDir; uniform vec3 sunColor; varying vec3 vWorldPosition; void main(){ vec3 dir=normalize(vWorldPosition+vec3(0.0,offset,0.0)); float h=dir.y; vec3 col=mix(bottomColor,topColor,max(pow(max(h,0.0),exponent),0.0)); float s=max(dot(dir,normalize(sunDir)),0.0); col+=sunColor*(pow(s,600.0)*1.6+pow(s,10.0)*0.22); gl_FragColor=vec4(col,1.0); }`
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200,24,12), skyMat);
  skyDome.name='skyDome'; scene.add(skyDome);
  scene.background = new THREE.Color(0x87bfe8);
  scene.fog = new THREE.FogExp2(0x87bfe8, 0.0016);
  // Fase 1 (realismo): mapa de ambiente PBR gerado do ceu procedural (PMREM) — 0 MB externos,
  // offline intacto. Da reflexo a metal/cromo dos carros GLB e base p/ asfalto molhado.
  if(renderer){
    try{
      const ec=document.createElement('canvas'); ec.width=512; ec.height=256;
      const ex=ec.getContext('2d');
      const grad=ex.createLinearGradient(0,0,0,256);
      grad.addColorStop(0,'#2f6fb4'); grad.addColorStop(0.48,'#bfe0f5'); grad.addColorStop(0.55,'#dfe9e4'); grad.addColorStop(0.62,'#6d7a5c'); grad.addColorStop(1,'#4a5540');
      ex.fillStyle=grad; ex.fillRect(0,0,512,256);
      const sunG=ex.createRadialGradient(150,115,2,150,115,60);
      sunG.addColorStop(0,'rgba(255,250,220,1)'); sunG.addColorStop(0.25,'rgba(255,240,190,0.85)'); sunG.addColorStop(1,'rgba(255,240,190,0)');
      ex.fillStyle=sunG; ex.fillRect(70,35,160,160);
      ex.fillStyle='rgba(255,255,255,0.5)';
      for(let i=0;i<14;i++){ ex.beginPath(); ex.ellipse((i*97)%512, 40+(i*53)%70, 26+(i%4)*9, 6+(i%3)*3, 0, 0, Math.PI*2); ex.fill(); }
      const envTex=new THREE.CanvasTexture(ec);
      envTex.mapping=THREE.EquirectangularReflectionMapping; envTex.colorSpace=THREE.SRGBColorSpace;
      const pmrem=new THREE.PMREMGenerator(renderer);
      scene.environment=pmrem.fromEquirectangular(envTex).texture;
      envTex.dispose(); pmrem.dispose();
    }catch(e){ console.warn('ambiente PBR falhou:', e?.message||e); }
  }
  const camera = new THREE.PerspectiveCamera(62, innerWidth/innerHeight, 0.1, 2500);
  camera.position.set(30,10,90);

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x6b7c5e, 0.9); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2cc, 2.2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-220; sun.shadow.camera.right=220; sun.shadow.camera.top=220; sun.shadow.camera.bottom=-220;
  sun.shadow.camera.far=900; sun.shadow.bias=-0.00035; sun.shadow.normalBias=0.02;
  scene.add(sun); scene.add(sun.target);
  const moon = new THREE.DirectionalLight(0x8fb8ff, 0); moon.position.set(-100,180,-80); scene.add(moon);

  const colliders=[]; // {x,z,hw,hd}
  const lamps=[]; const lampHeads=[];
  const poiSigns=[];
  const trafficLights=[]; // {x,z,ns:boolean(horizontal?), heads:{red,yellow,green} mats}

  // ---- texturas procedurais
  const roadTex = canvasTex(256,256,(x,w,h)=>{
    x.fillStyle='#33373c'; x.fillRect(0,0,w,h);
    for(let i=0;i<900;i++){ x.fillStyle=`rgba(${140+rnd()*60|0},${140+rnd()*60|0},${140+rnd()*60|0},0.08)`; x.fillRect(rnd()*w,rnd()*h,2,2); }
    x.fillStyle='#f5f5f5'; x.fillRect(4,0,4,h); x.fillRect(w-8,0,4,h);
    x.fillStyle='#ffca28'; for(let y=0;y<h;y+=64) x.fillRect(w/2-3,y,6,36);
  },1,40);
  const roadTexH = roadTex.clone(); roadTexH.rotation=Math.PI/2; roadTexH.center.set(0.5,0.5); roadTexH.needsUpdate=true;
  // Fase 1: materiais de asfalto COMPARTILHADOS (1 por sentido) — chuva baixa roughness/
  // escurece/sobe reflexo via wetMats no update(). Rodovia entra na lista na secao dela.
  const roadMatV=new THREE.MeshStandardMaterial({map:roadTex, roughness:0.9});
  const roadMatH=new THREE.MeshStandardMaterial({map:roadTexH, roughness:0.9});
  const wetMats=[roadMatV,roadMatH];
  const grassTex = canvasTex(512,512,(x,w,h)=>{
    x.fillStyle='#5d8a4a'; x.fillRect(0,0,w,h);
    for(let i=0;i<90;i++){ const g=70+rnd()*70|0; x.fillStyle=`rgba(${g*0.5|0},${g},${g*0.42|0},0.35)`; x.beginPath(); x.ellipse(rnd()*w,rnd()*h,20+rnd()*50,10+rnd()*30,rnd()*3,0,7); x.fill(); }
    for(let i=0;i<9000;i++){ const g=80+rnd()*110|0; x.fillStyle=`rgb(${g*0.5|0},${g},${g*0.42|0})`; x.fillRect(rnd()*w,rnd()*h,2,3+rnd()*4); }
    x.strokeStyle='rgba(46,94,40,0.8)'; x.lineWidth=1;
    for(let i=0;i<2200;i++){ const px=rnd()*w, py=rnd()*h; x.beginPath(); x.moveTo(px,py); x.lineTo(px+(rnd()-0.5)*3, py-3-rnd()*5); x.stroke(); }
    for(let i=0;i<140;i++){ x.fillStyle=rnd()>0.5?'rgba(255,235,160,0.85)':'rgba(255,255,255,0.7)'; x.beginPath(); x.arc(rnd()*w,rnd()*h,1.6,0,7); x.fill(); }
  },170,170);
  const sidewalkMat = new THREE.MeshStandardMaterial({color:0x9aa0a3, roughness:0.95});
  // Fase 1: emissiveMap das janelas desenhado no MESMO loop (nenhuma chamada rnd extra →
  // o layout rng da cidade fica identico). À noite, emissiveIntensity>0 acende so as janelas lit.
  const facadeTexs = [0xffffff,0xffe0b2,0xbbdefb,0xf8bbd0,0xdcedc8,0xede7f6].map((tint,i)=>{
    const ec=document.createElement('canvas'); ec.width=256; ec.height=512;
    const ectx=ec.getContext('2d'); ectx.fillStyle='#000000'; ectx.fillRect(0,0,256,512);
    const map=canvasTex(256,512,(x,w,h)=>{
      x.fillStyle='#'+new THREE.Color(tint).getHexString(); x.fillRect(0,0,w,h);
      const cols=6, rows=12;
      for(let r=0;r<rows;r++) for(let c=0;c<cols;c++){
        const lit=rnd()>0.72;
        const wx=12+c*(w-24)/cols, wy=16+r*(h-32)/rows, ww=(w-24)/cols-14, wh=(h-32)/rows-16;
        x.fillStyle= lit? '#ffecb3' : '#274156';
        x.fillRect(wx,wy,ww,wh);
        if(lit){ ectx.fillStyle='#ffc978'; ectx.fillRect(wx,wy,ww,wh); }
        x.strokeStyle='rgba(0,0,0,0.25)'; x.strokeRect(wx,wy,ww,wh);
      }
    },1,1);
    const emis=new THREE.CanvasTexture(ec); emis.colorSpace=THREE.SRGBColorSpace;
    emis.wrapS=emis.wrapT=THREE.RepeatWrapping;
    return {map, emis};
  });
  const facadeMats=[]; // materiais de predio p/ acender janelas no ciclo noite (update)

  // ---- chão base
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD*2+700, WORLD*2+700), new THREE.MeshStandardMaterial({map:grassTex, roughness:1}));
  ground.rotation.x=-Math.PI/2; ground.receiveShadow=true; scene.add(ground);

  function roadStrip(w,l,x,z,alongZ,tex){
    const sw = new THREE.Mesh(new THREE.PlaneGeometry(w+5,l), sidewalkMat);
    sw.rotation.x=-Math.PI/2; sw.position.set(x,0.015,z); if(!alongZ) sw.rotation.z=Math.PI/2; sw.receiveShadow=true; scene.add(sw);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w,l), tex===roadTexH?roadMatH:roadMatV);
    m.rotation.x=-Math.PI/2; m.position.set(x,0.04,z); if(!alongZ) m.rotation.z=Math.PI/2; m.receiveShadow=true; scene.add(m);
  }
  ROAD_XS.forEach(x=> roadStrip(18, WORLD*2, x, 0, true, roadTex));
  ROAD_XS.forEach(z=> roadStrip(18, WORLD*2, 0, z, false, roadTexH));
  // estradas de acesso à praia sul e ao porto leste (seção 3)
  roadStrip(18, 160, 0, 620, true, roadTex);
  roadStrip(18, 220, 660, 0, false, roadTexH);
  // areia + mar (WATER_ZONES em data.js: sul z>=655, leste x>=745)
  {
    const sandMat=new THREE.MeshStandardMaterial({color:0xe8d29a,roughness:1});
    const sand=new THREE.Mesh(new THREE.PlaneGeometry(1600,90),sandMat);
    sand.rotation.x=-Math.PI/2; sand.position.set(0,0.03,625); sand.receiveShadow=true; scene.add(sand);
    const sand2=new THREE.Mesh(new THREE.PlaneGeometry(90,1600),sandMat);
    sand2.rotation.x=-Math.PI/2; sand2.position.set(705,0.03,0); sand2.receiveShadow=true; scene.add(sand2);
    const waterMat=new THREE.MeshStandardMaterial({color:0x1e88c7,roughness:0.15,metalness:0.1,transparent:true,opacity:0.88});
    const sea=new THREE.Mesh(new THREE.PlaneGeometry(1600,260),waterMat);
    sea.rotation.x=-Math.PI/2; sea.position.set(0,0.09,790); sea.receiveShadow=true; scene.add(sea);
    const sea2=new THREE.Mesh(new THREE.PlaneGeometry(170,1600),waterMat);
    sea2.rotation.x=-Math.PI/2; sea2.position.set(830,0.09,0); sea2.receiveShadow=true; scene.add(sea2);
    // píer de madeira na praia + cais do porto
    const wood=new THREE.MeshStandardMaterial({color:0xb08968,roughness:0.9});
    const pier=new THREE.Mesh(new THREE.BoxGeometry(6,0.5,55),wood); pier.position.set(-40,0.5,672); pier.castShadow=pier.receiveShadow=true; scene.add(pier);
    const quay=new THREE.Mesh(new THREE.BoxGeometry(45,1.2,160),new THREE.MeshStandardMaterial({color:0x90a4ae,roughness:0.9}));
    quay.position.set(758,0.6,-120); quay.castShadow=quay.receiveShadow=true; scene.add(quay);
  }
  // ---- ruas do Sketchfab ("Low Poly Road Pack", CC Attribution) sobre as vias procedurais
  const sketchfabRoads=new THREE.Group(); sketchfabRoads.name='sketchfabRoads'; scene.add(sketchfabRoads);
  (async()=>{
    try{
      const gltf=await new GLTFLoader().loadAsync('assets/sketchfab/models/chao-fcab38/scene.gltf');
      const find=n=>{ let f=null; gltf.scene.traverse(o=>{ if(!f&&o.name===n) f=o; }); return f; };
      const straight=find('RoadFullNoSideWalks'), cross=find('AllTurns');
      if(!straight) return;
      const addTiles=(tile,placements)=>{
        const wrap=new THREE.Group(); wrap.add(tile.clone(true)); scene.add(wrap); wrap.updateMatrixWorld(true);
        const box=new THREE.Box3().setFromObject(wrap);
        const size=box.getSize(new THREE.Vector3()), center=box.getCenter(new THREE.Vector3());
        const s=18/Math.max(size.x,size.z,0.001);
        const norm=new THREE.Matrix4().makeTranslation(-center.x,-box.min.y,-center.z).multiply(new THREE.Matrix4().makeScale(s,s,s));
        const buckets=new Map(); const inv=new THREE.Matrix4().copy(wrap.matrixWorld).invert();
        wrap.traverse(o=>{
          if(!o.isMesh) return;
          const rel=new THREE.Matrix4().multiplyMatrices(norm, new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld));
          const geo=o.geometry.clone(); geo.applyMatrix4(rel);
          const mat=o.material; const key=(mat?.name||'m')+'_'+geo.attributes.position.count;
          if(!buckets.has(key)) buckets.set(key,{geo,mat});
        });
        scene.remove(wrap);
        for(const {geo,mat} of buckets.values()){
          const inst=new THREE.InstancedMesh(geo,mat,placements.length);
          placements.forEach((m,i)=>inst.setMatrixAt(i,m));
          inst.instanceMatrix.needsUpdate=true; inst.receiveShadow=true; inst.castShadow=false;
          sketchfabRoads.add(inst);
        }
      };
      const M=(x,y,z,ry)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,0)), new THREE.Vector3(1,1,1));
      const straightPlacements=[];
      ROAD_XS.forEach(x=>{ for(let z=-591;z<=591;z+=18) straightPlacements.push(M(x,0.055,z,0)); });
      ROAD_XS.forEach(z=>{ for(let x=-591;x<=591;x+=18) straightPlacements.push(M(x,0.055,z,Math.PI/2)); });
      addTiles(straight,straightPlacements);
      if(cross){
        const crossPlacements=[];
        ROAD_XS.forEach(x=>ROAD_XS.forEach(z=>crossPlacements.push(M(x,0.062,z,0))));
        addTiles(cross,crossPlacements);
      }
    }catch(e){ /* sem Sketchfab: ficam só as ruas procedurais */ }
  })();
  // rodovia anel
  const hwTex = canvasTex(256,256,(x,w,h)=>{
    x.fillStyle='#2c3034'; x.fillRect(0,0,w,h);
    x.fillStyle='#f5f5f5'; x.fillRect(3,0,4,h); x.fillRect(w-7,0,4,h);
    x.fillStyle='#eeeeee'; for(let y=0;y<h;y+=72) x.fillRect(w/3-2,y,4,42);
    x.fillStyle='#ffca28'; for(let y=0;y<h;y+=72) x.fillRect(2*w/3-2,y,4,42);
  },1,60);
  const arm=new THREE.Mesh(new THREE.PlaneGeometry(27,WORLD*2+80), new THREE.MeshStandardMaterial({map:hwTex,roughness:0.9}));
  arm.rotation.x=-Math.PI/2; arm.position.set(-HIGHWAY,0.045,0); arm.receiveShadow=true; scene.add(arm);
  const arm2=arm.clone(); arm2.position.x=HIGHWAY; scene.add(arm2);
  const arm3=new THREE.Mesh(new THREE.PlaneGeometry(27,WORLD*2+80), new THREE.MeshStandardMaterial({map:hwTex,roughness:0.9}));
  arm3.rotation.x=-Math.PI/2; arm3.rotation.z=Math.PI/2; arm3.position.set(0,0.045,-HIGHWAY); arm3.receiveShadow=true; scene.add(arm3);
  const arm4=arm3.clone(); arm4.position.z=HIGHWAY; scene.add(arm4);
  wetMats.push(arm.material, arm3.material); // Fase 1: rodovia tambem molha na chuva
  // guard-rails da rodovia (visual)
  const railMat=new THREE.MeshStandardMaterial({color:0xb0bec5,roughness:0.4,metalness:0.7});
  [-HIGHWAY-15,-HIGHWAY+15,HIGHWAY-15,HIGHWAY+15].forEach(x=>{
    const r=new THREE.Mesh(new THREE.BoxGeometry(0.25,0.5,WORLD*2),railMat); r.position.set(x,0.55,0); scene.add(r);
  });
  [-HIGHWAY-15,-HIGHWAY+15,HIGHWAY-15,HIGHWAY+15].forEach(z=>{
    const r=new THREE.Mesh(new THREE.BoxGeometry(WORLD*2,0.5,0.25),railMat); r.position.set(0,0.55,z); scene.add(r);
  });

  // túnel decorativo na rodovia norte (x=0,z=-548)
  {
    const hillMat=new THREE.MeshStandardMaterial({color:0x6d8a58,roughness:1});
    const wallMat=new THREE.MeshStandardMaterial({color:0x78909c,roughness:0.9});
    [-19,19].forEach(dx=>{
      const wall=new THREE.Mesh(new THREE.BoxGeometry(4,6,34),wallMat); wall.position.set(dx,3,-HIGHWAY); wall.castShadow=wall.receiveShadow=true; scene.add(wall);
    });
    const slab=new THREE.Mesh(new THREE.BoxGeometry(44,2,36),hillMat); slab.position.set(0,7,-HIGHWAY); slab.castShadow=true; scene.add(slab);
    const hill=new THREE.Mesh(new THREE.ConeGeometry(24,7,4),hillMat); hill.position.set(0,11,-HIGHWAY); hill.rotation.y=Math.PI/4; hill.scale.set(1.3,1,1.1); scene.add(hill);
  }
  // ponte sobre o lago rural NE
  {
    const lake=new THREE.Mesh(new THREE.CircleGeometry(55,28), new THREE.MeshStandardMaterial({color:0x29b6f6,roughness:0.15,metalness:0.1}));
    lake.rotation.x=-Math.PI/2; lake.position.set(500,0.06,-470); lake.scale.set(1.4,0.75,1); scene.add(lake);
  }
  // ---- seção 3/10/11: pedágios, radares, pistas esportivas, serra e porto
  {
    const tollMat=new THREE.MeshStandardMaterial({color:0x455a64,roughness:0.85});
    const boothMat=new THREE.MeshStandardMaterial({color:0xf5f5f5,roughness:0.7});
    const stripeMat=new THREE.MeshStandardMaterial({color:0xffc107,roughness:0.6,emissive:0x664d00,emissiveIntensity:0.4});
    [[-60,548,0],[548,-60,Math.PI/2]].forEach(([x,z,ry])=>{
      const g=new THREE.Group(); g.position.set(x,0,z); g.rotation.y=ry; scene.add(g);
      const lane=new THREE.Mesh(new THREE.BoxGeometry(30,0.12,10),stripeMat); lane.position.y=0.1; lane.receiveShadow=true; g.add(lane);
      [-8.5,8.5].forEach(dx=>{
        const b=new THREE.Mesh(new THREE.BoxGeometry(3,2.8,3),boothMat); b.position.set(dx,1.4,6); b.castShadow=b.receiveShadow=true; g.add(b);
        const armM=new THREE.Mesh(new THREE.BoxGeometry(6,0.18,0.3),stripeMat); armM.position.set(dx>0?5.6:-5.6,2.4,2); armM.rotation.y=dx>0?-0.5:0.5; g.add(armM);
        colliders.push({x:x+dx*(ry?0:1),z:z+6*(ry?1:0),hw:ry?1.8:0.4,hd:ry?2.2:1.8});
      });
      const canopy=new THREE.Mesh(new THREE.BoxGeometry(24,0.3,12),tollMat); canopy.position.y=4.2; canopy.castShadow=true; g.add(canopy);
    });
    // radares: poste + câmera virada para a pista
    const radarMat=new THREE.MeshStandardMaterial({color:0x37474f,roughness:0.6,metalness:0.5});
    [[548,180],[-548,-220],[180,548],[-160,-548],[0,120],[-120,-60],[120,-120]].forEach(([x,z])=>{
      const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.16,4.4,8),radarMat); pole.position.set(x+11,2.2,z); pole.castShadow=true; scene.add(pole);
      const cam=new THREE.Mesh(new THREE.BoxGeometry(0.9,0.45,0.5),radarMat); cam.position.set(x+11,4,z); cam.castShadow=true; scene.add(cam);
    });
    // arrancada: faixa escura 400 m na rodovia norte (x=120)
    const dragMat=new THREE.MeshStandardMaterial({color:0x1c1f22,roughness:0.85});
    const drag=new THREE.Mesh(new THREE.PlaneGeometry(14,400),dragMat);
    drag.rotation.x=-Math.PI/2; drag.position.set(120,0.07,-348); drag.receiveShadow=true; scene.add(drag);
    const lineMat=new THREE.MeshBasicMaterial({color:0xffffff});
    [-548,-348,-148].forEach(z=>{ const l=new THREE.Mesh(new THREE.PlaneGeometry(14,2.4),lineMat); l.rotation.x=-Math.PI/2; l.position.set(120,0.09,z); scene.add(l); });
    // motocross: terra batida + rampas na serra noroeste
    const dirtMat=new THREE.MeshStandardMaterial({color:0x8d6e4f,roughness:1});
    const mt=new THREE.Mesh(new THREE.PlaneGeometry(190,190),dirtMat);
    mt.rotation.x=-Math.PI/2; mt.position.set(-492,0.04,-492); mt.receiveShadow=true; scene.add(mt);
    [[-450,-470],[-400,-520],[-520,-520],[-540,-440],[-492,-492]].forEach(([x,z])=>{
      const ramp=new THREE.Mesh(new THREE.ConeGeometry(9,3.2,4),dirtMat); ramp.position.set(x,1.6,z); ramp.rotation.y=Math.PI/4; ramp.castShadow=ramp.receiveShadow=true; scene.add(ramp);
    });
    // praça de manobras: asfalto circular com faixas
    const plaza=new THREE.Mesh(new THREE.CircleGeometry(45,32),new THREE.MeshStandardMaterial({color:0x3a3f44,roughness:0.9}));
    plaza.rotation.x=-Math.PI/2; plaza.position.set(492,0.05,132); plaza.receiveShadow=true; scene.add(plaza);
    const ring=new THREE.Mesh(new THREE.RingGeometry(20,22,32),new THREE.MeshBasicMaterial({color:0xffc107}));
    ring.rotation.x=-Math.PI/2; ring.position.set(492,0.07,132); scene.add(ring);
    // serra: morro grande no noroeste com mirante
    const hillMat=new THREE.MeshStandardMaterial({color:0x6d8a58,roughness:1});
    const hill=new THREE.Mesh(new THREE.ConeGeometry(85,42,7),hillMat); hill.position.set(-560,21,-560); hill.castShadow=hill.receiveShadow=true; scene.add(hill);
    const mirante=new THREE.Mesh(new THREE.BoxGeometry(10,1.2,10),new THREE.MeshStandardMaterial({color:0x78909c,roughness:0.9}));
    mirante.position.set(-492,0.6,-492); mirante.castShadow=mirante.receiveShadow=true; scene.add(mirante);
    // porto leste: contêineres coloridos
    const contColors=[0xc62828,0x1565c0,0x2e7d32,0xef6c00,0x6a1b9a,0x00838f];
    for(let i=0;i<14;i++){
      const cx=724+(i%2)*8, cz=-260+Math.floor(i/2)*36;
      const c=new THREE.Mesh(new THREE.BoxGeometry(7,2.8,13),new THREE.MeshStandardMaterial({color:contColors[i%contColors.length],roughness:0.7,metalness:0.3}));
      c.position.set(cx,1.4+(i%3===0?2.8:0),cz); c.castShadow=c.receiveShadow=true; scene.add(c);
      colliders.push({x:cx,z:cz,hw:3.9,hd:6.9});
    }
  }

  // ---- quarteirões / prédios / casas
  const roofMat=new THREE.MeshStandardMaterial({color:0x795548,roughness:0.9});
  function building(x,z,w,d,h,texIdx,roofColor){
    const ft=facadeTexs[texIdx%facadeTexs.length];
    const mat=new THREE.MeshStandardMaterial({map:ft.map, emissiveMap:ft.emis, emissive:new THREE.Color(0xffc380), emissiveIntensity:0, roughness:0.85});
    facadeMats.push(mat);
    const geo=new THREE.BoxGeometry(w,h,d);
    // escala o UV pelo tamanho do prédio para as janelas não esticarem
    const uv=geo.attributes.uv;
    const ru=Math.max(1,Math.round(Math.max(w,d)/15)), rv=Math.max(1,Math.round(h/15));
    for(let i=0;i<uv.count;i++) uv.setXY(i, uv.getX(i)*ru, uv.getY(i)*rv);
    const b=new THREE.Mesh(geo,mat);
    b.position.set(x,h/2,z); b.castShadow=true; b.receiveShadow=true; scene.add(b);
    if(roofColor){ const r=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w,d)*0.72,Math.min(w,d)*0.42,4), new THREE.MeshStandardMaterial({color:roofColor,roughness:0.9}));
      r.position.set(x,h+r.geometry.parameters.height/2,z); r.rotation.y=Math.PI/4; r.castShadow=true; scene.add(r); }
    colliders.push({x,z,hw:w/2+0.4,hd:d/2+0.4});
    return b;
  }
  function nearPoi(x,z){ return POIS.some(p=>Math.hypot(p.x-x,p.z-z)<58); }
  const centers=[]; for(let v=-540; v<=540; v+=120) centers.push(v);
  centers.forEach(cx=> centers.forEach(cz=>{
    const district =
      (cx>180 && cz>300) ? 'aeroporto' :
      (cx>300 && cz<-300) ? 'rural' :
      (cx<-300 && cz>300) ? 'favela' :
      (cx>300 && cz<-120) ? 'condominio' :
      (Math.abs(cx)<180 && Math.abs(cz)<180) ? 'centro' :
      (cx<-180 && Math.abs(cz)<180) ? 'residencial' :
      (cz<-180 && Math.abs(cx)<300) ? 'comercial' :
      (cz>180) ? 'industrial' : 'residencial';
    if(district==='aeroporto') return; // pista própria abaixo
    if(nearPoi(cx,cz) && district!=='favela') return; // POIs substituem
    const n = district==='favela'? 6 : (district==='centro'? 3 : (district==='industrial'? 2:4));
    for(let i=0;i<n;i++){
      const ox = (rnd()-0.5)*56, oz=(rnd()-0.5)*56;
      const x=cx+ox, z=cz+oz;
      if(Math.abs(((x+600)%120)-60)<14 || Math.abs(((z+600)%120)-60)<14) continue;
      if(district==='centro'){
        building(x,z, 26+rnd()*16, 26+rnd()*16, 42+rnd()*55, rnd()*6|0);
      } else if(district==='favela'){
        building(x,z, 9+rnd()*5, 9+rnd()*5, 5+rnd()*5, rnd()*6|0, pickRoof());
      } else if(district==='residencial' || district==='condominio'){
        building(x,z, 12+rnd()*8, 11+rnd()*7, 4.5+rnd()*4, rnd()*6|0, pickRoof());
      } else if(district==='rural'){
        if(rnd()<0.45) continue;
        building(x,z, 11+rnd()*7, 10+rnd()*6, 4+rnd()*3, rnd()*6|0, 0x8d6e63);
      } else if(district==='industrial'){
        building(x,z, 30+rnd()*18, 22+rnd()*14, 9+rnd()*7, 5);
      } else {
        building(x,z, 16+rnd()*14, 16+rnd()*12, 12+rnd()*22, rnd()*6|0);
      }
    }
    function pickRoof(){ return [0xb71c1c,0x4e342e,0x6d4c41,0x263238][rnd()*4|0]; }
  }));

  // ---- edifícios especiais dos POIs (letreiro + prédio)
  const poiKindInfo = {
    posto:['POSTO','#e65100'], oficina:['OFICINA','#455a64'], motos:['VEÍCULOS','#1565c0'], mercado:['MERCADO','#2e7d32'],
    restaurante:['RESTAURANTE','#ad1457'], roupas:['MODAS','#6a1b9a'], hospital:['HOSPITAL','#c62828'], delegacia:['DELEGACIA','#0d47a1'],
    banco:['BANCO','#006064'], garagem:['GARAGEM','#ef6c00'], aeroporto:['AEROPORTO','#37474f'], emprego:['EMPREGOS','#00838f'],
  };
  POIS.forEach(p=>{
    const info = poiKindInfo[p.kind]||['LOCAL','#37474f'];
    const bx=p.x+24, bz=p.z+24;
    if(p.kind==='aeroporto'){
      const towerMat=new THREE.MeshStandardMaterial({map:facadeTexs[0].map, emissiveMap:facadeTexs[0].emis, emissive:new THREE.Color(0xffc380), emissiveIntensity:0, roughness:0.8});
      facadeMats.push(towerMat);
      const tower=new THREE.Mesh(new THREE.BoxGeometry(10,26,10), towerMat);
      tower.position.set(p.x+70,13,p.z-70); tower.castShadow=true; scene.add(tower); colliders.push({x:p.x+70,z:p.z-70,hw:5.5,hd:5.5});
      const cab=new THREE.Mesh(new THREE.BoxGeometry(13,3,13), new THREE.MeshStandardMaterial({color:0x10202e,roughness:0.2,metalness:0.6}));
      cab.position.set(p.x+70,27.5,p.z-70); scene.add(cab);
      for(let i=0;i<3;i++){
        const hg=new THREE.Mesh(new THREE.BoxGeometry(22,9,26), new THREE.MeshStandardMaterial({color:0x90a4ae,roughness:0.7,metalness:0.4}));
        hg.position.set(p.x+40+i*45,4.5,p.z+70); hg.castShadow=true; scene.add(hg); colliders.push({x:p.x+40+i*45,z:p.z+70,hw:11.5,hd:13.5});
      }
    } else if(p.kind==='hospital'){
      building(bx,bz,34,30,20,2);
      const cruz=new THREE.Mesh(new THREE.BoxGeometry(1.2,5,0.4), new THREE.MeshStandardMaterial({color:0xff1744,emissive:0xff1744,emissiveIntensity:1.4}));
      cruz.position.set(bx,23,bz); scene.add(cruz);
      const cruz2=new THREE.Mesh(new THREE.BoxGeometry(5,1.2,0.4), cruz.material); cruz2.position.set(bx,23,bz); scene.add(cruz2);
    } else if(p.kind==='posto'){
      const can=new THREE.Mesh(new THREE.BoxGeometry(20,0.8,12), new THREE.MeshStandardMaterial({color:0xe65100,roughness:0.6}));
      can.position.set(p.x+16,5.4,p.z+16); can.castShadow=true; scene.add(can);
      [[-8,-4],[8,-4],[-8,4],[8,4]].forEach(o=>{
        const pil=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.3,5.4,8), new THREE.MeshStandardMaterial({color:0xbdbdbd}));
        pil.position.set(p.x+16+o[0],2.7,p.z+16+o[1]); scene.add(pil);
      });
      for(let i=0;i<4;i++){ const pump=new THREE.Mesh(new THREE.BoxGeometry(1,1.5,0.7), new THREE.MeshStandardMaterial({color:0xc62828,roughness:0.5}));
        pump.position.set(p.x+12+(i%2)*8,0.75,p.z+12+((i/2)|0)*8); scene.add(pump); }
      building(bx+6,bz+8,16,12,5,1,0xbf360c);
    } else if(p.kind==='garagem'){
      const door=new THREE.Mesh(new THREE.BoxGeometry(18,6,0.4), new THREE.MeshStandardMaterial({color:0x78909c,roughness:0.5,metalness:0.6}));
      door.position.set(bx-24,3,bz-24); scene.add(door);
      building(bx,bz,26,20,8,4);
    } else {
      const h = p.kind==='delegacia'?16:10;
      building(bx,bz,26,20,h, rnd()*6|0);
    }
    // letreiro
    const tex=signTexture(p.name.toUpperCase(), info[1]);
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(17,4.2), new THREE.MeshBasicMaterial({map:tex, side:THREE.DoubleSide}));
    sign.position.set(p.x+10,8.2,p.z-8); sign.rotation.y=0.0; scene.add(sign);
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.18,0.18,8.2,8), new THREE.MeshStandardMaterial({color:0x616161}));
    pole.position.set(p.x+10,4.1,p.z-8.3); scene.add(pole);
    poiSigns.push({poi:p, sign});
    lamps.push(p.x+10,p.z-8);
  });

  // ---- residências compráveis (placa VENDE/ALUGA)
  const propById={};
  // (import dinâmico evitado: PROPERTIES acessado via data em main p/ placas extras aqui)
  // ---- pista do aeroporto
  {
    const rw=new THREE.Mesh(new THREE.PlaneGeometry(360,42), new THREE.MeshStandardMaterial({color:0x2c3034,roughness:0.95}));
    rw.rotation.x=-Math.PI/2; rw.position.set(360,0.05,420); rw.receiveShadow=true; scene.add(rw);
    const stripeMat=new THREE.MeshBasicMaterial({color:0xffffff});
    for(let i=0;i<24;i++){ const s=new THREE.Mesh(new THREE.PlaneGeometry(9,1.4),stripeMat); s.rotation.x=-Math.PI/2; s.position.set(195+i*15,0.09,420); scene.add(s); }
    for(let i=0;i<6;i++){ const th=new THREE.Mesh(new THREE.PlaneGeometry(2,34),stripeMat); th.rotation.x=-Math.PI/2; th.position.set(190+i*3,0.09,420); scene.add(th); }
    // avião decorativo simples
    const plane=new THREE.Group();
    const fus=new THREE.Mesh(new THREE.CylinderGeometry(2.2,2.8,26,14), new THREE.MeshStandardMaterial({color:0xffffff,roughness:0.35,metalness:0.5}));
    fus.rotation.z=Math.PI/2; fus.castShadow=true; plane.add(fus);
    const wing=new THREE.Mesh(new THREE.BoxGeometry(5,0.3,26), new THREE.MeshStandardMaterial({color:0xdfe5ea,roughness:0.4,metalness:0.5})); wing.position.y=0.4; plane.add(wing);
    const stripe=new THREE.Mesh(new THREE.CylinderGeometry(2.85,2.85,26.2,14,1,true,0,Math.PI), new THREE.MeshStandardMaterial({color:0x1565c0,roughness:0.4,side:THREE.DoubleSide})); stripe.rotation.z=Math.PI/2; stripe.rotation.y=0; stripe.position.y=0.1; plane.add(stripe);
    const tail=new THREE.Mesh(new THREE.BoxGeometry(3,7,0.4), new THREE.MeshStandardMaterial({color:0x1565c0})); tail.position.set(-12,3.5,0); plane.add(tail);
    plane.position.set(430,4.2,385); plane.rotation.y=0.3; scene.add(plane);
    colliders.push({x:430,z:385,hw:15,hd:13});
    window.__planeRef = plane;
  }

  // ---- semáforos (ciclo sincronizado)
  function trafficLight(x,z){
    const g=new THREE.Group();
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.14,0.18,5.4,8), new THREE.MeshStandardMaterial({color:0x263238,roughness:0.6}));
    pole.position.y=2.7; g.add(pole);
    const armT=new THREE.Mesh(new THREE.BoxGeometry(2.6,0.16,0.16), pole.material); armT.position.set(1.0,5.2,0); g.add(armT);
    const boxM=new THREE.Mesh(new THREE.BoxGeometry(0.55,1.5,0.4), new THREE.MeshStandardMaterial({color:0x212121,roughness:0.6}));
    boxM.position.set(2.1,4.4,0); g.add(boxM);
    const mk=(c,y)=>{ const m=new THREE.Mesh(new THREE.SphereGeometry(0.16,10,10), new THREE.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:0.06}));
      m.position.set(2.1,y,0.22); g.add(m); return m.material; };
    const red=mk(0xff1744,4.85), yellow=mk(0xffc400,4.4), green=mk(0x00e676,3.95);
    g.position.set(x,0,z); scene.add(g);
    return {x,z,red,yellow,green};
  }
  ROAD_XS.forEach(x=> ROAD_XS.forEach(z=>{
    if(Math.abs(x)>360||Math.abs(z)>360) return;
    if(((x/120)+(z/120))%2!==0) return; // metade das interseções
    const tl1=trafficLight(x-11,z-11); tl1.ns=true;
    const tl2=trafficLight(x+11,z+11); tl2.ns=true;
    const tl3=trafficLight(x+11,z-11); tl3.ns=false; tl3.armDir=-1;
    const tl4=trafficLight(x-11,z+11); tl4.ns=false;
    trafficLights.push(tl1,tl2,tl3,tl4);
  }));
  // placas de limite (visual)
  const limitTex=signTexture('60 km/h','#ffffff','#c62828');
  for(let i=0;i<26;i++){
    const roads=ROAD_XS, x=roads[rnd()*roads.length|0], z=(rnd()-0.5)*1000;
    const pl=new THREE.Mesh(new THREE.PlaneGeometry(2.2,1), new THREE.MeshBasicMaterial({map:limitTex,side:THREE.DoubleSide}));
    pl.position.set(x+11.5,2.6,z); scene.add(pl);
    const p=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,2.6,6), new THREE.MeshStandardMaterial({color:0x757575}));
    p.position.set(x+11.5,1.3,z); scene.add(p);
  }

  // ---- praças / árvores / postes
  const trunkMat=new THREE.MeshStandardMaterial({color:0x5d4037,roughness:1});
  const leafMats=[0x2e7d32,0x388e3c,0x43a047,0x558b2f].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:1}));
  function tree(x,z,s=1){
    const g=new THREE.Group();
    const tr=new THREE.Mesh(new THREE.CylinderGeometry(0.22*s,0.34*s,2.6*s,7),trunkMat); tr.position.y=1.3*s; tr.castShadow=true; g.add(tr);
    const lm=leafMats[rnd()*leafMats.length|0];
    const c1=new THREE.Mesh(new THREE.SphereGeometry(1.9*s,10,8),lm); c1.position.y=3.6*s; c1.castShadow=true; g.add(c1);
    const c2=new THREE.Mesh(new THREE.SphereGeometry(1.3*s,9,7),lm); c2.position.set(1.1*s,2.8*s,0.4*s); c2.castShadow=true; g.add(c2);
    g.position.set(x,0,z); scene.add(g); colliders.push({x,z,hw:0.5,hd:0.5});
  }
  for(let i=0;i<340;i++){
    const x=(rnd()-0.5)*1240, z=(rnd()-0.5)*1240;
    const onRoad = ROAD_XS.some(r=>Math.abs(x-r)<14) || ROAD_XS.some(r=>Math.abs(z-r)<14);
    if(onRoad) continue;
    if(Math.abs(x)<60&&Math.abs(z)<60&&rnd()<0.6){ /* praça central */ }
    tree(x,z, 0.8+rnd()*0.7);
  }
  // postes de luz nas vias
  const lampPoleMat=new THREE.MeshStandardMaterial({color:0x455a64,roughness:0.6,metalness:0.5});
  const lampPositions=[]; // Fase 1: posicoes p/ o pool de luzes reais
  for(let i=0;i<110;i++){
    const vertical = rnd()>0.5;
    const line = ROAD_XS[rnd()*ROAD_XS.length|0];
    const along = (rnd()-0.5)*1150;
    const x = vertical? line+10.5 : along, z = vertical? along : line+10.5;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(0.1,0.14,6,6),lampPoleMat); pole.position.set(x,3,z); scene.add(pole);
    const hm=new THREE.MeshStandardMaterial({color:0xfff59d,emissive:0xffee88,emissiveIntensity:0});
    const head=new THREE.Mesh(new THREE.SphereGeometry(0.24,8,8),hm); head.position.set(x,6.05,z); scene.add(head); lampHeads.push(hm);
    lampPositions.push({x,z});
  }
  // Fase 1: pool de PointLights reais reciclados nos postes mais perto (0/4/8 por qualidade via setLampPool)
  const lampPool=[];
  for(let i=0;i<8;i++){ const pl=new THREE.PointLight(0xffd9a0,0,42,2); pl.visible=false; scene.add(pl); lampPool.push(pl); }
  let lampPoolActive=8, lampTimer=0;
  function setLampPool(n){ lampPoolActive=Math.max(0,Math.min(8, n|0)); }

  // ---- interior de casa (teleporte) em área isolada (900,900): quarto, sala, cozinha, banheiro, garagem ----
  const interior = new THREE.Group();
  const interiorColliders = [];
  {
    const wallMat=new THREE.MeshStandardMaterial({color:0xf3e5d8,roughness:0.9});
    const woodMat=new THREE.MeshStandardMaterial({color:0x8d6e63,roughness:0.8});
    const tileMat=new THREE.MeshStandardMaterial({color:0xb0bec5,roughness:0.6});
    const bathMat=new THREE.MeshStandardMaterial({color:0x81d4fa,roughness:0.5});
    const floor=new THREE.Mesh(new THREE.BoxGeometry(24,0.3,16), woodMat); floor.position.set(900,0.15,900); floor.receiveShadow=true; interior.add(floor);
    const kitchenFloor=new THREE.Mesh(new THREE.BoxGeometry(7,0.34,5), tileMat); kitchenFloor.position.set(908.5,0.16,894.5); interior.add(kitchenFloor);
    const bathFloor=new THREE.Mesh(new THREE.BoxGeometry(5.5,0.34,6), bathMat); bathFloor.position.set(909.2,0.16,905); interior.add(bathFloor);
    const rug=new THREE.Mesh(new THREE.BoxGeometry(4.4,0.36,3.2), new THREE.MeshStandardMaterial({color:0xb71c1c,roughness:1})); rug.position.set(899,0.17,898.5); interior.add(rug);
    const mkWall=(w,h,d,x,y,z,m)=>{ const mm=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); mm.position.set(x,y,z); mm.castShadow=mm.receiveShadow=true; interior.add(mm); return mm; };
    const iCol=(x,z,hw,hd)=>interiorColliders.push({x,z,hw,hd});
    // paredes externas (porta leste em z 899..901; abertura p/ garagem na parede norte x 904..906)
    mkWall(16,3.4,0.4,896,1.7,892,wallMat); mkWall(6,3.4,0.4,909,1.7,892,wallMat);
    mkWall(24,3.4,0.4,900,1.7,908,wallMat);
    mkWall(0.4,3.4,16,888,1.7,900,wallMat);
    mkWall(0.4,3.4,7,912,1.7,895.5,wallMat); mkWall(0.4,3.4,7,912,1.7,904.5,wallMat);
    mkWall(24,0.3,16,900,3.55,900,wallMat);
    // divisoria do quarto (x=895, porta z 898.5..902.5)
    mkWall(0.35,3.4,6.5,895,1.7,895.25,wallMat); mkWall(0.35,3.4,5.5,895,1.7,905.25,wallMat);
    iCol(895,895.25,0.4,3.4); iCol(895,905.25,0.4,2.9);
    // banheiro (SE): divisoria norte z=902 e oeste x=906.5 com porta
    mkWall(5.5,3.4,0.35,909.25,1.7,902,wallMat);
    mkWall(0.35,3.4,2,906.5,1.7,903,wallMat); mkWall(0.35,3.4,2.5,906.5,1.7,906.75,wallMat);
    iCol(909.25,902,2.9,0.4); iCol(906.5,903,0.4,1.1); iCol(906.5,906.75,0.4,1.4);
    // garagem anexa ao norte (x 900..912, z 884..892)
    const gFloor=new THREE.Mesh(new THREE.BoxGeometry(12,0.3,8), new THREE.MeshStandardMaterial({color:0x78909c,roughness:0.9})); gFloor.position.set(906,0.15,888); interior.add(gFloor);
    mkWall(0.4,3.2,8,900,1.6,888,wallMat); mkWall(0.4,3.2,8,912,1.6,888,wallMat); mkWall(12,3.2,0.4,906,1.6,884,wallMat);
    const roller=new THREE.Mesh(new THREE.BoxGeometry(6,2.6,0.15), new THREE.MeshStandardMaterial({color:0x90a4ae,roughness:0.5,metalness:0.7}));
    roller.position.set(904,1.5,884.1); interior.add(roller);
    for(let i=0;i<5;i++){ const slat=new THREE.Mesh(new THREE.BoxGeometry(6,0.08,0.05), new THREE.MeshStandardMaterial({color:0x607d8b})); slat.position.set(904,0.55+i*0.5,884.2); interior.add(slat); }
    const toolCab=new THREE.Mesh(new THREE.BoxGeometry(2.2,1.6,0.8), new THREE.MeshStandardMaterial({color:0xc62828,roughness:0.6})); toolCab.position.set(901.4,1.1,885.2); interior.add(toolCab); iCol(901.4,885.2,1.2,0.6);
    [[0,0],[1.2,0.4]].forEach(o=>{ const tire=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.16,8,16), new THREE.MeshStandardMaterial({color:0x151515,roughness:0.95})); tire.rotation.x=Math.PI/2; tire.position.set(910+o[0],0.35+o[1]*0.5,885.4); interior.add(tire); });
    // quarto: cama + criado + guarda-roupa fixo
    const bed=new THREE.Mesh(new THREE.BoxGeometry(2.0,0.65,3.0), new THREE.MeshStandardMaterial({color:0xffffff})); bed.position.set(890.8,0.62,896.5); bed.castShadow=true; interior.add(bed); iCol(890.8,896.5,1.1,1.6);
    const blanket=new THREE.Mesh(new THREE.BoxGeometry(2.05,0.28,1.9), new THREE.MeshStandardMaterial({color:0xc62828})); blanket.position.set(890.8,0.9,897.3); interior.add(blanket);
    const headboard=new THREE.Mesh(new THREE.BoxGeometry(2.0,1.4,0.18), woodMat); headboard.position.set(890.8,1.1,895.1); interior.add(headboard);
    const wardrobe=new THREE.Mesh(new THREE.BoxGeometry(1.3,2.8,2.6), new THREE.MeshStandardMaterial({color:0x6d4c41,roughness:0.8})); wardrobe.position.set(889.2,1.7,902.5); wardrobe.castShadow=true; interior.add(wardrobe); iCol(889.2,902.5,0.8,1.4);
    // sala: sofa + TV + abajur
    const sofa=new THREE.Mesh(new THREE.BoxGeometry(3.2,0.95,1.3), new THREE.MeshStandardMaterial({color:0x1565c0,roughness:0.9})); sofa.position.set(899,0.78,897.5); sofa.castShadow=true; interior.add(sofa); iCol(899,897.5,1.7,0.8);
    const tv=new THREE.Mesh(new THREE.BoxGeometry(2.6,1.5,0.12), new THREE.MeshStandardMaterial({color:0x10202e,emissive:0x2a6cb4,emissiveIntensity:0.9})); tv.position.set(899,1.9,892.7); interior.add(tv);
    const tvStand=new THREE.Mesh(new THREE.BoxGeometry(2.8,0.5,0.5), woodMat); tvStand.position.set(899,0.55,893.1); interior.add(tvStand);
    // cozinha: bancada, fogao (4 bocas), pia, geladeira
    const counter=new THREE.Mesh(new THREE.BoxGeometry(5.2,1.7,1.2), new THREE.MeshStandardMaterial({color:0xeceff1,roughness:0.5})); counter.position.set(908.6,1.15,893.1); counter.castShadow=true; interior.add(counter); iCol(908.6,893.4,2.7,0.8);
    const stove=new THREE.Mesh(new THREE.BoxGeometry(1.5,0.08,1.1), new THREE.MeshStandardMaterial({color:0x151515})); stove.position.set(909.3,2.03,893.1); interior.add(stove);
    [[-0.35,-0.25],[0.35,-0.25],[-0.35,0.25],[0.35,0.25]].forEach(o=>{ const b=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.17,0.04,14), new THREE.MeshStandardMaterial({color:0x37474f})); b.position.set(909.3+o[0],2.08,893.1+o[1]); interior.add(b); });
    const fridge=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.4,1.1), new THREE.MeshStandardMaterial({color:0xe0e0e0,roughness:0.35,metalness:0.5})); fridge.position.set(911.2,1.5,895.6); fridge.castShadow=true; interior.add(fridge); iCol(911.2,895.6,0.7,0.7);
    // mesa de jantar + cadeiras
    const table=new THREE.Mesh(new THREE.BoxGeometry(2.6,0.12,1.5), new THREE.MeshStandardMaterial({color:0x6d4c41})); table.position.set(902,1.05,902); table.castShadow=true; interior.add(table); iCol(902,902,1.4,0.9);
    [[-1,-0.5],[1,-0.5],[-1,0.5],[1,0.5]].forEach(o=>{ const leg=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.05,0.9,6),table.material); leg.position.set(902+o[0],0.55,902+o[1]); interior.add(leg); });
    // banheiro: chuveiro de vidro, vaso, pia
    const glass=new THREE.Mesh(new THREE.BoxGeometry(1.7,2.6,1.7), new THREE.MeshStandardMaterial({color:0x81d4fa,transparent:true,opacity:0.3,roughness:0.15}));
    glass.position.set(910.9,1.6,906.9); interior.add(glass); iCol(910.9,906.9,0.95,0.95);
    const showerHead=new THREE.Mesh(new THREE.CylinderGeometry(0.16,0.2,0.12,10), new THREE.MeshStandardMaterial({color:0xbdbdbd,metalness:0.7,roughness:0.3}));
    showerHead.position.set(910.9,2.75,906.9); interior.add(showerHead);
    const toilet=new THREE.Mesh(new THREE.BoxGeometry(0.7,0.95,0.75), new THREE.MeshStandardMaterial({color:0xffffff})); toilet.position.set(907.6,0.75,905.8); interior.add(toilet); iCol(907.6,905.8,0.5,0.5);
    // placas das zonas
    const mkSign=(txt,x,y,z,ry)=>{ const s=new THREE.Mesh(new THREE.PlaneGeometry(2.6,0.65), new THREE.MeshBasicMaterial({map:signTexture(txt,'#37474f'),side:THREE.DoubleSide})); s.position.set(x,y,z); s.rotation.y=ry; interior.add(s); };
    mkSign('QUARTO',891.5,2.7,908.2,Math.PI); mkSign('SALA',899,2.7,908.2,Math.PI);
    mkSign('COZINHA',908.5,2.7,908.2,Math.PI); mkSign('BANHO',909.2,2.7,902.3,0); mkSign('GARAGEM',906,2.9,884.3,0);
    const il=new THREE.PointLight(0xffe0b2,1.6,34); il.position.set(900,3,900); interior.add(il);
    const il2=new THREE.PointLight(0xffe0b2,1.0,22); il2.position.set(906,2.9,888); interior.add(il2);
    window.__interiorLight=il;
  }
  scene.add(interior);
  // esconder interior até visita: grupo visível só quando jogador perto (evita custo/sombra estranha)

  // ---- nuvens
  const clouds=new THREE.Group();
  const cloudMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:0.85});
  for(let i=0;i<22;i++){
    const c=new THREE.Group();
    for(let j=0;j<4;j++){ const s=new THREE.Mesh(new THREE.SphereGeometry(6+rnd()*8,8,6),cloudMat); s.position.set(j*9-14, rnd()*2, rnd()*6-3); s.scale.y=0.45; c.add(s); }
    c.position.set((rnd()-0.5)*1600, 120+rnd()*60, (rnd()-0.5)*1600); clouds.add(c);
  }
  scene.add(clouds);

  // ---- chuva (pontos)
  const rainGeo=new THREE.BufferGeometry();
  const rainPos=new Float32Array(1800*3);
  for(let i=0;i<1800;i++){ rainPos[i*3]=(Math.random()-0.5)*160; rainPos[i*3+1]=Math.random()*70; rainPos[i*3+2]=(Math.random()-0.5)*160; }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos,3));
  const rain=new THREE.Points(rainGeo, new THREE.PointsMaterial({color:0x9fd4ff,size:0.35,transparent:true,opacity:0.75}));
  rain.visible=false; scene.add(rain);

  // ---- marcadores de missão/quest (anéis)
  function makeRing(color){
    const g=new THREE.Group();
    const ring=new THREE.Mesh(new THREE.TorusGeometry(3.2,0.35,10,32), new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.9}));
    ring.rotation.x=Math.PI/2; ring.position.y=0.4; g.add(ring);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(0.5,0.9,26,10,1,true), new THREE.MeshBasicMaterial({color,transparent:true,opacity:0.16,side:THREE.DoubleSide,depthWrite:false}));
    beam.position.y=13; g.add(beam);
    const cone=new THREE.Mesh(new THREE.ConeGeometry(1.1,2.6,4), new THREE.MeshBasicMaterial({color}));
    cone.rotation.x=Math.PI; cone.position.y=7; g.add(cone);
    g.visible=false; scene.add(g);
    return {group:g, ring, cone, color};
  }
  const markers={ quest:null, gps:null, race:null };
  markers.quest=makeRing(0xffc400);
  markers.gps=makeRing(0x00e5ff);
  markers.race=makeRing(0xff1744);

  // ciclo de semáforos: retorna 'green'|'yellow'|'red' para eixo ns (vertical) / ew
  function lightState(axis, tSec){
    const c = tSec % 24;
    if(axis==='ns'){ if(c<9) return 'green'; if(c<11) return 'yellow'; return 'red'; }
    if(c>=13 && c<22) return 'green'; if(c>=22) return 'yellow'; return 'red';
  }

  let wetF=0; // Fase 1: 0 seco -> 1 molhado (suavizado no update, em tempo real)
  let wetLastNow=0, lampLastNow=0;
  const skyDay=new THREE.Color(0x87bfe8), skyNight=new THREE.Color(0x0b1026), skyDusk=new THREE.Color(0xf2a65a), skyRain=new THREE.Color(0x6f7f8c);
  const sunColDay=new THREE.Color(0xfff2cc), sunColLow=new THREE.Color(0xff9e57);

  function update(dt, timeMin, weather, playerPos, tSec){
    const hour = (timeMin%1440)/60;
    const dayF = clamp(Math.sin((hour-6)/12*Math.PI), 0, 1); // 6h..18h positivo
    const isDay = hour>5.8 && hour<18.6;
    const duskF = Math.max(0, 1-Math.abs(hour-18.3)*2.2) + Math.max(0,1-Math.abs(hour-6.2)*2.2);
    const sky = skyNight.clone().lerp(skyDay, Math.pow(dayF,0.7));
    if(duskF>0.25) sky.lerp(skyDusk, clamp(duskF,0,0.75));
    if(weather==='chuva'||weather==='tempestade') sky.lerp(skyRain,0.65);
    scene.background.copy(sky); scene.fog.color.copy(sky);
    if(scene.fog && scene.fog.isFogExp2) scene.fog.density = weather==='tempestade'?0.0075:(weather==='chuva'?0.0038:(weather==='nublado'?0.0022:0.0016));
    else if(scene.fog){ scene.fog.near = weather==='tempestade'?60:170; scene.fog.far = weather==='tempestade'?420:(weather==='chuva'?650:950); }
    const sunAngle = ((hour-6)/12)*Math.PI; // leste->oeste
    const sx = Math.cos(sunAngle)*260, sy = Math.max(14, Math.sin(sunAngle)*240 + 20);
    const px = playerPos? playerPos.x:0, pz = playerPos? playerPos.z:0;
    // degradê do céu acompanha o ciclo (topo mais escuro, horizonte claro)
    skyUniforms.topColor.value.copy(sky).multiplyScalar(0.55+dayF*0.25);
    skyUniforms.bottomColor.value.copy(sky).lerp(new THREE.Color(0xffffff),0.18+dayF*0.1);
    skyDome.position.set(px,0,pz);
    sun.position.set(px+sx, sy, pz-80);
    sun.target.position.set(px,0,pz);
    moon.position.set(px - sx*0.8, 200, pz+100);
    const night = 1-dayF;
    moon.intensity = night*0.55;
    const cloudDim = weather==='sol'?1:(weather==='nublado'?0.55:0.35);
    sun.intensity = (weather==='chuva'||weather==='tempestade'? 0.55 : 2.1) * Math.max(0.12, dayF) * cloudDim + (night*0.02);
    sun.color.copy(sunColDay).lerp(sunColLow, clamp(duskF,0,1)*0.8);
    hemi.intensity = 0.25 + dayF*0.75*(weather==='sol'?1:0.7);
    const lampOn = night>0.25 || weather==='tempestade';
    lampHeads.forEach(m=>{ m.emissiveIntensity = lampOn?2.2:0; });
    // Fase 1: sol no ceu (uniform), janelas acesas, asfalto molhado, pool de luzes de poste
    skyUniforms.sunDir.value.set(sx,sy,-80).normalize();
    skyUniforms.sunColor.value.copy(sun.color).multiplyScalar(clamp(dayF,0,1));
    const winGlow = clamp(night*1.4 - (weather==='chuva'||weather==='tempestade'?0.15:0), 0, 1) * (lampOn?1:0);
    facadeMats.forEach(m=>{ m.emissiveIntensity = winGlow*1.15; });
    const wetTarget = (weather==='chuva'||weather==='tempestade')?1:0;
    const nowMs=performance.now(); const rdt=wetLastNow?Math.min((nowMs-wetLastNow)/1000,1):0; wetLastNow=nowMs;
    wetF += (wetTarget-wetF)*Math.min(1, rdt*0.7);
    if(wetF>0.001 || wetTarget>0){
      wetMats.forEach(m=>{
        m.roughness = 0.9 - wetF*0.68;
        m.envMapIntensity = 0.45 + wetF*1.15;
        const g = 1 - wetF*0.38;
        m.color.setRGB(g,g,g);
      });
    }
    if(nowMs-lampLastNow>400){
      lampLastNow=nowMs;
      const near=[...lampPositions].sort((a,b)=>((a.x-px)**2+(a.z-pz)**2)-((b.x-px)**2+(b.z-pz)**2));
      lampPool.forEach((pl,i)=>{
        const on = lampOn && i<lampPoolActive && near[i];
        pl.visible = !!on;
        if(on) pl.position.set(near[i].x, 6.0, near[i].z);
      });
    }
    lampPool.forEach((pl,i)=>{ pl.intensity = (pl.visible? 1:0) * (lampOn? Math.max(0.15,night)*60 : 0); });
    clouds.children.forEach(c=>{ c.position.x += dt*1.6; if(c.position.x>900) c.position.x=-900; });
    cloudMat.opacity = weather==='sol'?0.7:0.95; cloudMat.color.set(weather==='sol'?0xffffff:0x9aa3ab);
    // chuva
    rain.visible = (weather==='chuva'||weather==='tempestade');
    if(rain.visible){
      rain.position.set(px,0,pz);
      const arr=rainGeo.attributes.position.array;
      const fall = weather==='tempestade'?55:34;
      for(let i=0;i<arr.length;i+=3){ arr[i+1]-=fall*dt; if(arr[i+1]<0) arr[i+1]=60+Math.random()*15; }
      rainGeo.attributes.position.needsUpdate=true;
    }
    // semáforos
    const ns = lightState('ns', tSec), ew = lightState('ew', tSec);
    trafficLights.forEach(tl=>{
      const st = tl.ns? ns: ew;
      tl.red.emissiveIntensity = st==='red'?2.4:0.05;
      tl.yellow.emissiveIntensity = st==='yellow'?2.4:0.05;
      tl.green.emissiveIntensity = st==='green'?2.4:0.05;
    });
    // marcadores flutuantes
    [markers.quest,markers.gps,markers.race].forEach(m=>{
      if(m && m.group.visible){ m.cone.position.y = 6.4+Math.sin(tSec*3)*0.7; m.cone.rotation.y+=dt*2; }
    });
    // interior visível só perto
    const nearInterior = playerPos && Math.hypot(playerPos.x-900,playerPos.z-900)<60;
    interior.visible = !!nearInterior;
    // letreiros sempre virados p/ jogador
    if(playerPos) poiSigns.forEach(({sign})=>{ sign.lookAt(playerPos.x, sign.position.y, playerPos.z); });
    if(window.__planeRef) { /* avião parado no pátio */ }
  }

  return { scene, camera, sun, hemi, colliders, poiSigns, trafficLights, markers, rain, interior, interiorColliders, sketchfabRoads,
    lightState, update, lampHeads, setLampPool, lampPool, wetMats, facadeMats, lampPositions,
    isNearIntersection(x,z){ return ROAD_XS.some(r=>Math.abs(x-r)<13) && ROAD_XS.some(r=>Math.abs(z-r)<13); },
    nearestIntersection(x,z){
      let best=null,bd=1e9;
      ROAD_XS.forEach(ix=>ROAD_XS.forEach(iz=>{ const d=Math.hypot(x-ix,z-iz); if(d<bd){bd=d;best={x:ix,z:iz,d};} }));
      return best;
    },
    speedLimitAt(x,z){
      if(Math.abs(Math.abs(x)-HIGHWAY)<20||Math.abs(Math.abs(z)-HIGHWAY)<20) return 110;
      return 60;
    },
  };
}

export function collideCircle(colliders, pos, radius){
  let hit=false;
  for(const c of colliders){
    const dx = pos.x-c.x, dz=pos.z-c.z;
    const ox = c.hw+radius-Math.abs(dx), oz=c.hd+radius-Math.abs(dz);
    if(ox>0 && oz>0){
      hit=true;
      if(ox<oz) pos.x += dx>0? ox : -ox; else pos.z += dz>0? oz : -oz;
    }
  }
  return hit;
}
