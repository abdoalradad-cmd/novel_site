/* RadPad — العمل بدون إنترنت
   - الصفحة الرئيسية تُقدَّم من الجهاز فورًا (من الكاش) مهما كان الاتصال.
   - التحديث ينزل في الخلفية ويُستخدم من الفتحة التالية (مفيش شاشة فاضية ولا إعادة تحميل).
   - بدون إنترنت: الموقع بيفتح عادي من آخر نسخة محفوظة.
   ضع هذا الملف بجانب index.html في مستودع الموقع (بنفس الاسم sw.js). */
const CACHE = 'radpad-shell-v8'; // RECOVERY-5 // الكاش بيتحفظ بين النسخ — مبنمسحوش عند التحديث
const CFG_KEY = '__rp_cfg';
const NET_TIMEOUT = 7000;
const BRIDGE = 'android-bridge.js?v=32';
const DOC_TIMEOUT = 2500;
/* كاشات التحميل (فصول/صوت) هي الوحيدة اللي بنحتفظ بيها عند التنضيف */
const KEEP_RE = /\.(mp3|m4a|aac|ogg|oga|opus|wav|webm)(\?|#|$)|\/(audio|chapters?|downloads?|offline)\//i;

/* ملفات القشرة اللي بتتخزن مع التثبيت علشان أول فتحة بعد التحديث تبقى فورية */
const SHELL = ['./', './index.html', BRIDGE];

function scopeUrl(p) { try { return new URL(p, self.registration.scope).href; } catch (e) { return null; } }

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    for (const p of SHELL) {
      const u = scopeUrl(p);
      if (!u) continue;
      try {
        const hit = await cache.match(u, { ignoreSearch: true });
        if (hit) continue;
        const res = await fetch(u, { cache: 'no-cache' });
        if (res && res.ok) await cache.put(u, res.clone());
      } catch (err) {}
    }
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    // منمسحش كاش القشرة بين النسخ: التحديث بيعتمد عليه علشان يفتح فورًا
    /* تنضيف شامل: بنمسح كل كاش الموقع ما عدا كاش التحميل (اللي فيه فصول/صوت محفوظ) */
    try {
      const keys = await caches.keys();
      for (const k of keys) {
        if (k === CACHE) continue;
        let keep = false;
        try {
          const c = await caches.open(k);
          const reqs = await c.keys();
          keep = reqs.some((r) => KEEP_RE.test(r.url));
          if (!keep) console.log('[rp-sw] purge cache:', k, reqs.length);
          else {
            /* كاش محفوظ علشان فيه تحميل: بنشيل منه نسخ مستندات الموقع بس — مش الفصول ولا الصوت */
            const homeKey = scopeUrl('./');
            for (const r of reqs) {
              const u = r.url.split('?')[0];
              if (homeKey && (u === homeKey || u === homeKey + 'index.html')) {
                try { await c.delete(r); console.log('[rp-sw] prune stale document:', k, u); } catch (err) {}
              }
            }
          }
        } catch (err) {}
        if (!keep) { try { await caches.delete(k); } catch (err) {} }
      }
    } catch (err) {}
    try {
      const home = scopeUrl('./');
      const res = await fetch('./', { cache: 'reload' });
      if (res && res.ok && home) { const cache = await caches.open(CACHE); await cache.put(home, res.clone()); }
    } catch (err) {}
    await self.clients.claim();
    /* أي صفحة مفتوحة مستندها مش HTML (نسخة قديمة بايظة) بنعيد تحميلها مرة واحدة بس لكل إصدار */
    try {
      const cache = await caches.open(CACHE);
      const flag = await cache.match('__rp_healed');
      if (!flag) {
        await cache.put('__rp_healed', new Response('1'));
        const cls = await self.clients.matchAll({ type: 'window' });
        for (const c of cls) {
          const alive = await ping(c);
          if (!alive) { try { await c.navigate(c.url); } catch (err) {} }
        }
      }
    } catch (err) {}
  })());
});

// طلبات لا نخزّنها أبدًا (بيانات حيّة)
const SKIP = /(\/api\/(me|my|admin|login|register|password|tts)|firebaseio\.com|identitytoolkit|securetoken|firebaseinstallations|google-analytics|googletagmanager|youtube\.com|ytimg\.com|googlevideo\.com)/i;

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    promise.then((v) => { clearTimeout(t); resolve(v); }, (err) => { clearTimeout(t); reject(err); });
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  if (req.headers.has('range')) return;
  if (req.cache === 'only-if-cached' && req.mode !== 'same-origin') return;
  const url = new URL(req.url);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (SKIP.test(url.host + url.pathname)) return;
  if (url.pathname.endsWith('/' + CFG_KEY)) { e.respondWith(cfgResponse()); return; }
  if (isShell(req, url)) { e.respondWith(shellResponse(e, req)); return; }
  e.respondWith(handle(e, req));
});

/* هل المستند المحفوظ HTML فعلاً؟ (حماية من نسخة اتخزنت غلط) */
function isHtml(res) {
  try { return /text\/html/i.test(res.headers.get('content-type') || ''); } catch (e) { return false; }
}
function isJs(res) {
  try { return /(javascript|ecmascript)/i.test(res.headers.get('content-type') || ''); } catch (e) { return false; }
}

/* فحص سريع لأول بايتات المستند: لازم يبان HTML حقيقي قبل ما نقدّمه */
async function looksHtml(res) {
  try {
    if (!res || !res.body || !res.body.getReader) return isHtml(res);
    const r = res.clone().body.getReader();
    const { value } = await r.read();
    try { r.cancel(); } catch (e) {}
    const head = new TextDecoder('utf-8').decode((value || new Uint8Array()).slice(0, 4096)).toLowerCase();
    if (/<!doctype html|<html|<head|<body|id="rp-/.test(head)) return true;
    return false;
  } catch (e) { return isHtml(res); }
}

/* بنسأل الصفحة لو هي شغالة فعلاً؛ اللي مش بترد يبقى مستندها بايظ */
function ping(client) {
  return new Promise((resolve) => {
    let done = false;
    const ch = new MessageChannel();
    const t = setTimeout(() => { if (!done) { done = true; resolve(false); } }, 1200);
    ch.port1.onmessage = (ev) => {
      if (done) return;
      if (ev.data && ev.data.type === 'rp-pong') { done = true; clearTimeout(t); resolve(true); }
    };
    try { client.postMessage({ type: 'rp-ping' }, [ch.port2]); } catch (err) { done = true; clearTimeout(t); resolve(false); }
  });
}

/* القشرة: صفحة الموقع نفسها + سكربت الجسر */
function isShell(req, url) {
  if (req.mode === 'navigate') return true;
  if (url.origin !== self.location.origin) return false;
  if (/(^|\/)index\.html$/.test(url.pathname)) return true;
  if (url.pathname.endsWith('/')) return true;
  if (/\/android-bridge\.js$/.test(url.pathname)) return true;
  return false;
}

/* المستند: الشبكة الأول (نسخة جديدة) والكاش احتياطي لو الشبكة فشلت أو اتأخرت.
   الجسر: الكاش الأول لأنه صغير وبرقم إصدار في الرابط. */
async function shellResponse(e, req) {
  const cache = await caches.open(CACHE);
  const home = scopeUrl('./');
  const path = new URL(req.url).pathname;
  const isDoc = req.mode === 'navigate' || /(^|\/)index\.html$/.test(path) || path.endsWith('/');
  const exact = /\/android-bridge\.js$/.test(path);
  const opts = exact ? {} : { ignoreSearch: true };

  if (isDoc) {
    /* نسخة «القشرة من الكاش أولاً»: بنقدّم المحفوظ فورًا وبنجيب الجديد في الخلفية، ولو اتغيّر بنبلّغ الصفحة */
    let cachedFirst = null;
    try { cachedFirst = await cache.match(req, opts); } catch (err) {}
    if (!cachedFirst && home) { try { cachedFirst = await cache.match(home, { ignoreSearch: true }); } catch (err) {} }
    if (cachedFirst && await looksHtml(cachedFirst)) {
      const oldText = await cachedFirst.clone().text();
      e.waitUntil((async () => {
        try {
          const fresh = await withTimeout(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }), DOC_TIMEOUT);
          if (fresh && fresh.ok && isHtml(fresh)) {
            const newText = await fresh.clone().text();
            try { await cache.put(req, fresh.clone()); if (home) await cache.put(home, fresh.clone()); } catch (err) {}
            if (newText !== oldText) {
              const list = await self.clients.matchAll({ type: 'window' });
              list.forEach((cl) => { try { cl.postMessage({ type: 'rp-doc-updated' }); } catch (err) {} });
            }
          }
        } catch (err) {}
      })());
      return noStore(cachedFirst, 'text/html; charset=utf-8');
    }
    let net = null;
    try {
      net = await withTimeout(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }), DOC_TIMEOUT);
    } catch (err) { net = null; }
    if (net && net.ok && isHtml(net)) {
      try { cache.put(req, net.clone()).catch(() => {}); if (home) cache.put(home, net.clone()).catch(() => {}); } catch (err) {}
      if (req.mode === 'navigate') { try { e.waitUntil(rememberCfg(net.clone())); } catch (err) {} }
      return noStore(net, 'text/html; charset=utf-8');
    }
    /* الشبكة فشلت أو اتأخرت: بنقدّم آخر مستند محفوظ لو سليم */
    let cached = null;
    try { cached = await cache.match(req, opts); } catch (err) {}
    if (!cached && home) { try { cached = await cache.match(home, { ignoreSearch: true }); } catch (err) {} }
    if (cached) {
      if (!(await looksHtml(cached))) cached = null;
      else {
        const ct = (cached.headers.get('content-type') || '').toLowerCase();
        if (ct.indexOf('text/html') === -1) {
          try {
            const body = await cached.clone().text();
            cached = /<html|<!doctype html|<head|<body|id="rp-/i.test(body.slice(0, 4096))
              ? new Response(body, { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } })
              : null;
          } catch (err) { cached = null; }
        }
      }
    }
    if (cached) return noStore(cached, 'text/html; charset=utf-8');
    if (net) return noStore(net, 'text/html; charset=utf-8');
    return offlinePage();
  }

  /* الجسر وباقي ملفات القشرة: كاش أولًا وتحديث في الخلفية */
  let cached = null;
  try { cached = await cache.match(req, opts); } catch (err) {}
  const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
    if (res && res.ok) { cache.put(req, res.clone()).catch(() => {}); }
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  if (cached) {
    if (exact && !isJs(cached)) cached = null; else return cached;
  }
  try { return await net; } catch (err) { return offlinePage(); }
}

/* ترويسات المستند: من غير كاش HTTP في الـ WebView (مفيش نسخة قديمة ترجع من عنده) */
function noStore(res, ct) {
  try {
    const h = new Headers(res.headers);
    h.set('Cache-Control', 'no-store, max-age=0');
    h.set('Content-Type', ct || h.get('Content-Type') || 'text/html; charset=utf-8');
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
  } catch (err) { return res; }
}

function offlinePage() {
  return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RadPad</title><style>html,body{margin:0;height:100%;background:#e6ede8;color:#065f46;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;padding:24px}@media(prefers-color-scheme:dark){html,body{background:#0b1210;color:#d1fae5}}b{font-size:17px;line-height:1.7}</style><b>تعذّر فتح الموقع دلوقتي.<br>اتأكد من النت وجرّب تاني.</b>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

/* آخر إعدادات تحديث التطبيق (الفيرجن + رابط التحميل) اللي اتقرت من الصفحة الأحدث */
async function cfgResponse() {
  try {
    const c = await caches.open(CACHE);
    const hit = await c.match(new URL(CFG_KEY, self.registration.scope).href);
    if (hit) return hit;
  } catch (err) {}
  return new Response('{}', { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}

async function rememberCfg(res) {
  try {
    const t = await res.clone().text();
    const v = /"appVersion"\s*:\s*"([^"]*)"/.exec(t), u = /"appDownloadUrl"\s*:\s*"([^"]*)"/.exec(t);
    if (!v) return;
    const c = await caches.open(CACHE);
    await c.put(new URL(CFG_KEY, self.registration.scope).href, new Response(JSON.stringify({ appVersion: v[1], appDownloadUrl: u ? u[1] : '' }), { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } }));
  } catch (err) {}
}

/* بقية الملفات: الشبكة أولًا مع مهلة، والكاش لو الشبكة اتأخرت أو فشلت */
async function handle(e, req) {
  const cache = await caches.open(CACHE);
  const net = fetch(req).then((res) => {
    const ct = (res && res.headers && res.headers.get('content-type')) || '', cl = +((res && res.headers && res.headers.get('content-length')) || 0);
    if (res && (res.ok || res.type === 'opaque') && !/no-store/i.test(res.headers.get('cache-control') || '') && !/^(audio|video)\//i.test(ct) && cl < 3000000) cache.put(req, res.clone()).catch(() => {});
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  try {
    return await withTimeout(net, NET_TIMEOUT);
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    return net;
  }
}

/* الصفحة بتطلب تفعيل النسخة الجديدة بعد ما ترجع من الخلفية (تحديث معلّق) */
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type === 'skip-waiting') self.skipWaiting();
});

// تخزين مسبق من أول فتحة: الصفحة ترسل قائمة الملفات التي حمّلتها
self.addEventListener('message', (e) => {
  const d = e.data || {};
  if (d.type !== 'precache' || !Array.isArray(d.urls)) return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const seen = new Set();
    for (const u of d.urls) {
      if (seen.has(u) || !/^https?:/i.test(u) || SKIP.test(u)) continue;
      seen.add(u);
      try {
        if (await cache.match(u)) continue;
        const same = new URL(u).origin === self.location.origin;
        const res = await fetch(u, same ? {} : { mode: 'no-cors' });
        if (res && (res.ok || res.type === 'opaque')) await cache.put(u, res);
      } catch (err) {}
    }
  })());
});
