const $=id=>document.getElementById(id),m=L.map('map',{zoomControl:false,zoomSnap:.25,maxZoom:19,minZoom:12}).setView([48.947,38.506],15)
L.control.zoom({position:'bottomright'}).addTo(m)
const names=settings.names,colors=settings.colors
let base,visible,layerRequest=0,clearGoogle=()=>{}
;['Світла','Темна','Супутник (за 2024 р.)'].forEach((n,i)=>{
let b=document.createElement('button');b.textContent=n;$('bases').append(b)
if(i===2){
 b.title='Esri · Сіверськодонецьк, 2024 рік'
 const year=document.createElement('span')
 year.className='esri-year';year.textContent='(за 2024 р.)'
 b.replaceChildren('Супутник ',year)
}
b.onclick=()=>{layerRequest++;clearGoogle();document.getElementById('googleMenu')?.setAttribute('hidden','');document.getElementById('googleToggle')?.setAttribute('aria-expanded','false');if(base)m.removeLayer(base)
$('map').className=$('map').className.replace(/ theme[01234]/g,'')+' theme'+i;
base=L.tileLayer(i===2?'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}':'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,maxNativeZoom:i===2?18:19,attribution:i===2?'Tiles © Esri, Maxar, Earthstar Geographics':'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m)
document.querySelectorAll('#bases button').forEach(x=>x.classList.toggle('on',x===b))}
if(i===(dark?1:0))b.click()})
const group=L.layerGroup().addTo(m),dot=i=>'<i style="--c:'+colors[i]+'"></i>',esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
$('filters').innerHTML=names.map((n,i)=>'<label '+(n?'':'hidden')+'><input type=checkbox checked>'+dot(i)+esc(n)+'<b>'+data.filter(p=>p.i===i).length+'</b></label>').join('')
const checks=[...document.querySelectorAll('label input')]
for(let y=lastYear;y>=2022;y--)$('year').add(new Option('Згадка в описі · '+y,y))
data.forEach((p,k)=>{p.k=k;p.ll=[p.y,p.x]})
init();
function img(p,j){return '<img loading=lazy src="photos/'+p.u[j]+'" alt="Фото '+(j+1)+'">'}
function show(p){m.closePopup();
let d=$('detail');d.hidden=false;d.innerHTML='<button id=close aria-label="Закрити">×</button>'+dot(p.i)+' '+esc(names[p.i])+'<h2>'+esc(p.n)+'</h2><div id=gallery></div><p>'+esc(p.t).replace(/https?:\/\/[^\s<>"]+/g,u=>'<a target=_blank href="'+u+'">'+u+'</a>')+'</p><div id=more></div>'
$('close').onclick=()=>{d.hidden=true;if(focusLayer)m.removeLayer(focusLayer)}
let j=0,h=p.u.length-1
function gallery(compare=false){
let g=$('gallery')
g.innerHTML='<div style="position:relative">'+img(p,j).replace('<img','<img id=photo')+(compare?img(p,h).replace('<img','<img id=overlay style="position:absolute;inset:0;width:100%;height:31vh;object-fit:contain;background:#181918;clip-path:inset(0 50% 0 0)"'):'')+'</div>'
if(h<0){g.innerHTML='';return}
if(h===0)return
if(compare){let opts=p.u.map((_,i)=>'<option value='+i+'>Фото '+(i+1)+'</option>').join('')
g.innerHTML+='<input type=range aria-label="Межа кадрів"><div class=row><select id=a>'+opts+'</select><select id=b>'+opts+'</select></div><button id=back>← До галереї</button>'
$('a').value=h;$('b').value=j
g.querySelector('input').oninput=e=>$('overlay').style.clipPath='inset(0 '+(100-e.target.value)+'% 0 0)'
for(let id of ['a','b'])$(id).onchange=()=>{let el=$(id==='a'?'overlay':'photo'),v=$(id).value;el.src='photos/'+p.u[v]}
$('back').onclick=()=>gallery();return}
g.innerHTML+='<header><button id=prev>←</button>'+(j+1)+' / '+(h+1)+'<button id=next>→</button><button id=compare>Порівняти</button></header>'
$('next').onclick=()=>{j=(j+1)%(h+1);gallery()};$('prev').onclick=()=>{j=(j+h)%(h+1);gallery()};$('compare').onclick=()=>{if(j===h)j=0;gallery(true)}
}
gallery();d.scrollTop=0
data.filter(o=>o!==p&&o.key===p.key).forEach(o=>{let b=document.createElement('button');b.textContent='Також за адресою · '+names[o.i];b.onclick=()=>show(o);$('more').append(b)})
enhance(p)
}
function fit(){m.closePopup();if(visible.length)m.fitBounds(visible.map(p=>p.ll),{paddingTopLeft:[26,85],paddingBottomRight:[40,40],maxZoom:17})}
function render(){if(focusLayer)m.removeLayer(focusLayer);
$('detail').hidden=true;group.clearLayers()
let terms=$('q').value.toLowerCase().split(/[ ,]+/)
visible=data.filter(p=>checks[p.i].checked&&terms.every(t=>p.n.toLowerCase().includes(t))&&matches(p))
$('count').textContent='Записів · '+visible.length+' / '+data.length
$('list').innerHTML=visible.map(p=>'<button class=row>'+ (p.u.length?img(p,0):'')+dot(p.i)+'<span>'+badge(p)+esc(p.n)+'<sub>'+esc(names[p.i])+'</sub></span><b>›</b></button>').join('')||'Збігів немає. Спробуйте іншу адресу або скиньте фільтри.'
visible.forEach((p,i)=>{
$('list').children[i].onclick=()=>show(p)
})
paint();fit()}
$('reset').onclick=()=>{clearFilters();checks.forEach(c=>c.checked=true);$('q').value=$('year').value='';render()}
$('filters').onchange=$('year').onchange=$('q').oninput=render;$('fit').onclick=()=>{$('detail').hidden=true;fit()};m.on('click',()=>$('detail').hidden=true);document.onkeydown=e=>{if(e.key==='Escape'&&!$('zoom').open){m.closePopup();$('detail').hidden=true}};render();start()
function previewHouse(p,marker){
 $('detail').hidden=true
 marker.closeTooltip?.();selectHouse(p)
 const card=document.createElement('div')
 card.className='house'
 card.innerHTML='<strong>'+esc(p.n)+'</strong>'+(p.u.length?img(p,0).replace('loading=lazy',''):'')+'<div>'+dot(p.i)+' '+esc(names[p.i])+'</div>'+(p.t?'<p>'+esc(p.t)+'</p>':'')
 for(const o of [p,...data.filter(x=>x!==p&&x.key===p.key)]){
 const btn=document.createElement('button')
 btn.innerHTML=(o===p?'Докладніше':dot(o.i)+' '+esc(names[o.i]))+(o.u.length?' · '+o.u.length+' фото':'')+' →'
 btn.onclick=()=>show(o)
 card.append(btn)
 }
 L.popup({className:'houseBubble',offset:[0,-8],maxWidth:Math.min(275,m.getSize().x-58),autoPanPaddingTopLeft:[10,62],autoPanPaddingBottomRight:[10,12]}).setLatLng(p.ll).setContent(card).openOn(m)
}

// Optional Google Map Tiles API. Only a referrer-restricted browser key belongs here.
const googleTabEnabled=false
if(googleTabEnabled){
 const key=settings.googleTilesKey||''
 const panel=$('bases'),menu=document.createElement('div'),toggle=document.createElement('button')
 const notice=document.createElement('div')
 menu.id='googleMenu';menu.hidden=true;notice.hidden=true;notice.setAttribute('role','status')
 toggle.id='googleToggle';toggle.textContent='Google ▾';toggle.setAttribute('aria-controls',menu.id)
 panel.append(toggle,menu)
 const links=[]
 function openMenu(open){
   menu.hidden=!open
   toggle.setAttribute('aria-expanded',String(open))
   if(open)updateLinks()
 }
 function updateLinks(){
   const c=m.getCenter().wrap()
   for(const [a,mode] of links){
     a.href='https://www.google.com/maps/@?'+new URLSearchParams({api:'1',map_action:'map',basemap:mode,center:c.lat.toFixed(7)+','+c.lng.toFixed(7),zoom:Math.round(m.getZoom())})
   }
 }
 for(const [mode,label] of [['roadmap','Карта'],['satellite','Супутник']]){
   if(key){
     const choice=document.createElement('button')
     choice.textContent='Google · '+label
     choice.onclick=()=>start(mode)
     menu.append(choice)
   }
   const a=document.createElement('a');a.target='_blank';a.rel='noopener noreferrer'
   a.textContent=(key?'Відкрити · ':'Google · ')+label+' ↗'
   a.onclick=()=>openMenu(false);links.push([a,mode]);menu.append(a)
 }
 menu.append(notice)
 toggle.onclick=()=>openMenu(menu.hidden)
 document.addEventListener('click',e=>{if(!menu.contains(e.target)&&!toggle.contains(e.target))openMenu(false)})
 panel.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){openMenu(false);toggle.focus();e.stopPropagation()}})
 m.on('moveend',()=>{if(!menu.hidden)updateLinks()})
 openMenu(false)
 const endpoint='https://tile.googleapis.com/'
 const sessions=new Map()
 async function request(path,params,body){
   const res=await fetch(endpoint+path+'?'+new URLSearchParams({...params,key}),{
     signal:AbortSignal.timeout(12000),...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
   })
   if(!res.ok)throw Error('Google Maps')
   return res.json()
 }
 async function start(mode){
   const id=++layerRequest
   notice.textContent='Завантаження…';notice.hidden=false
   function fail(){
     if(id!==layerRequest)return
     sessions.delete(mode)
     if(base?.googleLayer)panel.children[dark?1:0].click()
     notice.textContent='Шар недоступний. Відкрийте Google Maps за посиланням ↗'
     notice.hidden=false;openMenu(true)
   }
   try{
     let session=sessions.get(mode)
     if(!session||Number(session.expiry)*1000<Date.now()+60000){
       session=await request('v1/createSession',{}, {mapType:mode,language:'uk',region:'UA'})
       if(!session.session)throw Error('Missing session')
       sessions.set(mode,session)
     }
     if(id!==layerRequest)return
     const token=session.session
     async function attribution(){
       const b=m.getBounds()
       const view=await request('tile/v1/viewport',{session:token,zoom:Math.round(m.getZoom()),north:b.getNorth(),south:b.getSouth(),east:b.getEast(),west:b.getWest()})
       if(!view.copyright)throw Error('Missing attribution')
       return 'Google Maps · '+esc(view.copyright)
     }
     let credit=await attribution()
     if(id!==layerRequest)return
     const layer=L.tileLayer(endpoint+'v1/2dtiles/{z}/{x}/{y}?'+new URLSearchParams({key,session:token}),{maxZoom:19,attribution:credit})
     layer.googleLayer=true
     clearGoogle();m.removeLayer(base)
     base=layer
     $('map').className=$('map').className.replace(/ theme[0-4]/g,'')+' theme'+(mode==='roadmap'?3:4)
     for(const el of panel.children)el.classList.toggle('on',el===toggle)
     toggle.textContent=mode==='roadmap'?'Google ▾':'Google Sat ▾'
     let version=0,errors=0
     async function refresh(){
       const seq=++version
       try{
         const next=await attribution()
         if(seq!==version||layer!==base||credit===next)return
         m.attributionControl.removeAttribution(credit)
         layer.options.attribution=credit=next
         m.attributionControl.addAttribution(credit)
       }catch{if(layer===base&&seq===version)fail()}
     }
     clearGoogle=()=>{m.off('moveend',refresh);layer.off('tileerror');toggle.textContent='Google ▾';notice.hidden=true;clearGoogle=()=>{}}
     layer.on('tileerror',()=>{if(++errors>=3)fail()}).on('tileload',()=>{errors=0})
     layer.addTo(m);m.on('moveend',refresh)
     notice.hidden=true;openMenu(false)
   }catch{fail()}
 }
}
