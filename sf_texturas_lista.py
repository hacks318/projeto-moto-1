# -*- coding: utf-8 -*-
# Reduz texturas embutidas de GLBs de uma lista JSON para no maximo --max px (default 1024),
# recomprime PNG grande sem transparencia para JPEG. Reescreve os GLBs (rodar sf_compactar_glb.py depois).
# Uso: python sf_texturas_lista.py <lista.json> <pasta> [--max N] [--fix] [--png-over KB]
import json, struct, io, os, sys
from PIL import Image

args = sys.argv[1:]
lista_path = args[0]; pasta = args[1]
maxdim = int(args[args.index('--max') + 1]) if '--max' in args else 1024
fix = '--fix' in args
png_over = int(args[args.index('--png-over') + 1]) if '--png-over' in args else 130000

def ler_glb(p):
    b = open(p, 'rb').read()
    jl = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack_from('<I', b, off)[0]
    bin_ = bytearray(b[off + 8:off + 8 + bl])
    return j, bin_

def gravar_glb(p, j, bin_):
    while len(bin_) % 4: bin_.append(0)
    j['buffers'][0]['byteLength'] = len(bin_)
    js = json.dumps(j, separators=(',', ':')).encode('utf-8')
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(bin_)
    with open(p, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, total))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js)
        f.write(struct.pack('<I', len(bin_)) + b'BIN\x00' + bytes(bin_))

def tem_alpha(img):
    if img.mode in ('RGBA', 'LA'):
        a = img.getchannel('A')
        return a.getextrema()[0] < 250
    if img.mode == 'P' and 'transparency' in img.info:
        return True
    return False

lista = json.load(open(lista_path, encoding='utf-8'))['modelos']
for m in lista:
    p = os.path.join(pasta, m['slug'] + '.glb')
    if not os.path.exists(p): continue
    j, bin_ = ler_glb(p)
    imgs = j.get('images', [])
    if not imgs: continue
    hist = {}; alterou = False; tot_antes = 0; tot_depois = 0
    for idx, im in enumerate(imgs):
        if 'bufferView' not in im: continue
        bv = j['bufferViews'][im['bufferView']]
        o = bv.get('byteOffset', 0); n = bv['byteLength']
        data = bytes(bin_[o:o + n])
        try: img = Image.open(io.BytesIO(data))
        except Exception as e:
            hist['erro'] = hist.get('erro', 0) + 1; continue
        w, h = img.size; tot_antes += n
        chave = '%dx%d' % (w, h); hist[chave] = hist.get(chave, 0) + 1
        novo = None; novo_mime = im.get('mimeType', 'image/png')
        needs_resize = max(w, h) > maxdim
        # PNG grande sem transparencia -> JPEG (mesmo tamanho)
        if not needs_resize and n > png_over and img.format == 'PNG' and not tem_alpha(img):
            novo = img.convert('RGB'); novo_mime = 'image/jpeg'
        if needs_resize:
            sc = float(maxdim) / max(w, h)
            nw, nh = max(1, round(w * sc)), max(1, round(h * sc))
            alpha = tem_alpha(img)
            base = img.convert('RGBA' if alpha else 'RGB')
            novo = base.resize((nw, nh), Image.LANCZOS); novo_mime = 'image/png' if alpha else 'image/jpeg'
        if novo is None:
            tot_depois += n; continue
        buf = io.BytesIO()
        if novo_mime == 'image/jpeg': novo.convert('RGB').save(buf, 'JPEG', quality=84, optimize=True)
        else: novo.convert('RGBA').save(buf, 'PNG', optimize=True)
        nb = buf.getvalue()
        if len(nb) >= n and not needs_resize:
            tot_depois += n; continue
        while len(bin_) % 4: bin_.append(0)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(bin_), 'byteLength': len(nb)})
        bin_ += nb
        im['bufferView'] = len(j['bufferViews']) - 1; im['mimeType'] = novo_mime
        tot_depois += len(nb); alterou = True
        if fix: print('   %s img%d %dx%d -> %dx%d %s (%d -> %d bytes)' % (m['slug'], idx, w, h, novo.size[0], novo.size[1], novo_mime, n, len(nb)))
    if alterou and fix: gravar_glb(p, j, bin_)
    resumo = ' '.join('%s x%d' % kv for kv in sorted(hist.items(), key=lambda kv: -kv[1])[:5])
    print('%-13s %-14s imgs=%3d %6.1fMB -> %6.1fMB %s | %s' % (m['chave'], m['slug'], len(imgs), tot_antes / 1048576.0, tot_depois / 1048576.0, '(GRAVADO)' if alterou and fix else '', resumo))
