#!/usr/bin/env python3
"""Apply EducAntay's existing symbol to generated Android launcher resources."""
from pathlib import Path
import copy
import re
import shutil
import subprocess
import tempfile
import xml.etree.ElementTree as ET

SVG = "http://www.w3.org/2000/svg"
ANDROID = Path("android/app")
RES = ANDROID / "src/main/res"
ET.register_namespace("", SVG)
ET.register_namespace("android", "http://schemas.android.com/apk/res/android")

def replace_once(text, pattern, replacement):
    new, count = re.subn(pattern, replacement, text, count=1)
    if count != 1:
        raise RuntimeError(f"Expected exactly one match: {pattern}")
    return new

def rasterize(svg, target, size):
    if shutil.which("rsvg-convert"):
        subprocess.run(["rsvg-convert", "-w", str(size), "-h", str(size), "-o", str(target), str(svg)], check=True)
    elif shutil.which("inkscape"):
        subprocess.run(["inkscape", str(svg), "--export-type=png", f"--export-filename={target}", f"--export-width={size}", f"--export-height={size}"], check=True)
    else:
        raise RuntimeError("Install librsvg2-bin or Inkscape")

def icon_svg(group, viewbox, white):
    root = ET.Element(f"{{{SVG}}}svg", {"viewBox": viewbox, "width": "512", "height": "512"})
    if white:
        x, y, w, h = viewbox.split()
        ET.SubElement(root, f"{{{SVG}}}rect", {"x":x, "y":y, "width":w, "height":h, "fill":"#ffffff"})
    root.append(copy.deepcopy(group))
    return ET.ElementTree(root)

def main():
    gradle = ANDROID / "build.gradle"
    text = gradle.read_text()
    text = replace_once(text, r"\bversionCode\s+\d+", "versionCode 2")
    text = replace_once(text, r'\bversionName\s+["\'][^"\']+["\']', 'versionName "1.0.1"')
    gradle.write_text(text)
    manifest = ANDROID / "src/main/AndroidManifest.xml"
    xml = ET.parse(manifest)
    application = xml.getroot().find("application")
    if application is None:
        raise RuntimeError("Android application manifest entry not found")
    application.set("{http://schemas.android.com/apk/res/android}allowBackup", "false")
    xml.write(manifest, encoding="utf-8", xml_declaration=True)

    original = ET.parse("public/educantay-logo.svg").getroot()
    group = original.find(f"{{{SVG}}}g")
    if group is None:
        raise RuntimeError("Original EducAntay symbol not found")
    with tempfile.TemporaryDirectory() as temp:
        temp = Path(temp)
        legacy, foreground = temp / "legacy.svg", temp / "foreground.svg"
        icon_svg(group, "145 -111 430 430", True).write(legacy, encoding="utf-8", xml_declaration=True)
        icon_svg(group, "60 -196 600 600", False).write(foreground, encoding="utf-8", xml_declaration=True)
        for density, scale in [("mdpi",1),("hdpi",1.5),("xhdpi",2),("xxhdpi",3),("xxxhdpi",4)]:
            folder = RES / f"mipmap-{density}"
            folder.mkdir(parents=True, exist_ok=True)
            rasterize(legacy, folder / "ic_launcher.png", int(48*scale))
            shutil.copyfile(folder / "ic_launcher.png", folder / "ic_launcher_round.png")
            rasterize(foreground, folder / "ic_launcher_foreground.png", int(108*scale))
    adaptive = RES / "mipmap-anydpi-v26"
    adaptive.mkdir(parents=True, exist_ok=True)
    content = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
  <background android:drawable="@android:color/white" />
  <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
'''
    for name in ("ic_launcher.xml", "ic_launcher_round.xml"):
        (adaptive / name).write_text(content)
    print("EducAntay version 1.0.1 (2): original symbol rendered at all Android densities.")

if __name__ == "__main__":
    main()
