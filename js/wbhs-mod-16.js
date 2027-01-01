/* id="wbhs-v104-cms-script" */

(function(){
  const SB_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const SB_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const DEFAULTS = [
    { key: "privacy_notice_en", label: "Privacy-First Notice (English) — use **bold** for bold text", value: "**My Health Mentor — Aty AI (WBHS Care)** does not collect names, phone numbers, emails, IP addresses, GPS locations, contacts, or device IDs from general users. Zero ads or tracking cookies are used. Only anonymous aggregate counts help us improve WBHS guides." },
    { key: "privacy_notice_bn", label: "Privacy-First Notice (বাংলা)", value: "My Health Mentor — Aty AI (WBHS Care) সাধারণ ব্যবহারকারীর কাছ থেকে নাম, ফোন নম্বর, ইমেইল, IP, GPS লোকেশন বা কোনো ব্যক্তিগত তথ্য সংগ্রহ করে না। কোনো বিজ্ঞাপন বা ট্র্যাকিং কুকি ব্যবহার করা হয় না।" },
    { key: "doctor_rules_title_en", label: "Doctor Directory Title (English)", value: "Doctor Directory · Important Advisory" },
    { key: "doctor_rules_title_bn", label: "Doctor Directory Title (বাংলা)", value: "ডাক্তার ডিরেক্টরি · জরুরি নির্দেশিকা" },
    { key: "doctor_rules_body_en", label: "Doctor Directory Body (English)", value: "This directory lists medical specialists associated with WBHS-empanelled hospitals for your convenience. Please note that individual doctors may consult only on specific OPD days, and cashless WBHS OPD applicability may vary by slot. Details are compiled from official hospital portals—please verify OPD timings, doctor availability, and WBHS coverage with the hospital reception or helpline prior to your visit." },
    { key: "doctor_rules_body_bn", label: "Doctor Directory Body (বাংলা)", value: "WBHS-তালিকাভুক্ত (Empanelled) হাসপাতালের সাথে যুক্ত বিশেষজ্ঞ ডাক্তারদের তথ্য আপনার সুবিধার্থে এখানে সংকলিত হয়েছে। অনুগ্রহ করে মনে রাখবেন, প্রতিটি ডাক্তার নির্দিষ্ট OPD দিনে ও সময়েই পরামর্শ দেন এবং সব স্লটে WBHS ক্যাশলেস OPD প্রযোজ্য নাও হতে পারে। হাসপাতালের অফিসিয়াল পোর্টাল থেকে প্রাপ্ত এই তথ্য ভিজিটের আগে অনুগ্রহ করে হাসপাতালের রিসেপশন বা হেল্পলাইন থেকে নিশ্চিত করে নিন।" },
    { key: "aty_disclaimer", label: "Ask Aty Disclaimer Note", value: "Guidance based on WBHS orders & directory data. Verify final eligibility with your DDO/hospital." },
    { key: "print_disclaimer", label: "Rate Estimator & Print Slip Disclaimer", value: "Illustrative estimate only based on WBHS orders. This is NOT an official Government of West Bengal portal or sanction document. Verify final admissibility with your DDO/hospital." },
    { key: "footer_disclaimer", label: "Footer Non-Government Disclaimer", value: "My Health Mentor (WBHS Care) is an independent informational initiative and is NOT an official Government of West Bengal website." }
  ];
  window.__wbhsCmsMap = {};

  function applyCmsToDom(map){
    // Privacy modal live body
    const pb = document.querySelector("#wbhsPrivacyModal .wbhs-v99-body p");
    function fmtRich(s){
      return String(s||"")
        .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")
        .replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>")
        .replace(/\n/g,"<br>");
    }
    if(pb && map.privacy_notice_en){
      const bn = (localStorage.getItem("wbhs_lang") || "en").startsWith("bn");
      const raw = (bn && map.privacy_notice_bn) ? map.privacy_notice_bn : map.privacy_notice_en;
      // Preserve bold automatically even if user edited text without ** markers
      const withBrand = /\*\*/.test(raw) ? raw : raw.replace(/^(My Health Mentor(?:\s*[—–-]\s*Aty AI\s*\(WBHS Care\))?)/, "**$1**");
      pb.innerHTML = fmtRich(withBrand);
    }
    // Print footer disclaimer
    const pf = document.getElementById("printFooterDisclaimer");
    if(pf && map.print_disclaimer){
      const sp = pf.querySelector("p, .pf-text") || pf;
      if(sp === pf) pf.setAttribute("data-live-disclaimer", map.print_disclaimer);
      else sp.textContent = map.print_disclaimer;
    }
    // Footer disclaimer note (if present)
    const fd = document.getElementById("wbhsLiveFooterDisclaimer");
    if(fd && map.footer_disclaimer) fd.textContent = map.footer_disclaimer;
    // Doctor Directory modal text (stored globally so toggle reads live values)
    window.__wbhsLiveDocRules = {
      title_en: map.doctor_rules_title_en || "",
      title_bn: map.doctor_rules_title_bn || "",
      body_en: map.doctor_rules_body_en || "",
      body_bn: map.doctor_rules_body_bn || ""
    };
  }

  async function loadLiveContent(){
    try{
      const r = await fetch(SB_URL + "/rest/v1/app_content_settings?select=key,value", {
        headers: { "apikey": SB_KEY }
      });
      if(!r.ok) return;
      const rows = await r.json();
      if(Array.isArray(rows)){
        rows.forEach(x=>{ if(x && x.key) window.__wbhsCmsMap[x.key] = x.value || ""; });
        applyCmsToDom(window.__wbhsCmsMap);
      }
    }catch(e){}
  }
  setTimeout(loadLiveContent, 1200);

  window.wbhsOpenContentEditorModal = async function(){
    const m = document.getElementById("wbhsContentEditorModal");
    const area = document.getElementById("wbhsCmsFormArea");
    const st = document.getElementById("wbhsCmsStatus");
    if(!m || !area) return;
    if(st) st.textContent = "";
    m.style.display = "";
    m.classList.add("open");
    await loadLiveContent();
    area.innerHTML = DEFAULTS.map(item=>{
      const val = (window.__wbhsCmsMap[item.key] !== undefined ? window.__wbhsCmsMap[item.key] : item.value)
        .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
      const rows = item.value.length > 90 ? 3 : 2;
      return `<div class="wbhs-v99-field">
        <label for="cms_${item.key}">${item.label}</label>
        <textarea id="cms_${item.key}" data-cms-key="${item.key}" rows="${rows}">${val}</textarea>
      </div>`;
    }).join("");
  };

  window.wbhsSaveContentSettings = async function(){
    const st = document.getElementById("wbhsCmsStatus");
    const btn = document.getElementById("wbhsCmsSaveBtn");
    if(btn){ btn.disabled = true; btn.textContent = "Saving…"; }
    if(st){ st.style.color = "#5b21b6"; st.textContent = "Saving changes…"; }
    try{
      let tok = "";
      if(window.atySupabase && window.atySupabase.auth){
        const { data } = await window.atySupabase.auth.getSession();
        tok = data?.session?.access_token || "";
      }
      if(!tok) throw new Error("Please verify Admin login first.");
      const payload = DEFAULTS.map(item=>{
        const el = document.getElementById("cms_" + item.key);
        return { key: item.key, label: item.label, value: (el ? el.value : item.value).trim(), updated_at: new Date().toISOString() };
      });
      const r = await fetch(SB_URL + "/rest/v1/app_content_settings?on_conflict=key", {
        method: "POST",
        headers: {
          "apikey": SB_KEY,
          "Authorization": "Bearer " + tok,
          "Content-Type": "application/json",
          "Prefer": "resolution=merge-duplicates,return=minimal"
        },
        body: JSON.stringify(payload)
      });
      if(!r.ok){
        const txt = await r.text().catch(()=>"");
        throw new Error(r.status === 404 ? "Table app_content_settings not created yet — run v104_content_settings.sql in Supabase SQL Editor." : ("Save failed (" + r.status + "): " + txt.slice(0,120)));
      }
      payload.forEach(p=>{ window.__wbhsCmsMap[p.key] = p.value; });
      applyCmsToDom(window.__wbhsCmsMap);
      if(st){ st.style.color = "#047857"; st.textContent = "Saved live! All users will see the updated text immediately."; }
    }catch(e){
      if(st){ st.style.color = "#b91c1c"; st.textContent = (e && e.message) || "Could not save."; }
    }finally{
      if(btn){ btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Save Live'; }
    }
  };
})();

;
/* id="wbhs-v106-modal-close" */

(function(){
  window.wbhsCloseModal = function(elOrId){
    const m = typeof elOrId === "string" ? document.getElementById(elOrId) : elOrId;
    if(!m) return;
    m.classList.remove("open");
    m.style.display = "";
  };
  document.addEventListener("click", function(ev){
    const t = ev.target;
    if(!t) return;
    if(t.classList && t.classList.contains("wbhs-v99-modal-bg")){
      window.wbhsCloseModal(t); return;
    }
    const xBtn = t.closest && t.closest(".wbhs-v99-x, [data-wbhs-close-modal]");
    if(xBtn){
      const bg = xBtn.closest(".wbhs-v99-modal-bg");
      if(bg) window.wbhsCloseModal(bg);
    }
  });
  document.addEventListener("keydown", function(ev){
    if(ev.key === "Escape"){
      document.querySelectorAll(".wbhs-v99-modal-bg.open").forEach(m=>window.wbhsCloseModal(m));
    }
  });
  // Direct safe Cancel button handler in Edit Disclaimers
  const cmsCancel = document.querySelector("#wbhsContentEditorModal .wbhs-v99-btn-soft");
  if(cmsCancel){
    cmsCancel.setAttribute("data-wbhs-close-modal","1");
    cmsCancel.onclick = function(){ window.wbhsCloseModal("wbhsContentEditorModal"); };
  }
})();

;
/* id="wbhs-v108-direct-modals" */

(function(){
  const SB_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const SB_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const SITE_URL = "https://www.myhealthmentor.in";

  function openModalClean(id){
    const m = document.getElementById(id);
    if(!m){ alert("Modal not found: " + id); return null; }
    // Ensure modal lives directly on document.body so nothing clips or hides it
    if(m.parentNode !== document.body) document.body.appendChild(m);
    m.style.display = "";
    m.classList.add("open");
    return m;
  }

  window.wbhsOpenAnalyticsModal = async function(){
    const m = openModalClean("wbhsAnalyticsModal");
    const b = document.getElementById("wbhsAnalyticsBody");
    if(!m || !b) return;
    b.innerHTML = '<p style="color:#64748b;text-align:center;padding:18px 0">Loading anonymous analytics…</p>';
    let tok = "";
    try{
      if(window.atySupabase && window.atySupabase.auth){
        const res = await window.atySupabase.auth.getSession();
        tok = res?.data?.session?.access_token || "";
      }
    }catch(e){}
    const hdrs = { "apikey": SB_KEY, "Authorization": "Bearer " + (tok || SB_KEY) };
    async function countRows(table){
      try{
        const r = await fetch(SB_URL + "/rest/v1/" + table + "?select=*&limit=1", {
          headers: Object.assign({}, hdrs, {"Prefer": "count=exact"})
        });
        if(!r.ok) return null;
        const cr = r.headers.get("content-range") || "";
        const mm = cr.match(/\/(\d+)$/);
        return mm ? Number(mm[1]) : 0;
      }catch(e){ return null; }
    }
    try{
      const [atyEvents, atyConvs, atyMsgs, pushSubs, appRes] = await Promise.all([
        countRows("aty_usage_events"),
        countRows("aty_conversations"),
        countRows("aty_messages"),
        countRows("push_subscriptions"),
        fetch(SB_URL + "/rest/v1/app_analytics_events?select=event_type,category,label,created_at&order=created_at.desc&limit=500", { headers: hdrs }).catch(()=>null)
      ]);
      let appEvents = [], ok = false;
      if(appRes && appRes.ok){ ok = true; appEvents = await appRes.json().catch(()=>[]); }
      const opens = appEvents.filter(x=>x.event_type==="app_open").length;
      const shares = appEvents.filter(x=>x.event_type==="app_share").length;
      const installs = appEvents.filter(x=>x.event_type==="pwa_install").length;
      const pageMap = {};
      appEvents.filter(x=>x.event_type==="page_view" && x.label).forEach(x=>{ pageMap[x.label] = (pageMap[x.label]||0)+1; });
      const topPages = Object.entries(pageMap).sort((a,b)=>b[1]-a[1]).slice(0,5);
      const fmt = v => (v===null||v===undefined) ? "—" : Number(v).toLocaleString();
      b.innerHTML = `
        <div class="wbhs-v99-kpis">
          <div class="wbhs-v99-kpi"><b>${fmt(atyConvs)}</b><span>Aty Chats</span></div>
          <div class="wbhs-v99-kpi"><b>${fmt(atyMsgs)}</b><span>Aty Messages</span></div>
          <div class="wbhs-v99-kpi"><b>${fmt(atyEvents)}</b><span>Usage Events</span></div>
          <div class="wbhs-v99-kpi"><b>${fmt(pushSubs)}</b><span>Push Subscribers</span></div>
        </div>
        ${ok ? `
          <div class="wbhs-v99-kpis">
            <div class="wbhs-v99-kpi"><b>${opens}</b><span>App Opens (last 500)</span></div>
            <div class="wbhs-v99-kpi"><b>${shares}</b><span>App Shares</span></div>
            <div class="wbhs-v99-kpi"><b>${installs}</b><span>PWA Installs</span></div>
          </div>
          <h4 style="margin:12px 0 6px;font-size:12.5px;color:#475569;text-transform:uppercase;letter-spacing:.04em">Top Pages (Anonymous)</h4>
          <ul class="wbhs-v99-list">
            ${topPages.length ? topPages.map(([k,v])=>`<li><span>${k}</span><strong>${v}</strong></li>`).join("") : '<li><span>No page views logged yet</span><strong>0</strong></li>'}
          </ul>
        ` : `
          <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:12px;font-size:12.5px;color:#92400e">
            <strong>Permission check:</strong> Could not read <code>app_analytics_events</code> (${appRes ? appRes.status : "network"}). Make sure you are signed in as Admin.
          </div>
        `}
        <p style="margin:12px 0 0;font-size:11.5px;color:#64748b"><i class="fa-solid fa-shield-halved" style="color:#059669"></i> Privacy-First: Zero names, emails, phones, IPs, or GPS collected.</p>
      `;
    }catch(err){
      b.innerHTML = '<p style="color:#b91c1c">Could not load analytics: ' + (err && err.message || err) + '</p>';
    }
  };

  window.wbhsOpenPushModal = function(){
    const m = openModalClean("wbhsPushModal");
    const st = document.getElementById("wbhsPushStatus");
    if(st){
      st.style.color = "#64748b";
      st.textContent = "Note: Sending live notifications requires the send_push Edge Function handler in wbhs-admin-api.";
    }
    return m;
  };
})();

;
/* id="wbhs-v109-top-layer" */

(function(){
  const _origPost = window.wbhsOpenAdminUpdatesModal;
  if(typeof _origPost === "function"){
    window.wbhsOpenAdminUpdatesModal = function(){
      const r = _origPost.apply(this, arguments);
      const m = document.getElementById("wbhsAdminUpdModal");
      if(m && m.parentNode !== document.body) document.body.appendChild(m);
      return r;
    };
  }
  const _origCms = window.wbhsOpenContentEditorModal;
  if(typeof _origCms === "function"){
    window.wbhsOpenContentEditorModal = function(){
      const m = document.getElementById("wbhsContentEditorModal");
      if(m && m.parentNode !== document.body) document.body.appendChild(m);
      return _origCms.apply(this, arguments);
    };
  }
  // Ensure #adminPage never creates a higher stacking context than modals
  document.addEventListener("click", function(ev){
    const btn = ev.target && ev.target.closest && ev.target.closest("#adminPage .admin-fullscreen-bar button");
    if(!btn) return;
    setTimeout(function(){
      document.querySelectorAll(".wbhs-v99-modal-bg.open, #wbhsAdminUpdModal.open").forEach(function(m){
        if(m.parentNode !== document.body) document.body.appendChild(m);
        m.style.zIndex = "2147483000";
      });
    }, 10);
  });
})();

