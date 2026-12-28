"""Adds `iris` to docs/data/looks.json: for each lead's eye texture, the alpha-weighted mean luma (0..255) of the iris, the number the
game's own eye recolour divides by (recolour_own_eye in pengvin-gpu: a texel moves toward colour * Y / iris_Y). A number only, no game data.
usage: python3 tools/iris_y.py   (after looks.py; reads the game read only)"""
import json, os, sys
HOME = os.path.expanduser('~'); sys.path[:0] = [HOME + '/larp-test/cac-menu/tools/meshrender']
import gamedata as g, shade
HERE = os.path.dirname(os.path.abspath(__file__)); J = HERE + '/../docs/data/looks.json'; P = 'ttpf:data__ttdb__peds__ttdb_peds_'
EYES = {'player_story000_00_head_fr1_lat_000_m_eyes': '0_3:1766', 'player_story000_01_head_mr1_cau_000_m_eyes': '1_3:884'}
gd = g.GameData(); L = json.load(open(J)); out = {}
for name, ref in EYES.items():
    t = shade.load_texture(P + ref) * 255.0; a = t[:, :, 3] / 255.0; y = .299 * t[:, :, 0] + .587 * t[:, :, 1] + .114 * t[:, :, 2]
    w = float(a.sum()); assert w >= 1.0, name
    out[str(L['skin'][name][0])] = round(float((a * y).sum() / w), 3)
L['iris'] = out; json.dump(L, open(J, 'w'), separators=(',', ':')); print('iris mean luma by texture index', out)
