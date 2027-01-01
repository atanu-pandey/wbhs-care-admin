/* WBHS Care v201 — Hospital Rule Modal (EN+BN) & Hybrid Doctor Likes (Guest localStorage + Auth Supabase) */
(function () {
  "use strict";

  const SB_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const SB_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const GUEST_DOC_KEY = "wbhs_saved_doctors_v1";
  const MERGE_DONE_PREFIX = "wbhs_doc_likes_merged_v1_";

  let hospRuleLang = (function () {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn") ? "bn" : "en";
    } catch (_) {
      return "en";
    }
  })();

  let currentDocId = "";
  let currentDocName = "";
  let cachedUserLikes = new Set();
  let cachedUserId = "";
  let authListenerBound = false;

  /* ------------------------------------------------------------------
   * 1. Dedicated Hospital Rules & Cashless Modal (#wbhsHospRuleModal)
   * ------------------------------------------------------------------ */
  function renderHospRuleModal() {
    const bn = hospRuleLang === "bn";
    const badge = document.getElementById("wbhsHospRuleBadge");
    const title = document.getElementById("wbhsHospRuleTitle");
    const body = document.getElementById("wbhsHospRuleBody");
    const btn = document.getElementById("wbhsHospRuleAcceptBtn");
    const enB = document.getElementById("wbhsHospRuleEnBtn");
    const bnB = document.getElementById("wbhsHospRuleBnBtn");

    if (enB) enB.classList.toggle("active", !bn);
    if (bnB) bnB.classList.toggle("active", bn);
    if (badge) {
      badge.innerHTML =
        '<i class="fa-solid fa-hospital"></i> ' +
        (bn ? "হাসপাতাল নিয়মাবলী" : "Hospital Rules");
    }
    if (title) {
      title.textContent = bn
        ? "হাসপাতালের ক্লাস, টিয়ার ও ক্যাশলেস নিয়ম"
        : "Hospital Class, Tier & Cashless Rules";
    }
    // Hospital Rules button removed per user request (swipe down to close)
    if (!body) return;

    if (bn) {
      body.innerHTML = `
        <div class="wbhs-hr-card">
          <strong>১. হাসপাতালের ক্লাস ও প্রযোজ্য রেট (70-F(MED)WB)</strong>
          <p><b>Class-1:</b> অনুমোদিত WBHS রেটের <b>১০০%</b> · <b>Class-2:</b> <b>৮০%</b> · <b>Class-3:</b> <b>৬০%</b>। সরকারি / রেফারেল / স্পেশাল ক্লাস হাসপাতাল অর্থ দপ্তরের প্রযোজ্য নির্দেশিকা অনুযায়ী।</p>
        </div>
        <div class="wbhs-hr-card">
          <strong>২. শহরের টিয়ার (City Tier X / Y / Z)</strong>
          <p><b>Tier-I (X):</b> কলকাতা, হাওড়া, সল্টলেক, নিউটাউন, ব্যারাকপুর, আসানসোল, দুর্গাপুর, শিলিগুড়ি (১০০%) · <b>Tier-II (Y):</b> জেলা সদর ও বড় পৌরসভা (৯০%) · <b>Tier-III (Z):</b> অন্যান্য এলাকা (৮০%)।</p>
        </div>
        <div class="wbhs-hr-card">
          <strong>৩. ক্যাশলেস সীমা — 81-F(MED)WB</strong>
          <p>81-F(MED)WB (তারিখ ১৭.০৯.২০২৬) অনুযায়ী ০১.১০.২০২৬ বা তার পরে ভর্তি হওয়া রোগীদের জন্য পশ্চিমবঙ্গের WBHS এম্প্যানেল্ড বেসরকারি হাসপাতালে প্রতিবার ভর্তিতে ক্যাশলেস সুবিধা ₹৫,০০,০০০ পর্যন্ত (আগের ভর্তির ক্ষেত্রে ₹২,০০,০০০)। ক্যাশলেস সীমার অতিরিক্ত অনুমোদিত খরচ প্রযোজ্য WBHS বিধি ও অনুমোদিত হার সাপেক্ষে রিইম্বার্সমেন্টের মাধ্যমে দাবি করা যেতে পারে।</p>
        </div>
        <div class="wbhs-hr-card">
          <strong>৪. ভর্তির আগে নিশ্চিত করুন</strong>
          <p>ভর্তির আগে হাসপাতালের রিসেপশন বা WBHS ডেস্কে বর্তমান এমপ্যানেলমেন্ট স্ট্যাটাস, ক্যাশলেস সুবিধা এবং নির্দিষ্ট ডিপার্টমেন্টের অনুমোদন যাচাই করে নিন।</p>
        </div>
      `;
    } else {
      body.innerHTML = `
        <div class="wbhs-hr-card">
          <strong>1. Hospital Class &amp; Applicable % (70-F(MED)WB)</strong>
          <p><b>Class-1:</b> <b>100%</b> of WBHS approved rate · <b>Class-2:</b> <b>80%</b> · <b>Class-3:</b> <b>60%</b>. Govt. / Referral / Class-1 Special hospitals apply as per Finance Dept. orders.</p>
        </div>
        <div class="wbhs-hr-card">
          <strong>2. City Tier Classification (X / Y / Z)</strong>
          <p><b>Tier-I (X):</b> Kolkata, Howrah, Salt Lake, New Town, Barrackpore, Asansol, Durgapur, Siliguri (100%) · <b>Tier-II (Y):</b> District HQs &amp; major municipalities (90%) · <b>Tier-III (Z):</b> Other areas (80%).</p>
        </div>
        <div class="wbhs-hr-card">
          <strong>3. Cashless Limit — Memo 81-F(MED)WB</strong>
          <p>Per Memo 81-F(MED)WB (dated 17.09.2026), cashless treatment at WBHS empanelled private hospitals within West Bengal is available up to ₹5,00,000 per hospitalisation for admissions on or after 01.10.2026 (earlier admissions: ₹2,00,000). Any balance above the cashless ceiling may be claimed via Reimbursement subject to WBHS admissibility rules and approved rates.</p>
        </div>
        <div class="wbhs-hr-card">
          <strong>4. Confirm Before Admission</strong>
          <p>Always verify current WBHS empanelment status, cashless desk availability, and room entitlement with the hospital reception before admission.</p>
        </div>
      `;
    }
  }

  window.wbhsSetHospRuleLang = function (lang) {
    hospRuleLang = lang === "bn" ? "bn" : "en";
    renderHospRuleModal();
  };

  window.wbhsOpenHospRulesModal = function () {
    renderHospRuleModal();
    const m = document.getElementById("wbhsHospRuleModal");
    if (m) m.classList.add("open");
  };

  window.wbhsCloseHospRulesModal = function () {
    const m = document.getElementById("wbhsHospRuleModal");
    if (m) m.classList.remove("open");
  };

  /* ------------------------------------------------------------------
   * 2. Hybrid Doctor Likes (Guest localStorage + Auth Supabase)
   * ------------------------------------------------------------------ */
  function readGuestLikes() {
    try {
      const arr = JSON.parse(localStorage.getItem(GUEST_DOC_KEY) || "[]");
      return Array.isArray(arr) ? arr.map(String).filter(Boolean) : [];
    } catch (_) {
      return [];
    }
  }

  function writeGuestLikes(arr) {
    try {
      localStorage.setItem(GUEST_DOC_KEY, JSON.stringify([...new Set(arr.map(String).filter(Boolean))]));
    } catch (_) {}
  }

  function showToast(msg) {
    if (typeof window.wbhsShowToast === "function") {
      window.wbhsShowToast(msg);
      return;
    }
    const t = document.getElementById("wbhsMiniToast");
    if (t) {
      t.textContent = msg;
      t.classList.add("show");
      clearTimeout(t._timer);
      t._timer = setTimeout(() => t.classList.remove("show"), 2400);
    }
  }

  async function getRealSession() {
    try {
      const sb = window.atySupabase;
      if (sb && sb.auth) {
        const { data } = await sb.auth.getSession();
        const s = data && data.session;
        if (s && s.user && !s.user.is_anonymous && s.access_token) return s;
      }
      const last = window.__atyLastSession;
      if (last && last.user && !last.user.is_anonymous && last.access_token) return last;
    } catch (_) {}
    return null;
  }

  function setHeartUi(isSaved) {
    const btn = document.getElementById("wbhsNdmHeartBtn");
    if (!btn) return;
    btn.classList.toggle("is-saved", !!isSaved);
    btn.setAttribute("aria-pressed", String(!!isSaved));
    btn.title = isSaved ? "Saved Doctor (tap to remove)" : "Save / Like Doctor";
    btn.innerHTML = isSaved
      ? '<i class="fa-solid fa-heart"></i>'
      : '<i class="fa-regular fa-heart"></i>';
  }

  function setLikeCountUi(count) {
    const badges = document.getElementById("wbhsNdmBadges");
    if (!badges) return;
    let pill = document.getElementById("wbhsNdmLikeCountPill");
    const n = Number(count || 0);
    if (!Number.isFinite(n) || n <= 0) {
      if (pill) pill.remove();
      return;
    }
    if (!pill) {
      pill = document.createElement("span");
      pill.id = "wbhsNdmLikeCountPill";
      pill.className = "wbhs-doc-like-pill";
      badges.appendChild(pill);
    }
    pill.innerHTML = '<i class="fa-solid fa-heart"></i> ' + n.toLocaleString("en-IN");
  }

  async function fetchPublicLikeCount(docId) {
    if (!docId) return 0;
    try {
      const url = `${SB_URL}/rest/v1/doctor_like_counts?select=like_count&doctor_id=eq.${encodeURIComponent(docId)}`;
      const res = await fetch(url, {
        headers: { apikey: SB_KEY, Accept: "application/json" }
      });
      if (!res.ok) return 0;
      const rows = await res.json().catch(() => []);
      if (Array.isArray(rows) && rows[0]) {
        return Number(rows[0].like_count || 0);
      }
    } catch (_) {}
    return 0;
  }

  async function loadUserLikesIfNeeded(session) {
    if (!session || !session.user) {
      cachedUserId = "";
      cachedUserLikes = new Set();
      return cachedUserLikes;
    }
    if (cachedUserId === session.user.id) return cachedUserLikes;
    try {
      const url = `${SB_URL}/rest/v1/doctor_likes?select=doctor_id&user_id=eq.${encodeURIComponent(session.user.id)}`;
      const res = await fetch(url, {
        headers: {
          apikey: SB_KEY,
          Authorization: "Bearer " + session.access_token,
          Accept: "application/json"
        }
      });
      if (res.ok) {
        const rows = await res.json().catch(() => []);
        cachedUserId = session.user.id;
        cachedUserLikes = new Set((Array.isArray(rows) ? rows : []).map((r) => String(r.doctor_id)));
      }
    } catch (_) {}
    return cachedUserLikes;
  }

  async function mergeGuestLikesOnLogin(session) {
    if (!session || !session.user || session.user.is_anonymous) return;
    const uid = session.user.id;
    const doneKey = MERGE_DONE_PREFIX + uid;
    const guestIds = readGuestLikes();
    if (!guestIds.length) {
      try { localStorage.setItem(doneKey, "1"); } catch (_) {}
      return;
    }
    try {
      if (localStorage.getItem(doneKey) === "1") return;
    } catch (_) {}

    const payload = guestIds.map((docId) => ({
      doctor_id: docId,
      user_id: uid
    }));
    try {
      const res = await fetch(`${SB_URL}/rest/v1/doctor_likes?on_conflict=doctor_id,user_id`, {
        method: "POST",
        headers: {
          apikey: SB_KEY,
          Authorization: "Bearer " + session.access_token,
          "Content-Type": "application/json",
          Prefer: "resolution=ignore-duplicates,return=minimal"
        },
        body: JSON.stringify(payload)
      });
      if (res.ok || res.status === 201 || res.status === 204) {
        guestIds.forEach((id) => cachedUserLikes.add(id));
        cachedUserId = uid;
        try { localStorage.setItem(doneKey, "1"); } catch (_) {}
      }
    } catch (_) {}
  }

  async function refreshCurrentDocHeart() {
    const docId = currentDocId;
    if (!docId) {
      setHeartUi(false);
      setLikeCountUi(0);
      return;
    }
    const guestSet = new Set(readGuestLikes());
    const session = await getRealSession();
    let isSaved = guestSet.has(docId);
    if (session) {
      await loadUserLikesIfNeeded(session);
      isSaved = cachedUserLikes.has(docId);
    }
    if (currentDocId === docId) setHeartUi(isSaved);
    const cnt = await fetchPublicLikeCount(docId);
    if (currentDocId === docId) setLikeCountUi(cnt);
  }

  window.wbhsToggleModalDocLike = async function () {
    const docId = currentDocId;
    if (!docId) {
      showToast("Doctor ID not available for this profile.");
      return;
    }
    const btn = document.getElementById("wbhsNdmHeartBtn");
    const session = await getRealSession();

    if (session) {
      await loadUserLikesIfNeeded(session);
      const already = cachedUserLikes.has(docId);
      if (btn) btn.disabled = true;
      try {
        if (already) {
          const res = await fetch(
            `${SB_URL}/rest/v1/doctor_likes?doctor_id=eq.${encodeURIComponent(docId)}&user_id=eq.${encodeURIComponent(session.user.id)}`,
            {
              method: "DELETE",
              headers: {
                apikey: SB_KEY,
                Authorization: "Bearer " + session.access_token
              }
            }
          );
          if (!res.ok) throw new Error("HTTP " + res.status);
          cachedUserLikes.delete(docId);
          writeGuestLikes(readGuestLikes().filter((x) => x !== docId));
          setHeartUi(false);
          showToast("Removed from saved doctors");
        } else {
          const res = await fetch(`${SB_URL}/rest/v1/doctor_likes?on_conflict=doctor_id,user_id`, {
            method: "POST",
            headers: {
              apikey: SB_KEY,
              Authorization: "Bearer " + session.access_token,
              "Content-Type": "application/json",
              Prefer: "resolution=ignore-duplicates,return=minimal"
            },
            body: JSON.stringify({ doctor_id: docId, user_id: session.user.id })
          });
          if (!res.ok && res.status !== 201 && res.status !== 204) throw new Error("HTTP " + res.status);
          cachedUserLikes.add(docId);
          writeGuestLikes([...readGuestLikes(), docId]);
          setHeartUi(true);
          showToast("Doctor liked & synced to your account");
        }
        const cnt = await fetchPublicLikeCount(docId);
        if (currentDocId === docId) setLikeCountUi(cnt);
      } catch (err) {
        showToast("Could not update like: " + (err.message || "Try again"));
      } finally {
        if (btn) btn.disabled = false;
      }
      return;
    }

    // Guest mode: instant localStorage save, zero login wall
    const list = readGuestLikes();
    const idx = list.indexOf(docId);
    if (idx >= 0) {
      list.splice(idx, 1);
      writeGuestLikes(list);
      setHeartUi(false);
      showToast("Removed from saved doctors");
    } else {
      list.push(docId);
      writeGuestLikes(list);
      setHeartUi(true);
      showToast("Saved on this device · Sign in to sync permanently");
    }
  };

  function hookDocModal() {
    if (typeof window.wbhsOpenDocModal !== "function" || window.wbhsOpenDocModal.__v201Wrapped) return;
    const orig = window.wbhsOpenDocModal;
    const wrapped = function (index) {
      const s = (window.__wbhsVisibleDoctors || [])[index];
      currentDocId = s ? String(s.doctor_id || s.id || "").trim() : "";
      currentDocName = s ? String(s.doctor_name || s.name || "Doctor").trim() : "Doctor";
      const ret = orig.apply(this, arguments);
      refreshCurrentDocHeart();
      return ret;
    };
    wrapped.__v201Wrapped = true;
    window.wbhsOpenDocModal = wrapped;
  }

  function bindAuthMerge() {
    if (authListenerBound) return;
    if (window.atySupabase && window.atySupabase.auth && typeof window.atySupabase.auth.onAuthStateChange === "function") {
      authListenerBound = true;
      window.atySupabase.auth.onAuthStateChange(function (_evt, session) {
        if (session && session.user && !session.user.is_anonymous) {
          mergeGuestLikesOnLogin(session).then(() => loadUserLikesIfNeeded(session));
        } else {
          cachedUserId = "";
          cachedUserLikes = new Set();
        }
      });
    }
    getRealSession().then((s) => {
      if (s) mergeGuestLikesOnLogin(s).then(() => loadUserLikesIfNeeded(s));
    });
  }

  // Init cleanly across load order
  function init() {
    hookDocModal();
    bindAuthMerge();
    setTimeout(() => {
      hookDocModal();
      bindAuthMerge();
    }, 800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

  // Swipe/drag down to dismiss Hospital Rules bottom-sheet modal on mobile
  (function initHospRulesSwipe() {
    function attach() {
      const modal = document.getElementById("wbhsHospRuleModal");
      if (!modal || modal.dataset.swipeReady) return;
      const sheet = modal.querySelector(".wbhs-ord-sheet");
      if (!sheet) return;
      modal.dataset.swipeReady = "1";
      let startY = 0, deltaY = 0, dragging = false;
      sheet.addEventListener("touchstart", function (e) {
        if (!e.touches || !e.touches.length) return;
        const scroller = sheet.querySelector(".wbhs-ord-sheet-body");
        if (scroller && scroller.scrollTop > 4) return;
        startY = e.touches[0].clientY;
        deltaY = 0;
        dragging = true;
        sheet.style.transition = "none";
      }, { passive: true });
      sheet.addEventListener("touchmove", function (e) {
        if (!dragging || !e.touches || !e.touches.length) return;
        deltaY = e.touches[0].clientY - startY;
        if (deltaY > 0) {
          sheet.style.transform = `translateY(${deltaY}px)`;
        }
      }, { passive: true });
      sheet.addEventListener("touchend", function () {
        if (!dragging) return;
        dragging = false;
        sheet.style.transition = "transform 0.22s ease";
        if (deltaY >= 70) {
          sheet.style.transform = "translateY(100%)";
          setTimeout(() => {
            if (typeof window.wbhsCloseHospRulesModal === "function") window.wbhsCloseHospRulesModal();
            sheet.style.transform = "";
            sheet.style.transition = "";
          }, 180);
        } else {
          sheet.style.transform = "";
          setTimeout(() => { sheet.style.transition = ""; }, 220);
        }
      }, { passive: true });
      // Add subtle visual drag pill bar at top of sheet
      if (!sheet.querySelector(".wbhs-swipe-bar")) {
        const bar = document.createElement("div");
        bar.className = "wbhs-swipe-bar";
        bar.style.cssText = "width:42px;height:4px;border-radius:999px;background:rgba(255,255,255,0.55);margin:8px auto 0;position:relative;z-index:2;";
        const art = sheet.querySelector(".wbhs-ord-sheet-art");
        if (art) art.insertBefore(bar, art.firstChild);
      }
    }
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", attach);
    else attach();
    setTimeout(attach, 500);
  })();


/* === v215-A: Admission Date -> Cashless Limit (81-F(MED)WB dt. 17.09.2026) === */
(function () {
  "use strict";
  const CUTOFF = "2026-10-01";
  function isBn() {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn");
    } catch (_) { return false; }
  }
  function isValidCalendarDate(ymd) {
    if (!ymd || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
    const parts = ymd.split("-").map(Number);
    const y = parts[0], m = parts[1], d = parts[2];
    if (y < 1950 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
  }

  function getHospitalMode() {
    const govtBtn = document.getElementById("btnModeGovt");
    const nonEmpBtn = document.getElementById("btnModeNonEmp");
    const empBtn = document.getElementById("btnModeEmp");
    if (govtBtn && govtBtn.classList.contains("bg-purple-700")) return "govt";
    if (nonEmpBtn && nonEmpBtn.classList.contains("bg-purple-700")) return "non_empanelled";
    if (empBtn && empBtn.classList.contains("bg-purple-700")) return "empanelled";
    return "empanelled";
  }

  function syncLimitRegime(lr, val) {
    if (lr.value !== val) {
      lr.value = val;
    }
    lr.dispatchEvent(new Event("change", { bubbles: true }));
    lr.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function applyLimitFromDate(forcedState) {
    const dtEl = document.getElementById("estAdmissionDate");
    const lr = document.getElementById("limitRegime");
    const lbl = document.getElementById("estAdmissionDateLabel");
    const note = document.getElementById("estAdmissionLimitNote");
    if (!dtEl || !lr || !note) return;
    const val = (dtEl.value || "").trim();
    const bn = isBn();
    const st = forcedState || lr.dataset.admState || (function () {
      const m = getHospitalMode();
      if (m === "govt") return "govt_normal";
      if (m === "non_empanelled") return "non_empanelled";
      return "no_hospital";
    })();
    if (lbl) {
      lbl.textContent = bn ? "ভর্তির তারিখ (Admission Date):" : "Admission Date:";
    }
    if (st === "woodburn_moa") {
      note.style.color = "#4c1d95";
      note.innerHTML = bn
        ? "<strong>Woodburn Ward (IPGME&amp;R-SSKM):</strong> আলাদা MoA ক্যাশলেস নিয়ম প্রযোজ্য। প্রাইভেট এম্প্যানেল্ড <strong>81-F(MED)WB</strong> (₹2L/₹5L) সীমা এখানে সরাসরি প্রযোজ্য নয় — অফিসিয়াল MoA শর্ত যাচাই করুন।"
        : "<strong>Woodburn Ward (IPGME&amp;R-SSKM):</strong> Separate MoA cashless terms apply. The private empanelled <strong>81-F(MED)WB</strong> (₹2L/₹5L) cap is not applied here — verify official MoA terms.";
      syncLimitRegime(lr, "");
      return;
    }
    if (st === "govt_normal") {
      note.style.color = "#475569";
      note.textContent = bn
        ? "সরকারি হাসপাতালের সাধারণ ক্ষেত্রে প্রাইভেট এম্প্যানেল্ড ক্যাশলেস সীমা (₹২L/₹৫L) প্রযোজ্য নয়।"
        : "Private empanelled cashless limit (₹2L/₹5L) does not apply to standard Govt. hospital admissions.";
      syncLimitRegime(lr, "");
      return;
    }
    if (st === "non_empanelled") {
      note.style.color = "#475569";
      note.textContent = bn
        ? "নন-এম্প্যানেল্ড প্রাইভেট হাসপাতালে ক্যাশলেস সীমা (₹২L/₹৫L) প্রযোজ্য নয় — রিইম্বার্সমেন্ট নিয়ম অনুযায়ী হিসাব হবে।"
        : "Cashless limit (₹2L/₹5L) does not apply to non-empanelled private hospitals — reimbursement rules apply.";
      syncLimitRegime(lr, "");
      return;
    }
    if (st === "emp_non_cashless") {
      note.style.color = "#475569";
      note.textContent = bn
        ? "এই এম্প্যানেল্ড হাসপাতালে ক্যাশলেস সুবিধা নেই — রিইম্বার্সমেন্ট নিয়মে হিসাব হবে, ভর্তির তারিখ ক্যাশলেস ক্যাপের জন্য আবশ্যক নয়।"
        : "This empanelled hospital is non-cashless — reimbursement rules apply; admission date is not required for a cashless cap.";
      syncLimitRegime(lr, "");
      return;
    }
    if (st === "no_hospital") {
      note.style.color = "#475569";
      note.textContent = bn
        ? "প্রথমে হাসপাতাল নির্বাচন করুন। ক্যাশলেস-যোগ্য এম্প্যানেল্ড হাসপাতালের ক্ষেত্রে ০১.১০.২০২৬-এর আগে ভর্তিতে ₹২,০০,০০০ এবং ০১.১০.২০২৬ বা তার পরে ভর্তিতে ₹৫,০০,০০০ সীমা প্রযোজ্য হবে।"
        : "Select a hospital first. For a cashless-eligible empanelled hospital, the cap is ₹2,00,000 for admissions before 01.10.2026 and ₹5,00,000 for admissions on or after that date.";
      syncLimitRegime(lr, "");
      return;
    }
    if (!val) {
      note.style.color = "#b45309";
      note.textContent = bn
        ? "ক্যাশলেস সীমা নির্ধারণের আগে ভর্তির তারিখ নির্বাচন করুন (০১.১০.২০২৬-এর আগে ₹২,০০,০০০; ০১.১০.২০২৬ বা তার পরে ₹৫,০০,০০০)।"
        : "Select a valid admission date before finalizing the cashless limit (₹2,00,000 before 01.10.2026; ₹5,00,000 on or after 01.10.2026).";
      syncLimitRegime(lr, "");
      return;
    }
    if (!isValidCalendarDate(val)) {
      note.style.color = "#b91c1c";
      note.textContent = bn
        ? "সঠিক ক্যালেন্ডার তারিখ দিন (যেমন YYYY-MM-DD)। ভুল তারিখে ক্যাশলেস সীমা প্রযোজ্য হবে না।"
        : "Invalid calendar date. Enter a valid date (YYYY-MM-DD) before applying the cashless limit.";
      syncLimitRegime(lr, "");
      return;
    }
    note.style.color = "#4c1d95";
    if (val >= CUTOFF) {
      note.innerHTML = bn
        ? "<strong>₹5,00,000</strong> প্রযোজ্য (01.10.2026 বা তার পরে eligible private empanelled hospital admission — <strong>81-F(MED)WB dt. 17.09.2026</strong>)।"
        : "<strong>₹5,00,000</strong> applies for eligible private empanelled hospital admissions on/after 01.10.2026 (<strong>81-F(MED)WB dt. 17.09.2026</strong>).";
      syncLimitRegime(lr, "500000");
    } else {
      note.innerHTML = bn
        ? "<strong>₹2,00,000</strong> প্রযোজ্য (01.10.2026-এর আগের admission — পূর্ববর্তী সীমা)।"
        : "<strong>₹2,00,000</strong> applies (historical limit for admissions before 01.10.2026).";
      syncLimitRegime(lr, "200000");
    }
  }

  window.__wbhsSyncAdmDate = function (st) {
    applyLimitFromDate(st);
  };

  function injectAdmissionDate() {
    const lr = document.getElementById("limitRegime");
    if (!lr || document.getElementById("estAdmissionDateBox")) return;
    const bn = isBn();
    const box = document.createElement("div");
    box.id = "estAdmissionDateBox";
    box.className = "no-print";
    box.style.cssText = "margin:10px 0 0;padding:10px 12px;border-radius:12px;background:#f5f3ff;border:1px solid #ddd6fe;display:flex;flex-wrap:wrap;align-items:center;gap:10px;";
    const _todayISO = (function(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); })();
    box.innerHTML = `
      <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;width:100%;">
        <span id="estAdmissionLimitNote" style="font-size:12.5px;color:#3b1764;font-weight:600;flex:1;min-width:180px;"></span>
        <span style="font-size:11px;font-weight:800;color:#065f46;background:#d1fae5;border:1px solid #a7f3d0;padding:3px 9px;border-radius:999px;white-space:nowrap;">${bn ? "ক্যাশলেস সীমা: ₹৫,০০,০০০" : "Cashless Limit: ₹5,00,000"}</span>
      </div>
      <div id="estAdmOldWrap" style="display:none;flex-wrap:wrap;align-items:center;gap:8px;width:100%;margin-top:6px;padding-top:6px;border-top:1px dashed #ddd6fe;">
        <label id="estAdmissionDateLabel" for="estAdmissionDate" style="font-size:12.5px;font-weight:700;color:#3b1764;">${bn ? "পুরনো ভর্তির তারিখ:" : "Old Admission Date:"}</label>
        <input type="date" id="estAdmissionDate" value="${_todayISO}" min="1950-01-01" max="2100-12-31" style="border:1px solid #c4b5fd;border-radius:8px;padding:6px 10px;font-size:14px;background:#fff;color:#1a0d38;min-height:44px;" />
      </div>
    `;
    const parent = lr.closest(".bg-white") || lr.parentElement;
    if (parent) parent.appendChild(box);
    const dtEl = document.getElementById("estAdmissionDate");
    const preToggle = document.getElementById("estPreOct2026Toggle");
    const oldWrap = document.getElementById("estAdmOldWrap");
    if (preToggle && oldWrap && dtEl) {
      preToggle.addEventListener("change", function () {
        if (preToggle.checked) {
          oldWrap.style.display = "flex";
          if (!dtEl.value || dtEl.value >= "2026-10-01") dtEl.value = "2026-09-30";
        } else {
          oldWrap.style.display = "none";
          dtEl.value = _todayISO;
        }
        applyLimitFromDate();
      });
    }
    if (dtEl) {
      dtEl.addEventListener("change", function () { applyLimitFromDate(); });
      dtEl.addEventListener("input", function () { applyLimitFromDate(); });
    }
    document.addEventListener("click", function (ev) {
      const t = ev.target;
      if (t && (
        t.closest("#langToggleBtn") ||
        t.closest(".ca-lang-btn") ||
        t.closest("#btnModeEmp") ||
        t.closest("#btnModeGovt") ||
        t.closest("#btnModeNonEmp") ||
        t.closest("#btnSskmNormal") ||
        t.closest("#btnSskmWoodburn") ||
        t.closest("#clearEstimatorBtn")
      )) {
        if (t.closest("#clearEstimatorBtn")) {
          const _d = document.getElementById("estAdmissionDate");
          const _tg = document.getElementById("estPreOct2026Toggle");
          const _ow = document.getElementById("estAdmOldWrap");
          if (_tg) _tg.checked = false;
          if (_ow) _ow.style.display = "none";
          if (_d) _d.value = (function(){ const d=new Date(); return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); })();
        }
        setTimeout(function () { applyLimitFromDate(); }, 60);
      }
    });
    applyLimitFromDate();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectAdmissionDate);
  else injectAdmissionDate();
  setTimeout(injectAdmissionDate, 600);
})();


/* === v215L: Single 'i' (All Rules) button & EN/BN modal for Rate Estimator === */
(function(){
  if (window.__wbhsRatesRulesInit) return;
  window.__wbhsRatesRulesInit = true;
  var lang = 'en';
  try { if ((document.documentElement.lang || '').toLowerCase().indexOf('bn') === 0) lang = 'bn'; } catch (e) {}

  var CONTENT = {
    en: {
      title: 'Rate Estimator — All Rules',
      btn: 'I Understood',
      items: [
        ['Cashless Ceiling (Memo 81-F(MED)WB)', 'At WBHS empanelled private hospitals within West Bengal, cashless treatment is up to ₹5,00,000 per hospitalisation for admissions on or after 01.10.2026 (earlier admissions: ₹2,00,000). Any admissible balance above the cashless ceiling may be claimed via Reimbursement subject to WBHS rules and approved rates.'],
        ['Hospital Class & Multiplier', 'Empanelled private hospital rates apply by class: Class-1 = 100%, Class-2 = 80%, Class-3 = 60% of the approved WBHS rate (plus applicable city tier rules).'],
        ['Govt / State-Aided & Woodburn Ward', 'Govt / State-Aided hospitals provide free treatment with approved outside medicines/tests/implants up to 100% of WBHS cap. Woodburn Ward (SSKM) requires separate MoA rule verification before cashless/reimbursement calculation.'],
        ['OPD, Pre- & Post-Hospitalisation', 'All OPD, pre-hospitalisation and post-hospitalisation options remain active in the estimator. Claims are calculated as per eligible WBHS periods, approved rates and documentary checklists.'],
        ['Non-Empanelled & Implants', 'Non-empanelled claims are subject to applicable WBHS eligibility/category orders. Approved implant rates are counted strictly under implant rules and official ceiling rates.'],
        ['Disclaimer', 'This estimator gives an indicative reference based on WBHS rules and register rates. Final admissibility and payment are decided by the sanctioning authority / HOO / DDO.']
      ]
    },
    bn: {
      title: 'রেট এস্টিমেটর — সকল নিয়ম',
      btn: 'বুঝতে পেরেছি',
      items: [
        ['ক্যাশলেস সীমা (81-F(MED)WB)', 'পশ্চিমবঙ্গের WBHS এম্প্যানেল্ড বেসরকারি হাসপাতালে ০১.১০.২০২৬ বা তার পরে ভর্তির ক্ষেত্রে প্রতিবার ক্যাশলেস সুবিধা ₹৫,০০,০০০ পর্যন্ত (আগের ভর্তির ক্ষেত্রে ₹২,০০,০০০)। এর অতিরিক্ত অনুমোদিত খরচ প্রযোজ্য বিধি ও হার সাপেক্ষে রিইম্বার্সমেন্টের মাধ্যমে দাবি করা যেতে পারে।'],
        ['হাসপাতাল ক্লাস ও গুণিতক', 'এম্প্যানেল্ড বেসরকারি হাসপাতালে অনুমোদিত হারের ওপর Class-1 = ১০০%, Class-2 = ৮০%, Class-3 = ৬০% প্রযোজ্য (শহরের Tier নিয়মসহ)।'],
        ['সরকারি / State-Aided ও উডবার্ন ওয়ার্ড', 'সরকারি হাসপাতালে চিকিৎসা বিনামূল্যে; অনুমোদিত বাইরের ওষুধ/টেস্ট/ইমপ্ল্যান্ট ১০০% (WBHS সীমা পর্যন্ত)। উডবার্ন ওয়ার্ড (SSKM)-এর ক্ষেত্রে MoA নিয়ম যাচাই করা আবশ্যক।'],
        ['OPD, প্রি- ও পোস্ট-হসপিটালাইজেশন', 'OPD, প্রি-হসপিটালাইজেশন ও পোস্ট-হসপিটালাইজেশনের সব অপশন আগের মতোই চালু আছে। প্রযোজ্য WBHS সময়সীমা, হার ও ডকুমেন্ট তালিকা অনুযায়ী হিসাব হবে।'],
        ['নন-এম্প্যানেল্ড ও ইমপ্ল্যান্ট', 'নন-এম্প্যানেল্ড দাবি প্রযোজ্য সরকারি অর্ডার ও শর্তসাপেক্ষ। ইমপ্ল্যান্টের ক্ষেত্রে কেবল অনুমোদিত ইমপ্ল্যান্ট হার ও সীমা ধরা হয়।'],
        ['ডিসক্লেইমার', 'এটি একটি আনুমানিক হিসাব। চূড়ান্ত অনুমোদন ও পেমেন্ট নির্ধারণ করবে সংশ্লিষ্ট sanctioning authority / HOO / DDO।']
      ]
    }
  };

  function renderModal(modal) {
    var c = CONTENT[lang] || CONTENT.en;
    var itemsHtml = c.items.map(function(pair){
      return '<div class="wbhs-rr-item"><strong>' + pair[0] + '</strong><div>' + pair[1] + '</div></div>';
    }).join('');
    modal.innerHTML =
      '<div class="wbhs-rr-card" role="dialog" aria-modal="true" aria-label="' + c.title + '">' +
        '<div class="wbhs-rr-head">' +
          '<div class="wbhs-rr-title"><i class="fa-solid fa-circle-info"></i> ' + c.title + '</div>' +
          '<div class="wbhs-rr-lang">' +
            '<button type="button" data-rr-lang="en" class="' + (lang==='en'?'active':'') + '">EN</button>' +
            '<button type="button" data-rr-lang="bn" class="' + (lang==='bn'?'active':'') + '">বাং</button>' +
          '</div>' +
        '</div>' +
        itemsHtml +
        '<button type="button" class="wbhs-rr-close" data-rr-close="1">' + c.btn + '</button>' +
      '</div>';
    modal.querySelectorAll('[data-rr-lang]').forEach(function(b){
      b.onclick = function(){ lang = b.getAttribute('data-rr-lang') || 'en'; renderModal(modal); };
    });
    var closeBtn = modal.querySelector('[data-rr-close]');
    if (closeBtn) closeBtn.onclick = function(){ modal.classList.remove('open'); };
  }

  function openModal() {
    var modal = document.getElementById('wbhsRatesRulesModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'wbhsRatesRulesModal';
      modal.addEventListener('click', function(e){ if (e.target === modal) modal.classList.remove('open'); });
      document.body.appendChild(modal);
    }
    renderModal(modal);
    modal.classList.add('open');
  }

  function ensureBtn() {
    var titleBox = document.querySelector('#ratesPage .page-title');
    if (!titleBox || document.getElementById('wbhsRatesRulesInfoBtn')) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'wbhsRatesRulesInfoBtn';
    btn.className = 'wbhs-info-i-btn';
    btn.title = 'Rate Estimator Rules & Disclaimer';
    btn.setAttribute('aria-label', 'Rate Estimator Rules & Disclaimer');
    btn.innerHTML = '<i class="fa-solid fa-circle-info"></i>';
    btn.onclick = openModal;
    titleBox.appendChild(btn);
  }

  document.addEventListener('keydown', function(e){
    if (e.key === 'Escape') {
      var m = document.getElementById('wbhsRatesRulesModal');
      if (m) m.classList.remove('open');
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureBtn);
  else ensureBtn();
  setTimeout(ensureBtn, 400);
})();
