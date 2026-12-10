from pathlib import Path
import base64
import json

root = Path(__file__).resolve().parent
scene = (root / 'math3d.js').read_text() + (root / 'geometry.js').read_text() + '\n' + (root / 'character-art.js').read_text() + '\n' + (root / 'renderer.js').read_text()
art = {'frames': json.loads((root/'assets/characters/atlas.json').read_text()), 'atlas': 'data:image/png;base64,' + base64.b64encode((root/'assets/characters/atlas.png').read_bytes()).decode(), 'images': {key:'data:image/png;base64,' + base64.b64encode((root/'assets/characters'/(key+'.png')).read_bytes()).decode() for key in ['groza','qiongjiu','tololo','suomi','nemesis','colphne']}}
scene = scene.replace('var CHARACTER_ART={}; /* CHARACTER_ART_PLACEHOLDER */', 'var CHARACTER_ART='+json.dumps(art)+';')
(root / 'scene.js').write_text(scene)
html = (root / 'shell-v2.html').read_text()
portraits = {key: 'data:image/png;base64,' + base64.b64encode((root / 'assets' / (key + '.png')).read_bytes()).decode() for key in ['groza', 'qiongjiu', 'tololo', 'suomi', 'nemesis', 'colphne']}
client = (root / 'client.js').read_text().replace('/* FEATURES_PLACEHOLDER */', (root/'client-features.js').read_text()).replace('var PORTRAITS={}; /* PORTRAITS_PLACEHOLDER */', 'var PORTRAITS=' + json.dumps(portraits) + ';')
for key, source in {
    'STYLE': (root / 'interface.css').read_text(),
    'RULES': (root / 'engine.js').read_text() + '\n' + (root / 'preview.js').read_text() + '\n' + (root / 'tutorial.js').read_text(),
    'SCENE': (root / 'scene.js').read_text(),
    'CLIENT': (root/'audio.js').read_text() + '\n' + client,
}.items():
    html = html.replace('/* ' + key + '_PLACEHOLDER */', source)
assert 'PLACEHOLDER' not in html
(root / 'frontline-duel.html').write_text(html)
print('Built self-contained HTML:', len(html.encode('utf-8')), 'bytes')
