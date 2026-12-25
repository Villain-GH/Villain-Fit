"""Writes docs/data/models.json: where each model lies in the player's own packs.rpf. Numbers and names only, no game data.
usage: python3 tools/make_index.py   (reads the unpacked dump's index and our offline decoder in ~/larp-test, read only)"""
import collections, json, os, re, struct, sys, zlib
from multiprocessing import get_context
sys.path.insert(0, os.path.expanduser('~/larp-test/cac-menu/tools/meshrender'))
import drawable as d, gamedata as g
RPF = os.path.expanduser('~/Goose/packs.rpf'); ARCH = 'packs.rpf'; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../docs/data/models.json')
CAT = os.path.expanduser('~/vw-wt/keys-0.2.3-beta.3/mods/villain-wear/data/catalog-wear.tsv')
# body parts: whole upper and lower body, and the cuts the game has for clothes; never the add-on's parts
BODY = re.compile(r'^((hand|feet)_(fr1|mr1)_000_(?!.*tattooprojection)(?!.*_fp$)|player_story000_0[01]_(head|lashes|brows)|(lashesopen|lashesnatural|eyes|eyesgeneric)_(fr1|mr1)|mannequin)')
NEVER = re.compile(r'genital|nipple|tapepasties|piercingsmulti|hiddenpoly|bondage')
ents = []
def load():
    with open(os.path.join(g.G.RPF9, ARCH, 'index.jsonl')) as fh:
        for l in fh: e = json.loads(l); ents.append((e.get('src_off'), e.get('comp_len'), e.get('out_len', 0), e.get('magic', ''), e.get('kind')))
def one(a):
    """Best copy (most index data) of one model, read from the game's own file: [parts, geometries]"""
    name, where = a; dump = DUMP[0]; best = None
    for n in where:
        try: v, k = d.resource(dump, n); ge = d.find_geometries(v)
        except Exception: continue
        size = sum(x['ibsize'] for x in ge)
        if ge and (best is None or size > best[0]): best = (size, ge, k)
    if not best: return name, None
    _, ge, k = best; need = max(max(x['vb'] + x['vbsize'], x['ib'] + x['ibsize']) for x in ge); parts = []; got = 0
    while got < need and k < len(ents):
        o, c, n, _, kind = ents[k]
        if kind != 'zlib' or o is None: return name, None
        parts.append([o, c, n]); got += n; k += 1
    return name, [parts, [[x['vb'], x['vbsize'], x['ib'], x['ibsize']] for x in ge]]
DUMP = []
def init(): DUMP.append(d.Rpf9Dump(g.G.RPF9, ARCH))
if __name__ == '__main__':
    load(); mp = g.read_metaped_full(g.G.RPF9); dr = g.drawable_index(g.G.RPF9); names = collections.defaultdict(list)
    for v in dr.values():
        for arch, n, nm in v:
            if arch == ARCH: names[nm].append(n)
    items = []; want = {n for n in names if BODY.match(n) and not NEVER.search(n)}
    for l in open(CAT, encoding='utf-8'):
        if l[0] == '#': continue
        f = (l.rstrip('\n').split('\t') + [''] * 6)[:6]; b, els = g.base_record(mp, int(f[0], 16)); e = g.pick_element(els) if b is not None else None
        if not e or e['mesh'] not in dr: continue
        nm = dr[e['mesh']][0][2]
        if NEVER.search(nm) or nm not in names: continue
        want.add(nm); items.append([f[0], f[1], f[2], f[3], f[4], nm])
    print(len(items), 'items', len(want), 'models', flush=True)
    with get_context("fork").Pool(8, init) as p: res = dict(p.imap_unordered(one, [(n, names[n]) for n in sorted(want)], 8))
    ok = {n: r for n, r in res.items() if r}; order = sorted(ok); at = {n: i for i, n in enumerate(order)}
    # proof on the original file: every 40th part unpacks to its length
    bad = 0; parts = [p for n in order for p in ok[n][0]][::40]
    with open(RPF, 'rb') as fh:
        for o, c, n in parts:
            fh.seek(o)
            try: bad += len(zlib.decompress(fh.read(c))) != n
            except zlib.error: bad += 1
    # hair: the strands of each style (tools/hair works out which are whose): [offset, packed, unpacked, strands, points, where the points begin]
    hair = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'hair/hair.json')))
    out = {'game': '1.0.2.1', 'file': ARCH, 'size': os.path.getsize(RPF), 'models': [[n] + ok[n] for n in order], 'hair': {n: v for n, v in hair.items() if n in at}, 'items': [i[:5] + [at[i[5]]] for i in items if i[5] in at]}
    json.dump(out, open(OUT, 'w'), separators=(',', ':'), ensure_ascii=False)
    print(len(order), 'models kept,', len(res) - len(ok), 'not readable,', len(out['items']), 'items,', len(parts), 'parts checked,', bad, 'bad,', os.path.getsize(OUT), 'bytes')
