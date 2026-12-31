// اختبار بداية التشغيل: بيفتح index.html في متصفح حقيقي (وضع التطبيق) تحت 3 ظروف شبكة،
// ويفشل لو الصفحة فريزت أو فيها خطأ JS أو الكروت ما ظهرتش بسرعة.
import { chromium } from 'playwright';
import path from 'node:path';
const file = 'file://' + path.resolve('index.html') + '?appmode=1';
const modes = {
  offline: (r) => r.abort(),                       // مفيش نت
  hanging: () => {},                                // الطلبات معلّقة للأبد (سيرفر/جيت هب بطيء جدًا)
  slow: (r) => setTimeout(() => r.abort(), 4000)    // الرد بيتأخر 4 ثواني ويفشل
};
let bad = 0;
const b = await chromium.launch();
for (const [name, h] of Object.entries(modes)) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 780 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(() => { window.__lt = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__lt.push(Math.round(e.duration)))).observe({ type: 'longtask', buffered: true }); } catch (e) {} });
  const pg = await ctx.newPage();
  const errs = [];
  pg.on('pageerror', (e) => errs.push(String(e.message).slice(0, 160)));
  await pg.route(/^https?:\/\//, (r) => h(r));
  const t0 = Date.now();
  await pg.goto(file, { waitUntil: 'domcontentloaded', timeout: 30000 });
  let cards = 0;
  for (let i = 0; i < 60 && cards < 10; i++) { await pg.waitForTimeout(100); cards = await pg.evaluate(() => document.querySelectorAll('#rp-rows img, #rp-rows [data-id], #rp-rows .rp-card').length).catch(() => 0); }
  const tCards = Date.now() - t0;
  await pg.waitForTimeout(8000);
  const lt = await pg.evaluate(() => window.__lt).catch(() => []);
  const total = lt.reduce((a, x) => a + x, 0), max = Math.max(0, ...lt);
  // الصفحة لسه بترد؟
  const alive = await Promise.race([pg.evaluate(() => 1), new Promise((r) => setTimeout(() => r(0), 5000))]);
  const problems = [];
  if (errs.length) problems.push('أخطاء JS: ' + errs.slice(0, 3).join(' | '));
  if (!alive) problems.push('الصفحة متجمّدة');
  if (max > 1500) problems.push('مهمة طويلة ' + max + 'ms');
  if (total > 3000) problems.push('إجمالي المهام الطويلة ' + total + 'ms');
  if (cards < 10) problems.push('الكروت ما ظهرتش (' + cards + ')');
  console.log(`${problems.length ? '❌' : '✅'} ${name}: كروت=${cards} خلال ${tCards}ms، أطول مهمة=${max}ms، الإجمالي=${total}ms`, problems.join(' ; '));
  if (problems.length) bad++;
  await ctx.close();
}
await b.close();
process.exit(bad ? 1 : 0);
