"""Bundle a relocatable single-page offline experience, plus the reproducible source."""
from base64 import b64encode
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import html, mimetypes, re

base=Path(__file__).resolve().parents[1]
out=base/"release"
out.mkdir(exist_ok=True)
def uri(name):
    mime=mimetypes.guess_type(name)[0]
    if name.endswith('.woff2'): mime='font/woff2'
    return 'data:'+mime+';base64,'+b64encode((base/name).read_bytes()).decode()
def script(match):
    name=match[1]
    js=(base/name).read_text()
    if name=='companion.js':
        js=re.sub(r"'(assets/(?:pip|wear|look)-[a-z-]+\.(?:png|webp))'",lambda m:"'"+uri(m[1])+"'",js)
        assert "'assets/" not in js
    if name=='app.js':
        for item in ['assets/inside.png','assets/pair.png','assets/answer.png']:
            js=js.replace("'"+item+"'", "'"+uri(item)+"'")
    return '<script>\n'+js.replace('</script','<\\/script')+'\n</script>'
doc=(base/'index.html').read_text()
# Static asset versions are cache keys on Pages, not local filenames in the offline bundle.
doc=re.sub(r'(?<=\.js)\?v=[a-zA-Z0-9._-]+(?=")|(?<=\.css)\?v=[a-zA-Z0-9._-]+(?=")', '', doc)
css=(base/'style.css').read_text()
css=re.sub(r'url\((vendor/[^)]+\.woff2)\)',lambda m:'url("'+uri(m[1])+'")',css)
doc=doc.replace('<link rel="stylesheet" href="style.css">','<style>'+css+'</style>')
doc=doc.replace('<link rel="stylesheet" href="work.css">','<style>'+(base/'work.css').read_text()+'</style>')
doc=doc.replace('<link rel="stylesheet" href="personal.css">','<style>'+(base/'personal.css').read_text()+'</style>')
for css in ('insights','pet','circle'):
    doc=doc.replace(f'<link rel="stylesheet" href="{css}.css">','<style>'+(base/(css+'.css')).read_text()+'</style>')
doc=doc.replace('assets/mark.svg' ,uri('assets/mark.svg'))
# A poster is only requested if the viewer cannot initialize WebGL.
doc=doc.replace(' id="poster" src="assets/pair.png"',' id="poster"')
doc=re.sub(r'<script src="([^"]+)"></script>',script,doc)
notices='\n\n'.join(p.name+'\n'+p.read_text() for p in sorted((base/'vendor').glob('*.LICENSE.txt')))
doc=doc.replace('</body>','<pre hidden id="third-party-notices">'+html.escape(notices)+'</pre></body>')
assert 'src="assets/' not in doc and 'src="vendor/' not in doc and '<script src=' not in doc
file=out/'PulseTrust.html'
file.write_text(doc)
src=[p for p in base.iterdir() if p.suffix in ('.html','.css','.js','.md')]
for folder in ['vendor','assets','data','research','tools']:
    src.extend(p for p in (base/folder).iterdir() if p.is_file() and not p.name.startswith('.'))
with ZipFile(out/'PulseTrust-source.zip','w',compression=ZIP_DEFLATED) as z:
    for p in sorted(src): z.write(p,'PulseTrust/'+p.relative_to(base).as_posix())
with ZipFile(out/'PulseTrust-source.zip') as z: assert z.testzip() is None
print('Bundled',len(src),'source files, offline page:',file.stat().st_size,'bytes')

