/* Service worker do app Brasileirão.
   - Arquivos do próprio site: tenta a internet primeiro (assim as atualizações chegam logo) e usa a cópia guardada se estiver offline.
   - Escudos, fotos e fontes: usa a cópia guardada na hora e atualiza em segundo plano.
   Para forçar todo mundo a baixar tudo de novo, troque o número da versão abaixo. */
const VERSAO = 'v1';
const SHELL = 'shell-' + VERSAO;
const MIDIA = 'midia-' + VERSAO;
const ARQUIVOS = ['app.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(SHELL)
      .then(c => Promise.all(ARQUIVOS.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== MIDIA).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) { const cp = res.clone(); caches.open(SHELL).then(c => c.put(req, cp)); }
          return res;
        })
        .catch(() =>
          caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('app.html') : Response.error()))
        )
    );
    return;
  }

  const midia = req.destination === 'image' || req.destination === 'font' || req.destination === 'style' ||
    /(^|\.)(football-data\.org|wikimedia\.org|googleapis\.com|gstatic\.com)$/.test(url.hostname);
  if (midia) {
    e.respondWith(
      caches.open(MIDIA).then(c =>
        c.match(req).then(hit => {
          const rede = fetch(req).then(res => { if (res && (res.ok || res.type === 'opaque')) c.put(req, res.clone()); return res; }).catch(() => hit);
          return hit || rede;
        })
      )
    );
  }
});
