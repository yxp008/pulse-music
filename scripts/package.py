from pathlib import Path
from base64 import b64encode
root=Path(__file__).resolve().parents[1]
def read(path):return (root/path).read_text(encoding='utf-8-sig').strip()
page=read('index.html').replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>')
for name in ['chrome.js','score.js','waveforms.js','tags.js','light.js','player.js']:
    page=page.replace('<script src="'+name+'"></script>','<script>\n'+read(name)+'\n</script>')
for file in (root/'assets').glob('*.webp'):
    page=page.replace('assets/'+file.name,'data:image/webp;base64,'+b64encode(file.read_bytes()).decode('ascii'))
assert 'assets/' not in page
(root/'PULSE.html').write_text(page,encoding='utf-8')
