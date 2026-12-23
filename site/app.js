const $=id=>document.getElementById(id),m=L.map('map',{zoomControl:false,zoomSnap:.25,maxZoom:19,minZoom:12}).setView([48.947,38.506],15)
L.control.zoom({position:'bottomright'}).addTo(m)
const names=settings.names,colors=settings.colors
let base,visible
;['Світла','Темна','Супутник'].forEach((n,i)=>{
let b=document.createElement('button');b.textContent=n;$('bases').append(b)
b.onclick=()=>{if(base)m.removeLayer(base)
$('map').className=$('map').className.replace(/ theme[012]/g,'')+' theme'+i;
base=L.tileLayer(i===2?'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}':'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:i===2?'Tiles © Esri, Maxar, Earthstar Geographics':'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(m)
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
