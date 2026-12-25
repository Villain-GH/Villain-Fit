"""Local test server: the site, and /packs.rpf by byte range from this PC only (127.0.0.1)."""
import http.server, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../docs'); RPF = '/mnt/game/Games/Goose/packs.rpf'
class H(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a): super().__init__(*a, directory=ROOT)
    def log_message(s, *a): pass
    def end_headers(s): s.send_header('Cache-Control', 'no-store'); super().end_headers()
    def do_GET(s):
        if s.path != '/packs.rpf': return super().do_GET()
        m = re.fullmatch(r'bytes=(\d+)-(\d+)', s.headers.get('Range', '')); a, b = map(int, m.groups()) if m else (0, 0); n = min(b - a + 1, 16 << 20)
        with open(RPF, 'rb') as f: f.seek(a); d = f.read(n)
        s.send_response(206); s.send_header('Content-Range', f'bytes {a}-{a+len(d)-1}/{os.path.getsize(RPF)}'); s.send_header('Content-Length', str(len(d))); s.end_headers(); s.wfile.write(d)
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1])), H).serve_forever()
