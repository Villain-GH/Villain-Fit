"""Writes docs/data/looks.json: each piece's colours, and where its patterns, prints and cloth relief lie in the player's own
.ttpf files. Numbers only, no game data.   usage: python3 tools/looks.py   (after make_index.py; reads the game read only)"""
import bisect, json, os, sys
HOME = os.path.expanduser('~'); sys.path[:0] = [HOME + '/larp-test/cac-menu/tools/meshrender', HOME + '/third-party/upstream-review-20261210/vise/scripts/stream-texture']
import gamedata as g, shade, ttpf as T
HERE = os.path.dirname(os.path.abspath(__file__)); GAME = HOME + '/Goose/'; PEDS = 'data/ttdb/peds/'
models = json.load(open(HERE + '/../docs/data/models.json')); gd = g.GameData()
files, pools, tex, at, skipped = [], {}, [], {}, set()
def pool(p):
    if p not in pools:
        d = pools[p] = T.read_pool_directory(GAME + p); d['vas'] = [c['va'] for c in d['chunks']]; files.append([p, os.path.getsize(GAME + p)]); d['file'] = len(files) - 1
    return pools[p]
def texture(ref):
    """-> index in tex, or None: another folder's file, or no level that is stored plainly"""
    if ref in at: return at[ref]
    at[ref] = None; _, vol, i = ref.split(':'); p = vol.replace('__', '/') + '.ttpf'
    if p.startswith(PEDS):
        d = pool(p); f = T.descriptor_fields(d['records'][int(i)])
        if f['format'] in (71, 72, 77, 78, 80, 83, 98, 99):
            small = T.tile_for_mode(f['mode']) == 4096; L = T.Layout(f['width'], f['height'], f['mips'], f['format'], 4096 if small else 65536)
            for first in range(f['mips']):
                end = max(l.offset + l.region for l in L.levels[first:]); a = bisect.bisect_right(d['vas'], f['base']) - 1; parts = []
                while a < len(d['chunks']) and d['chunks'][a]['va'] < f['base'] + end: parts.append(d['chunks'][a]); a += 1
                if all(c['codec'] in (0, 8) for c in parts) and min(f['width'], f['height']) >> first >= 4:
                    tex.append([d['file'], f['format'], f['width'], f['height'], f['mips'], int(small), first, [[c['off'], c['end'] - c['off'] - c['pad'], c['size'], c['va'] - f['base']] for c in parts]]); at[ref] = len(tex) - 1; break
    if at[ref] is None: skipped.add(ref)
    return at[ref]
def clear_border(ref):
    a = shade.load_texture(ref)[:, :, 3] > .1; return not (a[0].any() or a[-1].any() or a[:, 0].any() or a[:, -1].any())
hexa = lambda c: bytes(c).hex(); looks, relief, border, sheet = {}, {}, {}, {}
# the leads' own skin, face and eyes: [painted sheet, relief], from the body pieces the title gives them (LUCIA_BODY, JASON_BODY)
P = 'ttpf:data__ttdb__peds__ttdb_peds_'; LF, JF = ('0_3:2740', '0_3:2916'), ('0_3:5003', '1_3:4657')
SKIN = {'player_story000_00_head_fr1_lat_000_m': ('2_3:3595', '0_3:3879'), 'player_story000_00_head_fr1_lat_000_m_eyes': ('0_3:1766', None), 'hand_fr1_000_full': ('1_3:2450', '2_3:3949'), 'feet_fr1_000_full': LF, 'feet_fr1_000_shortshigh_a02': LF,
        'player_story000_01_head_mr1_cau_000_m': ('1_3:5042', '2_3:2536'), 'player_story000_01_head_mr1_cau_000_m_eyes': ('1_3:884', None), 'hand_mr1_000_nude_cull': ('3_3:4827', '0_3:3550'), 'feet_mr1_000_nude_cull': JF, 'feet_mr1_000_shortsmid_a02': JF}
skin = {k: [texture(P + a), texture(P + b) if b else None] for k, (a, b) in SKIN.items()}
for it in models['items']:
    r = gd.recipe(it[0]); m = gd.mesh_of(it[0])
    if m and it[5] not in relief:
        n = gd.texref(m[1]['normal']); relief[it[5]] = texture(n[0]) if n else None
    if not r:   # no colours of its own: a painted sheet, where the garment has one
        z = gd.texref(m[1]['zone']) if m else None
        if z and shade.is_srgb(z[1]) and z[1]['width'] >= 64 and it[5] not in sheet: sheet[it[5]] = texture(z[0])
        continue
    layers = []
    for j, (ref, man, col) in enumerate(r['layers']):
        t = texture(ref); art = j == 0 and shade.is_srgb(man) and (col[3] == 0 or r['flags'] & 8)
        if t is not None and (art or col[3]): layers.append([t, '' if art else hexa(col)])
    look = [hexa(r['colour']), layers]
    if r['decal'] and (t := texture(r['decal'][0])) is not None:
        ref, man = r['decal']; art = shade.is_srgb(man) and bool(r['flags'] & 0x880)
        if ref not in border: border[ref] = clear_border(ref)
        # 1: one print on the chest, when the artwork leaves the sheet's border clear (a logo, not an all-over sheet) and the garment's own layout is not a single sheet (the page looks at that). A second print colour does not make it a sheet (12-28: POLLO DIABLO tee)
        look += [t, [] if art else [hexa(c[:3]) for c in r['decal_cols']], int(not r['flags'] & 0x880 and border[ref])]
    looks[it[0]] = look
out = {'files': files, 'tex': tex, 'relief': {k: v for k, v in relief.items() if v is not None}, 'sheet': {k: v for k, v in sheet.items() if v is not None}, 'skin': skin, 'looks': looks}
p = HERE + '/../docs/data/looks.json'; json.dump(out, open(p, 'w'), separators=(',', ':'))
json.dump({v: k for k, v in at.items() if v is not None}, open(sys.argv[1], 'w')) if len(sys.argv) > 1 else None   # (for the check: which exported picture each one is)
print(len(looks), 'looks,', len(out['sheet']), 'painted sheets,', skin, len(tex), 'textures,', sum(t[6] > 0 for t in tex), 'from a smaller level,', len(skipped), 'left out,', len(out['relief']), 'reliefs,', os.path.getsize(p), 'bytes', files)
