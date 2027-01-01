(() => {
  const id = 'G-ZV9SHR2F67', key = 'sievierodonetsk-map.analytics.v1';
  const flag = 'ga-disable-' + id;
  const panel = document.querySelector('#cookiePanel');
  const status = panel.querySelector('p');
  let active = false, timer;
  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      if (v && v.until > Date.now() && typeof v.allow === 'boolean') return v;
    } catch {}
  }
  function clearCookies() {
    for (const name of ['_ga', '_ga_ZV9SHR2F67'])
      for (const path of ['/', '/sievierodonetsk-map/', '/sievierodonetsk-map'])
        for (const domain of ['', '; Domain=' + location.hostname])
          document.cookie = name + '=; Max-Age=0; Path=' + path + domain;
  }
  function apply(v) {
    clearTimeout(timer);
    const allowed = !!v?.allow;
    window[flag] = !allowed;
    if (v) timer = setTimeout(sync, Math.min(86400000, v.until - Date.now() + 10));
    if (!allowed) {
      clearCookies();
      if (active) location.reload();
      return;
    }
    if (active) return;
    active = true;
    window.dataLayer = window.dataLayer || [];
    function gtag(){window.dataLayer.push(arguments)}
    gtag('js', new Date());
    gtag('config', id, {
      cookie_domain:'none', cookie_path:'/sievierodonetsk-map/',
      cookie_expires:Math.max(1, Math.floor((v.until-Date.now())/1000)), cookie_update:false,
      allow_google_signals:false, allow_ad_personalization_signals:false,
      page_location:location.origin + location.pathname
    });
    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    document.head.append(s);
  }
  function show(modal) {
    if (panel.open) panel.close();
    status.textContent = active ? 'Аналітику ввімкнено.' : 'Аналітику вимкнено.';
    if (modal) panel.showModal();
    else panel.show();
  }
  function sync() {
    const v = read();
    apply(v);
    if (!v && !panel.open) show(false);
    if (v && panel.open) panel.close();
  }
  panel.querySelectorAll('[data-allow]').forEach(b => b.onclick = () => {
    const end = new Date();
    end.setMonth(end.getMonth()+6);
    const v = {allow:b.dataset.allow === 'yes', until:+end};
    try { localStorage.setItem(key, JSON.stringify(v)); }
    catch {
      if (v.allow) {
        status.textContent = 'Не вдалося зберегти вибір. Аналітика залишиться вимкненою.';
        return;
      }
      try { localStorage.removeItem(key); } catch {}
    }
    panel.close();
    apply(v);
  });
  document.querySelectorAll('[data-cookies]').forEach(b => b.onclick = () => show(true));
  addEventListener('storage', e => { if (!e.key || e.key === key) sync(); });
  addEventListener('pageshow', e => { if(e.persisted) sync(); });
  sync();
  if (location.hash === '#cookies') {
    history.replaceState(null,'',location.pathname+location.search);
    show(true);
  }
})();
