"""Bundle a Three.js ES-module papercraft project into a zero-dependency single-file HTML (+ optional ZIP).

Usage:
  python bundle_single_html.py "<project_dir>" "<out_single.html>" --zip "<out_offline.zip>"
"""
import argparse
import base64
import json
import os
import re
import zipfile
from pathlib import Path

MIME = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp'}

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project_dir', type=Path, help='Root directory containing index.html, src/, lib/, assets/')
    ap.add_argument('output_html', type=Path, help='Output standalone single-file HTML path')
    ap.add_argument('--zip', dest='output_zip', type=Path, default=None, help='Optional clean offline ZIP output')
    args = ap.parse_args()

    root = args.project_dir.resolve()
    if args.output_zip:
        args.output_zip.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(args.output_zip, 'w', zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
            for r, dirs, files in os.walk(root):
                dirs[:] = [d for d in dirs if not d.startswith('.') and not d.startswith('_backup') and d != '__pycache__']
                for f in files:
                    if f.startswith('.'):
                        continue
                    full = Path(r) / f
                    rel = full.relative_to(root).as_posix()
                    zf.write(full, f'{root.name}/{rel}')
        print(f'ZIP OK: {args.output_zip} ({args.output_zip.stat().st_size} bytes)')

    # 1. Encode all image assets under assets/ as Base64 Data URIs
    asset_map = {}
    assets_root = root / 'assets'
    if assets_root.is_dir():
        for r, _, files in os.walk(assets_root):
            for f in files:
                ext = Path(f).suffix.lower()
                if ext in MIME:
                    full = Path(r) / f
                    rel = './' + full.relative_to(root).as_posix()
                    b64 = base64.b64encode(full.read_bytes()).decode('ascii')
                    asset_map[rel] = f'data:{MIME[ext]};base64,{b64}'

    def inline_assets(js_text):
        for rel, uri in asset_map.items():
            js_text = js_text.replace(f"'{rel}'", f"'{uri}'").replace(f'"{rel}"', f'"{uri}"')
        return js_text

    # 2. Discover JS modules in lib/ and src/
    js_specs = []
    lib_candidates = [
        ('three/core',                     'lib/three/three.core.js'),
        ('three',                          'lib/three/three.module.js'),
        ('papercraft/lib/paperkit-2d.js',  'lib/paperkit-2d.js'),
        ('papercraft/lib/paperkit-3d.js',  'lib/paperkit-3d.js'),
        ('papercraft/lib/paper-music.js',  'lib/paper-music.js'),
        ('papercraft/lib/paper-sound.js',  'lib/paper-sound.js'),
        ('papercraft/lib/paper-motion.js', 'lib/paper-motion.js'),
    ]
    for key, rel in lib_candidates:
        if (root / rel).is_file():
            js_specs.append((key, rel))

    src_mods = []
    src_dir = root / 'src'
    if src_dir.is_dir():
        for p in sorted(src_dir.glob('*.js')):
            src_mods.append(p.stem)
            js_specs.append((f'app/{p.name}', f'src/{p.name}'))

    import_map = {}
    for key, rel_path in js_specs:
        code = (root / rel_path).read_text(encoding='utf-8')
        code = re.sub(r"""from\s+['"]\./three\.core\.js['"]""", "from 'three/core'", code)
        code = re.sub(r"""export\s+\*\s+from\s+['"]\./three\.core\.js['"]""", "export * from 'three/core'", code)
        code = re.sub(r"""from\s+['"]\./paperkit-2d\.js(?:\?[^'"]*)?['"]""", "from 'papercraft/lib/paperkit-2d.js'", code)
        code = re.sub(r"""from\s+['"]\./paper-motion\.js(?:\?[^'"]*)?['"]""", "from 'papercraft/lib/paper-motion.js'", code)
        for mod in src_mods:
            code = re.sub(rf"""from\s+['"]\./{re.escape(mod)}\.js(?:\?[^'"]*)?['"]""", f"from 'app/{mod}.js'", code)
        code = inline_assets(code)
        b64 = base64.b64encode(code.encode('utf-8')).decode('ascii')
        import_map[key] = f'data:text/javascript;base64,{b64}'

    html = (root / 'index.html').read_text(encoding='utf-8')
    im_json = json.dumps({'imports': import_map}, separators=(',', ':'))
    html = re.sub(r'<script type="importmap">[\s\S]*?</script>', lambda _: f'<script type="importmap">{im_json}</script>', html)
    html = re.sub(r"if \(location\.protocol === 'file:'\) \{[\s\S]*?\}\s*\n", '', html)
    html = re.sub(r'<script type="module" src="\./src/main\.js[^"]*"></script>', '<script type="module">import "app/main.js";</script>', html)

    args.output_html.parent.mkdir(parents=True, exist_ok=True)
    args.output_html.write_text(html, encoding='utf-8')

    rem_rel = re.findall(r"""['"`]\./(?:assets|src|lib)/""", html)
    print(f'SINGLE HTML OK: {args.output_html} ({args.output_html.stat().st_size / (1024*1024):.2f} MB)')
    print(f'Embedded JS modules: {len(import_map)} | Embedded images: {len(asset_map)} | Remaining relative refs: {len(rem_rel)}')
    if rem_rel:
        raise SystemExit(f'WARNING: Found {len(rem_rel)} unresolved relative references: {rem_rel[:5]}')

if __name__ == '__main__':
    main()
