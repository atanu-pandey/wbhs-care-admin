/* id="wbhs-v183-admin-pwa-js" */

(function(){
  window.wbhsDesktopPwaBack = function(){
    try {
      if (window.history && window.history.length > 1) {
        window.history.back();
        return;
      }
    } catch(_) {}
    if (typeof window.showPage === "function") window.showPage("home");
    else window.location.href = "/";
  };

  function getSb(){
    try { return (typeof atySupabase !== "undefined" && atySupabase) ? atySupabase : (window.atySupabase || null); } catch(_) { return window.atySupabase || null; }
  }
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

  window.wbhsOpenAdminContribModal = function(){
    var m = document.getElementById("wbhsAdminContribModal");
    if (!m) return;
    m.classList.add("open");
    m.style.display = "flex";
    window.wbhsLoadAdminContributions();
  };
  window.wbhsCloseAdminContribModal = function(){
    var m = document.getElementById("wbhsAdminContribModal");
    if (!m) return;
    m.classList.remove("open");
    m.style.display = "none";
  };

  window.wbhsLoadAdminContributions = async function(){
    var listEl = document.getElementById("wbhsAdmContribList");
    var statEl = document.getElementById("wbhsAdmContribStatus");
    var filterVal = (document.getElementById("wbhsAdmContribFilter") || {}).value || "all";
    if (!listEl) return;
    var sb = getSb();
    if (!sb || !sb.auth) {
      if (statEl) statEl.textContent = "Connection not ready. Please refresh.";
      return;
    }
    if (statEl) statEl.textContent = "Loading…";
    try {
      var q = sb
        .from("public_data_contributions")
        .select("id,user_id,entity_type,contribution_type,target_record_id,proposed_data,previous_data,source_type,evidence_url,evidence_note,status,admin_note,submitted_at,reviewed_at")
        .order("submitted_at", { ascending: false })
        .limit(100);
      if (filterVal && filterVal !== "all") q = q.eq("status", filterVal);
      var res = await q;
      if (res && res.error) throw res.error;
      var rows = (res && res.data) ? res.data : [];
      if (statEl) statEl.textContent = rows.length + " submission(s)";
      if (!rows.length) {
        listEl.innerHTML = '<div style="padding:18px;text-align:center;color:#64748b;font-size:13px">No contributions found for this status.</div>';
        return;
      }
      listEl.innerHTML = rows.map(function(r){
        var pd = r.proposed_data || {};
        var st = String(r.status || "pending");
        var dt = r.submitted_at ? new Date(r.submitted_at).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "";
        var evLink = r.evidence_url ? ('<a href="' + escHtml(r.evidence_url) + '" target="_blank" rel="noopener noreferrer" style="color:#6d28d9;font-weight:600">Open Evidence</a>') : '<span style="color:#94a3b8">No link</span>';
        var idSafe = escHtml(r.id);
        return '<div class="wbhs-adm-contrib-card" data-cid="' + idSafe + '">' +
          '<div class="wbhs-adm-contrib-top">' +
            '<strong>' + escHtml(TYPE_LABELS[r.contribution_type] || r.contribution_type) + ' · <span style="text-transform:uppercase;font-size:11px;color:#6d28d9">' + escHtml(r.entity_type) + '</span></strong>' +
            '<span class="wbhs-contrib-badge ' + escHtml(st) + '">' + escHtml(st.replace(/_/g, " ")) + '</span>' +
          '</div>' +
          '<div class="wbhs-adm-contrib-grid">' +
            '<div><strong>Target/ID:</strong> ' + escHtml(r.target_record_id || "—") + '</div>' +
            '<div><strong>Submitted:</strong> ' + escHtml(dt) + '</div>' +
            '<div><strong>Hospital:</strong> ' + escHtml(pd.hospital_name || "—") + '</div>' +
            '<div><strong>Doctor:</strong> ' + escHtml(pd.doctor_name || "—") + '</div>' +
            '<div><strong>Department:</strong> ' + escHtml(pd.department || "—") + (pd.department_is_custom ? ' <em>(custom)</em>' : '') + '</div>' +
            '<div><strong>OPD:</strong> ' + escHtml(pd.opd_schedule || "—") + '</div>' +
            '<div><strong>Evidence:</strong> ' + evLink + (r.evidence_note ? (' · ' + escHtml(r.evidence_note)) : '') + '</div>' +
            '<div><strong>Source:</strong> ' + escHtml(r.source_type || "Public review") + '</div>' +
          '</div>' +
          '<div style="font-size:12.5px;background:#fff;padding:8px 10px;border-radius:8px;border:1px solid #e2e8f0"><strong>Details:</strong> ' + escHtml(pd.details || "—") + '</div>' +
          '<div class="wbhs-adm-contrib-controls">' +
            '<select id="admSt_' + idSafe + '">' +
              '<option value="pending"' + (st === "pending" ? " selected" : "") + '>Pending</option>' +
              '<option value="under_review"' + (st === "under_review" ? " selected" : "") + '>Under Review</option>' +
              '<option value="need_more_info"' + (st === "need_more_info" ? " selected" : "") + '>Need More Info</option>' +
              '<option value="approved"' + (st === "approved" ? " selected" : "") + '>Approved (Review only)</option>' +
              '<option value="rejected"' + (st === "rejected" ? " selected" : "") + '>Rejected</option>' +
            '</select>' +
            '<input type="text" id="admNote_' + idSafe + '" value="' + escHtml(r.admin_note || "") + '" placeholder="Admin note (visible to user in My Contributions)…" />' +
            '<button type="button" class="wbhs-contrib-btn" style="padding:7px 12px;font-size:12px" onclick="wbhsSaveAdminContribution(\'' + idSafe + '\',\'' + escHtml(st) + '\')">Save Review</button>' +
          '</div>' +
        '</div>';
      }).join("");
    } catch (e) {
      if (statEl) statEl.textContent = "Error: " + (e && e.message ? e.message : String(e)) + " (Verify admin app_metadata role)";
    }
  };

  window.wbhsSaveAdminContribution = async function(id, oldStatus){
    var sb = getSb();
    var statEl = document.getElementById("wbhsAdmContribStatus");
    if (!sb) return;
    var newStatus = (document.getElementById("admSt_" + id) || {}).value || "pending";
    var note = ((document.getElementById("admNote_" + id) || {}).value || "").trim();
    if (statEl) statEl.textContent = "Saving review…";
    try {
      var sessRes = await sb.auth.getSession();
      var adminUid = (sessRes && sessRes.data && sessRes.data.session && sessRes.data.session.user) ? sessRes.data.session.user.id : null;
      var upd = await sb
        .from("public_data_contributions")
        .update({
          status: newStatus,
          admin_note: note || null,
          reviewed_by: adminUid,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        })
        .eq("id", id);
      if (upd && upd.error) throw upd.error;
      // Record immutable audit trail entry (never swallow audit insert errors!)
      var aud = await sb.from("public_data_contribution_audit_log").insert({
        contribution_id: id,
        actor_id: adminUid,
        old_status: oldStatus,
        new_status: newStatus,
        note: note || null
      });
      if (aud && aud.error) {
        if (statEl) statEl.textContent = "Status updated (" + newStatus.replace(/_/g, " ") + "), BUT audit log failed: " + (aud.error.message || String(aud.error));
        return;
      }
      if (statEl) statEl.textContent = "Saved & audited: " + newStatus.replace(/_/g, " ") + (newStatus === "approved" ? " (review status only — apply to Core manually)" : "");
      window.wbhsLoadAdminContributions();
    } catch (e) {
      if (statEl) statEl.textContent = "Save failed: " + (e && e.message ? e.message : String(e));
    }
  };
})();

;
/* id="wbhs-v190-final-runtime" */

(function(){
  "use strict";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  // [1] Bell Read-Once Flow: All checked for today -> Show earlier read -> View Full Order -> exact order card
  const READ_KEY = "wbhs_upd_read_ids_v1";
  const getRead = () => { try { return new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]")); } catch(e){ return new Set(); } };
  const saveRead = set => { try { localStorage.setItem(READ_KEY, JSON.stringify(Array.from(set))); } catch(e){} };
  const markReadId = id => { const s = getRead(); s.add(String(id)); saveRead(s); };
  const origBell = window.wbhsOpenUpdatesFeedModal;

  window.wbhsOpenUpdatesFeedModal = function(singleItem){
    let modal = document.getElementById("wbhsUpdatesFeedModal");
    if(!modal){
      modal = document.createElement("div");
      modal.id = "wbhsUpdatesFeedModal";
      modal.className = "wbhs-ord-modal";
      modal.onclick = ev => { if(ev.target === modal) modal.classList.remove("open"); };
      document.body.appendChild(modal);
    }

    const hasCached = Array.isArray(window.__wbhsAdminUpdates) && window.__wbhsAdminUpdates.length > 0;
    let loading = !hasCached && !singleItem;
    let list = (() => {
      const all = Array.isArray(window.__wbhsAdminUpdates) ? window.__wbhsAdminUpdates : [];
      return singleItem ? [singleItem, ...all.filter(x => x.id !== singleItem.id)] : all;
    })();
    let showEarlier = false;

    const render = () => {
      const read = getRead();
      const unread = list.filter(u => !read.has(String(u.id)));
      const readItems = list.filter(u => read.has(String(u.id)));
      const showing = showEarlier ? readItems : unread;

      let bodyHtml = "";
      if(loading && list.length === 0){
        bodyHtml = `<div style="text-align:center;padding:28px 12px;color:#64748b;font-size:13px"><i class="fa-solid fa-circle-notch fa-spin" style="color:#6d28d9;font-size:20px;margin-bottom:8px;display:block"></i>Loading latest alerts…</div>`;
      } else if(!showEarlier && unread.length === 0){
        bodyHtml = `<div style="text-align:center;padding:24px 12px">
          <div style="width:46px;height:46px;border-radius:50%;background:#dcfce7;color:#16a34a;display:inline-flex;align-items:center;justify-content:center;font-size:22px;margin-bottom:10px"><i class="fa-solid fa-check"></i></div>
          <h4 style="margin:0 0 6px;font-size:16px;font-weight:800;color:#0f172a">All checked for today</h4>
          <p style="margin:0 0 14px;font-size:13px;color:#475569">You're all caught up on new alerts. All official WBHS circulars live permanently in Orders.</p>
          <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap">
            <button type="button" class="wbhs-act-btn primary" style="padding:8px 14px;font-size:12.5px;border-radius:10px" onclick="document.getElementById('wbhsUpdatesFeedModal').classList.remove('open');if(typeof showPage==='function')showPage('orders')"><i class="fa-solid fa-book-open"></i> Browse Orders</button>
            ${readItems.length ? `<button type="button" class="wbhs-act-btn" style="padding:8px 14px;font-size:12.5px;border-radius:10px;background:#f1f5f9;color:#334155" id="wbhsShowEarlierBtn">Show earlier read (${readItems.length})</button>` : ""}
          </div>
        </div>`;
      } else {
        bodyHtml = showing.map(u => {
          const memoMatch = (String(u.title_en||"")+" "+String(u.summary_en||"")).match(/\d{1,5}-F\(MED\)(?:WB)?/i);
          const memoNo = memoMatch ? memoMatch[0] : "";
          return `<article style="border:1px solid #ece8f8;border-radius:14px;padding:14px 16px;background:#fff;margin-bottom:10px">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
              <span style="background:#f5f3ff;color:#6d28d9;font-size:11px;font-weight:800;padding:3px 9px;border-radius:999px">${esc(u.category||"Circular Alert")}</span>
              <span style="font-size:11.5px;color:#64748b">${esc((u.created_at||"").slice(0,10))}</span>
            </div>
            <h4 style="margin:0 0 6px;font-size:15px;font-weight:800;color:#0f172a">${esc(u.title_en||"")}</h4>
            <p style="margin:0 0 10px;font-size:13px;color:#475569;line-height:1.55">${esc(u.summary_en||"")}</p>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              ${memoNo ? `<button type="button" class="wbhs-act-btn primary" style="padding:7px 12px;font-size:12px;border-radius:10px" onclick="wbhsMarkUpdDoneAndGo('${esc(u.id)}','orders','${esc(memoNo)}')"><i class="fa-solid fa-file-pdf"></i> View Full Order →</button>` : ""}
              ${!read.has(String(u.id)) ? `<button type="button" class="wbhs-act-btn" style="padding:7px 12px;font-size:12px;border-radius:10px;background:#f1f5f9;color:#334155" onclick="wbhsMarkUpdDone('${esc(u.id)}')"><i class="fa-solid fa-check"></i> Mark read</button>` : ""}
            </div>
          </article>`;
        }).join("");
        if(showEarlier){
          bodyHtml += `<div style="text-align:center;margin-top:6px"><button type="button" class="wbhs-act-btn" style="padding:7px 14px;font-size:12px;border-radius:10px;background:#f1f5f9;color:#334155" id="wbhsHideEarlierBtn">Hide earlier read</button></div>`;
        }
      }

      modal.innerHTML = `<div class="wbhs-ord-sheet" style="max-width:540px">
        <div class="wbhs-ord-sheet-art" style="background:linear-gradient(135deg,#5b21b6,#7c3aed);min-height:64px;padding:14px 18px">
          <div class="wbhs-ord-sheet-top">
            <span class="wbhs-insh-tag"><i class="fa-solid fa-bell"></i> Alerts &amp; Updates</span>
            <button type="button" class="wbhs-insh-pill-btn" aria-label="Close" onclick="document.getElementById('wbhsUpdatesFeedModal').classList.remove('open')"><i class="fa-solid fa-xmark"></i></button>
          </div>
        </div>
        <div class="wbhs-ord-sheet-body" style="padding:16px 18px">${bodyHtml}</div>
      </div>`;

      const se = document.getElementById("wbhsShowEarlierBtn");
      if(se) se.onclick = () => { showEarlier = true; render(); };
      const he = document.getElementById("wbhsHideEarlierBtn");
      if(he) he.onclick = () => { showEarlier = false; render(); };
    };

    window.wbhsMarkUpdDone = function(id){ markReadId(id); render(); };
    window.wbhsMarkUpdDoneAndGo = function(id, page, memoNo){
      markReadId(id);
      modal.classList.remove("open");
      if(typeof window.showPage === "function") window.showPage(page);
      if(page === "orders" && memoNo){
        const inp = document.getElementById("orderSearchInput");
        if(inp && inp.value){ inp.value = ""; inp.dispatchEvent(new Event("input", { bubbles: true })); }
        let tries = 0;
        const go = async () => {
          if(typeof window.wbhsOpenOrderByMemo === "function"){
            if(await window.wbhsOpenOrderByMemo(memoNo)) return;
          }
          if(++tries < 12) setTimeout(go, 200);
        };
        setTimeout(go, 120);
      }
    };

    render();
    modal.classList.add("open");

    fetch("https://hvlrclvfqyvsksurnnur.supabase.co/rest/v1/wbhs_updates?is_published=eq.true&order=created_at.desc&limit=6", {
      headers: { apikey: "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh", Accept: "application/json" }
    }).then(res => res.ok ? res.json().catch(()=>[]) : null).then(rows => {
      loading = false;
      if(Array.isArray(rows)){
        window.__wbhsAdminUpdates = rows;
        list = singleItem ? [singleItem, ...rows.filter(x => x.id !== singleItem.id)] : rows;
      }
      if(modal.classList.contains("open")) render();
    }).catch(() => {
      loading = false;
      if(modal.classList.contains("open")) render();
    });
  };

  // [3] Desktop Floating X outside #wbhsInshortsFullModal.open + background scroll lock
  function syncFloatClose(){
    const ov = document.getElementById("wbhsInshortsFullModal");
    const isOpen = !!(ov && ov.classList.contains("open"));
    document.documentElement.classList.toggle("wbhs-swipe-lock", isOpen);
    document.body.classList.toggle("wbhs-swipe-lock", isOpen);
    let fx = document.getElementById("wbhsDesktopFloatClose");
    if(isOpen && window.innerWidth >= 900){
      if(!fx){
        fx = document.createElement("button");
        fx.type = "button";
        fx.id = "wbhsDesktopFloatClose";
        fx.setAttribute("aria-label", "Close");
        fx.innerHTML = "&times;";
        fx.onclick = () => { const m = document.getElementById("wbhsInshortsFullModal"); if(m) m.classList.remove("open"); syncFloatClose(); };
        document.body.appendChild(fx);
      }
      fx.style.display = "flex";
    } else if(fx){
      fx.style.display = "none";
    }
  }
  const mo = new MutationObserver(syncFloatClose);
  setInterval(() => {
    const ov = document.getElementById("wbhsInshortsFullModal");
    if(ov && !ov.dataset.v190finWatched){ ov.dataset.v190finWatched = "1"; mo.observe(ov, { attributes: true, attributeFilter: ["class"] }); }
    syncFloatClose();
  }, 450);
  window.addEventListener("resize", syncFloatClose, { passive: true });
  document.addEventListener("keydown", e => { if(e.key === "Escape"){ const ov = document.getElementById("wbhsInshortsFullModal"); if(ov && ov.classList.contains("open")){ ov.classList.remove("open"); syncFloatClose(); } } });

  // [9] Profile Edit Icon lock/unlock mode (Desktop + Mobile)
  function setupProfileLock(){
    const form = document.getElementById("wbhsProfForm");
    const saveBtn = document.getElementById("wbhsProfSaveBtn");
    const editIcon = document.getElementById("wbhsProfEditIconBtn");
    if(!form || !saveBtn || !editIcon || form.dataset.v190finLock === "1") return;
    form.dataset.v190finLock = "1";
    const setLocked = locked => {
      form.dataset.locked = locked ? "1" : "0";
      form.querySelectorAll("input, select, textarea").forEach(el => { if(el.type !== "hidden") el.disabled = locked; });
      form.querySelectorAll(".wbhs-blood-opt-btn, .wbhs-prof-int-chip").forEach(b => { b.disabled = locked; b.style.opacity = locked ? "0.65" : ""; b.style.pointerEvents = locked ? "none" : ""; });
      saveBtn.style.display = locked ? "none" : "inline-flex";
      editIcon.setAttribute("aria-pressed", locked ? "false" : "true");
      editIcon.style.background = locked ? "#f5f3ff" : "#059669";
      editIcon.style.borderColor = locked ? "#c4b5fd" : "#059669";
      editIcon.style.color = locked ? "#5b21b6" : "#fff";
      editIcon.title = locked ? "Edit Profile" : "Save Profile";
      editIcon.setAttribute("aria-label", locked ? "Edit Profile" : "Save Profile");
      const __eic = editIcon.querySelector("i");
      if(__eic) __eic.className = locked ? "fa-solid fa-pen" : "fa-solid fa-check";
    };
    editIcon.onclick = () => {
      const locked = form.dataset.locked !== "0";
      if(locked){
        setLocked(false);
        setTimeout(() => { const n = form.querySelector("#profFullName"); if(n){ n.scrollIntoView({behavior:"smooth",block:"center"}); n.focus(); } }, 60);
      } else {
        if(typeof form.requestSubmit === "function") form.requestSubmit(saveBtn);
        else saveBtn.click();
      }
    };
    form.addEventListener("submit", () => setTimeout(() => setLocked(true), 500));
    try { const p = JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {}; setLocked(!!(p.full_name && p.mobile)); } catch(e){ setLocked(false); }
  }
  setTimeout(setupProfileLock, 600);
  setInterval(setupProfileLock, 1200);

  // [4] Hydrate DOB from Supabase user_metadata on load / re-login
  async function hydrateDob(){
    try {
      if(!window.atySupabase || !window.atySupabase.auth) return;
      const { data } = await window.atySupabase.auth.getSession();
      const u = data && data.session && data.session.user;
      if(u && !u.is_anonymous){
        const md = (u.user_metadata && u.user_metadata.wbhs_onboarding && u.user_metadata.wbhs_onboarding.dob) || "";
        if(md){
          const ob = JSON.parse(localStorage.getItem("wbhs_onboarding_data_v1") || "{}") || {};
          if(!ob.dob){ ob.dob = md; localStorage.setItem("wbhs_onboarding_data_v1", JSON.stringify(ob)); }
        }
      }
      const ob2 = JSON.parse(localStorage.getItem("wbhs_onboarding_data_v1") || "{}") || {};
      const p2 = JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {};
      const val = ob2.dob || p2.dob || "";
      const el = document.getElementById("profDob");
      if(el && !el.value && val) el.value = val;
    } catch(e){}
  }
  setTimeout(hydrateDob, 800);
  setInterval(hydrateDob, 2500);

  // [10] Doctor Advisory safety net on direct Doctors click
  document.addEventListener("click", e => {
    const btn = e.target && e.target.closest ? e.target.closest('[data-page="doctors"], a[href="/wbhs-doctors/"], [onclick*="doctors"]') : null;
    if(!btn) return;
    setTimeout(() => {
      const m = document.getElementById("wbhsDocRuleModal");
      const _seen=(function(){try{return Boolean(window.__wbhsDocRulesShownThisVisit||sessionStorage.getItem("wbhs_doc_rules_seen_session_v1")==="1")}catch(_){return Boolean(window.__wbhsDocRulesShownThisVisit)}})();if(m && !_seen && document.body.dataset.currentPage === "doctors"){window.__wbhsDocRulesShownThisVisit=true;try{sessionStorage.setItem("wbhs_doc_rules_seen_session_v1","1")}catch(_){};if(typeof window.wbhsOpenDocRulesModal==="function")window.wbhsOpenDocRulesModal();else m.classList.add("open");}
    }, 350);
  }, true);

  // [13] Offline Banner + Black & White Mode
  let banner = null;
  function syncOffline(){
    const off = !navigator.onLine;
    document.body.classList.toggle("wbhs-offline", off);
    if(off){
      if(!banner){
        banner = document.createElement("div");
        banner.id = "wbhsOfflineBanner";
        banner.innerHTML = '<span><i class="fa-solid fa-wifi"></i> You are offline — showing saved view</span><button type="button" id="wbhsOfflineRetryBtn">Retry</button>';
        document.body.appendChild(banner);
        document.getElementById("wbhsOfflineRetryBtn").onclick = () => { if(navigator.onLine) syncOffline(); else window.location.reload(); };
      }
      banner.style.display = "flex";
    } else if(banner){
      banner.style.display = "none";
      if(typeof wbhsShowToast === "function") wbhsShowToast("Back online!");
    }
  }
  window.addEventListener("online", syncOffline);
  window.addEventListener("offline", syncOffline);
  syncOffline();
})();

;
/* id="wbhs-v190-blood-fields" */

(function(){
  "use strict";
  const OB_KEY = "wbhs_onboarding_data_v1";
  const LOC_KEY = "wbhs_user_profile_local_v1";
  const DOB_KEY = "wbhs_dob_persist_v1";
  const BLOOD_KEY = "wbhs_blood_persist_v1";
  const OWNER_KEY = "wbhs_active_owner_uid_v1";
  const BGS = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];

  function readJson(k){ try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch(e){ return {}; } }
  function writeJson(k, v){ try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
  function getDob(){
    try {
      const direct = localStorage.getItem(DOB_KEY) || "";
      if (direct && /^\d{4}-\d{2}-\d{2}$/.test(direct)) return direct;
      const ob = readJson(OB_KEY);
      if (ob.dob && /^\d{4}-\d{2}-\d{2}$/.test(ob.dob)) return ob.dob;
      const lp = readJson(LOC_KEY);
      if (lp.dob && /^\d{4}-\d{2}-\d{2}$/.test(lp.dob)) return lp.dob;
    } catch(e){}
    return "";
  }
  function setDobLocal(val){
    try {
      if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) {
        localStorage.setItem(DOB_KEY, val);
      }
    } catch(e){}
  }
  function clearProfileFormInputs(){
    ["profDob","profBloodGroup","profDepartment","profDesignation","profMobile","profUserType"].forEach(function(id){
      const el = document.getElementById(id);
      if (el) { el.value = ""; delete el.dataset.v190fDirty; delete el.dataset.v190fDobCleared; }
    });
    const dnEl = document.getElementById("profBloodDonorOptIn");
    if (dnEl) { dnEl.checked = false; delete dnEl.dataset.v190fDirty; }
  }
  function clearCrossAccountState(nextUid){
    try {
      const prevOwner = localStorage.getItem(OWNER_KEY) || "";
      const lp = readJson(LOC_KEY);
      const ob = readJson(OB_KEY);
      const mismatch = (prevOwner && nextUid && prevOwner !== nextUid)
        || (lp && lp.user_id && nextUid && lp.user_id !== nextUid)
        || (ob && ob.owner_user_id && nextUid && ob.owner_user_id !== nextUid);
      if (mismatch) {
        [OB_KEY, LOC_KEY, DOB_KEY, BLOOD_KEY].forEach(function(k){ localStorage.removeItem(k); });
        clearProfileFormInputs();
      }
      if (nextUid) localStorage.setItem(OWNER_KEY, nextUid);
    } catch(e){}
  }
  function clearPersistedOnConfirmedSignOut(){
    try {
      [OB_KEY, LOC_KEY, DOB_KEY, BLOOD_KEY, OWNER_KEY].forEach(function(k){ localStorage.removeItem(k); });
    } catch(e){}
  }

  function saveState(patch, pushRemote){
    if (patch.dob && /^\d{4}-\d{2}-\d{2}$/.test(patch.dob)) setDobLocal(patch.dob);
    const keepDob = getDob();
    const ob = readJson(OB_KEY);
    const lp = readJson(LOC_KEY);
    Object.keys(patch).forEach(function(k){
      if (patch[k] !== undefined) { ob[k] = patch[k]; lp[k] = patch[k]; }
    });
    if (keepDob) { ob.dob = keepDob; lp.dob = keepDob; }
    ob.updated_at = new Date().toISOString();
    writeJson(OB_KEY, ob);
    writeJson(LOC_KEY, lp);

    if (patch.blood_group !== undefined || patch.blood_donor_opt_in !== undefined) {
      const bp = readJson(BLOOD_KEY);
      if (patch.blood_group !== undefined) bp.blood_group = patch.blood_group;
      if (patch.blood_donor_opt_in !== undefined) bp.blood_donor_opt_in = !!patch.blood_donor_opt_in;
      writeJson(BLOOD_KEY, bp);
    }

    if (pushRemote && window.atySupabase && window.atySupabase.auth) {
      window.atySupabase.auth.getSession().then(function(res){
        const u = res && res.data && res.data.session && res.data.session.user;
        if (!u || u.is_anonymous) return;
        const prev = (u.user_metadata && u.user_metadata.wbhs_onboarding) || {};
        const merged = Object.assign({}, prev, ob, patch);
        if (keepDob) merged.dob = keepDob;
        const metaUpdate = { wbhs_onboarding: merged };
        // Dedicated top-level key so legacy wbhs_onboarding overwrites can never wipe DOB
        if (keepDob) metaUpdate.wbhs_dob = keepDob;
        if (merged.blood_group !== undefined) metaUpdate.wbhs_blood_group = merged.blood_group;
        if (typeof merged.blood_donor_opt_in === "boolean") metaUpdate.wbhs_blood_donor_opt_in = merged.blood_donor_opt_in;
        window.atySupabase.auth.updateUser({ data: metaUpdate }).catch(function(){});

        const dbPatch = { user_id: u.id, updated_at: new Date().toISOString() };
        if (merged.user_type) dbPatch.user_type = merged.user_type;
        if (merged.department !== undefined) dbPatch.department = merged.department || "";
        if (merged.designation !== undefined) dbPatch.designation = merged.designation || "";
        if (merged.mobile) dbPatch.mobile = merged.mobile;
        if (keepDob && /^\d{4}-\d{2}-\d{2}$/.test(keepDob)) dbPatch.dob = keepDob;
        if (merged.blood_group !== undefined) dbPatch.blood_group = merged.blood_group || null;
        if (typeof merged.blood_donor_opt_in === "boolean") dbPatch.blood_donor_opt_in = merged.blood_donor_opt_in;
        if (Array.isArray(merged.beneficiaries)) {
          dbPatch.beneficiaries = merged.beneficiaries.map(function(b){
            return {
              relation: String((b && b.relation) || ""),
              blood_group: String((b && b.blood_group) || ""),
              dob: String((b && b.dob) || "").trim(),
              name: String((b && b.name) || "").trim()
            };
          });
        }
        if (Object.keys(dbPatch).length > 2) {
          window.atySupabase.from("wbhs_user_profiles").upsert(dbPatch, { onConflict: "user_id" }).then(function(res){
            if (res && res.error) {
              console.warn("[WBHS Profile] upsert error:", res.error.message || res.error);
            } else {
              const _bl = document.getElementById("profBenList");
              if (_bl && Array.isArray(dbPatch.beneficiaries)) delete _bl.dataset.v190fBenDirty;
            }
          }).catch(function(err){
            console.warn("[WBHS Profile] upsert failed:", err);
          });
        }
      }).catch(function(){});
    }
  }

  function applyField(id, val){
    const el = document.getElementById(id);
    if (!el || !val) return false;
    if (el.dataset.v190fDirty) return false;
    if (el.tagName === "SELECT") {
      let matched = "";
      for (let i = 0; i < el.options.length; i++) {
        if (el.options[i].value === val || el.options[i].value.toLowerCase() === String(val).toLowerCase()) {
          matched = el.options[i].value;
          break;
        }
      }
      if (matched && el.value !== matched) { el.value = matched; return true; }
    } else if (el.value !== val) {
      el.value = val;
      return true;
    }
    return false;
  }

  function collectOnboardingValues(){
    const patch = {};
    const ut = document.getElementById("obUserType");
    const dp = document.getElementById("obDepartment");
    const ds = document.getElementById("obDesignation");
    const mb = document.getElementById("obMobileInput");
    const db = document.getElementById("obDob");
    if (ut && ut.value && ut.value.trim()) patch.user_type = ut.value.trim();
    if (dp && dp.value && dp.value.trim()) patch.department = dp.value.trim();
    if (ds && ds.value && ds.value.trim()) patch.designation = ds.value.trim();
    if (mb && mb.value && mb.value.trim()) patch.mobile = mb.value.trim();
    if (db && db.value && /^\d{4}-\d{2}-\d{2}$/.test(db.value)) patch.dob = db.value;
    return patch;
  }

  function syncOnboardingToProfile(patch, pushRemote){
    if (!patch || !Object.keys(patch).length) return;
    saveState(patch, pushRemote);
    if (patch.user_type) {
      applyField("profUserType", patch.user_type);
      if (typeof window.wbhsSyncDeptVisibility === "function") window.wbhsSyncDeptVisibility("prof");
    }
    if (patch.department) applyField("profDepartment", patch.department);
    if (patch.designation) applyField("profDesignation", patch.designation);
    if (patch.mobile) applyField("profMobile", patch.mobile);
    if (patch.dob) applyField("profDob", patch.dob);
  }

  function bindOnboardingInputs(){
    const map = [
      ["obUserType", "user_type"],
      ["obDepartment", "department"],
      ["obDesignation", "designation"],
      ["obMobileInput", "mobile"],
      ["obDob", "dob"]
    ];
    const ob = readJson(OB_KEY);
    const lp = readJson(LOC_KEY);
    const keepDob = getDob();
    map.forEach(function(pair){
      const id = pair[0], key = pair[1];
      const el = document.getElementById(id);
      if (!el || el.dataset.v190fObBound) return;
      el.dataset.v190fObBound = "1";
      const saved = (key === "dob" ? keepDob : (ob[key] || lp[key] || ""));
      if (saved && !el.value) el.value = saved;
      const handler = function(){
        const val = (el.value || "").trim();
        if (!val) return;
        if (key === "dob" && !/^\d{4}-\d{2}-\d{2}$/.test(val)) return;
        const p = {}; p[key] = val;
        syncOnboardingToProfile(p, true);
      };
      el.addEventListener("input", handler);
      el.addEventListener("change", handler);
    });
  }

  function hydrate(){
    const ob = readJson(OB_KEY);
    const lp = readJson(LOC_KEY);
    const bp = readJson(BLOOD_KEY);
    const keepDob = getDob();

    // Always restore dob into wbhs_onboarding_data_v1 if a legacy script wiped it
    if (keepDob && ob.dob !== keepDob) {
      ob.dob = keepDob;
      writeJson(OB_KEY, ob);
    }

    const utVal = ob.user_type || lp.user_type || "";
    const dpVal = ob.department || lp.department || "";
    const dsVal = ob.designation || lp.designation || "";
    const mbVal = ob.mobile || lp.mobile || "";

    if (utVal) {
      applyField("profUserType", utVal);
      if (typeof window.wbhsSyncDeptVisibility === "function") window.wbhsSyncDeptVisibility("prof");
    }
    if (dpVal) applyField("profDepartment", dpVal);
    if (dsVal) applyField("profDesignation", dsVal);
    if (mbVal) applyField("profMobile", mbVal);
    if (keepDob) {
      const dobEl = document.getElementById("profDob");
      if (dobEl && !dobEl.dataset.v190fDobCleared && dobEl.value !== keepDob) {
        dobEl.value = keepDob;
      }
    }

    const bgEl = document.getElementById("profBloodGroup");
    const dnEl = document.getElementById("profBloodDonorOptIn");
    if (bgEl && !bgEl.dataset.v190fDirty) {
      const bgVal = bp.blood_group || ob.blood_group || lp.blood_group || "";
      if (bgVal && bgEl.value !== bgVal) bgEl.value = bgVal;
    }
    if (dnEl && !dnEl.dataset.v190fDirty) {
      const dnVal = (typeof bp.blood_donor_opt_in === "boolean") ? bp.blood_donor_opt_in
                  : (typeof ob.blood_donor_opt_in === "boolean") ? ob.blood_donor_opt_in
                  : !!lp.blood_donor_opt_in;
      if (dnEl.checked !== dnVal) dnEl.checked = dnVal;
    }
  }

  let __v190fLastAuthUid = "";
  let __v190fAuthHooked = false;
  function hookAuthForHydrate(){
    if (__v190fAuthHooked || !window.atySupabase || !window.atySupabase.auth || !window.atySupabase.auth.onAuthStateChange) return;
    __v190fAuthHooked = true;
    try {
      window.atySupabase.auth.onAuthStateChange(function(event, session){
        const uid = (session && session.user && !session.user.is_anonymous) ? session.user.id : "";
        if (uid && (event === "SIGNED_IN" || event === "INITIAL_SESSION" || event === "TOKEN_REFRESHED" || uid !== __v190fLastAuthUid)) {
          clearCrossAccountState(uid);
          __v190fLastAuthUid = uid;
          setTimeout(hydrateFromRemote, 180);
        } else if (!uid) {
          __v190fLastAuthUid = "";
        }
      });
    } catch(_){}
  }

  function hydrateFromRemote(){
    if (!window.atySupabase || !window.atySupabase.auth) return;
    hookAuthForHydrate();
    window.atySupabase.auth.getSession().then(async function(res){
      const u = res && res.data && res.data.session && res.data.session.user;
      if (!u || u.is_anonymous) return;
      clearCrossAccountState(u.id);
      __v190fLastAuthUid = u.id;
      const um = u.user_metadata || {};
      const meta = um.wbhs_onboarding || {};
      let ob = readJson(OB_KEY);
      if (ob.owner_user_id && ob.owner_user_id !== u.id) ob = {};
      ob.owner_user_id = u.id;
      const validDate = function(v){ return (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v.trim())) ? v.trim() : ""; };

      let remoteDob = validDate(um.wbhs_dob) || validDate(meta.dob) || validDate(um.dob);
      let dbRow = null;
      try {
        const q = await window.atySupabase
          .from("wbhs_user_profiles")
          .select("dob, user_type, department, designation, mobile, blood_group, blood_donor_opt_in, beneficiaries")
          .eq("user_id", u.id)
          .maybeSingle();
        if (q && q.data) dbRow = q.data;
      } catch(_){}

      if (!remoteDob && dbRow && validDate(dbRow.dob)) {
        remoteDob = validDate(dbRow.dob);
      }

      const dobEl = document.getElementById("profDob");
      const localDirty = !!(dobEl && dobEl.dataset.v190fDirty);
      if (remoteDob && !localDirty) {
        setDobLocal(remoteDob);
        ob.dob = remoteDob;
        if (!validDate(um.wbhs_dob)) {
          try { window.atySupabase.auth.updateUser({ data: { wbhs_dob: remoteDob } }).catch(function(){}); } catch(_){}
        }
      } else if (!remoteDob && !localDirty && ob.owner_user_id !== u.id) {
        try { localStorage.removeItem(DOB_KEY); } catch(_){}
        delete ob.dob;
      }

      const fieldElMap = {
        user_type: "profUserType",
        department: "profDepartment",
        designation: "profDesignation",
        mobile: "profMobile",
        blood_group: "profBloodGroup"
      };
      ["user_type","department","designation","mobile","blood_group"].forEach(function(k){
        const el = document.getElementById(fieldElMap[k]);
        const isDirty = !!(el && el.dataset.v190fDirty);
        const val = (dbRow && dbRow[k]) || meta[k] || "";
        if (val && !isDirty) ob[k] = val;
      });
      if (um.wbhs_blood_group && !ob.blood_group) ob.blood_group = um.wbhs_blood_group;
      if (typeof um.wbhs_blood_donor_opt_in === "boolean") ob.blood_donor_opt_in = um.wbhs_blood_donor_opt_in;
      else if (dbRow && typeof dbRow.blood_donor_opt_in === "boolean") {
        ob.blood_donor_opt_in = dbRow.blood_donor_opt_in;
      } else if (typeof meta.blood_donor_opt_in === "boolean" && typeof ob.blood_donor_opt_in !== "boolean") {
        ob.blood_donor_opt_in = meta.blood_donor_opt_in;
      }
      const remoteBens = (dbRow && Array.isArray(dbRow.beneficiaries) && dbRow.beneficiaries.length)
        ? dbRow.beneficiaries
        : (Array.isArray(meta.beneficiaries) && meta.beneficiaries.length ? meta.beneficiaries : null);
      const benListEl = document.getElementById("profBenList");
      const benRecentSave = (Date.now() - (window.__wbhsBenLastSavedAt || 0)) < 8000;
      const benDirty = !!(benListEl && benListEl.dataset.v190fBenDirty) || benRecentSave;
      if (remoteBens && !benDirty) {
        ob.beneficiaries = remoteBens;
      }
      if (meta && typeof meta === "object") {
        window.__wbhsAuthMetaCache = meta;
        if (!ob.slab && meta.slab) ob.slab = meta.slab;
        if (!ob.entitlement && meta.entitlement) ob.entitlement = meta.entitlement;
        if (!ob.slab_id && meta.slab_id) ob.slab_id = meta.slab_id;
        if (!ob.pay_slab && meta.pay_slab) ob.pay_slab = meta.pay_slab;
      }
      writeJson(OB_KEY, ob);
      try {
        if (typeof window.wbhsRefreshCompletionRing === "function") window.wbhsRefreshCompletionRing();
      } catch(_){}
      if (remoteBens && !benDirty && benListEl && typeof window.wbhsRenderBeneficiariesV14 === "function") {
        window.wbhsRenderBeneficiariesV14(remoteBens);
      }
      let bp = readJson(BLOOD_KEY);
      if (bp.owner_user_id && bp.owner_user_id !== u.id) bp = {};
      bp.owner_user_id = u.id;
      if (ob.blood_group) bp.blood_group = ob.blood_group;
      if (typeof ob.blood_donor_opt_in === "boolean") bp.blood_donor_opt_in = ob.blood_donor_opt_in;
      writeJson(BLOOD_KEY, bp);
      hydrate();
      if (typeof window.wbhsRefreshProfileView === "function") {
        try { window.wbhsRefreshProfileView(); } catch(_){}
      }
    }).catch(function(){});
  }

  function syncLock(){
    const dob = document.getElementById("profDob");
    const bgEl = document.getElementById("profBloodGroup");
    const dnEl = document.getElementById("profBloodDonorOptIn");
    if (!dob || !bgEl || !dnEl) return;
    const isLocked = !!dob.disabled || !!dob.readOnly;
    bgEl.disabled = isLocked;
    dnEl.disabled = isLocked;
    const card = document.getElementById("wbhsBloodDonorCard");
    if (card) card.style.opacity = isLocked ? "0.78" : "1";
  }

  function mount(){
    bindOnboardingInputs();
    const anchorInput = document.getElementById("profDob") || document.getElementById("profDesignation");
    if (!anchorInput) return;
    const anchorLbl = anchorInput.closest("label");
    if (!anchorLbl || !anchorLbl.parentNode) return;

    if (!document.getElementById("profBloodGroup")) {
      const bgLbl = document.createElement("label");
      bgLbl.setAttribute("data-v190f-blood", "1");
      bgLbl.innerHTML = 'Blood Group (Optional)<select id="profBloodGroup"><option value="">Select Blood Group</option>' +
        BGS.map(function(b){ return '<option value="' + b + '">' + b + '</option>'; }).join("") +
        '</select>';
      anchorLbl.insertAdjacentElement("afterend", bgLbl);

      const dnCard = document.createElement("label");
      dnCard.id = "wbhsBloodDonorCard";
      dnCard.setAttribute("data-v190f-donor", "1");
      dnCard.style.cssText = "display:flex;align-items:flex-start;gap:11px;padding:12px 13px;border:1.5px solid #dfd1f2;border-radius:14px;background:linear-gradient(135deg,#fcfaff 0%,#f5efff 100%);cursor:pointer;margin:6px 0 4px;box-sizing:border-box;width:100%;grid-column:1 / -1;";
      dnCard.innerHTML =
        '<input type="checkbox" id="profBloodDonorOptIn" style="width:20px;height:20px;min-width:20px;accent-color:#6d45a0;margin:2px 0 0;cursor:pointer;flex-shrink:0;" />' +
        '<span style="display:flex;flex-direction:column;gap:3px;min-width:0;">' +
          '<strong style="font-size:13.5px;line-height:1.3;color:#3c2357;font-weight:700;">Emergency Blood Donation (Optional)</strong>' +
          '<span style="font-size:12px;line-height:1.4;color:#5f4b75;font-weight:500;">Are you interested in donating blood in emergencies? Your mobile number and personal details will <b>never</b> be shared publicly.</span>' +
        '</span>';
      bgLbl.insertAdjacentElement("afterend", dnCard);
    }

    const dobEl = document.getElementById("profDob");
    if (dobEl && !dobEl.dataset.v190fProfDobBound) {
      dobEl.dataset.v190fProfDobBound = "1";
      const onDob = function(){
        const v = (dobEl.value || "").trim();
        if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) {
          delete dobEl.dataset.v190fDobCleared;
          dobEl.dataset.v190fDirty = "1";
          saveState({ dob: v }, true);
        }
      };
      dobEl.addEventListener("input", onDob);
      dobEl.addEventListener("change", onDob);
    }

    [
      ["profUserType", "user_type"],
      ["profDepartment", "department"],
      ["profDesignation", "designation"],
      ["profMobile", "mobile"]
    ].forEach(function(pair){
      const el = document.getElementById(pair[0]), key = pair[1];
      if (!el || el.dataset.v190fProfBound) return;
      el.dataset.v190fProfBound = "1";
      el.addEventListener("change", function(){
        el.dataset.v190fDirty = "1";
        const p = {}; p[key] = (el.value || "").trim();
        saveState(p, true);
      });
    });

    const bgEl = document.getElementById("profBloodGroup");
    const dnEl = document.getElementById("profBloodDonorOptIn");
    if (bgEl && !bgEl.dataset.v190fBound) {
      bgEl.dataset.v190fBound = "1";
      bgEl.addEventListener("change", function(){
        bgEl.dataset.v190fDirty = "1";
        saveState({ blood_group: bgEl.value || "", blood_donor_opt_in: !!(dnEl && dnEl.checked) }, true);
      });
    }
    if (dnEl && !dnEl.dataset.v190fBound) {
      dnEl.dataset.v190fBound = "1";
      dnEl.addEventListener("change", function(){
        dnEl.dataset.v190fDirty = "1";
        saveState({ blood_group: (bgEl && bgEl.value) || "", blood_donor_opt_in: !!dnEl.checked }, true);
      });
    }

    const form = anchorInput.closest("form");
    if (form && !form.dataset.v190fBloodSubmit) {
      form.dataset.v190fBloodSubmit = "1";
      form.addEventListener("submit", function(){
        const patch = {
          blood_group: (bgEl && bgEl.value) || "",
          blood_donor_opt_in: !!(dnEl && dnEl.checked)
        };
        const dVal = (dobEl && dobEl.value) || getDob();
        if (dVal && /^\d{4}-\d{2}-\d{2}$/.test(dVal)) patch.dob = dVal;
        ["profUserType:user_type","profDepartment:department","profDesignation:designation","profMobile:mobile"].forEach(function(item){
          const parts = item.split(":");
          const el = document.getElementById(parts[0]);
          if (el && el.value && el.value.trim()) patch[parts[1]] = el.value.trim();
        });
        const bl = document.getElementById("profBenList");
        if (bl) {
          patch.beneficiaries = Array.from(bl.querySelectorAll(".wbhs-ob-ben-row")).map(function(r){
            return {
              relation: (r.querySelector(".ob-ben-rel") && r.querySelector(".ob-ben-rel").value) || "",
              blood_group: (r.querySelector(".ob-ben-bg") && r.querySelector(".ob-ben-bg").value) || "",
              dob: ((r.querySelector(".ob-ben-dob") && r.querySelector(".ob-ben-dob").value) || "").trim(),
              name: ((r.querySelector(".ob-ben-name") && r.querySelector(".ob-ben-name").value) || "").trim()
            };
          });
          window.__wbhsBenLastSavedAt = Date.now();
          bl.dataset.v190fBenDirty = "1";
        }
        saveState(patch, true);
      });
    }

    hydrate();
    syncLock();
  }

  // Only capture onboarding values on Save/Next/Finish; NEVER clear DOB before Sign Out is confirmed!
  document.addEventListener("click", function(ev){
    const btn = ev.target && ev.target.closest && ev.target.closest("button");
    if (!btn) return;
    const btnText = (btn.textContent || "").trim();
    if (/save|next|finish|continue|done|submit/i.test(btnText)) {
      const obPatch = collectOnboardingValues();
      if (Object.keys(obPatch).length) syncOnboardingToProfile(obPatch, true);
    }
    // Clear ONLY when clicking the Confirm button inside #wbhsSignOutConfirmModal
    const confirmModal = btn.closest("#wbhsSignOutConfirmModal");
    if (confirmModal && /yes|confirm|sign\s*out/i.test(btnText) && !/cancel|no/i.test(btnText)) {
      clearPersistedOnConfirmedSignOut();
      clearProfileFormInputs();
    }
  }, true);

  document.addEventListener("DOMContentLoaded", function(){
    mount();
    setTimeout(mount, 300);
    setTimeout(function(){ hookAuthForHydrate(); hydrateFromRemote(); }, 700);
    setTimeout(function(){ hookAuthForHydrate(); hydrateFromRemote(); }, 2200);
  });
  setInterval(function(){
    bindOnboardingInputs();
    if (!document.getElementById("profBloodGroup") || !document.getElementById("profBloodDonorOptIn")) {
      mount();
    } else {
      hydrate();
      syncLock();
    }
  }, 800);
})();

