#!/usr/bin/env python3
"""Draws the example pictures of the face-from-a-photo tips (docs/tips/*.svg): plain drawn faces, no photographs of anyone."""
import os
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs", "tips")
SKIN, HAIR = "#e0b48f", "#3b2a20"

def face(feat="", head="", over=""):
    """One figure on a 160 x 200 card. feat: transform of the features, head: transform of the head and hair, over: drawn on top."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 200" width="160" height="200">
<rect width="160" height="200" fill="#2a2438"/>
<g transform="{head}">
<ellipse cx="80" cy="212" rx="64" ry="40" fill="#5b4f70"/><rect x="67" y="138" width="26" height="34" fill="#c99b76"/>
<ellipse cx="80" cy="92" rx="40" ry="52" fill="{SKIN}"/>
<path d="M39 90 C34 34 126 34 121 90 C112 62 48 62 39 90Z" fill="{HAIR}"/>
<g transform="{feat}">
<path d="M56 80 L72 77 M88 77 L104 80" stroke="{HAIR}" stroke-width="3.4" stroke-linecap="round" fill="none"/>
<ellipse cx="64" cy="92" rx="8" ry="4.6" fill="#fff"/><ellipse cx="96" cy="92" rx="8" ry="4.6" fill="#fff"/>
<circle cx="64" cy="92" r="3.3" fill="#4a3a2a"/><circle cx="96" cy="92" r="3.3" fill="#4a3a2a"/>
<path d="M80 96 L75 116 Q80 120 85 116" stroke="#b07f5c" stroke-width="2.2" fill="none" stroke-linecap="round"/>
<path d="M68 133 Q80 140 92 133" stroke="#9c4a4a" stroke-width="3.4" fill="none" stroke-linecap="round"/>
</g></g>{over}
</svg>
'''

CARDS = {
  "good": face(),
  "turned": face(feat="translate(22 0) translate(80 0) scale(0.62 1) translate(-80 0)", head=""),
  "down": face(feat="translate(0 17) translate(0 92) scale(1 0.8) translate(0 -92)"),
  "hat": face(over='<path d="M36 80 C36 30 124 30 124 80 L150 84 L150 90 L36 90Z" fill="#1d3a5c"/><rect x="48" y="86" width="30" height="16" rx="4" fill="#0c0c10"/><rect x="82" y="86" width="30" height="16" rx="4" fill="#0c0c10"/><rect x="76" y="91" width="8" height="3" fill="#0c0c10"/>'),
  "shadow": face(over='<clipPath id="c"><ellipse cx="80" cy="92" rx="40" ry="52"/></clipPath><rect x="80" y="30" width="60" height="130" fill="#000" opacity=".62" clip-path="url(#c)"/>'),
  "far": face(head="translate(52 104) scale(.36) translate(-80 -92)"),
  "hair": face(over=f'<path d="M44 60 C50 100 60 120 52 140 L64 140 C64 110 70 90 74 62Z M116 60 C110 100 100 120 108 140 L96 140 C96 110 90 90 86 62Z M50 62 C70 98 90 98 110 62 L110 70 C90 108 70 108 50 70Z" fill="{HAIR}"/>'),
}
os.makedirs(OUT, exist_ok=True)
for name, svg in CARDS.items():
    open(os.path.join(OUT, name + ".svg"), "w").write(svg)
print(len(CARDS), "cards in", os.path.normpath(OUT))
