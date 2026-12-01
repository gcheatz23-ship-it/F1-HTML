"""Arma index.html juntando la plantilla, los estilos y los módulos de src/.

Uso:  python3 build.py
"""
from pathlib import Path

SRC = Path(__file__).parent / 'src'
MODULES = ['trackpts.js', 'data.js', 'flags.js', 'track.js', 'sim.js', 'render.js',
           'life.js', 'city.js', 'ambient.js', 'audio.js', 'net.js', 'game.js', 'extra.js']

html = (SRC / 'template.html').read_text(encoding='utf-8')
css = (SRC / 'style.css').read_text(encoding='utf-8')
js = '\n'.join((SRC / m).read_text(encoding='utf-8') for m in MODULES)
html = html.replace('/*CSS*/', css, 1).replace('/*JS*/', js, 1)

# chequeo de sintaxis con Node (si está instalado): nunca generar un index.html que no arranca
import shutil, subprocess, tempfile, sys
if shutil.which('node'):
    with tempfile.NamedTemporaryFile('w', suffix='.js', delete=False, encoding='utf-8') as tmp:
        tmp.write(js)
    r = subprocess.run(['node', '--check', tmp.name], capture_output=True, text=True)
    Path(tmp.name).unlink()
    if r.returncode != 0:
        print('ERROR de sintaxis: no se generó index.html\n' + r.stderr[:1500])
        sys.exit(1)
(Path(__file__).parent / 'index.html').write_text(html, encoding='utf-8')
print(f'index.html: {len(html):,} caracteres')
