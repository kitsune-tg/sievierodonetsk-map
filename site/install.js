{
 const btn=document.getElementById('installApp'),help=document.getElementById('installHelp')
 const standalone=matchMedia('(display-mode: standalone)')
 let request=null
 function update(){
   btn.hidden=standalone.matches||!!navigator.standalone
   if(btn.hidden)help.hidden=true
 }
 update()
 standalone.addEventListener?.('change',update)
 window.addEventListener('beforeinstallprompt',ev=>{ev.preventDefault();request=ev;help.hidden=true;btn.setAttribute('aria-expanded','false')})
 window.addEventListener('appinstalled',()=>{request=null;btn.hidden=help.hidden=true})
 btn.onclick=async()=>{
   if(request){
     const event=request;request=null
     try{await event.prompt();await event.userChoice;return}catch{}
   }
   help.hidden=!help.hidden
   btn.setAttribute('aria-expanded',String(!help.hidden))
 }
 if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
}
