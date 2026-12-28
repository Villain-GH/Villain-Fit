#!/usr/bin/env python3
"""Writes docs/data/rig.json: for each lead's head drawable and each of its geometries, the palette index of the bones the face sliders move
(the index a vertex's skin stream uses; the palette is the drawable's sorted list of bone-id hashes). Numbers only, no game data.
usage: python3 tools/rig.py   (reads the game read only; needs the offline decoder in ~/larp-test)"""
import json, os, struct, sys
import numpy as np
HOME = os.path.expanduser('~'); sys.path[:0] = [HOME + '/larp-test/cac-menu/tools/meshrender']
import gamedata as g, drawable as d
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/../docs/data/rig.json'
def joaat(s):
    h = 0
    for c in s.lower().encode(): h = (h + c) & 0xffffffff; h = (h + (h << 10)) & 0xffffffff; h ^= h >> 6
    h = (h + (h << 3)) & 0xffffffff; h ^= h >> 11; h = (h + (h << 15)) & 0xffffffff
    return h
BONES = ['bm_head', 'bm_throat2', 'bm_l_mastoid2', 'bm_r_mastoid2', 'bm_occipitalis', 'earrig_l_canal', 'earrig_r_canal', 'earrig_l_lobe', 'earrig_r_lobe']
HEADS = ['player_story000_00_head_fr1_lat_000_m', 'player_story000_01_head_mr1_cau_000_m']
gd = g.GameData(); dump = d.Rpf9Dump(g.G.RPF9, 'packs.rpf'); out = {}
def runs(ws, least=15):
    found, i = [], 0
    while i < len(ws) - 1:
        j = i
        while j + 1 < len(ws) and ws[j + 1] > ws[j]: j += 1
        if j - i + 1 >= least: found.append((i, j - i + 1))
        i = j + 1
    return found
for name in HEADS:
    best = None   # the level of detail the site draws: the entry with the most triangles
    for _, n, _ in gd.dr.get(g.murmur3_64(name)):
        v, k = d.resource(dump, n); t = sum(x['tris'] for x in d.find_geometries(v))
        if best is None or t > best[0]: best = (t, n)
    n = best[1]; v, k = d.resource(dump, n); ws = struct.unpack_from('<%dI' % (len(v) // 4), v, 0)
    pals = [[h for h in ws[a:a + ln] if h] for a, ln in runs(ws)]; geos = d.find_geometries(v)   # a run may begin with the zero word before the list
    assert len(pals) == len(geos), (name, len(pals), len(geos))
    entry = []
    for gi, gdsc in enumerate(geos):
        pal = pals[gi]; entry.append({b: pal.index(joaat(b)) for b in BONES if joaat(b) in pal}); print(name[-30:], 'entry', n, 'geo', gi, 'palette', len(pal), entry[-1])
        # check: the skin streams (slots 6, 7 weights, 9 and 8 indices) put each bone where it belongs
        P = d.physical(dump, k, max(x['vb'] + x['vbsize'] for x in geos)); x = P[gdsc['vb']:gdsc['vb'] + gdsc['vbsize']]; nv, slots = d.vb_layout(x); pos = d.positions(x, nv)
        def col(sl, dt, w): o, t = slots[sl]; return np.frombuffer(x, dtype=dt, count=nv * w, offset=o).reshape(nv, w)
        w6, w7, i9, i8 = col(6, np.uint8, 4).astype(float), col(7, np.uint8, 4).astype(float), col(9, np.uint32, 4), col(8, np.uint16, 8)
        assert (w6.sum(1) + w7.sum(1) == 255).all(), 'weights do not sum to 255'
        W = np.zeros((nv, len(pal)))
        for j in range(4):
            np.add.at(W, (np.arange(nv), np.clip(i9[:, j], 0, len(pal) - 1)), w6[:, j] / 255); np.add.at(W, (np.arange(nv), np.clip(i8[:, 2 * j], 0, len(pal) - 1)), w7[:, j] / 255)
        for b, i in entry[-1].items(): m = W[:, i]; print('     %-16s weight %7.1f centre %s' % (b, m.sum(), ((pos * m[:, None]).sum(0) / max(m.sum(), 1e-9)).round(3)))
    out[name] = entry
json.dump(out, open(OUT, 'w'), separators=(',', ':')); print('wrote', OUT)
