/* RadPad service worker — network-first للصفحة بس.
   أونلاين: بيجيب الصفحة من الشبكة دايمًا، فمفيش نسخة قديمة تظهر (مش cache-first زي الأول).
   أوفلاين: بيخدم آخر نسخة متخزنة، عشان القارئ يفتح التطبيق ويقرا روايته المحمّلة.
   مابيمسحش أي كاش تاني (لا rp-mood-v1 ولا rp_offline) ومابيتدخلش في أي طلب غير فتح الصفحة. */
var CACHE = 'rp-shell-v3';
var SHELL = new URL('./index.html', self.location).href;

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    try {
      var keys = await caches.keys();
      for (var i = 0; i < keys.length; i++) {
        if (keys[i] === 'rp-shell' || keys[i] === 'rp-shell-v1' || keys[i] === 'rp-shell-v2') {
          try { await caches.delete(keys[i]); } catch (err) {}
        }
      }
    } catch (err) {}
    try { await self.clients.claim(); } catch (err) {}
  })());
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (!req || req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (err) { return; }
  if (url.origin !== self.location.origin) return;
  var shellPath;
  try { shellPath = new URL(SHELL).pathname; } catch (err) { shellPath = ''; }
  var isShell = req.mode === 'navigate' || url.pathname === shellPath;
  if (!isShell) return;
  e.respondWith((async function () {
    var fresh = null;
    try {
      fresh = await fetch(req);
    } catch (err) {
      fresh = null;
    }
    if (fresh && fresh.ok) {
      var copy = null;
      try { copy = fresh.clone(); } catch (err) {}
      if (copy) {
        /* التخزين بعد تسليم الرد للصفحة، ومابيتكررش لو الحجم زي ما هو */
        (async function () {
          try {
            var c = await caches.open(CACHE);
            var old = await c.match(SHELL, { ignoreSearch: true });
            var cl = fresh.headers.get('content-length') || '';
            var ol = old ? (old.headers.get('content-length') || '') : '';
            if (!old || !cl || cl !== ol) { await c.put(SHELL, copy); }
          } catch (err) {}
        })();
      }
      return fresh;
    }
    try {
      var hit = await caches.match(SHELL, { ignoreSearch: true });
      if (hit) return hit;
    } catch (err) {}
    if (fresh) return fresh;
    return new Response('<h1>RadPad</h1><p>محتاج نت أول مرة بس، وبعدها التطبيق بيفتح من غير نت.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  })());
});
