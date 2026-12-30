let fav=new Set(),only=false,heat=false,hot,focusLayer,filterFn,statLabel='',lastYear=Math.max(2026,new Date().getFullYear()),years=Array.from({length:lastYear-2021},(_,i)=>2022+i)
const unique=a=>[...new Map(a.map(p=>[p.key,p])).values()],total=a=>unique(a).length
const annual=p=>[...new Set((p.t.replace(/https?:\/\/\S+/g,'').match(/(?<!\d)20[2-9][0-9](?!\d)/g)||[]).map(Number).filter(y=>years.includes(y)))].sort()
const button=(t,fn)=>{let b=document.createElement('button');b.textContent=t;b.onclick=fn;return b}
function init(){
$('time').max=lastYear+1;$('time').value=lastYear+1;$('ticks').textContent=years.join(' ')+' Усі'
try{fav=new Set(JSON.parse(localStorage.getItem('favs')||'[]'))}catch{}
data.forEach((p,i)=>{
 Object.assign(p,geo[i]);p.years=annual(p)
 let sig=[p.x,p.y,p.i,p.n].join("|");if(!baseline.includes(sig)){try{p.addedAt=localStorage["added"+sig]||new Date().toISOString();localStorage["added"+sig]=p.addedAt}catch{}}
 let n=p.n.replace(/ *\([^)]*\)/g,'').replace('Хімііків','Хіміків').replace('Курчатова','Князя Володимира').replace(/\.\s*/g,'. ').replace(/\s+/g,' ').split(/ \/ | та /)[0].trim()
 if(p.legacy===88)n='вул. Травнева, 10'
 p.street=n.replace(/,? \d+.*$/,'');p.num=n.match(/\d+[А-Яа-я]?/)?.[0]||'•'
 p.key=n.toLowerCase().replace(/[.,\s]/g,'')
 p.slug='h'+Math.round(p.x*1e7)+'-'+Math.round(p.y*1e7)+'-'+p.i
})
m.attributionControl.addAttribution('<a href="https://www.openstreetmap.org/copyright">Контури © OSM · ODbL</a>')
m.on('zoomend',()=>{if(visible)paint()})
$('thermal').onclick=()=>mode(true);$('normal').onclick=()=>mode(false)
$('time').oninput=()=>{m.stop();let y=+$('time').value;$('year').value=y===(lastYear+1)?'':y;render()}
$('alltime').onclick=()=>{$('time').value=(lastYear+1);$('time').oninput()}
$('stats').onclick=()=>panel(true)
$('maptab').onclick=()=>{panel(false);only=false;filterFn=null;statLabel='';render()}
$('stars').onclick=()=>{clearFilters();only=true;render()}
$('fold').onclick=()=>{document.body.classList.toggle('folded');resize()}
$('expand').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{document.body.classList.toggle('wide');resize()}}
document.onfullscreenchange=()=>{document.body.classList.toggle('wide',!!document.fullscreenElement);resize()}
$('zoom').onclose=()=>{$('big').removeAttribute('src')}
}
function resize(){requestAnimationFrame(()=>{m.invalidateSize();paint()})}
function start(){
 const p=data.find(o=>'#'+o.slug===location.hash);if(p)show(p)
 window.addEventListener('hashchange',()=>{let p=data.find(o=>'#'+o.slug===location.hash);if(p)show(p)})
}
function mode(h){heat=h;$('thermal').classList.toggle('on',h);$('normal').classList.toggle('on',!h);paint()}
function panel(stats){
 $('searchpanel').hidden=stats;$('report').hidden=!stats
 $('stats').classList.toggle('on',stats);$('maptab').classList.toggle('on',!stats&&!only);$('stars').classList.toggle('on',!stats&&only)
 if(stats)report()
 document.querySelector('aside').scrollTop=0
}
function clearFilters(){only=false;filterFn=null;statLabel='';$('time').value=(lastYear+1);$('q').value=$('year').value='';checks.forEach(c=>c.checked=true);panel(false)}
function matches(p){return (!only||fav.has(p.key))&&(!filterFn||filterFn(p))&&(!$('year').value||p.years.includes(+$('year').value))}
function badge(p){return p.addedAt&&Date.now()-Date.parse(p.addedAt)<30*864e5&&Date.now()>=Date.parse(p.addedAt)?'<small>Нове </small>':(/грудня 2026|12\.2026/.test(p.t)?'<small>Грудень 2026 · </small>':'')}
function selectHouse(p){
 if(focusLayer)m.removeLayer(focusLayer)
 focusLayer=L.circleMarker(p.ll,{radius:14,color:'#41dfff',weight:3,fillOpacity:.18,interactive:false}).addTo(m)
}
function paint(){
 group.clearLayers();if(hot){m.removeLayer(hot);hot=null}
 let z=m.getZoom(),houses=unique(visible)
 $('hint').textContent=heat?'Щільність адрес у вибірці. Теплі кольори означають більше адрес поруч.':'Наблизьте мапу, щоб побачити контури та номери.'
 $('period').textContent=[statLabel,$('year').value?'Згадки за '+$('year').value+' рік, включно з датами фото':'',only?'Обрані на цьому пристрої':''].filter(Boolean).join(' · ')
 $('stars').classList.toggle('on',only&&$('report').hidden);$('maptab').classList.toggle('on',!only&&$('report').hidden)
 if(heat){if(houses.length)hot=L.heatLayer(houses.map(p=>[p.y,p.x,1]),{radius:34,blur:25,maxZoom:15,minOpacity:.48}).addTo(m);return}
 let bins=new Map()
 for(let p of houses){let c=m.project(p.ll),key=z<15.75?Math.floor(c.x/45)+'-'+Math.floor(c.y/45):p.key;if(!bins.has(key))bins.set(key,[]);bins.get(key).push(p)}
 for(let a of bins.values()){
 let p=a[0],bounds=L.latLngBounds(a.map(x=>x.ll))
 if(a.length>1){L.marker(bounds.getCenter(),{icon:L.divIcon({className:'cluster',iconSize:[34,34],html:String(a.length)})}).addTo(group).on('click',()=>m.flyToBounds(bounds,{maxZoom:17,padding:[45,45],duration:.55}));continue}
 let entries=visible.filter(x=>x.key===p.key)
 let paths=new Set()
 for(let o of entries){
 let interact=layer=>layer.addTo(group).bindTooltip(esc(o.n)+' · '+names[o.i]).on('click',e=>previewHouse(o,e.target))
 let style={bubblingMouseEvents:false,weight:2,color:colors[o.i],fillColor:colors[o.i],fillOpacity:.38}
 if(z>=16&&o.poly&&!paths.has(o.id)){paths.add(o.id);interact(L.polygon(o.poly,style))}
 if(z<17||!o.poly)interact(L.circleMarker(o.ll,{...style,radius:7,color:'white',fillOpacity:1}))
 }
 if(z>=17) interactNumber(p)
 }
}
function interactNumber(p){L.marker(p.ll,{icon:L.divIcon({className:'number',iconSize:[32,25],html:'<span style="background:'+colors[p.i]+'">'+p.num+'</span>'})}).addTo(group).bindTooltip(esc(p.n)).on('click',e=>previewHouse(p,e.target))}
let demolitionYear
function firstDemolitionMonth(text){
 const words='січня лютого березня квітня травня червня липня серпня вересня жовтня листопада грудня'.split(' ')
 const months='січень лютий березень квітень травень червень липень серпень вересень жовтень листопад грудень'.split(' ')
 const clean=text.toLowerCase().replace(/https?:\/\/\S+/g,' ')
 const dates=[]
 function add(y,m,d=1){
   y=Number(y);m=Number(m)
   if(y>=2022&&y<=lastYear&&m>=1&&m<=12&&d>=1&&d<=new Date(y,m,0).getDate())dates.push(y*100+m)
 }
 for(const [,day,m,y] of clean.matchAll(/(?<![\d.])(?:(\d{1,2})\.)?(\d{1,2})\.(20\d\d|\d\d)(?!\d)/g)){
   if(y.length===4||day)add(y.length===2?'20'+y:y,m,day)
 }
 for(const [,y,m] of clean.matchAll(/\b(20\d\d)-(\d\d)\b/g))add(y,m)
 for(const [,word,y] of clean.matchAll(/([а-яіїєґ]+)\s+(20\d\d)\b/gu))add(y,Math.max(words.indexOf(word),months.indexOf(word))+1)
 return dates.length?Math.min(...dates):null
}
function demolitionChart(parent){
 const first=new Map()
 for(const p of data){
   if(p.i!==1)continue
   const date=firstDemolitionMonth(p.t||'')
   if(!first.has(p.key)||date&&(!first.get(p.key)||date<first.get(p.key)))first.set(p.key,date)
 }
 const block=document.createElement('div')
 block.id='demolitionChart'
 block.innerHTML='<h3>Демонтаж за місяцями</h3><p>Кожну адресу рахуємо один раз за найранішою датою в описі шару “Демонтаж будинків”. Це може бути дата фото або початку робіт, а не завершення демонтажу.</p><label>Рік <select></select></label><p role="status"></p><div></div>'
 parent.append(block)
 const select=block.querySelector('select'),bars=block.lastElementChild
 const months='Січень Лютий Березень Квітень Травень Червень Липень Серпень Вересень Жовтень Листопад Грудень'.split(' ')
 const dates=[...first.values()]
 for(const year of years.slice().reverse())select.add(new Option(year,year))
 select.value=String(demolitionYear||Math.max(...dates.filter(Boolean).map(d=>Math.floor(d/100)),years[0]))
 function row(label,code,count,max){
   const b=button('',()=>{
     clearFilters()
     filterFn=p=>p.i===1&&first.get(p.key)===code
     statLabel='Демонтаж · '+label+(code?' '+demolitionYear:'')
     render()
     $('maptab').focus({preventScroll:true})
   })
   b.className='bar'
   b.disabled=!count
   b.style.cursor=count?'pointer':'default'
   b.style.setProperty('--pct',100*count/max+'%')
   b.innerHTML='<span>'+label+'</span><b>'+count+'</b>'
   bars.append(b)
 }
 select.onchange=()=>{
   demolitionYear=Number(select.value)
   bars.replaceChildren()
   const counts=months.map((_,i)=>dates.filter(d=>d===demolitionYear*100+i+1).length)
   block.querySelector('[role=status]').textContent='Адрес за '+demolitionYear+' рік — '+counts.reduce((a,b)=>a+b,0)
   const max=Math.max(1,...counts)
   counts.forEach((n,i)=>row(months[i],demolitionYear*100+i+1,n,max))
   const unknown=dates.filter(d=>d===null).length
   if(unknown)row('Без місяця або року · весь архів',null,unknown,unknown)
 }
 select.onchange()
}

function report(){
 let r=$('report')
 r.innerHTML='<h2>Архів міста</h2><div class=metrics>'+[[total(data),'Унікальні адреси'],[data.length,'Записи'],[data.reduce((s,p)=>s+p.u.length,0),'Фото в записах'],[Number(settings.views).toLocaleString('uk-UA'),'Перегляди оригіналу']].map(([n,t])=>'<div><strong>'+n+'</strong>'+t+'</div>').join('')+'</div><p><a href="https://www.google.com/maps/d/viewer?mid=1e1nrKzKeFwd3RZix1LFkNeuagLJUDao" target="_blank">Google My Maps ↗</a> · '+esc(settings.date)+'. Лічильник оригіналу без відвідувань цього сайту.</p><p>Весь архів. Будинки рахуємо за нормалізованими адресами. Адреса може бути в кількох категоріях. Натисніть рядок, щоб знайти її на мапі.</p>'
 if(settings.recent){
   const line=document.createElement('div')
   line.style.cssText='background:var(--card);padding:12px 14px;border-radius:10px;font-size:13px;line-height:1.55'
   line.innerHTML='<strong style="font-size:23px;color:var(--accent)">'+Number(settings.recent.count)+'</strong> · Нові фото за 30 днів<div style="color:var(--muted);font-size:11px">Облік із '+esc(settings.recent.start)+'. Рахуємо унікальні фото з архіву за датою першої появи на сайті.</div>'
   r.querySelector('.metrics').after(line)
 }
 function rows(title,defs){
 let h=document.createElement('h3');h.textContent=title;r.append(h)
 let arr=defs.map(([t,f])=>[t,f,total(data.filter(f))]),max=Math.max(1,...arr.map(x=>x[2]))
 for(let [t,f,n] of arr){let b=button('',()=>{clearFilters();filterFn=f;statLabel=t;render()});b.className='bar';b.style.setProperty('--pct',100*n/max+'%');b.innerHTML='<span>'+esc(t)+'</span><b>'+n+'</b>';r.append(b)}
 }
 rows('Адреси за категоріями',names.map((n,i)=>[n,x=>x.i===i]).filter(([n])=>n))
 r.insertAdjacentHTML('beforeend','<p>Шар демонтажу включає розпочаті роботи.</p>')
 demolitionChart(r)
 rows('Адреси за роками згадок',years.map(y=>[String(y),x=>x.years.includes(y)]).concat([['Без зазначеного року',x=>!x.years.length]]))
 r.insertAdjacentHTML('beforeend','<p>Враховано роки з описів, зокрема дати знімків. Вони можуть відрізнятися від дат подій.</p>')
 for(let [k,title] of [['street','Вулиці'],['area','Квартали й мікрорайони']]){
 let list=[...new Set(data.map(p=>p[k]))].map(t=>[t,p=>p[k]===t]);list.sort((a,b)=>total(data.filter(b[1]))-total(data.filter(a[1]))||a[0].localeCompare(b[0],'uk',{numeric:true}));rows(title,list)}
 r.insertAdjacentHTML('beforeend','<p>Межі й контури за OpenStreetMap, 23.12.2026. Зіставлено за координатами й номером. Дані можуть бути неповними.</p>')
}
function enhance(p){
 selectHouse(p)
 const z=Math.max(17,m.getZoom()),center=m.unproject(m.project(p.ll,z).add([m.getSize().x>720?185:0,0]),z)
 m.stop().flyTo(center,z,{duration:.62})
 let actions=document.createElement('div');actions.className='actions'
 const star=button('',()=>{if(fav.has(p.key))fav.delete(p.key);else fav.add(p.key);try{localStorage.setItem('favs',JSON.stringify([...fav]))}catch{}sync();if(only){render();if(!fav.has(p.key))$('detail').hidden=true}})
 function sync(){star.textContent=fav.has(p.key)?'★ В обраних':'☆ В обрані'}sync()
 const share=button('Поділитися',async()=>{let url=p.house?new URL('./houses/'+p.house+'/',location.href).href:location.origin+location.pathname+'#'+p.slug
 try{if(navigator.share){await navigator.share({title:p.n,url});return}await navigator.clipboard.writeText(url);share.textContent='Скопійовано'}catch(e){if(e.name!=='AbortError')prompt('Посилання на будинок',url)}})
 const link=document.createElement('a');link.href='https://t.me/Kitsune_Pryimalnya_bot';link.target='_blank';link.textContent='Надіслати фото ↗'
 actions.append(star,share,link)
 if(p.house){
   const page=document.createElement('a')
   page.href='./houses/'+p.house+'/'
   page.textContent='Сторінка будинку ↗'
   actions.append(page)
 }
 $('gallery').after(actions)
 $('gallery').onclick=e=>{if(e.target.id==='photo'&&!$('overlay'))viewer(p,+e.target.alt.split(' ')[1]-1)}
 let related=data.filter(x=>x.key===p.key)
 let more=$('more');more.innerHTML='<h3>Хронологія за описами</h3>'
 let items=[]
 for(let o of related){
 let lines=o.t.split('\n').filter(x=>x.trim())
 for(let y of o.years){let t=lines.filter(x=>x.includes(y)).join(' · ');items.push([y,o,t])}
 if(!o.years.length)items.push([0,o,'Дата не вказана'])
 }
 for(let [y,o,t] of items.sort((a,b)=>(a[0]||9999)-(b[0]||9999))){
 let b=button('',()=>show(o));b.className='event';b.innerHTML='<strong>'+(y||'Без року')+' · '+esc(names[o.i])+'</strong><span>'+esc(t)+'</span>';more.append(b)
 }
 more.append(button('До 2022 року · фото міста ↗',()=>viewer(null,0)))
}
const archive=[['39732438','2007 · Wolodymyr Lavrynenko','by-sa','3.0'],['58598357','2013 · YYurAA','by','3.0'],['52154824','Завантажено 2016 · MBxd1','by-sa','4.0']]
function viewer(p,j){
 const dlg=$('zoom'),el=$('big'),view=$('viewport'),cap=$('caption'),bar=$('zoomBar'),length=p?p.u.length:archive.length
 let scale=1,drag
 function size(n){scale=Math.max(1,Math.min(n,6));el.style.width=100*scale+'%';el.style.height=100*scale+'%';view.scrollLeft=(view.scrollWidth-view.clientWidth)/2;view.scrollTop=(view.scrollHeight-view.clientHeight)/2}
 function go(n){j=(n+length)%length;size(1);el.src=p?'photos/'+p.u[j]:archive[j][0]+'.jpg'
 cap.textContent=(j+1)+' / '+length+' · '
 if(p)cap.textContent+=p.n
 else{let [id,who,lic,v]=archive[j];cap.innerHTML+='Архів міста · <a target="_blank" href="https://commons.wikimedia.org/wiki/Special:Redirect/page/'+id+'">'+who+'</a> · <a target="_blank" href="https://creativecommons.org/licenses/'+lic+'/'+v+'/">CC '+lic.toUpperCase()+' '+v+'</a>'}}
 bar.replaceChildren(button('←',()=>go(j-1)),button('−',()=>size(scale-.5)),button('1:1',()=>size(1)),button('+',()=>size(scale+.5)),button('→',()=>go(j+1)),button('Закрити ×',()=>dlg.close()))
 dlg.onkeydown=e=>{if(e.key==='ArrowRight')go(j+1);if(e.key==='ArrowLeft')go(j-1)}
 view.onwheel=e=>{e.preventDefault();size(scale-Math.sign(e.deltaY)*.5)}
 el.ondblclick=()=>size(scale===1?2:1)
 el.ondragstart=()=>false
 el.onpointerdown=e=>{if(e.pointerType==='mouse'){el.setPointerCapture(e.pointerId);drag=[e.clientX+view.scrollLeft,e.clientY+view.scrollTop]}}
 el.onpointermove=e=>{if(drag){view.scrollLeft=drag[0]-e.clientX;view.scrollTop=drag[1]-e.clientY}}
 el.onpointerup=el.onpointercancel=()=>drag=null
 dlg.showModal();go(j)
}


function relativeSync(){
 const wrap=document.getElementById('map-sync')
 const time=wrap?.querySelector('time')
 const stamp=Date.parse(time?.dateTime)
 if(!Number.isFinite(stamp))return
 const exact=wrap.textContent.trim()
 const btn=document.createElement('button')
 btn.type='button'
 btn.style.cssText='padding:3px 0;background:transparent;color:inherit;font:inherit;text-align:left;text-decoration:underline dotted;text-underline-offset:3px'
 wrap.style.fontSize='calc(12px * var(--reader-scale,1))'
 btn.title=exact
 btn.append(time)
 wrap.replaceChildren(btn)
 let expanded=false
 const days=new Intl.RelativeTimeFormat('uk',{numeric:'always'})
 function update(){
   const min=Math.floor((Date.now()-stamp)/60000)
   const ago=min<1?'щойно':min<60?min+' хв тому':min<1440?Math.floor(min/60)+' год тому':days.format(-Math.floor(min/1440),'day')
   time.textContent=expanded||min<0?exact:'Оновлено '+ago
   btn.setAttribute('aria-label',time.textContent+(expanded?'. Показати, скільки часу минуло':'. '+exact))
 }
 btn.onclick=()=>{expanded=!expanded;update()}
 btn.onkeydown=e=>{if(e.key==='Escape'){expanded=false;update()}}
 update()
 setInterval(update,15000)
 document.addEventListener('visibilitychange',update)
 window.addEventListener('pageshow',update)
}

function mapChanges(){
 const about=document.getElementById('aboutText')
 if(!about)return
 const log=document.createElement('details')
 log.style.cssText='margin:14px 0;padding:12px;background:var(--card);border:1px solid var(--line);border-radius:10px'
 log.innerHTML='<summary style="cursor:pointer;color:var(--accent);font-weight:500">Що нового</summary>'
 for(const [date,items] of [
   ['30 грудня 2026',[
     'Під лічильником записів видно, скільки часу минуло після синхронізації. Натисніть на час, щоб побачити точну дату й час за Києвом.',
     'У статистиці можна обрати рік і місяць першої згадки про демонтаж та переглянути відповідні адреси на мапі.']],
   ['29 грудня 2026',[
     'У меню “Доступність” можна збільшити текст до 200% та ввімкнути високий контраст.',
     'Картки будинків і фотографії можна відкривати з клавіатури. Клавіша Esc закриває їх.',
     'Під час синхронізації сайт шукає контури будинків в OpenStreetMap. Якщо збіг неоднозначний, на мапі залишається позначка.']],
   ['28 грудня 2026',['Бічна панель плавно згортається вліво на комп’ютері та вниз на телефоні.']],
   ['27 грудня 2026',['Темна тема вмикається о 19:00, а світла — о 07:00 за часом пристрою. Тему можна змінити вручну.']]
 ]){
   const heading=document.createElement('h3'),list=document.createElement('ul')
   heading.textContent=date
   for(const item of items){
     const li=document.createElement('li')
     li.textContent=item
     list.append(li)
   }
   log.append(heading,list)
 }
 about.prepend(log)
}
document.addEventListener('DOMContentLoaded',()=>{relativeSync();mapChanges()},{once:true})
