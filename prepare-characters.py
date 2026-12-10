"""Pack the six documented original full-body artworks; no runtime CDN requests."""
from PIL import Image
from pathlib import Path
import json
root=Path(__file__).parent
atlas=Image.new('RGBA',(1024,1024)); meta={}
for i,key in enumerate(['groza','qiongjiu','tololo','suomi','nemesis','colphne']):
 im=Image.open(root/'assets'/'characters'/(key+'-full.png')).convert('RGBA')
 bbox=im.getchannel('A').point(lambda a:255 if a>12 else 0).getbbox()
 im=im.crop(bbox);ratio=im.width/im.height;im.thumbnail((320,480),Image.Resampling.LANCZOS)
 # Fixed atlas padding prevents neighboring character pixels leaking into filtering.
 x=(i%3)*341+(341-im.width)//2;y=(i//3)*512+512-16-im.height
 atlas.paste(im,(x,y));meta[key]={'uv':[x/1024,y/1024,im.width/1024,im.height/1024],'aspect':ratio,'height':1.6,'source_crop':list(bbox)}
 im.save(root/'assets'/'characters'/(key+'.png'),optimize=True)

atlas.save(root/'assets'/'characters'/'atlas.png',optimize=True)
(root/'assets'/'characters'/'atlas.json').write_text(json.dumps(meta,separators=(',',':')))
print('Packed 1024² character atlas:',(root/'assets'/'characters'/'atlas.png').stat().st_size,'bytes')
