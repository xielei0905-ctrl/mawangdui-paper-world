"""De-fringe and cut out papercraft sprites/bridges from white, cream, or dark-slate backgrounds.

Usage:
  python cutout_sheet.py input.jpg output.webp --bg white --max-width 1024 --check qa_contact.png
  python cutout_sheet.py input.jpg output.png --bg corner --punch-holes --check qa_contact.png
"""
import argparse
import math
import os
from collections import deque
from PIL import Image, ImageDraw

def cutout_image(im, bg_mode='white', punch_holes=True, dist_tol=46, max_width=1024):
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()

    # Sample reference background color from 4 corners when using corner/slate mode
    corners = [px[2, 2], px[w - 3, 2], px[2, h - 3], px[w - 3, h - 3]]
    br = sum(c[0] for c in corners) / 4.0
    bg = sum(c[1] for c in corners) / 4.0
    bb = sum(c[2] for c in corners) / 4.0

    def is_bg(r, g, b):
        if bg_mode == 'white':
            lum = (r + g + b) / 3.0
            chroma = max(r, g, b) - min(r, g, b)
            return lum > 232 and chroma < 18
        d = math.sqrt((r - br) ** 2 + (g - bg) ** 2 + (b - bb) ** 2)
        return d < dist_tol

    alpha = [[255] * w for _ in range(h)]
    if punch_holes:
        for y in range(h):
            row = alpha[y]
            for x in range(w):
                r, g, b, _ = px[x, y]
                if is_bg(r, g, b):
                    row[x] = 0
    else:
        vis = [[False] * w for _ in range(h)]
        q = deque()
        for x in range(w):
            q.append((x, 0)); q.append((x, h - 1))
        for y in range(h):
            q.append((0, y)); q.append((w - 1, y))
        while q:
            x, y = q.popleft()
            if x < 0 or x >= w or y < 0 or y >= h or vis[y][x]:
                continue
            r, g, b, _ = px[x, y]
            if is_bg(r, g, b):
                vis[y][x] = True
                alpha[y][x] = 0
                q.append((x + 1, y)); q.append((x - 1, y))
                q.append((x, y + 1)); q.append((x, y - 1))

    # 1px edge tightening & light-fringe crush
    eroded = [[0] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            a = alpha[y][x]
            if a == 0:
                continue
            has_zero = any(
                nx < 0 or nx >= w or ny < 0 or ny >= h or alpha[ny][nx] == 0
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))
            )
            if has_zero:
                r, g, b, _ = px[x, y]
                lum = (r + g + b) / 3.0
                if bg_mode == 'white' and lum > 195:
                    eroded[y][x] = 0
                else:
                    eroded[y][x] = 215
            else:
                eroded[y][x] = a

    # Tight bounding box
    x0, y0, x1, y1 = w, h, 0, 0
    for y in range(h):
        for x in range(w):
            if eroded[y][x] > 60:
                if x < x0: x0 = x
                if x > x1: x1 = x
                if y < y0: y0 = y
                if y > y1: y1 = y
    if x1 < x0 or y1 < y0:
        raise ValueError('No foreground pixels detected — adjust --bg or --tol.')
    pad = 4
    x0, y0 = max(0, x0 - pad), max(0, y0 - pad)
    x1, y1 = min(w - 1, x1 + pad), min(h - 1, y1 + pad)
    cw, ch = x1 - x0 + 1, y1 - y0 + 1

    out = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
    opx = out.load()
    for y in range(ch):
        sy = y0 + y
        for x in range(cw):
            sx = x0 + x
            a = eroded[sy][sx]
            if a > 0:
                r, g, b, _ = px[sx, sy]
                if a < 245 and bg_mode == 'white':
                    r, g, b = int(r * 0.88), int(g * 0.88), int(b * 0.88)
                opx[x, y] = (r, g, b, a)

    # 3-pass RGB color bleed into alpha=0 neighbors (prevents WebGL white mipmap halo)
    for _ in range(3):
        updates = []
        for y in range(ch):
            for x in range(cw):
                if opx[x, y][3] == 0:
                    sr = sg = sb = cnt = 0
                    for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                        if 0 <= nx < cw and 0 <= ny < ch:
                            nr, ng, nb, na = opx[nx, ny]
                            if na > 0 or (nr + ng + nb) > 0:
                                sr += nr; sg += ng; sb += nb; cnt += 1
                    if cnt:
                        updates.append((x, y, (sr // cnt, sg // cnt, sb // cnt, 0)))
        for x, y, val in updates:
            opx[x, y] = val

    if max_width > 0 and cw > max_width:
        nh = max(1, round(ch * (max_width / cw)))
        out = out.resize((max_width, nh), Image.LANCZOS)
    return out

def save_dual_qa(cut, qa_path):
    cw, ch = cut.size
    canvas = Image.new('RGBA', (cw + 80, ch * 2 + 90), (42, 88, 92, 255))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([0, ch + 45, cw + 80, ch * 2 + 90], fill=(210, 178, 126, 255))
    canvas.alpha_composite(cut, (40, 24))
    canvas.alpha_composite(cut, (40, ch + 66))
    canvas.convert('RGB').save(qa_path)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('input', help='Source image path')
    ap.add_argument('output', help='Output transparent .webp or .png path')
    ap.add_argument('--bg', choices=['white', 'corner'], default='white')
    ap.add_argument('--no-holes', action='store_true', help='Flood-fill outer border only')
    ap.add_argument('--tol', type=int, default=46, help='RGB distance tolerance for --bg corner')
    ap.add_argument('--max-width', type=int, default=1024)
    ap.add_argument('--check', default='', help='Optional dual-backdrop QA contact image path')
    args = ap.parse_args()

    cut = cutout_image(
        Image.open(args.input),
        bg_mode=args.bg,
        punch_holes=not args.no_holes,
        dist_tol=args.tol,
        max_width=args.max_width,
    )
    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    if args.output.lower().endswith('.webp'):
        cut.save(args.output, 'WEBP', quality=92, method=6)
    else:
        cut.save(args.output, 'PNG')
    print(f'CUTOUT OK: {args.output} ({cut.size[0]}x{cut.size[1]}, {os.path.getsize(args.output)} bytes)')
    if args.check:
        save_dual_qa(cut, args.check)
        print(f'DUAL QA OK: {args.check}')

if __name__ == '__main__':
    main()
