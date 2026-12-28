#!/usr/bin/env python3
"""Render Farmer-to-World SVG source files to exact-dimension Play Store PNGs."""

from pathlib import Path
from io import BytesIO
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
SVG_DIR = ROOT / "svg"

TARGETS = [
    ("icon-master.svg", "icon-1024.png", 1024, 1024, "RGB"),
    ("icon-master.svg", "icon-512.png", 512, 512, "RGB"),
    ("adaptive-icon-foreground.svg", "adaptive-icon-foreground.png", 1024, 1024, "RGBA"),
    ("adaptive-icon-background.svg", "adaptive-icon-background.png", 1024, 1024, "RGB"),
    ("splash.svg", "splash.png", 1284, 2778, "RGB"),
    ("feature-graphic.svg", "feature-graphic.png", 1024, 500, "RGB"),
]


def render_all() -> None:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for svg_name, out_name, width, height, mode in TARGETS:
            svg_path = SVG_DIR / svg_name
            svg_markup = svg_path.read_text(encoding="utf-8")
            html = (
                "<!DOCTYPE html><html><head><meta charset='utf-8'>"
                "<style>"
                "html,body{margin:0;padding:0;background:transparent;overflow:hidden;}"
                f"svg{{display:block;width:{width}px;height:{height}px;}}"
                "</style></head>"
                f"<body>{svg_markup}</body></html>"
            )
            page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
            page.set_content(html, wait_until="load")
            png_bytes = page.screenshot(omit_background=(mode == "RGBA"))
            page.close()

            img = Image.open(BytesIO(png_bytes))
            if img.size != (width, height):
                img = img.resize((width, height), Image.Resampling.LANCZOS)

            if mode == "RGB":
                if img.mode == "RGBA":
                    bg = Image.new("RGB", img.size, (19, 91, 69))
                    bg.paste(img, mask=img.split()[3])
                    img = bg
                elif img.mode != "RGB":
                    img = img.convert("RGB")
            else:
                img = img.convert("RGBA")

            out_path = ROOT / out_name
            img.save(out_path, format="PNG", optimize=True)
            print(f"wrote {out_name:32s} {img.size[0]}x{img.size[1]}, mode={img.mode}, bytes={out_path.stat().st_size}")

            if out_name == "adaptive-icon-foreground.png":
                bbox = img.getbbox()
                if bbox:
                    left, top, right, bottom = bbox
                    w_pct = (right - left) / width * 100
                    h_pct = (bottom - top) / height * 100
                    print(f"  adaptive safe-zone bbox={bbox} (width={w_pct:.1f}%, height={h_pct:.1f}%, safe<=66%)")
        browser.close()


if __name__ == "__main__":
    render_all()
