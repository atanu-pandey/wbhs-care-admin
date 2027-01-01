/* Order publisher moved to https://admin.myhealthmentor.in */
/* id="wbhs-v190-final-14-profile-fix" */

(function(){
  "use strict";
  const RELS = ["Wife","Husband","Son","Daughter","Father","Mother","Dependent Sibling","Other Dependent"];
  const BGS = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];
  function esc(v){ return String(v==null?"":v).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
  function unlockProfileForEdit(){
    const form = document.getElementById("wbhsProfForm");
    const saveBtn = document.getElementById("wbhsProfSaveBtn");
    const editIcon = document.getElementById("wbhsProfEditIconBtn");
    if (form && form.dataset.locked === "1") {
      form.dataset.locked = "0";
      form.querySelectorAll("input, select, textarea").forEach(function(el){
        if (el.type !== "hidden") el.disabled = false;
      });
      form.querySelectorAll(".wbhs-blood-opt-btn, .wbhs-prof-int-chip").forEach(function(b){
        b.disabled = false; b.style.opacity = ""; b.style.pointerEvents = "";
      });
      if (editIcon) {
        editIcon.setAttribute("aria-pressed", "true");
        editIcon.style.background = "#059669";
        editIcon.style.borderColor = "#059669";
        editIcon.style.color = "#fff";
        editIcon.title = "Save Profile";
        editIcon.setAttribute("aria-label", "Save Profile");
        const ic = editIcon.querySelector("i");
        if (ic) ic.className = "fa-solid fa-check";
      }
    }
    if (saveBtn) {
      saveBtn.style.display = "inline-flex";
      saveBtn.disabled = false;
    }
  }
  function makeBenRow(b){
    b = b || {};
    const row = document.createElement("div");
    row.className = "wbhs-v139-ben-row wbhs-ob-ben-row";
    const rel = b.relation || "";
    const bg = (b.blood_group && b.blood_group !== "Unknown") ? b.blood_group : "";
    const dob = b.dob || "";
    const name = b.name || "";
    row.innerHTML =
      '<div class="wbhs-v139-ben-f"><span>Relation (Optional)</span>' +
        '<select class="ob-ben-rel"><option value="">Select Relation</option>' +
        RELS.map(function(r){ return '<option value="' + esc(r) + '"' + (r===rel?' selected':'') + '>' + esc(r) + '</option>'; }).join("") +
        '</select></div>' +
      '<div class="wbhs-v139-ben-f"><span>Blood Group (Optional)</span>' +
        '<select class="ob-ben-bg"><option value="">Select Group</option>' +
        BGS.map(function(g){ return '<option value="' + esc(g) + '"' + (g===bg?' selected':'') + '>' + esc(g) + '</option>'; }).join("") +
        '</select></div>' +
      '<div class="wbhs-v139-ben-f"><span>DOB (Optional)</span>' +
        '<input type="date" class="ob-ben-dob" value="' + esc(dob) + '" /></div>' +
      '<div class="wbhs-v139-ben-f"><span>Name (Optional)</span>' +
        '<input type="text" class="ob-ben-name" placeholder="Full Name" value="' + esc(name) + '" /></div>' +
      '<button type="button" class="wbhs-ob-del-btn" aria-label="Remove" title="Remove beneficiary"><i class="fa-solid fa-xmark"></i></button>';
    const delBtn = row.querySelector(".wbhs-ob-del-btn");
    if (delBtn) delBtn.onclick = function(){
      if (!confirm("Remove this beneficiary?")) return;
      row.remove();
      const bl = document.getElementById("profBenList");
      if (bl) bl.dataset.v190fBenDirty = "1";
      unlockProfileForEdit();
    };
    return row;
  }
  window.wbhsRenderBeneficiariesV14 = function(bens){
    const bl = document.getElementById("profBenList");
    if (!bl || !Array.isArray(bens)) return;
    bl.innerHTML = "";
    bens.forEach(function(b){ bl.appendChild(makeBenRow(b)); });
  };
  document.addEventListener("click", function(ev){
    const addBtn = ev.target && ev.target.closest && ev.target.closest("#profAddBenBtn");
    if (addBtn) {
      const bl = document.getElementById("profBenList");
      if (bl) bl.dataset.v190fBenDirty = "1";
      setTimeout(unlockProfileForEdit, 20);
    }
  }, true);
  document.addEventListener("input", function(ev){
    const t = ev.target;
    if (t && t.closest && t.closest("#profBenList")) {
      const bl = document.getElementById("profBenList");
      if (bl) bl.dataset.v190fBenDirty = "1";
      unlockProfileForEdit();
    }
  }, true);
  document.addEventListener("change", function(ev){
    const t = ev.target;
    if (t && t.closest && t.closest("#profBenList")) {
      const bl = document.getElementById("profBenList");
      if (bl) bl.dataset.v190fBenDirty = "1";
      unlockProfileForEdit();
    }
  }, true);
})();

;
/* id="wbhs-v190-fuzzy-suggest" */

(function(){
  "use strict";
  function lev(a, b){
    if (a === b) return 0;
    const m = a.length, n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = new Array(n + 1), cur = new Array(n + 1);
    for (let j = 0; j <= n; j++) prev[j] = j;
    for (let i = 1; i <= m; i++) {
      cur[0] = i;
      const ca = a.charCodeAt(i - 1);
      for (let j = 1; j <= n; j++) {
        const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      }
      const tmp = prev; prev = cur; cur = tmp;
    }
    return prev[n];
  }

  function simScore(q, name, dist){
    const ql = q.toLowerCase().trim();
    const nl = (name || "").toLowerCase().trim();
    if (!ql || !nl) return 0;
    if (nl.includes(ql)) return 1.0;

    const qTokens = ql.split(/\s+/).filter(t => t.length >= 2);
    const nTokens = nl.split(/[\s,.\-()]+/).filter(t => t.length >= 2);
    if (!qTokens.length || !nTokens.length) return 0;

    let sum = 0, matched = 0;
    for (const qt of qTokens) {
      let best = 0;
      for (const nt of nTokens) {
        if (nt.startsWith(qt) || qt.startsWith(nt)) {
          best = Math.max(best, Math.min(qt.length, nt.length) / Math.max(qt.length, nt.length) + 0.15);
        } else {
          const maxL = Math.max(qt.length, nt.length);
          if (Math.abs(qt.length - nt.length) <= Math.ceil(maxL * 0.45)) {
            const d = lev(qt, nt);
            const s = 1 - d / maxL;
            if (s > best) best = s;
          }
        }
      }
      if (best >= 0.52) matched++;
      sum += Math.min(1, best);
    }
    const tokenAvg = sum / qTokens.length;
    const fullMax = Math.max(ql.length, nl.slice(0, ql.length + 6).length);
    const fullSim = 1 - lev(ql, nl.slice(0, fullMax)) / Math.max(1, fullMax);
    let score = Math.max(tokenAvg * (matched > 0 ? 1 : 0.7), fullSim * 0.92);
    if (dist && dist.toLowerCase().includes(ql)) score = Math.max(score, 0.8);
    return score;
  }

  window.wbhsGetHospitalSuggestions = function(rawQuery){
    const q = String(rawQuery || "").trim();
    if (q.length < 3 || /^\d{6}$/.test(q)) return [];
    const rows = Array.isArray(window.__hospitalRowsCache) ? window.__hospitalRowsCache : [];
    if (!rows.length) return [];
    const scored = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const nm = String(r.name_en || "").trim();
      if (!nm) continue;
      const dist = String(r.district_location || "").trim();
      const sc = simScore(q, nm, dist);
      if (sc >= 0.55) scored.push({ name: nm, dist, code: String(r.hco_code || "").trim(), score: sc });
    }
    scored.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
    const seen = new Set();
    const out = [];
    for (const item of scored) {
      const k = item.name.toLowerCase();
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
      if (out.length >= 4) break;
    }
    return out;
  };

  window.wbhsPickSuggestion = function(name){
    const inp = document.getElementById("hospitalQuery");
    if (inp) {
      inp.value = name;
      inp.dispatchEvent(new Event("input", { bubbles: true }));
    }
    if (typeof window.filterHospitalResults === "function") window.filterHospitalResults();
  };

  function enhanceEmptyHospitalList(){
    const q = (document.getElementById("hospitalQuery")?.value || "").trim();
    if (q.length < 3 || /^\d{6}$/.test(q)) return;
    const list = document.getElementById("hospitalList");
    if (!list) return;
    if (Array.isArray(window.__wbhsAllMatchedHospitals) && window.__wbhsAllMatchedHospitals.length > 0) return;
    if (list.querySelector(".wbhs-hc-title, .wbhs-hc-code, .wbhs-hc-top, .wbhs-hosp-card, .wbhs-hcard, .wbhs-dym-box, [onclick*='wbhsOpenHospitalModal']")) return;
    const sugs = window.wbhsGetHospitalSuggestions(q);
    if (!sugs.length) return;

    const box = document.createElement("div");
    box.className = "wbhs-dym-box";
    box.style.cssText = "background:#f5f3ff;border:1px solid #ddd6fe;border-radius:16px;padding:18px 16px;margin:12px 0;text-align:center;";

    const title = document.createElement("div");
    title.style.cssText = "font-size:13px;font-weight:700;color:#4c1d95;margin-bottom:4px";
    title.textContent = 'No exact match for \u201c' + q + '\u201d';
    box.appendChild(title);

    const sub = document.createElement("div");
    sub.style.cssText = "font-size:12px;color:#64748b;margin-bottom:12px";
    sub.textContent = "Did you mean?";
    box.appendChild(sub);

    const wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;flex-wrap:wrap;gap:8px;justify-content:center";
    sugs.forEach(it => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.style.cssText = "display:inline-flex;align-items:center;gap:6px;padding:8px 13px;border-radius:999px;border:1px solid #c4b5fd;background:#ffffff;color:#4c1d95;font-size:12.5px;font-weight:700;cursor:pointer;box-shadow:0 1px 4px rgba(76,29,149,.08);text-align:left;";
      const ico = document.createElement("i");
      ico.className = "fa-solid fa-magnifying-glass";
      ico.style.cssText = "font-size:11px;color:#7c3aed";
      const sp = document.createElement("span");
      sp.textContent = it.name;
      if (it.dist) {
        const sm = document.createElement("small");
        sm.style.cssText = "color:#6d28d9;font-weight:600";
        sm.textContent = " \u00b7 " + it.dist;
        sp.appendChild(sm);
      }
      btn.appendChild(ico);
      btn.appendChild(sp);
      btn.addEventListener("click", () => window.wbhsPickSuggestion(it.name));
      wrap.appendChild(btn);
    });
    box.appendChild(wrap);

    const resetWrap = document.createElement("div");
    resetWrap.style.marginTop = "12px";
    const resetBtn = document.createElement("button");
    resetBtn.type = "button";
    resetBtn.style.cssText = "background:none;border:0;color:#6d28d9;font-size:12px;font-weight:700;text-decoration:underline;cursor:pointer";
    resetBtn.textContent = "Show all hospitals";
    resetBtn.addEventListener("click", () => window.wbhsPickSuggestion(""));
    resetWrap.appendChild(resetBtn);
    box.appendChild(resetWrap);

    list.innerHTML = "";
    list.appendChild(box);
  }

  function wrapFilter(){
    const orig = window.filterHospitalResults;
    if (typeof orig !== "function" || orig.__wbhsDymWrapped) return;
    const wrapped = function(){
      const r = orig.apply(this, arguments);
      setTimeout(enhanceEmptyHospitalList, 40);
      return r;
    };
    wrapped.__wbhsDymWrapped = true;
    window.filterHospitalResults = wrapped;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(wrapFilter, 120));
  } else {
    setTimeout(wrapFilter, 120);
  }
  setTimeout(wrapFilter, 1000);
})();

;
/* id="wbhs-v32-senior-reset" */

(function(){
  "use strict";
  function resetDetails(){
    const d = document.querySelector("#wbhsNewHospModal details.wbhs-senior-details");
    if (d) d.open = false;
  }
  const origOpen = window.wbhsOpenHospitalModal;
  if (typeof origOpen === "function" && !origOpen.__wbhsV32) {
    const w = function(){
      resetDetails();
      return origOpen.apply(this, arguments);
    };
    w.__wbhsV32 = true;
    window.wbhsOpenHospitalModal = w;
  }
  document.addEventListener("click", function(ev){
    if (ev.target && ev.target.closest && ev.target.closest("#wbhsNewHospModal .wbhs-nhm-head-btn[title='Close']")) {
      setTimeout(resetDetails, 200);
    }
  });
})();

;
/* id="wbhs-authoritative-profile-save" */

(function(){
  "use strict";
  function readLiveBens(){
    const bl = document.getElementById("profBenList");
    if (!bl) return null;
    return Array.from(bl.querySelectorAll(".wbhs-ob-ben-row")).map(function(r){
      return {
        relation: String((r.querySelector(".ob-ben-rel") && r.querySelector(".ob-ben-rel").value) || "").trim(),
        blood_group: String((r.querySelector(".ob-ben-bg") && r.querySelector(".ob-ben-bg").value) || "").trim(),
        dob: String((r.querySelector(".ob-ben-dob") && r.querySelector(".ob-ben-dob").value) || "").trim(),
        name: String((r.querySelector(".ob-ben-name") && r.querySelector(".ob-ben-name").value) || "").trim()
      };
    }).filter(function(b){ return b.relation || b.blood_group || b.dob || b.name; });
  }
  async function saveAuthoritative(){
    if (!window.atySupabase || !window.atySupabase.auth) return;
    const dobEl = document.getElementById("profDob");
    const bgEl = document.getElementById("profBloodGroup");
    const dnEl = document.getElementById("profBloodDonorOptIn");
    const utEl = document.getElementById("profUserType");
    const dpEl = document.getElementById("profDepartment");
    const dsEl = document.getElementById("profDesignation");
    const mbEl = document.getElementById("profMobile");
    const rawDob = (dobEl && dobEl.value || "").trim();
    const dob = /^\d{4}-\d{2}-\d{2}$/.test(rawDob) ? rawDob : "";
    const bens = readLiveBens();
    try {
      const sRes = await window.atySupabase.auth.getSession();
      const u = sRes && sRes.data && sRes.data.session && sRes.data.session.user;
      if (!u || u.is_anonymous) return;
      const dbPatch = { user_id: u.id, updated_at: new Date().toISOString() };
      if (dob) dbPatch.dob = dob;
      if (bgEl && bgEl.value) dbPatch.blood_group = bgEl.value.trim();
      if (dnEl) dbPatch.blood_donor_opt_in = !!dnEl.checked;
      if (utEl && utEl.value) dbPatch.user_type = utEl.value.trim();
      if (dpEl) dbPatch.department = (dpEl.value || "").trim();
      if (dsEl) dbPatch.designation = (dsEl.value || "").trim();
      if (mbEl && mbEl.value) dbPatch.mobile = mbEl.value.trim();
      if (Array.isArray(bens)) dbPatch.beneficiaries = bens;

      window.__wbhsBenLastSavedAt = Date.now();
      try {
        const ob = JSON.parse(localStorage.getItem("wbhs_onboarding_data_v1") || "{}") || {};
        ob.owner_user_id = u.id;
        if (dob) { ob.dob = dob; localStorage.setItem("wbhs_dob_persist_v1", dob); }
        if (Array.isArray(bens)) ob.beneficiaries = bens;
        localStorage.setItem("wbhs_onboarding_data_v1", JSON.stringify(ob));
      } catch(_){}

      const upRes = await window.atySupabase.from("wbhs_user_profiles").upsert(dbPatch, { onConflict: "user_id" });
      if (upRes && upRes.error) {
        console.warn("[WBHS Profile] save error:", upRes.error.message || upRes.error);
        if (typeof window.wbhsShowToast === "function") window.wbhsShowToast("Profile save error: " + (upRes.error.message || "try again"));
        return;
      }
      const prevMeta = (u.user_metadata && u.user_metadata.wbhs_onboarding) || {};
      const nextMeta = Object.assign({}, prevMeta, {
        dob: dob || prevMeta.dob || "",
        beneficiaries: Array.isArray(bens) ? bens : (prevMeta.beneficiaries || [])
      });
      await window.atySupabase.auth.updateUser({
        data: {
          wbhs_dob: dob || (u.user_metadata && u.user_metadata.wbhs_dob) || "",
          wbhs_onboarding: nextMeta
        }
      }).catch(function(){});
      const bl = document.getElementById("profBenList");
      if (bl) delete bl.dataset.v190fBenDirty;
    } catch(err){
      console.warn("[WBHS Profile] authoritative save failed:", err);
    }
  }
  document.addEventListener("submit", function(ev){
    if (ev.target && ev.target.id === "wbhsProfForm") saveAuthoritative();
  }, true);
  document.addEventListener("click", function(ev){
    const btn = ev.target && ev.target.closest && ev.target.closest("#wbhsProfSaveBtn");
    if (btn) setTimeout(saveAuthoritative, 0);
  }, true);
})();

