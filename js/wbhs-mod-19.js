/* id="wbhs-v143-8-feedback-share-and-profile" */

(function(){
  "use strict";
  const SB_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const SB_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const SITE_URL = "https://www.myhealthmentor.in";
  const DISMISS_KEY = "wbhs_rate_dismissed_until_v1";
  const RATED_KEY = "wbhs_rate_submitted_v1";
  const COOLDOWN_MS = 14 * 24 * 3600 * 1000; const SESSION_START_MS = Date.now(); const MIN_SESSION_MS = 60 * 1000; const MIN_INTERACTIONS = 3;

  // --- 1. Helper: Navigate cleanly to Profile page ---
  function goProfile(){
    try {
      if (typeof window.wbhsOpenProfilePage === "function") { window.wbhsOpenProfilePage(); return; }
      if (typeof window.showPage === "function") {
        window.showPage("profile");
        try { history.pushState({ page: "profile" }, "", "/wbhs-profile/"); } catch(e){}
        return;
      }
    } catch(e){}
    location.href = "/wbhs-profile/";
  }

  // --- 2. Make Profile completion toast clickable -> opens /wbhs-profile/ ---
  function wireToastClickable(){
    const toast = document.getElementById("wbhsMiniToast");
    if (!toast || toast.dataset.v1438Wired === "1") return;
    toast.dataset.v1438Wired = "1";
    const check = function(){
      const txt = (toast.textContent || "").toLowerCase();
      const isProfileMsg = txt.includes("profile") || txt.includes("complete") || txt.includes("%");
      toast.classList.toggle("wbhs-toast-clickable", isProfileMsg);
    };
    const obs = new MutationObserver(check);
    obs.observe(toast, { childList: true, characterData: true, subtree: true });
    toast.addEventListener("click", function(){
      const txt = (toast.textContent || "").toLowerCase();
      if (txt.includes("profile") || txt.includes("complete") || txt.includes("%")) {
        toast.classList.remove("show");
        goProfile();
      }
    });
    check();
  }

  // --- 3. Clean Share Interceptor: remove WBHS govt links, add My Health Mentor URL + A logo ---
  let cachedLogoFile = null;
  async function getLogoFile(){
    if (cachedLogoFile) return cachedLogoFile;
    try {
      const r = await fetch("/og-share-aty.png", { cache: "force-cache" });
      if (!r.ok) return null;
      const blob = await r.blob();
      cachedLogoFile = new File([blob], "my-health-mentor-aty.png", { type: blob.type || "image/png" });
      return cachedLogoFile;
    } catch(e){ return null; }
  }

  function cleanShareText(rawText){
    let t = String(rawText || "");
    // Remove any direct wbhealthscheme.gov.in / wbhealth.gov.in source lines or URLs
    t = t.replace(/^\s*(?:source|official\s+link|link)\s*:\s*https?:\/\/(?:www\.)?(?:wbhealth(?:scheme)?\.gov\.in|healthscheme\.wb\.gov\.in)[^\n]*/gim, "");
    t = t.replace(/https?:\/\/(?:www\.)?(?:wbhealth(?:scheme)?\.gov\.in|healthscheme\.wb\.gov\.in)[^\s)]*/gi, "");
    t = t.replace(/\(via\s+WBHS\s+Care\)/gi, "").replace(/\n{3,}/g, "\n\n").trim();
    const pageUrl = SITE_URL + (location.pathname && location.pathname !== "/index.html" ? location.pathname : "/");
    if (!/myhealthmentor\.in/i.test(t)) {
      t = t + "\n\n— My Health Mentor (Independent WBHS Info)\n" + pageUrl;
    }
    return t.trim();
  }

  if (navigator.share) {
    const origShare = navigator.share.bind(navigator);
    navigator.share = async function(data){
      const payload = Object.assign({}, data || {});
      if (payload.text) payload.text = cleanShareText(payload.text);
      if (payload.url && /(?:wbhealth(?:scheme)?\.gov\.in|healthscheme\.wb\.gov\.in)/i.test(payload.url)) {
        payload.url = SITE_URL + (location.pathname && location.pathname !== "/index.html" ? location.pathname : "/");
      }
      if (/myhealthmentor\.in/i.test(payload.text || "")) {
        delete payload.url;
      } else if (!payload.url) {
        payload.url = SITE_URL + "/";
      }
      // Attach Aty banner ONLY for explicit App/Page share (keep Hospital/Doctor/Circular shares clean text)
      const isAppShare = !!payload.__wbhsAttachBanner;
      delete payload.__wbhsAttachBanner;
      if (isAppShare && !payload.files && typeof navigator.canShare === "function") {
        const logo = await getLogoFile();
        if (logo && navigator.canShare({ files: [logo] })) {
          payload.files = [logo];
        }
      }
      return origShare(payload);
    };
  }

  // --- 4. Overall 1-5 Star Rating & Feedback Modal + Gentle Back-Button Prompt ---
  let selectedStar = 0;
  let selectedCat = "Overall";
  let triggeredByBack = false;
  let userInteracted = false;
  let backGuardPushed = false;

  function canAutoPrompt(){
    try {
      if (localStorage.getItem(RATED_KEY) === "1") return false;
      const until = Number(localStorage.getItem(DISMISS_KEY) || 0);
      return until <= Date.now();
    } catch(e){ return false; }
  }
  function markDismissed(){
    try { localStorage.setItem(DISMISS_KEY, String(Date.now() + COOLDOWN_MS)); } catch(e){}
  }

  function openModal(fromBack){
    const modal = document.getElementById("wbhsRateModal");
    if (!modal) return;
    triggeredByBack = !!fromBack;
    document.getElementById("wbhsRateFormWrap").style.display = "";
    document.getElementById("wbhsRateDoneWrap").style.display = "none";
    document.getElementById("wbhsRateExitNowBtn").style.display = triggeredByBack ? "block" : "none";
    document.getElementById("wbhsRateSub").textContent = triggeredByBack
      ? "Before you go — how was your experience today? (No personal details collected.)"
      : "Takes 5 seconds — helps us improve WBHS info for everyone. (No personal details collected.)";
    modal.classList.add("is-open");
  }
  function closeModal(dismiss){
    const modal = document.getElementById("wbhsRateModal");
    if (modal) modal.classList.remove("is-open");
    if (dismiss) markDismissed();
  }
  window.wbhsOpenRateModal = function(){ openModal(false); };

  function paintStars(val){
    selectedStar = val;
    document.querySelectorAll("#wbhsRateModal .wbhs-rate-star").forEach(function(b){
      b.classList.toggle("is-active", Number(b.dataset.star) <= val);
    });
    const subBtn = document.getElementById("wbhsRateSubmitBtn");
    if (subBtn) subBtn.disabled = val < 1;
  }

  async function submitFeedback(){
    if (selectedStar < 1) return;
    const btn = document.getElementById("wbhsRateSubmitBtn");
    const comment = (document.getElementById("wbhsRateComment").value || "").trim().slice(0, 500);
    if (btn) { btn.disabled = true; btn.textContent = "Sending..."; }
    let bearer = SB_KEY, uid = null;
    try {
      const s = window.__atyLastSession;
      if (s && s.access_token) bearer = s.access_token;
      if (s && s.user && !s.user.is_anonymous && s.user.id) uid = s.user.id;
    } catch(e){}
    try {
      await fetch(SB_URL + "/rest/v1/wbhs_app_feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": SB_KEY,
          "Authorization": "Bearer " + bearer,
          "Prefer": "return=minimal"
        },
        body: JSON.stringify({
          rating: selectedStar,
          category: selectedCat,
          comment: comment || null,
          page_route: location.pathname || "/",
          user_id: uid
        })
      });
    } catch(e){}
    try { localStorage.setItem(RATED_KEY, "1"); } catch(e){}
    document.getElementById("wbhsRateFormWrap").style.display = "none";
    document.getElementById("wbhsRateDoneWrap").style.display = "";
    if (btn) { btn.disabled = false; btn.textContent = "Submit Rating"; }
  }

  function mountFooterButton(){
    window.wbhsOpenRateModal = openModal; return;
    const ft = document.querySelector("footer .wbhs-foot-left") || document.querySelector("footer .foot-tag") || document.querySelector("footer");
    if (!ft || document.getElementById("wbhsFooterRateBtn")) return;
    const b = document.createElement("button");
    b.type = "button";
    b.id = "wbhsFooterRateBtn";
    b.className = "wbhs-rate-trigger";
    b.innerHTML = "<span>★</span><span>Rate / Feedback</span>";
    b.addEventListener("click", function(){ openModal(false); });
    ft.appendChild(b);
  }

  function isOnHome(){
    const p = location.pathname;
    const dp = document.body && document.body.dataset ? document.body.dataset.currentPage : "";
    return (!dp || dp === "home") && (p === "/" || p === "/index.html");
  }
  let meaningfulCount = 0;
  function readyForAutoPrompt(){
    return canAutoPrompt() && (Date.now() - SESSION_START_MS >= MIN_SESSION_MS) && meaningfulCount >= MIN_INTERACTIONS;
  }
  function pushExitGuard(){
    if (backGuardPushed || !readyForAutoPrompt() || !isOnHome()) return;
    try { history.pushState({ wbhsExitGuard: 1 }, "", location.href); backGuardPushed = true; } catch(e){}
  }
  function armGentleBackPrompt(){
    if (window.__wbhsRateGuardArmed) return;
    window.__wbhsRateGuardArmed = true;
    if (window.__wbhsV190OrigShowPage === undefined && typeof window.showPage === "function") {
      window.__wbhsV190OrigShowPage = window.showPage;
      window.showPage = function(pg){
        if (pg && pg !== "home") { meaningfulCount++; window.__wbhsExitGuardSuppressedUntil = Date.now() + 1000; }
        else { setTimeout(function(){ if (userInteracted) pushExitGuard(); }, 250); }
        return window.__wbhsV190OrigShowPage.apply(this, arguments);
      };
    }
    const onInteract = function(ev){
      userInteracted = true;
      if (ev && ev.type === "click" && ev.target && ev.target.closest && ev.target.closest("button, a, .wbhs-hosp-card, .wbhs-dept-card, .wbhs-doc-card, .wbhs-nhm-dept-chip")) {
        meaningfulCount++;
      }
      pushExitGuard();
    };
    document.addEventListener("click", onInteract, { passive: true });
    window.addEventListener("popstate", function(){
      backGuardPushed = false;
      if (Date.now() < (window.__wbhsExitGuardSuppressedUntil || 0)) return;
      if (!isOnHome() || !readyForAutoPrompt()) return;
      if (document.querySelector(".wbhs-gr-drawer.open, #wbhsAtyDrawer.open, .wbhs-ord-modal.open, #wbhsSosModal.open, #wbhsInshortsFullModal.open, #wbhsAuthModal.open, #wbhsDocRuleModal.open, #wbhsNewHospModal.open, #wbhsNewDocModal.open")) return;
      openModal(true);
    });
  }

  document.addEventListener("DOMContentLoaded", function(){
    wireToastClickable();
    mountFooterButton();
    const modal = document.getElementById("wbhsRateModal");
    if (!modal) return;
    modal.addEventListener("click", function(e){ if (e.target === modal) closeModal(true); });
    document.getElementById("wbhsRateCloseBtn").addEventListener("click", function(){ closeModal(true); });
    document.getElementById("wbhsRateLaterBtn").addEventListener("click", function(){ closeModal(true); });
    document.getElementById("wbhsRateDoneBtn").addEventListener("click", function(){ closeModal(false); });
    document.getElementById("wbhsRateExitNowBtn").addEventListener("click", function(){
      closeModal(true);
      history.back();
    });
    document.getElementById("wbhsRateSubmitBtn").addEventListener("click", submitFeedback);
    modal.querySelectorAll(".wbhs-rate-star").forEach(function(b){
      b.addEventListener("click", function(){ paintStars(Number(b.dataset.star)); });
    });
    modal.querySelectorAll(".wbhs-rate-cat").forEach(function(b){
      b.addEventListener("click", function(){
        selectedCat = b.dataset.cat || "Overall";
        modal.querySelectorAll(".wbhs-rate-cat").forEach(function(x){ x.classList.toggle("is-active", x === b); });
      });
    });
    armGentleBackPrompt();
  });
})();

;
/* id="wbhs-v143-9-footer-links-js" */

(function(){
  "use strict";
  document.addEventListener("DOMContentLoaded", function(){
    const wrap = document.querySelector("footer .wrap") || document.querySelector("footer"); const copy = document.querySelector("footer .copyright"); const ft = wrap;
    if (!ft || document.getElementById("wbhsFootQuickLinks")) return;
    const nav = document.createElement("nav");
    nav.id = "wbhsFootQuickLinks";
    nav.className = "wbhs-foot-quicklinks";
    nav.setAttribute("aria-label", "Quick links");
    nav.innerHTML = [
      '<a href="/wbhs-about/" onclick="if(typeof showPage===\'function\'){showPage(\'about\');return false;}">About Us</a>',
      '<a href="/wbhs-faq/" onclick="if(typeof showPage===\'function\'){showPage(\'faq\');return false;}">FAQ</a>',
      '<a href="/wbhs-support/" onclick="if(typeof showPage===\'function\'){showPage(\'support\');return false;}">Help &amp; Support</a>',
      '<a href="/wbhs-contact/" onclick="if(typeof showPage===\'function\'){showPage(\'contact\');return false;}">Contact Us</a>',
      '<a href="/privacy.html">Privacy</a>',
      '<a href="/terms.html">Terms</a>'
    ].join("");
    const rateBtn = document.getElementById("wbhsFooterRateBtn");
    if (rateBtn && rateBtn.parentElement === ft) {
      ft.insertBefore(nav, rateBtn);
    } else {
      if (copy && copy.parentNode === wrap) wrap.insertBefore(nav, copy); else wrap.appendChild(nav);
    }
  });
})();

;
/* id="wbhsFaqEngineV147" */

(function(){
  var SB_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  var SB_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  var CACHE_KEY = "wbhs_faqs_cache_v145";
  var CACHE_TTL_MS = 5 * 60 * 1000;

  var activeCat = 'all';
  var faqItems = [];
  var loading = false;
  var loadError = '';
  var loadedOnce = false;

  function getAppLang(){
    try {
      if (window.language === 'bn' || window.language === 'en') return window.language;
      var saved = localStorage.getItem('wbhs_ui_lang_v1') || localStorage.getItem('wbhs_global_lang') || localStorage.getItem('wbhs_lang') || '';
      if (String(saved).toLowerCase().indexOf('bn') === 0 || String(saved).indexOf('বা') >= 0) return 'bn';
      var dl = (document.documentElement.lang || '').toLowerCase();
      if (dl.indexOf('bn') === 0) return 'bn';
    } catch (e) {}
    return 'en';
  }

  function esc(s){
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function readCache(){
    try {
      var raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.rows) || !parsed.ts) return null;
      if (Date.now() - parsed.ts > CACHE_TTL_MS) return null;
      return parsed.rows;
    } catch (e) { return null; }
  }

  function writeCache(rows){
    try { sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), rows: rows })); } catch (e) {}
  }

  function loadFaqs(force){
    if (loading) return;
    if (!force && loadedOnce) { window.wbhsRenderFaq(); return; }
    if (!force) {
      var cached = readCache();
      if (cached) {
        faqItems = cached;
        loadedOnce = true;
        window.wbhsRenderFaq();
        return;
      }
    }
    loading = true;
    loadError = '';
    window.wbhsRenderFaq();
    var url = SB_URL + "/rest/v1/wbhs_faqs?select=id,category,memo_ref,question_en,question_bn,answer_en,answer_bn,example_en,example_bn,sort_order&is_published=eq.true&order=sort_order.asc,created_at.asc";
    fetch(url, {
      method: "GET",
      headers: {
        "apikey": SB_KEY,
        "Authorization": "Bearer " + SB_KEY,
        "Accept": "application/json"
      }
    }).then(function(res){
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    }).then(function(rows){
      faqItems = Array.isArray(rows) ? rows : [];
      loadedOnce = true;
      loadError = '';
      writeCache(faqItems);
    }).catch(function(err){
      loadError = (err && err.message) ? err.message : 'Network error';
    }).finally(function(){
      loading = false;
      window.wbhsRenderFaq();
    });
  }

  window.wbhsReloadFaqs = function(){ loadFaqs(true); };

  window.wbhsFaqOpenCircular = function(memo){
    if (typeof showPage === 'function') showPage('orders');
    setTimeout(function(){
      var el = document.getElementById('orderSearch') || document.getElementById('ordersSearch') || document.querySelector('#ordersPage input[type="search"], #ordersPage input[type="text"]');
      if (el && memo) {
        el.value = memo;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }, 220);
  };

  window.wbhsFaqOpenForms = function(){
    if (typeof showPage === 'function') showPage('forms');
  };

  function detectLinks(item, lang){
    var text = (item.memo_ref || '') + ' ' + (item.question_en || '') + ' ' + (item.answer_en || '');
    var memoMatch = text.match(/\b(\d{1,5}-F(?:\([A-Z]+\)(?:WB)?)?)\b/i);
    var hasForm = /\b(Form\s*[A-Z]-?\d|Annexure-[IVXA-Z]+|\bC-?[1-7]\b)\b/i.test(text) || item.category === 'forms';
    var pills = '';
    if (memoMatch && memoMatch[1]) {
      var mm = memoMatch[1];
      var safeMm = mm.replace(/'/g, '');
      pills += '<button type="button" class="wbhs-faq-link-pill" onclick="window.wbhsFaqOpenCircular(\'' + safeMm + '\')">' +
        '<i class="fa-solid fa-file-arrow-down"></i> ' +
        (lang === 'bn' ? ('সার্কুলার দেখুন (' + esc(mm) + ') →') : ('Open Circular (' + esc(mm) + ') →')) +
        '</button>';
    }
    if (hasForm) {
      pills += '<button type="button" class="wbhs-faq-link-pill" onclick="window.wbhsFaqOpenForms()">' +
        '<i class="fa-solid fa-file-lines"></i> ' +
        (lang === 'bn' ? 'ফর্ম খুঁজুন →' : 'Open Form Finder →') +
        '</button>';
    }
    return pills ? ('<div class="wbhs-faq-links">' + pills + '</div>') : '';
  }

  function syncChrome(lang){
    var h = document.getElementById('wbhsFaqHeading');
    var sub = document.getElementById('wbhsFaqSub');
    var disc = document.getElementById('wbhsFaqDisclaimer');
    var s = document.getElementById('wbhsFaqSearch');
    var hint = document.getElementById('wbhsFaqHint');
    var cta = document.getElementById('wbhsFaqCtaText');
    var atyTxt = document.getElementById('wbhsAtyFaqChipTxt');
    var atyLbl = document.getElementById('wbhsAtyFaqChipLabel');

    if (lang === 'bn') {
      if (h) h.textContent = 'স্মার্ট FAQ';
      if (sub) sub.textContent = 'ক্যাশলেস, OPD, ফর্ম, ডায়ালিসিস, AIIMS ও সময়সীমা—সার্কুলার ও ফর্ম লিংকসহ সহজ গাইড।';
      if (disc) disc.innerHTML = '<strong>দ্রষ্টব্য:</strong> My Health Mentor একটি স্বাধীন তথ্যভিত্তিক প্ল্যাটফর্ম—পশ্চিমবঙ্গ সরকারের অফিসিয়াল পরিষেবা নয়। উদাহরণগুলি <em>কাল্পনিক</em> এবং সরকারি অর্থ দপ্তরের প্রকাশিত নির্দেশিকা অনুসরণে লেখা; ক্লেম জমার আগে অবশ্যই অফিসিয়াল পোর্টাল বা DDO/PSA-র সঙ্গে যাচাই করে নেবেন।';
      if (s) s.placeholder = 'স্মার্ট FAQ খুঁজুন (যেমন ডায়ালিসিস, 70-F, C7, AIIMS)...';
      if (hint) hint.textContent = 'উত্তর দেখতে প্রশ্নে ট্যাপ করুন';
      if (cta) cta.textContent = 'নির্দিষ্ট কোনো সার্কুলার বা ফর্ম নিয়ে প্রশ্ন আছে?';
      if (atyTxt) atyTxt.innerHTML = '<i class="fa-regular fa-lightbulb" style="color:#6d28d9;margin-right:5px"></i>সহজ নিয়ম ও উদাহরণ খুঁজছেন?';
      if (atyLbl) atyLbl.textContent = 'স্মার্ট FAQ →';
    } else {
      if (h) h.textContent = 'Smart FAQ';
      if (sub) sub.textContent = 'Verified Q&A covering cashless, OPD, forms, dialysis, AIIMS & deadlines with Circular and Form links.';
      if (disc) disc.innerHTML = '<strong>Note:</strong> My Health Mentor is an independent informational tool—not an official Government of West Bengal service. Examples are <em>illustrative/fictional</em> based on public Finance Department orders; always verify current rules on the official portal or with your DDO/PSA before submitting claims.';
      if (s) s.placeholder = 'Search Smart FAQ by keyword or memo (e.g. dialysis, 70-F, C7, AIIMS)...';
      if (hint) hint.textContent = 'Tap a question to expand';
      if (cta) cta.textContent = 'Need help with a specific Circular or Form?';
      if (atyTxt) atyTxt.innerHTML = '<i class="fa-regular fa-lightbulb" style="color:#6d28d9;margin-right:5px"></i>Quick rules &amp; examples?';
      if (atyLbl) atyLbl.textContent = 'Smart FAQ →';
    }
    var chips = document.querySelectorAll('#wbhsFaqChips .wbhs-faq-chip');
    for (var i = 0; i < chips.length; i++) {
      var c = chips[i];
      c.textContent = lang === 'bn' ? (c.getAttribute('data-bn') || c.textContent) : (c.getAttribute('data-en') || c.textContent);
      c.classList.toggle('active', c.getAttribute('data-faq-cat') === activeCat);
    }
  }

  window.wbhsOnFaqSearchInput = function(){
    var s = document.getElementById('wbhsFaqSearch');
    var clr = document.getElementById('wbhsFaqClearBtn');
    if (clr) clr.classList.toggle('show', !!(s && s.value.trim()));
    window.wbhsRenderFaq();
  };
  window.wbhsClearFaqSearch = function(){
    var s = document.getElementById('wbhsFaqSearch');
    if (s) { s.value = ''; s.focus(); }
    window.wbhsOnFaqSearchInput();
  };

  window.wbhsRenderFaq = function(){
    var lang = getAppLang();
    syncChrome(lang);
    var list = document.getElementById('wbhsFaqList');
    if (!list) return;
    var countEl = document.getElementById('wbhsFaqCount');
    if (loading) {
      if (countEl) countEl.textContent = lang === 'bn' ? 'লোড হচ্ছে...' : 'Loading...';
      list.innerHTML = '<div class="wbhs-faq-empty">' + (lang === 'bn' ? 'সর্বশেষ স্মার্ট FAQ লোড হচ্ছে...' : 'Loading Smart FAQs...') + '</div>';
      return;
    }
    if (loadError) {
      if (countEl) countEl.textContent = '';
      list.innerHTML = '<div class="wbhs-faq-empty">' +
        (lang === 'bn' ? 'FAQ এখন লোড করা যায়নি। পুনরায় চেষ্টা করুন।' : 'Could not load Smart FAQs right now. Please try again.') +
        '<div style="margin-top:10px"><button type="button" onclick="window.wbhsReloadFaqs()" style="border:none;background:#6d28d9;color:#fff;font-weight:800;font-size:12.5px;padding:8px 16px;border-radius:999px;cursor:pointer">' +
        (lang === 'bn' ? 'আবার চেষ্টা করুন' : 'Retry') + '</button></div></div>';
      return;
    }
    var qEl = document.getElementById('wbhsFaqSearch');
    var q = (qEl ? qEl.value : '').trim().toLowerCase();
    var filtered = [];
    for (var i = 0; i < faqItems.length; i++) {
      var it = faqItems[i];
      if (activeCat !== 'all' && it.category !== activeCat) continue;
      if (q) {
        var hay = ((it.question_en || '') + ' ' + (it.question_bn || '') + ' ' + (it.answer_en || '') + ' ' + (it.answer_bn || '') + ' ' + (it.memo_ref || '') + ' ' + (it.example_en || '') + ' ' + (it.example_bn || '')).toLowerCase();
        if (hay.indexOf(q) === -1) continue;
      }
      filtered.push(it);
    }
    if (countEl) {
      countEl.textContent = lang === 'bn'
        ? (filtered.length + 'টি প্রশ্ন পাওয়া গেছে')
        : (filtered.length + ' question' + (filtered.length === 1 ? '' : 's'));
    }
    if (!filtered.length) {
      list.innerHTML = '<div class="wbhs-faq-empty">' + (lang === 'bn' ? 'কোনো মিল পাওয়া যায়নি। অন্য শব্দ দিয়ে খুঁজে দেখুন।' : 'No matching questions found. Try another keyword or memo number.') + '</div>';
      return;
    }
    var out = '';
    for (var j = 0; j < filtered.length; j++) {
      var f = filtered[j];
      var qq = lang === 'bn' ? (f.question_bn || f.question_en) : (f.question_en || f.question_bn);
      var aa = lang === 'bn' ? (f.answer_bn || f.answer_en) : (f.answer_en || f.answer_bn);
      var ex = lang === 'bn' ? (f.example_bn || '') : (f.example_en || '');
      out += '<details class="wbhs-faq-item"' + (j === 0 && !q ? ' open' : '') + '>';
      out += '<summary><span>' + esc(qq) + '</span><span class="wbhs-faq-caret" aria-hidden="true">▾</span></summary>';
      out += '<div class="wbhs-faq-ans">';
      if (f.memo_ref) out += '<span class="wbhs-faq-memo">' + esc(f.memo_ref) + '</span><br>';
      out += '<div>' + esc(aa) + '</div>';
      if (ex) out += '<div class="wbhs-faq-example">' + esc(ex) + '</div>';
      out += detectLinks(f, lang);
      out += '</div></details>';
    }
    list.innerHTML = out;
  };

  function bindChipsAndLang(){
    var wrap = document.getElementById('wbhsFaqChips');
    if (wrap && wrap.dataset.bound !== '1') {
      wrap.dataset.bound = '1';
      wrap.addEventListener('click', function(ev){
        var btn = ev.target && ev.target.closest ? ev.target.closest('.wbhs-faq-chip') : null;
        if (!btn) return;
        activeCat = btn.getAttribute('data-faq-cat') || 'all';
        window.wbhsRenderFaq();
      });
    }
    // Sync automatically whenever user clicks master E/বা language toggle
    document.addEventListener('click', function(ev){
      if (ev.target && ev.target.closest && ev.target.closest('[data-glang]')) {
        setTimeout(function(){ window.wbhsRenderFaq(); }, 60);
      }
    });
    window.addEventListener('storage', function(ev){
      if (ev && (ev.key === 'wbhs_ui_lang_v1' || ev.key === 'wbhs_global_lang' || ev.key === 'wbhs_lang')) {
        window.wbhsRenderFaq();
      }
    });
  }

  function init(){
    bindChipsAndLang();
    loadFaqs(false);
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

;
/* id="wbhsModalScrollLockV153" */

(function(){
  function syncLock(){
    var m = document.getElementById('wbhsPrivacyModal');
    var open = !!(m && m.classList.contains('open'));
    document.documentElement.classList.toggle('wbhs-modal-lock', open);
    document.body.classList.toggle('wbhs-modal-lock', open);
  }
  function attach(){
    var m = document.getElementById('wbhsPrivacyModal');
    if (!m) return;
    new MutationObserver(syncLock).observe(m, { attributes: true, attributeFilter: ['class'] });
    syncLock();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', attach);
  else attach();
  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') {
      var m = document.getElementById('wbhsPrivacyModal');
      if (m && m.classList.contains('open')) m.classList.remove('open');
    }
  });
})();

;
/* id="wbhsV157Fixes" */

(function(){
  // 1. Universal Clear All Filter Fix (Doctors, Hospitals, Departments, Rates)
  var _origClear = window.wbhsClearFilterSheet;
  window.wbhsClearFilterSheet = function(){
    var ctx = String(window.__wbhsPpContext || "");
    if (!ctx) {
      var act = document.querySelector(".page.active");
      if (act) {
        if (act.id === "doctorsPage") ctx = "doctors";
        else if (act.id === "hospitalsPage") ctx = "hospitals";
        else if (act.id === "departmentsPage") ctx = "departments";
        else if (act.id === "ratesPage") ctx = "rates";
      }
    }
    try {
      if (window.__wbhsSortState) {
        window.__wbhsSortState.hospitals = "default";
        window.__wbhsSortState.doctors = "default";
      }
      window.__wbhsOutOfWbActive = false;
      window.__wbhsHospQuickTag = "";
      window.__wbhsPendingDoctorHcoCode = "";
    } catch (e) {}

    if (ctx === "doctors") {
      ["doctorQuery", "doctorDepartmentFilter", "doctorHospitalFilter", "doctorDistrictFilter"].forEach(function(id){
        var el = document.getElementById(id);
        if (el) el.value = "";
      });
      var dStrip = document.getElementById("wbhsDocChipStrip");
      if (dStrip) {
        dStrip.querySelectorAll(".wbhs-pp-chip").forEach(function(c){ c.classList.remove("active"); });
        var first = dStrip.querySelector(".wbhs-pp-chip");
        if (first) first.classList.add("active");
      }
      if (typeof window.wbhsSyncAllFilterBadges === "function") window.wbhsSyncAllFilterBadges();
      if (typeof window.filterDoctorRows === "function") {
        window.filterDoctorRows();
      } else if (typeof window.loadDoctors === "function") {
        window.loadDoctors();
      }
      if (typeof window.wbhsOpenFilterSheet === "function") window.wbhsOpenFilterSheet("doctors");
      return;
    }

    if (ctx === "hospitals") {
      if (typeof window.resetHospitalFilters === "function") {
        window.resetHospitalFilters();
      } else {
        ["hospitalQuery", "hospitalDistrictFilter", "hospitalTypeFilter", "hospitalDepartmentFilter"].forEach(function(id){
          var el = document.getElementById(id);
          if (el) el.value = "";
        });
        if (typeof window.setHospitalMode === "function") window.setHospitalMode("all");
        if (typeof window.filterHospitalResults === "function") window.filterHospitalResults();
      }
      var hStrip = document.getElementById("wbhsHospChipStrip");
      if (hStrip) {
        hStrip.querySelectorAll(".wbhs-pp-chip").forEach(function(c){ c.classList.remove("active"); });
        var hAll = hStrip.querySelector('[data-hchip="all"]') || hStrip.querySelector(".wbhs-pp-chip");
        if (hAll) hAll.classList.add("active");
      }
      if (typeof window.wbhsSyncAllFilterBadges === "function") window.wbhsSyncAllFilterBadges();
      if (typeof window.wbhsOpenFilterSheet === "function") window.wbhsOpenFilterSheet("hospitals");
      return;
    }

    if (typeof _origClear === "function") _origClear.apply(this, arguments);
    if (typeof window.wbhsSyncAllFilterBadges === "function") window.wbhsSyncAllFilterBadges();
  };

  // 2. Universal Background Scroll Lock for ALL Modals/Popups (v158)
  var MODAL_IDS = [
    "wbhsPrivacyModal",
    "wbhsSosModal",
    "wbhsRateModal",
    "wbhsNewHospModal",
    "wbhsNewDocModal",
    "wbhsCallPickerModal",
    "wbhsPhonePeFilterModal",
    "wbhsUpdatesFeedModal",
    "wbhsAuthModal",
    "wbhsSignOutConfirmModal",
    "wbhsGrShareModal",
    "wbhsOrderModal",
    "wbhsOrderReaderModal",
    "wbhsDocRuleModal",
    "wbhsHospitalModal",
    "wbhsCorrectionModal",
    "wbhsEstimatorInfoModal",
    "wbhsAnalyticsModal",
    "wbhsPushModal",
    "wbhsContentEditorModal",
    "wbhsInstalledModal",
    "wbhsPhotoSheetModal",
    "infoOverlay"
  ];
  var OPEN_MODAL_SEL = [
    ".wbhs-ord-modal.open",
    ".wbhs-modal-backdrop.open",
    ".wbhs-pp-modal.open",
    ".wbhs-auth-modal.open",
    ".wbhs-v99-modal-bg.open",
    ".wbhs-form-modal-bg.open",
    ".wbhs-modal.open",
    ".modal-backdrop.open",
    "#infoOverlay.open",
    "#wbhsNewDocModal.open",
    "#wbhsNewHospModal.open",
    "#wbhsOrderReaderModal.open",
    "#wbhsCallPickerModal.open",
    "#wbhsSosModal.open",
    "#wbhsRateModal.is-open",
    "#wbhsUpdatesFeedModal.open",
    "#wbhsGrShareModal.open"
  ].join(", ");
  function isAnyModalOpen(){
    for (var i = 0; i < MODAL_IDS.length; i++) {
      var el = document.getElementById(MODAL_IDS[i]);
      if (el && el.classList.contains("open")) return true;
    }
    return !!document.querySelector(OPEN_MODAL_SEL);
  }
  function syncAllModalLocks(){
    var anyOpen = isAnyModalOpen();
    document.documentElement.classList.toggle("wbhs-modal-lock", anyOpen);
    document.body.classList.toggle("wbhs-modal-lock", anyOpen);
    document.documentElement.style.overscrollBehavior = anyOpen ? "none" : "";
    document.body.style.overscrollBehavior = anyOpen ? "none" : "";
  }
  // Prevent background touch scroll on mobile while preserving inner vertical & horizontal scrolling
  document.addEventListener("touchmove", function(ev){
    if (!isAnyModalOpen()) return;
    var t = ev.target;
    if (!t || typeof t.closest !== "function") { ev.preventDefault(); return; }
    // Always allow horizontal carousels (e.g. Hospital modal department tiles)
    if (t.closest("#wbhsNhmDepts, .wbhs-nhm-dept-grid, .wbhs-svc-carousel, [data-wbhs-hscroll]")) return;
    var el = t;
    while (el && el !== document.body && el !== document.documentElement) {
      var st = window.getComputedStyle(el);
      var ox = st ? st.overflowX : "";
      var oy = st ? st.overflowY : "";
      if ((ox === "auto" || ox === "scroll") && el.scrollWidth > el.clientWidth + 2) return;
      if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 2) return;
      el = el.parentElement;
    }
    ev.preventDefault();
  }, { passive: false });
  function attachObservers(){
    var obs = new MutationObserver(syncAllModalLocks);
    obs.observe(document.body, { attributes: true, subtree: true, attributeFilter: ["class"] });
    syncAllModalLocks();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attachObservers);
  else attachObservers();
})();

;
/* id="wbhsV165FooterOrder" */

(function(){
  function reorderFooter(){
    var ft = document.querySelector("footer .foot-tag");
    var rate = document.getElementById("wbhsFooterRateBtn");
    var links = document.getElementById("wbhsFootQuickLinks");
    if (!ft || !rate || !links) return;
    if (rate.nextElementSibling !== links) {
      rate.insertAdjacentElement("afterend", links);
    }
    links.style.justifyContent = "center";
    links.style.textAlign = "center";
    links.style.width = "100%";
    links.style.marginTop = "10px";
    links.style.marginLeft = "auto";
    links.style.marginRight = "auto";
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function(){ setTimeout(reorderFooter, 150); setTimeout(reorderFooter, 600); });
  } else {
    setTimeout(reorderFooter, 150);
    setTimeout(reorderFooter, 600);
  }
})();

;
/* id="wbhs-v179-contrib-js" */

(function(){
  var __wbhsContribTab = "correction";
  function getSb(){
    try { return (typeof atySupabase !== "undefined" && atySupabase) ? atySupabase : (window.atySupabase || null); } catch(_) { return window.atySupabase || null; }
  }
  async function getRealSession(){
    var sb = getSb();
    if (!sb || !sb.auth) return null;
    try {
      var res = await sb.auth.getSession();
      var sess = res && res.data ? res.data.session : null;
      if (!sess || !sess.user || sess.user.is_anonymous) return null;
      return sess;
    } catch(_) { return null; }
  }
  function requireLogin(){
    try { sessionStorage.setItem("wbhs_post_login_redirect", "/wbhs-profile/#contributions"); } catch(_) {}
    if (typeof window.wbhsOpenAuthModal === "function") {
      window.wbhsOpenAuthModal("signin");
    } else if (typeof window.openAuthModal === "function") {
      window.openAuthModal("Please Sign In to submit a contribution.");
    } else {
      window.location.href = "/wbhs-profile/#contributions";
    }
  }
  window.wbhsGoToAddContribution = async function(ev){
    if (ev && ev.preventDefault) ev.preventDefault();
    ["wbhsCloseCorrectionModal", "wbhsCloseDocModal", "wbhsCloseHospModal", "wbhsCloseHospitalModal", "wbhsCloseOrderModal", "wbhsCloseUpdatesFeedModal", "wbhsCloseFilterSheet", "wbhsCloseAtyDrawer"].forEach(function(fn){
      if (typeof window[fn] === "function") {
        try {
          window.__wbhsSkipNextPopBack = true;
          window[fn]();
        } catch(_) {}
      }
    });
    window.__wbhsSkipNextPopBack = false;
    document.querySelectorAll(".wbhs-ord-modal.open, .wbhs-modal-backdrop.open, .wbhs-pp-modal.open, .wbhs-auth-modal.open, .wbhs-v99-modal-bg.open, .wbhs-form-modal-bg.open, .wbhs-modal.open, .modal-backdrop.open, .is-open").forEach(function(m){
      m.classList.remove("open", "is-open");
      if (m.id === "wbhsNewDocModal" || m.id === "wbhsNewHospModal" || m.id === "wbhsCorrectionModal" || m.id === "wbhsHospitalModal") {
        m.style.display = "";
      }
    });
    ["wbhsCorrectionModal", "wbhsNewDocModal", "wbhsNewHospModal", "wbhsHospitalModal", "wbhsDocRuleModal", "wbhsHospRuleModal", "wbhsCallPickerModal", "wbhsPhonePeFilterModal", "wbhsAtyGrDrawer", "infoOverlay"].forEach(function(id){
      var m = document.getElementById(id);
      if (m) { m.classList.remove("open", "is-open"); m.style.display = ""; }
    });
    try {
      document.documentElement.classList.remove("wbhs-modal-open", "wbhs-swipe-lock", "wbhs-modal-lock", "wbhs-sheet-lock");
      document.body.classList.remove("wbhs-modal-open", "wbhs-swipe-lock", "wbhs-modal-lock", "wbhs-sheet-lock");
      document.documentElement.style.overscrollBehavior = "";
      document.body.style.overscrollBehavior = "";
      document.documentElement.style.overflow = "";
      document.body.style.overflow = "";
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.width = "";
    } catch(_) {}
    var cached = window.__atyLastSession;
    var hasCachedReal = !!(cached && cached.user && !cached.user.is_anonymous);
    var sess = hasCachedReal ? cached : (cached === null ? null : await getRealSession());
    if (!sess) { requireLogin(); return false; }
    if (typeof window.showPage === "function" && document.getElementById("profilePage")) {
      window.showPage("profile");
      setTimeout(function(){
        var btn = document.getElementById("wbhsProfContribTabBtn");
        if (btn && typeof window.wbhsSwitchProfTab === "function") {
          window.wbhsSwitchProfTab("contributions", btn);
        }
        var el = document.getElementById("contributions");
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" }); else window.scrollTo(0, 0);
      }, 60);
    } else if (location.pathname.indexOf("/wbhs-profile") !== -1) {
      var btn2 = document.getElementById("wbhsProfContribTabBtn");
      if (btn2 && typeof window.wbhsSwitchProfTab === "function") {
        window.wbhsSwitchProfTab("contributions", btn2);
      }
      var el2 = document.getElementById("contributions");
      if (el2) el2.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.location.href = "/wbhs-profile/#contributions";
    }
    return false;
  };
  window.wbhsSwitchContribTab = function(tab){
    __wbhsContribTab = (tab === "add") ? "add" : "correction";
    var tc = document.getElementById("wbhsContribTabCorr");
    var ta = document.getElementById("wbhsContribTabAdd");
    tc && tc.classList.toggle("active", __wbhsContribTab === "correction");
    ta && ta.classList.toggle("active", __wbhsContribTab === "add");
    var sel = document.getElementById("wbhsContribType");
    if (!sel) return;
    if (__wbhsContribTab === "add") {
      sel.innerHTML =
        '<option value="add_new_doctor">Add New Doctor</option>' +
        '<option value="add_doctor_to_hospital">Add Doctor to Hospital</option>' +
        '<option value="add_new_hospital">Add New Hospital</option>';
    } else {
      sel.innerHTML =
        '<option value="edit_hospital">Edit Hospital Info</option>' +
        '<option value="edit_doctor">Edit Doctor Info</option>' +
        '<option value="update_opd_schedule">Update OPD Schedule</option>' +
        '<option value="remove_doctor_from_hospital">Remove Doctor from Hospital</option>';
    }
    window.wbhsSyncContribFields();
  };
  window.wbhsSyncContribFields = function(){
    var sel = document.getElementById("wbhsContribType");
    var v = sel ? sel.value : "";
    var isHospOnly = (v === "add_new_hospital" || v === "edit_hospital");
    var isAddNew = (v === "add_new_hospital" || v === "add_new_doctor");
    var docW = document.getElementById("wbhsContribDoctorWrap");
    var deptW = document.getElementById("wbhsContribDeptWrap");
    var opdW = document.getElementById("wbhsContribOpdWrap");
    var tgtW = document.getElementById("wbhsContribTargetWrap");
    if (docW) docW.style.display = isHospOnly ? "none" : "flex";
    if (deptW) deptW.style.display = isHospOnly ? "none" : "flex";
    if (opdW) opdW.style.display = isHospOnly ? "none" : "flex";
    if (tgtW) tgtW.style.display = isAddNew ? "none" : "flex";
    window.wbhsToggleOtherDept();
  };
  window.wbhsToggleOtherDept = function(){
    var d = document.getElementById("wbhsContribDept");
    var ow = document.getElementById("wbhsContribDeptOtherWrap");
    if (!ow) return;
    ow.style.display = (d && d.value === "Other") ? "flex" : "none";
  };
  window.wbhsOnOpenContribTab = function(){
    try { if (history && history.replaceState) history.replaceState(null, "", "#contributions"); } catch(_) {}
    var sel = document.getElementById("wbhsContribType");
    if (sel && !sel.options.length) window.wbhsSwitchContribTab("correction");
    window.wbhsLoadMyContributions();
  };
  window.wbhsSubmitContribution = async function(ev){
    ev.preventDefault();
    var msg = document.getElementById("wbhsContribStatusMsg");
    var btn = document.getElementById("wbhsContribSubmitBtn");
    var sess = await getRealSession();
    if (!sess) { requireLogin(); return; }
    var sb = getSb();
    var cType = (document.getElementById("wbhsContribType") || {}).value || "edit_hospital";
    var entityType = (cType.indexOf("doctor") !== -1 || cType === "update_opd_schedule") ? "doctor" : "hospital";
    var deptSel = (document.getElementById("wbhsContribDept") || {}).value || "";
    var deptOther = ((document.getElementById("wbhsContribDeptOther") || {}).value || "").trim();
    var finalDept = (deptSel === "Other") ? deptOther : deptSel;
    var payload = {
      hospital_name: ((document.getElementById("wbhsContribHospitalName") || {}).value || "").trim(),
      doctor_name: ((document.getElementById("wbhsContribDoctorName") || {}).value || "").trim(),
      department: finalDept,
      department_is_custom: (deptSel === "Other"),
      opd_schedule: ((document.getElementById("wbhsContribOpd") || {}).value || "").trim(),
      details: ((document.getElementById("wbhsContribDetails") || {}).value || "").trim()
    };
    var row = {
      user_id: sess.user.id,
      entity_type: entityType,
      contribution_type: cType,
      target_record_id: ((document.getElementById("wbhsContribTarget") || {}).value || "").trim() || null,
      proposed_data: payload,
      source_type: "Public review",
      evidence_url: ((document.getElementById("wbhsContribEvidenceUrl") || {}).value || "").trim() || null,
      evidence_note: ((document.getElementById("wbhsContribEvidenceNote") || {}).value || "").trim() || null,
      status: "pending"
    };
    if (btn) btn.disabled = true;
    if (msg) { msg.style.color = "#475569"; msg.textContent = "Submitting…"; }
    try {
      var res = await sb.from("public_data_contributions").insert(row);
      if (res && res.error) throw res.error;
      if (msg) { msg.style.color = "#166534"; msg.textContent = "Submitted! Status: Pending Admin Review."; }
      var form = document.getElementById("wbhsContribForm");
      if (form) form.reset();
      window.wbhsSwitchContribTab(__wbhsContribTab);
      window.wbhsLoadMyContributions();
    } catch (e) {
      if (msg) { msg.style.color = "#991b1b"; msg.textContent = "Could not submit: " + (e && e.message ? e.message : String(e)); }
    } finally {
      if (btn) btn.disabled = false;
    }
  };
  function escHtml(s){
    return String(s || "").replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]; });
  }
  var TYPE_LABELS = {
    add_new_hospital: "Add New Hospital",
    edit_hospital: "Edit Hospital",
    add_new_doctor: "Add New Doctor",
    edit_doctor: "Edit Doctor",
    add_doctor_to_hospital: "Add Doctor to Hospital",
    remove_doctor_from_hospital: "Remove Doctor from Hospital",
    update_opd_schedule: "Update OPD Schedule"
  };
  window.wbhsLoadMyContributions = async function(){
    var listEl = document.getElementById("wbhsMyContribList");
    var statEl = document.getElementById("wbhsMyContribStatus");
    if (!listEl) return;
    var sess = await getRealSession();
    if (!sess) {
      if (statEl) statEl.textContent = "Sign in to view your submitted contributions.";
      listEl.innerHTML = "";
      return;
    }
    var sb = getSb();
    if (statEl) statEl.textContent = "Loading…";
    try {
      var res = await sb
        .from("public_data_contributions")
        .select("id,entity_type,contribution_type,target_record_id,proposed_data,source_type,status,admin_note,submitted_at")
        .eq("user_id", sess.user.id)
        .order("submitted_at", { ascending: false })
        .limit(30);
      if (res && res.error) throw res.error;
      var rows = (res && res.data) ? res.data : [];
      if (!rows.length) {
        if (statEl) statEl.textContent = "No contributions submitted yet.";
        listEl.innerHTML = "";
        return;
      }
      if (statEl) statEl.textContent = rows.length + " contribution(s)";
      listEl.innerHTML = rows.map(function(r){
        var pd = r.proposed_data || {};
        var name = pd.doctor_name || pd.hospital_name || r.target_record_id || r.entity_type;
        var st = String(r.status || "pending");
        var stLabel = st.replace(/_/g, " ");
        var dt = r.submitted_at ? new Date(r.submitted_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "";
        var noteHtml = r.admin_note ? ('<div class="wbhs-contrib-admin-note"><strong>Admin Note:</strong> ' + escHtml(r.admin_note) + '</div>') : "";
        return '<div class="wbhs-contrib-item">' +
          '<div class="wbhs-contrib-item-top"><strong>' + escHtml(TYPE_LABELS[r.contribution_type] || r.contribution_type) + '</strong>' +
          '<span class="wbhs-contrib-badge ' + escHtml(st) + '">' + escHtml(stLabel) + '</span></div>' +
          '<div>' + escHtml(name) + (pd.department ? (" · " + escHtml(pd.department)) : "") + '</div>' +
          '<div class="wbhs-contrib-meta">Source: ' + escHtml(r.source_type || "Public review") + (dt ? (" · " + escHtml(dt)) : "") + '</div>' +
          noteHtml +
        '</div>';
      }).join("");
    } catch (e) {
      if (statEl) statEl.textContent = "Unable to load contributions right now.";
    }
  };
  document.addEventListener("DOMContentLoaded", function(){
    if (document.getElementById("wbhsContribType")) {
      window.wbhsSwitchContribTab("correction");
    }
    var wantContrib = (location.hash === "#contributions");
    try {
      if (sessionStorage.getItem("wbhs_post_login_redirect")) wantContrib = true;
    } catch(_) {}
    if (wantContrib && document.getElementById("wbhsProfContribTabBtn")) {
      setTimeout(function(){
        getRealSession().then(function(sess){
          if (sess) {
            try { sessionStorage.removeItem("wbhs_post_login_redirect"); } catch(_) {}
            var btn = document.getElementById("wbhsProfContribTabBtn");
            if (btn && typeof window.wbhsSwitchProfTab === "function") {
              window.wbhsSwitchProfTab("contributions", btn);
            }
          }
        });
      }, 650);
    }
  });
})();

