'use strict';
const get=id=>document.getElementById(id);
const form=document.querySelector('form'), list=get('list');
const norm=s=>s.toLowerCase().replace(/[^\p{L}\d]/gu,'');
const compare=new Intl.Collator('uk',{numeric:true}).compare;
const cards=Array.from(list.children,el=>{
  const name=el.querySelector('h2').textContent;
  return {el,name,key:norm(name.replace(/\([^)]*\)/g,'')),all:norm(name), ...el.dataset};
});
for(const field of ['area','years','status']){
  const values=new Set(cards.flatMap(c=>field==='years'?c.years.split(' '):[c[field]]));
  for(const v of [...values].filter(Boolean).sort(compare))get(field).add(new Option(v,v));
}
function render(){
  const terms=form.querySelector('input').value.split(/\s+/).map(norm);
  let count=0;
  const sort=get('sort').value;
  cards.sort((a,b)=>{
    if(sort!=='name'){
      if(!a.date!==!b.date)return a.date?-1:1;
      const order=compare(a.date,b.date);
      if(order)return sort==='new'?-order:order;
    }
    return compare(a.name,b.name);
  });
  for(const c of cards){
    c.el.hidden=!(terms.every(t=>c.all.includes(t)||c.key.includes(t)) &&
      (!get('area').value||c.area===get('area').value) &&
      (!get('years').value||c.years.split(' ').includes(get('years').value)) &&
      (!get('status').value||c.status===get('status').value));
    if(!c.el.hidden)count++;
    list.append(c.el);
  }
  document.querySelector('strong[role=status]').textContent=count?'Показано '+count+' з '+cards.length:'Збігів немає. Змініть фільтри.';
}
form.oninput=render;
form.onreset=()=>setTimeout(render,0);
form.onsubmit=e=>e.preventDefault();
render();
