/* RadPad - سيرفس وركر تصفية (rollback)
   أي جهاز عنده النسخة القديمة المسجلة يخرج منها فورًا: بيمسح كل الكاشات، بيلغي تسجيل نفسه،
   وبيعيد تحميل الصفحات المفتوحة من الشبكة. مفيش أي تخزين أو اعتراض للطلبات. */
self.addEventListener('install', function (e) {
  try { self.skipWaiting(); } catch (err) {}
});

self.addEventListener('activate', function (e) {
  e.waitUntil((async function () {
    try {
      var ks = await caches.keys();
      for (var i = 0; i < ks.length; i++) {
        try { await caches.delete(ks[i]); } catch (err) {}
      }
    } catch (err) {}
    try { await self.registration.unregister(); } catch (err) {}
    try {
      var cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (var j = 0; j < cs.length; j++) {
        try { cs[j].navigate(cs[j].url); } catch (err) {}
      }
    } catch (err) {}
  })());
});

self.addEventListener('fetch', function () {});
