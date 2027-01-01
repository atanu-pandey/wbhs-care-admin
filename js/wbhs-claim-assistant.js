/* WBHS Claim Assistant — Beneficiary-Only Step-by-Step Guide (v201.1) */
(function () {
  "use strict";

  // Backward compatibility: redirect old #office deep links to dedicated page
  if (location.hash === "#office") {
    location.replace("/wbhs-hoo-ddo/");
    return;
  }

  const CHECKLIST_KEY = "wbhs_ca_checklist_v1";

  let lang = (function () {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn") ? "bn" : "en";
    } catch (_) {
      return "en";
    }
  })();

  let activePathway = "cashless";

  const PATHWAYS = {
    cashless: {
      icon: "fa-bolt",
      en: {
        title: "Cashless Treatment",
        sub: "Private empanelled hospital · Up to ₹5,00,000 (from 01.10.2026)",
        memos: ["81-F(MED)WB (17.09.2026)", "70-F(MED)WB"],
        docs: [
          { group: "req", text: "Valid WBHS Health Card / Beneficiary ID (Employee or Pensioner)" },
          { group: "req", text: "Govt. Photo ID & latest Aadhaar copy" },
          { group: "req", text: "Pre-authorisation request filed by the hospital WBHS desk" },
          { group: "cond", text: "Attending doctor's admission advice / Emergency Certificate (for emergency)" },
          { group: "req", text: "Keep discharge summary, implant stickers & final bill copy for any excess reimbursement" }
        ],
        traps:
          "Toiletries, admission/registration fees, attendant charges, gloves, PPE, sanitizers & Annexure-IV / 6586-F items are NOT covered under cashless."
      },
      bn: {
        title: "ক্যাশলেস চিকিৎসা",
        sub: "তালিকাভুক্ত বেসরকারি হাসপাতাল · সর্বোচ্চ ₹৫,০০,০০০ (০১.১০.২০২৬ থেকে)",
        memos: ["81-F(MED)WB (১৭.০৯.২০২৬)", "70-F(MED)WB"],
        docs: [
          { group: "req", text: "বৈধ WBHS হেলথ কার্ড / বেনিফিশিয়ারি আইডি (কর্মচারী বা পেনশনার)" },
          { group: "req", text: "সরকারি ফটো আইডি ও আধার কার্ডের কপি" },
          { group: "req", text: "হাসপাতালের WBHS ডেস্ক থেকে প্রি-অথরাইজেশন রিকোয়েস্ট" },
          { group: "cond", text: "ভর্তির ডাক্তারি পরামর্শ / জরুরি ক্ষেত্রে ইমার্জেন্সি সার্টিফিকেট" },
          { group: "req", text: "ডিসচার্জ সামারি, ইমপ্ল্যান্ট স্টিকার ও চূড়ান্ত বিলের কপি সংরক্ষণ করুন" }
        ],
        traps:
          "টয়লেট্রিজ, অ্যাডমিশন/রেজিস্ট্রেশন ফি, অ্যাটেনড্যান্ট চার্জ, গ্লাভস, PPE, স্যানিটাইজার এবং Annexure-IV / 6586-F আইটেম ক্যাশলেসে প্রযোজ্য নয়।"
      }
    },
    reimburse: {
      icon: "fa-file-invoice-dollar",
      en: {
        title: "Reimbursement",
        sub: "Prepare reimbursement documents (pay first, claim later)",
        memos: ["70-F(MED)WB", "104-F(MED)WB", "6586-F"],
        docs: [
          { group: "req", text: "Filled WBHS Indoor/OPD Claim Form (Forms C1–C7 as applicable)" },
          { group: "req", text: "Original final bill + itemized break-up signed by hospital authority" },
          { group: "req", text: "Original money receipts & payment proof" },
          { group: "req", text: "Discharge Summary, prescriptions & all investigation reports" },
          { group: "cond", text: "Implant/Stent invoice with batch sticker & NPPA ceiling check" },
          { group: "cond", text: "Copy of WBHS card & ECS/Bank mandate (first claim only)" }
        ],
        traps:
          "Submit claims within the prescribed time limit (6 months; condonation rules apply for delayed claims). Higher room category opted voluntarily is borne by the beneficiary."
      },
      bn: {
        title: "রিইম্বার্সমেন্ট",
        sub: "আগে বিল মেটান, পরে ক্লেইমের নথি জমা দিন",
        memos: ["70-F(MED)WB", "104-F(MED)WB", "6586-F"],
        docs: [
          { group: "req", text: "পূরণ করা WBHS ক্লেইম ফর্ম (প্রযোজ্য C1–C7 ফর্ম)" },
          { group: "req", text: "হাসপাতাল কর্তৃপক্ষের স্বাক্ষরিত মূল ফাইনাল বিল ও আইটেমাইজড ব্রেক-আপ" },
          { group: "req", text: "মূল মানি রসিদ ও পেমেন্ট প্রমাণপত্র" },
          { group: "req", text: "ডিসচার্জ সামারি, প্রেসক্রিপশন ও সব টেস্ট রিপোর্ট" },
          { group: "cond", text: "ইমপ্ল্যান্ট/স্টেন্টের ইনভয়েস ও ব্যাচ স্টিকার (NPPA সিলিং অনুযায়ী)" },
          { group: "cond", text: "WBHS কার্ডের কপি ও ECS/ব্যাংক ম্যান্ডেট (প্রথম ক্লেইমের ক্ষেত্রে)" }
        ],
        traps:
          "নির্দিষ্ট সময়সীমার মধ্যে (৬ মাস) ক্লেইম জমা দিন। নিজের পছন্দে উচ্চতর কেবিন নিলে অতিরিক্ত ভাড়া নিজেকে বহন করতে হয়।"
      }
    },
    govt: {
      icon: "fa-building-columns",
      en: {
        title: "Government Hospital",
        sub: "Referral and applicable documents",
        memos: ["70-F(MED)WB", "WBHS Referral Rules"],
        docs: [
          { group: "req", text: "WBHS Card / Employee or Pensioner ID" },
          { group: "req", text: "OPD ticket, admission bed-head ticket & discharge summary" },
          { group: "req", text: "Claim Form + original prescriptions" },
          { group: "cond", text: "Original pharmacy cash memos & outside diagnostic bills (if prescribed)" },
          { group: "cond", text: "No-stock / non-availability certificate for outside purchase where applicable" }
        ],
        traps:
          "Keep doctor-prescribed outside purchase bills stamped with hospital non-availability endorsement wherever required."
      },
      bn: {
        title: "সরকারি হাসপাতাল",
        sub: "রেফারেল এবং প্রযোজ্য নথিপত্র",
        memos: ["70-F(MED)WB", "WBHS রেফারেল নিয়ম"],
        docs: [
          { group: "req", text: "WBHS কার্ড / কর্মচারী বা পেনশনার আইডি" },
          { group: "req", text: "OPD টিকিট, ভর্তি টিকিট ও ডিসচার্জ সামারি" },
          { group: "req", text: "ক্লেইম ফর্ম ও মূল প্রেসক্রিপশন" },
          { group: "cond", text: "বাইরের ওষুধের মূল ক্যাশ মেমো ও ডায়াগনস্টিক বিল (ডাক্তার লিখলে)" },
          { group: "cond", text: "প্রয়োজন অনুযায়ী হাসপাতালের নন-অ্যাভেইলেবিলিটি সার্টিফিকেট" }
        ],
        traps:
          "বাইরে থেকে কেনা ওষুধ বা টেস্টের ক্ষেত্রে ডাক্তারের প্রেসক্রিপশন ও প্রযোজ্য ক্ষেত্রে হাসপাতালের স্ট্যাম্প অবশ্যই রাখুন।"
      }
    },
    emergency: {
      icon: "fa-truck-medical",
      en: {
        title: "Non-Empanelled Emergency",
        sub: "Emergency Certificate required",
        memos: ["WBHS Emergency Rules", "70-F(MED)WB"],
        docs: [
          { group: "req", text: "Emergency Certificate signed by attending doctor mentioning exact condition" },
          { group: "req", text: "Intimation to HOO / DDO / PSA promptly (within 48 hours of admission)" },
          { group: "req", text: "Original itemized final bill, money receipts & discharge summary" },
          { group: "cond", text: "Post-facto approval application through HOO / DDO if required" },
          { group: "info", text: "Reimbursement is strictly capped at WBHS approved ceiling rates" }
        ],
        traps:
          "Without a valid Emergency Certificate and timely intimation, non-empanelled claims face rejection or prolonged scrutiny."
      },
      bn: {
        title: "নন-এমপ্যানেল্ড জরুরি ভর্তি",
        sub: "ইমার্জেন্সি সার্টিফিকেট বাধ্যতামূলক",
        memos: ["WBHS ইমার্জেন্সি নিয়ম", "70-F(MED)WB"],
        docs: [
          { group: "req", text: "রোগের অবস্থা উল্লেখ করে ডাক্তারের স্বাক্ষরিত ইমার্জেন্সি সার্টিফিকেট" },
          { group: "req", text: "ভর্তির ৪৮ ঘণ্টার মধ্যে HOO / DDO / PSA-কে লিখিত জানানো" },
          { group: "req", text: "মূল আইটেমাইজড ফাইনাল বিল, মানি রসিদ ও ডিসচার্জ সামারি" },
          { group: "cond", text: "প্রযোজ্য ক্ষেত্রে HOO / DDO-এর মাধ্যমে পোস্ট-ফ্যাক্টো অনুমোদন" },
          { group: "info", text: "রিইম্বার্সমেন্ট কেবলমাত্র WBHS অনুমোদিত সিলিং রেট পর্যন্ত সীমাবদ্ধ" }
        ],
        traps:
          "বৈধ ইমার্জেন্সি সার্টিফিকেট ও সময়মতো ইনটিমেশন না থাকলে নন-এমপ্যানেল্ড ক্লেইম বাতিল বা আটকে যেতে পারে।"
      }
    }
  };

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (m) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[m]));
  }

  function getChecklistState() {
    try {
      return JSON.parse(localStorage.getItem(CHECKLIST_KEY) || "{}") || {};
    } catch (_) {
      return {};
    }
  }

  function saveChecklistState(st) {
    try { localStorage.setItem(CHECKLIST_KEY, JSON.stringify(st)); } catch (_) {}
  }

  function applyLang() {
    const bn = lang === "bn";
    document.querySelectorAll(".ca-lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === lang);
    });
    document.querySelectorAll("[data-en]").forEach((el) => {
      el.textContent = bn ? (el.dataset.bn || el.dataset.en) : el.dataset.en;
    });
    renderPathways();
  }

  window.caSetLang = function (l) {
    lang = l === "bn" ? "bn" : "en";
    try { localStorage.setItem("wbhs_ui_lang_v1", lang); } catch (_) {}
    applyLang();
  };

  function groupLabel(group) {
    const bn = lang === "bn";
    if (group === "req") return bn ? "আবশ্যিক" : "Required";
    if (group === "cond") return bn ? "প্রযোজ্য হলে" : "Conditional";
    return bn ? "গুরুত্বপূর্ণ তথ্য" : "Important";
  }

  function renderPathways() {
    const grid = document.getElementById("caPathwayGrid");
    const checklistHost = document.getElementById("caPathwayChecklist");
    const trapsHost = document.getElementById("caPathwayTraps");
    if (!grid || !checklistHost || !trapsHost) return;

    grid.innerHTML = Object.entries(PATHWAYS).map(([key, item]) => {
      const t = item[lang];
      return `
        <button type="button" class="ca-path-btn ${key === activePathway ? "active" : ""}" onclick="caPickPathway('${key}')">
          <span class="ca-path-ico"><i class="fa-solid ${item.icon}"></i></span>
          <strong>${esc(t.title)}</strong>
          <span>${esc(t.sub)}</span>
        </button>
      `;
    }).join("");

    const cur = PATHWAYS[activePathway][lang];
    const checks = getChecklistState();

    const listHtml = cur.docs.map((doc, idx) => {
      const k = activePathway + "_" + idx;
      const done = !!checks[k];
      return `
        <label class="ca-check-item ${done ? "is-done" : ""}">
          <input type="checkbox" ${done ? "checked" : ""} onchange="caToggleCheck('${k}', this)" />
          <span class="ca-check-text">
            <span>${esc(doc.text)}</span>
            <small class="ca-tag ca-tag-${doc.group}">${esc(groupLabel(doc.group))}</small>
          </span>
        </label>
      `;
    }).join("");

    checklistHost.innerHTML = `
      <div class="ca-memo-pills" style="margin-bottom:12px">
        ${cur.memos.map((m) => `<span class="ca-memo-pill"><i class="fa-solid fa-file-shield"></i> ${esc(m)}</span>`).join("")}
      </div>
      <div class="ca-checklist">${listHtml}</div>
    `;

    trapsHost.innerHTML = `
      <div class="ca-trap-box">
        <strong><i class="fa-solid fa-triangle-exclamation"></i> ${lang === "bn" ? "অগ্রহণযোগ্য খরচ ও সতর্কতা:" : "Inadmissible Items & Caution:"}</strong>
        <span>${esc(cur.traps)}</span>
      </div>
    `;
  }

  window.caPickPathway = function (key) {
    if (!PATHWAYS[key]) return;
    activePathway = key;
    renderPathways();
  };

  window.caToggleCheck = function (key, input) {
    const st = getChecklistState();
    st[key] = !!input.checked;
    saveChecklistState(st);
    input.closest(".ca-check-item")?.classList.toggle("is-done", !!input.checked);
  };

  function init() {
    applyLang();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();


/* === v208: Signature/Delay Rule Boxes + 2-Free-Case Login Gate === */
(function () {
  "use strict";
  const USAGE_KEY = "wbhs_ca_usage_count_v1";
  const FREE_LIMIT = 2;

  function isBn() {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn");
    } catch (_) { return false; }
  }

  function injectGuidanceBoxes() {
    const det = document.getElementById("caPathwayDetail");
    if (!det || det.querySelector(".ca-rule-strip")) return;
    const bn = isBn();
    const sigBox = document.createElement("div");
    sigBox.className = "ca-rule-strip";
    sigBox.innerHTML = bn
      ? "<strong>সই ও সিল চেক (ব্যবহারকারী ও ক্লার্কদের জন্য):</strong> প্রেসক্রিপশন, ডিসচার্জ সামারি, বিল ও ইমার্জেন্সি সার্টিফিকেটে <strong>ডাক্তার / হাসপাতালের সই ও সিল</strong> থাকতে হবে। ক্লেইম ফর্ম (C1–C7)-এ <strong>আবেদনকারী ও প্রযোজ্য ক্ষেত্রে HOO-এর সই ও সিল</strong> যাচাই করুন।"
      : "<strong>Signature &amp; Seal Check (For Users &amp; Clerks):</strong> Ensure <strong>Doctor / Hospital signature &amp; seal</strong> on prescriptions, discharge summary, itemized bills &amp; emergency certificates. Verify <strong>Applicant &amp; HOO signature/seal</strong> on Claim Forms (C1–C7) where required.";
    const delBox = document.createElement("div");
    delBox.className = "ca-rule-strip ca-delay-strip";
    delBox.innerHTML = bn
      ? "<strong>বিলম্ব মকুবের নিয়ম (Delay Condonation — 67-F / 72-F / 127-F):</strong> স্বাভাবিক সময়সীমা <strong>৬ মাস</strong>। ৬ মাস–১ বছর বিলম্বে <strong>Head of Administrative Department</strong> এবং ১ বছরের বেশি বিলম্বে Administrative Dept. হয়ে <strong>WBHS Authority / Medical Cell (Finance Dept.)</strong>-এর অনুমোদন প্রয়োজন।"
      : "<strong>Delay Condonation Rule (67-F / 72-F / 127-F):</strong> Normal submission window is <strong>6 months</strong>. Delay of <strong>6 months–1 year</strong> goes to the <strong>Head of Administrative Department</strong>; delay <strong>over 1 year</strong> requires forwarding via Administrative Dept. to the <strong>WBHS Authority / Medical Cell (Finance Dept.)</strong>.";
    det.appendChild(sigBox);
    det.appendChild(delBox);
  }

  function wrapPathwayWithGate() {
    if (typeof window.caPickPathway !== "function" || window.caPickPathway.__v208Wrapped) return;
    const orig = window.caPickPathway;
    const wrapped = async function () {
      try {
        let count = parseInt(localStorage.getItem(USAGE_KEY) || "0", 10) || 0;
        let loggedIn = false;
        if (window.atySupabase && window.atySupabase.auth && window.atySupabase.auth.getSession) {
          const { data } = await window.atySupabase.auth.getSession();
          loggedIn = !!(data && data.session && data.session.user);
        }
        if (!loggedIn && count >= FREE_LIMIT) {
          const bn = isBn();
          if (typeof window.wbhsToast === "function") {
            window.wbhsToast(bn ? "২টি ফ্রি চেকের পর লগইন প্রয়োজন" : "Please sign in to continue after 2 free cases");
          }
          if (typeof window.openAuthModal === "function") {
            window.openAuthModal("signin");
          } else if (typeof window.showPage === "function") {
            window.showPage("profile");
          }
          return;
        }
        if (!loggedIn) {
          localStorage.setItem(USAGE_KEY, String(count + 1));
        }
      } catch (_) {}
      const res = orig.apply(this, arguments);
      setTimeout(injectGuidanceBoxes, 60);
      return res;
    };
    wrapped.__v208Wrapped = true;
    window.caPickPathway = wrapped;
  }

  const mo = new MutationObserver(injectGuidanceBoxes);
  function start() {
    wrapPathwayWithGate();
    injectGuidanceBoxes();
    const det = document.getElementById("caPathwayDetail");
    if (det) mo.observe(det, { childList: true, subtree: false });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
  setTimeout(start, 600);
})();


/* === v209: OPD / IPD Document Checklist Toggle + Bill with GST + Concise Inadmissible Note === */
(function () {
  "use strict";
  let careMode = "ipd"; // "ipd" | "opd"
  const CARE_KEY = "wbhs_ca_caremode_v1";

  function isBn() {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn");
    } catch (_) { return false; }
  }

  const DOCS_BY_MODE = {
    ipd: {
      en: [
        { text: "Valid WBHS Health Card / Beneficiary ID (Employee or Pensioner) + Govt. Photo ID", tag: "Required" },
        { text: "Doctor's Admission Advice / Referral Slip (Emergency Certificate for non-empanelled / emergency)", tag: "Required" },
        { text: "Final Hospital Bill with itemized break-up, signed & sealed by hospital authority", tag: "Required" },
        { text: "Original Pharmacy / Implant / Consumable Tax Invoice (Bill with GST & Drug License No.)", tag: "GST Bill" },
        { text: "Original Money Receipts & payment proof (matching bill total)", tag: "Required" },
        { text: "Discharge Summary with clinical diagnosis, procedures & date/time of admission-discharge", tag: "Required" },
        { text: "All Investigation Reports (Pathology / Radiology) with original advice & prescriptions", tag: "Required" },
        { text: "Implant / Stent batch sticker, invoice & NPPA ceiling check (if applicable)", tag: "Conditional" },
        { text: "Filled Claim Form (C1–C7 as applicable) + ECS/Bank Mandate + Signature & Seal", tag: "Form" }
      ],
      bn: [
        { text: "বৈধ WBHS হেলথ কার্ড / বেনিফিশিয়ারি আইডি ও সরকারি ফটো আইডি", tag: "আবশ্যক" },
        { text: "ডাক্তারের ভর্তির পরামর্শ / রেফারেল স্লিপ (জরুরি ক্ষেত্রে Emergency Certificate)", tag: "আবশ্যক" },
        { text: "হাসপাতালের সই ও সিলসহ itemized চূড়ান্ত বিল (Final Hospital Bill)", tag: "আবশ্যক" },
        { text: "ওষুধ / ইমপ্ল্যান্ট / কনজিউমেবলসের আসল Tax Invoice (GST বিল ও Drug License নম্বরসহ)", tag: "GST বিল" },
        { text: "আসল মানি রসিদ ও পেমেন্ট প্রমাণ (বিলের মোট টাকার সাথে মিল থাকতে হবে)", tag: "আবশ্যক" },
        { text: "ডিসচার্জ সামারি (রোগ নির্ণয়, চিকিৎসা ও ভর্তি-ছুটির তারিখ/সময়সহ)", tag: "আবশ্যক" },
        { text: "সমস্ত টেস্ট রিপোর্ট (প্যাথলজি / রেডিওলজি) ও ডাক্তারের প্রেসক্রিপশন", tag: "আবশ্যক" },
        { text: "ইমপ্ল্যান্ট / স্টেন্টের ব্যাচ স্টিকার ও ইনভয়েস (প্রযোজ্য ক্ষেত্রে)", tag: "শর্তসাপেক্ষ" },
        { text: "পূরণ করা ক্লেইম ফর্ম (C1–C7) + ECS/ব্যাংক ম্যান্ডেট + সই ও সিল", tag: "ফর্ম" }
      ]
    },
    opd: {
      en: [
        { text: "Valid WBHS Health Card / Beneficiary ID (Employee or Pensioner)", tag: "Required" },
        { text: "Original OPD Prescription clearly showing Patient Name, Date, Diagnosis & Doctor's Reg. No. + Seal", tag: "Required" },
        { text: "Original Medicine Tax Invoice / Bill with GST & Drug License No. (matching prescription)", tag: "GST Bill" },
        { text: "Original Diagnostic / Lab Test Bills with GST (if any) & corresponding Test Reports", tag: "GST Bill" },
        { text: "Original Money Receipts & payment proof", tag: "Required" },
        { text: "Filled OPD Claim Form + Applicant & HOO Signature/Seal (where required)", tag: "Form" },
        { text: "ECS / Bank details copy & Delay Condonation letter if submitted after 6 months", tag: "Conditional" }
      ],
      bn: [
        { text: "বৈধ WBHS হেলথ কার্ড / বেনিফিশিয়ারি আইডি", tag: "আবশ্যক" },
        { text: "রোগীর নাম, তারিখ, রোগ নির্ণয় ও ডাক্তারের রেজিস্ট্রেশন নম্বর/সিলসহ আসল OPD প্রেসক্রিপশন", tag: "আবশ্যক" },
        { text: "ওষুধের আসল Tax Invoice / GST বিল (Drug License নম্বরসহ, প্রেসক্রিপশনের সাথে মিল থাকতে হবে)", tag: "GST বিল" },
        { text: "প্যাথলজি / ডায়াগনস্টিক টেস্টের আসল GST বিল ও টেস্ট রিপোর্ট", tag: "GST বিল" },
        { text: "আসল মানি রসিদ ও পেমেন্ট প্রমাণ", tag: "আবশ্যক" },
        { text: "পূরণ করা OPD ক্লেইম ফর্ম + আবেদনকারী ও HOO-এর সই ও সিল (প্রযোজ্য ক্ষেত্রে)", tag: "ফর্ম" },
        { text: "ECS / ব্যাংক বিবরণী এবং ৬ মাসের পর জমা দিলে Delay Condonation চিঠি", tag: "শর্তসাপেক্ষ" }
      ]
    }
  };

  function getChecks() {
    try { return JSON.parse(localStorage.getItem(CARE_KEY) || "{}"); } catch (_) { return {}; }
  }
  window.caToggleCareCheck = function (k, el) {
    const st = getChecks();
    st[k] = !!el.checked;
    try { localStorage.setItem(CARE_KEY, JSON.stringify(st)); } catch (_) {}
    const lbl = el.closest(".ca-check-item");
    if (lbl) lbl.classList.toggle("is-done", !!el.checked);
  };
  window.caSetCareMode = function (mode) {
    careMode = mode === "opd" ? "opd" : "ipd";
    renderCareChecklist();
    renderConciseTrap();
  };

  function renderCareChecklist() {
    const host = document.getElementById("caPathwayChecklist");
    if (!host) return;
    const bn = isBn();
    const list = DOCS_BY_MODE[careMode][bn ? "bn" : "en"];
    const st = getChecks();
    const itemsHtml = list.map((d, i) => {
      const k = careMode + "_" + i;
      const done = !!st[k];
      const tagCls = d.tag === "GST Bill" || d.tag === "GST বিল"
        ? "background:#fef3c7;color:#92400e;border:1px solid #fde68a;"
        : (d.tag === "Conditional" || d.tag === "শর্তসাপেক্ষ"
          ? "background:#ede9fe;color:#5b21b6;"
          : "background:#ecfdf5;color:#047857;");
      return `<label class="ca-check-item ${done ? "is-done" : ""}">
        <input type="checkbox" ${done ? "checked" : ""} onchange="caToggleCareCheck('${k}', this)" />
        <span class="ca-check-text">
          <span>${d.text}</span>
          <small class="ca-tag" style="${tagCls}">${d.tag}</small>
        </span>
      </label>`;
    }).join("");

    host.innerHTML = `
      <div class="ca-care-tabs no-print" role="tablist" aria-label="OPD or IPD">
        <button type="button" class="ca-care-tab ${careMode === "ipd" ? "active" : ""}" onclick="caSetCareMode('ipd')">${bn ? "IPD (ভর্তি / ইনডোর)" : "IPD (Indoor / Admission)"}</button>
        <button type="button" class="ca-care-tab ${careMode === "opd" ? "active" : ""}" onclick="caSetCareMode('opd')">${bn ? "OPD (আউটডোর / প্রেসক্রিপশন)" : "OPD (Outpatient)"}</button>
      </div>
      ${careMode === "opd" ? `<div class="ca-opd24-strip no-print">
        <span><i class="fa-solid fa-stethoscope" style="color:#6d28d9;margin-right:6px"></i>${bn
          ? "আপনার রোগটি কি <strong>২৪টি OPD রোগের</strong> তালিকায় আছে? নিচের বাটনে সম্পূর্ণ তালিকা দেখুন।"
          : "Check if your illness is covered under the official <strong>24 OPD Diseases</strong> list (Clause 7(1), Memo 76-F(MED)WB)."}</span>
        <button type="button" class="ca-btn ca-btn-outline" style="padding:5px 12px;font-size:12px" onclick="window.wbhsOpenOpd24Modal&&window.wbhsOpenOpd24Modal()">
          <i class="fa-solid fa-circle-info"></i> ${bn ? "২৪টি OPD রোগ দেখুন" : "See 24 OPD Diseases"}
        </button>
      </div>` : ""}
      <div class="ca-checklist">${itemsHtml}</div>
    `;
  }

  function renderConciseTrap() {
    const host = document.getElementById("caPathwayTraps");
    if (!host) return;
    const bn = isBn();
    host.innerHTML = `
      <div class="ca-trap-box" style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px">
        <span><i class="fa-solid fa-circle-info"></i> ${bn
          ? "কোন খরচগুলো প্রযোজ্য (Admissible) ও কোনগুলো বাদ যাবে (Inadmissible), তা জমা দেওয়ার আগে <strong>Inadmissible Items</strong> সেকশনে দেখে নিন।"
          : "Check payable vs. non-payable items (Annexure-IV / 6586-F) in the <strong>Inadmissible Items</strong> section before submitting."}</span>
        <button type="button" class="ca-btn ca-btn-outline" style="padding:6px 12px;font-size:12.5px" onclick="if(typeof showPage==='function')showPage('inadmissible');">
          <i class="fa-solid fa-ban"></i> ${bn ? "Inadmissible দেখুন" : "Open Inadmissible Items"}
        </button>
      </div>
    `;
  }

  function hook() {
    if (typeof window.caPickPathway === "function" && !window.caPickPathway.__v209CareHook) {
      const orig = window.caPickPathway;
      const wrapped = function () {
        const r = orig.apply(this, arguments);
        setTimeout(() => { renderCareChecklist(); renderConciseTrap(); }, 40);
        return r;
      };
      wrapped.__v209CareHook = true;
      window.caPickPathway = wrapped;
    }
    renderCareChecklist();
    renderConciseTrap();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", hook);
  else hook();
  setTimeout(hook, 700);
})();

;(function(){
  function addDdoLink(){
    var root = document.querySelector(".ca-shell, #claimAssistantPage, #claimAssistantWrap");
    if (!root || root.querySelector(".wbhs-ddo-search-link")) return;
    var bar = document.createElement("div");
    bar.className = "wbhs-ddo-search-link no-print";
    bar.style.cssText = "margin:16px auto 6px;text-align:center;font-size:13px;";
    bar.innerHTML = '<a href="/wbhs-hoo-ddo/" onclick="if(typeof showPage===\'function\'){showPage(\'hooddo\');return false;}" style="display:inline-flex;align-items:center;gap:6px;padding:8px 16px;border-radius:999px;background:#f5f3ff;border:1px solid #ddd6fe;color:#5b21b6;font-weight:700;text-decoration:none;">Know your DDO / HOO (Search Directory) &rarr;</a>';
    root.appendChild(bar);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addDdoLink);
  else addDdoLink();
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(addDdoLink).observe(document.body, { childList: true, subtree: true });
  }
})();
