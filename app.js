/* WBHS Care Admin PWA v2 - Work-First, Minimal & Fast
 * Zero loadAll() at login. Non-blocking 6-count summary with 45s TTL cache.
 * Zero service-role keys. Role-verified via Supabase Auth (app_metadata.role === "admin").
 */
(() => {
  "use strict";

  const SUPABASE_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const EP_SUMMARY = `${SUPABASE_URL}/functions/v1/admin-dashboard-summary`;
  const EP_ADMIN = `${SUPABASE_URL}/functions/v1/wbhs-admin-api`;
  const EP_OPS = `${SUPABASE_URL}/functions/v1/admin-ops-v2`;
  const EP_PUBLISH = `${SUPABASE_URL}/functions/v1/admin-publish-order`;
  const EP_ORDERS = `${SUPABASE_URL}/functions/v1/aty-orders`;
  const EP_DIR = `${SUPABASE_URL}/functions/v1/public-directory-preview`;
  const EP_CHAT = `${SUPABASE_URL}/functions/v1/aty-chat`;

  const SUMMARY_CACHE_KEY = "wbhs_admin_summary_v2";
  const SUMMARY_TTL_MS = 45000;
  const LAST_MOD_KEY = "wbhs_admin_last_view_v2";

  let sb = null;
  let deferredInstall = null;
  let currentDirTab = "hospitals";
  let stagedOrder = null;

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function setStatus(id, msg, kind = "") {
    const el = $(id);
    if (!el) return;
    el.textContent = msg;
    el.className = "status" + (kind ? " " + kind : "");
    el.classList.remove("hidden");
  }
  const hideEl = (id) => $(id)?.classList.add("hidden");
  const showEl = (id) => $(id)?.classList.remove("hidden");

  function isAdmin(session) {
    const u = session && session.user;
    return !!(u && !u.is_anonymous && u.app_metadata && u.app_metadata.role === "admin");
  }

  function updateOnline() {
    $("offlineBanner").classList.toggle("hidden", navigator.onLine);
  }
  function requireOnline(statusId) {
    if (!navigator.onLine) {
      setStatus(statusId, "Offline — uploads & publishing paused until internet returns.", "warn");
      return false;
    }
    return true;
  }

  async function getToken() {
    if (!sb) throw new Error("Auth client unavailable.");
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    const tok = data?.session?.access_token;
    if (!tok) throw new Error("Session expired. Please sign in again.");
    return tok;
  }

  async function opsPost(body) {
    const tok = await getToken();
    const res = await fetch(EP_OPS, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY },
      body: JSON.stringify(body)
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(out?.error?.message || out?.error || `HTTP ${res.status}`);
    return out;
  }

  function applySummaryCounts(data, labelText) {
    const map = [
      ["cntHosp", data.published_hospitals ?? data.hospitals],
      ["cntDoc", data.active_doctors ?? data.doctors],
      ["cntDept", data.active_departments ?? data.departments],
      ["cntForms", data.published_forms ?? data.forms],
      ["cntKb", data.published_knowledge ?? data.knowledge],
      ["cntCorr", data.pending_corrections ?? data.corrections]
    ];
    map.forEach(([id, val]) => {
      const el = $(id);
      if (!el) return;
      el.classList.remove("skel");
      el.textContent = (typeof val === "number") ? val.toLocaleString("en-IN") : (val ?? "—");
    });
    if (labelText) $("summaryStatus").textContent = labelText;
  }

  async function loadSummary(force = false) {
    if (!force) {
      try {
        const raw = sessionStorage.getItem(SUMMARY_CACHE_KEY);
        if (raw) {
          const cached = JSON.parse(raw);
          if (Date.now() - cached.ts < SUMMARY_TTL_MS && cached.data) {
            applySummaryCounts(cached.data, "Summary (cached)");
            return;
          }
        }
      } catch (_) {}
    }
    $("summaryStatus").textContent = "Refreshing…";
    try {
      const tok = await getToken();
      const res = await fetch(EP_SUMMARY, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY },
        body: "{}"
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const out = await res.json().catch(() => ({}));
      const data = out.data || out;
      sessionStorage.setItem(SUMMARY_CACHE_KEY, JSON.stringify({ ts: Date.now(), data }));
      applySummaryCounts(data, "Summary (live)");
    } catch (_) {
      // Non-blocking fallback: do NOT stall the workspace if summary endpoint is pending deployment
      $("summaryStatus").textContent = "Summary API pending";
      ["cntHosp", "cntDoc", "cntDept", "cntForms", "cntKb", "cntCorr"].forEach((id) => {
        const el = $(id);
        if (el) el.classList.remove("skel");
      });
    }
  }

  function switchView(viewName, dirTab, autoPickPdf = false) {
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${viewName}`));
    document.querySelectorAll(".bnav button").forEach((b) => b.classList.toggle("active", b.dataset.nav === viewName));
    try {
      localStorage.setItem(LAST_MOD_KEY, viewName);
      $("setLastMod").textContent = viewName;
    } catch (_) {}

    // Lazy-load ONLY the requested module (zero loadAll!)
    if (viewName === "circulars") loadCirculars();
    if (viewName === "directory") {
      if (dirTab) currentDirTab = dirTab;
      syncDirTabs();
      loadDirectory();
    }
    if (viewName === "corrections") loadCorrections();
    if (viewName === "notices") loadNotices();
    if (viewName === "upload" && autoPickPdf && navigator.onLine) {
      setTimeout(() => { try { $("pdfInput").click(); } catch (_) {} }, 120);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function syncDirTabs() {
    const labels = { hospitals: "Hospitals", doctors: "Doctors", depts: "Departments" };
    $("dirTitle").textContent = labels[currentDirTab] || "Directory";
    document.querySelectorAll("[data-dir-tab]").forEach((b) => {
      b.className = `btn btn-sm ${b.dataset.dirTab === currentDirTab ? "btn-primary" : "btn-outline"}`;
    });
  }

  function showAuthState(session) {
    if (!session || !session.user || session.user.is_anonymous) {
      document.body.classList.add("is-auth-screen");
      showEl("authScreen"); hideEl("unauthScreen"); hideEl("appShell");
      return;
    }
    if (!isAdmin(session)) {
      document.body.classList.add("is-auth-screen");
      hideEl("authScreen"); showEl("unauthScreen"); hideEl("appShell");
      $("unauthEmailMsg").textContent = `${session.user.email || "This account"} does not have administrator privileges.`;
      return;
    }
    document.body.classList.remove("is-auth-screen");
    hideEl("authScreen"); hideEl("unauthScreen"); showEl("appShell");
    $("adminEmailLabel").textContent = session.user.email || "Admin";
    $("setEmail").textContent = session.user.email || "Admin";
    $("setPwaMode").textContent = (window.matchMedia?.("(display-mode: standalone)")?.matches) ? "Installed PWA" : "Browser";
    try { $("setLastMod").textContent = localStorage.getItem(LAST_MOD_KEY) || "home"; } catch (_) {}
    // Render workspace immediately, fetch tiny 6-count summary in background
    loadSummary(false);
  }

  /* ---------- Circular Upload (admin-publish-order v3 compatible) ---------- */
  function setStepper(n) {
    for (let i = 1; i <= 4; i++) {
      const el = $(`st-${i}`);
      el.classList.remove("active", "done");
      if (i < n) el.classList.add("done");
      else if (i === n) el.classList.add("active");
    }
  }
  function resetUpload() {
    stagedOrder = null;
    $("pdfInput").value = "";
    $("pdfLabel").textContent = "Tap to select PDF file";
    $("memoNo").value = "";
    $("issueDate").value = "";
    $("titleSubject").value = "";
    hideEl("uploadStatus");
    showEl("uploadStep1"); hideEl("uploadStep3"); hideEl("uploadStep4");
    setStepper(1);
  }

  async function handleStageUpload() {
    if (!requireOnline("uploadStatus")) return;
    const file = $("pdfInput").files?.[0];
    const memoNo = $("memoNo").value.trim();
    const issueDate = $("issueDate").value.trim();
    const title = $("titleSubject").value.trim();
    if (!file) return setStatus("uploadStatus", "Select a PDF file first.", "err");
    if (file.size > 50 * 1024 * 1024) return setStatus("uploadStatus", "PDF exceeds 50 MB limit.", "err");
    if (!memoNo || !title) return setStatus("uploadStatus", "Memo Number and Subject are required.", "err");

    const btn = $("btnStageUpload");
    btn.disabled = true; setStepper(2);
    setStatus("uploadStatus", "Uploading PDF & processing…");
    try {
      const tok = await getToken();
      const fd = new FormData();
      fd.append("action", "stage");
      fd.append("pdf", file, file.name);
      fd.append("memo_no", memoNo);
      fd.append("title_subject", title);
      fd.append("document_type", $("docType").value);
      fd.append("language", $("docLang").value);
      fd.append("run_ocr", $("runOcrChk").checked ? "true" : "false");
      if (issueDate) fd.append("issue_date", issueDate);

      const res = await fetch(EP_PUBLISH, { method: "POST", headers: { Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY }, body: fd });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out?.error?.message || out?.error || `HTTP ${res.status}`);

      const sr = out.stage_result || {};
      stagedOrder = { document_id: sr.document_id || "", storage_path: sr.storage_path || "", memo_no: memoNo, title_subject: title, issue_date: issueDate || null, document_type: $("docType").value, language: $("docLang").value };
      $("stageMetaKv").innerHTML = `
        <div class="kv"><span>Memo No.</span><b>${esc(memoNo)}</b></div>
        <div class="kv"><span>Subject</span><b>${esc(title)}</b></div>
        <div class="kv"><span>Auto Doc ID</span><b>${esc(stagedOrder.document_id || "Assigned")}</b></div>
        <div class="kv"><span>Status</span><b>Needs Review</b></div>`;
      const ocrText = sr.raw_ocr_text || sr.ocr_preview || out.ocr_preview || "";
      if (ocrText) { $("stageOcrPreview").textContent = String(ocrText).slice(0, 2500); showEl("stageOcrPreview"); } else hideEl("stageOcrPreview");
      hideEl("uploadStep1"); showEl("uploadStep3"); setStepper(3);
      setStatus("verifyStatus", "Uploaded & staged! Review and tap Verify.", "ok");
    } catch (err) {
      setStepper(1);
      setStatus("uploadStatus", `Upload failed: ${err.message || err}`, "err");
    } finally { btn.disabled = false; }
  }

  async function handleVerify() {
    if (!requireOnline("verifyStatus")) return;
    if (!stagedOrder?.document_id || !stagedOrder?.storage_path) return setStatus("verifyStatus", "Missing staged document.", "err");
    const btn = $("btnVerifyOrder"); btn.disabled = true;
    setStatus("verifyStatus", "Verifying stored PDF hash & pages…");
    try {
      const tok = await getToken();
      const res = await fetch(EP_PUBLISH, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY },
        body: JSON.stringify({ action: "verify", document_id: stagedOrder.document_id, storage_path: stagedOrder.storage_path, verification_note: $("verifyNote").value.trim() || "Visually verified." })
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out?.error?.message || out?.error || `HTTP ${res.status}`);
      $("publishSummaryKv").innerHTML = `
        <div class="kv"><span>Memo No.</span><b>${esc(stagedOrder.memo_no)}</b></div>
        <div class="kv"><span>Subject</span><b>${esc(stagedOrder.title_subject)}</b></div>
        <div class="kv"><span>Verified</span><b>Yes ✅</b></div>`;
      hideEl("uploadStep3"); showEl("uploadStep4"); setStepper(4);
      setStatus("publishStatus", "Verified! Ready to publish.", "warn");
    } catch (err) {
      setStatus("verifyStatus", `Verify failed: ${err.message || err}`, "err");
    } finally { btn.disabled = false; }
  }

  async function handlePublish() {
    if (!requireOnline("publishStatus")) return;
    if (!stagedOrder?.document_id) return setStatus("publishStatus", "No verified document.", "err");
    const note = $("approveNote").value.trim();
    if (!note) return setStatus("publishStatus", "Approval note is required.", "err");
    const btn = $("btnPublishOrder"); btn.disabled = true;
    setStatus("publishStatus", "Publishing atomically…");
    try {
      const tok = await getToken();
      const res = await fetch(EP_PUBLISH, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY },
        body: JSON.stringify({
          action: "approve_and_publish",
          document_id: stagedOrder.document_id,
          approval_note: note,
          approved_snapshot: {
            schema_version: 1,
            document_id: stagedOrder.document_id,
            storage_path: stagedOrder.storage_path,
            memo_no: stagedOrder.memo_no,
            title_subject: stagedOrder.title_subject,
            issue_date: stagedOrder.issue_date,
            document_type: stagedOrder.document_type,
            language: stagedOrder.language
          }
        })
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out?.error?.message || out?.error || `HTTP ${res.status}`);
      setStatus("publishStatus", `Published live! Memo ${stagedOrder.memo_no} active.`, "ok");
      btn.textContent = "Published ✅";
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
    } catch (err) {
      setStatus("publishStatus", `Publish failed: ${err.message || err}`, "err");
      btn.disabled = false;
    }
  }

  /* ---------- Lazy Modules ---------- */
  async function loadCirculars() {
    const q = $("circSearch").value.trim();
    setStatus("circStatus", "Loading circulars via admin-ops-v2…");
    try {
      const payload = { action: "list_orders", limit: 25, offset: 0 };
      if (q) payload.search = q;
      const out = await opsPost(payload);
      const rows = Array.isArray(out.data) ? out.data : (Array.isArray(out.orders) ? out.orders : []);
      hideEl("circStatus");
      $("circList").innerHTML = rows.length ? rows.map((o) => {
        const docId = o.document_id || o.id || "";
        const st = o.status || o.publication_status || "staged";
        const isArch = String(st).toLowerCase() === "archived";
        return `<div class="list-item">
          <div class="list-item-head">
            <span class="badge">${esc(o.memo_no || o.order_no || "Order")}</span>
            <span class="badge ok">${esc(st)}</span>
          </div>
          <div style="font-size:13.5px;font-weight:700;margin-bottom:2px">${esc(o.title_subject || o.title_en || o.subject || "Untitled")}</div>
          <div class="muted" style="font-size:11px">${esc((o.issue_date || o.order_date || "").slice(0, 10))}</div>
          ${docId ? `<div class="row-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsStatus('${esc(docId)}')">Status</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsRetry('${esc(docId)}','retry_order_ocr')">Retry OCR</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsRetry('${esc(docId)}','retry_order_indexing')">Retry Index</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsMutate('${esc(docId)}','${isArch ? "restore_order" : "archive_order"}')">${isArch ? "Restore" : "Archive"}</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsMutate('${esc(docId)}','unpublish_order')">Unpublish</button>
          </div>` : ""}
        </div>`;
      }).join("") : '<div class="muted">No matching circulars found.</div>';
    } catch (err) {
      setStatus("circStatus", `Could not load circulars: ${err.message || err}`, "err");
    }
  }

  window.__opsStatus = async (docId) => {
    setStatus("circStatus", "Checking processing & job status…");
    try {
      const out = await opsPost({ action: "get_order_processing_status", document_id: docId });
      const jobs = Array.isArray(out.jobs) ? out.jobs : (out.job ? [out.job] : []);
      const summary = jobs.length ? jobs.map((j) => `${j.job_type}:${j.status} (${j.attempts || 0}/${j.max_attempts || 3})`).join(" · ") : JSON.stringify(out).slice(0, 180);
      setStatus("circStatus", `Job Status → ${summary}`, "ok");
    } catch (err) { setStatus("circStatus", `Status error: ${err.message || err}`, "err"); }
  };

  window.__opsRetry = async (docId, action) => {
    if (!requireOnline("circStatus")) return;
    if (!confirm(`Run ${action} for this circular without re-uploading PDF?`)) return;
    const idem = `${action}-${docId.slice(0, 8)}-${Date.now()}`;
    setStatus("circStatus", `Scheduling ${action}…`);
    try {
      const out = await opsPost({ action, document_id: docId, idempotency_key: idem });
      const j = out.job || {};
      setStatus("circStatus", `Queued (${j.job_type || action} · ${j.status || "queued"}). Tap Status to check execution.`, "ok");
    } catch (err) { setStatus("circStatus", `Retry failed: ${err.message || err}`, "err"); }
  };

  window.__opsMutate = async (docId, action) => {
    if (!requireOnline("circStatus")) return;
    const note = prompt(`Note for ${action}:`, `Admin ${action} via WBHS Care Admin PWA`);
    if (note === null) return;
    setStatus("circStatus", `Running ${action}…`);
    try {
      await opsPost({ action, document_id: docId, note: note.trim() || `Admin ${action}` });
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
      setStatus("circStatus", `${action} succeeded!`, "ok");
      loadCirculars();
    } catch (err) { setStatus("circStatus", `${action} failed: ${err.message || err}`, "err"); }
  };

  async function loadDirectory() {
    const q = $("dirSearch").value.trim();
    setStatus("dirStatus", `Loading ${currentDirTab}…`);
    try {
      if (currentDirTab === "depts") {
        const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_wbhs_departments_with_counts`, { method: "POST", headers: { "Content-Type": "application/json", apikey: PUBLISHABLE_KEY }, body: "{}" });
        let rows = await res.json().catch(() => []);
        if (q) rows = rows.filter((d) => String(d.name_en || d.name || "").toLowerCase().includes(q.toLowerCase()));
        hideEl("dirStatus");
        $("dirList").innerHTML = rows.slice(0, 60).map((d) => `<div class="list-item"><div class="list-item-head"><b>${esc(d.name_en || d.name)}</b><span class="badge ok">${esc(d.doctor_count ?? d.count ?? 0)} docs</span></div></div>`).join("") || '<div class="muted">No matches.</div>';
        return;
      }
      const url = new URL(EP_DIR);
      url.searchParams.set("action", currentDirTab === "doctors" ? "doctors" : "hospitals");
      url.searchParams.set("limit", "25");
      if (q) url.searchParams.set("q", q);
      const res = await fetch(url.toString(), { headers: { apikey: PUBLISHABLE_KEY } });
      const out = await res.json().catch(() => ({}));
      const rows = Array.isArray(out.data) ? out.data : [];
      hideEl("dirStatus");
      $("dirList").innerHTML = rows.map((r) => `
        <div class="list-item">
          <div class="list-item-head"><b>${esc(r.name_en || r.full_name || r.doctor_name || "Record")}</b><span class="badge">${esc(r.hco_code || r.district_location || r.department_name || "")}</span></div>
          <div class="muted">${esc(r.address || r.qualification_designation || r.district_location || "")}</div>
        </div>`).join("") || '<div class="muted">No matches.</div>';
    } catch (err) { setStatus("dirStatus", `Failed: ${err.message || err}`, "err"); }
  }

  async function loadCorrections() {
    setStatus("corrStatus", "Loading corrections via admin-ops-v2…");
    try {
      const out = await opsPost({ action: "list_corrections", status: "received", limit: 25, offset: 0 });
      const rows = Array.isArray(out.data) ? out.data : [];
      hideEl("corrStatus");
      $("corrList").innerHTML = rows.length ? rows.map((c) => {
        const id = c.intake_id || c.id || "";
        return `<div class="list-item">
          <div class="list-item-head">
            <b>${esc(c.target_name || c.question || c.record_type || "Correction")}</b>
            <span class="badge">${esc(c.status || "received")}</span>
          </div>
          <div class="muted">${esc(c.remarks || c.details || c.user_question || "")}</div>
          ${id ? `<div class="row-actions">
            <button type="button" class="btn btn-ok btn-sm" onclick="window.__corrAct('${esc(id)}','approve_correction')">Approve</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__corrAct('${esc(id)}','request_more_information')">Need Info</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.__corrAct('${esc(id)}','reject_correction')">Reject</button>
          </div>` : ""}
        </div>`;
      }).join("") : '<div class="muted">No pending corrections right now.</div>';
    } catch (err) {
      setStatus("corrStatus", `Could not load corrections: ${err.message || err}`, "err");
    }
  }

  window.__corrAct = async (intakeId, action) => {
    if (!requireOnline("corrStatus")) return;
    let payload = { action, intake_id: intakeId };
    if (action === "approve_correction") {
      const ans = prompt("Enter verified official answer (required for approval):");
      if (!ans || !ans.trim()) return;
      payload.human_answer = ans.trim();
      payload.note = "Approved via WBHS Care Admin PWA.";
    } else {
      const note = prompt(action === "reject_correction" ? "Reason for rejection:" : "What extra info is needed?");
      if (note === null) return;
      payload.note = note.trim() || action;
    }
    setStatus("corrStatus", `Submitting ${action}…`);
    try {
      await opsPost(payload);
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
      setStatus("corrStatus", `Updated (${action}).`, "ok");
      loadCorrections();
    } catch (err) { setStatus("corrStatus", `Failed: ${err.message || err}`, "err"); }
  };

  async function loadNotices() {
    try {
      const res = await fetch(`${SUPABASE_URL}/rest/v1/wbhs_updates?is_published=eq.true&order=created_at.desc&limit=15`, { headers: { apikey: PUBLISHABLE_KEY } });
      const rows = await res.json().catch(() => []);
      $("noticeList").innerHTML = Array.isArray(rows) && rows.length ? rows.map((u) => `
        <div class="list-item"><div class="list-item-head"><span class="badge">${esc(u.category || "Notice")}</span><span style="font-size:11px;color:#64748b">${esc((u.created_at || "").slice(0, 10))}</span></div><div style="font-size:13.5px;font-weight:700">${esc(u.title_en)}</div><div class="muted">${esc(u.summary_en)}</div></div>`).join("") : '<div class="muted">No notices yet.</div>';
    } catch (_) {}
  }

  async function handlePublishNotice() {
    if (!requireOnline("noticeStatus")) return;
    const titleEn = $("updTitleEn").value.trim(), sumEn = $("updSumEn").value.trim();
    if (!titleEn || !sumEn) return setStatus("noticeStatus", "English Title and Summary required.", "err");
    const btn = $("btnPublishNotice"); btn.disabled = true;
    try {
      const tok = await getToken();
      const res = await fetch(`${SUPABASE_URL}/rest/v1/wbhs_updates`, {
        method: "POST",
        headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${tok}`, "Content-Type": "application/json", Prefer: "return=representation" },
        body: JSON.stringify({ category: $("updCat").value, title_en: titleEn, title_bn: $("updTitleBn").value.trim() || null, summary_en: sumEn, summary_bn: $("updSumBn").value.trim() || null, is_published: true })
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out?.message || `HTTP ${res.status}`);
      setStatus("noticeStatus", "Alert published live!", "ok");
      $("updTitleEn").value = $("updTitleBn").value = $("updSumEn").value = $("updSumBn").value = "";
      loadNotices();
    } catch (err) { setStatus("noticeStatus", `Publish failed: ${err.message || err}`, "err"); }
    finally { btn.disabled = false; }
  }

  async function handleTestAty() {
    const q = $("atyTestQ").value.trim(); if (!q) return;
    const el = $("atyTestOut"); el.textContent = "Testing…"; showEl("atyTestOut");
    try {
      const tok = await getToken();
      const res = await fetch(EP_CHAT, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY }, body: JSON.stringify({ message: q, language: "auto" }) });
      const j = await res.json().catch(() => ({}));
      el.textContent = j.answer || j.reply || JSON.stringify(j, null, 2);
    } catch (err) { el.textContent = `Error: ${err.message || err}`; }
  }

  function bindEvents() {
    window.addEventListener("online", updateOnline);
    window.addEventListener("offline", updateOnline);
    updateOnline();

    window.addEventListener("beforeinstallprompt", (e) => {
      e.preventDefault(); deferredInstall = e;
      showEl("installPwaAuthBtn"); showEl("installPwaTopBtn"); showEl("btnInstallSet");
    });
    const doInstall = async () => {
      if (!deferredInstall) return;
      deferredInstall.prompt();
      await deferredInstall.userChoice.catch(() => {});
      deferredInstall = null;
      hideEl("installPwaAuthBtn"); hideEl("installPwaTopBtn"); hideEl("btnInstallSet");
    };
    $("installPwaAuthBtn").onclick = $("installPwaTopBtn").onclick = $("btnInstallSet").onclick = doInstall;

    $("brandHomeBtn").onclick = () => switchView("home");
    $("refreshSummaryBtn").onclick = () => loadSummary(true);
    document.querySelectorAll("[data-nav]").forEach((el) => {
      el.addEventListener("click", () => switchView(el.dataset.nav, el.dataset.dir, el.dataset.autopick === "1"));
    });
    document.querySelectorAll("[data-dir-tab]").forEach((el) => {
      el.addEventListener("click", () => { currentDirTab = el.dataset.dirTab; syncDirTabs(); loadDirectory(); });
    });

    $("emailLoginForm").addEventListener("submit", async (e) => {
      e.preventDefault(); const btn = $("emailLoginBtn"); btn.disabled = true;
      setStatus("authStatus", "Signing in…");
      try {
        const { error } = await sb.auth.signInWithPassword({ email: $("loginEmail").value.trim(), password: $("loginPass").value });
        if (error) throw error;
        hideEl("authStatus");
      } catch (err) { setStatus("authStatus", err.message || "Sign-in failed.", "err"); }
      finally { btn.disabled = false; }
    });
    $("googleLoginBtn").onclick = async () => {
      setStatus("authStatus", "Redirecting to Google…");
      const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: window.location.origin + "/" } });
      if (error) setStatus("authStatus", error.message || "Google sign-in failed.", "err");
    };
    const signOut = async () => { await sb.auth.signOut(); showAuthState(null); };
    $("logoutBtn").onclick = $("unauthSignOutBtn").onclick = $("btnSettingsLogout").onclick = signOut;

    $("pdfInput").addEventListener("change", () => {
      const f = $("pdfInput").files?.[0];
      $("pdfLabel").textContent = f ? `${f.name} (${(f.size / 1024 / 1024).toFixed(2)} MB)` : "Tap to select PDF file";
    });

    $("btnStageUpload").onclick = handleStageUpload;
    $("btnVerifyOrder").onclick = handleVerify;
    $("btnPublishOrder").onclick = handlePublish;
    $("btnResetUpload").onclick = resetUpload;
    $("circSearchBtn").onclick = loadCirculars;
    $("dirSearchBtn").onclick = loadDirectory;
    $("btnPublishNotice").onclick = handlePublishNotice;
    $("btnTestAty").onclick = handleTestAty;

    $("btnLoadLogs").onclick = async () => {
      setStatus("advStatus", "Checking Activity Logs API…");
      try {
        const j = await opsPost({ action: "list_activity_logs", limit: 25, offset: 0 });
        hideEl("advStatus");
        $("advOut").innerHTML = `<pre class="ocr-box">${esc(JSON.stringify(j, null, 2))}</pre>`;
      } catch (err) { setStatus("advStatus", `Activity Logs API pending deployment (${err.message || err}).`, "warn"); }
    };
    $("btnCsvExportHosp").onclick = () => setStatus("advStatus", "CSV Export endpoint (csv_export) ready to wire once deployed in wbhs-admin-api.", "warn");
  }

  async function init() {
    bindEvents();
    if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    if (!window.supabase?.createClient) {
      setStatus("authStatus", "Auth library failed to load. Check internet & refresh.", "err");
      return;
    }
    sb = window.supabase.createClient(SUPABASE_URL, PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });
    const { data } = await sb.auth.getSession();
    showAuthState(data?.session || null);
    sb.auth.onAuthStateChange((_ev, session) => showAuthState(session));
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
