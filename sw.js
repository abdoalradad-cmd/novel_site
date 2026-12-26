/* RadPad — العمل بدون إنترنت
   - الصفحة الرئيسية تُقدَّم من الجهاز فورًا (من الكاش) مهما كان الاتصال.
   - التحديث ينزل في الخلفية ويُستخدم من الفتحة التالية (مفيش شاشة فاضية ولا إعادة تحميل).
   - بدون إنترنت: الموقع بيفتح عادي من آخر نسخة محفوظة.
   ضع هذا الملف بجانب index.html في مستودع الموقع (بنفس الاسم sw.js). */
const CACHE = 'radpad-shell-v15'; // INSTANT-SHELL-6 // الكاش بيتحفظ بين النسخ — مبنمسحوش عند التحديث
const CFG_KEY = '__rp_cfg';
const NET_TIMEOUT = 7000;
const BRIDGE = 'android-bridge.js';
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
    let docChanged = false;
    try {
      const home = scopeUrl('./');
      const cache0 = await caches.open(CACHE);
      let oldHead = '';
      try { const hit = await cache0.match(home, { ignoreSearch: true }); if (hit) oldHead = (await (await hit.clone().text())).slice(0, 512); } catch (err) {}
      /* مهلة صارمة: التحديث ممنوع يعلّق التفعيل (وده اللي كان بيخلّي شاشة التطبيق تستنى التحميل للأبد) */
      let res = null;
      try { res = await withTimeout(fetch('./', { cache: 'reload' }), 4000); } catch (err) { res = null; }
      if (res && res.ok && home) {
        const fresh = await res.clone().text();
        docChanged = !!oldHead && fresh.slice(0, 512) !== oldHead;
        await cache0.put(home, new Response(fresh, { status: 200, statusText: 'OK', headers: res.headers }));
        await cache0.put('__rp_shell_meta', new Response(JSON.stringify({ etag: '', len: fresh.length, sig: sigText(fresh), ts: Date.now() }), { headers: { 'Content-Type': 'application/json' } })).catch(() => {});
      }
    } catch (err) {}
    await self.clients.claim();
    /* المستند اتغيّر: منعملش إعادة تحميل قسرية للتابات المفتوحة.
       الصفحة نفسها بتقرر (بحد أقصى مرة كل 10 دقايق وبس لو القارئ لسه ما بدأش)،
       لأن إعادة التحميل القسرية من هنا كانت بتعمل كذا إعادة تحميل ورا بعض عند أول فتحة بعد تحديث. */
    if (docChanged) { try { console.log('[rp-sw] document changed; page decides on reload'); } catch (err) {} }
    /* أي صفحة مفتوحة مستندها مش HTML (نسخة قديمة بايظة) بنعيد تحميلها مرة واحدة بس لكل إصدار */
    try {
      const cache = await caches.open(CACHE);
      const flag = await cache.match('__rp_healed');
      if (!flag) {
        await cache.put('__rp_healed', new Response('1'));
        /* نفس القاعدة: مفيش إعادة تحميل قسرية من السيرفس وركر */
        const cls = await self.clients.matchAll({ type: 'window' });
        for (const c of cls) { try { c.postMessage({ type: 'rp-shell-updated', key: 'heal' }); } catch (err) {} }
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

const META_KEY = '__rp_shell_meta';

/* بصمة المستند: علامة rp-build لو موجودة + هاش كامل للملف + الطول.
   المقارنة بالحجم لوحدها مش كفاية: Cloudflare Pages مابيرجّعش ETag،
   فأي نشر بنفس عدد البايتات كان بيعدّي كأنه مفيش تغيير. */
function sigText(t) {
  try {
    const m = String(t).slice(0, 4096).match(/rp-build:\s*([^\s>]+)/);
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; /* كل الحروف — أي تغيير بكسل واحد لازم يتكشف */
    return (m ? m[1] : 'nobuild') + ':' + h.toString(16) + ':' + t.length;
  } catch (e) { return ''; }
}

/* بنجيب نسخة المستند في الخلفية بعد الرسم، وبنحفظها لو اتغيرت فعلاً.
   المقارنة بالـETag لو الاتنين عندهم واحد، وإلا بحجم الملف — لأن Cloudflare Pages
   مابيرجّعش ETag خالص، وكان ده اللي بيخلي كل فتحة تنزّل الصفحة كلها. */
async function refreshShell(e, req, cache, home) {
  try {
    const res = await withTimeout(fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }), NET_TIMEOUT);
    if (!res || !res.ok || !isHtml(res)) return;
    const buf = await res.clone().arrayBuffer();
    if (!buf || buf.byteLength < 500) return;
    const etag = res.headers.get('etag') || '';
    let sig = '';
    try { sig = sigText(new TextDecoder('utf-8').decode(new Uint8Array(buf))); } catch (err) {}
    let meta = null;
    try { const m = await cache.match(META_KEY); if (m) meta = await m.json(); } catch (err) {}
    let same = false;
    if (meta) {
      if (sig && meta.sig) same = (meta.sig === sig);
      else if (etag && meta.etag) same = (etag === meta.etag);
      else same = (meta.len === buf.byteLength);
    }
    if (same) return;
    const fresh = new Response(buf, { status: 200, statusText: 'OK', headers: res.headers });
    if (home) { try { await cache.put(home, fresh.clone()); } catch (err) {} }
    await cache.put(req, fresh.clone());
    try { await cache.put(META_KEY, new Response(JSON.stringify({ etag: etag, len: buf.byteLength, sig: sig, ts: Date.now() }), { headers: { 'Content-Type': 'application/json' } })); } catch (err) {}
    if (req.mode === 'navigate') { try { await rememberCfg(fresh.clone()); } catch (err) {} }
    try {
      const cls = await self.clients.matchAll({ type: 'window' });
      const key = etag || ('len:' + buf.byteLength);
      for (const c of cls) { try { c.postMessage({ type: 'rp-shell-updated', key: key, len: buf.byteLength }); } catch (err) {} }
    } catch (err) {}
  } catch (err) {}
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
    /* لينك مشاركة (?novel= / ?author= / ?book=): الشبكة الأول بمهلة قصيرة، والكاش احتياطي.
       السبب: الجهاز اللي عنده مستند قديم محفوظ كان بياخد النسخة القديمة، والكود القديم بيمسح
       البارامتر قبل ما الصفحة تفتح، فاللينك يضيع. بالشبكة الأول بنضمن إن أول ضغطة على لينك
       مشاركة توصّل الصفحة الجديدة نفسها — والكاش لسه شغال لو النت بطيء أو مقطوع. */
    if (/[?&](novel|author|book)=/i.test(new URL(req.url).search)) {
      try {
        const net = await withTimeout(fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }), DOC_TIMEOUT);
        if (net && net.ok && isHtml(net)) {
          const buf = await net.clone().arrayBuffer();
          if (buf && buf.byteLength >= 500) {
            const fresh = new Response(buf, { status: 200, statusText: 'OK', headers: net.headers });
            if (home) { try { await cache.put(home, fresh.clone()); } catch (err) {} }
            try { await cache.put(req, fresh.clone()); } catch (err) {}
            let sig = '';
            try { sig = sigText(new TextDecoder('utf-8').decode(new Uint8Array(buf))); } catch (err) {}
            try { await cache.put(META_KEY, new Response(JSON.stringify({ etag: '', len: buf.byteLength, sig: sig, ts: Date.now() }), { headers: { 'Content-Type': 'application/json' } })); } catch (err) {}
            return noStore(fresh, 'text/html; charset=utf-8');
          }
        }
      } catch (err) {}
    }
    /* القاعدة: مفيش أي طلب شبكة قبل ما الصفحة تترسم.
       المحفوظ بيتقدّم على طول، والتحقق من نسخة جديدة بيجري في الخلفية
       وبيدخل مع الفتحة الجاية (مفيش شاشة فاضية ولا انتظار). */
    let cached = null;
    /* مدخل واحد ثابت للمستند: لو خزّناه لكل رابط ببارامتر مختلف، المقارنة بتلاقي نسخة قديمة */
    if (home) { try { cached = await cache.match(home, { ignoreSearch: true }); } catch (err) {} }
    if (!cached) { try { cached = await cache.match(req, opts); } catch (err) {} }
    if (cached && (await looksHtml(cached))) {
      try { e.waitUntil(refreshShell(e, req, cache, home)); } catch (err) {}
      return noStore(cached, 'text/html; charset=utf-8');
    }
    cached = null; /* المحفوظ بايظ: منقدّمهوش */
    /* أول فتحة على الجهاز (مفيش محفوظ): الشبكة، وبعدين صفحة أوفلاين */
    let net = null;
    try {
      net = await withTimeout(fetch(req.url, { cache: 'no-store', credentials: 'same-origin' }), NET_TIMEOUT);
    } catch (err) { net = null; }
    if (net && net.ok && isHtml(net)) {
      try {
        const buf = await net.clone().arrayBuffer();
        const fresh = new Response(buf, { status: 200, statusText: 'OK', headers: net.headers });
        if (home) cache.put(home, fresh.clone()).catch(() => {});
        cache.put(req, fresh.clone()).catch(() => {});
        cache.put(META_KEY, new Response(JSON.stringify({ etag: net.headers.get('etag') || '', len: buf.byteLength, ts: Date.now() }), { headers: { 'Content-Type': 'application/json' } })).catch(() => {});
        if (req.mode === 'navigate') { try { e.waitUntil(rememberCfg(fresh.clone())); } catch (err) {} }
        return noStore(fresh, 'text/html; charset=utf-8');
      } catch (err) {}
      return noStore(net, 'text/html; charset=utf-8');
    }
    return offlinePage();
  }

  /* الجسر وباقي ملفات القشرة: كاش أولًا وتحديث في الخلفية.
     بنتجاهل رقم الإصدار في الرابط (؟v=) علشان تغيير رقم الإصدار مايبقاش
     سبب إن الجسر يتنزّل من الشبكة ويوقف رسم الصفحة. */
  let cached = null;
  try { cached = await cache.match(req, { ignoreSearch: true }); } catch (err) {}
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
  /* الملفات الثابتة بتتقدّم من الكاش على طول (والتحديث بيجري في الخلفية)،
     علشان مفيش ملف بيوقف رسم الصفحة على شبكة بطيئة.
     version.json مستثنى: لازم يتقرأ من الشبكة علشان فحص النسخة الجديدة يشتغل. */
  let u = null;
  try { u = new URL(req.url); } catch (err) {}
  const same = u && u.origin === self.location.origin;
  const keepFresh = u && /\/version\.json$/.test(u.pathname);
  if (same && !keepFresh && !/\/api\//.test(u.pathname)) {
    let hit = null;
    try { hit = await cache.match(req, { ignoreSearch: true }); } catch (err) {}
    if (hit) return hit;
  }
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
