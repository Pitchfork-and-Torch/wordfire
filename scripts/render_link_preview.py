#!/usr/bin/env python3
"""Paint the Wordfire link-preview version line.

The campfire photo, titles, and footer address stay on
scripts/link-preview-base.png. This script only draws the version line.
The version number comes from VERSION. The codename comes from the
Codename line in README.md.
"""
from __future__ import annotations

import os
import shutil
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "scripts" / "link-preview-base.png"
VERSION_FILE = ROOT / "VERSION"
README = ROOT / "README.md"

CARD_SIZE = (1200, 630)
# Pinned to the 1200 x 630 base. Same origin as the previous version line.
STAMP_XY = (16, 598)
STAMP_SIZE = 19
STAMP_FILL = (232, 224, 213)


def read_version() -> str:
    text = VERSION_FILE.read_text(encoding="utf-8").strip()
    if not text or any(ch.isspace() for ch in text):
        raise SystemExit("VERSION must contain a single version token.")
    return text


def read_codename() -> str:
    for line in README.read_text(encoding="utf-8").splitlines():
        label = "**Codename:**"
        if line.startswith(label):
            name = line[len(label) :].strip()
            if name:
                return name
    raise SystemExit("README.md needs a line that starts with **Codename:**.")


def find_satoshi_bold() -> Path:
    names = ("Satoshi-Bold.otf", "Satoshi-Bold.ttf")
    direct = [
        Path(__file__).resolve().parent / "fonts",
        Path.home() / "design-assets" / "fontshare" / "satoshi" / "otf",
        Path.home() / "design-assets" / "fontshare" / "satoshi" / "ttf",
        Path.home() / "Library" / "Fonts",
        Path("/Library/Fonts"),
        Path("/usr/local/share/fonts"),
        Path("/usr/share/fonts"),
    ]
    windir = os.environ.get("WINDIR")
    if windir:
        direct.append(Path(windir) / "Fonts")
    for folder in direct:
        for name in names:
            path = folder / name
            if path.is_file():
                return path
    trees = [
        Path.home() / "design-assets" / "fontshare",
        Path.home() / ".local" / "share" / "fonts",
        Path("/usr/share/fonts"),
    ]
    if windir:
        trees.append(Path(windir) / "Fonts")
    for tree in trees:
        if not tree.is_dir():
            continue
        for name in names:
            match = next(tree.rglob(name), None)
            if match is not None:
                return match
    raise SystemExit(
        "Satoshi Bold was not found. Download Satoshi from Fontshare and "
        "place Satoshi-Bold.otf in scripts/fonts/. The font file is not "
        "part of this repo."
    )


def main() -> None:
    if not BASE.is_file():
        raise SystemExit("Missing scripts/link-preview-base.png.")
    version = read_version()
    codename = read_codename()
    label = f"Wordfire {version} {codename}"
    font = ImageFont.truetype(str(find_satoshi_bold()), STAMP_SIZE)
    card = Image.open(BASE).convert("RGB")
    if card.size != CARD_SIZE:
        raise SystemExit(f"Base image must be {CARD_SIZE[0]} x {CARD_SIZE[1]}.")
    stamped = card.copy()
    ImageDraw.Draw(stamped).text(STAMP_XY, label, font=font, fill=STAMP_FILL)

    public = ROOT / "public"
    png_path = public / "og.png"
    jpg_path = public / "og.jpg"
    stamped.save(png_path, "PNG", optimize=True)
    stamped.save(jpg_path, "JPEG", quality=90, subsampling=2, optimize=True)
    shutil.copyfile(png_path, public / "share-card.png")
    shutil.copyfile(jpg_path, public / "share-card.jpg")
    print(f"stamp: {label}")
    print(f"size: {stamped.size[0]} x {stamped.size[1]}")
    print("wrote public/og.jpg public/og.png public/share-card.jpg public/share-card.png")


if __name__ == "__main__":
    main()
