/* RadPad — العمل بدون إنترنت
   - الصفحة الرئيسية تُقدَّم من الجهاز فورًا (من الكاش) مهما كان الاتصال.
   - التحديث ينزل في الخلفية ويُستخدم من الفتحة التالية (مفيش شاشة فاضية ولا إعادة تحميل).
   - بدون إنترنت: الموقع بيفتح عادي من آخر نسخة محفوظة.
   ضع هذا الملف بجانب index.html في مستودع الموقع (بنفس الاسم sw.js). */
const CACHE = 'radpad-shell-v6'; // الكاش بيتحفظ بين النسخ — مبنمسحوش عند التحديث
const CFG_KEY = '__rp_cfg';
const NET_TIMEOUT = 7000;
const BRIDGE = 'android-bridge.js?v=32';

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
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
    /* النسخة الجديدة بترطّب المستند المحفوظ علشان الفتحة الجاية تبقى على البناء الجديد */
    try {
      const home = scopeUrl('./');
      const res = await fetch('./', { cache: 'reload' });
      if (res && res.ok && home) { const cache = await caches.open(CACHE); await cache.put(home, res.clone()); }
    } catch (err) {}
    await self.clients.claim();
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

/* القشرة: صفحة الموقع نفسها + سكربت الجسر */
function isShell(req, url) {
  if (req.mode === 'navigate') return true;
  if (url.origin !== self.location.origin) return false;
  if (/(^|\/)index\.html$/.test(url.pathname)) return true;
  if (url.pathname.endsWith('/')) return true;
  if (/\/android-bridge\.js$/.test(url.pathname)) return true;
  return false;
}

/* تقديم فوري من الجهاز + تحديث في الخلفية للفتحة اللي بعدها */
async function shellResponse(e, req) {
  const cache = await caches.open(CACHE);
  const home = scopeUrl('./');
  /* الجسر بيتطابق بالرابط بالظبط: كده رفع رقم ?v= بيجيب نسخة جديدة بدل المحفوظة */
  const exact = /\/android-bridge\.js$/.test(new URL(req.url).pathname);
  const opts = exact ? {} : { ignoreSearch: true };
  let cached = null;
  try { cached = await cache.match(req, opts); } catch (err) {}
  if (!cached && home) { try { cached = await cache.match(home, { ignoreSearch: true }); } catch (err) {} }

  const isDoc = req.mode === 'navigate' || /(^|\/)index\.html$/.test(new URL(req.url).pathname) || new URL(req.url).pathname.endsWith('/');
  const net = fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then((res) => {
    if (res && res.ok) {
      cache.put(req, res.clone()).catch(() => {});
      /* المستند بس هو اللي بيتخزن تحت مفتاح الصفحة — الجسر ليه مفتاحه لوحده */
      if (home && isDoc) cache.put(home, res.clone()).catch(() => {});
      if (req.mode === 'navigate') e.waitUntil(rememberCfg(res.clone()));
    }
    return res;
  });
  e.waitUntil(net.catch(() => {}));

  if (cached) return cached;
  try { return await net; } catch (err) {
    return new Response('<!doctype html><meta charset="utf-8"><title>RadPad</title><body style="font-family:system-ui;background:#065f46;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0"><b>تعذّر فتح الموقع. جرّب تاني.</b>', { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  }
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
