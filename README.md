# WBHS Care Admin PWA (v1)

Independent, mobile-first Progressive Web App for `https://admin.myhealthmentor.in`.

## Deployment (Cloudflare Pages)
1. Push this folder to a **separate** GitHub repository (e.g., `wbhs-care-admin`).
2. Create a new **Cloudflare Pages** project (no build command required, output directory `/`).
3. Add custom domain: **`admin.myhealthmentor.in`**.
4. In **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**, add:
   - `https://admin.myhealthmentor.in/`
   - `https://admin.myhealthmentor.in/**`

## Security Guarantees
- Zero `service_role` key in frontend.
- Strict `app_metadata.role === "admin"` gate on login + server-side Edge Function JWT/RLS checks.
- Service Worker (`sw.js`) caches **only** the static app shell — never Supabase API responses, auth tokens, or admin PDFs.
- Offline mode honestly pauses uploads/publishing and never claims false success.

## Phase Status
- **Phase 1 (Complete):** Independent login, role gate, mobile-first PWA shell, manifest, safe SW, dashboard, summary counts.
- **Phase 2 (Complete):** Simplified 4-step Circular Upload (`admin-publish-order`: `stage` → `verify` → `approve_and_publish`) with **no manual Document UUID, Storage Path, or Snapshot JSON**. Live Circular library & Bell Notice publishing (`wbhs_updates`).
- **Phase 3 (Next — Backend Contract Verification Needed):** Hospital / Doctor / Department full CRUD & User Corrections Approve/Reject wired via `wbhs-admin-api`.
- **Phase 4 (Next):** Knowledge Base editor, Forms PDF manager, CSV Import/Export, Activity Logs, Analytics & OCR Page Workspace.


## Orders workspace v14
- Order cards open a complete metadata view using the existing `admin-ops-v2` `get_order` action.
- OCR Pages / Edit opens the existing page editor and publish workflow.
- Added 25-record paging and Enter-to-search.
- All existing admin modules, authentication and Supabase endpoints are retained.
