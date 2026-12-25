// Never cache live records, analytics, images or map tiles.
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.mode!=='navigate'||!req.url.startsWith(self.registration.scope))return
 event.respondWith(fetch(req).catch(()=>new Response('<!doctype html><html lang=uk><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Мапа міста</title><body style="background:#07162e;color:white;font:18px system-ui;padding:8vw"><h1>Немає зв’язку</h1><p>Для завантаження мапи потрібен інтернет.</p><a style="color:#7deaff" href="./">Повторити</a></body></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}})))
})
