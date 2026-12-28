#!/usr/bin/env python3
"""Writes docs/data/skin.json: the typical colour (sRGB 0..255, the median of the lit texels) of each lead's own head, upper body and lower body skin sheet,
the colours the skin tone controls start from. Numbers only, no game data.   usage: python3 tools/skin_base.py   (reads the game read only)"""
import json, os, sys
import numpy as np
HOME = os.path.expanduser('~'); sys.path[:0] = [HOME + '/larp-test/cac-menu/tools/meshrender']
import gamedata as g, shade
HERE = os.path.dirname(os.path.abspath(__file__)); P = 'ttpf:data__ttdb__peds__ttdb_peds_'
SHEETS = {'lucia': {'head': '2_3:3595', 'upper': '1_3:2450', 'lower': '0_3:2740'}, 'jason': {'head': '1_3:5042', 'upper': '3_3:4827', 'lower': '0_3:5003'}}
gd = g.GameData(); out = {}
for who, zones in SHEETS.items():
    out[who] = {}
    for zone, ref in zones.items():
        t = shade.load_texture(P + ref); rgb = t[:, :, :3].reshape(-1, 3); a = t[:, :, 3].reshape(-1); y = rgb @ np.array([.299, .587, .114])
        ok = (a > .5) & (y > .12) & (y < .95); out[who][zone] = [int(round(float(np.median(rgb[ok, k])) * 255)) for k in range(3)]; print(who, zone, out[who][zone], 'texels', int(ok.sum()), 'of', len(a))
json.dump(out, open(HERE + '/../docs/data/skin.json', 'w'), separators=(',', ':')); print('wrote docs/data/skin.json')
