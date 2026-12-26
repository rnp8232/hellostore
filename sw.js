// Saves the app on the device so it opens without internet
const FILES = ['./', './index.html', './manifest.json', './sync.js', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open('shop-v5').then(c => c.addAll(FILES))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin && url.host !== 'www.gstatic.com') return;
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone();
    caches.open('shop-v5').then(c => c.put(e.request, copy));
    return r;
  }).catch(() => caches.match(e.request)));
});
