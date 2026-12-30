// Inspeciona GLBs listados num JSON {modelos:[{chave,slug}]} na pasta sketchfab-downloads.
// Uso: node sf-inspecionar-lista.mjs <lista.json> [pasta] [saida.json]
import fs from 'node:fs';
import path from 'node:path';
const lista = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).modelos;
const dir = process.argv[3] || 'sketchfab-downloads';
const outPath = process.argv[4] || null;
function parseGlb(buf) {
  if (buf.toString('ascii', 0, 4) !== 'glTF') return null;
  let off = 12, json = null;
  while (off < buf.length) { const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4); const chunk = buf.subarray(off + 8, off + 8 + len); if (type === 0x4E4F534A) json = JSON.parse(chunk.toString('utf8')); off += 8 + len; }
  return json;
}
const composeTRS = (t = [0, 0, 0], q = [0, 0, 0, 1], s = [1, 1, 1]) => {
  const [x, y, z, w] = q, x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
  return [(1 - (yy + zz)) * s[0], (xy + wz) * s[0], (xz - wy) * s[0], 0, (xy - wz) * s[1], (1 - (xx + zz)) * s[1], (yz + wx) * s[1], 0, (xz + wy) * s[2], (yz - wx) * s[2], (1 - (xx + yy)) * s[2], 0, t[0], t[1], t[2], 1];
};
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const tp = (m, p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]];
function sceneInfo(j) {
  const box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
  const grow = p => { for (let i = 0; i < 3; i++) { if (p[i] < box.min[i]) box.min[i] = p[i]; if (p[i] > box.max[i]) box.max[i] = p[i]; } };
  const walk = (idx, parent) => {
    const n = j.nodes[idx]; const local = n.matrix ? n.matrix : composeTRS(n.translation, n.rotation, n.scale); const world = mul(parent, local);
    if (n.mesh !== undefined) for (const p of j.meshes[n.mesh].primitives) { const acc = j.accessors[p.attributes.POSITION]; if (acc && acc.min && acc.max) for (let k = 0; k < 8; k++) grow(tp(world, [k & 1 ? acc.max[0] : acc.min[0], k & 2 ? acc.max[1] : acc.min[1], k & 4 ? acc.max[2] : acc.min[2]])); }
    for (const c of (n.children || [])) walk(c, world);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const r of j.scenes[j.scene ?? 0].nodes) walk(r, I);
  if (box.min[0] > 1e8) return null;
  return { dims: [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]].map(v => +v.toFixed(2)), min: box.min.map(v => +v.toFixed(2)), max: box.max.map(v => +v.toFixed(2)) };
}
const out = [];
for (const m of lista) {
  const p = path.join(dir, m.slug + '.glb');
  if (!fs.existsSync(p)) { console.log(m.chave.padEnd(15), m.slug, 'AUSENTE'); continue; }
  const buf = fs.readFileSync(p); const j = parseGlb(buf);
  if (!j) { console.log(m.chave, m.slug, 'NAO-GLB'); continue; }
  const imgs = (j.images || []).map(im => im.bufferView !== undefined ? j.bufferViews[im.bufferView].byteLength : 0);
  const maxImg = imgs.length ? Math.max(...imgs) : 0;
  const info = sceneInfo(j);
  const tris = Math.round((j.meshes || []).reduce((a, me) => a + me.primitives.reduce((b, pr) => b + (pr.indices !== undefined ? j.accessors[pr.indices].count : (j.accessors[pr.attributes.POSITION]?.count || 0)) / 3, 0), 0));
  const req = j.extensionsRequired || [], used = (j.extensionsUsed || []).filter(e => !req.includes(e));
  const ext = [...req.map(e => 'REQ:' + e), ...used.map(e => e.replace('KHR_', '').replace('EXT_', ''))].join(',');
  const mats = (j.materials || []).length, tex = (j.textures || []).length, trisStr = tris >= 1000 ? (tris / 1000).toFixed(0) + 'k' : String(tris);
  console.log([m.chave.padEnd(15), m.slug.padEnd(13), (buf.length / 1048576).toFixed(1).padStart(6) + 'MB', (trisStr + 't').padStart(7), (tex + 'tx/' + imgs.length + 'i').padStart(9), (maxImg / 1024).toFixed(0).padStart(5) + 'KB', (info ? info.dims.join('x') : '?').padEnd(20), 'm' + mats, ext.slice(0, 40)].join(' | '));
  out.push({ chave: m.chave, slug: m.slug, bytes: buf.length, tris, imgs: imgs.length, maxImg, dims: info?.dims, min: info?.min, max: info?.max, ext, materials: mats, textures: tex });
}
if (outPath) fs.writeFileSync(outPath, JSON.stringify(out, null, 1));
console.log('TOTAL', (out.reduce((a, o) => a + o.bytes, 0) / 1048576).toFixed(1), 'MB em', out.length, 'arquivos');
