/* RadPad — تبويب «المصحف والأذكار»
   - المصحف كامل (١١٤ سورة) يُقرأ أونلاين، وينزل نسخة محفوظة على الجهاز تقرأها بدون نت.
   - الأذكار من حصن المسلم (١٣٢ بابًا) مع عدّاد لكل ذكر.
   - البيانات من مشاريع مفتوحة المصدر — المصادر والرخص في quran/README.md
   لا يعتمد على أي مكتبة خارجية، ويعمل في الموقع وفي التطبيق. */
(function () {
  'use strict';
  if (window.rpQuran) return;

  var BASE = (function () {
    try { var s = document.currentScript && document.currentScript.src; if (s) return new URL('.', s).href; } catch (e) {}
    return location.href.replace(/[^/]*$/, '');
  })();
  var D = BASE + 'quran/data/';

  var LS = { meta: 'rpq_meta1', adh: 'rpq_adh1', off: 'rpq_off1', pos: 'rpq_pos1', fs: 'rpq_fs1', cnt: 'rpq_cnt1', pray: 'rpq_pray1', geo: 'rpq_geo1', pt: 'rpq_pt1' };

  function lsGet(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) {} }
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
  function toast(m) { try { if (typeof window.showToast === 'function') return window.showToast(m); } catch (e) {} }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms || 8); } catch (e) {} }

  /* ============================ التنسيقات ============================ */
  var CSS = `
#rpq{position:fixed;inset:0;z-index:9200;display:none;flex-direction:column;direction:rtl;
  background:var(--g-bg,#e6ede8);color:var(--g-t,#0f3d2e);font-family:var(--ui-font,Cairo,sans-serif);
  --rpq-bg:var(--g-bg,#e6ede8);--rpq-t:var(--g-t,#0f3d2e);--rpq-s:var(--g-s,#6b7f74);
  --rpq-d:var(--g-d,#c3cdc6);--rpq-l:var(--g-l,#fbfffc);--rpq-a:var(--g-a,15,107,74);
  --rpq-gold:#b8862f;--rpq-paper:#fdf8ee;--rpq-line:rgba(184,134,47,.26);--rpq-tb:0px}
html.dark #rpq{--rpq-gold:#dcb168;--rpq-paper:#101b16;--rpq-line:rgba(220,177,104,.24)}
#rpq.on{display:flex}
#rpq *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html.is-native-app #rpq{--rpq-tb:calc(78px + env(safe-area-inset-bottom,0px))}
@font-face{font-family:'RPQ Amiri';src:url('${BASE}amiri-quran.woff2') format('woff2');font-display:swap;font-weight:400;font-style:normal}
.rpq-q{font-family:'RPQ Amiri','Amiri Quran',Amiri,'Noto Naskh Arabic',serif}

/* الشريط العلوي */
.rpq-top{position:relative;z-index:3;display:flex;align-items:center;gap:10px;flex:0 0 auto;
  padding:calc(9px + max(var(--sat,0px),env(safe-area-inset-top,0px))) 14px 9px;
  background:linear-gradient(180deg,var(--rpq-bg) 62%,rgba(0,0,0,0));
  border-bottom:1px solid var(--rpq-line)}
.rpq-top .rpq-ttl{flex:1;min-width:0;display:flex;flex-direction:column;gap:1px}
.rpq-top .rpq-ttl b{font-size:1.02rem;font-weight:900;letter-spacing:-.2px;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rpq-top .rpq-ttl span{font-size:.68rem;color:var(--rpq-s);font-weight:700}
.rpq-ico{flex:0 0 auto;width:40px;height:40px;display:flex;align-items:center;justify-content:center;border:0;cursor:pointer;
  border-radius:14px;background:var(--rpq-bg);color:rgb(var(--rpq-a));font-size:.98rem;
  box-shadow:5px 5px 11px var(--rpq-d),-5px -5px 11px var(--rpq-l)}
.rpq-ico:active{box-shadow:inset 3px 3px 7px var(--rpq-d),inset -3px -3px 7px var(--rpq-l)}
.rpq-ico[hidden]{display:none}
.rpq-acts{display:flex;gap:8px}
html.is-native-app #rpq-x{display:none}

/* جسم الصفحة */
#rpq-body{flex:1 1 auto;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;
  padding:14px 14px calc(28px + var(--rpq-tb));scroll-behavior:smooth}
.rpq-wrap{max-width:720px;margin:0 auto}

/* عناوين */
.rpq-h{display:flex;align-items:center;gap:8px;margin:22px 4px 12px;font-size:.95rem;font-weight:900}
.rpq-h i{color:var(--rpq-gold);font-size:.82rem}
.rpq-h em{margin-inline-start:auto;font-style:normal;font-size:.7rem;font-weight:800;color:var(--rpq-s)}

/* كارت المصحف */
.rpq-hero{position:relative;overflow:hidden;border-radius:26px;padding:20px 18px 18px;
  background:
    radial-gradient(120% 90% at 84% -20%,rgba(255,255,255,.5),rgba(255,255,255,0) 55%),
    linear-gradient(160deg,rgb(var(--rpq-a)) 0%,#0b3b2c 55%,#072a1f 100%);
  color:#f4fbf7;box-shadow:0 16px 34px -16px rgba(4,32,24,.75),inset 0 1px 0 rgba(255,255,255,.18)}
.rpq-hero::before{content:"";position:absolute;inset:7px;border:1px solid rgba(220,177,104,.4);border-radius:20px;pointer-events:none}
.rpq-hero::after{content:"";position:absolute;width:230px;height:230px;left:-70px;top:-90px;border-radius:50%;
  background:radial-gradient(circle,rgba(220,177,104,.22),rgba(220,177,104,0) 70%);pointer-events:none}
.rpq-hero .rpq-hk{font-size:.66rem;font-weight:800;letter-spacing:2.5px;color:#dcb168;opacity:.95}
.rpq-hero .rpq-ht{font-size:1.85rem;font-weight:900;margin:6px 0 2px;line-height:1.15;letter-spacing:-.5px}
.rpq-hero .rpq-hq{font-size:1.5rem;line-height:1.6;color:#f7e9c9;margin:2px 0 4px}
.rpq-hero .rpq-hm{font-size:.74rem;font-weight:700;color:rgba(244,251,247,.72);display:flex;gap:10px;flex-wrap:wrap}
.rpq-hero .rpq-hm b{color:#dcb168;font-weight:900}
.rpq-hbtns{display:flex;gap:9px;margin-top:16px;flex-wrap:wrap}
.rpq-b{border:0;cursor:pointer;font-family:inherit;font-weight:900;font-size:.82rem;border-radius:15px;padding:12px 16px;
  display:inline-flex;align-items:center;gap:7px;transition:transform .12s,box-shadow .15s}
.rpq-b:active{transform:scale(.97)}
.rpq-b.gold{background:linear-gradient(150deg,#e9c47c,#c8933a);color:#20160a;box-shadow:0 8px 18px -8px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.5)}
.rpq-b.glass{background:rgba(255,255,255,.13);color:#f4fbf7;border:1px solid rgba(255,255,255,.22)}
.rpq-b.solid{background:var(--rpq-bg);color:rgb(var(--rpq-a));box-shadow:6px 6px 13px var(--rpq-d),-6px -6px 13px var(--rpq-l)}
.rpq-b.flat{background:rgba(var(--rpq-a),.12);color:rgb(var(--rpq-a));box-shadow:none}
.rpq-hero .rpq-b.glass[disabled]{opacity:.55}
.rpq-dl{margin-top:12px}
.rpq-bar{height:6px;border-radius:99px;background:rgba(255,255,255,.16);overflow:hidden;margin-top:10px}
.rpq-bar i{display:block;height:100%;width:0;border-radius:99px;background:linear-gradient(90deg,#e9c47c,#dcb168);transition:width .3s}
.rpq-dl-note{margin-top:7px;font-size:.68rem;font-weight:700;color:rgba(244,251,247,.72);display:flex;align-items:center;gap:6px}
.rpq-dl-note.ok{color:#9ff0c4}

/* متابعة القراءة */
.rpq-cont{display:flex;align-items:center;gap:11px;margin-top:14px;padding:12px 14px;border-radius:19px;
  background:var(--rpq-bg);box-shadow:6px 6px 14px var(--rpq-d),-6px -6px 14px var(--rpq-l);cursor:pointer;border:0;
  width:100%;text-align:right;font-family:inherit;color:var(--rpq-t)}
.rpq-cont:active{box-shadow:inset 4px 4px 9px var(--rpq-d),inset -4px -4px 9px var(--rpq-l)}
.rpq-cont .ic{width:36px;height:36px;flex:0 0 auto;border-radius:12px;display:flex;align-items:center;justify-content:center;
  background:rgba(var(--rpq-a),.12);color:rgb(var(--rpq-a));font-size:.9rem}
.rpq-cont b{display:block;font-size:.82rem;font-weight:900}
.rpq-cont span{display:block;font-size:.68rem;color:var(--rpq-s);font-weight:700;margin-top:2px}

/* شبكة الأذكار */
.rpq-grid{display:grid;grid-template-columns:1fr 1fr;gap:11px}
.rpq-tile{position:relative;overflow:hidden;border:0;cursor:pointer;font-family:inherit;text-align:right;
  padding:14px 13px 13px;border-radius:20px;background:var(--rpq-bg);color:var(--rpq-t);
  box-shadow:6px 6px 14px var(--rpq-d),-6px -6px 14px var(--rpq-l);display:flex;flex-direction:column;gap:8px;min-height:96px}
.rpq-tile:active{box-shadow:inset 4px 4px 9px var(--rpq-d),inset -4px -4px 9px var(--rpq-l)}
.rpq-tile .ic{width:34px;height:34px;border-radius:12px;display:flex;align-items:center;justify-content:center;font-size:.88rem;
  background:linear-gradient(150deg,rgba(var(--rpq-a),.16),rgba(var(--rpq-a),.06));color:rgb(var(--rpq-a))}
.rpq-tile b{font-size:.84rem;font-weight:900;line-height:1.25}
.rpq-tile small{font-size:.66rem;color:var(--rpq-s);font-weight:700}
.rpq-tile.wide{grid-column:1/-1;flex-direction:row;align-items:center;min-height:0;gap:12px}
.rpq-tile.wide b{flex:1}
.rpq-tile.wide .ic{background:linear-gradient(150deg,#e9c47c,#c8933a);color:#20160a}

/* قائمة السور */
.rpq-search{position:sticky;top:0;z-index:2;padding:2px 0 10px;background:linear-gradient(180deg,var(--rpq-bg) 72%,rgba(0,0,0,0))}
.rpq-search .box{position:relative}
.rpq-search input{width:100%;border:0;outline:0;font-family:inherit;font-weight:700;font-size:.84rem;color:var(--rpq-t);
  background:var(--rpq-bg);border-radius:16px;padding:13px 42px 13px 14px;
  box-shadow:inset 4px 4px 9px var(--rpq-d),inset -4px -4px 9px var(--rpq-l)}
.rpq-search .box>i{position:absolute;right:15px;top:50%;transform:translateY(-50%);color:var(--rpq-s);font-size:.85rem}
.rpq-rows{display:flex;flex-direction:column;gap:8px}
.rpq-row{display:flex;align-items:center;gap:12px;width:100%;border:0;cursor:pointer;font-family:inherit;text-align:right;
  padding:11px 12px;border-radius:17px;background:var(--rpq-bg);color:var(--rpq-t);
  box-shadow:5px 5px 12px var(--rpq-d),-5px -5px 12px var(--rpq-l)}
.rpq-row:active{box-shadow:inset 4px 4px 8px var(--rpq-d),inset -4px -4px 8px var(--rpq-l)}
.rpq-num{flex:0 0 auto;width:38px;height:38px;display:flex;align-items:center;justify-content:center;position:relative;
  font-size:.78rem;font-weight:900;color:var(--rpq-gold)}
.rpq-num::before,.rpq-num::after{content:"";position:absolute;inset:5px;border:1.4px solid var(--rpq-line);border-radius:9px;transform:rotate(45deg)}
.rpq-num::after{inset:9px;border-radius:7px;transform:none}
.rpq-num span{position:relative;z-index:1;font-family:'RPQ Amiri',serif}
.rpq-rt{flex:1;min-width:0}
.rpq-rt b{display:block;font-size:.9rem;font-weight:900;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rpq-rt small{display:block;font-size:.65rem;color:var(--rpq-s);font-weight:700;margin-top:1px}
.rpq-row>.fa-chevron-left{color:var(--rpq-s);font-size:.62rem;opacity:.6}

/* صفحة القراءة */
.rpq-reader{background:var(--rpq-paper);border:1px solid var(--rpq-line);border-radius:22px;padding:0 0 22px;
  box-shadow:0 10px 26px -18px rgba(0,0,0,.4);position:relative;overflow:hidden}
.rpq-reader::before{content:"";position:absolute;inset:8px;border:1px solid var(--rpq-line);border-radius:16px;pointer-events:none;opacity:.7}
.rpq-sh{position:relative;padding:20px 18px 12px;text-align:center}
.rpq-sh .orn{color:var(--rpq-gold);line-height:0;opacity:.85;display:flex;justify-content:center}
.rpq-sh h2{margin:6px 0 3px;font-size:1.42rem;font-weight:900;color:var(--rpq-t)}
.rpq-sh .m{font-size:.66rem;font-weight:800;color:var(--rpq-s);letter-spacing:.4px}
.rpq-sh .rule{height:1px;background:linear-gradient(90deg,transparent,var(--rpq-line),transparent);margin:11px 16px 0}
.rpq-basm{text-align:center;font-size:1.16rem;color:var(--rpq-t);margin:6px 0 14px;opacity:.95}
.rpq-ayahs{font-size:var(--rpq-fs,1.34rem);line-height:2.3;text-align:justify;text-justify:inter-word;
  padding:0 18px;color:var(--rpq-t);word-spacing:.02em}
.rpq-a{cursor:pointer;border-radius:6px;transition:background .18s;padding:1px 0}
.rpq-a.on{background:rgba(220,177,104,.24);box-shadow:0 0 0 3px rgba(220,177,104,.24)}
.rpq-an{display:inline-flex;align-items:center;justify-content:center;min-width:1.78em;height:1.78em;margin:0 .2em;
  font-family:'RPQ Amiri',serif;font-size:.66em;color:var(--rpq-gold);border:1.2px solid var(--rpq-line);
  background:radial-gradient(circle at 50% 40%,rgba(220,177,104,.14),rgba(220,177,104,0) 70%);
  border-radius:50%;vertical-align:middle;position:relative;line-height:1;padding:0 .12em;font-weight:400}
.rpq-an::before{content:"";position:absolute;inset:-4.5px;border:1px solid var(--rpq-line);border-radius:50%;opacity:.45}
.rpq-foot{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-top:14px}
.rpq-sajda{display:inline-block;font-size:.6rem;font-weight:800;color:var(--rpq-gold);border:1px solid var(--rpq-line);border-radius:8px;padding:1px 6px;margin:0 4px;vertical-align:middle}

/* الأذكار */
.rpq-adh-note{display:flex;gap:9px;align-items:flex-start;font-size:.7rem;font-weight:700;color:var(--rpq-s);
  background:rgba(var(--rpq-a),.08);border-radius:14px;padding:10px 12px;margin-bottom:12px;line-height:1.6}
.rpq-adh-note i{color:var(--rpq-gold);margin-top:2px}
.rpq-adh{background:var(--rpq-bg);border-radius:20px;padding:15px 14px 13px;margin-bottom:11px;
  box-shadow:6px 6px 14px var(--rpq-d),-6px -6px 14px var(--rpq-l);position:relative;transition:box-shadow .2s}
.rpq-adh.done{box-shadow:6px 6px 14px var(--rpq-d),-6px -6px 14px var(--rpq-l),inset 3px 0 0 #10b981}
.rpq-adh .tx{font-size:1.02rem;line-height:2;font-weight:500;color:var(--rpq-t);text-align:justify}
.rpq-adh .tx .ev{color:var(--rpq-gold);font-weight:700}
.rpq-adh .f{display:flex;align-items:center;gap:9px;margin-top:12px}
.rpq-adh .f .sp{flex:1;font-size:.66rem;font-weight:800;color:var(--rpq-s)}
.rpq-tap{border:0;cursor:pointer;font-family:inherit;font-weight:900;font-size:.74rem;color:#20160a;
  background:linear-gradient(150deg,#e9c47c,#c8933a);border-radius:13px;padding:9px 14px;display:inline-flex;align-items:center;gap:6px;
  box-shadow:0 6px 14px -8px rgba(0,0,0,.5)}
.rpq-tap:active{transform:scale(.96)}
.rpq-adh.done .rpq-tap{background:linear-gradient(150deg,#34d399,#059669);color:#04231a}
.rpq-dot{width:30px;height:30px;flex:0 0 auto;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-size:.66rem;font-weight:900;color:rgb(var(--rpq-a));background:rgba(var(--rpq-a),.12)}
.rpq-adh.done .rpq-dot{background:rgba(16,185,129,.16);color:#059669}

/* مصدر */
.rpq-src{margin:26px 2px 6px;padding:13px 14px;border-radius:16px;background:rgba(var(--rpq-a),.06);
  font-size:.66rem;line-height:1.85;color:var(--rpq-s);font-weight:700}
.rpq-src b{color:var(--rpq-t);font-weight:900}
.rpq-src a{color:rgb(var(--rpq-a));font-weight:900;text-decoration:none}

/* حالة التحميل */
.rpq-load{display:flex;align-items:center;justify-content:center;gap:9px;padding:26px 10px;color:var(--rpq-s);
  font-size:.8rem;font-weight:800}
.rpq-spin{width:16px;height:16px;border-radius:50%;border:2px solid var(--rpq-line);border-top-color:var(--rpq-gold);animation:rpqspin .8s linear infinite}
@keyframes rpqspin{to{transform:rotate(360deg)}}
.rpq-empty{text-align:center;padding:34px 16px;color:var(--rpq-s);font-size:.8rem;font-weight:800}
.rpq-empty i{display:block;font-size:1.6rem;margin-bottom:10px;opacity:.4}
@media (max-width:360px){.rpq-hero .rpq-ht{font-size:1.6rem}.rpq-grid{gap:9px}}
/* الصلاة والمواقيت */
.rpq-pr{display:block;width:100%;text-align:start;border:0;cursor:pointer;margin:0 0 12px;
  padding:14px 15px;border-radius:20px;background:linear-gradient(145deg,#0f6b4a,#0b5238);color:#fff;
  box-shadow:7px 7px 18px rgba(12,60,40,.28),-6px -6px 16px var(--rpq-l);position:relative;overflow:hidden}
.rpq-pr:active{transform:scale(.995)}
.rpq-pr .hd{display:flex;align-items:center;justify-content:space-between;gap:8px;opacity:.9;font-size:.7rem;font-weight:800}
.rpq-pr .hd i{font-size:.72rem}
.rpq-pr .nx{display:flex;align-items:flex-end;gap:8px;margin-top:6px}
.rpq-pr .nx b{font-size:1.5rem;font-weight:900;letter-spacing:-.3px;line-height:1}
.rpq-pr .nx .cd{margin-inline-start:auto;font-size:1.16rem;font-weight:900;font-variant-numeric:tabular-nums;
  background:rgba(255,255,255,.13);border:1px solid rgba(255,255,255,.16);border-radius:12px;padding:5px 10px}
.rpq-pr .lbl{font-size:.66rem;font-weight:800;opacity:.78}
.rpq-pr .rail{display:flex;gap:6px;margin-top:11px;padding-top:10px;border-top:1px solid rgba(255,255,255,.14)}
.rpq-pr .rail span{flex:1;text-align:center;font-size:.62rem;font-weight:800;opacity:.86;line-height:1.5}
.rpq-pr .rail span b{display:block;font-size:.76rem;font-variant-numeric:tabular-nums;opacity:1}
.rpq-pr .rail span.on{opacity:1;background:rgba(255,255,255,.16);border-radius:10px;padding:2px 0}
.rpq-hj{display:flex;align-items:center;gap:7px;margin:-4px 0 12px;padding:0 3px;color:var(--rpq-s);font-size:.7rem;font-weight:800}
.rpq-hj i{font-size:.66rem}
.rpq-pt{display:flex;flex-direction:column;gap:9px}
.rpq-pt .rw{display:flex;align-items:center;gap:11px;padding:12px 14px;border-radius:16px;background:var(--rpq-bg);
  box-shadow:5px 5px 12px var(--rpq-d),-5px -5px 12px var(--rpq-l)}
.rpq-pt .rw.on{background:linear-gradient(145deg,#0f6b4a,#0b5238);color:#fff;box-shadow:5px 5px 14px rgba(12,60,40,.26)}
.rpq-pt .rw .ic{width:34px;height:34px;border-radius:11px;display:flex;align-items:center;justify-content:center;
  background:rgba(15,107,74,.1);color:rgb(var(--rpq-a));font-size:.84rem}
.rpq-pt .rw.on .ic{background:rgba(255,255,255,.16);color:#fff}
.rpq-pt .rw b{font-size:.9rem;font-weight:900}
.rpq-pt .rw small{display:block;font-size:.64rem;font-weight:700;opacity:.72;margin-top:1px}
.rpq-pt .rw .tm{margin-inline-start:auto;font-size:.94rem;font-weight:900;font-variant-numeric:tabular-nums}
/* ألوان صفحة المصحف */
.rpq-pal{display:flex;gap:8px;align-items:center;justify-content:center;padding:9px 12px 2px}
.rpq-pal button{width:26px;height:26px;border-radius:50%;border:2px solid transparent;cursor:pointer;padding:0}
.rpq-pal button.on{border-color:rgb(var(--rpq-a));transform:scale(1.08)}
.rpq-pal .iv{background:#fdf8ee}.rpq-pal .pp{background:#f6efe0}.rpq-pal .wh{background:#ffffff}
.rpq-pal .sk{background:#eaf2f7}.rpq-pal .nt{background:#121c17}
#rpq[data-pt="paper"] .rpq-reader{background:#f6efe0}
#rpq[data-pt="white"] .rpq-reader{background:#fff}
#rpq[data-pt="sky"] .rpq-reader{background:#eaf2f7}
#rpq[data-pt="night"] .rpq-reader{background:#121c17;border-color:#22312a}
#rpq[data-pt="night"] .rpq-reader .rpq-sh h2,#rpq[data-pt="night"] .rpq-reader .rpq-sh .m,
#rpq[data-pt="night"] .rpq-reader .rpq-ayahs,#rpq[data-pt="night"] .rpq-reader .rpq-basm{color:#e8f2ec}
#rpq[data-pt="night"] .rpq-reader .rpq-an{color:#dcb168}
/* السبحة */
.rpq-tas{display:flex;flex-direction:column;align-items:center;gap:12px;padding:6px 0 4px}
.rpq-tas .ph{font-family:'RPQ Amiri','Noto Naskh Arabic',serif;font-size:1.5rem;font-weight:700;color:rgb(var(--rpq-a));text-align:center;line-height:1.7}
.rpq-tas .big{width:min(72vw,270px);aspect-ratio:1;border-radius:50%;border:0;cursor:pointer;display:flex;flex-direction:column;
  align-items:center;justify-content:center;gap:2px;background:var(--rpq-bg);color:rgb(var(--rpq-a));
  box-shadow:12px 12px 26px var(--rpq-d),-12px -12px 26px var(--rpq-l)}
.rpq-tas .big:active{box-shadow:inset 8px 8px 18px var(--rpq-d),inset -8px -8px 18px var(--rpq-l)}
.rpq-tas .big b{font-size:3rem;font-weight:900;font-variant-numeric:tabular-nums;line-height:1}
.rpq-tas .big small{font-size:.72rem;font-weight:800;color:var(--rpq-s)}
.rpq-tas .goals{display:flex;gap:8px}
.rpq-tas .goals button{border:0;cursor:pointer;padding:8px 14px;border-radius:12px;font-family:inherit;font-size:.76rem;font-weight:800;
  background:var(--rpq-bg);color:var(--rpq-s);box-shadow:4px 4px 10px var(--rpq-d),-4px -4px 10px var(--rpq-l)}
.rpq-tas .goals button.on{background:rgb(var(--rpq-a));color:#fff;box-shadow:none}
.rpq-tas .stat{display:flex;gap:18px;font-size:.72rem;font-weight:800;color:var(--rpq-s)}
.rpq-tas .stat b{display:block;font-size:1.05rem;color:rgb(var(--rpq-a))}
/* تبويبات السور/الأجزاء */
.rpq-tabs{display:flex;gap:8px;margin:0 0 10px}
.rpq-tabs button{flex:1;border:0;cursor:pointer;padding:10px;border-radius:14px;font-family:inherit;font-size:.8rem;font-weight:800;
  background:var(--rpq-bg);color:var(--rpq-s);box-shadow:4px 4px 10px var(--rpq-d),-4px -4px 10px var(--rpq-l)}
.rpq-tabs button.on{background:rgb(var(--rpq-a));color:#fff;box-shadow:none}
/* القبلة */
.rpq-qb{display:flex;flex-direction:column;align-items:center;gap:14px;padding:4px 0}
.rpq-qb .dial{position:relative;width:min(78vw,300px);aspect-ratio:1;border-radius:50%;background:var(--rpq-bg);
  box-shadow:12px 12px 28px var(--rpq-d),-12px -12px 28px var(--rpq-l);display:flex;align-items:center;justify-content:center}
.rpq-qb .dial .needle{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;transition:transform .4s}
.rpq-qb .dial .needle i{font-size:2.6rem;color:rgb(var(--rpq-a));transform:translateY(-72px)}
.rpq-qb .dial .deg{font-size:2rem;font-weight:900;color:rgb(var(--rpq-a));font-variant-numeric:tabular-nums}
.rpq-qb .dial .ka{position:absolute;top:14px;left:50%;transform:translateX(-50%);font-size:.66rem;font-weight:800;color:var(--rpq-s)}
.rpq-qb .info{display:flex;gap:10px;width:100%}
.rpq-qb .info div{flex:1;text-align:center;padding:11px;border-radius:16px;background:var(--rpq-bg);
  box-shadow:5px 5px 12px var(--rpq-d),-5px -5px 12px var(--rpq-l)}
.rpq-qb .info b{display:block;font-size:1.02rem;color:rgb(var(--rpq-a));font-variant-numeric:tabular-nums}
.rpq-qb .info span{font-size:.66rem;font-weight:800;color:var(--rpq-s)}
/* أسماء الله */
.rpq-names{display:grid;grid-template-columns:repeat(3,1fr);gap:9px}
.rpq-names button{border:0;cursor:pointer;padding:12px 6px;border-radius:16px;background:var(--rpq-bg);color:var(--rpq-t);
  font-family:inherit;font-size:.9rem;font-weight:800;box-shadow:5px 5px 12px var(--rpq-d),-5px -5px 12px var(--rpq-l)}
.rpq-names button span{display:block;font-size:.6rem;color:var(--rpq-s);margin-top:2px}
/* القراء والإذاعات */
.rpq-rec{display:flex;flex-direction:column;gap:8px}
.rpq-rec .rw{display:flex;align-items:center;gap:10px;padding:11px 13px;border-radius:14px;background:var(--rpq-bg);
  box-shadow:4px 4px 10px var(--rpq-d),-4px -4px 10px var(--rpq-l);border:0;cursor:pointer;font-family:inherit;text-align:start;color:var(--rpq-t)}
.rpq-rec .rw b{font-size:.86rem;font-weight:800}
.rpq-rec .rw small{display:block;font-size:.62rem;color:var(--rpq-s);font-weight:700}
.rpq-rec .rw .pl{margin-inline-start:auto;width:32px;height:32px;border-radius:50%;background:rgb(var(--rpq-a));color:#fff;
  display:flex;align-items:center;justify-content:center;font-size:.72rem}
/* شريط التشغيل */
.rpq-au{position:sticky;bottom:0;margin-top:10px;display:none;align-items:center;gap:10px;padding:10px 12px;border-radius:16px;
  background:linear-gradient(145deg,#0f6b4a,#0b5238);color:#fff;box-shadow:0 -4px 14px rgba(0,0,0,.12)}
.rpq-au.on{display:flex}
.rpq-au b{font-size:.78rem;font-weight:800;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.rpq-au button{border:0;cursor:pointer;background:rgba(255,255,255,.16);color:#fff;border-radius:11px;padding:8px 12px;font-family:inherit;font-weight:800;font-size:.72rem}
/* شيت الآية/التفسير */
.rpq-sheet{position:absolute;inset:0;z-index:9;display:none;align-items:flex-end;background:rgba(6,20,14,.42)}
.rpq-sheet.on{display:flex}
.rpq-sheet .in{width:100%;max-height:78%;overflow:auto;background:var(--rpq-bg);border-radius:22px 22px 0 0;padding:14px 16px calc(16px + env(safe-area-inset-bottom,0px))}
.rpq-sheet .gr{width:44px;height:4px;border-radius:3px;background:var(--rpq-d);margin:0 auto 10px}
.rpq-sheet h3{font-size:.95rem;font-weight:900;margin:0 0 8px;color:rgb(var(--rpq-a))}
.rpq-sheet .tf{font-size:.92rem;line-height:1.9;color:var(--rpq-t);white-space:pre-wrap}
.rpq-sheet .btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:12px}
.rpq-sheet .btns button{flex:1 1 44%;border:0;cursor:pointer;padding:11px;border-radius:13px;font-family:inherit;font-weight:800;font-size:.78rem;
  background:var(--rpq-bg);color:rgb(var(--rpq-a));box-shadow:4px 4px 10px var(--rpq-d),-4px -4px 10px var(--rpq-l)}
.rpq-sheet select{width:100%;padding:10px;border-radius:12px;border:1px solid var(--rpq-line);font-family:inherit;background:var(--rpq-bg);color:var(--rpq-t)}



`;

  /* ============================ الهيكل ============================ */
  var root = null, wrap = null, ttlEl = null, subEl = null, backBtn = null, actsEl = null;
  var stack = [], cur = null;

  function build() {
    if (root) return;
    var st = document.createElement('style');
    st.id = 'rpq-css';
    st.textContent = CSS;
    (document.head || document.documentElement).appendChild(st);

    root = document.createElement('div');
    root.id = 'rpq';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'المصحف والأذكار');
    root.innerHTML =
      '<div class="rpq-top">' +
        '<button class="rpq-ico" id="rpq-back" aria-label="رجوع" hidden><i class="fa-solid fa-arrow-right"></i></button>' +
        '<div class="rpq-ttl"><b id="rpq-t">المصحف والأذكار</b><span id="rpq-s"></span></div>' +
        '<div class="rpq-acts" id="rpq-acts"></div>' +
        '<button class="rpq-ico" id="rpq-x" aria-label="إغلاق"><i class="fa-solid fa-xmark"></i></button>' +
      '</div>' +
      '<div id="rpq-body"><div class="rpq-wrap" id="rpq-wrap"></div></div>';
    document.body.appendChild(root);

    wrap = root.querySelector('#rpq-wrap');
    ttlEl = root.querySelector('#rpq-t');
    subEl = root.querySelector('#rpq-s');
    backBtn = root.querySelector('#rpq-back');
    actsEl = root.querySelector('#rpq-acts');
    root.querySelector('#rpq-x').addEventListener('click', close);
    backBtn.addEventListener('click', back);
    root.addEventListener('click', onClick);
  }

  function setHead(title, sub, showBack, acts) {
    ttlEl.textContent = title || 'المصحف والأذكار';
    subEl.textContent = sub || '';
    subEl.hidden = !sub;
    backBtn.hidden = !showBack;
    actsEl.innerHTML = acts || '';
  }

  function paint(html) {
    wrap.innerHTML = html;
    var b = root.querySelector('#rpq-body');
    if (b) b.scrollTop = 0;
  }

  function go(name, arg, push) {
    if (push !== false && cur) stack.push(cur);
    cur = { name: name, arg: arg };
    render(name, arg);
  }

  function render(name, arg) {
    if (name === 'home') screenHome();
    else if (name === 'surahs') screenSurahs(arg);
    else if (name === 'read') screenRead(arg);
    else if (name === 'adhkar') screenAdhkar();
    else if (name === 'cat') screenCat(arg);
    else if (name === 'prayer') screenPrayer();
    else if (name === 'tasbih') screenTasbih();
    else if (name === 'qibla') screenQibla();
    else if (name === 'asma') screenAsma();
    else if (name === 'reciters') screenReciters();
  }

  function back() {
    if (!stack.length) { close(); return; }
    cur = stack.pop();
    render(cur.name, cur.arg);
  }

  function open() {
    build();
    if (root) root.setAttribute('data-pt', ptNow());
    root.classList.add('on');
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    if (!cur) go('home', null, false);
    buzz(6);
  }

  function close() {
    if (!root) return;
    root.classList.remove('on');
    document.documentElement.style.overflow = '';
    document.body.style.overflow = '';
    stack = []; cur = null;
    if (window.__appAfterOverlay) { try { window.__appAfterOverlay(); } catch (e) {} }
  }

  /* ============================ البيانات ============================ */
  var memB = null, memA = null, metaMem = null;

  function fetchBundle(onp) {
    return new Promise(function (res, rej) {
      var x = new XMLHttpRequest();
      x.open('GET', BASE + (window.__rpqBundleName || 'quran.json'), true);
      x.responseType = 'text';
      x.onprogress = function (e) { if (onp && e.lengthComputable && e.total) onp(e.loaded, e.total); };
      x.onload = function () {
        if (x.status === 404 && !window.__rpqBundleName) { window.__rpqBundleName = '1-quran.json'; fetchBundle(onp).then(res, rej); return; }
        if (x.status >= 200 && x.status < 300) {
          try {
            var j = JSON.parse(x.response);
            if (!j || !j.s || !j.v) throw new Error('bad');
            idbPut('q', j);
            lsSet(LS.off, { at: Date.now(), bytes: (x.response.length * 1.0) | 0 });
            res(j);
          } catch (e) { rej(e); }
        } else rej(new Error('HTTP ' + x.status));
      };
      x.onerror = function () { rej(new Error('net')); };
      x.ontimeout = function () { rej(new Error('timeout')); };
      x.send();
    });
  }

  function getBundle(onp) {
    if (memB) return Promise.resolve(memB);
    return idbGet('q').then(function (v) {
      if (v && v.s && v.v) { memB = v; return v; }
      return fetchBundle(onp).then(function (j) { memB = j; return j; });
    });
  }

  function getAdhkar() {
    if (memA) return Promise.resolve(memA);
    var c = lsGet(LS.adh);
    return fetch(BASE + 'adhkar.json', { cache: 'force-cache' }).then(function (r) {
      if (r.ok) return r.json();
      return fetch(BASE + '2-adhkar.json', { cache: 'force-cache' }).then(function (r2) {
        if (!r2.ok) throw new Error('HTTP ' + r2.status);
        return r2.json();
      });
    }).then(function (j) {
      memA = j; lsSet(LS.adh, j); return j;
    }, function () {
      if (c && c.cats) { memA = c; return c; }
      throw new Error('no adhkar');
    });
  }

  var dbP = null;
  function idb() {
    if (dbP) return dbP;
    dbP = new Promise(function (res) {
      try {
        if (!window.indexedDB) { res(null); return; }
        var r = indexedDB.open('radpad_quran', 1);
        r.onupgradeneeded = function () { try { r.result.createObjectStore('s'); } catch (e) {} };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { res(null); };
        r.onblocked = function () { res(null); };
      } catch (e) { res(null); }
    });
    return dbP;
  }
  function idbGet(k) {
    return idb().then(function (d) {
      if (!d) return null;
      return new Promise(function (res) {
        try {
          var q = d.transaction('s', 'readonly').objectStore('s').get(k);
          q.onsuccess = function () { res(q.result || null); };
          q.onerror = function () { res(null); };
        } catch (e) { res(null); }
      });
    });
  }
  function idbPut(k, v) {
    return idb().then(function (d) {
      if (!d) return;
      return new Promise(function (res) {
        try {
          var t = d.transaction('s', 'readwrite');
          t.objectStore('s').put(v, k);
          t.oncomplete = function () { res(); };
          t.onerror = function () { res(); };
          t.onabort = function () { res(); };
        } catch (e) { res(); }
      });
    });
  }
  function idbClear() {
    return idb().then(function (d) {
      if (!d) return;
      return new Promise(function (res) {
        try { var t = d.transaction('s', 'readwrite'); t.objectStore('s').clear(); t.oncomplete = function () { res(); }; t.onerror = function () { res(); }; }
        catch (e) { res(); }
      });
    });
  }

  function offState() { return lsGet(LS.off); }
  function isFullOffline() { return !!offState(); }

  /* عدّاد الأذكار اليومي */
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function counts() {
    var c = lsGet(LS.cnt);
    if (!c || c.d !== todayKey()) { c = { d: todayKey(), c: {} }; lsSet(LS.cnt, c); }
    return c;
  }
  function setCount(key, v) { var c = counts(); c.c[key] = v; lsSet(LS.cnt, c); }

  /* ============================ مواقيت الصلاة ============================ */
  var PNAMES = [['Fajr', 'الفجر', 'fa-cloud-moon'], ['Sunrise', 'الشروق', 'fa-sun'], ['Dhuhr', 'الظهر', 'fa-sun'],
    ['Asr', 'العصر', 'fa-cloud-sun'], ['Maghrib', 'المغرب', 'fa-cloud-moon'], ['Isha', 'العشاء', 'fa-moon']];
  var DEF_GEO = { lat: 30.0444, lon: 31.2357, city: 'القاهرة' };
  var prayT = null, tickT = null;

  function geo() {
    var g = lsGet(LS.geo);
    if (g && g.lat) return Promise.resolve(g);
    return new Promise(function (res) {
      function fallback() { res(DEF_GEO); }
      if (!navigator.geolocation) return fallback();
      var done = false, t = setTimeout(function () { if (!done) { done = true; fallback(); } }, 4200);
      navigator.geolocation.getCurrentPosition(function (p) {
        if (done) return; done = true; clearTimeout(t);
        var o = { lat: p.coords.latitude, lon: p.coords.longitude, city: '' };
        lsSet(LS.geo, o); res(o);
      }, function () { if (done) return; done = true; clearTimeout(t); fallback(); },
        { timeout: 4000, maximumAge: 86400000, enableHighAccuracy: false });
    });
  }

  function dmy(d) {
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return p2(d.getDate()) + '-' + p2(d.getMonth() + 1) + '-' + d.getFullYear();
  }

  function loadPrayer() {
    var c = lsGet(LS.pray);
    if (c && c.d === todayKey() && c.t) return Promise.resolve(c);
    return geo().then(function (g) {
      var url = 'https://api.aladhan.com/v1/timings/' + dmy(new Date()) + '?latitude=' + g.lat + '&longitude=' + g.lon + '&method=5';
      return fetch(url).then(function (r) { return r.json(); }).then(function (j) {
        var t = (j.data || {}).timings || {}, h = (j.data || {}).date || {};
        var hj = h.hijri || {};
        var o = {
          d: todayKey(), lat: g.lat, lon: g.lon, city: g.city || '',
          t: { Fajr: t.Fajr, Sunrise: t.Sunrise, Dhuhr: t.Dhuhr, Asr: t.Asr, Maghrib: t.Maghrib, Isha: t.Isha },
          hj: hj.day && hj.month ? ar(hj.day) + ' ' + hj.month.ar + ' ' + ar(hj.year) + ' هـ' : '',
          wd: (hj.weekday && hj.weekday.ar) || '', ts: Date.now()
        };
        lsSet(LS.pray, o); return o;
      });
    }).catch(function () { return lsGet(LS.pray) || null; });
  }

  function hm2min(t) { var m = /^(\d{1,2}):(\d{2})/.exec(String(t || '')); return m ? (+m[1]) * 60 + (+m[2]) : null; }
  function nextPrayer(o) {
    if (!o || !o.t) return null;
    var now = new Date(), mins = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
    for (var i = 0; i < PNAMES.length; i++) {
      if (PNAMES[i][0] === 'Sunrise') continue;
      var m = hm2min(o.t[PNAMES[i][0]]);
      if (m != null && m > mins) return { key: PNAMES[i][0], name: PNAMES[i][1], mins: m };
    }
    var f = hm2min(o.t.Fajr);
    return f != null ? { key: 'Fajr', name: 'الفجر', mins: f + 1440 } : null;
  }

  function cdText(mins) {
    var now = new Date(), left = mins * 60 - (now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds());
    if (left < 0) left += 86400;
    var h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return ar(p2(h) + ':' + p2(m) + ':' + p2(s));
  }

  function tick() {
    var el = root && root.querySelector('#rpq-cd');
    if (!el) { if (tickT) { clearInterval(tickT); tickT = null; } return; }
    var o = prayT || lsGet(LS.pray), np = nextPrayer(o);
    if (!np) return;
    el.textContent = cdText(np.mins);
    var nm = root.querySelector('#rpq-npname');
    if (nm && nm.textContent !== np.name) {
      nm.textContent = np.name;
      var rail = root.querySelectorAll('.rpq-pr .rail span');
      for (var i = 0; i < rail.length; i++) rail[i].className = rail[i].getAttribute('data-k') === np.key ? 'on' : '';
    }
  }

  function prayerCard() {
    var o = lsGet(LS.pray);
    if (!o || !o.t) return '<button class="rpq-pr" data-act="prayer"><div class="hd"><span><i class="fa-solid fa-clock"></i> مواقيت الصلاة</span><span>اضغط للتفاصيل</span></div>' +
      '<div class="nx"><b>—</b><span class="cd">--:--:--</span></div></button>';
    var np = nextPrayer(o);
    var rail = PNAMES.filter(function (x) { return x[0] !== 'Sunrise'; }).map(function (x) {
      return '<span data-k="' + x[0] + '" class="' + (np && np.key === x[0] ? 'on' : '') + '">' + x[1] + '<b>' + ar(o.t[x[0]] || '') + '</b></span>';
    }).join('');
    return '<button class="rpq-pr" data-act="prayer">' +
      '<div class="hd"><span><i class="fa-solid fa-clock"></i> الصلاة القادمة</span><span>' + esc(o.city || 'موقعك') + '</span></div>' +
      '<div class="nx"><div><b id="rpq-npname">' + (np ? np.name : '—') + '</b><div class="lbl">' + (np ? 'بعد' : '') + '</div></div>' +
      '<span class="cd" id="rpq-cd">' + (np ? cdText(np.mins) : '--:--:--') + '</span></div>' +
      '<div class="rail">' + rail + '</div></button>';
  }

  function screenPrayer() {
    setHead('مواقيت الصلاة', '', true, '');
    paint('<div class="rpq-load"><span class="rpq-spin"></span> جاري تحميل المواقيت…</div>');
    loadPrayer().then(function (o) {
      if (!o || !o.t) {
        paint('<div class="rpq-empty"><i class="fa-solid fa-plug-circle-xmark"></i>محتاج اتصال بالإنترنت أول مرة لتحميل المواقيت</div>');
        return;
      }
      prayT = o;
      var np = nextPrayer(o);
      var rows = PNAMES.map(function (x) {
        var on = np && np.key === x[0];
        return '<div class="rw ' + (on ? 'on' : '') + '"><span class="ic"><i class="fa-solid ' + x[2] + '"></i></span>' +
          '<span><b>' + x[1] + '</b><small>' + (on ? 'الصلاة القادمة' : '') + '</small></span>' +
          '<span class="tm">' + ar(o.t[x[0]] || '—') + '</span></div>';
      }).join('');
      paint('<div class="rpq-hj"><i class="fa-solid fa-calendar-days"></i>' + esc((o.wd ? o.wd + ' · ' : '') + (o.hj || '')) + '</div>' +
        '<div class="rpq-pt">' + rows + '</div>' +
        '<div class="rpq-src">المواقيت من <a href="https://aladhan.com" target="_blank" rel="noopener">AlAdhan</a> بطريقة حساب الهيئة المصرية العامة للمساحة، حسب موقعك (' +
        esc(o.city || (o.lat.toFixed(2) + '، ' + o.lon.toFixed(2))) + '). التاريخ الهجري من نفس المصدر.</div>');
      setHead('مواقيت الصلاة', o.hj || '', true, '');
    });
  }

  /* ============================ الرئيسية ============================ */
  var QUICK = [
    { k: 'أذكار الصباح والمساء', mode: 'ص', t: 'أذكار الصباح', ic: 'fa-sun', s: 'أذكار الصباح' },
    { k: 'أذكار الصباح والمساء', mode: 'م', t: 'أذكار المساء', ic: 'fa-moon', s: 'أذكار المساء' },
    { k: 'أذكار النوم', t: 'أذكار النوم', ic: 'fa-bed', s: 'قبل ما تنام' },
    { k: 'أذكار الاستيقاظ من النوم', t: 'أذكار الاستيقاظ', ic: 'fa-sun-plant-wilt', s: 'أول ما تصحى' },
    { k: 'الأذكار بعد السلام من الصلاة', t: 'بعد الصلاة', ic: 'fa-mosque', s: 'بعد كل صلاة' },
    { k: 'دعاء الهم والحزن', t: 'الهم والحزن', ic: 'fa-cloud-rain', s: 'لما يضيق صدرك' }
  ];

  function screenHome() {
    setHead('المصحف والأذكار', '', false, '');
    var pos = lsGet(LS.pos), off = offState(), full = isFullOffline();
    var cont = pos && pos.n ? '<button class="rpq-cont" data-act="cont"><span class="ic"><i class="fa-solid fa-book-open-reader"></i></span>' +
      '<span><b>واصل من حيث توقفت</b><span>' + esc('سورة ' + (pos.name || '') + (pos.a > 1 ? ' · الآية ' + ar(pos.a) : '')) + '</span></span>' +
      '<i class="fa-solid fa-chevron-left" style="margin-inline-start:auto;color:var(--rpq-s);font-size:.62rem"></i></button>' : '';

    var dl = full
      ? '<button class="rpq-b glass" data-act="del"><i class="fa-solid fa-circle-check" style="color:#9ff0c4"></i>محفوظ على جهازك</button>' +
        '<div class="rpq-dl-note ok"><i class="fa-solid fa-wifi"></i>تقرأه في أي وقت بدون إنترنت · ' + (off && off.bytes ? (off.bytes / 1048576).toFixed(1) + ' ميجا' : '١١٤ سورة') + '</div>'
      : '<button class="rpq-b glass" data-act="dl"><i class="fa-solid fa-download"></i>تحميل بدون إنترنت</button>' +
        '<div class="rpq-dl-note"><i class="fa-solid fa-circle-info"></i>نزّله مرة واحدة (حوالي ١.٣ ميجا) واقرأه بعد كده بدون نت</div>';

    paint(
      prayerCard() +
      '<div class="rpq-hero">' +
        '<div class="rpq-hk">المصحف الشريف</div>' +
        '<div class="rpq-ht">المصحف كامل</div>' +
        '<div class="rpq-hq rpq-q">وَنُنَزِّلُ مِنَ الْقُرْآنِ مَا هُوَ شِفَاءٌ وَرَحْمَةٌ</div>' +
        '<div class="rpq-hm"><span><b>١١٤</b> سورة</span><span><b>٦٢٣٦</b> آية</span><span>رواية حفص عن عاصم</span></div>' +
        '<div class="rpq-hbtns">' +
          '<button class="rpq-b gold" data-act="read"><i class="fa-solid fa-book-open"></i>اقرأ الآن</button>' +
          dl +
        '</div>' +
        '<div class="rpq-dl" id="rpq-dlbox" hidden><div class="rpq-bar"><i id="rpq-dlbar"></i></div><div class="rpq-dl-note" id="rpq-dlmsg"></div></div>' +
      '</div>' +
      cont +
      '<div class="rpq-h"><i class="fa-solid fa-hands-praying"></i>الأذكار<em>' + (function () {
        var c = counts(), n = 0; for (var k in c.c) if (c.c.hasOwnProperty(k) && c.c[k] > 0) n++;
        return n ? 'ورد اليوم: ' + ar(n) + ' ذكر' : 'من حصن المسلم';
      })() + '</em></div>' +
      '<div class="rpq-grid" id="rpq-quick"><div class="rpq-load"><span class="rpq-spin"></span> جاري التحميل…</div></div>' +
      '<div class="rpq-h"><i class="fa-solid fa-hands"></i>أدوات<em>ذكر وعدّ</em></div>' +
      '<div class="rpq-grid"><button class="rpq-tile" data-act="tasbih"><span class="ic"><i class="fa-solid fa-circle-dot"></i></span>' +
        '<b>السبحة</b><small>عدّاد تسبيح بهدف يومي</small></button>' +
        '<button class="rpq-tile" data-act="qibla"><span class="ic"><i class="fa-solid fa-compass"></i></span>' +
        '<b>اتجاه القبلة</b><small>بوصلة ومسافة مكة</small></button>' +
        '<button class="rpq-tile" data-act="asma"><span class="ic"><i class="fa-solid fa-star-and-crescent"></i></span>' +
        '<b>أسماء الله</b><small>' + ar(99) + ' اسمًا ومعانيها</small></button>' +
        '<button class="rpq-tile" data-act="reciters"><span class="ic"><i class="fa-solid fa-headphones"></i></span>' +
        '<b>القراء والإذاعات</b><small>استمع من المصدر مباشرة</small></button></div>' +
      '<div class="rpq-src">' +
        '<b>مصادر المحتوى:</b> نص المصحف من مشروع <a href="https://github.com/rn0x/Quran-Data" target="_blank" rel="noopener">Quran-Data</a> (رخصة MIT)، والأذكار من <a href="https://github.com/YousefAsalya/Islamic-Pro-azkar-API" target="_blank" rel="noopener">Islamic Pro Azkar API</a> (رخصة MIT) عن كتاب «حصن المسلم» للشيخ سعيد بن علي بن وهف القحطاني. الخط: Amiri Quran (رخصة OFL). ' +
      '</div>'
    );
    fillQuick();
    loadPrayer().then(function (o) {
      prayT = o;
      if (o && cur && cur.name === 'home') {
        var box = root.querySelector('.rpq-pr');
        if (box) {
          var tmp = document.createElement('div');
          tmp.innerHTML = prayerCard();
          var nu = tmp.firstChild;
          box.parentNode.replaceChild(nu, box);
        }
        tick();
        if (!tickT) tickT = setInterval(tick, 1000);
      }
    });
  }

  function fillQuick() {
    var box = root.querySelector('#rpq-quick');
    if (!box) return;
    getAdhkar().then(function (d) {
      var cats = d.cats || [];
      var byName = {};
      cats.forEach(function (c, i) { byName[c.n] = i; });
      var tiles = QUICK.map(function (q) {
        var i = byName[q.k];
        if (i == null) return '';
        return '<button class="rpq-tile" data-act="cat" data-i="' + i + '" data-mode="' + (q.mode || '') + '">' +
          '<span class="ic"><i class="fa-solid ' + q.ic + '"></i></span>' +
          '<b>' + esc(q.t) + '</b><small>' + esc(cats[i].a.length + ' ذكر') + '</small></button>';
      }).join('');
      box.innerHTML = tiles + '<button class="rpq-tile wide" data-act="all"><span class="ic"><i class="fa-solid fa-layer-group"></i></span>' +
        '<b>كل الأذكار<small style="display:block;font-weight:700">' + ar(cats.length) + ' بابًا · أذكار وأدعية من الكتاب والسنة</small></b>' +
        '<i class="fa-solid fa-chevron-left" style="color:var(--rpq-s);font-size:.62rem"></i></button>';
    }, function () {
      box.innerHTML = '<div class="rpq-empty"><i class="fa-solid fa-plug-circle-xmark"></i>محتاج اتصال بالإنترنت أول مرة لتحميل الأذكار</div>';
    });
  }

  function runDownload() {
    var box = root.querySelector('#rpq-dlbox'), bar = root.querySelector('#rpq-dlbar'), msg = root.querySelector('#rpq-dlmsg');
    if (!box) return;
    box.hidden = false;
    bar.style.width = '2%';
    msg.innerHTML = '<i class="fa-solid fa-cloud-arrow-down"></i>بدأ التحميل…';
    var last = 0;
    fetchBundle(function (got, total) {
      var p = Math.max(2, Math.min(99, Math.round(got / total * 100)));
      if (p - last < 2) return;
      last = p;
      bar.style.width = p + '%';
      msg.innerHTML = '<i class="fa-solid fa-cloud-arrow-down"></i>نزّل ' + ar(Math.round(got / 1024)) + ' من ' + ar(Math.round(total / 1024)) + ' كيلو · ' + ar(p) + '٪';
    }).then(function (j) {
      memB = j;
      bar.style.width = '100%';
      msg.innerHTML = '<i class="fa-solid fa-circle-check"></i>خلاص، المصحف كامل على جهازك';
      toast('المصحف نزل على جهازك — تقرأه بدون نت في أي وقت');
      buzz(20);
      setTimeout(function () { if (cur && cur.name === 'home') screenHome(); }, 1100);
    }, function () {
      msg.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>التحميل ما كملش، جرّب تاني';
    });
  }

  /* ============================ الأجزاء ============================ */
  /* بدايات الأجزاء الثلاثين (سورة، آية) — من بيانات api.alquran.cloud/v1/meta */
  var JUZ = [[1,1],[2,142],[2,253],[3,93],[4,24],[4,148],[5,82],[6,111],[7,88],[8,41],[9,93],[11,6],[12,53],[15,1],[17,1],[18,75],[21,1],[23,1],[25,21],[27,56],[29,46],[33,31],[36,28],[39,32],[41,47],[46,1],[51,31],[58,1],[67,1],[78,1]];

  /* ============================ السبحة ============================ */
  var TAS_PH = ['سُبْحَانَ اللَّهِ', 'الْحَمْدُ لِلَّهِ', 'اللَّهُ أَكْبَرُ', 'لَا إِلَهَ إِلَّا اللَّهُ', 'أَسْتَغْفِرُ اللَّهَ'];
  function tasState() {
    var t = lsGet('rpq_tas1');
    if (!t || t.d !== todayKey()) t = { d: todayKey(), n: 0, tot: 0, p: 0, g: 33 };
    return t;
  }
  function tasSave(t) { lsSet('rpq_tas1', t); }

  function screenTasbih() {
    setHead('السبحة', 'عدّاد التسبيح اليومي', true, '<button class="rpq-ico" data-act="tasreset" aria-label="تصفير"><i class="fa-solid fa-rotate-left"></i></button>');
    var t = tasState();
    paint('<div class="rpq-tas">' +
      '<div class="ph" id="rpq-tph">' + TAS_PH[t.p] + '</div>' +
      '<button class="big" data-act="tas"><b id="rpq-tn">' + ar(t.n) + '</b><small>من ' + ar(t.g) + '</small></button>' +
      '<div class="goals">' + [33, 99, 100].map(function (g) {
        return '<button data-act="tasgoal" data-g="' + g + '" class="' + (t.g === g ? 'on' : '') + '">' + ar(g) + '</button>';
      }).join('') + '</div>' +
      '<div class="stat"><span><b id="rpq-ttot">' + ar(t.tot) + '</b>النهارده</span><span><b>' + ar(t.tot + t.n) + '</b>المجموع</span></div>' +
      '<div class="rpq-row" style="width:100%;margin-top:4px"><button class="rpq-b flat" data-act="tasph"><i class="fa-solid fa-repeat"></i>غيّر الذكر</button>' +
      '<button class="rpq-b flat" data-act="tasreset"><i class="fa-solid fa-rotate-left"></i>ابدأ من جديد</button></div>' +
      '</div><div class="rpq-src">العدّاد محفوظ على جهازك وبيتصفّر مع يوم جديد. الهدف بيتغيّر من الأزرار فوق.</div>');
  }

  /* ============================ القبلة ============================ */
  var KAABA = { lat: 21.4225, lon: 39.8262 };
  function qBearing(la1, lo1) {
    var r = Math.PI / 180, dL = (KAABA.lon - lo1) * r;
    var y = Math.sin(dL) * Math.cos(KAABA.lat * r);
    var x = Math.cos(la1 * r) * Math.sin(KAABA.lat * r) - Math.sin(la1 * r) * Math.cos(KAABA.lat * r) * Math.cos(dL);
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }
  function qDist(la1, lo1) {
    var r = Math.PI / 180, dLa = (KAABA.lat - la1) * r, dLo = (KAABA.lon - lo1) * r;
    var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) + Math.cos(la1 * r) * Math.cos(KAABA.lat * r) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  function screenQibla() {
    setHead('اتجاه القبلة', '', true, '');
    paint('<div class="rpq-load"><span class="rpq-spin"></span> جاري تحديد موقعك…</div>');
    geo().then(function (g) {
      var b = qBearing(g.lat, g.lon), d = qDist(g.lat, g.lon);
      paint('<div class="rpq-qb">' +
        '<div class="dial"><span class="ka">الشمال</span><div class="needle" id="rpq-ndl"><i class="fa-solid fa-location-arrow"></i></div>' +
          '<div class="deg">' + ar(Math.round(b)) + '°</div></div>' +
        '<div class="info"><div><b>' + ar(Math.round(b)) + '°</b><span>من الشمال</span></div>' +
          '<div><b>' + ar(Math.round(d)) + ' كم</b><span>المسافة إلى مكة</span></div></div>' +
        '<div class="rpq-src" style="width:100%">حط الموبايل أفقيًا على إيدك وسيبه يظبط نفسه، وبعدها لف لحد ما السهم يبقى فوق. ' +
        'الموقع المستخدم: ' + esc(g.city || (g.lat.toFixed(2) + '، ' + g.lon.toFixed(2))) + '.</div>' +
        '</div>');
      var nd = root.querySelector('#rpq-ndl');
      if (nd) nd.style.transform = 'rotate(' + b + 'deg)';
      function onOri(e) {
        var head = (e.webkitCompassHeading != null) ? e.webkitCompassHeading : (e.alpha != null ? (360 - e.alpha) : null);
        if (head == null) return;
        var nd2 = root.querySelector('#rpq-ndl');
        if (nd2) nd2.style.transform = 'rotate(' + (b - head) + 'deg)';
      }
      try { window.addEventListener('deviceorientationabsolute', onOri, true); window.addEventListener('deviceorientation', onOri, true); } catch (e) {}
    });
  }

  /* ============================ أسماء الله الحسنى ============================ */
  var ASMA = [["الأوَّلُ", "الذي ليس قبله شيء، فكل ما سواه حادث مخلوق بعده"], ["الآخِرُ", "الذي ليس بعده شيء، الباقي بعد فناء خلقه"], ["الظَّاهِرُ", "الذي ليس فوقه شيء، العالي فوق خلقه بقهره وعلوه"], ["الباطِنُ", "الذي ليس دونه شيء، المحتجب عن الأبصار العالم بخفايا الأمور"], ["العَلِيُّ", "الرفيع فوق خلقه بقدرته وقهره وعلو ذاته"], ["الأعْلَى", "الذي علا على كل شيء بذاته وصفاته فلا أعلى منه"], ["الْمُتَعَالِ", "المتنزه عن كل سوء ونقص ومماثلة للمخلوقات"], ["العَظِيمُ", "الذي كملت عظمته في ذاته وصفاته وأفعاله"], ["المَجِيدُ", "الواسع في المجد والعظمة والإحسان إلى خلقه"], ["الْكَبِيرُ", "الأكبر من كل شيء ذاتا وقدرا وقهرا"], ["السَّمِيعُ", "الذي وسع سمعه كل شيء يسمع السر والنجوى"], ["البَصِيرُ", "الذي يرى كل شيء وإن دق وصغر"], ["العَلِيمُ", "المحيط علمه بكل شيء ظاهر وباطن"], ["الخَبِيرُ", "العالم ببواطن الأمور ودقائقها وخفاياها"], ["الحَمِيدُ", "المستحق للحمد والثناء في كل حال"], ["العَزيزُ", "الغالب الذي لا يقهر ولا يغلب"], ["القَدِيرُ", "الكامل القدرة الذي لا يعجزه شيء"], ["القَادِرُ", "المتصف بالقدرة التامة على كل شيء"], ["المُقتَدِرُ", "الكامل القدرة الذي لا يمتنع عليه شيء"], ["القوِيُّ", "الكامل القوة الذي لا يعجزه شيء"], ["المَتِينُ", "شديد القوة الذي لا يلحقه تعب ولا نصب"], ["الغَنِيُّ", "المستغني عن كل ما سواه المفتقر إليه كل شيء"], ["الحَكِيمُ", "الذي يضع الأمور مواضعها بحكمته البالغة"], ["الْحَلِيمُ", "الذي لا يعجل بالعقوبة ويمهل العصاة للتوبة"], ["العَفُوُّ", "الذي يمحو السيئات ويتجاوز عن المعاصي"], ["الغَفُورُ", "الذي يستر الذنوب ويغفرها مهما عظمت"], ["الغَفَّارُ", "الذي يغفر الذنوب مرارا وتكرارا لمن تاب"], ["التَّوَّابُ", "الذي يقبل التوبة من عباده ويعفو عنهم"], ["الرَّقيبُ", "المطلع على كل شيء الحافظ له"], ["الشَّهيدُ", "الحاضر الذي لا يغيب عنه شيء"], ["الحَفِيظُ", "الحافظ لكل شيء من كل سوء"], ["اللَّطِيفُ", "الرفيق بعباده المحسن إليهم في خفاء ولطف"], ["القَرِيبُ", "الذي قرب من عباده بعلمه وإجابته لدعائهم"], ["المُجِيبُ", "الذي يجيب دعاء من دعاه ويعطي من سأله"], ["الوَدُودُ", "المحب لعباده الصالحين المحبوب لهم"], ["الشَّاكِرُ", "الذي يجازي على العمل القليل بالأجر الكثير"], ["الشَّكُورُ", "الذي يضاعف الثواب ويشكر القليل من العمل"], ["السَّيِّدُ", "الذي كمل في سؤدده وشرفه وملكه"], ["الصَّمَدُ", "الذي تقصده الخلائق في حوائجها لكماله"], ["القَاهِرُ", "الغالب لكل شيء بقدرته"], ["القَهَّارُ", "الذي قهر كل شيء وخضع له كل موجود"], ["الجَبَّارُ", "الذي يجبر الكسير ويغني الفقير ويقهر الجبابرة"], ["الحَسِيبُ", "الكافي عباده المحاسب لهم على أعمالهم"], ["الْهَادِي", "الذي يهدي من يشاء إلى الحق والصراط المستقيم"], ["الحَكَمُ", "الذي يحكم بين عباده بعدله ولا معقب لحكمه"], ["القُدُّوسُ", "المنزه عن كل نقص وعيب"], ["السَّلامُ", "السالم من كل عيب المسلم عباده من كل ظلم"], ["البَرُّ", "المحسن إلى خلقه ببره ولطفه"], ["الوَهَّابُ", "كثير العطاء بلا عوض ولا سؤال"], ["الرَّحْمَنُ", "الذي وسعت رحمته كل شيء"], ["الرَّحِيمُ", "المنعم على عباده المؤمنين برحمته الخاصة"], ["الكَرِيمُ", "كثير الخير والعطاء الذي لا ينفد"], ["الأكْرَمُ", "الذي لا كريم يساويه في كرمه وفضله"], ["الرَّءُوفُ", "شديد الرحمة بعباده"], ["الفَتَّاحُ", "الذي يفتح أبواب الرحمة والرزق لعباده"], ["الرَّزَّاقُ", "المتكفل بأرزاق العباد جميعا"], ["الرَّازِقُ", "الذي يرزق من يشاء ويقدر الأرزاق بحكمته"], ["الحَيُّ", "الذي له الحياة الكاملة الدائمة التي لا تزول"], ["الْقَيُّومُ", "القائم بنفسه المقيم لغيره الغني عن كل شيء"], ["نُورُ السَّمَوَاتِ وَالأَرْضِ", "الذي نور السماوات والأرض وهدى أهلها"], ["الرَّبُّ", "المالك المتصرف المربي خلقه بالنعم"], ["اللَّهُ", "المألوه المعبود وحده المستحق للعبادة"], ["المَلِكُ", "الذي له الملك كله يتصرف فيه كيف يشاء"], ["المَلِيكُ", "المالك العظيم الملك الواسع التصرف"], ["مَالِكُ المُلْكِ", "الذي يؤتي الملك من يشاء وينزعه ممن يشاء"], ["الوَاحِدُ", "المتفرد بالألوهية والربوبية والأسماء والصفات"], ["الأحَدُ", "المتفرد في ذاته وصفاته لا نظير له"], ["المُتَكَبِّرُ", "المتعالي عن كل نقص المتفرد بالعظمة والكبرياء"], ["الْخَالِقُ", "الذي أوجد المخلوقات من العدم بقدرته"], ["البَارِئُ", "الذي برأ الخلق وميز بعضهم من بعض"], ["المُصَوِّرُ", "الذي صور المخلوقات كيف شاء بحكمته"], ["الْخَلاَّقُ", "كثير الخلق والإبداع"], ["المُؤْمِنُ", "الذي صدق رسله بالآيات وأمن عباده من الظلم"], ["المُهيمِنُ", "الرقيب الحافظ الشاهد على كل شيء"], ["المُحيطُ", "الذي أحاط بكل شيء علما وقدرة وقهرا"], ["المُقيتُ", "المقتدر الموصل لكل مخلوق ما يقوته"], ["الوَكيلُ", "المتولي أمور عباده الكافيهم ما أهمهم"], ["ذو الجَلالِ والإكْرَامِ", "المستحق للتعظيم والإكرام وحده"], ["جَامِعُ النَّاسِ لِيَومٍ لا رَيْبَ فِيهِ", "الذي يجمع الخلائق ليوم القيامة للحساب"], ["بَدِيعُ السَّمَوَاتِ وَالأرْضِ", "المبدع للسماوات والأرض على غير مثال سابق"], ["الكَافي", "الذي كفى عباده ما أهمهم من أمور دينهم ودنياهم"], ["الواسِعُ", "الذي وسع كل شيء رحمة وعلما وغنى"], ["الحَقُّ", "الثابت الوجود الذي لا شك فيه"], ["الجَميلُ", "الذي له الجمال المطلق في ذاته وصفاته وأفعاله"], ["الرَّفيقُ", "اللطيف بعباده الرفيق بهم في شرعه وقدره"], ["الحَييُّ", "الذي يستحيي من عبده إذا رفع يديه أن يردهما صفرا"], ["السِّتِّيرُ", "الذي يستر على عباده ذنوبهم وعيوبهم"], ["الإلهُ", "المعبود وحده الذي تألهه القلوب حبا وتعظيما"], ["القابضُ", "الذي يقبض الرزق والأرواح بحكمته وعدله"], ["الباسِطُ", "الذي يبسط الرزق لمن يشاء بفضله وكرمه"], ["المُعطي", "الذي يعطي من يشاء ويمنع من يشاء بحكمته"], ["المُقَدِّمُ", "الذي يقدم من يشاء بفضله ويؤخر من يشاء بعدله"], ["المُؤَخِّرُ", "الذي يؤخر من يشاء بحكمته وعدله"], ["المُبينُ", "الذي أبان لعباده الحق من الباطل"], ["المنَّانُ", "الذي يمن على عباده بالنعم العظيمة"], ["الوليُّ", "الناصر لعباده المؤمنين المتولي أمورهم"], ["المَوْلَى", "السيد الناصر المعين لعباده"], ["النَّصِيرُ", "الذي ينصر من يشاء ولا غالب لمن نصره"], ["الشَّافِي", "الذي يشفي القلوب من الشبهات والأبدان من الأمراض"]];
  function screenAsma() {
    setHead('أسماء الله الحسنى', ar(ASMA.length) + ' اسمًا', true, '');
    paint('<div class="rpq-names">' + ASMA.map(function (x, i) {
      return '<button data-act="nm" data-i="' + i + '">' + esc(x[0]) + '<span>' + ar(i + 1) + '</span></button>';
    }).join('') + '</div><div class="rpq-src">الأسماء ومعانيها من مشروع <a href="https://github.com/rn0x/Names_Of_Allah_Json" target="_blank" rel="noopener">Names Of Allah Json</a> (مفتوح المصدر).</div>');
  }

  /* ============================ القراء والإذاعات ============================ */
  var AU = null, recTab = 'q', recCache = null, radCache = null;
  function audioBar(label) {
    var bar = root.querySelector('#rpq-au');
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'rpq-au';
      bar.id = 'rpq-au';
      bar.innerHTML = '<i class="fa-solid fa-volume-high"></i><b id="rpq-aulbl"></b><button data-act="austop">إيقاف</button>';
      root.appendChild(bar);
    }
    var l = root.querySelector('#rpq-aulbl');
    if (l) l.textContent = label || '';
    bar.className = 'rpq-au on';
  }
  function playUrl(u, label) {
    try {
      if (!AU) {
        AU = new Audio(); AU.preload = 'none'; AU.setAttribute('playsinline', '');
        AU.style.display = 'none';
        try { root.appendChild(AU); } catch (e) {}
        AU.addEventListener('error', function () { toast('الملف مش متاح دلوقتي'); });
      }
      AU.pause(); AU.src = u; AU.load();
      var p = AU.play();
      if (p && p.catch) p.catch(function () { toast('المشغّل ما قدرش يبدأ — جرّب تاني'); });
      audioBar(label);
    } catch (e) { toast('المشغّل مش متاح'); }
  }
  function stopAudio() {
    try { if (AU) { AU.pause(); AU.src = ''; } } catch (e) {}
    var bar = root.querySelector('#rpq-au');
    if (bar) bar.className = 'rpq-au';
  }
  function getJson(url, key) {
    var c = lsGet(key);
    if (c && c.t && (Date.now() - c.t) < 86400000 && c.d) return Promise.resolve(c.d);
    return fetch(url).then(function (r) { return r.json(); }).then(function (j) { lsSet(key, { t: Date.now(), d: j }); return j; });
  }
  function screenReciters() {
    setHead('القراء والإذاعات', 'استمع لكتاب الله', true, '');
    paint('<div class="rpq-tabs"><button data-act="rtab" data-t="q" class="' + (recTab === 'q' ? 'on' : '') + '">القراء</button>' +
      '<button data-act="rtab" data-t="r" class="' + (recTab === 'r' ? 'on' : '') + '">الإذاعات</button></div>' +
      '<div class="rpq-search"><div class="box"><i class="fa-solid fa-magnifying-glass"></i>' +
      '<input id="rpq-rq" type="search" placeholder="ابحث باسم القارئ…" autocomplete="off"></div></div>' +
      '<div class="rpq-rec" id="rpq-rlist"><div class="rpq-load"><span class="rpq-spin"></span> جاري التحميل…</div></div>' +
      '<div class="rpq-src">القوائم والبث من <a href="https://mp3quran.net" target="_blank" rel="noopener">mp3quran.net</a> مباشرة إلى جهازك، من غير أي تحميل على السيرفر.</div>');
    var box = root.querySelector('#rpq-rlist'), q = root.querySelector('#rpq-rq');
    if (!metaMem) getBundle().then(function (b) { metaMem = b.s; }, function () {});
    function paintList() {
      var t = normQ(q.value);
      if (recTab === 'q') {
        if (!recCache) { box.innerHTML = '<div class="rpq-load"><span class="rpq-spin"></span> جاري التحميل…</div>'; return; }
        var rows = recCache.filter(function (x) { return !t || normQ(x.name).indexOf(t) !== -1; });
        box.innerHTML = rows.slice(0, 300).map(function (x) {
          return '<button class="rw" data-act="rec" data-i="' + x.id + '"><span><b>' + esc(x.name) + '</b><small>' +
            esc((x.moshaf && x.moshaf[0] ? x.moshaf[0].name : '')) + '</small></span><span class="pl"><i class="fa-solid fa-play"></i></span></button>';
        }).join('') || '<div class="rpq-empty">مفيش قارئ بالاسم ده</div>';
      } else {
        if (!radCache) { box.innerHTML = '<div class="rpq-load"><span class="rpq-spin"></span> جاري التحميل…</div>'; return; }
        var rr = radCache.filter(function (x) { return !t || normQ(x.name).indexOf(t) !== -1; });
        box.innerHTML = rr.slice(0, 300).map(function (x) {
          return '<button class="rw" data-act="radio" data-i="' + x.id + '"><span><b>' + esc(x.name) + '</b><small>بث مباشر</small></span>' +
            '<span class="pl"><i class="fa-solid fa-tower-broadcast"></i></span></button>';
        }).join('') || '<div class="rpq-empty">مفيش إذاعة بالاسم ده</div>';
      }
    }
    q.addEventListener('input', paintList);
    if (recTab === 'q') {
      getJson('https://www.mp3quran.net/api/v3/reciters?language=ar', 'rpq_rec1').then(function (j) { recCache = j.reciters || []; paintList(); },
        function () { box.innerHTML = '<div class="rpq-empty">محتاج اتصال بالإنترنت لتحميل قائمة القراء</div>'; });
    } else {
      getJson('https://www.mp3quran.net/api/v3/radios?language=ar', 'rpq_rad1').then(function (j) { radCache = j.radios || []; paintList(); },
        function () { box.innerHTML = '<div class="rpq-empty">محتاج اتصال بالإنترنت لتحميل الإذاعات</div>'; });
    }
  }

  /* شيت القارئ: اختيار السورة */
  function recSheet(id) {
    var r = null;
    (recCache || []).forEach(function (x) { if (+x.id === +id) r = x; });
    if (!r) return;
    var mos = r.moshaf || [];
    var srv = mos[0] ? mos[0].server : '';
    var opts = '';
    for (var i = 1; i <= 114; i++) opts += '<option value="' + i + '">' + ar(i) + ' · ' + esc((metaMem && metaMem[i - 1] ? metaMem[i - 1].name : '')) + '</option>';
    sheet('<h3>' + esc(r.name) + '</h3>' +
      (mos.length > 1 ? '<select id="rpq-msh">' + mos.map(function (m, k) { return '<option value="' + k + '">' + esc(m.name) + '</option>'; }).join('') + '</select>' : '') +
      '<select id="rpq-sur" style="margin-top:8px">' + opts + '</select>' +
      '<div class="btns"><button data-act="recplay" data-i="' + r.id + '"><i class="fa-solid fa-play"></i> تشغيل</button></div>' +
      '<div class="rpq-src">الصوت بيتحمّل مباشرة من سيرفر mp3quran على جهازك.</div>');
  }
  function sheet(html) {
    var sh = root.querySelector('#rpq-sh');
    if (!sh) {
      sh = document.createElement('div');
      sh.className = 'rpq-sheet';
      sh.id = 'rpq-sh';
      sh.innerHTML = '<div class="in" id="rpq-shin"></div>';
      sh.addEventListener('click', function (e) { if (e.target === sh) sh.className = 'rpq-sheet'; });
      root.appendChild(sh);
    }
    root.querySelector('#rpq-shin').innerHTML = '<div class="gr"></div>' + html;
    sh.className = 'rpq-sheet on';
  }
  function closeSheet() { var sh = root.querySelector('#rpq-sh'); if (sh) sh.className = 'rpq-sheet'; }

  /* تفسير آية أونلاين */
  var TF = { ed: 'ar.muyassar', s: 1, a: 1 };
  function ayahSheet(s, a) {
    TF.s = s; TF.a = a;
    sheet('<h3>سورة ' + esc((metaMem && metaMem[s - 1] ? metaMem[s - 1].name : '')) + ' · الآية ' + ar(a) + '</h3>' +
      '<div class="btns"><button data-act="aycopy" data-s="' + s + '" data-a="' + a + '"><i class="fa-solid fa-copy"></i> نسخ</button>' +
      '<button data-act="ayshare" data-s="' + s + '" data-a="' + a + '"><i class="fa-solid fa-share-nodes"></i> مشاركة</button>' +
      '<button data-act="aybm" data-s="' + s + '" data-a="' + a + '"><i class="fa-solid fa-bookmark"></i> حفظ علامة</button>' +
      '<button data-act="aytf" data-s="' + s + '" data-a="' + a + '"><i class="fa-solid fa-book-open"></i> التفسير</button></div>' +
      '<div id="rpq-tfbox"></div>');
  }
  function loadTafsir(s, a) {
    var box = root.querySelector('#rpq-tfbox');
    if (!box) return;
    var eds = [['ar.muyassar', 'الميسر'], ['ar.jalalayn', 'الجلالين']];
    box.innerHTML = '<div class="btns">' + eds.map(function (e) {
      return '<button data-act="tfed" data-e="' + e[0] + '" data-s="' + s + '" data-a="' + a + '">' + e[1] + '</button>';
    }).join('') + '</div><div class="rpq-load" id="rpq-tfl"><span class="rpq-spin"></span> جاري تحميل التفسير…</div>';
    var key = 'rpq_tf1_' + TF.ed + '_' + s + '_' + a;
    var c = lsGet(key);
    if (c && c.t) { showTafsir(c.t); return; }
    fetch('https://api.alquran.cloud/v1/ayah/' + s + ':' + a + '/' + TF.ed).then(function (r) { return r.json(); }).then(function (j) {
      var t = (j.data && j.data.text) || '';
      if (!t) { var l = root.querySelector('#rpq-tfl'); if (l) l.innerHTML = 'مفيش تفسير متاح للآية دي'; return; }
      lsSet(key, { t: t, ts: Date.now() });
      showTafsir(t);
    }).catch(function () { var l = root.querySelector('#rpq-tfl'); if (l) l.innerHTML = 'محتاج اتصال بالإنترنت لتحميل التفسير'; });
  }
  function showTafsir(t) {
    var box = root.querySelector('#rpq-tfbox');
    if (!box) return;
    var eds = [['ar.muyassar', 'الميسر'], ['ar.jalalayn', 'الجلالين']];
    box.innerHTML = '<div class="btns">' + eds.map(function (e) {
      return '<button data-act="tfed" data-e="' + e[0] + '" data-s="' + TF.s + '" data-a="' + TF.a + '">' + e[1] + '</button>';
    }).join('') + '</div><div class="tf" style="margin-top:10px">' + esc(t) + '</div>' +
      '<div class="rpq-src">التفسير من api.alquran.cloud (نسخة أونلاين، بتتحفظ على جهازك بعد أول مرة).</div>';
  }

  /* ============================ قائمة السور ============================ */
  var lastQ = '';
  var surahTab = 's';
  function screenSurahs() {
    setHead('المصحف كامل', '١١٤ سورة', true, '');
    paint('<div class="rpq-tabs"><button data-act="stab" data-t="s" class="' + (surahTab === 's' ? 'on' : '') + '">السور</button>' +
      '<button data-act="stab" data-t="j" class="' + (surahTab === 'j' ? 'on' : '') + '">الأجزاء</button></div>' +
      '<div id="rpq-sbody"></div>');
    if (surahTab === 'j') { paintJuz(); return; }
    var b = root.querySelector('#rpq-sbody');
    b.innerHTML = '<div class="rpq-search"><div class="box"><i class="fa-solid fa-magnifying-glass"></i>' +
      '<input id="rpq-q" type="search" placeholder="ابحث باسم السورة أو رقمها…" value="' + esc(lastQ) + '" autocomplete="off"></div></div>' +
      '<div class="rpq-rows" id="rpq-list"><div class="rpq-load"><span class="rpq-spin"></span> جاري التحميل…</div></div>';
    var q = root.querySelector('#rpq-q'), list = root.querySelector('#rpq-list');
    var timer = null;
    q.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () { lastQ = q.value; paintSurahs(list, lastQ, metaMem); }, 120);
    });
    getBundle().then(function (b) { metaMem = b.s; paintSurahs(list, lastQ, metaMem); }, function () {
      list.innerHTML = '<div class="rpq-empty"><i class="fa-solid fa-plug-circle-xmark"></i>محتاج اتصال بالإنترنت أول مرة</div>';
    });
  }

  function normQ(s) {
    return String(s || '').toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[\u064b-\u065f\u0670]/g, '').replace(/[^ء-ي0-9a-z]+/g, ' ').trim();
  }

  function edit1(a, b) {
    if (a === b) return true;
    if (Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, diff = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++diff > 1) return false;
      if (a.length > b.length) i++;
      else if (a.length < b.length) j++;
      else { i++; j++; }
    }
    return diff + (a.length - i) + (b.length - j) <= 1;
  }
  /* بحث متسامح: «كهل» توصل لـ«الكهف» لو الحرف واحد غلط */
  function fuzzyHas(hay, needle) {
    if (!needle || needle.length < 3) return false;
    for (var L = needle.length - 1; L <= needle.length + 1; L++) {
      if (L < 1) continue;
      for (var i = 0; i + L <= hay.length; i++) if (edit1(hay.substr(i, L), needle)) return true;
    }
    return false;
  }

  function paintJuz() {
    var box = root.querySelector('#rpq-sbody');
    if (!box) return;
    box.innerHTML = '<div class="rpq-rows">' + JUZ.map(function (r, i) {
      return '<button class="rpq-row" data-act="open" data-n="' + r[0] + '" data-a="' + r[1] + '">' +
        '<span class="rpq-num"><span>' + ar(i + 1) + '</span></span>' +
        '<span class="rpq-rt"><b>الجزء ' + ar(i + 1) + '</b><small>يبدأ من سورة ' + esc((metaMem && metaMem[r[0] - 1] ? metaMem[r[0] - 1].name : '')) + ' · الآية ' + ar(r[1]) + '</small></span>' +
        '<i class="fa-solid fa-chevron-left"></i></button>';
    }).join('') + '</div><div class="rpq-src">بدايات الأجزاء من بيانات api.alquran.cloud. اختيار الجزء بيفتح سورته من أول آية فيه.</div>';
    if (!metaMem) getBundle().then(function (b) { metaMem = b.s; if (cur && cur.name === 'surahs' && surahTab === 'j') paintJuz(); }, function () {});
  }

  function paintSurahs(list, q, meta) {
    if (!list) return;
    if (!meta) return;
    var t = normQ(q), digits = String(q || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
    var rows = meta.filter(function (s) {
      if (!t) return true;
      if (/^\d+$/.test(digits.trim()) && String(s.n) === digits.trim()) return true;
      return normQ(s.name).indexOf(t) !== -1;
    });
    if (!rows.length && t.length >= 3) rows = meta.filter(function (s) { return fuzzyHas(normQ(s.name), t); });
    if (!rows.length) { list.innerHTML = '<div class="rpq-empty"><i class="fa-solid fa-face-frown"></i>مفيش سورة بالاسم ده</div>'; return; }
    list.innerHTML = rows.map(function (s) {
      return '<button class="rpq-row" data-act="open" data-n="' + s.n + '">' +
        '<span class="rpq-num"><span>' + ar(s.n) + '</span></span>' +
        '<span class="rpq-rt"><b>' + esc(s.name) + '</b><small>' + esc(s.place + ' · ' + ar(s.count) + ' آية') + '</small></span>' +
        '<i class="fa-solid fa-chevron-left"></i></button>';
    }).join('');
  }

  /* ============================ صفحة السورة ============================ */
  var fontPx = +(lsGet(LS.fs) || 0) || 21.5;
  function setFont(d) {
    fontPx = Math.max(17, Math.min(34, fontPx + d));
    lsSet(LS.fs, fontPx);
    var a = root.querySelector('#rpq-ayahs');
    if (a) a.style.setProperty('--rpq-fs', fontPx + 'px');
    var ar2 = root.querySelector('.rpq-ayahs');
    if (ar2) ar2.style.fontSize = fontPx + 'px';
  }

  var PT = ['ivory', 'paper', 'white', 'sky', 'night'];
  var PTCLS = { ivory: 'iv', paper: 'pp', white: 'wh', sky: 'sk', night: 'nt' };
  function ptNow() { var v = lsGet(LS.pt); return PT.indexOf(v) >= 0 ? v : 'ivory'; }
  function setPt(v) {
    lsSet(LS.pt, v);
    if (root) root.setAttribute('data-pt', v);
    var sw = root && root.querySelectorAll('.rpq-pal button');
    if (sw) for (var i = 0; i < sw.length; i++) { var k = sw[i].getAttribute('data-pt'); sw[i].className = (k === v ? 'on ' : '') + (PTCLS[k] || 'iv'); }
  }
  function palRow() {
    var curp = ptNow();
    return '<div class="rpq-pal">' + PT.map(function (v) {
      return '<button type="button" class="' + (v === curp ? 'on ' : '') + (PTCLS[v] || 'iv') + '" data-act="pt" data-pt="' + v + '" aria-label="لون الصفحة"></button>';
    }).join('') + '</div>';
  }

  function screenRead(arg) {
    var n = (arg && arg.n) || 1, at = (arg && arg.a) || 0;
    var acts = '<button class="rpq-ico" data-act="list" aria-label="قائمة السور"><i class="fa-solid fa-list-ul"></i></button>' +
      '<button class="rpq-ico" data-act="f-" aria-label="تصغير الخط"><i class="fa-solid fa-minus"></i></button>' +
      '<button class="rpq-ico" data-act="f+" aria-label="تكبير الخط"><i class="fa-solid fa-plus"></i></button>';
    setHead('المصحف', '', true, acts);
    paint('<div class="rpq-load"><span class="rpq-spin"></span> جاري فتح السورة…</div>');
    getBundle().then(function (b) {
      var info = null;
      for (var i = 0; i < b.s.length; i++) if (b.s[i].n === n) info = b.s[i];
      var verses = b.v[n - 1] || [];
      setHead(info ? 'سورة ' + info.name : 'المصحف', info ? info.place + ' · ' + ar(info.count) + ' آية' : '', true, acts);
      var showBasm = n !== 1 && n !== 9;
      var ay = verses.map(function (t, k) {
        return '<span class="rpq-a" data-act="ayah" data-a="' + (k + 1) + '">' + esc(t) + '<b class="rpq-an">' + ar(k + 1) + '</b></span> ';
      }).join('');
      paint(
        palRow() +
        '<div class="rpq-reader">' +
          '<div class="rpq-sh">' +
            '<div class="orn"><svg viewBox="0 0 132 14" width="132" height="14" aria-hidden="true">' +
              '<path d="M4 7h48M80 7h48" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" opacity=".65"/>' +
              '<path d="M66 1.6 71 7 66 12.4 61 7z" fill="currentColor"/>' +
              '<circle cx="55" cy="7" r="1.6" fill="currentColor" opacity=".8"/><circle cx="77" cy="7" r="1.6" fill="currentColor" opacity=".8"/>' +
            '</svg></div>' +
            '<h2>سُورَةُ ' + esc(info ? info.name : '') + '</h2>' +
            '<div class="m">' + esc(info ? info.place + ' · ' + ar(info.count) + ' آية' : '') + '</div>' +
            '<div class="rule"></div>' +
          '</div>' +
          (showBasm ? '<div class="rpq-basm rpq-q">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>' : '') +
          '<div class="rpq-ayahs rpq-q" id="rpq-ayahs" style="font-size:' + fontPx + 'px">' + ay + '</div>' +
        '</div>' +
        '<div class="rpq-foot">' +
          '<button class="rpq-b solid" data-act="s-" ' + (n <= 1 ? 'disabled style="opacity:.45"' : '') + '><i class="fa-solid fa-arrow-right"></i>السابقة</button>' +
          '<button class="rpq-b solid" data-act="s+" ' + (n >= 114 ? 'disabled style="opacity:.45"' : '') + '>التالية<i class="fa-solid fa-arrow-left"></i></button>' +
        '</div>' +
        '<div class="rpq-src">المصحف بالرسم العثماني · رواية حفص عن عاصم. اضغط على أي آية علشان تحفظ مكانك فيها.</div>'
      );
      savePos(n, at || 1, info);
      if (at > 1) {
        setTimeout(function () {
          var t = root.querySelector('.rpq-a[data-a="' + at + '"]');
          if (t) { t.classList.add('on'); t.scrollIntoView({ block: 'center' }); }
        }, 60);
      }
    }).catch(function () {
      paint('<div class="rpq-empty"><i class="fa-solid fa-plug-circle-xmark"></i>المصحف مش محفوظ على جهازك ومحتاج نت أول مرة.<br><br>' +
        '<button class="rpq-b flat" data-act="retry">حاول تاني</button></div>');
    });
  }

  function savePos(n, a, info) {
    if (!info) { var m = metaMem || lsGet(LS.meta) || []; for (var i = 0; i < m.length; i++) if (m[i].n === n) info = m[i]; }
    lsSet(LS.pos, { n: n, a: a || 1, name: info ? info.name : '', ts: Date.now() });
  }

  /* ============================ الأذكار ============================ */
  var lastAdhQ = '';
  function screenAdhkar() {
    setHead('كل الأذكار', 'من حصن المسلم', true, '');
    paint('<div class="rpq-search"><div class="box"><i class="fa-solid fa-magnifying-glass"></i>' +
      '<input id="rpq-q" type="search" placeholder="ابحث في الأذكار… (سفر، نوم، مطر)" value="' + esc(lastAdhQ) + '" autocomplete="off"></div></div>' +
      '<div class="rpq-rows" id="rpq-list"><div class="rpq-load"><span class="rpq-spin"></span> جاري التحميل…</div></div>');
    var q = root.querySelector('#rpq-q'), list = root.querySelector('#rpq-list'), timer = null;
    q.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { lastAdhQ = q.value; paintCats(list, lastAdhQ); }, 120); });
    getAdhkar().then(function () { paintCats(list, lastAdhQ); }, function () {
      list.innerHTML = '<div class="rpq-empty"><i class="fa-solid fa-plug-circle-xmark"></i>محتاج اتصال بالإنترنت أول مرة</div>';
    });
  }

  function paintCats(list, q) {
    if (!list) return;
    var cats = (memA && memA.cats) || [];
    var t = normQ(q);
    var rows = cats.map(function (c, i) { return { c: c, i: i }; }).filter(function (x) {
      return !t || normQ(x.c.n).indexOf(t) !== -1;
    });
    if (!rows.length) { list.innerHTML = '<div class="rpq-empty"><i class="fa-solid fa-face-frown"></i>مفيش نتائج</div>'; return; }
    list.innerHTML = rows.map(function (x) {
      return '<button class="rpq-row" data-act="cat" data-i="' + x.i + '">' +
        '<span class="rpq-rt"><b>' + esc(x.c.n) + '</b><small>' + ar(x.c.a.length) + ' ذكر</small></span>' +
        '<i class="fa-solid fa-chevron-left"></i></button>';
    }).join('');
  }

  function hl(t) {
    return esc(t).replace(/\[([^\]]+)\]/g, '<span class="ev">[$1]</span>');
  }

  function screenCat(arg) {
    var i = arg && arg.i, mode = (arg && arg.mode) || '';
    var cats = (memA && memA.cats) || [];
    var c = cats[i];
    if (!c) {
      paint('<div class="rpq-load"><span class="rpq-spin"></span> جاري التحميل…</div>');
      getAdhkar().then(function () { render('cat', arg); }, function () {
        paint('<div class="rpq-empty"><i class="fa-solid fa-plug-circle-xmark"></i>محتاج اتصال بالإنترنت أول مرة</div>');
      });
      return;
    }
    var isMasa = /صباح/.test(c.n);
    var head = (isMasa && mode === 'م') ? 'أذكار المساء' : (isMasa ? 'أذكار الصباح' : c.n);
    setHead(head, ar(c.a.length) + ' ذكر', true, '');
    var cn = counts().c;
    var body = '';
    if (isMasa) {
      body += '<div class="rpq-adh-note"><i class="fa-solid fa-circle-info"></i><span>الأذكار دي تُقال صباحًا ومساءً. الكلام اللي بين الأقواس الذهبية زي «[وإذا أمسى قال…]» هو لفظ المساء، وغيره لفظ الصباح.</span></div>' +
        '<div style="display:flex;gap:8px;margin-bottom:12px">' +
        '<button class="rpq-b ' + (mode === 'م' ? 'flat' : 'solid') + '" data-act="mode" data-m="ص" style="flex:1;justify-content:center"><i class="fa-solid fa-sun"></i>صباح</button>' +
        '<button class="rpq-b ' + (mode === 'م' ? 'solid' : 'flat') + '" data-act="mode" data-m="م" style="flex:1;justify-content:center"><i class="fa-solid fa-moon"></i>مساء</button></div>';
    }
    body += c.a.map(function (it, k) {
      var key = i + ':' + k, n = +(cn[key] || 0), need = it.c || 1, done = n >= need;
      return '<div class="rpq-adh' + (done ? ' done' : '') + '" data-k="' + key + '" data-need="' + need + '" data-n="' + n + '">' +
        '<div class="tx">' + hl(it.t) + '</div>' +
        '<div class="f"><span class="rpq-dot">' + (done ? '<i class="fa-solid fa-check"></i>' : ar(need)) + '</span>' +
        '<span class="sp">' + (need > 1 ? 'تُقال ' + ar(need) + ' مرات' : 'مرة واحدة') + '</span>' +
        '<button class="rpq-tap" data-act="tap"><i class="fa-solid fa-hand-pointer"></i>' + (done ? 'تم' : 'عدّ') + '</button></div></div>';
    }).join('');
    paint(body);
  }

  /* ============================ التفاعل ============================ */
  function ayahText(s, a) {
    var v = null;
    try { var b = memB || lsGet(LS.meta) || null; } catch (e) {}
    var arr = (memB && memB.v) ? memB.v[s - 1] : null;
    if (!arr) { try { var raw = lsGet('rpq_bundle'); if (raw && raw.v) arr = raw.v[s - 1]; } catch (e) {} }
    if (!arr) return '';
    var t = arr[a - 1] || '';
    var nm = (metaMem && metaMem[s - 1]) ? metaMem[s - 1].name : '';
    return t + ' ﴿' + ar(a) + '﴾ — سورة ' + nm;
  }
  function copyAyah(s, a) {
    var t = ayahText(s, a);
    if (!t) { toast('افتح السورة الأول'); return; }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(function () { toast('اتنقلت'); }, function () { toast('مش قادر أنسخ'); });
      else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast('اتنقلت'); }
    } catch (e) { toast('مش قادر أنسخ'); }
  }
  function shareAyah(s, a) {
    var t = ayahText(s, a);
    if (!t) { toast('افتح السورة الأول'); return; }
    try {
      if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; }
    } catch (e) {}
    copyAyah(s, a);
  }

  function onClick(e) {
    var a = e.target.closest ? e.target.closest('[data-act]') : null;
    if (!a || !root.contains(a)) return;
    var act = a.getAttribute('data-act');
    if (act === 'read') {
      var p = lsGet(LS.pos);
      go('read', p && p.n ? { n: p.n, a: p.a } : { n: 1 });
    } else if (act === 'cont') {
      var q = lsGet(LS.pos);
      go('read', q && q.n ? { n: q.n, a: q.a } : { n: 1 });
    } else if (act === 'dl') {
      runDownload();
    } else if (act === 'del') {
      if (!confirm('تمسح النسخة المحفوظة من المصحف؟')) return;
      idbClear().then(function () { lsDel(LS.off); memB = null; toast('تمسح النسخة المحفوظة'); screenHome(); });
    } else if (act === 'all') {
      go('adhkar');
    } else if (act === 'cat') {
      go('cat', { i: +a.getAttribute('data-i'), mode: a.getAttribute('data-mode') || '' });
    } else if (act === 'mode') {
      cur.arg = { i: cur.arg.i, mode: a.getAttribute('data-m') };
      render('cat', cur.arg);
    } else if (act === 'qibla') {
      go('qibla');
    } else if (act === 'asma') {
      go('asma');
    } else if (act === 'reciters') {
      go('reciters');
    } else if (act === 'rtab') {
      recTab = a.getAttribute('data-t') || 'q';
      render('reciters');
    } else if (act === 'rec') {
      recSheet(a.getAttribute('data-i'));
    } else if (act === 'radio') {
      var rr = null;
      (radCache || []).forEach(function (x) { if (+x.id === +a.getAttribute('data-i')) rr = x; });
      if (rr) playUrl(rr.url, 'إذاعة · ' + rr.name);
    } else if (act === 'recplay') {
      var rc = null, rid = +a.getAttribute('data-i');
      (recCache || []).forEach(function (x) { if (+x.id === rid) rc = x; });
      var mi = root.querySelector('#rpq-msh') ? +root.querySelector('#rpq-msh').value : 0;
      var sn = root.querySelector('#rpq-sur') ? +root.querySelector('#rpq-sur').value : 1;
      if (rc && rc.moshaf && rc.moshaf[mi]) {
        var srv = rc.moshaf[mi].server;
        var url = srv + ('00' + sn).slice(-3) + '.mp3';
        var nm = (metaMem && metaMem[sn - 1]) ? metaMem[sn - 1].name : ('رقم ' + ar(sn));
        playUrl(url, rc.name + ' · سورة ' + nm);
        closeSheet();
      }
    } else if (act === 'austop') {
      stopAudio();
    } else if (act === 'ayah') {
      ayahSheet(cur && cur.arg ? cur.arg.n : 1, +a.getAttribute('data-a'));
    } else if (act === 'aycopy') {
      var sc = cur && cur.arg ? cur.arg.n : 1, ac = +a.getAttribute('data-a');
      copyAyah(sc, ac);
    } else if (act === 'ayshare') {
      shareAyah(cur && cur.arg ? cur.arg.n : 1, +a.getAttribute('data-a'));
    } else if (act === 'aybm') {
      var sb = cur && cur.arg ? cur.arg.n : 1, ab = +a.getAttribute('data-a');
      var bms = lsGet('rpq_bm1') || [];
      var key = sb + ':' + ab, has = bms.indexOf(key) >= 0;
      if (has) bms = bms.filter(function (x) { return x !== key; }); else bms.push(key);
      lsSet('rpq_bm1', bms);
      toast(has ? 'اتشالت العلامة' : 'اتحفظت علامة');
    } else if (act === 'aytf') {
      loadTafsir(+a.getAttribute('data-s'), +a.getAttribute('data-a'));
    } else if (act === 'tfed') {
      TF.ed = a.getAttribute('data-e');
      TF.s = +a.getAttribute('data-s'); TF.a = +a.getAttribute('data-a');
      loadTafsir(TF.s, TF.a);
    } else if (act === 'nm') {
      var ni = +a.getAttribute('data-i'), nmo = ASMA[ni];
      if (nmo) sheet('<h3>' + esc(nmo[0]) + '</h3><div class="tf">' + esc(nmo[1]) + '</div>' +
        '<div class="rpq-src">الاسم ' + ar(ni + 1) + ' من ' + ar(99) + '.</div>');
    } else if (act === 'tasbih') {
      go('tasbih');
    } else if (act === 'stab') {
      surahTab = a.getAttribute('data-t') || 's';
      render('surahs', cur && cur.arg);
    } else if (act === 'tas') {
      var t = tasState();
      t.n++; t.tot++;
      if (t.n >= t.g) { t.n = 0; buzz(30); toast('تم الورد — تقبّل الله'); } else buzz(8);
      tasSave(t);
      var tn = root.querySelector('#rpq-tn'), tt = root.querySelector('#rpq-ttot');
      if (tn) tn.textContent = ar(t.n);
      if (tt) tt.textContent = ar(t.tot);
      var tot2 = root.querySelectorAll('.rpq-tas .stat b');
      if (tot2 && tot2[1]) tot2[1].textContent = ar(t.tot + t.n);
    } else if (act === 'tasgoal') {
      var t2 = tasState(); t2.g = +a.getAttribute('data-g') || 33; t2.n = 0; tasSave(t2); render('tasbih');
    } else if (act === 'tasph') {
      var t3 = tasState(); t3.p = (t3.p + 1) % TAS_PH.length; tasSave(t3); render('tasbih');
    } else if (act === 'tasreset') {
      var t4 = tasState(); t4.n = 0; tasSave(t4); render('tasbih');
    } else if (act === 'prayer') {
      go('prayer');
    } else if (act === 'pt') {
      setPt(a.getAttribute('data-pt') || 'ivory');
    } else if (act === 'list') {
      go('surahs');
    } else if (act === 'open') {
      go('read', { n: +a.getAttribute('data-n'), a: +(a.getAttribute('data-a') || 0) });
    } else if (act === 's-') {
      if (cur.arg.n > 1) go('read', { n: cur.arg.n - 1 }, false);
    } else if (act === 's+') {
      if (cur.arg.n < 114) go('read', { n: cur.arg.n + 1 }, false);
    } else if (act === 'f+') {
      setFont(1.5);
    } else if (act === 'f-') {
      setFont(-1.5);
    } else if (act === 'retry') {
      render(cur.name, cur.arg);
    } else if (act === 'tap') {
      var card = a.closest('.rpq-adh');
      if (!card) return;
      var key = card.getAttribute('data-k'), need = +card.getAttribute('data-need'), n = +card.getAttribute('data-n') || 0;
      if (n >= need) { n = 0; }
      else n++;
      card.setAttribute('data-n', n);
      setCount(key, n);
      var dot = card.querySelector('.rpq-dot'), btn = card.querySelector('.rpq-tap');
      var done = n >= need;
      card.classList.toggle('done', done);
      dot.innerHTML = done ? '<i class="fa-solid fa-check"></i>' : ar(need - n > 0 ? need - n : need);
      btn.innerHTML = '<i class="fa-solid ' + (done ? 'fa-check' : 'fa-hand-pointer') + '"></i>' + (done ? 'تم' : 'عدّ');
      buzz(done ? 18 : 7);
      if (done) { try { toast('تم ✓'); } catch (er) {} }
      return;
    }

    var ay = e.target.closest ? e.target.closest('.rpq-a') : null;
    if (ay && cur && cur.name === 'read') {
      [].forEach.call(root.querySelectorAll('.rpq-a.on'), function (x) { x.classList.remove('on'); });
      ay.classList.add('on');
      savePos(cur.arg.n, +ay.getAttribute('data-a'));
      buzz(5);
    }
  }

  /* ============================ التشغيل ============================ */
  var _hbtnTries = 0;
  function injectHeaderButtonLater() {
    if (document.getElementById('rpq-hbtn')) return;
    if (++_hbtnTries > 12) return;
    if (document.getElementById('rpq-hbtn')) return;
    var idle = window.requestIdleCallback ? window.requestIdleCallback(function () { injectHeaderButton(); }, { timeout: 3000 }) : null;
    if (!idle) setTimeout(function () { injectHeaderButton(); }, 2500);
    setTimeout(injectHeaderButtonLater, 4000);
  }

  function injectHeaderButton() {
    if (document.documentElement.classList.contains('is-native-app')) return;
    if (document.getElementById('rpq-hbtn')) return;
    var anchor = document.querySelector('header.sticky button[onclick*="toggleDarkMode"]');
    if (!anchor || !anchor.parentNode) return;
    var b = document.createElement('button');
    b.id = 'rpq-hbtn';
    b.type = 'button';
    b.title = 'المصحف والأذكار';
    b.setAttribute('aria-label', 'المصحف والأذكار');
    b.className = anchor.className;
    b.innerHTML = '<i class="fa-solid fa-book-quran"></i>';
    b.addEventListener('click', function () { open(); });
    anchor.parentNode.insertBefore(b, anchor);
  }

  /* فتح مباشر من الرابط: #rpq=read:2 أو #rpq=cat:3 */
  function deepLink() {
    var m = /(?:^|[#&])rpq=([^&]+)/.exec(location.hash || '');
    if (!m) return false;
    var p = decodeURIComponent(m[1]).split(':');
    var k = p[0] || 'home';
    open();
    var tb = document.querySelector('#app-tabbar button[data-tab="quran"]');
    if (tb) { try { tb.click(); } catch (e) {} }
    if (k === 'read' && p[1]) go('read', { n: +p[1] || 1, a: +p[2] || 0 }, false);
    else if (k === 'surahs') go('surahs', null, false);
    else if (k === 'adhkar') go('adhkar', null, false);
    else if (k === 'cat') go('cat', { i: +p[1] || 0, mode: p[2] || '' }, false);
    return true;
  }

  function boot() {
    /* مفيش أي بناء أو حقن CSS عند فتح التطبيق — القسم بيتبني أول ما يتفتح بس */
    injectHeaderButtonLater();
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && root && root.classList.contains('on')) { e.preventDefault(); back(); }
    });
    if (/(?:^|[#&])rpq=/.test(location.hash || '')) { try { deepLink(); } catch (e) {} }

  }

  window.rpQuran = {
    open: open,
    close: close,
    back: back,
    isOpen: function () { return !!(root && root.classList.contains('on')); }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
