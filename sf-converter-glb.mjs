// Converte um glTF (.gltf + .bin + imagens externas/data-uri) em um unico .glb.
// Uso: node sf-converter-glb.mjs <pasta-ou-scene.gltf> <saida.glb>
import fs from 'node:fs';
import path from 'node:path';

const src = process.argv[2], dst = process.argv[3];
if (!src || !dst) { console.error('uso: node sf-converter-glb.mjs <scene.gltf|pasta> <saida.glb>'); process.exit(1); }
const gltfPath = fs.statSync(src).isDirectory() ? path.join(src, 'scene.gltf') : src;
const base = path.dirname(gltfPath);
const j = JSON.parse(fs.readFileSync(gltfPath, 'utf8'));
const binParts = []; let total = 0;
const pad4 = () => { while (total % 4) { binParts.push(Buffer.alloc(1)); total++; } };
const addBuf = (buf) => { pad4(); const off = total; binParts.push(buf); total += buf.length; return off; };
const decodeUri = (uri) => {
  if (uri.startsWith('data:')) { const i = uri.indexOf(','); return Buffer.from(uri.slice(i + 1), 'base64'); }
  return fs.readFileSync(path.join(base, decodeURIComponent(uri)));
};
// buffers: concatena e reescreve byteOffsets dos bufferViews
const oldBuffers = j.buffers || [];
const bufBase = [];
for (const b of oldBuffers) { const data = b.uri ? decodeUri(b.uri) : Buffer.alloc(b.byteLength || 0); bufBase.push(addBuf(data)); }
for (const bv of (j.bufferViews || [])) { const b = bv.buffer ?? 0; bv.buffer = 0; bv.byteOffset = (bv.byteOffset || 0) + (bufBase[b] || 0); }
// imagens: uri -> bufferView embutido
for (const im of (j.images || [])) {
  if (im.uri !== undefined) {
    const data = decodeUri(im.uri);
    if (!im.mimeType) im.mimeType = /\.png$/i.test(im.uri) || im.uri.startsWith('data:image/png') ? 'image/png' : 'image/jpeg';
    const off = addBuf(data);
    j.bufferViews = j.bufferViews || []; j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: data.length });
    im.bufferView = j.bufferViews.length - 1; delete im.uri;
  }
}
pad4();
const bin = Buffer.concat(binParts, total);
j.buffers = [{ byteLength: bin.length }];
// remove extensoes de buffer uri
if (j.extensionsUsed) j.extensionsUsed = j.extensionsUsed.filter(e => e !== 'KHR_binary_glTF');
const jsStr = JSON.stringify(j); let js = Buffer.from(jsStr, 'utf8'); while (js.length % 4) js = Buffer.concat([js, Buffer.from(' ')]);
const totalLen = 12 + 8 + js.length + 8 + bin.length;
const out = Buffer.alloc(totalLen); let o = 0;
out.write('glTF', o); o += 4; out.writeUInt32LE(2, o); o += 4; out.writeUInt32LE(totalLen, o); o += 4;
out.writeUInt32LE(js.length, o); o += 4; out.write('JSON', o); o += 4; js.copy(out, o); o += js.length;
out.writeUInt32LE(bin.length, o); o += 4; out.write('BIN\0', o); o += 4; bin.copy(out, o);
fs.mkdirSync(path.dirname(dst), { recursive: true });
fs.writeFileSync(dst, out);
console.log(path.basename(gltfPath), '->', dst, out.length, 'bytes');
