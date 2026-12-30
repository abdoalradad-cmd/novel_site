// حارس موقع RadPad — بيمنع إن نسخة ناقصة توصل للايف.
// الاستخدام:
//   node site-guard.mjs check index.html   ← فحص الملف قبل النشر (يفشل لو علامة ناقصة)
//   node site-guard.mjs live  index.html   ← بعد النشر: يقارن الملف اللايف بالعلامات على GitHub Pages و Cloudflare Pages
// مفيش أي مكتبات خارجية.

import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// ===== العلامات =====
// كل واحدة مربوطة بمسار أو إصلاح موجود فعلًا في الموقع. لو اختفت، يبقى في حاجة اتشالت بالغلط.
const MUST = [
  // --- أساس الصفحة والوحدات ---
  ['<script id="rp-account-module"', 'موديول الحسابات (تسجيل/رواياتي/المحفظة)'],
  ['<script id="rp-home-module"', 'موديول الرئيسية (صفوف الروايات)'],
  ['<script id="rp-hero-module"', 'بانر الرواية المميزة'],
  ['<script id="rp-glassbar-module"', 'شريط التبويب الزجاجي (العدسة)'],
  ['android-bridge.js?v=', 'تحميل جسر التطبيق (بيبني الشريط السفلي)'],
  ['rp-webapp-boot', 'وضع التطبيق على الموبايل'],
  ['<script id="rp-pc-script"', 'تعليقات الفقرات'],
  ['<script id="rp-notify-module"', 'الإشعارات'],
  ['<script id="rpg-js"', 'صفحة النقاط الذهبية'],
  ['<script id="rp-wheel-module"', 'عجلة الحظ'],
  ['<script id="rp-pdf-engine"', 'تحميل PDF'],
  ['<script id="nx-cloud-tts-module"', 'الاستماع للفصل'],
  ['rp-fa-inline', 'أيقونات فونت أوسم المضمّنة (رسم أول أسرع)'],
  ['id="view-reader"', 'شاشة قراءة الفصل'],
  ['id="rp-rows"', 'صفوف الرئيسية'],
  ['id="rp-acct-page"', 'صفحة حسابي'],

  // --- إصلاحات اتعملت قبل كده ---
  ['data-rp-read', 'فتح الرواية من الكارت (ربط الروابط المباشرة)'],
  ['LIKE_OV', 'الإعجاب المتفائل (الثابت مع إعادة الرسم)'],
  ['API_CM', 'موديل التعليقات (الثابت مع إعادة الرسم)'],
  ['isChapterLockedForReader', 'قفل الفصول بالشراء'],
  ['verifyPdfPassword', 'قفل الـPDF'],
  ['nx_reader_v1', 'تقدّم القراءة والمفضلة على الجهاز'],
  ['/api/pc', 'مسار تعليقات الفقرات'],
  ['/api/my/novels', 'رواياتي (نسخة الكاتب)'],
  ['/api/novels/ver', 'رقم التغيير للتحديث اللحظي'],
  ['/api/live', 'الإشارة اللحظية'],

  // --- نصوص ظاهرة للمستخدم ---
  ['النقاط الذهبية', 'نص النقاط الذهبية'],
  ['المصحف والأذكار', 'بطاقة المصحف والأذكار'],
  ['تحميل التطبيق', 'زر تحميل التطبيق'],
  ['حفظ الصورة', 'حفظ صورة الاقتباس'],
  ['اقتباس', 'خيار الاقتباس'],
];

// الملف لازم يفضل ملف واحد (مفيش تقسيم)، ومش أصغر من حجمه المعتاد.
const MIN_BYTES = 1_600_000;
const MAX_EXTERNAL_SCRIPTS = 3; // android-bridge + quran (بيتحمّل عند الطلب) + سماحية بسيطة

const LIVE_URLS = [
  'https://abdoalradad-cmd.github.io/novel_site/index.html',
  'https://radpad-novels.pages.dev/index.html',
];

function checkHtml(html, label) {
  const missing = [];
  for (const [marker, why] of MUST) if (!html.includes(marker)) missing.push(`${why}  →  ${marker}`);
  if (html.length < MIN_BYTES) missing.push(`الملف صغير أوي (${html.length} بايت) — غالبًا نسخة ناقصة`);
  const ext = (html.match(/<script[^>]+src="(?!data:)[^"]+"/g) || []).length;
  if (ext > MAX_EXTERNAL_SCRIPTS) missing.push(`سكربتات خارجية أكتر من المسموح (${ext}) — الملف لازم يفضل واحد`);
  // فحص صياغة كل سكربت داخلي: خطأ واحد بيعطّل السكربت كله (حصل مع سكربت القارئ الأسود)
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g; let sm;
  while ((sm = re.exec(html))) {
    if (/\ssrc=/.test(sm[1]) && !sm[2].trim()) continue;
    const ty = (sm[1].match(/type="([^"]*)"/) || [])[1];
    if (ty && !/javascript/.test(ty)) continue;
    try { new vm.Script(sm[2]); } catch (e) {
      const id = (sm[1].match(/id="([^"]*)"/) || [])[1] || '(بدون id)';
      missing.push(`خطأ صياغة في سكربت ${id}: ${e.message}`);
    }
  }
  if (missing.length) {
    console.error(`\n❌ ${label}: ناقص ${missing.length} علامة:\n`);
    for (const m of missing) console.error('   - ' + m);
    return false;
  }
  console.log(`✅ ${label}: كل العلامات (${MUST.length}) موجودة — ${html.length} بايت`);
  return true;
}

async function fetchLive(url) {
  const u = url + (url.includes('?') ? '&' : '?') + 'guard=' + Date.now();
  const r = await fetch(u, { headers: { 'cache-control': 'no-cache' } });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.text();
}

async function live(localPath) {
  // الحارس بيرجّع الكوميت بس لو الملف نفسه (المرفوع) ناقص علامات أو فيه خطأ صياغة.
  // فحص اللايف تحذيري: بطء النشر أو وقوع استضافة مؤقتًا مش سبب نرجّع شغل سليم.
  const local = readFileSync(localPath, 'utf8');
  const okLocal = checkHtml(local, 'الملف المرفوع');
  if (!okLocal) return 1;
  const deadline = Date.now() + 5 * 60 * 1000;
  let last = {};
  while (Date.now() < deadline) {
    let allOk = true;
    for (const url of LIVE_URLS) {
      try {
        const html = await fetchLive(url);
        const ok = checkHtml(html, 'لايف: ' + url);
        last[url] = ok ? 'سليمة' : 'قديمة أو ناقصة';
        if (!ok) allOk = false;
      } catch (e) {
        console.log(`… ${url}: ${e.message} (بنعيد المحاولة)`);
        last[url] = 'مش متاحة: ' + e.message;
        allOk = false;
      }
    }
    if (allOk) { console.log('\n✅ النسخة اللايف سليمة على الاستضافتين.'); return 0; }
    await new Promise((r) => setTimeout(r, 20000));
  }
  for (const [u, st] of Object.entries(last)) console.log(`::warning::${u}: ${st}`);
  console.log('⚠️ اللايف لسه مش مطابق بعد 5 دقايق — تحذير بس، مفيش رجوع لأن الملف المرفوع نفسه سليم.');
  return 0;
}

const mode = process.argv[2] || 'check';
const file = process.argv[3] || 'index.html';
if (mode === 'live') {
  process.exit(await live(file));
} else {
  process.exit(checkHtml(readFileSync(file, 'utf8'), file) ? 0 : 1);
}
