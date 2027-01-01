/* WBHS Care Admin PWA v14 - Full Catalog CRUD + CSV Import/Export + Ops v2
 * Zero loadAll() at login. Non-blocking 6-count summary with 45s TTL cache.
 * Zero service-role keys. Role-verified via Supabase Auth (app_metadata.role === "admin").
 * Endpoints:
 *   - admin-dashboard-summary v1
 *   - admin-ops-v2 v9
 *   - admin-publish-order v3
 *   - admin-catalog-ops v4
 *   - aty-chat v168
 */
(() => {
  "use strict";

  const SUPABASE_URL = "https://hvlrclvfqyvsksurnnur.supabase.co";
  const PUBLISHABLE_KEY = "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";
  const EP_SUMMARY = `${SUPABASE_URL}/functions/v1/admin-dashboard-summary`;
  const EP_OPS = `${SUPABASE_URL}/functions/v1/admin-ops-v2`;
  const EP_CATALOG = `${SUPABASE_URL}/functions/v1/admin-catalog-ops`;
  const EP_PUBLISH = `${SUPABASE_URL}/functions/v1/admin-publish-order`;
  const EP_CHAT = `${SUPABASE_URL}/functions/v1/aty-chat`;

  const SUMMARY_CACHE_KEY = "wbhs_admin_summary_v4";
  const SUMMARY_TTL_MS = 45000;
  const LAST_MOD_KEY = "wbhs_admin_last_view_v4";
  const PAGE_SIZE = 25;

  let sb = null;
  let deferredInstall = null;
  let currentDirTab = "hospitals";
  let dirOffset = 0;
  let dirRowsCache = [];
  let kbOffset = 0;
  let kbRowsCache = [];
  let formsRowsCache = [];
  let stagedOrder = null;
  let circOffset = 0;
  let csvValidatedSignature = "";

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
      setStatus(statusId, "Offline — uploads, edits & publishing paused until internet returns.", "warn");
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

  async function apiPost(endpoint, body) {
    const tok = await getToken();
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY },
      body: JSON.stringify(body)
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = out?.error?.message || out?.error || (Array.isArray(out?.errors) ? `${out.errors.length} validation error(s)` : `HTTP ${res.status}`);
      const err = new Error(msg);
      err.payload = out;
      err.status = res.status;
      throw err;
    }
    return out;
  }
  const opsPost = (body) => apiPost(EP_OPS, body);
  const catalogPost = (body) => apiPost(EP_CATALOG, body);

  function recordIdOf(resource, r) {
    if (!r) return "";
    if (resource === "hospitals") return r.id || r.hospital_id || r.hco_code || "";
    if (resource === "doctors") return r.id || r.doctor_id || "";
    if (resource === "departments") return r.department_id || r.id || "";
    if (resource === "forms") return r.id || r.form_id || "";
    if (resource === "knowledge") return r.id || r.knowledge_item_id || "";
    return r.id || "";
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
      $("summaryStatus").textContent = "Summary unavailable";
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

    if (viewName === "circulars") loadCirculars();
    if (viewName === "directory") {
      if (dirTab) currentDirTab = dirTab === "depts" ? "departments" : dirTab;
      dirOffset = 0;
      $("dirEditorHost").innerHTML = "";
      syncDirTabs();
      loadDirectory();
    }
    if (viewName === "corrections") loadCorrections();
    if (viewName === "knowledge") {
      kbOffset = 0;
      $("kbEditorHost").innerHTML = "";
      loadKnowledge();
    }
    if (viewName === "blog") { $("blogEditorHost").innerHTML = ""; loadBlogPosts(); }
    if (viewName === "notices") {
      $("formsEditorHost").innerHTML = "";
      loadForms();
      loadNotices();
    }
    if (viewName === "upload" && autoPickPdf && navigator.onLine) {
      setTimeout(() => { try { $("pdfInput").click(); } catch (_) {} }, 120);
    }
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function syncDirTabs() {
    const labels = { hospitals: "Hospitals", doctors: "Doctors", departments: "Departments" };
    $("dirTitle").textContent = labels[currentDirTab] || "Directory";
    document.querySelectorAll("[data-dir-tab]").forEach((b) => {
      b.className = `btn btn-sm ${b.dataset.dirTab === currentDirTab ? "btn-primary" : "btn-outline"}`;
    });
    const sel = $("dirFilter");
    if (currentDirTab === "hospitals") {
      sel.innerHTML = `<option value="">All Statuses</option><option value="published">published</option><option value="verified">verified</option><option value="draft">draft</option><option value="inactive">inactive</option>`;
    } else if (currentDirTab === "doctors") {
      sel.innerHTML = `<option value="">All Statuses</option><option value="verified">verified</option><option value="pending">pending</option><option value="unavailable">unavailable</option><option value="conflict">conflict</option>`;
    } else {
      sel.innerHTML = `<option value="">All Departments</option><option value="true">Active only</option><option value="false">Inactive only</option>`;
    }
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
    loadSummary(false);
  }

  /* ---------- 1. Circular Upload (admin-publish-order v3) ---------- */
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
      const rawLang = $("docLang").value;
      const backendLang = rawLang === "bn" ? "bn" : "en";
      const isBilingual = rawLang === "bilingual";
      fd.append("language", backendLang);
      fd.append("run_ocr", $("runOcrChk").checked ? "true" : "false");
      if (issueDate) fd.append("issue_date", issueDate);

      const res = await fetch(EP_PUBLISH, { method: "POST", headers: { Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY }, body: fd });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.ok) throw new Error(out?.error?.message || out?.error || `HTTP ${res.status}`);

      const sr = out.stage_result || {};
      stagedOrder = { document_id: sr.document_id || "", source_id: sr.source_id || "", storage_bucket: sr.storage_bucket || "wbhs-orders", storage_path: sr.storage_path || "", sha256: String(sr.sha256 || "").trim().toLowerCase(), file_size_bytes: Number(sr.file_size_bytes || file.size || 0), memo_no: memoNo, title_subject: title, issue_date: issueDate || null, document_type: $("docType").value, language: backendLang, bilingual: isBilingual };
      $("stageMetaKv").innerHTML = `
        <div class="kv"><span>Memo No.</span><b>${esc(memoNo)}</b></div>
        <div class="kv"><span>Subject</span><b>${esc(title)}</b></div>
        <div class="kv"><span>Auto Doc ID</span><b>${esc(stagedOrder.document_id || "Assigned")}</b></div>
        <div class="kv"><span>Status</span><b>Needs Review</b></div>`;
      const ocrText = sr.raw_ocr_text || sr.ocr_preview || out.ocr_preview || "";
      if (ocrText) { $("stageOcrPreview").textContent = String(ocrText).slice(0, 2500); showEl("stageOcrPreview"); } else hideEl("stageOcrPreview");
      hideEl("uploadStep1"); showEl("uploadStep3"); setStepper(3);
      setStatus("verifyStatus", "Uploaded & staged! Opening Pages & 1-Tap Publish…", "ok");
      if (stagedOrder.document_id) {
        switchView("circulars");
        setTimeout(() => window.__opsOpenPages(stagedOrder.document_id), 250);
        return;
      }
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
      await apiPost(EP_PUBLISH, { action: "verify", document_id: stagedOrder.document_id, storage_path: stagedOrder.storage_path, verification_note: $("verifyNote").value.trim() || "Visually verified." });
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

  async function postBellAlertForOrder(memoNo, titleSubject, issueDate, docType) {
    const tok = await getToken();
    const cat = docType === "circular" ? "Notice" : "Update";
    const titleEn = `${memoNo}: ${titleSubject}`.slice(0, 140);
    const sumEn = `Official WBHS ${docType || "order"} (${memoNo}${issueDate ? `, dated ${String(issueDate).slice(0, 10)}` : ""}) is now published in WBHS Care.`;
    const titleBn = `${memoNo}: ${titleSubject}`.slice(0, 140);
    const sumBn = `নতুন সরকারি WBHS ${docType === "circular" ? "সার্কুলার" : "অর্ডার"} (${memoNo}${issueDate ? `, তারিখ ${String(issueDate).slice(0, 10)}` : ""}) এখন WBHS Care-এ প্রকাশিত হয়েছে।`;
    const res = await fetch(`${SUPABASE_URL}/rest/v1/wbhs_updates`, {
      method: "POST",
      headers: { apikey: PUBLISHABLE_KEY, Authorization: `Bearer ${tok}`, "Content-Type": "application/json", Prefer: "return=representation" },
      body: JSON.stringify({ category: cat, title_en: titleEn, title_bn: titleBn, summary_en: sumEn, summary_bn: sumBn, is_published: true })
    });
    if (!res.ok) {
      const out = await res.json().catch(() => ({}));
      throw new Error(out?.message || `Bell update HTTP ${res.status}`);
    }
  }

  async function handlePublish() {
    if (!requireOnline("publishStatus")) return;
    if (!stagedOrder?.document_id) return setStatus("publishStatus", "No verified document.", "err");
    const note = $("approveNote").value.trim();
    if (!note) return setStatus("publishStatus", "Approval note is required.", "err");
    const btn = $("btnPublishOrder"); btn.disabled = true;
    setStatus("publishStatus", "Publishing atomically…");
    try {
      let srcObj = {
        source_id: stagedOrder.source_id || "",
        storage_bucket: stagedOrder.storage_bucket || "wbhs-orders",
        storage_path: stagedOrder.storage_path || "",
        sha256: String(stagedOrder.sha256 || "").trim().toLowerCase(),
        file_size_bytes: Number(stagedOrder.file_size_bytes || 0)
      };
      if (!srcObj.source_id || !srcObj.sha256 || !srcObj.file_size_bytes) {
        const info = await opsPost({ action: "get_order", document_id: stagedOrder.document_id });
        const files = Array.isArray(info.files) ? info.files : [];
        const canon = files.find((f) => f.is_canonical_copy) || files[0] || {};
        srcObj = {
          source_id: canon.source_id || srcObj.source_id,
          storage_bucket: "wbhs-orders",
          storage_path: canon.storage_path || srcObj.storage_path,
          sha256: String(canon.sha256 || srcObj.sha256 || "").trim().toLowerCase(),
          file_size_bytes: Number(canon.file_size_bytes || srcObj.file_size_bytes || 0)
        };
      }
      await apiPost(EP_PUBLISH, {
        action: "approve_and_publish",
        document_id: stagedOrder.document_id,
        approval_note: note,
        approved_snapshot: {
          schema_version: 1,
          document_id: stagedOrder.document_id,
          memo_no: stagedOrder.memo_no,
          title_subject: stagedOrder.title_subject,
          issue_date: stagedOrder.issue_date,
          document_type: stagedOrder.document_type,
          language: stagedOrder.language,
          source: srcObj
        }
      });
      let bellNote = "";
      if ($("autoBellChk")?.checked) {
        try {
          await postBellAlertForOrder(stagedOrder.memo_no, stagedOrder.title_subject, stagedOrder.issue_date, stagedOrder.document_type);
          bellNote = " + posted to User Bell Updates 🔔";
        } catch (bellErr) {
          bellNote = ` (Order live, Bell Alert failed: ${bellErr.message || bellErr})`;
        }
      }
      setStatus("publishStatus", `Published live! Memo ${stagedOrder.memo_no} active${bellNote}.`, "ok");
      btn.textContent = "Published ✅";
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
    } catch (err) {
      setStatus("publishStatus", `Publish failed: ${err.message || err}`, "err");
      btn.disabled = false;
    }
  }

  /* ---------- 2. Manage Circulars (admin-ops-v2 v9) ---------- */
  async function loadCirculars() {
    const q = $("circSearch").value.trim();
    setStatus("circStatus", "Loading circulars via admin-ops-v2…");
    try {
      const payload = { action: "list_orders", limit: PAGE_SIZE, offset: circOffset };
      if (q) payload.search = q;
      const out = await opsPost(payload);
      const rows = Array.isArray(out.data) ? out.data : [];
      hideEl("circStatus");
      $("circList").innerHTML = rows.length ? rows.map((o) => {
        const docId = o.document_id || o.id || "";
        const revLow = String(o.review_status || "").toLowerCase();
        const pubLow = String(o.publication_state || o.status || o.publication_status || "").toLowerCase();
        const isArch = revLow === "archived";
        const isPub = !isArch && (pubLow === "published" || pubLow === "live");
        const st = isArch ? "archived" : (pubLow || revLow || "staged");
        const badgeCls = isPub ? "badge ok" : (isArch ? "badge err" : "badge warn");
        return `<article class="order-card" data-order-card="${esc(docId)}">
          <button type="button" class="order-main" data-order-view="${esc(docId)}" aria-label="View ${esc(o.memo_no || o.order_no || "order")}">
            <div class="order-card-top"><span class="order-memo">${esc(o.memo_no || o.order_no || "Order")}</span><span class="${badgeCls}">${esc(st)}</span></div>
            <div class="order-subject">${esc(o.title_subject || o.title_en || o.subject || "Untitled")}</div>
            <div class="order-meta"><span>📅 ${esc((o.issue_date || o.order_date || "Date not recorded").slice(0, 10))}</span><span>↗ View full order details</span></div>
          </button>
          ${docId ? `<div class="order-actions">
            <button type="button" class="btn btn-primary btn-sm" data-order-view="${esc(docId)}">View Order</button>
            ${!isArch ? `<button type="button" class="btn btn-ok btn-sm" onclick="window.__opsOpenPages('${esc(docId)}')">${isPub ? "OCR Pages / Edit" : "Review & Publish"}</button>` : ""}
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsStatus('${esc(docId)}')">Job Status</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsRetry('${esc(docId)}','retry_order_ocr')">Retry OCR</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsRetry('${esc(docId)}','retry_order_indexing')">Retry Index</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsMutate('${esc(docId)}','${isArch ? "restore_order" : "archive_order"}')">${isArch ? "Restore" : "Archive"}</button>
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__opsMutate('${esc(docId)}','unpublish_order')">Unpublish</button>
            ${!isPub ? `<button type="button" class="btn btn-danger btn-sm" onclick="window.__opsDelete('${esc(docId)}','${esc(o.memo_no || o.order_no || "Order")}')">Delete</button>` : ""}
          </div>` : ""}
        </article>`;
      }).join("") : '<div class="empty-state">No matching orders found. Try a memo number or subject keyword.</div>';
      const pager = $("circPager");
      if (pager) pager.innerHTML = `<button type="button" class="btn btn-outline btn-sm" id="circPrev" ${circOffset === 0 ? "disabled" : ""}>← Previous</button><span>Showing ${circOffset + 1}–${circOffset + rows.length}</span><button type="button" class="btn btn-outline btn-sm" id="circNext" ${rows.length < PAGE_SIZE ? "disabled" : ""}>Next →</button>`;
      $("circPrev")?.addEventListener("click", () => { circOffset = Math.max(0, circOffset - PAGE_SIZE); loadCirculars(); });
      $("circNext")?.addEventListener("click", () => { circOffset += PAGE_SIZE; loadCirculars(); });
    } catch (err) {
      setStatus("circStatus", `Could not load circulars: ${err.message || err}`, "err");
    }
  }

  window.__opsViewOrder = async (docId) => {
    if (!requireOnline("circStatus")) return;
    const host = $("circDetailHost");
    if (!host) return;
    host.innerHTML = '<div class="order-detail-loading">Loading complete order record…</div>';
    try {
      const out = await opsPost({ action: "get_order", document_id: docId });
      const doc = out.data || out.document || out.order || {};
      const files = Array.isArray(out.files) ? out.files : (Array.isArray(out.data?.files) ? out.data.files : []);
      const memo = doc.memo_no || doc.order_no || "Order details";
      const title = doc.title_subject || doc.title_en || doc.subject || "Untitled order";
      const fields = [
        ["Memo number", memo], ["Issue date", doc.issue_date || doc.order_date],
        ["Subject", title], ["Document type", doc.document_type], ["Language", doc.language],
        ["Publication state", doc.publication_state || doc.status], ["Review status", doc.review_status],
        ["Category", doc.category], ["Created", doc.created_at], ["Updated", doc.updated_at],
        ["Summary (English)", doc.summary_en], ["Summary (বাংলা)", doc.summary_bn]
      ].filter(([,v]) => v !== null && v !== undefined && String(v).trim() !== "");
      let fileRows = files.length ? files.map((f,i) => `<div class="order-file"><div><b>${esc(f.original_file_name || f.file_name || `PDF file ${i+1}`)}</b><small>${esc(f.storage_bucket || "wbhs-orders")} · ${esc(f.storage_path || "Storage path unavailable")}</small></div><span class="badge ${f.is_canonical_copy ? "ok" : ""}">${f.is_canonical_copy ? "Canonical" : "Attached"}</span></div>`).join("") : '<div class="muted">No file metadata was returned for this order.</div>';
      let pdfFrame = "";
      const canonical = files.find((f) => f.is_canonical_copy && f.storage_path) || files.find((f) => f.storage_path);
      if (canonical && sb?.storage) {
        const signed = await sb.storage.from(canonical.storage_bucket || "wbhs-orders").createSignedUrl(canonical.storage_path, 300);
        if (!signed.error && signed.data?.signedUrl) {
          pdfFrame = `<div class="order-pdf-tools"><a class="btn btn-outline btn-sm" href="${esc(signed.data.signedUrl)}" target="_blank" rel="noopener">Open PDF in new tab ↗</a><span>Secure link expires in 5 minutes</span></div><iframe class="order-pdf-frame" title="${esc(memo)} PDF" src="${esc(signed.data.signedUrl)}#toolbar=1" loading="lazy"></iframe>`;
        } else {
          pdfFrame = `<div class="status warn">PDF preview unavailable: ${esc(signed.error?.message || "Storage access denied")}. You can still inspect metadata and OCR pages.</div>`;
        }
      }
      host.innerHTML = `<section class="order-detail">
        <div class="order-detail-head"><div><span class="eyebrow">ORDER RECORD</span><h3>${esc(memo)}</h3><p>${esc(title)}</p></div><button type="button" class="btn btn-outline btn-sm" id="closeOrderDetail">Close</button></div>
        <div class="order-detail-grid">${fields.map(([k,v]) => `<div class="order-field"><small>${esc(k)}</small><div>${esc(v)}</div></div>`).join("")}</div>
        <h4>Attached files</h4>${fileRows}${pdfFrame}
        <div class="order-detail-actions"><button type="button" class="btn btn-primary btn-sm" id="detailEditPages">Open OCR Pages &amp; Edit</button><button type="button" class="btn btn-outline btn-sm" id="detailRefresh">Refresh details</button></div>
      </section>`;
      $("closeOrderDetail").onclick = () => { host.innerHTML = ""; };
      $("detailEditPages").onclick = () => window.__opsOpenPages(docId);
      $("detailRefresh").onclick = () => window.__opsViewOrder(docId);
      host.scrollIntoView({behavior:"smooth",block:"start"});
    } catch (err) {
      host.innerHTML = `<div class="status err">Could not open order: ${esc(err.message || err)} <button type="button" class="btn btn-outline btn-sm" id="retryOrderDetail">Retry</button></div>`;
      $("retryOrderDetail")?.addEventListener("click", () => window.__opsViewOrder(docId));
    }
  };

  window.__opsStatus = async (docId) => {
    setStatus("circStatus", "Checking processing & job status…");
    try {
      const out = await opsPost({ action: "get_order_processing_status", document_id: docId });
      const jobs = Array.isArray(out.data) ? out.data : (Array.isArray(out.jobs) ? out.jobs : []);
      const summary = jobs.length ? jobs.map((j) => `${j.job_type}:${j.status} (${j.attempts || 0}/${j.max_attempts || 3})`).join(" · ") : "No background jobs yet.";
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




  window.__opsOpenPages = async (docId) => {
    if (!requireOnline("circStatus")) return;
    const host = $("circEditorHost");
    if (!host) return;
    setStatus("circStatus", "Loading OCR pages & summary via admin-ops-v2…");
    host.innerHTML = "";
    try {
      const out = await opsPost({ action: "get_order_pages", document_id: docId });
      hideEl("circStatus");
      const doc = out.document || {};
      const cf = out.canonical_file || {};
      const pages = Array.isArray(out.pages) ? out.pages : [];
      const sum = out.summary || {};
      const memo = doc.memo_no || "Order";
      const linkBadge = cf.source_link_status === "linked" ? "badge ok" :
                        cf.source_link_status === "exact_storage_identity_match" ? "badge warn" : "badge err";
      const curCat = String(sum.category || doc.document_type || "Notice");
      const cats = ["Notice", "Circular", "Order", "Rate Revision", "Claims", "OPD", "Empanelment", "Enrolment"];

      host.innerHTML = `<div class="editor-card">
        <div class="list-item-head">
          <h3>Pages &amp; 1-Tap Publish: ${esc(memo)}</h3>
          <button type="button" class="btn btn-outline btn-sm" id="pgEdClose">Close</button>
        </div>
        <div class="row-actions" style="margin:4px 0 10px">
          <span class="badge">${esc(doc.publication_state || doc.review_status || "staged")}</span>
          <span class="${linkBadge}">Source: ${esc(cf.source_link_status || "unknown")}</span>
          <span class="badge">${pages.length} page(s)</span>
        </div>
        <form id="pgPubForm">
          <div class="field">
            <label for="pgCat">Category</label>
            <select id="pgCat">
              ${cats.map((c) => `<option value="${esc(c)}" ${c.toLowerCase() === curCat.toLowerCase() ? "selected" : ""}>${esc(c)}</option>`).join("")}
            </select>
          </div>
          <div class="field">
            <label for="pgTitleEn">Title (English) *</label>
            <input id="pgTitleEn" type="text" value="${esc(sum.title_en || doc.title_subject || "")}" required />
          </div>
          <div class="field">
            <label for="pgTitleBn">Title (বাংলা)</label>
            <input id="pgTitleBn" type="text" value="${esc(sum.title_bn || "")}" placeholder="বাংলা শিরোনাম (optional)" />
          </div>
          <div class="field">
            <label for="pgSumEn">Summary (English) *</label>
            <textarea id="pgSumEn" rows="3" placeholder="Short verified English summary…" required>${esc(sum.summary_en || doc.summary_en || "")}</textarea>
          </div>
          <div class="field">
            <label for="pgSumBn">Summary (বাংলা)</label>
            <textarea id="pgSumBn" rows="3" placeholder="সংক্ষিপ্ত বাংলা সারাংশ…">${esc(sum.summary_bn || doc.summary_bn || "")}</textarea>
          </div>
          ${pages.length ? `<div style="margin:10px 0 6px;font-size:12px;font-weight:800;color:var(--brand)">OCR Pages (verify or edit text)</div>` : `<div class="status warn">No OCR page rows yet. Tap "Retry OCR" on the card first.</div>`}
          ${pages.map((p, i) => {
            const orig = (p.corrected_text !== null && p.corrected_text !== undefined) ? p.corrected_text : (p.raw_ocr_text || "");
            const vst = p.verification_status || "needs_verification";
            return `<div class="list-item" style="margin-bottom:8px">
              <div class="list-item-head">
                <b>Page ${esc(p.page_number ?? (i + 1))}</b>
                <span class="badge ${vst === "verified" ? "ok" : "warn"}">${esc(vst)}</span>
              </div>
              <textarea data-pg-chunk="${esc(p.chunk_id)}" rows="5" style="width:100%;font-size:12px;padding:8px;border:1px solid #cbd5e1;border-radius:9px;font-family:inherit">${esc(orig)}</textarea>
            </div>`;
          }).join("")}
          <div class="field">
            <label for="pgNote">Approval Note *</label>
            <input id="pgNote" type="text" value="Visually verified pages and approved via WBHS Care Admin PWA." required />
          </div>
          <div class="field">
            <label style="display:flex;align-items:center;gap:8px;font-weight:700">
              <input id="pgBellChk" type="checkbox" checked style="width:18px;height:18px" />
              Also post bilingual Bell Alert (wbhs_updates)
            </label>
          </div>
          <button type="submit" id="pgPubBtn" class="btn btn-ok" ${pages.length ? "" : "disabled"}>Verify All Pages &amp; Publish LIVE</button>
        </form>
        <div id="pgEdStatus" class="status hidden"></div>
      </div>`;

      // Record original page texts so we only send corrected_text if admin actually edited it
      const origByChunk = {};
      pages.forEach((p) => {
        origByChunk[p.chunk_id] = (p.corrected_text !== null && p.corrected_text !== undefined) ? p.corrected_text : (p.raw_ocr_text || "");
      });

      $("pgEdClose").onclick = () => { host.innerHTML = ""; };
      $("pgPubForm").onsubmit = async (e) => {
        e.preventDefault();
        if (!requireOnline("pgEdStatus")) return;
        const verified_pages = [];
        host.querySelectorAll("[data-pg-chunk]").forEach((ta) => {
          const cid = ta.dataset.pgChunk;
          const val = ta.value;
          if (val !== origByChunk[cid]) verified_pages.push({ chunk_id: cid, corrected_text: val });
          else verified_pages.push({ chunk_id: cid });
        });
        const btn = $("pgPubBtn"); btn.disabled = true;
        setStatus("pgEdStatus", "Verifying pages, publishing live & posting Bell Alert…");
        try {
          const res = await opsPost({
            action: "publish_order_now",
            document_id: docId,
            category: $("pgCat").value,
            title_en: $("pgTitleEn").value.trim(),
            title_bn: $("pgTitleBn").value.trim() || null,
            summary_en: $("pgSumEn").value.trim(),
            summary_bn: $("pgSumBn").value.trim() || null,
            approval_note: $("pgNote").value.trim() || "Verified and approved by administrator.",
            post_bell_alert: !!$("pgBellChk").checked,
            verified_pages
          });
          sessionStorage.removeItem(SUMMARY_CACHE_KEY);
          setStatus("pgEdStatus", `LIVE! State: ${res.publication_state || "live"} · Job: ${res.job_status || "succeeded"}${res.bell_alert_id ? " · Bell Alert posted 🔔" : ""}`, "ok");
          btn.textContent = "Published LIVE ✅";
          loadCirculars();
        } catch (err) {
          setStatus("pgEdStatus", `Publish failed: ${err.message || err}`, "err");
          btn.disabled = false;
        }
      };
      host.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      setStatus("circStatus", `Could not load pages: ${err.message || err}`, "err");
    }
  };

  window.__opsPublishStaged = async (docId) => {
    if (!requireOnline("circStatus")) return;
    const postBell = confirm("Verify & Publish this circular LIVE now?\n\nIt will also be posted to User Bell Updates (wbhs_updates). Tap OK to continue or Cancel.");
    if (!postBell) return;
    const note = prompt("Approval note:", "Verified & published via WBHS Care Admin PWA.");
    if (note === null) return;
    setStatus("circStatus", "Loading circular metadata & canonical PDF path…");
    try {
      const info = await opsPost({ action: "get_order", document_id: docId });
      const doc = info.data || {};
      const files = Array.isArray(info.files) ? info.files : [];
      const canon = files.find((f) => f.is_canonical_copy) || files[0];
      if (!canon || !canon.storage_path) throw new Error("Canonical PDF storage_path not found for this order.");
      const memoNo = doc.memo_no || doc.order_no || "Order";
      const titleSubject = doc.title_subject || doc.title_en || doc.subject || memoNo;
      const issueDate = doc.issue_date || doc.order_date || null;
      const docType = doc.document_type || "order";
      const docLang = doc.language || "en";

      const pubState = String(doc.publication_state || "").toLowerCase();
      if (pubState !== "approved") {
        setStatus("circStatus", `Verifying ${memoNo}…`);
        try {
          await apiPost(EP_PUBLISH, {
            action: "verify",
            document_id: docId,
            storage_path: canon.storage_path,
            verification_note: note.trim() || "Verified via Admin PWA."
          });
        } catch (vErr) {
          const vMsg = String(vErr.message || vErr);
          if (!/already has publication state|already approved|verification gate/i.test(vMsg)) throw vErr;
          setStatus("circStatus", `${memoNo} already verified/approved — proceeding directly to Publish…`);
        }
      } else {
        setStatus("circStatus", `${memoNo} already approved — skipping Verify and publishing live…`);
      }

      setStatus("circStatus", `Publishing ${memoNo} live…`);
      const sourceSha = String(canon.sha256 || "").trim().toLowerCase();
      const sourceSize = Number(canon.file_size_bytes || 0);
      if (!canon.source_id || !sourceSha || !sourceSize) {
        throw new Error("Canonical file is missing source_id, sha256, or file_size_bytes required for Snapshot v1 publish.");
      }
      await apiPost(EP_PUBLISH, {
        action: "approve_and_publish",
        document_id: docId,
        approval_note: note.trim() || "Approved via Admin PWA.",
        approved_snapshot: {
          schema_version: 1,
          document_id: docId,
          memo_no: memoNo,
          title_subject: titleSubject,
          issue_date: issueDate,
          document_type: docType,
          language: docLang,
          source: {
            source_id: canon.source_id,
            storage_bucket: "wbhs-orders",
            storage_path: canon.storage_path,
            sha256: sourceSha,
            file_size_bytes: sourceSize
          }
        }
      });

      let bellNote = "";
      try {
        await postBellAlertForOrder(memoNo, titleSubject, issueDate, docType);
        bellNote = " + posted to User Bell Updates 🔔";
      } catch (bellErr) {
        bellNote = ` (Order live, Bell Alert failed: ${bellErr.message || bellErr})`;
      }
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
      setStatus("circStatus", `Published live! ${memoNo}${bellNote}.`, "ok");
      loadCirculars();
    } catch (err) {
      setStatus("circStatus", `Publish failed: ${err.message || err}`, "err");
    }
  };

  window.__opsDelete = async (docId, label) => {
    if (!requireOnline("circStatus")) return;
    if (!confirm(`PERMANENTLY DELETE "${label}"?\n\nThis removes the circular record and unshared PDF from Storage to free space. Published circulars cannot be deleted until unpublished/archived.`)) return;
    const note = prompt(`Reason for permanently deleting "${label}":`, "Duplicate circular – approved for permanent deletion");
    if (note === null) return;
    setStatus("circStatus", `Deleting "${label}"…`);
    try {
      const out = await opsPost({
        action: "delete_order",
        document_id: docId,
        confirm_delete: true,
        note: note.trim() || "Deleted via WBHS Care Admin PWA"
      });
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
      const freedKb = typeof out.bytes_freed === "number" ? `${(out.bytes_freed / 1024).toFixed(1)} KB` : "0 KB";
      const stTxt = out.storage_deleted ? `PDF deleted (${freedKb} freed)` : "DB row deleted (PDF kept/shared)";
      setStatus("circStatus", `Deleted "${label}" — ${stTxt}. Audit ID: ${out.audit_activity_id ?? "logged"}.`, "ok");
      loadCirculars();
    } catch (err) {
      setStatus("circStatus", `Delete blocked/failed: ${err.message || err}`, "err");
    }
  };

  /* ---------- Generic Catalog Editor Builder (admin-catalog-ops v4) ---------- */
  const FIELD_SCHEMAS = {
    hospitals: [
      { key: "hco_code", label: "HCO Code *", placeholder: "e.g. HCO-001" },
      { key: "name_en", label: "Hospital Name (EN) *", placeholder: "Full empanelled name" },
      { key: "district_location", label: "District / Location", placeholder: "e.g. Kolkata" },
      { key: "address", label: "Address", type: "textarea" },
      { key: "phone_number", label: "Phone" }
    ],
    doctors: [
      { key: "name_en", label: "Doctor Name *", placeholder: "Full name" },
      { key: "qualification_designation", label: "Qualification / Designation", placeholder: "e.g. MD, MS" },
      { key: "registration_number", label: "Registration No." },
      { key: "department_name", label: "Department" }
    ],
    departments: [
      { key: "name_en", label: "Department Name (EN) *", placeholder: "e.g. Cardiology" },
      { key: "name_bn", label: "Department Name (BN)", placeholder: "e.g. কার্ডিওলজি" },
      { key: "icon", label: "Icon / Emoji", placeholder: "e.g. heart" }
    ],
    forms: [
      { key: "form_code", label: "Form Code", placeholder: "e.g. Form-D" },
      { key: "title_en", label: "Form Title (EN) *" },
      { key: "title_bn", label: "Form Title (BN)" },
      { key: "file_url", label: "PDF URL" }
    ],
    knowledge: [
      { key: "title_en", label: "Title (EN) *" },
      { key: "question_en", label: "Question (EN)", type: "textarea" },
      { key: "answer_en", label: "Draft Answer (EN)", type: "textarea" },
      { key: "category", label: "Category" }
    ]
  };

  function openCatalogEditor(hostId, resource, existing, onSaved) {
    const host = $(hostId);
    if (!host) return;
    const fields = FIELD_SCHEMAS[resource] || [];
    const id = existing ? recordIdOf(resource, existing) : "";
    const isNew = !id;
    host.innerHTML = `<div class="editor-card">
      <h3>${isNew ? `Add New ${resource}` : `Edit ${resource}`}</h3>
      ${isNew ? `<p class="muted" style="margin-bottom:8px;font-size:11.5px">${
        resource === "hospitals" ? "New hospitals start as draft." :
        resource === "doctors" ? "New doctors start as pending." :
        resource === "forms" ? "New forms start as unpublished." :
        resource === "knowledge" ? "New knowledge items start unpublished (pending_verification)." : "Will be saved with audit log."
      }</p>` : ""}
      <form id="catEdForm">
        ${fields.map((f) => {
          const val = existing ? (existing[f.key] ?? "") : "";
          if (f.type === "textarea") {
            return `<div class="field"><label>${esc(f.label)}</label><textarea data-ck="${esc(f.key)}" rows="2" placeholder="${esc(f.placeholder || "")}">${esc(val)}</textarea></div>`;
          }
          return `<div class="field"><label>${esc(f.label)}</label><input data-ck="${esc(f.key)}" type="text" value="${esc(val)}" placeholder="${esc(f.placeholder || "")}" /></div>`;
        }).join("")}
        <div class="row-actions">
          <button type="submit" class="btn btn-primary btn-sm" id="catEdSave">${isNew ? "Create Record" : "Save Changes"}</button>
          <button type="button" class="btn btn-outline btn-sm" id="catEdCancel">Cancel</button>
        </div>
      </form>
      <div id="catEdStatus" class="status hidden"></div>
    </div>`;

    $("catEdCancel").onclick = () => { host.innerHTML = ""; };
    $("catEdForm").onsubmit = async (e) => {
      e.preventDefault();
      if (!requireOnline("catEdStatus")) return;
      const rec = {};
      host.querySelectorAll("[data-ck]").forEach((el) => {
        const v = el.value.trim();
        if (v !== "") rec[el.dataset.ck] = v;
      });
      if (!Object.keys(rec).length) return setStatus("catEdStatus", "Enter at least one field.", "err");
      const btn = $("catEdSave"); btn.disabled = true;
      setStatus("catEdStatus", isNew ? "Creating record…" : "Saving changes…");
      try {
        if (isNew) {
          if (resource === "hospitals") rec.record_status = "draft";
          await catalogPost({ action: "create_record", resource, record: rec });
        } else {
          await catalogPost({ action: "update_record", resource, id, record: rec });
        }
        sessionStorage.removeItem(SUMMARY_CACHE_KEY);
        host.innerHTML = "";
        onSaved(isNew ? "Created successfully (audit logged)." : "Updated successfully (audit logged).");
      } catch (err) {
        setStatus("catEdStatus", `Save failed: ${err.message || err}`, "err");
      } finally { btn.disabled = false; }
    };
  }

  /* ---------- 3/4/5. Directory CRUD (admin-catalog-ops v4) ---------- */
  async function loadDirectory() {
    const q = $("dirSearch").value.trim();
    const fv = $("dirFilter").value;
    const filters = {};
    if (fv) {
      if (currentDirTab === "hospitals") filters.record_status = fv;
      else if (currentDirTab === "doctors") filters.registration_review_status = fv;
      else if (currentDirTab === "departments") filters.is_active = fv === "true";
    }
    setStatus("dirStatus", `Loading ${currentDirTab}…`);
    try {
      const payload = { action: "list_records", resource: currentDirTab, limit: PAGE_SIZE, offset: dirOffset };
      if (q) payload.search = q;
      if (Object.keys(filters).length) payload.filters = filters;
      const out = await catalogPost(payload);
      const rows = Array.isArray(out.data) ? out.data : [];
      const total = typeof out.count === "number" ? out.count : rows.length;
      dirRowsCache = rows;
      hideEl("dirStatus");
      $("dirList").innerHTML = rows.length ? rows.map((r, idx) => {
        const id = recordIdOf(currentDirTab, r);
        const title = r.name_en || r.full_name || r.doctor_name || id || "Record";
        let st = "";
        let badgeCls = "badge";
        if (currentDirTab === "hospitals") {
          st = r.record_status || "draft";
          badgeCls = st === "published" ? "badge ok" : st === "inactive" ? "badge err" : "badge warn";
        } else if (currentDirTab === "doctors") {
          st = r.registration_review_status || "pending";
          badgeCls = st === "verified" ? "badge ok" : st === "unavailable" ? "badge err" : "badge warn";
        } else {
          st = r.is_active ? "active" : "inactive";
          badgeCls = r.is_active ? "badge ok" : "badge err";
        }
        const sub = [r.hco_code, r.district_location, r.qualification_designation, r.name_bn].filter(Boolean).join(" · ");
        return `<div class="list-item">
          <div class="list-item-head">
            <b>${esc(title)}</b>
            <span class="${badgeCls}">${esc(st)}</span>
          </div>
          ${sub ? `<div class="muted">${esc(sub)}</div>` : ""}
          <div class="row-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__dirEdit(${idx})">Edit</button>
            ${currentDirTab === "hospitals" ? `
              <button type="button" class="btn btn-outline btn-sm" onclick="window.__catStatus('hospitals','${esc(id)}','published')">Publish</button>
              <button type="button" class="btn btn-outline btn-sm" onclick="window.__catStatus('hospitals','${esc(id)}','draft')">Draft</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="window.__catStatus('hospitals','${esc(id)}','inactive')">Inactive</button>
            ` : currentDirTab === "doctors" ? `
              <button type="button" class="btn btn-ok btn-sm" onclick="window.__catStatus('doctors','${esc(id)}','active')">Active</button>
              <button type="button" class="btn btn-danger btn-sm" onclick="window.__catStatus('doctors','${esc(id)}','inactive')">Inactive</button>
            ` : `
              <button type="button" class="btn btn-ok btn-sm" onclick="window.__catStatus('departments','${esc(id)}','${r.is_active ? "inactive" : "active"}')">${r.is_active ? "Set Inactive" : "Set Active"}</button>
            `}
          </div>
        </div>`;
      }).join("") : '<div class="muted">No matching records found.</div>';

      const pager = $("dirPager");
      if (total > PAGE_SIZE) {
        pager.classList.remove("hidden");
        const from = dirOffset + 1, to = Math.min(dirOffset + rows.length, total);
        $("dirPageInfo").textContent = `${from}–${to} of ${total.toLocaleString("en-IN")}`;
        $("dirPrevBtn").disabled = dirOffset <= 0;
        $("dirNextBtn").disabled = out.next_offset == null || dirOffset + PAGE_SIZE >= total;
      } else pager.classList.add("hidden");
    } catch (err) {
      setStatus("dirStatus", `Could not load ${currentDirTab}: ${err.message || err}`, "err");
    }
  }

  window.__dirEdit = (idx) => {
    const r = dirRowsCache[idx];
    if (!r) return;
    openCatalogEditor("dirEditorHost", currentDirTab, r, (msg) => { setStatus("dirStatus", msg, "ok"); loadDirectory(); });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  window.__catStatus = async (resource, id, status) => {
    if (!id) return;
    const statusTarget = resource === "forms" ? "formsStatus" : resource === "knowledge" ? "kbStatus" : "dirStatus";
    if (!requireOnline(statusTarget)) return;
    if (!confirm(`Change ${resource} status to "${status}"?`)) return;
    setStatus(statusTarget, `Updating status → ${status}…`);
    try {
      await catalogPost({ action: "set_status", resource, id, status });
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
      setStatus(statusTarget, `Status updated to "${status}" (audit logged).`, "ok");
      if (resource === "forms") loadForms();
      else if (resource === "knowledge") loadKnowledge();
      else loadDirectory();
    } catch (err) {
      setStatus(statusTarget, `Status error: ${err.message || err}`, "err");
    }
  };

  /* ---------- 6. User Corrections (admin-ops-v2 v9) ---------- */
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

  /* ---------- 7. Knowledge Base & Aty Test ---------- */
  async function handleTestAty() {
    const q = $("atyTestQ").value.trim(); if (!q) return;
    const el = $("atyTestOut"); el.textContent = "Testing…"; showEl("atyTestOut");
    try {
      const j = await apiPost(EP_CHAT, { message: q, language: "auto" });
      el.textContent = j.answer || j.reply || JSON.stringify(j, null, 2);
    } catch (err) { el.textContent = `Error: ${err.message || err}`; }
  }

  async function loadKnowledge() {
    const q = $("kbSearch").value.trim();
    setStatus("kbStatus", "Loading knowledge records…");
    try {
      const payload = { action: "list_records", resource: "knowledge", limit: PAGE_SIZE, offset: kbOffset };
      if (q) payload.search = q;
      const out = await catalogPost(payload);
      const rows = Array.isArray(out.data) ? out.data : [];
      const total = typeof out.count === "number" ? out.count : rows.length;
      kbRowsCache = rows;
      hideEl("kbStatus");
      $("kbList").innerHTML = rows.length ? rows.map((k, idx) => {
        const id = recordIdOf("knowledge", k);
        const st = k.status || (k.is_published ? "published" : "unpublished");
        return `<div class="list-item">
          <div class="list-item-head">
            <b>${esc(k.title_en || k.question_en || id || "Knowledge Item")}</b>
            <span class="badge ${st === "published" ? "ok" : "warn"}">${esc(st)}</span>
          </div>
          <div class="muted">${esc((k.answer_en || k.question_en || "").slice(0, 140))}</div>
          <div class="row-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__kbEdit(${idx})">Edit Meta</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.__catStatus('knowledge','${esc(id)}','archived')">Archive</button>
          </div>
        </div>`;
      }).join("") : '<div class="muted">No matching knowledge items.</div>';

      const pager = $("kbPager");
      if (total > PAGE_SIZE) {
        pager.classList.remove("hidden");
        $("kbPageInfo").textContent = `${kbOffset + 1}–${Math.min(kbOffset + rows.length, total)} of ${total}`;
        $("kbPrevBtn").disabled = kbOffset <= 0;
        $("kbNextBtn").disabled = out.next_offset == null || kbOffset + PAGE_SIZE >= total;
      } else pager.classList.add("hidden");
    } catch (err) { setStatus("kbStatus", `Failed: ${err.message || err}`, "err"); }
  }
  window.__kbEdit = (idx) => {
    const r = kbRowsCache[idx];
    if (!r) return;
    openCatalogEditor("kbEditorHost", "knowledge", r, (msg) => { setStatus("kbStatus", msg, "ok"); loadKnowledge(); });
  };

  /* ---------- 8. Forms CRUD + Bell Notices ---------- */
  async function loadForms() {
    const q = $("formsSearch").value.trim();
    setStatus("formsStatus", "Loading forms…");
    try {
      const payload = { action: "list_records", resource: "forms", limit: 50, offset: 0 };
      if (q) payload.search = q;
      const out = await catalogPost(payload);
      const rows = Array.isArray(out.data) ? out.data : [];
      formsRowsCache = rows;
      hideEl("formsStatus");
      $("formsList").innerHTML = rows.length ? rows.map((f, idx) => {
        const id = recordIdOf("forms", f);
        const pub = !!f.is_published;
        return `<div class="list-item">
          <div class="list-item-head">
            <b>${esc(f.title_en || f.form_code || id || "Form")}</b>
            <span class="badge ${pub ? "ok" : "warn"}">${pub ? "published" : "unpublished"}</span>
          </div>
          ${f.form_code ? `<div class="muted">${esc(f.form_code)}</div>` : ""}
          <div class="row-actions">
            <button type="button" class="btn btn-outline btn-sm" onclick="window.__formEdit(${idx})">Edit</button>
            <button type="button" class="btn btn-ok btn-sm" onclick="window.__catStatus('forms','${esc(id)}','${pub ? "unpublished" : "published"}')">${pub ? "Unpublish" : "Publish"}</button>
            <button type="button" class="btn btn-danger btn-sm" onclick="window.__catStatus('forms','${esc(id)}','archived')">Archive</button>
          </div>
        </div>`;
      }).join("") : '<div class="muted">No matching forms.</div>';
    } catch (err) { setStatus("formsStatus", `Failed: ${err.message || err}`, "err"); }
  }
  window.__formEdit = (idx) => {
    const r = formsRowsCache[idx];
    if (!r) return;
    openCatalogEditor("formsEditorHost", "forms", r, (msg) => { setStatus("formsStatus", msg, "ok"); loadForms(); });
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

  /* ---------- 9. CSV Export / Import (admin-catalog-ops v4) ---------- */
  async function handleCsvExport(resource) {
    if (!requireOnline("csvExpStatus")) return;
    setStatus("csvExpStatus", `Exporting ${resource} CSV…`);
    try {
      const tok = await getToken();
      const res = await fetch(EP_CATALOG, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${tok}`, apikey: PUBLISHABLE_KEY },
        body: JSON.stringify({ action: "csv_export", resource })
      });
      if (!res.ok) {
        const errObj = await res.json().catch(() => ({}));
        throw new Error(errObj?.error?.message || errObj?.error || `HTTP ${res.status}`);
      }
      const rowCount = res.headers.get("X-Export-Row-Count") || "";
      const blob = await res.blob();
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `wbhs_${resource}_export.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      setStatus("csvExpStatus", `Downloaded wbhs_${resource}_export.csv${rowCount ? ` (${rowCount} rows)` : ""}.`, "ok");
    } catch (err) {
      setStatus("csvExpStatus", `CSV export failed: ${err.message || err}`, "err");
    }
  }

  function invalidateCsvCommit() {
    csvValidatedSignature = "";
    $("btnCsvCommit").disabled = true;
  }

  async function handleCsvValidate() {
    if (!requireOnline("csvImpStatus")) return;
    const resource = $("csvImpRes").value;
    const csv_text = $("csvImpText").value.trim();
    if (!csv_text) return setStatus("csvImpStatus", "Paste CSV text or select a .csv file first.", "err");
    invalidateCsvCommit();
    $("btnCsvValidate").disabled = true;
    setStatus("csvImpStatus", `Validating ${resource} CSV (dry-run, zero writes)…`);
    try {
      const out = await catalogPost({ action: "csv_import_validate", resource, csv_text });
      const d = out.diff || { insert: 0, update: 0, unchanged: 0 };
      const errs = Array.isArray(out.errors) ? out.errors : [];
      $("csvImpOut").innerHTML = `
        <div class="csv-diff">
          <div><b>${esc(d.insert ?? 0)}</b><span>Insert</span></div>
          <div><b>${esc(d.update ?? 0)}</b><span>Update</span></div>
          <div><b>${esc(d.unchanged ?? 0)}</b><span>Unchanged</span></div>
        </div>
        ${errs.length ? `<pre class="ocr-box">${esc(JSON.stringify(errs.slice(0, 20), null, 2))}</pre>` :
          (Array.isArray(out.preview) && out.preview.length ? `<pre class="ocr-box">${esc(JSON.stringify(out.preview.slice(0, 6), null, 2))}</pre>` : "")}`;
      if (errs.length === 0) {
        csvValidatedSignature = `${resource}::${csv_text.length}::${csv_text.slice(0, 64)}`;
        $("btnCsvCommit").disabled = false;
        setStatus("csvImpStatus", "Dry-run passed with 0 errors! Ready to Commit Import.", "ok");
      } else {
        setStatus("csvImpStatus", `Validation found ${errs.length} error(s). Fix CSV and re-validate.`, "err");
      }
    } catch (err) {
      const errs = err?.payload?.errors;
      if (Array.isArray(errs)) {
        $("csvImpOut").innerHTML = `<pre class="ocr-box">${esc(JSON.stringify(errs.slice(0, 25), null, 2))}</pre>`;
      }
      setStatus("csvImpStatus", `Validation failed: ${err.message || err}`, "err");
    } finally { $("btnCsvValidate").disabled = false; }
  }

  async function handleCsvCommit() {
    if (!requireOnline("csvImpStatus")) return;
    const resource = $("csvImpRes").value;
    const csv_text = $("csvImpText").value.trim();
    const sig = `${resource}::${csv_text.length}::${csv_text.slice(0, 64)}`;
    if (!csvValidatedSignature || csvValidatedSignature !== sig) {
      invalidateCsvCommit();
      return setStatus("csvImpStatus", "Run Validate (Dry-Run) again before committing.", "warn");
    }
    if (!confirm(`Commit transactional CSV import into "${resource}"?`)) return;
    $("btnCsvCommit").disabled = true;
    setStatus("csvImpStatus", `Committing ${resource} CSV transaction…`);
    try {
      const out = await catalogPost({ action: "csv_import", resource, csv_text });
      const res = out.result || {};
      sessionStorage.removeItem(SUMMARY_CACHE_KEY);
      invalidateCsvCommit();
      setStatus("csvImpStatus", `Committed ${res.processed_rows ?? 0} row(s)! Audit ID: ${res.audit_activity_id ?? "logged"}.`, "ok");
    } catch (err) {
      setStatus("csvImpStatus", `Commit failed (rolled back): ${err.message || err}`, "err");
    }
  }

  /* ---------- Event Binding ---------- */

  // ===== BLOG STUDIO (v12) — direct RLS PostgREST on public.admin_blog_posts =====
  let blogRowsCache = [];

  function slugifyBlog(str) {
    return String(str || "")
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 120);
  }

  function renderBlogMarkdownPreview(md) {
    const lines = esc(md || "").split(/\r?\n/);
    let html = "", inUl = false;
    const inline = (s) => s
      .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
      .replace(/\*(.+?)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) { if (inUl) { html += "</ul>"; inUl = false; } continue; }
      if (line.startsWith("### ")) { if (inUl) { html += "</ul>"; inUl = false; } html += `<h3>${inline(line.slice(4))}</h3>`; }
      else if (line.startsWith("## ")) { if (inUl) { html += "</ul>"; inUl = false; } html += `<h2>${inline(line.slice(3))}</h2>`; }
      else if (line.startsWith("# ")) { if (inUl) { html += "</ul>"; inUl = false; } html += `<h1>${inline(line.slice(2))}</h1>`; }
      else if (/^[-*]\s+/.test(line)) { if (!inUl) { html += "<ul>"; inUl = true; } html += `<li>${inline(line.replace(/^[-*]\s+/, ""))}</li>`; }
      else { if (inUl) { html += "</ul>"; inUl = false; } html += `<p>${inline(line)}</p>`; }
    }
    if (inUl) html += "</ul>";
    return html || '<p class="muted">Nothing to preview yet.</p>';
  }

  async function blogRest(path, opts = {}) {
    const tok = await getToken();
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...opts,
      headers: {
        apikey: PUBLISHABLE_KEY,
        Authorization: `Bearer ${tok}`,
        "Content-Type": "application/json",
        ...(opts.headers || {})
      }
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (_) {}
    if (!res.ok) {
      const msg = (data && (data.message || data.hint || data.error)) || `HTTP ${res.status}`;
      throw new Error(msg);
    }
    return data;
  }

  async function loadBlogPosts() {
    if (!requireOnline("blogStatus")) return;
    setStatus("blogStatus", "Loading blog posts…");
    try {
      const statusFilter = ($("blogFilter")?.value || "").trim();
      const q = ($("blogSearch")?.value || "").trim().toLowerCase();
      let path = "admin_blog_posts?select=blog_post_id,slug,title,excerpt,content_markdown,language,category,tags,cover_image_url,seo_title,meta_description,canonical_url,status,author_name,published_at,updated_at&order=updated_at.desc&limit=100";
      if (statusFilter) path += `&status=eq.${encodeURIComponent(statusFilter)}`;
      const rows = await blogRest(path);
      blogRowsCache = Array.isArray(rows) ? rows : [];
      const filtered = q
        ? blogRowsCache.filter((r) => [r.title, r.slug, r.category, r.language, (r.tags || []).join(" ")].join(" ").toLowerCase().includes(q))
        : blogRowsCache;
      hideEl("blogStatus");
      renderBlogList(filtered);
    } catch (err) {
      setStatus("blogStatus", `Blog load failed: ${err.message || err}`, "err");
    }
  }

  function renderBlogList(rows) {
    const host = $("blogList");
    if (!host) return;
    if (!rows.length) {
      host.innerHTML = `<div class="muted" style="padding:14px 4px">No blog posts found. Tap <b>+ New Post</b> to write your first post.</div>`;
      return;
    }
    host.innerHTML = rows.map((r) => {
      const st = esc(r.status || "draft");
      const dt = r.updated_at ? new Date(r.updated_at).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "";
      const liveLink = r.status === "published" && r.slug
        ? `<a class="btn btn-outline btn-sm" href="https://www.myhealthmentor.in/blog/${encodeURIComponent(r.slug)}/" target="_blank" rel="noopener">View Live ↗</a>`
        : "";
      const tagsTxt = Array.isArray(r.tags) && r.tags.length ? r.tags.join(", ") : "";
      return `
        <div class="blog-item">
          <div class="blog-item-head">
            <div>
              <div style="font-weight:800;font-size:15px;color:#0f172a">${esc(r.title)}</div>
              <div class="muted" style="font-size:12px;margin-top:2px">/${esc(r.slug)} · ${esc((r.language || "en").toUpperCase())}${r.category ? " · " + esc(r.category) : ""}${dt ? " · " + dt : ""}</div>
              ${tagsTxt ? `<div class="muted" style="font-size:11.5px;margin-top:2px">Tags: ${esc(tagsTxt)}</div>` : ""}
            </div>
            <span class="blog-badge ${st}">${st}</span>
          </div>
          <div class="row-actions" style="margin-top:10px;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn btn-primary btn-sm" data-blog-edit="${esc(r.blog_post_id)}">Edit</button>
            ${liveLink}
            ${r.status !== "archived" ? `<button type="button" class="btn btn-outline btn-sm" data-blog-archive="${esc(r.blog_post_id)}">Archive</button>` : ""}
          </div>
        </div>
      `;
    }).join("");
    host.querySelectorAll("[data-blog-edit]").forEach((btn) => {
      btn.onclick = () => {
        const rec = blogRowsCache.find((x) => x.blog_post_id === btn.dataset.blogEdit);
        if (rec) openBlogEditor(rec);
      };
    });
    host.querySelectorAll("[data-blog-archive]").forEach((btn) => {
      btn.onclick = () => archiveBlogPost(btn.dataset.blogArchive);
    });
  }

  function openBlogEditor(rec = null) {
    const host = $("blogEditorHost");
    if (!host) return;
    const r = rec || {
      blog_post_id: "", title: "", slug: "", excerpt: "", content_markdown: "",
      language: "en", category: "WBHS Guide", tags: [], cover_image_url: "",
      seo_title: "", meta_description: "", canonical_url: "", author_name: "My Health Mentor", status: "draft"
    };
    const isEdit = !!r.blog_post_id;
    host.innerHTML = `
      <div class="blog-editor">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
          <h3 style="margin:0">${isEdit ? "Edit Blog Post" : "New Blog Post"}</h3>
          <button type="button" id="blogCancelBtn" class="btn btn-outline btn-sm">Cancel</button>
        </div>
        <div class="blog-grid-2">
          <div>
            <label>Title *</label>
            <input id="bTitle" value="${esc(r.title)}" maxlength="200" placeholder="e.g. WBHS Cashless Limit ₹5 Lakh Explained" />
          </div>
          <div>
            <label>Slug * (auto-generated if blank)</label>
            <input id="bSlug" value="${esc(r.slug)}" maxlength="180" placeholder="wbhs-cashless-limit-5-lakh" />
          </div>
        </div>
        <div class="blog-grid-2">
          <div>
            <label>Language</label>
            <select id="bLang">
              <option value="en"${r.language === "en" ? " selected" : ""}>English (en)</option>
              <option value="bn"${r.language === "bn" ? " selected" : ""}>বাংলা (bn)</option>
              <option value="both"${r.language === "both" ? " selected" : ""}>Bilingual (both)</option>
            </select>
          </div>
          <div>
            <label>Status</label>
            <select id="bStatus">
              <option value="draft"${r.status === "draft" ? " selected" : ""}>draft</option>
              <option value="review"${r.status === "review" ? " selected" : ""}>review</option>
              <option value="published"${r.status === "published" ? " selected" : ""}>published</option>
              <option value="archived"${r.status === "archived" ? " selected" : ""}>archived</option>
            </select>
          </div>
        </div>
        <div class="blog-grid-2">
          <div>
            <label>Category</label>
            <input id="bCategory" value="${esc(r.category || "")}" placeholder="WBHS Guide / Claims / Orders" />
          </div>
          <div>
            <label>Tags (comma separated)</label>
            <input id="bTags" value="${esc(Array.isArray(r.tags) ? r.tags.join(", ") : "")}" placeholder="wbhs, cashless, 81-f" />
          </div>
        </div>
        <div class="blog-grid-2">
          <div>
            <label>Author Name</label>
            <input id="bAuthor" value="${esc(r.author_name || "My Health Mentor")}" />
          </div>
          <div>
            <label>Cover Image URL (optional)</label>
            <input id="bCover" value="${esc(r.cover_image_url || "")}" placeholder="https://..." />
          </div>
        </div>
        <label>Excerpt (short summary shown on listing card)</label>
        <textarea id="bExcerpt" rows="2" maxlength="400" placeholder="1–2 crisp sentences summarizing this article…">${esc(r.excerpt || "")}</textarea>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px">
          <label style="margin:0">Content (Markdown) *</label>
          <button type="button" id="bPreviewBtn" class="btn btn-outline btn-sm">Toggle Preview</button>
        </div>
        <textarea id="bContent" rows="9" placeholder="## Heading
Write your article in Markdown…">${esc(r.content_markdown || "")}</textarea>
        <div id="bPreviewBox" class="blog-preview hidden"></div>
        <div class="blog-grid-2">
          <div>
            <label>SEO Title (optional, ~60 chars)</label>
            <input id="bSeoTitle" value="${esc(r.seo_title || "")}" maxlength="120" />
          </div>
          <div>
            <label>Canonical URL (optional)</label>
            <input id="bCanonical" value="${esc(r.canonical_url || "")}" placeholder="https://www.myhealthmentor.in/blog/your-slug/" />
          </div>
        </div>
        <label>Meta Description (optional, ~155 chars)</label>
        <textarea id="bMetaDesc" rows="2" maxlength="240">${esc(r.meta_description || "")}</textarea>
        <div class="row-actions" style="margin-top:12px;gap:8px;flex-wrap:wrap">
          <button type="button" id="blogSaveBtn" class="btn btn-primary">${isEdit ? "Save Changes" : "Create Post"}</button>
          <button type="button" id="blogCancelBtn2" class="btn btn-outline">Close</button>
        </div>
      </div>
    `;
    $("bTitle").addEventListener("input", () => {
      if (!isEdit && !$("bSlug").dataset.touched) $("bSlug").value = slugifyBlog($("bTitle").value);
    });
    $("bSlug").addEventListener("input", () => { $("bSlug").dataset.touched = "1"; });
    $("bPreviewBtn").onclick = () => {
      const box = $("bPreviewBox");
      box.classList.toggle("hidden");
      if (!box.classList.contains("hidden")) box.innerHTML = renderBlogMarkdownPreview($("bContent").value);
    };
    const close = () => { host.innerHTML = ""; };
    $("blogCancelBtn").onclick = $("blogCancelBtn2").onclick = close;
    $("blogSaveBtn").onclick = async () => {
      if (!requireOnline("blogStatus")) return;
      const title = $("bTitle").value.trim();
      const slug = slugifyBlog($("bSlug").value || title);
      const content = $("bContent").value.trim();
      if (!title || !slug || !content) {
        setStatus("blogStatus", "Title, valid slug, and Markdown content are required.", "err");
        return;
      }
      const status = $("bStatus").value;
      const tags = $("bTags").value.split(",").map((t) => t.trim()).filter(Boolean);
      const { data: sessionData } = await sb.auth.getSession();
      const uid = sessionData?.session?.user?.id || null;
      const nowIso = new Date().toISOString();
      const payload = {
        title,
        slug,
        excerpt: $("bExcerpt").value.trim() || null,
        content_markdown: content,
        language: $("bLang").value,
        category: $("bCategory").value.trim() || null,
        tags,
        cover_image_url: $("bCover").value.trim() || null,
        seo_title: $("bSeoTitle").value.trim() || null,
        meta_description: $("bMetaDesc").value.trim() || null,
        canonical_url: $("bCanonical").value.trim() || `https://www.myhealthmentor.in/blog/${encodeURIComponent(slug)}/`,
        author_name: $("bAuthor").value.trim() || "My Health Mentor",
        status,
        updated_by: uid,
        updated_at: nowIso
      };
      if (status === "published") {
        payload.published_at = r.published_at || nowIso;
      }
      if (!isEdit) payload.created_by = uid;
      try {
        setStatus("blogStatus", isEdit ? "Saving blog post…" : "Creating blog post…");
        if (isEdit) {
          await blogRest(`admin_blog_posts?blog_post_id=eq.${encodeURIComponent(r.blog_post_id)}`, {
            method: "PATCH",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(payload)
          });
        } else {
          await blogRest("admin_blog_posts", {
            method: "POST",
            headers: { Prefer: "return=representation" },
            body: JSON.stringify(payload)
          });
        }
        host.innerHTML = "";
        setStatus("blogStatus", `Saved "${title}" (${status}).`, "ok");
        await loadBlogPosts();
      } catch (err) {
        setStatus("blogStatus", `Save failed: ${err.message || err}`, "err");
      }
    };
    host.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function archiveBlogPost(id) {
    if (!id || !requireOnline("blogStatus")) return;
    if (!confirm("Archive this blog post? (It will be hidden from the public /blog/ page.)")) return;
    try {
      setStatus("blogStatus", "Archiving post…");
      await blogRest(`admin_blog_posts?blog_post_id=eq.${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "archived", updated_at: new Date().toISOString() })
      });
      setStatus("blogStatus", "Post archived.", "ok");
      await loadBlogPosts();
    } catch (err) {
      setStatus("blogStatus", `Archive failed: ${err.message || err}`, "err");
    }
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
      el.addEventListener("click", () => {
        currentDirTab = el.dataset.dirTab;
        dirOffset = 0;
        $("dirEditorHost").innerHTML = "";
        syncDirTabs();
        loadDirectory();
      });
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
    $("circSearchBtn").onclick = () => { circOffset = 0; $("circDetailHost").innerHTML = ""; loadCirculars(); };
    $("circSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") { circOffset = 0; $("circDetailHost").innerHTML = ""; loadCirculars(); } });
    $("circList").addEventListener("click", (e) => {
      const trigger = e.target.closest("[data-order-view]");
      if (trigger) window.__opsViewOrder(trigger.dataset.orderView);
    });

    $("dirSearchBtn").onclick = () => { dirOffset = 0; loadDirectory(); };
    $("dirFilter").onchange = () => { dirOffset = 0; loadDirectory(); };
    $("dirPrevBtn").onclick = () => { dirOffset = Math.max(0, dirOffset - PAGE_SIZE); loadDirectory(); };
    $("dirNextBtn").onclick = () => { dirOffset += PAGE_SIZE; loadDirectory(); };
    $("dirNewBtn").onclick = () => openCatalogEditor("dirEditorHost", currentDirTab, null, (msg) => { setStatus("dirStatus", msg, "ok"); loadDirectory(); });

    $("kbSearchBtn").onclick = () => { kbOffset = 0; loadKnowledge(); };
    $("kbPrevBtn").onclick = () => { kbOffset = Math.max(0, kbOffset - PAGE_SIZE); loadKnowledge(); };
    $("kbNextBtn").onclick = () => { kbOffset += PAGE_SIZE; loadKnowledge(); };
    $("kbNewBtn").onclick = () => openCatalogEditor("kbEditorHost", "knowledge", null, (msg) => { setStatus("kbStatus", msg, "ok"); loadKnowledge(); });

    $("formsSearchBtn").onclick = loadForms;
    $("blogSearchBtn").onclick = loadBlogPosts;
    $("blogFilter").onchange = loadBlogPosts;
    $("blogSearch").addEventListener("keydown", (e) => { if (e.key === "Enter") loadBlogPosts(); });
    $("blogNewBtn").onclick = () => openBlogEditor(null);
    $("formsNewBtn").onclick = () => openCatalogEditor("formsEditorHost", "forms", null, (msg) => { setStatus("formsStatus", msg, "ok"); loadForms(); });

    $("btnPublishNotice").onclick = handlePublishNotice;
    $("btnTestAty").onclick = handleTestAty;

    document.querySelectorAll("[data-csv-export]").forEach((btn) => {
      btn.addEventListener("click", () => handleCsvExport(btn.dataset.csvExport));
    });
    $("csvImpFile").addEventListener("change", () => {
      const f = $("csvImpFile").files?.[0];
      if (!f) return;
      $("csvImpFileLabel").textContent = `${f.name} (${(f.size / 1024).toFixed(1)} KB)`;
      const r = new FileReader();
      r.onload = () => { $("csvImpText").value = String(r.result || ""); invalidateCsvCommit(); };
      r.readAsText(f);
    });
    $("csvImpRes").onchange = invalidateCsvCommit;
    $("csvImpText").oninput = invalidateCsvCommit;
    $("btnCsvValidate").onclick = handleCsvValidate;
    $("btnCsvCommit").onclick = handleCsvCommit;

    $("btnLoadLogs").onclick = async () => {
      setStatus("advStatus", "Loading activity logs…");
      try {
        const j = await opsPost({ action: "list_activity_logs", limit: 25, offset: 0 });
        hideEl("advStatus");
        $("advOut").innerHTML = `<pre class="ocr-box">${esc(JSON.stringify(j, null, 2))}</pre>`;
      } catch (err) { setStatus("advStatus", `Activity Logs error: ${err.message || err}`, "err"); }
    };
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
