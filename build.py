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
(Path(__file__).parent / 'index.html').write_text(html, encoding='utf-8')
print(f'index.html: {len(html):,} caracteres')
