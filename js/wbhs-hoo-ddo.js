/* WBHS HOO / DDO Lookup — Dedicated Office-Only Search Directory (v201.1) */
(function () {
  "use strict";

  const SB_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const SB_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const SOURCE_URL = "https://healthscheme.wb.gov.in/Home/wbhs_search_hoo_codeaspx.aspx";

  let lang = (function () {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn") ? "bn" : "en";
    } catch (_) {
      return "en";
    }
  })();

  let searchTimer = null;
  let searchSeq = 0;
  let dropdownItems = [];
  let activeDdIdx = -1;
  let selectedRecord = null;
  let contactCache = new Map();
  const PENDING_REVEAL_KEY = "wbhs_hoo_pending_reveal_v1";
  const PENDING_REVEAL_TTL_MS = 10 * 60 * 1000;
  let resumingPending = false;
  let authWatcherBound = false;

  function savePendingReveal(targetId, fieldName) {
    if (!selectedRecord) return;
    try {
      sessionStorage.setItem(PENDING_REVEAL_KEY, JSON.stringify({
        record: selectedRecord,
        targetId: String(targetId || ""),
        fieldName: String(fieldName || ""),
        ts: Date.now()
      }));
    } catch (_) {}
  }

  function clearPendingReveal() {
    try { sessionStorage.removeItem(PENDING_REVEAL_KEY); } catch (_) {}
  }

  async function tryResumePendingReveal() {
    if (resumingPending) return false;
    let raw = null;
    try { raw = sessionStorage.getItem(PENDING_REVEAL_KEY); } catch (_) { return false; }
    if (!raw) return false;
    let pending = null;
    try { pending = JSON.parse(raw); } catch (_) { clearPendingReveal(); return false; }
    if (!pending || !pending.record || !pending.targetId || !pending.fieldName) {
      clearPendingReveal();
      return false;
    }
    if (!pending.ts || (Date.now() - pending.ts) > PENDING_REVEAL_TTL_MS) {
      clearPendingReveal();
      return false;
    }
    const token = window.hdGetAuthToken();
    if (!token) return false;

    resumingPending = true;
    clearPendingReveal();
    try {
      const r = pending.record;
      selectedRecord = r;
      const pageEl = document.getElementById("hooddoPage");
      if (pageEl && !pageEl.classList.contains("active") && typeof window.showPage === "function") {
        window.showPage("hooddo");
      }
      const inp = document.getElementById("caHooSearch");
      if (inp) inp.value = r.name_of_office || r.ddo_code || "";
      const clearBtn = document.getElementById("caHooClear");
      if (clearBtn) clearBtn.hidden = false;

      renderSelectedCard();
      const card = document.getElementById("caDetailCard");
      const det = card ? card.querySelector("details.ca-hoo-more") : null;
      if (det) det.open = true;

      await window.hdEnsureEmail();
      if (card && typeof card.scrollIntoView === "function") {
        try { card.scrollIntoView({ behavior: "smooth", block: "nearest" }); } catch (_) {}
      }
      await window.hdRevealOnePhone(pending.targetId, pending.fieldName);
      showToast(lang === "bn" ? "সাইন-ইন সম্পন্ন — নম্বর দেখানো হচ্ছে" : "Signed in — showing mobile number");
      return true;
    } catch (_) {
      return false;
    } finally {
      resumingPending = false;
    }
  }

  function refreshCardAuthIcons() {
    if (!selectedRecord || !window.hdGetAuthToken()) return;
    const card = document.getElementById("caDetailCard");
    const det = card ? card.querySelector("details.ca-hoo-more") : null;
    if (det && det.open && typeof window.hdEnsureEmail === "function") {
      window.hdEnsureEmail();
    }
  }

  function bindAuthResumeWatcher(attempt) {
    if (authWatcherBound) return;
    if (window.atySupabase && window.atySupabase.auth && typeof window.atySupabase.auth.onAuthStateChange === "function") {
      authWatcherBound = true;
      window.atySupabase.auth.onAuthStateChange(function (event, session) {
        if (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED") {
          setTimeout(function () {
            if (!window.hdGetAuthToken()) return;
            tryResumePendingReveal().then(function (didResume) {
              if (!didResume) refreshCardAuthIcons();
            });
          }, 80);
        }
      });
      return;
    }
    const n = attempt || 0;
    if (n === 0 && typeof window.atyInit === "function") {
      try {
        Promise.resolve(window.atyInit()).then(function () {
          bindAuthResumeWatcher(n + 1);
          if (window.hdGetAuthToken()) tryResumePendingReveal();
        }).catch(function () {});
      } catch (_) {}
    }
    if (n < 15) {
      setTimeout(function () { bindAuthResumeWatcher(n + 1); }, 400);
    }
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m]));
  }

  function showToast(msg) {
    const el = document.getElementById("caToast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 2200);
  }

  async function copyText(val, label) {
    const txt = String(val || "").trim();
    if (!txt) return;
    try {
      await navigator.clipboard.writeText(txt);
      showToast((lang === "bn" ? "কপি হয়েছে: " : "Copied: ") + (label || txt));
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      showToast((lang === "bn" ? "কপি হয়েছে: " : "Copied: ") + (label || txt));
    }
  }

  function applyLang() {
    const bn = lang === "bn";
    document.querySelectorAll(".ca-lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === lang);
    });
    document.querySelectorAll("[data-en]").forEach((el) => {
      el.textContent = bn ? (el.dataset.bn || el.dataset.en) : el.dataset.en;
    });
    const inp = document.getElementById("caHooSearch");
    if (inp) {
      inp.placeholder = bn
        ? "অফিসের নাম, অফিস কোড, HOO/DDO কোড, জেলা বা অফিসারের নাম লিখুন…"
        : "Search by office name, office code, HOO/DDO code, district or officer name…";
    }
    renderSelectedCard();
  }

  window.hdSetLang = function (l) {
    lang = l === "bn" ? "bn" : "en";
    try { localStorage.setItem("wbhs_ui_lang_v1", lang); } catch (_) {}
    applyLang();
  };

  function hideDropdown() {
    const dd = document.getElementById("caHooDropdown");
    if (dd) dd.hidden = true;
    activeDdIdx = -1;
  }

  function renderDropdown(rows, message) {
    const dd = document.getElementById("caHooDropdown");
    if (!dd) return;
    if (message) {
      dd.innerHTML = `<div class="ca-dd-empty">${esc(message)}</div>`;
      dd.hidden = false;
      return;
    }
    dropdownItems = Array.isArray(rows) ? rows : [];
    activeDdIdx = -1;
    if (!dropdownItems.length) {
      dd.innerHTML = `<div class="ca-dd-empty">${lang === "bn" ? "কোনো মিল পাওয়া যায়নি। অন্য নাম বা কোড লিখে চেষ্টা করুন।" : "No matching office found. Try a different name, district or code."}</div>`;
      dd.hidden = false;
      return;
    }
    dd.innerHTML = dropdownItems.map((r, i) => `
      <button type="button" class="ca-dd-item" data-idx="${i}" onclick="hdSelectHoo(${i})">
        <div class="ca-dd-title">${esc(r.name_of_office || r.name_of_office_functioning_as_hoo || r.ddo_name || "Office")}</div>
        <div class="ca-dd-meta">
          <span class="ca-code-chip">DDO: ${esc(r.ddo_code)}</span>
          <span class="ca-code-chip">HOO: ${esc(r.hoo_code_of_office)}</span>
          <span>${esc(r.district_name || "")}${r.treasury_name ? " · " + esc(r.treasury_name) : ""}</span>
        </div>
      </button>
    `).join("");
    dd.hidden = false;
  }

  async function searchHoo(rawQ) {
    const q = String(rawQ || "").trim().replace(/[,()*]/g, " ");
    const clearBtn = document.getElementById("caHooClear");
    if (clearBtn) clearBtn.hidden = !rawQ;
    if (q.length < 2) {
      hideDropdown();
      return;
    }
    const seq = ++searchSeq;
    renderDropdown(null, lang === "bn" ? "খুঁজছি…" : "Searching official WBHS directory…");

    const cols = [
      "district_name",
      "district_code",
      "treasury_name",
      "treasury_code",
      "ddo_code",
      "ddo_name",
      "name_of_administrative_department",
      "name_of_office",
      "hoo_code_of_office",
      "name_of_office_functioning_as_hoo"
    ];
    const pat = "*" + q.replace(/\s+/g, "*") + "*";
    const orExpr = cols.map((c) => `${c}.ilike.${pat}`).join(",");
    const select = "id," + cols.join(",") + ",updated_at";
    const url = `${SB_URL}/rest/v1/wbhs_hoo_directory?select=${encodeURIComponent(select)}&or=(${encodeURIComponent(orExpr)})&limit=15`;

    try {
      const res = await fetch(url, {
        headers: { apikey: SB_KEY, Accept: "application/json" }
      });
      if (seq !== searchSeq) return;
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json().catch(() => []);
      if (seq !== searchSeq) return;
      renderDropdown(rows);
    } catch (err) {
      if (seq !== searchSeq) return;
      renderDropdown(null, (lang === "bn" ? "সার্চ করতে সমস্যা হয়েছে: " : "Search failed: ") + (err.message || "Try again"));
    }
  }

  window.hdSelectHoo = function (idx) {
    const r = dropdownItems[idx];
    if (!r) return;
    selectedRecord = r;
    hideDropdown();
    const inp = document.getElementById("caHooSearch");
    if (inp) inp.value = r.name_of_office || r.ddo_code || "";
    const clearBtn = document.getElementById("caHooClear");
    if (clearBtn) clearBtn.hidden = false;
    renderSelectedCard();
  };

  window.hdClearSearch = function () {
    const inp = document.getElementById("caHooSearch");
    if (inp) {
      inp.value = "";
      inp.focus();
    }
    const clearBtn = document.getElementById("caHooClear");
    if (clearBtn) clearBtn.hidden = true;
    hideDropdown();
  };

  window.hdCloseDetailCard = function () {
    selectedRecord = null;
    const card = document.getElementById("caDetailCard");
    if (card) card.hidden = true;
  };

  function renderSelectedCard() {
    const card = document.getElementById("caDetailCard");
    if (!card) return;
    if (!selectedRecord) {
      card.hidden = true;
      return;
    }
    const r = selectedRecord;
    const pairKey = `${r.ddo_code}||${r.hoo_code_of_office}`;
    const contact = contactCache.get(pairKey) || null;
    const bn = lang === "bn";

    let contactInner = "";
    if (!contact) {
      contactInner = `
        <div class="ca-contact-box">
          <div class="ca-contact-head">
            <p class="ca-contact-note">
              <i class="fa-solid fa-lock"></i>
              ${bn ? "অফিসারের নাম ও মোবাইল নম্বর বদলি বা দায়িত্ব পরিবর্তনের কারণে পুরোনো হতে পারে। নিরাপত্তার জন্য কেবল প্রয়োজনে দেখানো হয়।" : "Officer name and mobile information may change. For privacy, contact details are fetched only when requested."}
            </p>
            <button type="button" id="caRevealContactBtn" class="ca-btn ca-btn-primary" onclick="hdRevealContact()">
              <i class="fa-solid fa-phone"></i> ${bn ? "যোগাযোগের নম্বর দেখুন" : "View Contact Details"}
            </button>
          </div>
        </div>
      `;
    } else {
      const mOff = (contact.mobile_no_of_officer || "").trim();
      const mDdo = (contact.mobile_no_of_ddo || "").trim();
      const email = (contact.e_mail_id_of_hoo || "").trim();
      const any = mOff || mDdo || email;
      contactInner = `
        <div class="ca-contact-box is-revealed">
          <div class="ca-contact-head">
            <p class="ca-contact-note">
              <i class="fa-solid fa-circle-info"></i>
              ${bn ? "জমা দেওয়ার আগে অফিস থেকে বর্তমান অফিসারের তথ্য যাচাই করে নিন।" : "Verify current officer details with your office before submission."}
            </p>
            <button type="button" class="ca-btn ca-btn-outline" onclick="hdHideContact()">
              <i class="fa-solid fa-eye-slash"></i> ${bn ? "লুকান" : "Hide"}
            </button>
          </div>
          ${any ? `
            <div class="ca-contact-grid">
              <div class="ca-contact-item">
                <small>${bn ? "অফিসারের মোবাইল (HOO)" : "Officer Mobile (HOO)"}</small>
                ${mOff ? `<a href="tel:${esc(mOff)}">${esc(mOff)}</a>` : `<span>${bn ? "তালিকাভুক্ত নয়" : "Not listed"}</span>`}
              </div>
              <div class="ca-contact-item">
                <small>${bn ? "DDO মোবাইল" : "DDO Mobile"}</small>
                ${mDdo ? `<a href="tel:${esc(mDdo)}">${esc(mDdo)}</a>` : `<span>${bn ? "তালিকাভুক্ত নয়" : "Not listed"}</span>`}
              </div>
              <div class="ca-contact-item">
                <small>${bn ? "HOO ইমেইল" : "HOO Email"}</small>
                ${email ? `<a href="mailto:${esc(email)}">${esc(email)}</a>` : `<span>${bn ? "তালিকাভুক্ত নয়" : "Not listed"}</span>`}
              </div>
            </div>
          ` : `<p style="margin:8px 0 0;font-size:13px;color:#065f46">${bn ? "এই রেকর্ডটির জন্য কোনো মোবাইল নম্বর বা ইমেইল তালিকাভুক্ত নেই।" : "No mobile number or email is listed for this record."}</p>`}
        </div>
      `;
    }

    card.innerHTML = `
      <div class="ca-detail-head">
        <div>
          <h3>${esc(r.name_of_office || r.ddo_name || "Office Details")}</h3>
          <div class="ca-detail-dept">${esc(r.name_of_administrative_department || "")}</div>
        </div>
        <button type="button" class="ca-close-card" onclick="hdCloseDetailCard()" aria-label="Close details"><i class="fa-solid fa-xmark"></i></button>
      </div>

      <div class="ca-section-label">${bn ? "অফিস কোড (রেফারেন্স আইডি)" : "Office Information (Reference Identifiers)"}</div>
      <div class="ca-code-strip">
        <div class="ca-code-box">
          <div>
            <small>${bn ? "DDO কোড" : "DDO Code"}</small>
            <strong>${esc(r.ddo_code || "—")}</strong>
          </div>
          <button type="button" class="ca-copy-btn" onclick="hdCopy('${esc(r.ddo_code)}', 'DDO Code')"><i class="fa-regular fa-copy"></i> ${bn ? "কপি" : "Copy"}</button>
        </div>
        <div class="ca-code-box">
          <div>
            <small>${bn ? "HOO কোড" : "HOO Code"}</small>
            <strong>${esc(r.hoo_code_of_office || "—")}</strong>
          </div>
          <button type="button" class="ca-copy-btn" onclick="hdCopy('${esc(r.hoo_code_of_office)}', 'HOO Code')"><i class="fa-regular fa-copy"></i> ${bn ? "কপি" : "Copy"}</button>
        </div>
      </div>

      <details class="ca-hoo-more" style="margin-top:12px" ontoggle="if(this.open&&window.hdEnsureEmail)window.hdEnsureEmail()"><summary style="cursor:pointer;list-style:none;display:flex;align-items:center;justify-content:space-between;padding:10px 14px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:12px;color:#5b21b6;font-size:13px;font-weight:800"><span><i class="fa-solid fa-circle-info" style="margin-right:6px"></i>${bn ? "বিস্তারিত দেখুন (অফিসার ও যোগাযোগ)" : "View Details"}</span><span style="font-size:11px">▾</span></summary><div style="margin-top:10px"><div class="ca-section-label" style="margin-top:14px">${bn ? "অফিসারের বিবরণ (পরিবর্তনশীল)" : "Officer Details (Verify before submission)"}</div>
      <div class="ca-kv-grid" style="grid-template-columns:repeat(auto-fit,minmax(220px,1fr))">
        <div class="ca-kv">
          <small>${bn ? "HOO অফিস / পদাধিকারী" : "Office Functioning as HOO"}</small>
          <div>${esc(r.name_of_office_functioning_as_hoo || "—")}</div>
        </div>
        <div class="ca-kv">
          <small>${bn ? "জেলা" : "District"}</small>
          <div>${esc(r.district_name || "—")}${r.district_code ? " (" + esc(r.district_code) + ")" : ""}</div>
        </div>
        <div class="ca-kv">
          <small>${bn ? "ট্রেজারি" : "Treasury"}</small>
          <div>${esc(r.treasury_name || "—")}${r.treasury_code ? " (" + esc(r.treasury_code) + ")" : ""}</div>
        </div>
        <div class="ca-kv">
          <small>${bn ? "HOO ইমেইল আইডি" : "E-mail Id of HoO"}</small>
          <div id="caHooEmailVal">${bn ? "লোড হচ্ছে…" : "Loading…"}</div>
        </div>
        <div class="ca-kv">
          <small>${bn ? "অফিসারের মোবাইল" : "Mobile No. of Officer"}</small>
          <div id="caHooMobOffVal">${bn ? "লোড হচ্ছে…" : "Loading…"}</div>
        </div>
        <div class="ca-kv">
          <small>${bn ? "DDO-এর মোবাইল" : "Mobile No. of DDO"}</small>
          <div id="caHooMobDdoVal">${bn ? "লোড হচ্ছে…" : "Loading…"}</div>
        </div>
      </div>

      <div class="ca-source-bar">
        <span><i class="fa-solid fa-circle-check" style="color:#059669"></i> ${bn ? "উৎস:" : "Source:"} <a href="${SOURCE_URL}" target="_blank" rel="noopener noreferrer">WBHS Official Website (healthscheme.wb.gov.in)</a></span>
        <span>${bn ? "অন্য অফিস খুঁজতে উপরের সার্চ বারে টাইপ করুন।" : "Type in the search bar above to look up another office."}</span>
      </div></div></details>
    `;
    card.hidden = false;
  }

  window.hdGetAuthToken = function () {
    try {
      const isAnonJwt = (tok) => {
        try {
          const p = tok.split(".")[1];
          if (!p) return true;
          const b = p.replace(/-/g, "+").replace(/_/g, "/");
          const j = JSON.parse(atob(b));
          return !j || j.is_anonymous === true || j.role !== "authenticated";
        } catch (_) {
          return true;
        }
      };
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && /^sb-.*-auth-token$/.test(k)) {
          const parsed = JSON.parse(localStorage.getItem(k) || "null");
          if (parsed && parsed.access_token) {
            if (parsed.user && parsed.user.is_anonymous) continue;
            if (isAnonJwt(parsed.access_token)) continue;
            return parsed.access_token;
          }
        }
      }
    } catch (_) {}
    const fb = window.__wbhsAuthToken || "";
    return fb;
  };
  window.hdMaskPhone = function (num) {
    const s = String(num || "").trim();
    if (!s) return "";
    if (/X|•/i.test(s)) return s; // Already masked server-side
    const d = s.replace(/\D/g, "");
    if (d.length < 5) return "•••••";
    return d.slice(0, 2) + "X".repeat(d.length - 4) + d.slice(-2);
  };
  window.hdRevealOnePhone = async function (targetId, fieldName) {
    const el = document.getElementById(targetId);
    if (!el || !selectedRecord) return;
    const bn = lang === "bn";
    const token = window.hdGetAuthToken();
    if (!token) {
      savePendingReveal(targetId, fieldName);
      const authHint = bn
        ? "সম্পূর্ণ মোবাইল নম্বর দেখতে সাইন-ইন করুন — সাইন-ইন হলেই এই অফিসে ফিরে আসবে।"
        : "Sign in to view the full mobile number — you'll return right to this office.";
      if (typeof window.wbhsOpenAuthModal === "function") { window.wbhsOpenAuthModal("signin", authHint); return; }
      if (typeof window.openAuthModal === "function") { window.openAuthModal(); return; }
      const authBtn = document.querySelector('[onclick*="openAuth"],[onclick*="AuthModal"],#authBtn,#signInBtn');
      if (authBtn) { authBtn.click(); return; }
      alert(bn ? "সম্পূর্ণ মোবাইল নম্বর দেখতে অনুগ্রহ করে সাইন-ইন করুন।" : "Please sign in to view the full mobile number.");
      return;
    }
    const prevHtml = el.innerHTML;
    el.innerHTML = `<span style="font-size:12px;color:#64748b"><i class="fa-solid fa-spinner fa-spin"></i></span>`;
    try {
      const pDdo = String(selectedRecord.ddo_code || "").trim();
      const pHoo = String(selectedRecord.hoo_code_of_office || "").trim();
      const res = await fetch(`${SB_URL}/rest/v1/rpc/reveal_hoo_phone`, {
        method: "POST",
        headers: {
          apikey: SB_KEY,
          Authorization: "Bearer " + token,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ p_ddo_code: pDdo, p_hoo_code: pHoo })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json().catch(() => []);
      const row = (Array.isArray(rows) && rows[0]) ? rows[0] : {};
      const fullNum = String(row[fieldName] || "").trim();
      if (!fullNum) { el.textContent = bn ? "তালিকাভুক্ত নয়" : "Not listed"; return; }
      el.innerHTML = `<a href="tel:${esc(fullNum)}" style="color:#6d28d9;font-weight:700;text-decoration:none;white-space:nowrap"><i class="fa-solid fa-phone" style="font-size:11px;margin-right:4px"></i>${esc(fullNum)}</a>`;
    } catch (_) {
      el.innerHTML = prevHtml;
      alert(bn ? "নম্বর দেখতে সমস্যা হয়েছে। অনুগ্রহ করে আবার সাইন-ইন করুন।" : "Could not reveal number. Please sign in again.");
    }
  };
  window.hdEnsureEmail = async function () {
    if (!selectedRecord) return;
    const emailEl = document.getElementById("caHooEmailVal");
    const offEl = document.getElementById("caHooMobOffVal");
    const ddoEl = document.getElementById("caHooMobDdoVal");
    const pDdo = String(selectedRecord.ddo_code || "").trim();
    const pHoo = String(selectedRecord.hoo_code_of_office || "").trim();
    const pairKey = `${pDdo}||${pHoo}`;
    const bn = lang === "bn";
    const renderPhone = (el, id, fieldName, num) => {
      if (!el) return;
      const s = String(num || "").trim();
      if (!s) { el.textContent = bn ? "তালিকাভুক্ত নয়" : "Not listed"; return; }
      const isMasked = /X|•/i.test(s);
      if (!isMasked) {
        // Admin / full number already returned by server
        el.innerHTML = `<a href="tel:${esc(s)}" style="color:#6d28d9;font-weight:700;text-decoration:none;white-space:nowrap"><i class="fa-solid fa-phone" style="font-size:11px;margin-right:4px"></i>${esc(s)}</a>`;
        return;
      }
      const token = window.hdGetAuthToken();
      const icoCls = token ? "fa-solid fa-eye" : "fa-solid fa-lock";
      const tip = token ? (bn ? "নম্বর দেখুন" : "View full number") : (bn ? "দেখতে সাইন-ইন করুন" : "Sign in to view");
      el.innerHTML = `<span style="display:inline-flex;align-items:center;gap:6px"><span style="font-variant-numeric:tabular-nums;font-weight:700;color:#334155">${esc(s)}</span><button type="button" onclick="window.hdRevealOnePhone('${id}','${fieldName}')" title="${tip}" aria-label="${tip}" style="width:26px;height:26px;border:1px solid #c4b5fd;background:#f5f3ff;color:#5b21b6;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;cursor:pointer;flex-shrink:0"><i class="${icoCls}"></i></button></span>`;
    };
    const renderAll = (row) => {
      const r = row || {};
      const e = String(r.e_mail_id_of_hoo || "").trim();
      if (emailEl) {
        emailEl.innerHTML = e
          ? `<a href="mailto:${esc(e)}" style="color:#6d28d9;font-weight:700;word-break:break-all">${esc(e)}</a>`
          : (bn ? "তালিকাভুক্ত নয়" : "Not listed");
      }
      renderPhone(offEl, "caHooMobOffVal", "mobile_no_of_officer", r.mobile_no_of_officer);
      renderPhone(ddoEl, "caHooMobDdoVal", "mobile_no_of_ddo", r.mobile_no_of_ddo);
    };
    if (contactCache.has(pairKey)) {
      renderAll(contactCache.get(pairKey) || {});
      return;
    }
    try {
      const headers = { apikey: SB_KEY, "Content-Type": "application/json", Accept: "application/json" };
      const token = window.hdGetAuthToken();
      if (token) headers.Authorization = "Bearer " + token;
      const res = await fetch(`${SB_URL}/rest/v1/rpc/get_hoo_contact`, {
        method: "POST",
        headers,
        body: JSON.stringify({ p_ddo_code: pDdo, p_hoo_code: pHoo })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json().catch(() => []);
      const row = (Array.isArray(rows) && rows[0]) ? rows[0] : {};
      contactCache.set(pairKey, row);
      renderAll(row);
    } catch (_) {
      renderAll({});
    }
  };

  window.hdRevealContact = async function () {
    if (!selectedRecord) return;
    const btn = document.getElementById("caRevealContactBtn");
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> ' + (lang === "bn" ? "লোড হচ্ছে…" : "Loading…");
    }
    const pDdo = String(selectedRecord.ddo_code || "").trim();
    const pHoo = String(selectedRecord.hoo_code_of_office || "").trim();
    const pairKey = `${pDdo}||${pHoo}`;
    try {
      const res = await fetch(`${SB_URL}/rest/v1/rpc/get_hoo_contact`, {
        method: "POST",
        headers: {
          apikey: SB_KEY,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({ p_ddo_code: pDdo, p_hoo_code: pHoo })
      });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const rows = await res.json().catch(() => []);
      contactCache.set(pairKey, (Array.isArray(rows) && rows[0]) ? rows[0] : {});
      renderSelectedCard();
    } catch (err) {
      showToast((lang === "bn" ? "নম্বর লোড করা যায়নি: " : "Could not load contact: ") + (err.message || "Try again"));
      if (btn) {
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-phone"></i> ' + (lang === "bn" ? "যোগাযোগের নম্বর দেখুন" : "View Contact Details");
      }
    }
  };

  window.hdHideContact = function () {
    if (!selectedRecord) return;
    const pairKey = `${selectedRecord.ddo_code}||${selectedRecord.hoo_code_of_office}`;
    contactCache.delete(pairKey);
    renderSelectedCard();
  };

  window.hdCopy = copyText;

  function init() {
    applyLang();

    const inp = document.getElementById("caHooSearch");
    if (inp) {
      setTimeout(() => inp.focus(), 60);
      inp.addEventListener("input", function () {
        clearTimeout(searchTimer);
        const val = inp.value;
        searchTimer = setTimeout(() => searchHoo(val), 250);
      });
      inp.addEventListener("keydown", function (e) {
        const dd = document.getElementById("caHooDropdown");
        if (!dd || dd.hidden || !dropdownItems.length) {
          if (e.key === "Escape") hideDropdown();
          return;
        }
        if (e.key === "ArrowDown") {
          e.preventDefault();
          activeDdIdx = (activeDdIdx + 1) % dropdownItems.length;
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          activeDdIdx = (activeDdIdx - 1 + dropdownItems.length) % dropdownItems.length;
        } else if (e.key === "Enter" && activeDdIdx >= 0) {
          e.preventDefault();
          window.hdSelectHoo(activeDdIdx);
          return;
        } else if (e.key === "Escape") {
          hideDropdown();
          return;
        } else {
          return;
        }
        dd.querySelectorAll(".ca-dd-item").forEach((el, i) => {
          el.classList.toggle("is-active", i === activeDdIdx);
        });
      });
    }

    document.addEventListener("click", function (e) {
      if (!e.target.closest(".ca-search-box")) hideDropdown();
    });

    tryResumePendingReveal();
    bindAuthResumeWatcher(0);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

/* === WBHS Care v219_B: HOO / DDO Info & Privacy Modal === */
window.wbhsOpenHooInfoModal = function () {
  var existing = document.getElementById('wbhsHooInfoModal');
  if (existing) { existing.remove(); }
  var bn = (document.documentElement.getAttribute('lang') === 'bn' || localStorage.getItem('wbhs_lang') === 'bn');
  var ov = document.createElement('div');
  ov.id = 'wbhsHooInfoModal';
  ov.style.cssText = 'position:fixed;inset:0;z-index:10100;background:rgba(15,23,42,.52);backdrop-filter:blur(3px);display:flex;align-items:center;justify-content:center;padding:16px;';
  ov.onclick = function (e) { if (e.target === ov) ov.remove(); };
  ov.innerHTML = ''
    + '<div role="dialog" aria-modal="true" aria-label="HOO / DDO Rules and Privacy" style="width:100%;max-width:460px;background:#fff;border-radius:18px;box-shadow:0 20px 50px rgba(15,23,42,.26);overflow:hidden;font-family:Inter,system-ui,sans-serif;color:#0f172a;">'
    + '  <div style="display:flex;align-items:center;justify-content:space-between;padding:14px 16px;background:#f5f3ff;border-bottom:1px solid #ede9fe;">'
    + '    <div style="font-size:15px;font-weight:800;color:#1e1b4b;display:flex;align-items:center;gap:8px;"><i class="fa-solid fa-circle-info" style="color:#6d28d9"></i>' + (bn ? 'HOO / DDO তথ্যসূত্র ও প্রাইভেসি নিয়ম' : 'HOO / DDO Data Source &amp; Privacy') + '</div>'
    + '    <button type="button" aria-label="Close" onclick="document.getElementById(\'wbhsHooInfoModal\').remove()" style="border:0;background:#ede9fe;color:#4c1d95;width:30px;height:30px;border-radius:999px;font-size:15px;font-weight:800;cursor:pointer;">&times;</button>'
    + '  </div>'
    + '  <div style="padding:16px;display:grid;gap:11px;font-size:13px;line-height:1.5;color:#334155;">'
    + '    <div style="padding:10px 12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">'
    + '      <strong style="color:#1e1b4b;display:block;margin-bottom:3px;">' + (bn ? 'অফিসিয়াল তথ্যসূত্র' : 'Official Data Source') + '</strong>'
    +        (bn ? 'এই সমস্ত HOO / DDO অফিসের তথ্য সরকারি WBHS পোর্টাল থেকে সংগ্রহ করা হয়েছে: ' : 'All HOO / DDO office records are taken from the official West Bengal Health Scheme (WBHS) website: ')
    + '      <a href="https://healthscheme.wb.gov.in/Home/wbhs_search_hoo_codeaspx.aspx" target="_blank" rel="noopener noreferrer" style="color:#6d28d9;font-weight:700;">healthscheme.wb.gov.in</a>'
    + '    </div>'
    + '    <div style="padding:10px 12px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:12px;color:#065f46;">'
    + '      <strong style="display:block;margin-bottom:3px;">' + (bn ? 'জিরো স্টোরেজ / প্রাইভেসি-প্রথম' : 'Privacy-First (We Do Not Store Searches)') + '</strong>'
    +        (bn ? 'আমরা আপনার কোনো সার্চ, নির্বাচিত অফিস বা ব্যক্তিগত তথ্য সেভ করি না। একসাথে সম্পূর্ণ তালিকা দেখানো হয় না — মোবাইল ও ইমেইল কেবল নির্দিষ্ট একটি অফিসের জন্য চাইলে দেখানো হয়।' : 'We do NOT store, log, or track your searches or selected office details. No bulk list is displayed — contact details appear only when you view a single office.')
    + '    </div>'
    + '    <div style="padding:10px 12px;background:#fffbeb;border:1px solid #fde68a;border-radius:12px;color:#92400e;">'
    + '      <strong style="display:block;margin-bottom:3px;">' + (bn ? 'সতর্কতা' : 'Verification Notice') + '</strong>'
    +        (bn ? 'অফিসিয়াল ক্লেইম বা ফর্ম জমা দেওয়ার আগে আপনার দপ্তর বা WBHS পোর্টালে বর্তমান অফিসারের তথ্য যাচাই করে নিন।' : 'Always verify current officer designation and contact details with your office or the official WBHS portal before submitting official claims.')
    + '    </div>'
    + '    <a href="/privacy.html" style="text-align:center;color:#6d28d9;font-size:12.5px;font-weight:700;text-decoration:none;">' + (bn ? 'সম্পূর্ণ প্রাইভেসি পলিসি পড়ুন →' : 'Read full Privacy Policy →') + '</a>'
    + '  </div>'
    + '</div>';
  document.body.appendChild(ov);
};
