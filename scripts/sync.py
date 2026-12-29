"""Build only in an isolated staging directory. Never mutate site/ during a run."""
import pages
import argparse, hashlib, html, io, json, math, os, re, shutil, subprocess, tempfile
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from pathlib import Path
from urllib.parse import urlparse
from zoneinfo import ZoneInfo
from defusedxml import ElementTree as ET
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
CACHE = ROOT / '.sync'
MID = '1e1nrKzKeFwd3RZix1LFkNeuagLJUDao'
SOURCE = 'https://www.google.com/maps/d/'
KML = SOURCE+'kml?mid='+MID+'&forcekml=1'
VIEW = SOURCE+'viewer?mid='+MID
LAYERS = ['Обвали будинків','Демонтаж будинків','Запланований демонтаж',
          'Частковий демонтаж','Усунення наслідків']
PALETTE = ['#ce3926','#252937','#d88707','#8652b0','#0076ab','#008570','#974557','#5868c5','#ad6506','#517248']
TODAY = datetime.now(ZoneInfo('Europe/Kyiv')).strftime('%d.%m.%Y')

def fetch(url):
    # Retry network and HTTP failures, cap each response, disallow insecure redirects.
    r = subprocess.run(['curl','-fsSL','--proto','=https','--proto-redir','=https',
                        '--max-redirs','5','--retry','2','--connect-timeout','12',
                        '--max-time','60','--max-filesize','41943040','--',url],
                       stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=200)
    if r.returncode or not r.stdout:
        raise RuntimeError('Download failed: '+urlparse(url).hostname+' / curl '+str(r.returncode))
    return r.stdout

def parse(raw):
    doc = ET.fromstring(raw,forbid_dtd=True)
    for el in doc.iter():
        el.tag = el.tag.split('}')[-1]
    rows, names, seen = [], LAYERS.copy(), set()
    for folder in doc.findall('.//Folder'):
        title = folder.findtext('name','').strip()
        layer = next((i for i,prefix in enumerate(LAYERS)
                      if title.casefold().startswith(prefix.casefold())),None)
        if layer is None:
            layer = len(names)
            names.append(title or 'Інший шар')
        if layer in seen or layer >= len(PALETTE):
            raise ValueError('Ambiguous layer: '+title)
        seen.add(layer)
        for item in folder.findall('Placemark'):
            name = item.findtext('name','').strip()
            coords = item.findtext('Point/coordinates','').strip().split(',')
            x,y = map(float,coords[:2])
            if not name or not (-180<=x<=180 and -90<=y<=90):
                raise ValueError('Bad name or position')
            desc = item.findtext('description','')
            text = html.unescape(re.sub('<[^>]*>','',re.sub(r'<br\s*/?>','\n',desc,flags=re.I))).strip()
            media = (item.findtext(".//Data[@name='gx_media_links']/value") or '').split()
            if not media:
                media = [html.unescape(s) for s in re.findall(r"""<img\b[^>]*\bsrc=["']([^'"]+)""",desc,re.I)]
            for u in media:
                host = urlparse(u)
                if host.scheme!='https' or not (host.netloc=='mymaps.usercontent.google.com'
                    or re.fullmatch(r'lh\d+\.googleusercontent\.com',host.netloc)):
                    raise ValueError('Unexpected photo host for '+name)
            rows.append(dict(n=name,i=layer,x=x,y=y,t=text,u=media))
    if not rows or len(rows)!=len(doc.findall('.//Placemark')):
        raise ValueError('Empty or unsupported KML structure')
    return [n if i in seen else '' for i,n in enumerate(names)], rows

def meta(page):
    v = re.search(r'resourcekey\\?",(\d+),true,(?:true|false),',page)
    stamp = re.search(r'\[(\d{10}),\d+\],\[(\d{10}),\d+\]',page[v.end():v.end()+3000]) if v else None
    return (int(v[1]) if v else None, stamp[0] if stamp else '')

def position(p):
    return f"{p['x']:.7f},{p['y']:.7f}"

def house_number(name):
    # Keep Ukrainian suffixes distinct, including 8Б and 8В.
    m=re.search(r'(?:^|[,\s])([0-9]+(?:/[0-9]+)?(?:[ -]?[а-яіїєґa-z])?)\.?$',name.strip(),re.I)
    if not m:
        return ''
    return re.sub('[ -]','',m[1].upper()).translate(str.maketrans('ABCEHKMOPTX','АВСЕНКМОРТХ'))

def outline_distance(p,poly):
    # Local metres; ray crossing and distance to the closest edge.
    k=111320*math.cos(math.radians(p['y']))
    pts=[((lon-p['x'])*k,(lat-p['y'])*111320) for lat,lon in poly]
    inside=False
    distance=math.inf
    for (x,y),(u,v) in zip(pts,pts[1:]):
        dx,dy=u-x,v-y
        if (y>0)!=(v>0) and x-y*dx/dy>0:
            inside=not inside
        t=max(0,min(1,-(x*dx+y*dy)/(dx*dx+dy*dy or 1)))
        distance=min(distance,math.hypot(x+t*dx,y+t*dy))
    return 0 if inside else distance

def find_outline(p,ways):
    number=house_number(p['n'])
    hits=[]
    nearby=[]
    for way in ways:
        tags=way.get('tags',{})
        if way.get('type')!='way' or tags.get('building') in (None,'no','garage','garages','roof','shed'):
            continue
        geometry=way.get('geometry',[])
        if not 4<=len(geometry)<=600 or not all(geometry):
            continue
        poly=[[pt['lat'],pt['lon']] for pt in geometry]
        if poly[0]!=poly[-1] or not all(abs(y-p['y'])<.006 and abs(x-p['x'])<.009 for y,x in poly):
            continue
        distance=outline_distance(p,poly)
        raw=tags.get('addr:housenumber','')
        same=bool(number and house_number(raw)==number)
        street=tags.get('addr:street','')
        street=re.sub(r'\b(вулиця|проспект|шосе|бульвар|провулок)\b','',street.lower()).strip()
        if street and street not in p['n'].lower():
            same=False
        candidate={'id':int(way['id']),'poly':poly}
        if distance==0:
            hits.append(candidate if same or (not raw and (not street or street in p['n'].lower())) else None)
        elif distance<=15 and same:
            nearby.append(candidate)
    choices=hits or nearby
    return choices[0] if len(choices)==1 else None

def fetch_outlines(points):
    query='[out:json][timeout:20];('+''.join(
        f'way["building"](around:45,{p["y"]:.7f},{p["x"]:.7f});' for p in points
    )+');out geom;'
    result=subprocess.run(['curl','-fsS','--connect-timeout','6','--max-time','30',
        '--max-filesize','4194304','-A','SievierodonetskMap/1.0 (+https://kitsune-tg.github.io/sievierodonetsk-map/)',
        '--data-urlencode','data='+query,'https://overpass-api.de/api/interpreter'],
        stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=35,check=True)
    data=json.loads(result.stdout)
    if 'remark' in data or not isinstance(data.get('elements'),list):
        raise ValueError('Incomplete Overpass result')
    return data['elements']

def enrich_outlines(rows,reference,state):
    today=datetime.now(ZoneInfo('Europe/Kyiv')).date().toordinal()
    saved=dict(state.get('osmOutlines',{}))
    waiting=dict(state.get('osmRetry',{}))
    pending={}
    for p in rows:
        key=position(p)
        if not (48.85<p['y']<49.05 and 38.35<p['x']<38.65):
            continue
        if reference.get(key,{}).get('poly'):
            continue
        token=key+'|'+p['n']
        if token in saved:
            reference[key]={**reference.get(key,{'area':'Не визначено'}),**saved[token]}
        elif waiting.get(token,0)<=today:
            pending[token]=p
    if not pending:
        return
    batch=list(pending.items())[:30]
    try:
        ways=fetch_outlines([p for _,p in batch])
        for token,p in batch:
            found=find_outline(p,ways)
            if found:
                saved[token]=found
                key=position(p)
                reference[key]={**reference.get(key,{'area':'Не визначено'}),**found}
                waiting.pop(token,None)
                print('OSM outline:',key,found['id'])
            else:
                waiting[token]=today+1
                print('OSM marker only:',position(p))
    except (OSError,subprocess.SubprocessError,ValueError,KeyError,TypeError,ArithmeticError,AttributeError) as exc:
        print('OSM lookup unavailable, keeping markers:',type(exc).__name__)
        return
    state.update(osmOutlines=saved,osmRetry=waiting)


def identity(p):
    return position(p)+'/'+str(p['i'])

def strip_media(rows):
    return [dict(p,u=len(p['u'])) for p in rows]

def js(path,key,value):
    path.write_text('const '+key+'='+json.dumps(value,ensure_ascii=False),encoding='utf8')

def store_photo(raw,directory):
    name = hashlib.sha256(raw).hexdigest()+'.webp'
    dest = directory/name
    if not (SITE/"photos"/name).is_file() and not dest.exists():
        with Image.open(io.BytesIO(raw)) as im:
            if im.width*im.height>60000000:
                raise ValueError('Oversize image')
            im.draft('RGB',(1200,1200))
            im = ImageOps.exif_transpose(im)
            im.thumbnail((1000,1000))
            im.convert('RGB').save(dest,quality=77)
    return name

def run(args):
    out=ROOT/'_site'
    state_path=CACHE/'state.json'
    baseline=json.loads((ROOT/'snapshot.json').read_text('utf8'))
    old=json.loads(state_path.read_text("utf8")) if state_path.exists() and not args.offline else baseline
    state=old.copy()
    if not args.offline:
        names, rows=parse(args.kml.read_bytes() if args.kml else fetch(KML))
        try:
            count,rev=meta((args.viewer.read_bytes() if args.viewer else fetch(VIEW)).decode('utf8'))
        except Exception:
            count,rev=None,''
        if count:
            state.update(views=count,date=TODAY)
        else:
            print('::warning::Viewer unavailable. Keeping dated counter.')
        if not args.allow_shrink and (len(rows)<.75*len(old['rows']) or
            sum(len(p['u']) for p in rows)<.75*sum(len(p['u']) for p in old['rows'])):
            raise ValueError('Large drop in records or photos. Verify source before manual approval.')
        # Temporary media URLs rotate with each export. Compare the map revision and structure.
        if args.refresh or not rev or rev!=old['revision'] or strip_media(rows)!=strip_media(old['rows']):
            with tempfile.TemporaryDirectory(dir=ROOT) as tmp:
                def download(t):
                    k,j,u=t
                    raw=(args.raw/f'{k}-{j}').read_bytes() if args.raw else fetch(u)
                    return k,j,store_photo(raw,Path(tmp))
                tasks=[(k,j,u) for k,p in enumerate(rows) for j,u in enumerate(p['u'])]
                with ThreadPoolExecutor(5) as pool:
                    for k,j,name in pool.map(download,tasks):
                        rows[k]['u'][j]=name
                CACHE.mkdir(exist_ok=True)
                for f in Path(tmp).glob('*.webp'):
                    if not (SITE/'photos'/f.name).exists():
                        f.replace(CACHE/f.name)
            state.update(rows=rows,revision=rev)
        state['layers']=names
    # Apply the editor's date only to published data, keeping the KML cache intact.
    rows=[dict(p) for p in state['rows']]
    for p in rows:
        if (p['i']==1 and re.search(r'Богдана Ліщини,?\s+17\b',p['n'])
                and not re.search(r'\b20\d{2}\b',p['t'])):
            p['t'] += '\nВул. Богдана Ліщини, 17 — станом на 31.12.2024 будинок повністю демонтовано.\nhttps://t.me/kitsunetg/8734'
        if p['i']==1 and re.search(r'Центральний,?\s+42\s*\.?$',p['n']):
            for date, event, post in [
                ('06.09.2026', 'Тривали демонтажні роботи.', '13467'),
                ('25.09.2026', 'Від будинку залишилися лише уламки.', '13625'),
            ]:
                url = 'https://t.me/kitsunetg/' + post
                if url not in p['t']:
                    p['t'] += f'\n{date} — {event}\n{url}'
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(SITE,out,ignore=shutil.ignore_patterns('photos'))
    (out/'photos').mkdir()
    files={u for p in rows for u in p['u']}
    for f in files:
        if not re.fullmatch('[a-f0-9]{64}\\.webp',f):
            raise ValueError('Invalid photo path')
        src=SITE/'photos'/f
        if not src.exists():
            src=CACHE/f
        with Image.open(src) as im:
            im.verify()
        shutil.copyfile(src,out/'photos'/f)
    reference=json.loads((ROOT/'reference.json').read_text('utf8'))
    if not args.offline and not args.kml:
        enrich_outlines(rows,reference,state)
    geography=[reference.get(position(p),{'area':'Не визначено'}) for p in rows]
    stats=None
    if not args.offline:
        history=old.get('photoHistory')
        if not history and not args.kml and args.base.rstrip('/')=='https://kitsune-tg.github.io/sievierodonetsk-map':
            try:
                history=json.loads(fetch(args.base.rstrip('/')+'/photo-history.json'))
            except Exception:
                print('::warning::Starting photo tracking from the current import')
        state['photoHistory'],stats=pages.track(files,history,datetime.now(ZoneInfo('Europe/Kyiv')).date())
        (out/'photo-history.json').write_text(json.dumps(state['photoHistory']),'utf8')
    pages.build(out,rows,geography,state['layers'],args.base)
    js(out/'geo.js','geo',geography)
    js(out/'data.js','data',rows)
    js(out/'settings.js','settings',dict(googleTilesKey=os.getenv('GOOGLE_TILES_BROWSER_KEY','').strip(),recent=stats,names=state['layers'],colors=PALETTE,views=state['views'],date=state['date']))
    page=out/'index.html'
    if args.base:
        if not re.fullmatch(r'https://[a-zA-Z0-9._/-]+',args.base):
            raise ValueError('Invalid Pages URL')
        page.write_text(page.read_text('utf8').replace('content="./','content="'+args.base.rstrip('/')+'/'),'utf8')
    # Only date a verified live import. Snapshot builds have no reliable sync time.
    markup=page.read_text('utf8')
    if args.base:
        markup=markup.replace('<meta charset=utf-8>','<meta charset=utf-8>\n<link rel="canonical" href="'+args.base.rstrip('/')+'/">',1)
        page.write_text(markup,"utf8")
    if not args.offline and not args.kml:
        counter=re.search(r"""<span\b[^>]*\sid\s*=\s*["']?count["']?(?=[\s>])""",markup,re.I)

        synced=datetime.now(ZoneInfo('Europe/Kyiv'))
        stamp=(
            '<div id="map-sync" style="font-size:12px;line-height:1.55;color:var(--muted)">'
            'Синхронізовано '
            f'<time datetime="{synced.isoformat(timespec="minutes")}">'
            f'{synced:%d.%m.%Y, %H:%M}</time> (Київ)</div>'
        )
        anchor=markup.find('</header>',counter.end()) if counter else -1
        end=anchor+len('</header>') if anchor>=0 else markup.find('</aside>')
        page.write_text(markup[:end]+stamp+markup[end:],'utf8')
    changed=state!=old
    if changed:
        CACHE.mkdir(exist_ok=True)
        (CACHE/'new.json').write_text(json.dumps(state,ensure_ascii=False),'utf8')
        (CACHE/'new.json').replace(state_path)
        for f in CACHE.glob('*.webp'):
            if f.name not in files:
                f.unlink()
    if os.getenv('GITHUB_OUTPUT'):
        with open(os.environ['GITHUB_OUTPUT'],'a') as log:
            print('changed='+str(changed).lower(),file=log)
    print(len(rows),'points,',len(files),'unique photos,',sum('poly' in g for g in geography),'matched outlines; views:',state['views'],state['date'],'changed:',changed)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    for flag in ['offline','refresh','allow-shrink']:
        parser.add_argument('--'+flag,action='store_true')
    for flag in ['kml','viewer','raw']:
        parser.add_argument('--'+flag,type=Path)
    parser.add_argument('--base',default='')
    run(parser.parse_args())
