#!/usr/bin/env python3
"""Generate the self-contained chart glyph table from an OFL/DejaVu font.
Optional maintenance tool: python -m pip install fonttools.
Usage: python scripts/generate-assessment-glyphs.py /path/to/DejaVuSans.ttf
"""
import json
import sys
from pathlib import Path

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

font = TTFont(sys.argv[1])
glyphs = font.getGlyphSet()
cmap = font.getBestCmap()
# Latin (including Spanish, accented letters), Greek, scientific notation,
# common punctuation, currency and mathematical symbols.
ranges = [(0x20, 0x024f), (0x0370, 0x03ff), (0x2000, 0x20cf), (0x2100, 0x22ff)]
entries = []
for code, name in sorted(cmap.items()):
    if not any(a <= code <= b for a, b in ranges):
        continue
    pen = SVGPathPen(glyphs)
    glyphs[name].draw(pen)
    entries.append(f" {code}:" + json.dumps([glyphs[name].width, pen.getCommands()], separators=(",", ":")) + ",")
target = Path(__file__).resolve().parents[1] / "lib" / "assessment-visual-glyphs.ts"
target.write_text(
    "// Generated from DejaVu Sans. License: docs/assessment-glyph-license.txt.\n"
    "// Glyph advance and outline; no runtime fonts or dependencies required.\n"
    f"export const glyphUnits={font['head'].unitsPerEm};\n"
    "export const glyphs:Record<number,readonly [number,string]>={\n"
    + "\n".join(entries) + "\n};\n",
    encoding="utf-8",
)
