"""Compile a standalone offline horizontal interactive portfolio HTML from project.json.

Usage:
  python build_portfolio_boards.py "<project_dir>/project.json" "<out_portfolio.html>"
"""
import argparse
import base64
import html
import json
import re
from pathlib import Path

MIME = {'.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp'}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('source_json', type=Path, help='Path to project.json')
    ap.add_argument('output_html', type=Path, help='Output single-file HTML path')
    ap.add_argument('--template', type=Path, default=None, help='Optional custom template.html')
    args = ap.parse_args()

    src_json = args.source_json.resolve()
    proj_dir = src_json.parent
    tpl_path = args.template or (Path(__file__).resolve().parents[1] / 'resources' / 'portfolio-template.html')

    data = json.loads(src_json.read_text(encoding='utf-8-sig'))
    boards = data['boards']
    files = data['files'] = {}
    nav = []

    def embed(name):
        if not name:
            return
        p = (proj_dir / name).resolve()
        if not p.is_file() or p.suffix.lower() not in MIME:
            raise FileNotFoundError(f'Missing or unsupported image: {name} -> {p}')
        if name not in files:
            files[name] = f'data:image/{MIME[p.suffix.lower()]};base64,' + base64.b64encode(p.read_bytes()).decode('ascii')

    for i, b in enumerate(boards, 1):
        if b.get('nav'):
            nav.append(f'<a href="#panel-{i}">{html.escape(b["nav"])}</a>')
        t = b['type']
        if t == 'cover':
            for n in b['images']:
                embed(n)
        elif t == 'analysis':
            for r in b['refs']:
                embed(r['image'])
        elif t == 'styleboard':
            embed(b.get('tileImage'))
        elif t == 'tech':
            embed(b.get('sideImage'))
        elif t in ('columns', 'gallery4'):
            for it in b['items']:
                embed(it['image'])
        elif t == 'image':
            embed(b['image'])

    values = {
        'BRAND': html.escape(data['brand']),
        'EN': html.escape(data.get('english', '')),
        'CATEGORY': html.escape(data.get('category', '数字人文 · 3D 纸艺交互设计')),
        'SUB': html.escape(data.get('subtitle', '')),
        'NAV': ''.join(nav),
        'DATA': json.dumps(data, ensure_ascii=False).replace('<', r'\u003c'),
    }
    tpl = tpl_path.read_text(encoding='utf-8')
    rendered = re.sub(r'__([A-Z]+)__', lambda m: values[m[1]], tpl)
    args.output_html.parent.mkdir(parents=True, exist_ok=True)
    args.output_html.write_text(rendered, encoding='utf-8')

    file_refs = re.findall(r'file://', rendered)
    print(f'PORTFOLIO OK: {len(boards)} boards -> {args.output_html}')
    print(f'Size: {args.output_html.stat().st_size / (1024*1024):.2f} MB | Embedded images: {len(files)} | file:// refs: {len(file_refs)}')

if __name__ == '__main__':
    main()
