"""Static address directory and rolling count of newly observed photo files."""
import hashlib, json, re, math
from datetime import date
from html import escape as e
from PIL import Image

def track(files, history, today):
    day=today.isoformat()
    if not history:
        history={'start':day,'seen':dict.fromkeys(sorted(files),None)}
    seen=history['seen'].copy()
    for f in sorted(files):
        seen.setdefault(f,day)
    count=sum(1 for f in files if seen[f] and 0 <= (today-date.fromisoformat(seen[f])).days < 30)
    return {'start':history['start'],'seen':seen},dict(count=count,start=date.fromisoformat(history['start']).strftime('%d.%m.%Y'))

def address(p,g):
    n=re.sub(r' *\([^)]*\)','',p['n']).replace('Хімііків','Хіміків').replace('Курчатова','Князя Володимира')
    n=re.split(' / | та ',re.sub(r'\s+',' ',re.sub(r'\.\s*','. ',n)))[0].strip()
    if g.get('legacy')==88:n='вул. Травнева, 10'
    return re.sub(r'[.,\s]','',n.lower())

def build(out,rows,geo,names,base):
    base=base.rstrip('/')+'/'
    groups={}
    for p,g in zip(rows,geo):
        key=address(p,g)
        slug=hashlib.sha256(key.encode()).hexdigest()[:16]
        g['house']=slug
        groups.setdefault(slug,[]).append(p)
    with Image.open(out/'icon180.png') as icon:
        for size in [192,512]:
            icon.resize((size,size),Image.Resampling.LANCZOS).save(out/f'app-{size}.png')
    root=out/'houses'
    root.mkdir(exist_ok=True)
    urls=[base,base+'houses/']
    items=[]
    def doc(title,desc,url,img,body,prefix):
        return f"""<!doctype html><html lang="uk"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; base-uri 'none'; object-src 'none'">
<title>{e(title)}</title><meta name="description" content="{e(desc)}">
<link rel="canonical" href="{e(url)}"><link rel="stylesheet" href="{prefix}houses.css">
<link rel="icon" href="{prefix}icon64.png"><meta property="og:type" content="website">
<meta property="og:title" content="{e(title)}"><meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{e(url)}"><meta property="og:image" content="{e(base+img)}">
</head><body><main><a href="{prefix}">← Інтерактивна мапа</a>{body}</main></body></html>"""
    for slug,entries in sorted(groups.items(),key=lambda pair:pair[1][0]['n'].casefold()):
        p=entries[0]
        title=p['n']+' — Сіверськодонецьк | Мапа будинків'
        desc=p['n']+'. '+', '.join(dict.fromkeys(names[o['i']] for o in entries))+'. Відомості про будинок у Сіверськодонецьку.'
        path=root/slug
        path.mkdir()
        url=base+'houses/'+slug+'/'
        urls.append(url)
        items.append(f'<li><a href="{slug}/">{e(p["n"])}</a></li>')
        jump='h%d-%d-%d'%(math.floor(p['x']*1e7+.5),math.floor(p['y']*1e7+.5),p['i'])
        body=f'<h1>{e(p["n"])}</h1><p>Сіверськодонецьк · Луганська область</p><a class="go" href="../../#{jump}">Показати на мапі</a>'
        cover='share.jpg'
        for o in entries:
            body+=f'<article><h2>{e(names[o["i"]])}</h2>'
            if o['n']!=p['n']:body+='<strong>'+e(o['n'])+'</strong>'
            body+='<p>'+e(o['t'])+'</p><div>'
            for j,f in enumerate(o['u'],1):
                if cover=='share.jpg':cover='photos/'+f
                body+=f'<a href="../../photos/{f}"><img loading="lazy" alt="{e(o["n"])} · фото {j}" src="../../photos/{f}"></a>'
            body+='</div></article>'
        body+='<p>Дати в описах можуть стосуватися публікації фото.</p><a href="../">Усі адреси</a> · <a href="https://t.me/Kitsune_Pryimalnya_bot">Повідомити про помилку</a>'
        (path/'index.html').write_text(doc(title,desc,url,cover,body,'../../'),'utf8')
    (root/'index.html').write_text(doc('Адреси будинків у Сіверськодонецьку','Архів обвалів і демонтажу будинків за адресами.',urls[1],'share.jpg','<h1>Адреси будинків</h1><ul>'+''.join(items)+'</ul>','../'),'utf8')
    if base.startswith('https://'):
        (out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+e(u)+'</loc></url>\n' for u in urls)+'</urlset>','utf8')
