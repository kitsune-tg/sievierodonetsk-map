"""Public demolition register. Only map layers and public photo history are used."""
from html import escape as e
from datetime import date
import json, math, re
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment

def excel(path, records):
    book = Workbook()
    sheet = book.active
    sheet.title = 'Демонтаж'
    sheet.append(['Адреса та попередні назви','Мікрорайон','Стан за мапою','Роки згадок','Оновлення фото','Хронологія','Картка','Мапа'])
    for record in records:
        sheet.append(record)
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value,str):
                cell.data_type='s'
            cell.alignment=Alignment(wrap_text=True,vertical='top')
            if cell.column>=7:
                cell.hyperlink=cell.value
                cell.style='Hyperlink'
        sheet.row_dimensions[sheet.max_row].height=90
    for cell,width in zip(sheet[1],[44,18,28,22,21,75,35,35]):
        sheet.column_dimensions[cell.column_letter].width=width
        cell.fill=PatternFill('solid',fgColor='102544')
        cell.font=Font(bold=True,color='FFFFFF')
    sheet.freeze_panes='B2'
    sheet.auto_filter.ref=sheet.dimensions
    book.save(path)

def build(out,rows,geo,names,base,doc):
    dest=out/'registry'
    dest.mkdir(exist_ok=True)
    history=out/'photo-history.json'
    seen=json.loads(history.read_text('utf8'))['seen'] if history.exists() else {}
    groups={}
    priority={'Демонтаж будинків':0,'Частковий демонтаж':1,'Запланований демонтаж':2}
    for p,g in zip(rows,geo):
        layer=names[p['i']].strip()
        if layer in priority:
            groups.setdefault(g['house'],[]).append((priority[layer],p,g))
    records=[]
    cards=[]
    for slug,events in groups.items():
        events.sort(key=lambda item:item[0])
        _,p,g=events[0]
        status=names[p['i']]
        area=str(g.get('area') or 'Не визначено')
        title=' / '.join(dict.fromkeys(o['n'] for _,o,_ in events))
        if 'Центральний' in title and 'Радянський' not in title:
            title=title.replace('Центральний','Центральний (Радянський)')
        notes='\n\n'.join(names[o['i']]+'\n'+o['t'] for _,o,_ in reversed(events))
        years=sorted(set(re.findall(r'(?<!\d)20[2-9]\d(?!\d)',re.sub(r'https?://\S+','',notes))))
        photos=[f for _,o,_ in events for f in o['u']]
        updated=max((seen.get(f) or '' for f in photos),default='')
        stamp=date.fromisoformat(updated) if updated else None
        jump='h%d-%d-%d'%(math.floor(p['x']*1e7+.5),math.floor(p['y']*1e7+.5),p['i'])
        url='houses/'+slug+'/'
        records.append([title,area,status,', '.join(years),stamp,notes,base+url,base+'#'+jump])
        image=f'<img loading="lazy" src="../photos/{e(photos[len(p["u"])-1])}" alt="Фото будинку">' if photos else ''
        cards.append(f'''<article data-area="{e(area)}" data-years="{' '.join(years)}" data-status="{e(status)}" data-date="{updated}">
<a class="photo" href="../{url}">{image}</a><section>
<small>{e(status)} · Мікрорайон {e(area)}</small>
<h2><a href="../{url}">{e(title)}</a></h2>
<p>Оновлення фото · {stamp.strftime('%d.%m.%Y') if stamp else 'дата невідома'}</p>
<details><summary>Хронологія та фото ({len(photos)})</summary><p>{e(notes)}</p><a href="../{url}">Переглянути всі фото</a></details>
<a class="go" href="../#{jump}">Показати на мапі</a></section></article>''')
    excel(dest/'registry.xlsx',records)
    body="""<h1>Реєстр будинків</h1>
<p>Сіверськодонецьк · Демонтаж і плани робіт</p>
<form><label>Адреса<input type="search" placeholder="Сучасна або стара назва"></label>
<label>Мікрорайон<select id="area"><option value="">Усі</option></select></label>
<label>Рік згадки<select id="years"><option value="">Усі</option></select></label>
<label>Стан за мапою<select id="status"><option value="">Усі</option></select></label>
<label>Сортування<select id="sort"><option value="new">Спочатку оновлені</option><option value="old">Спочатку давніші</option><option value="name">За адресою</option></select></label>
<button type="reset">Скинути фільтри</button></form>
<nav><strong role="status"></strong><a download href="registry.xlsx">Завантажити весь реєстр · Excel</a></nav>
<details><summary>Як читати дані</summary><p>Один запис об’єднує події з картки будинку. Якщо після оголошення зафіксовано роботи, показуємо роботи. Шар “Демонтаж будинків” сам собою не підтверджує повного знесення.
Рік стосується згадок у хронології. Оновлення фото — дата, коли сайт уперше зафіксував новий файл після початку обліку. Дата зйомки може відрізнятися.</p></details>
<section id="list">"""+''.join(cards)+'</section>'
    page=doc('Реєстр будинків Сіверськодонецька','Демонтаж будинків за адресами, мікрорайонами та роками. Фото й хронологія.',base+'registry/','share.jpg',body,'../')
    page=page.replace("script-src 'none'","script-src 'self'").replace('</head>','<link rel="stylesheet" href="../registry.css"><script defer src="../registry.js"></script></head>')
    (dest/'index.html').write_text(page,'utf8')
