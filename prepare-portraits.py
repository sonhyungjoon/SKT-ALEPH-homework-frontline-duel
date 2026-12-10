"""Prepare the original square UI portraits; keep full-body battlefield art separate."""
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parent
for key in ['nemesis', 'colphne']:
    image = Image.open(root / 'assets' / (key + '-source.png')).convert('RGBA')
    assert image.width == image.height, 'Use the original square portrait asset'
    image = image.resize((384, 384), Image.Resampling.LANCZOS)
    image.save(root / 'assets' / (key + '.png'), optimize=True)
    print('Prepared square portrait:', key, image.size)
