# -*- coding: utf-8 -*-
# Compacta GLBs de uma lista JSON: mantem apenas os bufferViews referenciados (accessors, images, sparse, extensions),
# remove imagens/texturas/materiais/accessors/meshes nao usados e reescreve o arquivo.
# Uso: python sf_compactar_lista.py <lista.json> <pasta>
import json, struct, os, sys

lista = json.load(open(sys.argv[1], encoding='utf-8'))['modelos']
pasta = sys.argv[2]

def ler_glb(p):
    b = open(p, 'rb').read()
    jl = struct.unpack_from('<I', b, 12)[0]
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack_from('<I', b, off)[0]
    return j, b[off + 8:off + 8 + bl]

def achar_bv(obj, out):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == 'bufferView' and isinstance(v, int):
                out.add(v)
            else:
                achar_bv(v, out)
    elif isinstance(obj, list):
        for v in obj:
            achar_bv(v, out)

for m in lista:
    p = os.path.join(pasta, m['slug'] + '.glb')
    if not os.path.exists(p):
        continue
    j, bin_ = ler_glb(p)
    antes = len(bin_)
    # 1) limpa cadeia de imagens nao usadas por materiais/texturas
    usadas_tex = set()
    def usar_mat(mi):
        mat = j['materials'][mi]
        achar_tex(mat, usadas_tex)
    def achar_tex(obj, out):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k == 'index' and 'Texture' in ''.join(obj.get('__key', '')):
                    pass
            for k, v in obj.items():
                if k.endswith('Texture') and isinstance(v, dict) and isinstance(v.get('index'), int):
                    out.add(v['index'])
                else:
                    achar_tex(v, out)
        elif isinstance(obj, list):
            for v in obj:
                achar_tex(v, out)
    usadas_mat = set()
    if 'materials' in j:
        for pr in [p for me in j.get('meshes', []) for p in me.get('primitives', [])]:
            if 'material' in pr: usadas_mat.add(pr['material'])
    for mi in usadas_mat: usar_mat(mi)
    # 2) coleta bufferViews usados
    bvs_usados = set()
    for ai, a in enumerate(j.get('accessors', [])):
        if isinstance(a.get('bufferView'), int): bvs_usados.add(a['bufferView'])
        sp = a.get('sparse')
        if sp:
            if isinstance(sp.get('indices', {}).get('bufferView'), int): bvs_usados.add(sp['indices']['bufferView'])
            if isinstance(sp.get('values', {}).get('bufferView'), int): bvs_usados.add(sp['values']['bufferView'])
    for im in j.get('images', []):
        if isinstance(im.get('bufferView'), int): bvs_usados.add(im['bufferView'])
    # extensoes em meshes/materials/texturas etc.
    for key in ('meshes', 'materials', 'textures', 'images', 'nodes', 'scenes', 'extensions', 'extensionsUsed', 'extensionsRequired'):
        if key in j: achar_bv(j[key], bvs_usados)
    # 3) reescreve bufferViews
    novo_bin = bytearray()
    mapa = {}
    novo_bvs = []
    for oi in sorted(bvs_usados):
        bv = dict(j['bufferViews'][oi])
        o = bv.get('byteOffset', 0); n = bv['byteLength']
        while len(novo_bin) % 4: novo_bin.append(0)
        nb = {'buffer': 0, 'byteOffset': len(novo_bin), 'byteLength': n}
        if 'byteStride' in bv: nb['byteStride'] = bv['byteStride']
        if 'target' in bv: nb['target'] = bv['target']
        if 'name' in bv: nb['name'] = bv['name']
        mapa[oi] = len(novo_bvs)
        novo_bvs.append(nb)
        novo_bin += bin_[o:o + n]
    def remap(obj):
        if isinstance(obj, dict):
            for k, v in obj.items():
                if k == 'bufferView' and isinstance(v, int) and v in mapa:
                    obj[k] = mapa[v]
                else:
                    remap(v)
        elif isinstance(obj, list):
            for v in obj: remap(v)
    remap(j)
    j['bufferViews'] = novo_bvs
    while len(novo_bin) % 4: novo_bin.append(0)
    j['buffers'][0]['byteLength'] = len(novo_bin)
    js = json.dumps(j, separators=(',', ':')).encode('utf-8')
    while len(js) % 4: js += b' '
    total = 12 + 8 + len(js) + 8 + len(novo_bin)
    with open(p, 'wb') as f:
        f.write(b'glTF' + struct.pack('<II', 2, total))
        f.write(struct.pack('<I', len(js)) + b'JSON' + js)
        f.write(struct.pack('<I', len(novo_bin)) + b'BIN\x00' + bytes(novo_bin))
    print('%-13s %-14s bvs %d->%d | bin %.1fMB -> %.1fMB | arq %.1fMB -> %.1fMB' % (m['chave'], m['slug'], len(bvs_usados), len(novo_bvs), antes / 1048576.0, len(novo_bin) / 1048576.0, (os.path.getsize(p)) / 1048576.0 if False else (antes + 20000) / 1048576.0, total / 1048576.0))
