/* id="wbhs-v99-script" */

(function(){
  const SB_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const SB_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const SITE_URL = "https://www.myhealthmentor.in";

  function showMiniToast(msg){
    const el = document.getElementById("wbhsMiniToast");
    if(!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(()=>el.classList.remove("show"), 2600);
  }

  // Zero-PII anonymous analytics tracker (NO name, email, phone, IP, GPS, or device ID)
  window.wbhsTrack = function(eventType, category, label){
    try{
      if(!/^https?:$/.test(location.protocol)) return;
      const body = {
        event_type: String(eventType||"event").slice(0,40),
        category: String(category||"").slice(0,40),
        label: String(label||"").trim().slice(0,80)
      };
      fetch(SB_URL + "/rest/v1/app_analytics_events", {
        method: "POST",
        headers: { "apikey": SB_KEY, "Content-Type": "application/json", "Prefer": "return=minimal" },
        body: JSON.stringify(body),
        keepalive: true
      }).catch(()=>{});
    }catch(e){}
  };

  // Track initial app open once per load
  setTimeout(()=>window.wbhsTrack("app_open","pwa", (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ? "standalone" : "browser"), 1800);

  // Hook page navigation for anonymous page views
  const _origShowPage = window.showPage;
  if(typeof _origShowPage === "function"){
    window.showPage = function(pg){
      try{ if(pg && pg !== "admin") window.wbhsTrack("page_view","nav", String(pg)); }catch(e){}
      return _origShowPage.apply(this, arguments);
    };
  }

  // Native Share App + clipboard fallback
  window.wbhsShareApp = async function(){
    window.wbhsTrack("app_share","share","app");
    const shareData = {
      title: "My Health Mentor — Aty AI (WBHS Care)",
      text: "*My Health Mentor · Ask Aty*\nIndependent WBHS guide for hospitals, doctors, circulars, rates & Smart FAQ.",
      url: SITE_URL,
      __wbhsAttachBanner: true
    };
    try{
      if(navigator.share){
        await navigator.share(shareData);
        return;
      }
    }catch(e){
      if(e && e.name === "AbortError") return;
    }
    try{
      await navigator.clipboard.writeText(SITE_URL);
      showMiniToast("Link copied! Ready to share.");
    }catch(e){
      prompt("Copy link to share:", SITE_URL);
    }
  };

  window.wbhsOpenPrivacyModal = function(){
    document.getElementById("wbhsPrivacyModal")?.classList.add("open");
  };

  // Track PWA install event
  window.addEventListener("appinstalled", ()=>window.wbhsTrack("pwa_install","pwa","installed"));

  // Admin: Zero-PII Analytics Viewer
  window.wbhsOpenAnalyticsModal = async function(){
    const m = document.getElementById("wbhsAnalyticsModal");
    const b = document.getElementById("wbhsAnalyticsBody");
    if(!m || !b) return;
    m.classList.add("open");
    b.innerHTML = '<p style="color:#64748b;text-align:center">Loading anonymous analytics…</p>';
    let tok = "";
    try{
      if(window.atySupabase && window.atySupabase.auth){
        const {data} = await window.atySupabase.auth.getSession();
        tok = data?.session?.access_token || "";
      }
    }catch(e){}
    const hdrs = { "apikey": SB_KEY, "Authorization": tok ? "Bearer " + tok : "Bearer " + SB_KEY };
    async function countRows(table){
      try{
        const r = await fetch(SB_URL + "/rest/v1/" + table + "?select=*&limit=1", {
          headers: Object.assign({}, hdrs, {"Prefer": "count=exact"})
        });
        if(!r.ok) return null;
        const cr = r.headers.get("content-range") || "";
        const m = cr.match(/\/(\d+)$/);
        return m ? Number(m[1]) : 0;
      }catch(e){ return null; }
    }
    const [atyEvents, atyConvs, atyMsgs, pushSubs, appEventsRes] = await Promise.all([
      countRows("aty_usage_events"),
      countRows("aty_conversations"),
      countRows("aty_messages"),
      countRows("push_subscriptions"),
      fetch(SB_URL + "/rest/v1/app_analytics_events?select=event_type,category,label,created_at&order=created_at.desc&limit=500", { headers: hdrs }).catch(()=>null)
    ]);
    let appEvents = [];
    let tableReady = false;
    if(appEventsRes && appEventsRes.ok){
      tableReady = true;
      appEvents = await appEventsRes.json().catch(()=>[]);
    }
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
      ${tableReady ? `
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
          <strong>Setup needed for live App Opens / Shares / Searches:</strong> Run <code>v99_analytics_and_push.sql</code> once in Supabase SQL Editor. Zero personal data is stored.
        </div>
      `}
      <p style="margin:12px 0 0;font-size:11.5px;color:#64748b"><i class="fa-solid fa-shield-halved" style="color:#059669"></i> Privacy-First: Only anonymous aggregate counts are tracked — zero names, emails, phones, IPs, or GPS.</p>
    `;
  };

  // Admin: Push Alerts modal (wired to wbhs-admin-api send_push action)
  window.wbhsOpenPushModal = function(){
    document.getElementById("wbhsPushStatus").textContent = "";
    document.getElementById("wbhsPushModal")?.classList.add("open");
  };
  window.wbhsSendAdminPush = async function(isTest){
    const title = (document.getElementById("wbhsPushTitle")?.value || "").trim();
    const message = (document.getElementById("wbhsPushMsg")?.value || "").trim();
    const url = (document.getElementById("wbhsPushUrl")?.value || SITE_URL).trim();
    const st = document.getElementById("wbhsPushStatus");
    if(!title || !message){
      st.style.color = "#b91c1c";
      st.textContent = "Please enter both a title and a short message.";
      return;
    }
    st.style.color = "#5b21b6";
    st.textContent = isTest ? "Sending test notification…" : "Sending to all subscribers…";
    try{
      let tok = "";
      if(window.atySupabase && window.atySupabase.auth){
        const {data} = await window.atySupabase.auth.getSession();
        tok = data?.session?.access_token || "";
      }
      if(!tok) throw new Error("Please sign in as admin first.");
      const res = await fetch(SB_URL + "/functions/v1/wbhs-admin-api", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + tok, "apikey": SB_KEY },
        body: JSON.stringify({ action: "send_push", test_only: !!isTest, title, message, url })
      });
      const out = await res.json().catch(()=>({}));
      if(!res.ok) throw new Error(out.error || "Edge Function push handler not deployed yet.");
      st.style.color = "#047857";
      st.textContent = isTest ? "Test notification sent!" : ("Sent to " + (out.sent || 0) + " subscriber(s).");
    }catch(err){
      st.style.color = "#b45309";
      st.textContent = err.message || "Could not send push notification.";
    }
  };


  // v100: Clean Doctor metadata helper (extract Reg No, hide 0 Yrs Exp, normalize (Dr).)
  window._wbhsCleanDocMeta = function(doc){
    doc = doc || {};
    var rawName = String(doc.doctor_name || doc.full_name || doc.name || "Doctor").trim();
    var cleanName = rawName.replace(/^\(\s*Dr\.?\s*\)\.?\s*/i, "Dr. ").replace(/^Dr\.?\s+/i, "Dr. ");
    var rawQual = String(doc.qualification_designation || doc.qualifications || doc.qualification || "").trim();
    var rawReg = String(doc.medical_registration_no || "").trim();
    var regMissing = !rawReg || /not listed/i.test(rawReg);
    var mReg = rawQual.match(/\breg(?:n|istration)?\.?\s*(?:no\.?)?\s*[:\-]\s*([A-Za-z0-9][A-Za-z0-9\/\-]*)/i);
    if(regMissing && mReg && mReg[1]){
      rawReg = mReg[1].trim();
      regMissing = false;
    }
    var expVal = Number(doc.experience_years || doc.years_of_experience || 0);
    if(!(expVal > 0)){
      var mExp = rawQual.match(/\b(\d{1,2})\s*\+?\s*(?:yrs?|years?)\s*(?:exp\.?|experience)?\b/i);
      if(mExp && Number(mExp[1]) > 0) expVal = Number(mExp[1]);
    }
    var cleanQual = rawQual
      .replace(/;?\s*\b0\s*(?:yrs?|years?)\s*(?:exp\.?|experience)?\b/gi, "")
      .replace(/;?\s*\breg(?:n|istration)?\.?\s*(?:no\.?)?\s*[:\-]\s*[A-Za-z0-9\/\-]+/gi, "")
      .replace(/(?:^\s*[;,·•.]+\s*)|(?:\s*[;,·•.]+\s*$)/g, "")
      .replace(/\s*[;]+\s*[;]+\s*/g, "; ")
      .replace(/\s{2,}/g, " ")
      .trim();
    return {
      name: cleanName,
      qual: cleanQual || "WBHS Verified Specialist",
      qualShort: cleanQual,
      reg: regMissing ? "Not listed in hospital official website" : rawReg,
      exp: expVal > 0 ? (expVal + "+ Years") : "Not listed"
    };
  };

  // Service Worker Update Banner (In-app "New update available — Tap to Refresh")
  if("serviceWorker" in navigator && /^https?:$/.test(location.protocol)){
    navigator.serviceWorker.ready.then(reg=>{
      const showUpdate = worker=>{
        const bar = document.getElementById("wbhsUpdateToast");
        const btn = document.getElementById("wbhsUpdateReloadBtn");
        if(!bar || !btn) return;
        bar.classList.add("show");
        btn.onclick = ()=>{
          if(worker) worker.postMessage({type:"SKIP_WAITING"});
          setTimeout(()=>location.reload(), 200);
        };
      };
      if(reg.waiting) showUpdate(reg.waiting);
      reg.addEventListener("updatefound", ()=>{
        const nw = reg.installing;
        if(!nw) return;
        nw.addEventListener("statechange", ()=>{
          if(nw.state === "installed" && navigator.serviceWorker.controller){
            showUpdate(nw);
          }
        });
      });
    }).catch(()=>{});
  }
})();

