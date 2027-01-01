/* WBHS Claim Scrutiny Assistant (v201.3)
 * Fixes F-001 (Mandatory NO remarks), F-002 (Memo ref validation),
 * F-003 (Multi-claim drafts), F-004 (Full print), F-005 (Manual review alerts),
 * F-006 (100% Bengali translations), F-007 (Mandatory/Conditional tags),
 * F-009 (Privacy controls + 7-day auto-expiry + Export/Import JSON).
 */
(function () {
  "use strict";

  const STORE_KEY = "wbhs_claim_scrutiny_drafts_v1";
  const LEGACY_KEY = "wbhs_claim_scrutiny_v1";
  const TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7-day auto-expiry

  let lang = (function () {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn") ? "bn" : "en";
    } catch (_) {
      return "en";
    }
  })();

  let activeModule = "prelim";
  let activeStageIdx = 0;

  // Each item: [en, bn, cls ("M"|"C"), whenEn, whenBn]
  const STAGES = [
    {
      id: "s1", module: "prelim", num: 1,
      en: "Employee / Beneficiary Verification", bn: "কর্মচারী / বেনিফিশিয়ারি যাচাই",
      noteEn: "If Patient and Employee names differ, verify relationship and beneficiary eligibility.",
      noteBn: "রোগী ও কর্মচারীর নাম আলাদা হলে সম্পর্ক ও বেনিফিশিয়ারি যোগ্যতা অবশ্যই যাচাই করুন।",
      items: [
        ["Claimant name matches WBHS card / relevant beneficiary record?", "দাবিদারের নাম WBHS কার্ড / বেনিফিশিয়ারি রেকর্ডের সঙ্গে মিলেছে?", "M", "", ""],
        ["Patient name appears in WBHS beneficiary list?", "রোগীর নাম WBHS বেনিফিশিয়ারি তালিকায় আছে?", "M", "", ""],
        ["Relationship between Patient and Employee/Pensioner verified?", "রোগীর সঙ্গে কর্মচারী/পেনশনারের সম্পর্ক যাচাই হয়েছে?", "C", "When patient ≠ employee", "রোগী ও কর্মচারী আলাদা হলে"],
        ["WBHS card / beneficiary identification copy attached?", "WBHS কার্ড / বেনিফিশিয়ারি পরিচয়পত্রের কপি সংযুক্ত আছে?", "M", "", ""],
        ["Employee / Pensioner identity & required service particulars verified?", "কর্মচারী / পেনশনারের পরিচয় ও প্রয়োজনীয় চাকরির তথ্য যাচাই হয়েছে?", "M", "", ""],
        ["Claimant bank details & supporting proof attached?", "দাবিদারের ব্যাংক তথ্য ও প্রয়োজনীয় প্রমাণপত্র সংযুক্ত আছে?", "C", "First claim / IFMS update", "প্রথম ক্লেইম বা IFMS আপডেটে"]
      ]
    },
    {
      id: "s2", module: "prelim", num: 2,
      en: "Prescription & Medical Advice Verification", bn: "প্রেসক্রিপশন ও ডাক্তারি পরামর্শ যাচাই",
      noteEn: "Match every prescribed medicine against submitted bills where applicable.",
      noteBn: "প্রযোজ্য ক্ষেত্রে প্রেসক্রিপশনের প্রতিটি ওষুধের নাম বিলের সঙ্গে মেলাতে হবে।",
      items: [
        ["Patient name clearly written on Prescription?", "প্রেসক্রিপশনে রোগীর নাম স্পষ্টভাবে লেখা আছে?", "M", "", ""],
        ["Date mentioned on Prescription?", "প্রেসক্রিপশনে তারিখ উল্লেখ আছে?", "M", "", ""],
        ["Prescribing Doctor's name mentioned?", "চিকিৎসকের নাম উল্লেখ আছে?", "M", "", ""],
        ["Doctor's signature / authentication present?", "চিকিৎসকের স্বাক্ষর / অনুমোদন রয়েছে?", "M", "", ""],
        ["Doctor's speciality / registration details present as required?", "প্রয়োজন অনুযায়ী চিকিৎসকের বিশেষজ্ঞতা / রেজিস্ট্রেশন নম্বর রয়েছে?", "C", "Specialist / Annexure-I", "স্পেশালিস্ট বা Annexure-I ক্ষেত্রে"],
        ["Prescribed medicine names clearly legible?", "প্রেসক্রিপশনের ওষুধের নাম পরিষ্কারভাবে পড়া যাচ্ছে?", "M", "", ""],
        ["Medical advice for investigation / diagnostic test attached?", "টেস্ট / ডায়াগনস্টিক পরীক্ষার ডাক্তারি পরামর্শ সংযুক্ত আছে?", "C", "If tests are claimed", "টেস্টের খরচ দাবি করলে"],
        ["No discrepancy between prescribed treatment and actual treatment?", "নির্ধারিত চিকিৎসা ও প্রকৃত চিকিৎসার মধ্যে কোনও অসঙ্গতি নেই?", "M", "", ""]
      ]
    },
    {
      id: "s3", module: "prelim", num: 3,
      en: "Hospital Admission & Discharge Verification", bn: "হাসপাতালে ভর্তি ও ছুটি যাচাই",
      items: [
        ["Hospital name and address mentioned?", "হাসপাতালের নাম ও ঠিকানা উল্লেখ আছে?", "M", "", ""],
        ["Hospital empanelment / applicable eligibility verified?", "হাসপাতালের এমপ্যানেলমেন্ট / প্রযোজ্য যোগ্যতা যাচাই হয়েছে?", "C", "Empanelled / enlisted claims", "এমপ্যানেল্ড বা এনলিস্টেড ক্ষেত্রে"],
        ["Admission date mentioned?", "ভর্তির তারিখ উল্লেখ আছে?", "M", "", ""],
        ["Discharge date mentioned?", "ছুটির তারিখ উল্লেখ আছে?", "M", "", ""],
        ["Discharge Summary attached?", "ডিসচার্জ সামারি সংযুক্ত আছে?", "M", "", ""],
        ["Patient name on Discharge Summary matches the bill?", "ডিসচার্জ সামারিতে রোগীর নাম বিলের সঙ্গে মিলেছে?", "M", "", ""],
        ["Diagnosis clearly recorded?", "রোগ নির্ণয় (Diagnosis) স্পষ্টভাবে উল্লেখ আছে?", "M", "", ""],
        ["Treatment / Operation details recorded?", "চিকিৎসা / অপারেশনের বিবরণ উল্লেখ আছে?", "C", "For IPD / procedural claims", "IPD বা অপারেশন ক্ষেত্রে"],
        ["Discharge Summary authorised / authenticated?", "ডিসচার্জ সামারি অনুমোদিত / স্বাক্ষরিত?", "M", "", ""],
        ["No discrepancy between admission and discharge dates?", "ভর্তি ও ছুটির তারিখের মধ্যে কোনও অসঙ্গতি নেই?", "M", "", ""]
      ]
    },
    {
      id: "s4", module: "prelim", num: 4,
      en: "Investigation & Diagnostic Reports", bn: "টেস্ট ও ডায়াগনস্টিক রিপোর্ট যাচাই",
      items: [
        ["Investigation report attached?", "টেস্ট / ডায়াগনস্টিক রিপোর্ট সংযুক্ত আছে?", "C", "If tests are claimed", "টেস্ট দাবি করলে"],
        ["Patient name appears on report?", "রিপোর্টে রোগীর নাম রয়েছে?", "C", "If tests are claimed", "টেস্ট দাবি করলে"],
        ["Investigation date mentioned?", "পরীক্ষার তারিখ উল্লেখ আছে?", "C", "If tests are claimed", "টেস্ট দাবি করলে"],
        ["Investigation matches doctor's advice / prescription?", "ডাক্তারের পরামর্শ / প্রেসক্রিপশনের সঙ্গে টেস্ট মিলছে?", "C", "If tests are claimed", "টেস্ট দাবি করলে"],
        ["Investigation bill matches submitted report?", "টেস্টের বিল ও জমা দেওয়া রিপোর্টের মধ্যে মিল আছে?", "C", "If tests are claimed", "টেস্ট দাবি করলে"]
      ]
    },
    {
      id: "s5", module: "prelim", num: 5,
      en: "Medicine & Pharmacy Bill Verification", bn: "ওষুধ ও ফার্মেসি বিল যাচাই",
      items: [
        ["Patient name / identifiable linkage on medicine bill?", "ওষুধের বিলে রোগীর নাম / শনাক্তযোগ্য তথ্য আছে?", "C", "If medicines claimed", "ওষুধ দাবি করলে"],
        ["Bill date consistent with treatment period?", "বিলের তারিখ চিকিৎসার সময়কালের সঙ্গে সামঞ্জস্যপূর্ণ?", "M", "", ""],
        ["Medicine appears on prescription?", "বিলের ওষুধ প্রেসক্রিপশনে রয়েছে?", "C", "If medicines claimed", "ওষুধ দাবি করলে"],
        ["Medicine name and quantity match?", "ওষুধের নাম ও পরিমাণ মিলেছে?", "C", "If medicines claimed", "ওষুধ দাবি করলে"],
        ["Checked for duplicate medicine bills?", "ডুপ্লিকেট ওষুধের বিল জমা পড়েছে কি না পরীক্ষা হয়েছে?", "M", "", ""],
        ["Bill number and date present on pharmacy bill?", "ফার্মেসি বিলে বিল নম্বর ও তারিখ রয়েছে?", "M", "", ""],
        ["Payment proof attached for pharmacy bill where needed?", "প্রয়োজন অনুযায়ী ফার্মেসি বিলের পেমেন্ট প্রমাণপত্র রয়েছে?", "C", "Reimbursement claims", "রিইম্বার্সমেন্ট ক্ষেত্রে"],
        ["Applicable inadmissible medicines / items separated?", "অগ্রহণযোগ্য ওষুধ / আইটেম আলাদা করা হয়েছে?", "C", "If non-payable items exist", "অগ্রহণযোগ্য আইটেম থাকলে"]
      ]
    },
    {
      id: "s6", module: "prelim", num: 6,
      en: "Financial Bill & Payment Verification", bn: "আর্থিক বিল ও পেমেন্ট যাচাই",
      items: [
        ["Original / acceptable hospital bill attached?", "মূল / গ্রহণযোগ্য হাসপাতালের বিল সংযুক্ত আছে?", "M", "", ""],
        ["Patient name correct on final bill?", "চূড়ান্ত বিলে রোগীর নাম সঠিক?", "M", "", ""],
        ["Bill number and date mentioned?", "বিল নম্বর ও তারিখ উল্লেখ আছে?", "M", "", ""],
        ["Item-wise bill breakup available?", "আইটেম অনুযায়ী বিলের বিস্তারিত ব্রেক-আপ আছে?", "M", "", ""],
        ["Gross amount and net amount verified?", "মোট (Gross) ও নিট (Net) পরিমাণ যাচাই হয়েছে?", "M", "", ""],
        ["Receipt / payment proof attached?", "রসিদ / পেমেন্ট প্রমাণপত্র সংযুক্ত আছে?", "M", "", ""],
        ["Advance payment and final adjustment reconciled?", "অগ্রিম পেমেন্ট ও চূড়ান্ত সমন্বয় মিলেছে?", "C", "If advance drawn", "অগ্রিম নেওয়া হলে"],
        ["Refund / discount / concession adjusted?", "রিফান্ড / ডিসকাউন্ট / ছাড় সমন্বয় হয়েছে?", "C", "If applicable", "প্রযোজ্য হলে"],
        ["Checked for duplicate claim of same expense?", "একই খরচের ডুপ্লিকেট ক্লেইম আছে কি না পরীক্ষা হয়েছে?", "M", "", ""],
        ["Calculation sheet prepared?", "হিসাবের বিবরণী (Calculation Sheet) প্রস্তুত হয়েছে?", "M", "", ""]
      ]
    },
    {
      id: "s7", module: "financial", num: 7, requiresMemo: false,
      en: "WBHS Rate & Admissibility Verification", bn: "WBHS রেট ও অনুমোদনযোগ্যতা যাচাই",
      noteEn: "Mandatory: Record the applicable Memo / Order reference for every answered financial check.",
      noteBn: "বাধ্যতামূলক: প্রতিটি উত্তর দেওয়া আর্থিক যাচাইয়ের পাশে প্রযোজ্য মেমো / অর্ডার রেফারেন্স উল্লেখ করুন।",
      items: [
        ["Applicable WBHS rate / package identified?", "প্রযোজ্য WBHS রেট / প্যাকেজ চিহ্নিত হয়েছে?", "M", "", ""],
        ["Hospital class verified?", "হাসপাতালের ক্লাস যাচাই হয়েছে?", "C", "Empanelled hospitals", "এমপ্যানেল্ড হাসপাতালের ক্ষেত্রে"],
        ["Applicable city tier verified?", "প্রযোজ্য শহরের টিয়ার (X/Y/Z) যাচাই হয়েছে?", "C", "Empanelled hospitals", "এমপ্যানেল্ড হাসপাতালের ক্ষেত্রে"],
        ["Applicable room entitlement checked?", "প্রযোজ্য রুম / বেড এন্টাইটেলমেন্ট যাচাই হয়েছে?", "C", "IPD admissions", "IPD ভর্তির ক্ষেত্রে"],
        ["Package / Non-package treatment correctly identified?", "প্যাকেজ ও নন-প্যাকেজ চিকিৎসা সঠিকভাবে চিহ্নিত হয়েছে?", "M", "", ""],
        ["Multiple procedure rules checked where applicable?", "প্রযোজ্য ক্ষেত্রে একাধিক প্রসিডিওরের নিয়ম যাচাই হয়েছে?", "C", "Multiple procedures", "একাধিক প্রসিডিওর থাকলে"],
        ["Inadmissible items identified separately?", "অগ্রহণযোগ্য আইটেম আলাদাভাবে চিহ্নিত হয়েছে?", "M", "", ""],
        ["Excess / non-admissible charges calculated separately?", "অতিরিক্ত / অগ্রহণযোগ্য খরচ আলাদাভাবে হিসাব করা হয়েছে?", "M", "", ""],
        ["Applicable memo / order reference recorded?", "প্রযোজ্য মেমো / সরকারি অর্ডারের রেফারেন্স লিপিবদ্ধ হয়েছে?", "M", "", ""],
        ["Difference between claimed & admissible amount calculated?", "দাবিকৃত ও অনুমোদনযোগ্য টাকার পার্থক্য হিসাব করা হয়েছে?", "M", "", ""]
      ]
    },
    {
      id: "s8", module: "prelim", num: 8,
      en: "Referral & Special Permission", bn: "রেফারেল ও বিশেষ অনুমতি",
      items: [
        ["Checked whether referral / permission was required?", "রেফারেল বা পূর্বানুমতির প্রয়োজন ছিল কি না যাচাই হয়েছে?", "M", "", ""],
        ["Required referral document attached?", "প্রয়োজনীয় রেফারেল নথি সংযুক্ত আছে?", "C", "When referral applies", "রেফারেল প্রযোজ্য হলে"],
        ["Supporting evidence attached for emergency treatment?", "জরুরি চিকিৎসার ক্ষেত্রে সমর্থনকারী প্রমাণ সংযুক্ত আছে?", "C", "Non-empanelled emergency", "নন-এমপ্যানেল্ড জরুরি ক্ষেত্রে"],
        ["Applicable prior approval / sanction attached?", "প্রযোজ্য পূর্বানুমোদন / স্যাংশন সংযুক্ত আছে?", "C", "Outside state / special", "রাজ্যের বাইরে বা বিশেষ ক্ষেত্রে"],
        ["Supporting order / justification attached for special case?", "বিশেষ ক্ষেত্রের সমর্থনকারী অর্ডার / যৌক্তিকতা সংযুক্ত আছে?", "C", "Special cases only", "বিশেষ ক্ষেত্র হলে"]
      ]
    },
    {
      id: "s9", module: "prelim", num: 9,
      en: "Claim Form & Administrative Documents", bn: "ক্লেইম ফর্ম ও প্রশাসনিক নথি",
      items: [
        ["Prescribed claim form properly filled?", "নির্ধারিত ক্লেইম ফর্ম সঠিকভাবে পূরণ করা হয়েছে?", "M", "", ""],
        ["Employee / Pensioner signature present?", "কর্মচারী / পেনশনারের স্বাক্ষর রয়েছে?", "M", "", ""],
        ["Declaration complete?", "ঘোষণাপত্র (Declaration) সম্পূর্ণ?", "M", "", ""],
        ["Required forwarding / verification certificate attached?", "প্রয়োজনীয় ফরোয়ার্ডিং / যাচাই সার্টিফিকেট সংযুক্ত আছে?", "C", "Where required", "প্রযোজ্য ক্ষেত্রে"],
        ["HOO / DDO particulars verified?", "HOO / DDO সংক্রান্ত তথ্য সঠিক আছে?", "M", "", ""],
        ["Index of required enclosures attached?", "সংযুক্ত নথির তালিকা (Index) দেওয়া আছে?", "C", "Multi-page claims", "একাধিক নথির ক্ষেত্রে"],
        ["Required original documents / acceptable copies received?", "প্রয়োজনীয় মূল নথি / গ্রহণযোগ্য কপি পাওয়া গেছে?", "M", "", ""]
      ]
    },
    {
      id: "s10", module: "prelim", num: 10,
      en: "Final Clerk Scrutiny & Forwarding", bn: "চূড়ান্ত স্ক্রুটিনি ও ফরোয়ার্ডিং",
      items: [
        ["All mandatory documents checked?", "সব বাধ্যতামূলক নথি যাচাই করা হয়েছে?", "M", "", ""],
        ["All discrepancies recorded?", "সব অসঙ্গতি লিপিবদ্ধ করা হয়েছে?", "M", "", ""],
        ["Decided whether deficiency memo is required?", "ডেফিসিয়েন্সি মেমো প্রয়োজন কি না সিদ্ধান্ত নেওয়া হয়েছে?", "M", "", ""],
        ["Claimed amount verified?", "দাবিকৃত টাকার পরিমাণ যাচাই হয়েছে?", "M", "", ""],
        ["Calculation sheet attached?", "হিসাবের বিবরণী (Calculation Sheet) সংযুক্ত আছে?", "M", "", ""],
        ["Claim scrutiny completed?", "ক্লেইম স্ক্রুটিনি সম্পন্ন হয়েছে?", "M", "", ""],
        ["Dealing Assistant / Clerk name & date recorded?", "ডিলিং অ্যাসিস্ট্যান্ট / ক্লার্কের নাম ও তারিখ লিপিবদ্ধ হয়েছে?", "M", "", ""],
        ["Ready for forwarding to competent authority?", "উপযুক্ত কর্তৃপক্ষের কাছে পাঠানোর জন্য প্রস্তুত?", "M", "", ""]
      ]
    }
  ];

  function makeId() {
    return "draft_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 6);
  }

  function makeEmptyDraft(label) {
    return {
      id: makeId(),
      updatedAt: Date.now(),
      meta: { ref: label || "", employee: "", patient: "", hospital: "", admDate: "", disDate: "", amount: "", clerk: "", date: new Date().toISOString().slice(0, 10) },
      answers: {},
      remarks: {},
      memos: {},
      bills: ""
    };
  }

  function loadStore() {
    const now = Date.now();
    let store = { activeId: "", drafts: {} };
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (raw && raw.drafts && typeof raw.drafts === "object") {
        store = raw;
      } else {
        // Migrate legacy v201.2 single-draft key once
        const leg = JSON.parse(localStorage.getItem(LEGACY_KEY) || "null");
        if (leg && typeof leg === "object") {
          const d = makeEmptyDraft(leg.meta && leg.meta.ref);
          d.meta = Object.assign(d.meta, leg.meta || {});
          d.answers = leg.answers || {};
          d.remarks = leg.remarks || {};
          d.memos = leg.memos || {};
          d.bills = leg.bills || "";
          store.drafts[d.id] = d;
          store.activeId = d.id;
          localStorage.removeItem(LEGACY_KEY);
        }
      }
    } catch (_) {}

    // Auto-expire drafts older than 7 days (F-009)
    Object.keys(store.drafts).forEach((id) => {
      const d = store.drafts[id];
      if (!d || !d.updatedAt || (now - d.updatedAt) > TTL_MS) delete store.drafts[id];
    });

    const ids = Object.keys(store.drafts);
    if (!ids.length) {
      const d = makeEmptyDraft("CLM-DRAFT-1");
      store.drafts[d.id] = d;
      store.activeId = d.id;
    } else if (!store.drafts[store.activeId]) {
      store.activeId = ids[0];
    }
    return store;
  }

  let store = loadStore();

  function curDraft() {
    return store.drafts[store.activeId];
  }

  function persist() {
    const d = curDraft();
    if (d) d.updatedAt = Date.now();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (_) {}
  }

  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, (m) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));
  }

  function toast(msg) {
    const el = document.getElementById("caToast");
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.hidden = true; }, 2600);
  }

  
  
  function csRenderNoHintBox(q, bn) {
    const B = "https://hvlrclvfqyvsksurnnur.supabase.co/storage/v1/object/public/wbhs-forms/";
    const t = String(q || "").toLowerCase();
    let txt = csGetNoHint(q, bn);
    let dlUrl = "";
    let dlLabel = "";

    if (t.includes("beneficiary list") || t.includes("wbhs beneficiary")) {
      txt = bn
        ? "করণীয়: রোগীর নাম WBHS বেনিফিশিয়ারি লিস্টে না থাকলে বৈধ এনরোলমেন্ট / সংযোজন (Form A) যাচাই করুন।"
        : "Action: Patient must appear in WBHS beneficiary list. Verify enrolment / family addition (Form A) before passing.";
      dlUrl = B + "Form-A.pdf";
      dlLabel = bn ? "Form A" : "Download Form A";
    } else if (t.includes("prescription") || (t.includes("patient name") && !t.includes("beneficiary")) || t.includes("রোগীর নাম")) {
      dlUrl = B + "Annexure-I.pdf";
      dlLabel = bn ? "Annexure-I" : "Download Annexure-I";
    } else if (t.includes("ecs") || t.includes("bank") || t.includes("ifsc")) {
      dlUrl = B + "ECS-Form.pdf";
      dlLabel = bn ? "ECS Form" : "Download ECS Form";
    } else if (t.includes("6 month") || t.includes("time limit") || t.includes("delay") || t.includes("৬ মাস")) {
      dlUrl = B + "Delay-Letter.pdf";
      dlLabel = bn ? "Delay Letter" : "Download Delay Letter";
    } else if (t.includes("death") || t.includes("deceased") || t.includes("noc") || t.includes("মৃত")) {
      dlUrl = B + "Death-Claim-NOC.pdf";
      dlLabel = bn ? "Death Claim NOC" : "Download NOC";
    } else if (t.includes("78-f") || t.includes("non-pecuniary")) {
      dlUrl = B + "78-F-Letter.pdf";
      dlLabel = bn ? "78-F Letter" : "Download 78-F";
    } else if (t.includes("inadmissible") || t.includes("consumable") || t.includes("annexure-iv") || t.includes("6586")) {
      dlUrl = B + "Annexure-IV.pdf";
      dlLabel = bn ? "Annexure-IV" : "Download Annexure-IV";
    } else if (t.includes("annexure-iii") || t.includes("annexure iii")) {
      dlUrl = B + "Annexure-III.pdf";
      dlLabel = bn ? "Annexure-III" : "Download Annexure-III";
    } else if (t.includes("form-c5") || t.includes("form c5")) {
      dlUrl = B + "Form-C5.pdf";
      dlLabel = bn ? "Form C5" : "Download Form C5";
    } else if (t.includes("form-c6") || t.includes("form c6")) {
      dlUrl = B + "Form-C6.pdf";
      dlLabel = bn ? "Form C6" : "Download Form C6";
    } else if (t.includes("form-c4") || t.includes("form c4")) {
      dlUrl = B + "Form-C4.pdf";
      dlLabel = bn ? "Form C4" : "Download Form C4";
    } else if (t.includes("form-c3") || t.includes("form c3")) {
      dlUrl = B + "Form-C3.pdf";
      dlLabel = bn ? "Form C3" : "Download Form C3";
    } else if (t.includes("form-d4") || t.includes("form d4") || t.includes("emergency")) {
      dlUrl = B + "Form-D4.pdf";
      dlLabel = bn ? "Form D4" : "Download Form D4";
    }

    const rightBtn = dlUrl
      ? `<a href="${dlUrl}" target="_blank" rel="noopener noreferrer" class="cs-no-dl-btn no-print"><i class="fa-solid fa-download"></i> ${esc(dlLabel)}</a>`
      : "";
    return `<div class="cs-no-action-box"><div class="cs-no-action-left"><i class="fa-solid fa-lightbulb"></i><span>${esc(txt)}</span></div>${rightBtn}</div>`;
  }

  window.csShareDeficiency = function (channel) {
    const txt = buildDeficiencyText();
    if (!txt) {
      if (typeof window.wbhsToast === "function") window.wbhsToast("No deficiencies to share yet.");
      return;
    }
    if (channel === "whatsapp") {
      window.open("https://wa.me/?text=" + encodeURIComponent(txt), "_blank", "noopener,noreferrer");
    } else if (channel === "email") {
      const d = curDraft();
      const subj = "WBHS Claim Deficiency Summary" + ((d && d.meta && d.meta.ref) ? " — " + d.meta.ref : "");
      window.location.href = "mailto:?subject=" + encodeURIComponent(subj) + "&body=" + encodeURIComponent(txt);
    } else if (channel === "print") {
      const d = curDraft();
      const bn = lang === "bn";
      const rows = [];
      let sl = 0;
      STAGES.forEach((st) => {
        st.items.forEach((item, i) => {
          const k = itemKey(st.id, i);
          if (d.answers[k] === "NO") {
            sl++;
            const q = bn ? item[1] : item[0];
            const rem = (d.remarks[k] || "").trim() || (bn ? "মন্তব্য দেওয়া হয়নি" : "Remark not added");
            rows.push(`<tr><td style="text-align:center;font-weight:700">${sl}</td><td>${esc(q)}</td><td>${esc(rem)}</td></tr>`);
          }
        });
      });
      const w = window.open("", "_blank", "width=820,height=720");
      if (!w) { window.print(); return; }
      w.document.write(`<!doctype html><html><head><title>WBHS Claim Deficiency Report</title><style>
        *{box-sizing:border-box}
        body{font-family:Inter,Arial,sans-serif;margin:0;padding:28px;color:#0f172a;background:#fff;position:relative}
        .wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none;z-index:0;opacity:0.045;font-size:64px;font-weight:900;color:#6d28d9;transform:rotate(-28deg);letter-spacing:4px}
        .sheet{position:relative;z-index:1;max-width:740px;margin:0 auto;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden}
        .hdr{background:linear-gradient(135deg,#4c1d95,#7c3aed);color:#fff;padding:18px 22px;display:flex;justify-content:space-between;align-items:center}
        .hdr h1{margin:0;font-size:19px;letter-spacing:.01em}.hdr small{opacity:.88;font-size:12px}
        .meta{display:grid;grid-template-columns:1fr 1fr;gap:10px;padding:14px 22px;background:#faf8ff;border-bottom:1px solid #ede9fe;font-size:12.5px}
        .meta b{color:#4c1d95}
        .body{padding:18px 22px}
        table{width:100%;border-collapse:collapse;margin-top:8px;font-size:12.5px}
        th{background:#f5f3ff;color:#4c1d95;text-align:left;padding:9px 10px;border:1px solid #ddd6fe}
        td{padding:9px 10px;border:1px solid #e2e8f0;vertical-align:top}
        .sig{margin-top:26px;display:flex;justify-content:space-between;font-size:12.5px;color:#334155}
        .ftr{margin-top:22px;padding:12px 16px;background:#f5f3ff;border-top:2px solid #7c3aed;border-radius:0 0 12px 12px;font-size:11px;line-height:1.5;color:#475569;display:flex;justify-content:space-between;align-items:center;gap:12px}
        .ftr b{color:#5b21b6}
        @media print{body{padding:0}.sheet{border:0;border-radius:0}}
      </style></head><body>
      <div class="wm">ASK ATY</div>
      <div class="sheet">
        <div class="hdr">
          <div><h1>WBHS CLAIM DEFICIENCY REPORT</h1><small>Prepared using My Health Mentor · Claim Assistant</small></div>
          <div style="text-align:right;font-size:12px"><b>Date:</b> ${esc(d.meta.date || new Date().toISOString().slice(0,10))}</div>
        </div>
        <div class="meta">
          <div><b>Claim Reference:</b> ${esc(d.meta.ref || "—")}</div>
          <div><b>Employee / Pensioner:</b> ${esc(d.meta.employee || "—")}</div>
          <div><b>Patient Name:</b> ${esc(d.meta.patient || "—")}</div>
          <div><b>Dealing Assistant:</b> ${esc(d.meta.clerk || "—")}</div>
        </div>
        <div class="body">
          <p style="margin:0 0 8px;font-size:13px;color:#334155">During scrutiny of the above WBHS claim, the following deficiencies / discrepancies were observed:</p>
          <table><thead><tr><th style="width:44px;text-align:center">#</th><th>Observation / Item</th><th style="width:40%">Remark / Action Needed</th></tr></thead><tbody>${rows.join("")}</tbody></table>
          <div class="sig">
            <div><b>Scrutinized by:</b> ${esc(d.meta.clerk || "Dealing Assistant / Clerk")}</div>
            <div><b>Signature:</b> ________________________</div>
          </div>
        </div>
        <div class="ftr">
          <span><b>Helpful Guidance Notice:</b> Built to assist users and make WBHS claim processing smoother. Please always verify details against the latest official <b>WBHS Government Orders &amp; Memos</b> before final submission or disposal.</span>
          <span style="white-space:nowrap;font-weight:900;color:#6d28d9;font-size:12px">Ask Aty</span>
        </div>
      </div></body></html>`);
      w.document.close();
      w.focus();
      setTimeout(() => { w.print(); }, 280);
    }
  };

  function csGetNoHint(q, bn) {
    const t = String(q || "").toLowerCase();
    if (t.includes("patient name") || (t.includes("prescription") && t.includes("name")) || t.includes("রোগীর নাম")) {
      return bn
        ? "করণীয়: রোগীর নাম স্পষ্ট না থাকলে Annexure-I / ডাক্তারের পরিচয়-নিশ্চয়তাকরণ সার্টিফিকেট সংযুক্ত করতে বলুন।"
        : "Action: Request Annexure-I or Doctor's clarification certificate confirming patient identity.";
    }
    if (t.includes("gst") || t.includes("tax invoice") || t.includes("drug license")) {
      return bn
        ? "করণীয়: বৈধ GST Tax Invoice ও Drug License নম্বরসহ আসল বিল চেয়ে পাঠান (70-F / 104-F যাচাই করুন)।"
        : "Action: Collect original GST Tax Invoice with Drug License No. and hospital seal (verify 70-F / 104-F).";
    }
    if (t.includes("implant") || t.includes("stent") || t.includes("batch")) {
      return bn
        ? "করণীয়: ইমপ্ল্যান্ট/স্টেন্টের ব্যাচ স্টিকার ও আসল ইনভয়েস বাধ্যতামূলক; NPPA ceiling যাচাই করুন।"
        : "Action: Implant/stent batch sticker & original invoice required; verify against NPPA ceiling.";
    }
    if (t.includes("emergency")) {
      return bn
        ? "করণীয়: জরুরি/নন-এম্প্যানেল্ড ক্লেইমে বৈধ Emergency Certificate সংযুক্ত করতে বলুন।"
        : "Action: Attach valid Emergency Certificate signed & sealed by hospital authority.";
    }
    if (t.includes("6 month") || t.includes("time limit") || t.includes("delay") || t.includes("৬ মাস")) {
      return bn
        ? "করণীয়: ৬ মাস–১ বছর বিলম্বে Head of Admin Dept. এবং ১ বছরের বেশি হলে Medical Cell (Finance Dept.)-এর অনুমোদন প্রয়োজন (67-F / 72-F / 127-F)।"
        : "Action: Delay condonation required — 6–12 mo: Head of Admin Dept.; >1 yr: via Admin Dept. to Medical Cell, Finance Dept. (67-F / 72-F / 127-F).";
    }
    if (t.includes("signature") || t.includes("seal") || t.includes("সই") || t.includes("সিল")) {
      return bn
        ? "করণীয়: ডাক্তার / হাসপাতাল বা HOO-এর সই ও সিল ছাড়া ক্লেইম অনুমোদনযোগ্য নয় — পুনঃস্বাক্ষর করিয়ে নিন।"
        : "Action: Obtain missing Doctor/Hospital or HOO signature & official seal before clearing.";
    }
    if (t.includes("discharge")) {
      return bn
        ? "করণীয়: ভর্তি ও ছুটির তারিখ/সময়সহ আসল Discharge Summary সংযুক্ত করতে বলুন।"
        : "Action: Request signed Discharge Summary showing diagnosis, procedures & admission/discharge date-time.";
    }
    if (t.includes("rate") || t.includes("pack") || t.includes("70-f")) {
      return bn
        ? "করণীয়: 70-F / 104-F রেট চার্টের সাথে বিল মিলিয়ে অতিরিক্ত টাকা বাদ দিন (Rate Estimator ব্যবহার করুন)।"
        : "Action: Compare billed amount with 70-F / 104-F approved rate and disallow excess (check Rate Estimator).";
    }
    if (t.includes("inadmissible") || t.includes("consumable") || t.includes("annexure-iv") || t.includes("6586")) {
      return bn
        ? "করণীয়: Annexure-IV / 6586-F অনুযায়ী অগ্রহণযোগ্য কনজিউমেবল খরচ বাদ দিন।"
        : "Action: Deduct non-payable consumables per Annexure-IV / 6586-F before recommending payment.";
    }
    if (t.includes("ecs") || t.includes("bank") || t.includes("ifsc")) {
      return bn
        ? "করণীয়: বৈধ ECS / Bank Mandate (10618-F(Y) Page 5) ও IFSC/অ্যাকাউন্ট কপি সংগ্রহ করুন।"
        : "Action: Collect signed e-Payment / ECS mandate (10618-F(Y) p.5) with IFSC & account details.";
    }
    if (t.includes("hoo") || t.includes("ddo") || t.includes("referral")) {
      return bn
        ? "করণীয়: সংশ্লিষ্ট HOO / DDO-এর ফরওয়ার্ডিং বা বৈধ রেফারেল কপি সংযুক্ত করুন।"
        : "Action: Verify forwarding endorsement from HOO/DDO or attach required referral memo.";
    }
    return bn
      ? "করণীয়: নিচে অসঙ্গতির কারণ লিখুন এবং সংশোধিত ডকুমেন্ট / ব্যাখ্যা সংযুক্ত করতে বলুন।"
      : "Action: Note the exact deficiency below and request corrected document / clarification.";
  }

  function itemKey(stageId, idx) {
    return stageId + "_" + idx;
  }

  function validateDraft(d) {
    let total = 0, yes = 0, no = 0, na = 0, pending = 0;
    const missingRemarks = [];
    const missingMemos = [];

    STAGES.forEach((st) => {
      st.items.forEach((_, i) => {
        total++;
        const k = itemKey(st.id, i);
        const val = d.answers[k] || "PENDING";
        if (val === "YES") yes++;
        else if (val === "NO") no++;
        else if (val === "NA") na++;
        else pending++;

        if (val === "NO" && !(d.remarks[k] || "").trim()) {
          missingRemarks.push(`S${st.num}.${i + 1}`);
        }
        if (st.requiresMemo && (val === "YES" || val === "NO") && !(d.memos[k] || "").trim()) {
          missingMemos.push(`S${st.num}.${i + 1}`);
        }
      });
    });

    return { total, yes, no, na, pending, checked: yes + no + na, missingRemarks, missingMemos };
  }

  function renderDraftBar() {
    const sel = document.getElementById("csDraftSelect");
    if (!sel) return;
    const ids = Object.keys(store.drafts).sort((a, b) => (store.drafts[b].updatedAt || 0) - (store.drafts[a].updatedAt || 0));
    sel.innerHTML = ids.map((id, idx) => {
      const d = store.drafts[id];
      const title = (d.meta && d.meta.ref) ? d.meta.ref : (`Draft ${idx + 1}`);
      const sub = (d.meta && d.meta.patient) ? ` — ${d.meta.patient}` : "";
      return `<option value="${esc(id)}" ${id === store.activeId ? "selected" : ""}>${esc(title + sub)}</option>`;
    }).join("");
  }

  function renderSummary() {
    const host = document.getElementById("csSummaryArea");
    if (!host) return;
    const bn = lang === "bn";
    const d = curDraft();
    const s = validateDraft(d);
    const pct = s.total ? Math.round((s.checked / s.total) * 100) : 0;

    let cls = "cs-status-pending";
    let label = bn ? "যাচাই চলছে (Under Verification)" : "Under Verification";
    let icon = "fa-clock";
    if (s.no > 0) {
      cls = "cs-status-deficiency";
      label = bn ? `ঘাটতি পাওয়া গেছে (${s.no} টি)` : `Deficiency Found (${s.no})`;
      icon = "fa-triangle-exclamation";
    } else if (s.pending === 0 && s.missingRemarks.length === 0 && s.missingMemos.length === 0 && s.total > 0) {
      cls = "cs-status-review";
      label = bn ? "রিভিউ-এর জন্য প্রস্তুত (Ready for Review)" : "Ready for Review";
      icon = "fa-circle-check";
    }

    let valHtml = "";
    if (s.missingRemarks.length || s.missingMemos.length) {
      const parts = [];
      if (s.missingRemarks.length) {
        parts.push(
          bn
            ? `NO চিহ্নিত কিন্তু Remarks বাকি (${s.missingRemarks.length}): ${s.missingRemarks.join(", ")}`
            : `Missing mandatory Remarks for NO (${s.missingRemarks.length}): ${s.missingRemarks.join(", ")}`
        );
      }
      if (s.missingMemos.length) {
        parts.push(
          bn
            ? `আর্থিক যাচাইয়ে Memo Reference বাকি (${s.missingMemos.length}): ${s.missingMemos.join(", ")}`
            : `Missing Memo/Order Ref in Stage 7 (${s.missingMemos.length}): ${s.missingMemos.join(", ")}`
        );
      }
      valHtml = `<div class="cs-val-banner" onclick="csJumpToFirstNo()" style="cursor:pointer" title="Click to jump to first NO question"><i class="fa-solid fa-circle-exclamation"></i> ${parts.map(esc).join("<br/>")}</div>`;
    }

    host.innerHTML = `
      <div class="cs-summary-bar">
        <span class="cs-status-pill ${cls}" ${s.no > 0 ? `onclick="csJumpToFirstNo()" title="${bn ? 'প্রথম NO প্রশ্নে যান' : 'Click to jump to first NO question'}" style="cursor:pointer"` : ""}><i class="fa-solid ${icon}"></i> ${esc(label)}${s.no > 0 ? ' <i class="fa-solid fa-arrow-down" style="font-size:10px;margin-left:4px"></i>' : ''}</span>
        <div class="cs-stats">
          <span class="cs-stat-chip">${bn ? "সম্পন্ন:" : "Checked:"} ${s.checked}/${s.total} (${pct}%)</span>
          <span class="cs-stat-chip" style="color:#065f46">YES: ${s.yes}</span>
          <span class="cs-stat-chip" style="color:#991b1b${s.no > 0 ? ';cursor:pointer;text-decoration:underline' : ''}" ${s.no > 0 ? `onclick="csJumpToFirstNo()" title="${bn ? 'প্রথম NO প্রশ্নে যান' : 'Jump to first NO question'}"` : ""}>NO: ${s.no}</span>
          
          
        </div>
      </div>
      <div class="cs-progress-track"><div class="cs-progress-fill" style="width:${pct}%"></div></div>
      ${valHtml}
    `;

    const pc = document.getElementById("csPrintClerk");
    const pd = document.getElementById("csPrintDate");
    if (pc) pc.textContent = d.meta.clerk || "________________";
    if (pd) pd.textContent = d.meta.date || "____________";
  }

  function renderStageList(stages, hostId) {
    const host = document.getElementById(hostId);
    if (!host) return;
    const bn = lang === "bn";
    const d = curDraft();

    host.innerHTML = stages.map((st) => {
      const doneCount = st.items.filter((_, i) => (d.answers[itemKey(st.id, i)] || "PENDING") !== "PENDING").length;
      const note = bn ? st.noteBn : st.noteEn;

      const itemsHtml = [...st.items].sort((a,b)=>((/mand/i.test(String(a.cls||a.type||""))||a.mandatory?0:1)-(/mand/i.test(String(b.cls||b.type||""))||b.mandatory?0:1))).map((item, i) => {
        const k = itemKey(st.id, i);
        const val = d.answers[k] || "PENDING";
        const rem = d.remarks[k] || "";
        const memo = d.memos[k] || "";
        const q = bn ? item[1] : item[0];
        const isMand = item[2] === "M";
        const whenTxt = bn ? item[4] : item[3];
        const showExtra = val === "NO" || st.requiresMemo || !!rem || !!memo;
        const missingRem = val === "NO" && !rem.trim();
        const missingMemo = st.requiresMemo && (val === "YES" || val === "NO") && !memo.trim();

        return `
          <div id="csQ_${k}" class="cs-item ${val === "NO" ? "is-no" : val === "YES" ? "is-yes" : ""}">
            <div class="cs-item-top">
              <div class="cs-item-q">
                <span class="cs-sl">${i + 1}.</span>
                <div class="cs-item-q-body">
                  <span>${esc(q)}</span>
                  <div class="cs-item-meta">
                    <span class="cs-cls-badge ${isMand ? "cs-cls-mand" : "cs-cls-cond"}">${isMand ? (bn ? "বাধ্যতামূলক" : "Mandatory") : (bn ? "শর্তসাপেক্ষ" : "Conditional")}</span>
                    ${whenTxt ? `<span class="cs-when">${esc(whenTxt)}</span>` : ""}
                  </div>
                </div>
              </div>
              <div class="cs-opt-group" role="group" aria-label="Status">
                <button type="button" class="cs-opt cs-opt-yn ${val === "YES" ? "is-yes" : ""}" aria-label="YES" title="YES" onclick="csSetAns('${k}','YES')">${bn ? "হ্যাঁ" : "Y"}</button>
                <button type="button" class="cs-opt cs-opt-yn ${val === "NO" ? "is-no" : ""}" aria-label="NO" title="NO" onclick="csSetAns('${k}','NO')">${bn ? "না" : "N"}</button>
</div>
            </div>
            ${showExtra ? `
              <div class="cs-extra">
                ${val === "NO" ? `${csRenderNoHintBox(q, bn)}<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-top:4px"><span class="cs-remark-req"><i class="fa-solid fa-circle-exclamation"></i> ${bn ? "NO হলে কারণ / Remarks লিখুন (অটো রিপোর্টে যুক্ত হয়েছে):" : "Remarks required — added to Auto Deficiency Report:"}</span></div>` : ""}
                <input type="text" class="cs-remark-input ${missingRem ? "is-missing" : ""}"
                  value="${esc(rem)}"
                  placeholder="${bn ? "মন্তব্য / অসঙ্গতির বিবরণ লিখুন…" : "Add remark / discrepancy details…"}"
                  oninput="csSetRemark('${k}', this.value)" />
                ${st.requiresMemo ? `
                  <input type="text" class="cs-memo-input ${missingMemo ? "is-missing" : ""}"
                    value="${esc(memo)}"
                    placeholder="${bn ? "বাধ্যতামূলক Memo / Order ref (যেমন: 70-F(MED)WB, 6586-F)…" : "Mandatory Memo / Order ref (e.g. 70-F(MED)WB, 6586-F)…"}"
                    oninput="csSetMemo('${k}', this.value)" />
                ` : ""}
              </div>
            ` : ""}
          </div>
        `;
      }).join("");

      return `
        <section class="cs-stage">
          <div class="cs-stage-head">
            <h3>${bn ? `পর্যায় ${st.num}` : `Stage ${st.num}`} — ${esc(bn ? st.bn : st.en)}</h3>
            <span class="cs-stage-badge">${doneCount} / ${st.items.length}</span>
          </div>
          ${note ? `<p class="cs-stage-note"><i class="fa-solid fa-circle-info"></i> ${esc(note)}</p>` : ""}
          <div class="cs-stage-body">${itemsHtml}</div>
        </section>
      `;
    }).join("");
  }

  window.csGoStage = function (idx) {
    if (idx < 0 || idx >= STAGES.length) return;
    activeStageIdx = idx;
    renderAllStages();
    const wrap = document.getElementById("csStagesPrelim");
    if (wrap) wrap.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  window.csJumpToFirstNo = function () {
    const d = curDraft();
    for (let si = 0; si < STAGES.length; si++) {
      const st = STAGES[si];
      for (let i = 0; i < st.items.length; i++) {
        const k = itemKey(st.id, i);
        if (d.answers[k] === "NO") {
          activeStageIdx = si;
          renderAllStages();
          setTimeout(() => {
            const el = document.getElementById("csQ_" + k);
            if (el) {
              el.scrollIntoView({ behavior: "smooth", block: "center" });
              el.classList.add("cs-pulse-focus");
              setTimeout(() => el.classList.remove("cs-pulse-focus"), 1600);
            }
          }, 60);
          return;
        }
      }
    }
    window.csScrollTo && window.csScrollTo("csDeficiencyCard");
  };

  function renderAllStages() {
    const host = document.getElementById("csStagesPrelim");
    const finHost = document.getElementById("csStagesFin");
    if (finHost) finHost.innerHTML = "";
    const panePrelim = document.getElementById("csPanePrelim");
    const paneFin = document.getElementById("csPaneFin");
    if (panePrelim) panePrelim.classList.remove("cs-module-hidden");
    if (paneFin) paneFin.classList.add("cs-module-hidden");
    if (!host) return;
    const bn = lang === "bn";
    const d = curDraft();
    if (activeStageIdx < 0) activeStageIdx = 0;
    if (activeStageIdx >= STAGES.length) activeStageIdx = STAGES.length - 1;

    // Build horizontal Stage 1..10 pills (green when completed with no NO, red when has NO, purple when active)
    const pillsHtml = STAGES.map((st, idx) => {
      const total = st.items.length;
      const done = st.items.filter((_, i) => (d.answers[itemKey(st.id, i)] || "PENDING") !== "PENDING").length;
      const hasNo = st.items.some((_, i) => d.answers[itemKey(st.id, i)] === "NO");
      const isDone = total > 0 && done === total && !hasNo;
      const isAct = idx === activeStageIdx;
      const cls = isAct ? "is-active" : hasNo ? "is-no" : isDone ? "is-done" : "";
      const ico = hasNo ? "!" : isDone ? "✓" : String(st.num);
      return `<button type="button" class="cs-wiz-pill ${cls}" onclick="csGoStage(${idx})" title="Stage ${st.num}: ${esc(bn ? st.bn : st.en)}">
        <span class="cs-wiz-lbl">${bn ? "ধাপ " + st.num : "Stage " + st.num}</span>
      </button>`;
    }).join("");

    // Render ONLY active stage into a temporary container
    const st = STAGES[activeStageIdx];
    const tmp = document.createElement("div");
    tmp.id = "csWizStageSlot";
    host.innerHTML = `<div class="cs-wiz-stepper no-print">${pillsHtml}</div><div id="csWizStageSlot"></div>`;
    renderStageList([st], "csWizStageSlot");

    // Append clean Back / Next Stage bar
    const prevDis = activeStageIdx === 0 ? "disabled" : "";
    const isLast = activeStageIdx === STAGES.length - 1;
    const navHtml = `
      <div class="cs-wiz-nav no-print">
        <button type="button" class="ca-btn ca-btn-outline" ${prevDis} onclick="csGoStage(${activeStageIdx - 1})">
          <i class="fa-solid fa-arrow-left"></i> ${bn ? "আগের ধাপ" : "Back"}
        </button>
        <span class="cs-wiz-pos">${bn ? `ধাপ ${st.num} / ${STAGES.length}` : `Stage ${st.num} of ${STAGES.length}`}</span>
        ${isLast
          ? `<button type="button" class="ca-btn ca-btn-primary" onclick="csScrollTo('csDeficiencyCard')">
               ${bn ? "ডেফিসিয়েন্সি রিপোর্ট দেখুন" : "View Deficiency Report"} <i class="fa-solid fa-arrow-down"></i>
             </button>`
          : `<button type="button" class="ca-btn ca-btn-primary" onclick="csGoStage(${activeStageIdx + 1})">
               ${bn ? "পরের ধাপ" : "Next Stage"} <i class="fa-solid fa-arrow-right"></i>
             </button>`}
      </div>`;
    host.insertAdjacentHTML("beforeend", navHtml);
  }

  function buildDeficiencyText() {
    const bn = lang === "bn";
    const d = curDraft();
    const defs = [];
    STAGES.forEach((st) => {
      st.items.forEach((item, i) => {
        const k = itemKey(st.id, i);
        if (d.answers[k] === "NO") {
          defs.push({
            stage: st.num,
            q: bn ? item[1] : item[0],
            rem: (d.remarks[k] || "").trim(),
            memo: (d.memos[k] || "").trim()
          });
        }
      });
    });
    if (!defs.length) return "";
    const lines = [
      bn ? "WBHS ক্লেইম ডেফিসিয়েন্সি রিপোর্ট" : "WBHS CLAIM DEFICIENCY REPORT",
      `Claim Ref: ${d.meta.ref || "—"} | Date: ${d.meta.date || new Date().toISOString().slice(0, 10)}`,
      `Employee/Pensioner: ${d.meta.employee || "—"} | Patient: ${d.meta.patient || "—"}`,
      "",
      bn
        ? "ক্লেইম যাচাইয়ের সময় নিচের ঘাটতি/অসঙ্গতিগুলি পাওয়া গেছে। অনুগ্রহ করে স্পষ্টীকরণ/প্রয়োজনীয় নথি জমা দিন:"
        : "During scrutiny of the above WBHS claim, the following deficiencies/discrepancies were observed:",
      ""
    ];
    defs.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.q}`);
      lines.push(`   Remark: ${item.rem || (bn ? "(মন্তব্য আবশ্যক — বাকি)" : "(Remark required)")}`);
      if (item.memo) lines.push(`   Memo/Rule Ref: ${item.memo}`);
    });
    lines.push("");
    lines.push(`Scrutinized by: ${d.meta.clerk || "Dealing Assistant / Clerk"}`);
    return lines.join("\n");
  }

  function renderDeficiency() {
    const body = document.getElementById("csDeficiencyBody");
    if (!body) return;
    const bn = lang === "bn";
    const s = validateDraft(curDraft());
    const txt = buildDeficiencyText();
    if (!txt) {
      body.innerHTML = `<p class="ca-card-sub" style="margin:10px 0 0">${bn ? "এখনও কোনো NO চিহ্নিত করা হয়নি। কোনো আইটেমে NO দিলে ও Remarks লিখলে এখানে Deficiency Memo খসড়া তৈরি হবে।" : "No deficiencies recorded yet. Mark any item as NO and enter Remarks to draft a Deficiency Memo."}</p>`;
      return;
    }
    const blockWarn = s.missingRemarks.length
      ? `<div class="cs-val-banner"><i class="fa-solid fa-lock"></i> ${bn ? `Copy করার আগে এই NO আইটেমগুলিতে Remarks লিখুন: ${s.missingRemarks.join(", ")}` : `Note — Optional remarks not yet added for: ${s.missingRemarks.join(", ")}`}</div>`
      : "";
    body.innerHTML = `${blockWarn}<div class="cs-memo-box">${esc(txt)}</div>`;
  }

  window.csRunDupCheck = function () {
    const inp = document.getElementById("csBillText");
    const out = document.getElementById("csDupResult");
    if (!inp || !out) return;
    const d = curDraft();
    d.bills = inp.value;
    persist();
    const lines = inp.value.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) { out.innerHTML = ""; return; }

    const seenNo = new Map();
    const seenSig = new Map();
    const highAlerts = [];
    const reviewNotes = [];
    const adm = d.meta.admDate || "";
    const dis = d.meta.disDate || "";

    lines.forEach((line, idx) => {
      const parts = line.split(",").map((x) => x.trim());
      const billNo = (parts[0] || "").toLowerCase();
      const bDate = parts[1] || "";
      const amt = parts[2] || "";
      if (billNo) {
        if (seenNo.has(billNo)) highAlerts.push(`Exact duplicate Bill No "${parts[0]}" (lines ${seenNo.get(billNo)} & ${idx + 1})`);
        else seenNo.set(billNo, idx + 1);
      }
      if (bDate && amt) {
        const sig = `${bDate}|${amt}`;
        if (seenSig.has(sig)) reviewNotes.push(`Review manually: same Date+Amount (${bDate}, ₹${amt}) on lines ${seenSig.get(sig)} & ${idx + 1} — verify if separate legitimate bills.`);
        else seenSig.set(sig, idx + 1);
      }
      if (bDate && adm && dis && /^\d{4}-\d{2}-\d{2}$/.test(bDate)) {
        if (bDate < adm || bDate > dis) reviewNotes.push(`Review manually: line ${idx + 1} (${bDate}) is outside admission–discharge window (${adm} to ${dis}) — may be valid pre/post/follow-up pharmacy or test bill.`);
      }
    });

    let html = "";
    if (highAlerts.length) {
      html += `<div class="cs-dup-alert cs-dup-warn"><strong><i class="fa-solid fa-triangle-exclamation"></i> Possible Duplicate Bill (${highAlerts.length}):</strong><br/>${highAlerts.map(esc).join("<br/>")}</div>`;
    }
    if (reviewNotes.length) {
      html += `<div class="cs-dup-alert cs-dup-info"><strong><i class="fa-solid fa-eye"></i> Manual Review Notes (${reviewNotes.length}):</strong><br/>${reviewNotes.map(esc).join("<br/>")}</div>`;
    }
    if (!html) {
      html = `<div class="cs-dup-alert cs-dup-ok"><i class="fa-solid fa-circle-check"></i> ${lang === "bn" ? "কোনো ডুপ্লিকেট বিল নম্বর বা তারিখের সতর্কতা নেই।" : "No duplicate bill numbers or date alerts found."}</div>`;
    }
    out.innerHTML = html;
  };

  window.csSetAns = function (k, val) {
    const ans = curDraft().answers;
    ans[k] = (ans[k] === val) ? "PENDING" : val;
    persist();
    renderSummary();
    renderAllStages();
    renderDeficiency();
  };

  window.csSetRemark = function (k, val) {
    const d = curDraft();
    d.remarks[k] = val;
    persist();
    renderSummary();
    renderDeficiency();
    const el = document.querySelector(`[oninput="csSetRemark('${k}', this.value)"]`);
    if (el) el.classList.toggle("is-missing", d.answers[k] === "NO" && !val.trim());
  };

  window.csSetMemo = function (k, val) {
    const d = curDraft();
    d.memos[k] = val;
    persist();
    renderSummary();
    renderDeficiency();
    const el = document.querySelector(`[oninput="csSetMemo('${k}', this.value)"]`);
    if (el) el.classList.toggle("is-missing", (d.answers[k] === "YES" || d.answers[k] === "NO") && !val.trim());
  };

  window.csSetModule = function (mod) {
    activeModule = mod === "financial" ? "financial" : "prelim";
    document.getElementById("csModPrelim")?.classList.toggle("active", activeModule === "prelim");
    document.getElementById("csModFin")?.classList.toggle("active", activeModule === "financial");
    document.getElementById("csModPrelim")?.setAttribute("aria-selected", String(activeModule === "prelim"));
    document.getElementById("csModFin")?.setAttribute("aria-selected", String(activeModule === "financial"));
    document.getElementById("csPanePrelim")?.classList.toggle("cs-module-hidden", activeModule !== "prelim");
    document.getElementById("csPaneFin")?.classList.toggle("cs-module-hidden", activeModule !== "financial");
  };

  window.csSaveMeta = function () {
    const d = curDraft();
    d.meta = {
      ref: document.getElementById("csRef")?.value || "",
      employee: document.getElementById("csEmployee")?.value || "",
      patient: document.getElementById("csPatient")?.value || "",
      hospital: document.getElementById("csHospital")?.value || "",
      admDate: document.getElementById("csAdmDate")?.value || "",
      disDate: document.getElementById("csDisDate")?.value || "",
      amount: document.getElementById("csAmount")?.value || "",
      clerk: document.getElementById("csClerk")?.value || "",
      date: document.getElementById("csDate")?.value || ""
    };
    persist();
    renderDraftBar();
    renderSummary();
    renderDeficiency();
    window.csRunDupCheck();
  };

  window.csCopyMemo = async function () {
    const s = validateDraft(curDraft());
    const txt = buildDeficiencyText();
    if (!txt) {
      toast(lang === "bn" ? "কপি করার মতো কোনো ঘাটতি নেই।" : "No deficiencies to copy yet.");
      return;
    }
    if (s.missingRemarks.length) {
      toast(lang === "bn" ? `আগে Remarks লিখুন: ${s.missingRemarks.join(", ")}` : `Add mandatory Remarks first: ${s.missingRemarks.join(", ")}`);
      document.querySelector(".cs-remark-input.is-missing")?.focus();
      return;
    }
    try {
      await navigator.clipboard.writeText(txt);
      toast(lang === "bn" ? "Deficiency Memo কপি হয়েছে।" : "Deficiency Memo copied.");
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      toast(lang === "bn" ? "Deficiency Memo কপি হয়েছে।" : "Deficiency Memo copied.");
    }
  };

  window.csScrollTo = function (id) {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // Multi-draft controls (F-003 + F-009)
  window.csNewDraft = function () {
    const n = Object.keys(store.drafts).length + 1;
    const d = makeEmptyDraft(`CLM-DRAFT-${n}`);
    store.drafts[d.id] = d;
    store.activeId = d.id;
    persist();
    hydrateAll();
    toast(lang === "bn" ? "নতুন ক্লেইম ড্রাফট তৈরি হয়েছে।" : "New claim draft created.");
  };

  window.csSwitchDraft = function (id) {
    if (!store.drafts[id]) return;
    store.activeId = id;
    persist();
    hydrateAll();
  };

  window.csDeleteDraft = function () {
    const ids = Object.keys(store.drafts);
    const msg = lang === "bn" ? "এই ড্রাফটটি মুছে ফেলবেন?" : "Delete the currently selected draft?";
    if (!confirm(msg)) return;
    delete store.drafts[store.activeId];
    const rem = Object.keys(store.drafts);
    if (!rem.length) {
      const d = makeEmptyDraft("CLM-DRAFT-1");
      store.drafts[d.id] = d;
      store.activeId = d.id;
    } else {
      store.activeId = rem[0];
    }
    persist();
    hydrateAll();
    toast(lang === "bn" ? "ড্রাফট মুছে ফেলা হয়েছে।" : "Draft deleted.");
  };

  window.csClearAllData = function () {
    const msg = lang === "bn" ? "এই ব্রাউজারের সব স্ক্রুটিনি ড্রাফট স্থায়ীভাবে মুছে ফেলবেন?" : "Permanently clear ALL claim scrutiny drafts from this browser?";
    if (!confirm(msg)) return;
    try { localStorage.removeItem(STORE_KEY); localStorage.removeItem(LEGACY_KEY); } catch (_) {}
    store = loadStore();
    persist();
    hydrateAll();
    toast(lang === "bn" ? "সব লোকাল ড্রাফট মুছে ফেলা হয়েছে।" : "All local drafts cleared.");
  };

  window.csExportDrafts = function () {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `wbhs_scrutiny_drafts_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  };

  window.csImportDrafts = function (input) {
    const file = input && input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || !parsed.drafts || typeof parsed.drafts !== "object") throw new Error("Invalid file");
        Object.entries(parsed.drafts).forEach(([id, d]) => {
          if (d && typeof d === "object") store.drafts[id] = Object.assign(makeEmptyDraft(""), d, { id });
        });
        if (parsed.activeId && store.drafts[parsed.activeId]) store.activeId = parsed.activeId;
        persist();
        hydrateAll();
        toast(lang === "bn" ? "ড্রাফট ইমপোর্ট সফল হয়েছে।" : "Drafts imported successfully.");
      } catch (_) {
        toast(lang === "bn" ? "সঠিক JSON ফাইল নয়।" : "Invalid scrutiny JSON file.");
      } finally {
        input.value = "";
      }
    };
    reader.readAsText(file);
  };

  function hydrateMeta() {
    const d = curDraft();
    const map = {
      csRef: "ref", csEmployee: "employee", csPatient: "patient",
      csHospital: "hospital", csAdmDate: "admDate", csDisDate: "disDate",
      csAmount: "amount", csClerk: "clerk", csDate: "date"
    };
    Object.entries(map).forEach(([id, key]) => {
      const el = document.getElementById(id);
      if (el) el.value = (d.meta && d.meta[key]) || "";
    });
    const bt = document.getElementById("csBillText");
    if (bt) bt.value = d.bills || "";
  }

  function hydrateAll() {
    renderDraftBar();
    hydrateMeta();
    renderSummary();
    renderAllStages();
    renderDeficiency();
    window.csRunDupCheck();
  }

  function applyLang() {
    const bn = lang === "bn";
    document.querySelectorAll(".ca-lang-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.lang === lang);
    });
    document.querySelectorAll("[data-en]").forEach((el) => {
      el.textContent = bn ? (el.dataset.bn || el.dataset.en) : el.dataset.en;
    });
    hydrateAll();
  }

  window.csSetLang = function (l) {
    lang = l === "bn" ? "bn" : "en";
    try { localStorage.setItem("wbhs_ui_lang_v1", lang); } catch (_) {}
    applyLang();
  };

  function init() {
    persist();
    applyLang();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

/* === v208: Resume Saved Scrutiny Drafts + 7-Day Expiry Countdown & Notice === */
(function () {
  "use strict";
  const STORE_KEY = "wbhs_claim_scrutiny_drafts_v1";
  const EXP_NOTICE_KEY = "wbhs_claim_scrutiny_expired_notice_v1";
  const TTL_MS = 7 * 24 * 60 * 60 * 1000;

  function isBn() {
    try {
      const l = localStorage.getItem("wbhs_ui_lang_v1") || localStorage.getItem("wbhs_lang") || "en";
      return String(l).startsWith("bn");
    } catch (_) { return false; }
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function loadValidDrafts() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!raw || !Array.isArray(raw.drafts)) return { activeId: null, drafts: [], expiredNow: 0 };
      const now = Date.now();
      const valid = [];
      let expiredNow = 0;
      for (const d of raw.drafts) {
        if (!d.updatedAt || (now - new Date(d.updatedAt).getTime()) < TTL_MS) {
          valid.push(d);
        } else {
          expiredNow++;
        }
      }
      if (expiredNow > 0) {
        raw.drafts = valid;
        if (!valid.some((x) => x.id === raw.activeId)) {
          raw.activeId = (valid[0] && valid[0].id) || null;
        }
        localStorage.setItem(STORE_KEY, JSON.stringify(raw));
        try {
          const prev = JSON.parse(localStorage.getItem(EXP_NOTICE_KEY) || "null");
          const total = ((prev && prev.count) || 0) + expiredNow;
          localStorage.setItem(EXP_NOTICE_KEY, JSON.stringify({ count: total, at: new Date().toISOString() }));
        } catch (_) {}
      }
      return { activeId: raw.activeId || (valid[0] && valid[0].id) || null, drafts: valid, expiredNow };
    } catch (_) {
      return { activeId: null, drafts: [], expiredNow: 0 };
    }
  }

  function getExpiredNotice() {
    try {
      const n = JSON.parse(localStorage.getItem(EXP_NOTICE_KEY) || "null");
      return (n && n.count > 0) ? n : null;
    } catch (_) { return null; }
  }

  window.wbhsDismissExpiredDraftNotice = function () {
    try { localStorage.removeItem(EXP_NOTICE_KEY); } catch (_) {}
    document.querySelectorAll(".cs-expired-banner").forEach((el) => el.remove());
  };

  function expiredBannerHtml() {
    const notice = getExpiredNotice();
    if (!notice) return "";
    const bn = isBn();
    const msg = bn
      ? `নিরাপত্তার কারণে ৭ দিনের সময়সীমা পেরিয়ে যাওয়ায় আপনার <strong>${notice.count}টি</strong> পুরোনো স্ক্রুটিনি ড্রাফট স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়েছে।`
      : `For your privacy, <strong>${notice.count}</strong> old scrutiny draft${notice.count > 1 ? "s were" : " was"} automatically removed after 7 days.`;
    return `<div class="cs-expired-banner no-print" role="alert">
      <div class="cs-expired-msg"><i class="fa-solid fa-circle-info"></i><span>${msg}</span></div>
      <button type="button" class="cs-expired-close" onclick="window.wbhsDismissExpiredDraftNotice()" aria-label="Dismiss">&times;</button>
    </div>`;
  }

  function expiryBadgeHtml(iso) {
    if (!iso) return "";
    const leftMs = TTL_MS - (Date.now() - new Date(iso).getTime());
    const bn = isBn();
    if (leftMs <= 0) return "";
    const hours = Math.max(1, Math.ceil(leftMs / (60 * 60 * 1000)));
    const days = Math.ceil(leftMs / (24 * 60 * 60 * 1000));
    let cls = "cs-exp-ok";
    let label = bn ? `${days} দিন বাকি` : `${days}d left`;
    if (hours <= 24) {
      cls = "cs-exp-urgent";
      label = bn ? `${hours} ঘণ্টা বাকি` : `${hours}h left`;
    } else if (days <= 2) {
      cls = "cs-exp-warn";
    }
    return `<span class="cs-exp-badge ${cls}"><i class="fa-regular fa-clock" style="margin-right:3px"></i>${esc(label)}</span>`;
  }

  function countChecked(d) {
    if (!d || !d.checks) return 0;
    return Object.values(d.checks).filter((v) => v && v.status && v.status !== "PENDING").length;
  }

  function fmtDate(iso) {
    if (!iso) return "";
    try {
      const dt = new Date(iso);
      return dt.toLocaleString(isBn() ? "bn-IN" : "en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch (_) { return ""; }
  }

  function buildListHtml(store, compact) {
    const bn = isBn();
    if (!store.drafts.length) {
      return `<div class="cs-resume-sub">${bn ? "কোনো সংরক্ষিত ক্লেইম স্ক্রুটিনি ড্রাফট নেই।" : "No saved claim scrutiny drafts on this browser yet."}</div>`;
    }
    return `<div class="cs-resume-list">` + store.drafts.slice(0, compact ? 5 : 12).map((d) => {
      const ref = (d.meta && d.meta.ref) || d.id || "Draft";
      const who = [(d.meta && d.meta.patient) || "", (d.meta && d.meta.hospital) || ""].filter(Boolean).join(" · ");
      const done = countChecked(d);
      const activeBadge = d.id === store.activeId ? ` <span style="font-size:11px;font-weight:700;color:#5b21b6;background:#ede9fe;padding:2px 7px;border-radius:999px">${bn ? "চালু আছে" : "Active"}</span>` : "";
      const expBadge = expiryBadgeHtml(d.updatedAt);
      return `
        <div class="cs-resume-item">
          <div class="cs-resume-meta">
            <div class="cs-resume-title">${esc(ref)}${activeBadge} ${expBadge}</div>
            <div class="cs-resume-sub">${who ? esc(who) + " · " : ""}${done}/77 ${bn ? "চেক করা হয়েছে" : "checked"}${d.updatedAt ? " · " + esc(fmtDate(d.updatedAt)) : ""}</div>
          </div>
          <div class="cs-resume-actions">
            <button type="button" class="cs-resume-btn primary" onclick="window.wbhsResumeScrutinyDraft('${esc(d.id)}')">
              <i class="fa-solid fa-play" style="margin-right:4px"></i>${bn ? "রিজিউম" : "Resume"}
            </button>
          </div>
        </div>
      `;
    }).join("") + `</div>`;
  }

  window.wbhsResumeScrutinyDraft = function (draftId) {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (raw && Array.isArray(raw.drafts)) {
        raw.activeId = draftId;
        localStorage.setItem(STORE_KEY, JSON.stringify(raw));
      }
    } catch (_) {}
    if (typeof window.showPage === "function") {
      window.showPage("claimassistant");
    }
    setTimeout(() => {
      const tab = document.getElementById("caMainTabClerk") || document.querySelector('[data-ca-mode="clerical"]');
      if (tab) tab.click();
      if (typeof window.csSelectDraft === "function") window.csSelectDraft(draftId);
      const sel = document.getElementById("csDraftSelect");
      if (sel) {
        sel.value = draftId;
        sel.dispatchEvent(new Event("change", { bubbles: true }));
      }
      renderClericalResumeBox();
    }, 120);
  };

  function renderClericalResumeBox() {
    const clerk = document.getElementById("caMainPanelClerk") || document.getElementById("csDraftBar");
    if (!clerk) return;
    const store = loadValidDrafts();
    const banner = expiredBannerHtml();
    let box = document.getElementById("csResumeQuickPanel");
    if (!store.drafts.length && !banner) {
      if (box) box.remove();
      return;
    }
    if (!box) {
      box = document.createElement("div");
      box.id = "csResumeQuickPanel";
      box.className = "cs-resume-panel no-print";
      clerk.insertBefore(box, clerk.firstChild);
    }
    const bn = isBn();
    box.innerHTML = banner + (store.drafts.length ? `
      <div class="cs-resume-head">
        <h3><i class="fa-solid fa-clock-rotate-left" style="color:#6d28d9"></i>${bn ? "সংরক্ষিত স্ক্রুটিনি ড্রাফট (রিজিউম করুন)" : "Resume Saved Scrutiny Drafts"}</h3>
        <span style="font-size:11.5px;color:#64748b">${store.drafts.length} ${bn ? "টি ড্রাফট · ৭ দিন" : "local · 7-day auto-expiry"}</span>
      </div>
      ${buildListHtml(store, true)}
    ` : "");
  }

  window.wbhsRenderProfileScrutinyDrafts = function () {
    const prof = document.getElementById("profilePage");
    if (!prof) return;
    const shell = prof.querySelector(".wbhs-prof-shell") || prof;
    let card = document.getElementById("wbhsProfScrutinyDraftsCard");
    if (!card) {
      card = document.createElement("div");
      card.id = "wbhsProfScrutinyDraftsCard";
      card.className = "wbhs-prof-drafts-card";
      shell.appendChild(card);
    }
    const store = loadValidDrafts();
    const bn = isBn();
    card.innerHTML = `
      ${expiredBannerHtml()}
      <div class="cs-resume-head">
        <h3><i class="fa-solid fa-clipboard-check" style="color:#6d28d9"></i>${bn ? "ক্লার্ক স্ক্রুটিনি ড্রাফট (লোকাল)" : "Saved Claim Scrutiny Drafts (Local)"}</h3>
        <button type="button" class="cs-resume-btn" onclick="if(typeof showPage==='function') showPage('claimassistant');">${bn ? "ক্লেইম অ্যাসিস্ট্যান্ট খুলুন" : "Open Claim Assistant"}</button>
      </div>
      <div class="wbhs-prof-drafts-note">${bn ? "* গোপনীয়তার কারণে কোনো ক্লেইম ডেটা সার্ভারে সেভ হয় না। এই ড্রাফটগুলো কেবল এই ব্রাউজারে ৭ দিন পর্যন্ত থাকে; অন্য ডিভাইসে নিতে Export JSON ব্যবহার করুন।" : "* For privacy, zero claim data is stored on our server. These drafts live only in this browser for 7 days; use Export JSON inside Clerical Scrutiny to move across devices."}</div>
      ${buildListHtml(store, false)}
    `;
  };

  function boot() {
    renderClericalResumeBox();
    window.wbhsRenderProfileScrutinyDrafts();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
  setTimeout(boot, 500);
})();

;(function(){
  function addCsDdoLink(){
    var root = document.querySelector("#csRoot, .cs-shell, .cs-wrap");
    if (!root || root.querySelector(".wbhs-cs-ddo-link")) return;
    var bar = document.createElement("div");
    bar.className = "wbhs-cs-ddo-link no-print";
    bar.style.cssText = "margin:14px auto 4px;text-align:center;font-size:12.5px;";
    bar.innerHTML = '<a href="/wbhs-hoo-ddo/" onclick="if(typeof showPage===\'function\'){showPage(\'hooddo\');return false;}" style="display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;background:#f5f3ff;border:1px solid #ddd6fe;color:#5b21b6;font-weight:700;text-decoration:none;">Know your DDO / HOO (Search Directory) &rarr;</a>';
    root.appendChild(bar);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addCsDdoLink);
  else addCsDdoLink();
  if (typeof MutationObserver !== "undefined") {
    new MutationObserver(addCsDdoLink).observe(document.body, { childList: true, subtree: true });
  }
})();

/* === WBHS Care v216-L: Bulletproof (i) Privacy & Purpose Modal + Scroll-to-Top Arrow === */
(function () {
  function openCaInfoModal(show) {
    let m = document.getElementById("caInfoModal");
    if (!m) {
      m = document.createElement("div");
      m.id = "caInfoModal";
      m.className = "ca-info-modal no-print";
      m.innerHTML = `
        <div class="ca-info-dialog" role="dialog" aria-modal="true" aria-labelledby="caInfoTitle">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:12px">
            <h3 id="caInfoTitle" style="margin:0;font-size:17px;color:#1e293b"><i class="fa-solid fa-circle-info" style="color:#6d28d9;margin-right:6px"></i> About Claim Assistant</h3>
            <button type="button" data-ca-close="1" aria-label="Close" style="border:1px solid #e2e8f0;background:#f8fafc;width:32px;height:32px;border-radius:8px;cursor:pointer;font-size:15px;color:#475569">&times;</button>
          </div>
          <div style="font-size:13.5px;line-height:1.58;color:#334155;display:grid;gap:10px">
            <p style="margin:0"><strong>🔒 Privacy First (No Database Storage):</strong> We do <strong>not</strong> store any claim details, patient names, employee names, or documents in any database or server. Everything stays strictly inside your browser on this device.</p>
            <p style="margin:0"><strong>🎓 Purpose &amp; Guidance:</strong> Built purely for <strong>educational guidance</strong> and to help WBHS beneficiaries and dealing assistants prepare smooth, accurate, error-free claims.</p>
            <p style="margin:0"><strong>📋 Official Rules Apply:</strong> This tool does not auto-approve or auto-reject any claim. Always verify rates, forms, and admissibility against the latest official WBHS Government Orders / Memos before submission or disposal.</p>
          </div>
          <div style="margin-top:16px;text-align:right">
            <button type="button" data-ca-close="1" class="ca-btn ca-btn-primary" style="min-height:38px;padding:0 18px">Got it</button>
          </div>
        </div>`;
      document.body.appendChild(m);
      m.addEventListener("click", function (ev) {
        if (ev.target === m || ev.target.closest("[data-ca-close]")) m.hidden = true;
      });
    } else if (m.parentElement !== document.body) {
      document.body.appendChild(m);
    }
    m.hidden = !show;
  }
  window.caToggleInfoModal = openCaInfoModal;
  document.addEventListener("click", function (e) {
    if (e.target.closest("#caInfoBtn")) {
      e.preventDefault();
      e.stopPropagation();
      openCaInfoModal(true);
    }
  });
  function ensureUpBtn() {
    if (document.getElementById("caScrollTopBtn")) return;
    const b = document.createElement("button");
    b.id = "caScrollTopBtn";
    b.type = "button";
    b.className = "no-print";
    b.setAttribute("aria-label", "Scroll to top");
    b.innerHTML = '<i class="fa-solid fa-arrow-up"></i>';
    b.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
    document.body.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ensureUpBtn);
  else ensureUpBtn();
})();

window.csResetDraft = function () {
  if (!confirm("Clear current scrutiny answers and remarks?")) return;
  try { localStorage.removeItem("wbhs_claim_scrutiny_drafts_v1"); } catch (_) {}
  location.reload();
};
