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
</head><body><main><a href="{prefix}">← Інтерактивна мапа</a>{body}<footer><hr><p><a href="{prefix}privacy/">Конфіденційність</a> · <a href="{prefix}terms/">Умови використання</a> · <a href="{prefix}cookies/">Файли cookie</a></p><a href="{prefix}#cookies">Налаштування cookie</a></footer></main></body></html>"""
    policies = {
        'privacy': ('Політика конфіденційності', """
<p>Мапу веде автор каналу <a href="https://t.me/kitsunetg">@kitsunetg</a>. Переглядати адреси та фото можна без реєстрації.</p>
<h2>Коли ви відкриваєте мапу</h2>
<p>GitHub Pages обслуговує сайт. Для показу вулиць і супутникових знімків браузер звертається до OpenStreetMap або Esri. Під час запитів сервіси отримують IP-адресу й технічні відомості про браузер. За номерами фрагментів мапи можна визначити ділянку, яку ви переглядаєте.</p>
<p>Докладніше про обробку даних і строки зберігання у відповідних сервісах — <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub</a>, <a href="https://osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap</a>, <a href="https://www.esri.com/en-us/privacy/overview">Esri</a>.</p>
<h2>Статистика відвідувань</h2>
<p>Лише за вашою згодою на головній сторінці працює Google Analytics. Google обробляє ідентифікатори cookie, дані про пристрій, перегляди й дії на сайті та визначає приблизний регіон за IP-адресою. Автор використовує звіти для покращення мапи. Обробка може відбуватися за межами України. Строк зберігання подій залежить від налаштувань Analytics. <a href="https://policies.google.com/privacy?hl=uk">Політика Google</a>.</p>
<h2>Фотографії та звернення</h2>
<p>За посиланнями на Telegram і monobank діють правила цих сервісів. Якщо ви пишете через Telegram, автор може отримати дані профілю, текст і вкладення для відповіді та перевірки матеріалів. Погоджені для публікації фото можуть залишатися у відкритому архіві, доки вони потрібні для документування подій. Не надсилайте приватні дані мешканців.</p>
<p>Щоб дізнатися про свої дані, виправити або видалити інформацію, заперечити проти обробки чи попросити приховати фото, зверніться до автора. Для фото вкажіть посилання на сторінку будинку.</p>"""),
        'terms': ('Умови використання', """
<p>Мапа документує обвали й демонтаж будинків у Сіверськодонецьку за відкритими джерелами та повідомленнями читачів.</p>
<h2>Як читати матеріали</h2>
<p>Дані можуть бути неповними. Дата публікації фото може відрізнятися від дати події. Відсутність позначки не підтверджує, що будинок цілий або безпечний. Мапа не замінює офіційного акта обстеження.</p>
<h2>Цитування та фото</h2>
<p>Використовуючи авторські матеріали проєкту, зазначте автора й додайте активне посилання на мапу. Права на сторонні фото й картографічні матеріали належать їхнім правовласникам. Перевірте умови їх використання окремо.</p>
<p>Надсилайте тільки матеріали, якими маєте право ділитися. Уточніть дату, джерело, чи дозволяєте публікацію та як вказати авторство. Приховайте обличчя, особисті документи й інші приватні деталі.</p>
<h2>Виправлення</h2><p>Якщо помітили помилку або порушення ваших прав, напишіть автору й додайте адресу будинку або посилання на матеріал.</p>"""),
        'cookies': ('Політика використання файлів cookie', """
<p>Cookie — це невеликі записи, які браузер зберігає для сайту. Ви можете користуватися мапою без аналітичних cookie.</p>
<h2>Google Analytics</h2>
<p>Після натискання “Дозволити” на мапі Google Analytics може створити <code>_ga</code> для розрізнення браузерів і <code>_ga_ZV9SHR2F67</code> для обліку сеансів. Ми обмежуємо їхній строк часом до завершення вашої згоди.</p>
<h2>Локальне сховище браузера</h2>
<p>Окремо від cookie мапа зберігає ваш вибір щодо аналітики на шість місяців. Тема, налаштування доступності, обрані адреси й відомості для позначення нових записів можуть зберігатися до зміни або очищення даних сайту.</p>
<h2>Як змінити вибір</h2>
<p>Відкрийте “Налаштування cookie” та натисніть “Відхилити”. Мапа вимкне аналітику й видалить її доступні cookie. Відкликання згоди не видаляє раніше передані дані. Після очищення даних сайту браузер може забути також ваші обрані адреси.</p>""")
    }
    for key,(title,content) in policies.items():
        dest=out/key
        dest.mkdir(exist_ok=True)
        url=base+key+'/'
        urls.append(url)
        body=f'<h1>{title}</h1><p>Редакція від 1 січня 2027 року</p>{content}<p><a href="https://t.me/Kitsune_Pryimalnya_bot">Написати автору в Telegram</a></p>'
        (dest/'index.html').write_text(doc(title,title+' · Мапа Сіверськодонецька',url,'share.jpg',body,'../'),'utf8')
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
    (root/'index.html').write_text(doc('Адреси будинків у Сіверськодонецьку','Архів обвалів і демонтажу будинків за адресами.',urls[1],'share.jpg','<h1>Адреси будинків</h1><a href="../registry/">Реєстр будинків</a><ul>'+''.join(items)+'</ul>','../'),'utf8')
    import registry
    registry.build(out,rows,geo,names,base,doc)
    urls.append(base+'registry/')
    if base.startswith('https://'):
        (out/'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+''.join('<url><loc>'+e(u)+'</loc></url>\n' for u in urls)+'</urlset>','utf8')

