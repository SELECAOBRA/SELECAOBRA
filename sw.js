/* Seleção BR: sempre priorizar a versão publicada no GitHub Pages.
   Não armazena novos arquivos em cache. Remove caches antigos do site. */
const CACHE_PREFIX = 'hcr2-calculator-';

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(CACHE_PREFIX))
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  // Não interferir em Google Docs Viewer, CDNs ou outros domínios.
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    try {
      // Bypassa o cache HTTP e o cache gerenciado pelo Service Worker.
      return await fetch(request, { cache: 'no-store' });
    } catch (error) {
      // Sem conexão: usar cópia antiga somente se já existir.
      const cached = await caches.match(request, { ignoreSearch: true });
      if (cached) return cached;
      throw error;
    }
  })());
});
