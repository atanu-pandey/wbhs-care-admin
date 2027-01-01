/* id="wbhs-v113-script" */

(function(){
  window.__WBHS_BUILD__ = "v190";
  try{ console.log("[WBHS Care] Build:", window.__WBHS_BUILD__); }catch(e){}

  function showAuthToast(msg, isErr){
    const t = document.getElementById("wbhsAuthToast");
    const tx = document.getElementById("wbhsAuthToastTxt");
    if(!t || !tx) return;
    t.style.background = isErr ? "#b91c1c" : "#059669";
    tx.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._tm);
    t._tm = setTimeout(()=>t.classList.remove("show"), 3200);
  }

  // Google-style initial letter fallback when no profile photo is set
  function syncInitialAvatar(){
    const img = document.getElementById("wbhsProfAvatarImg");
    const fb = document.getElementById("wbhsProfAvatarFallback");
    const nameEl = document.getElementById("wbhsProfNameText") || document.querySelector(".wbhs-prof-name");
    const emailEl = document.getElementById("wbhsProfEmailText");
    if(!fb) return;
    const hasPhoto = img && !img.hidden && img.getAttribute("src") && img.getAttribute("src").trim().length > 0;
    if(hasPhoto){ fb.classList.remove("wbhs-initial-mode"); return; }
    const nm = ((nameEl && nameEl.textContent) || (emailEl && emailEl.textContent) || "").trim();
    const letter = nm ? nm.charAt(0).toUpperCase() : "";
    if(/^[A-Z0-9]$/.test(letter)){
      fb.classList.add("wbhs-initial-mode");
      fb.textContent = letter;
    }else{
      fb.classList.remove("wbhs-initial-mode");
      if(!fb.querySelector("i")) fb.innerHTML = '<i class="fa-solid fa-user"></i>';
    }
  }

  // Intercept avatar/camera click -> open clean in-app Photo Action Sheet
  window.wbhsOpenPhotoSheet = function(){
    const m = document.getElementById("wbhsPhotoSheetModal");
    const img = document.getElementById("wbhsProfAvatarImg");
    const rmBtn = document.getElementById("wbhsPhotoSheetRmBtn");
    const main = document.getElementById("wbhsPhotoSheetMain");
    const conf = document.getElementById("wbhsPhotoSheetConfirm");
    if(!m) return;
    if(m.parentNode !== document.body) document.body.appendChild(m);
    const hasPhoto = img && !img.hidden && img.getAttribute("src") && img.getAttribute("src").trim().length > 0;
    if(rmBtn) rmBtn.style.display = hasPhoto ? "flex" : "none";
    if(main) main.style.display = "";
    if(conf) conf.style.display = "none";
    m.classList.add("open");
  };
  window.wbhsPhotoSheetUpload = function(){
    window.wbhsCloseModal && window.wbhsCloseModal("wbhsPhotoSheetModal");
    const inp = document.getElementById("wbhsProfPhotoInput");
    if(inp) inp.click();
  };
  window.wbhsPhotoSheetConfirmRemove = function(){
    const main = document.getElementById("wbhsPhotoSheetMain");
    const conf = document.getElementById("wbhsPhotoSheetConfirm");
    if(main) main.style.display = "none";
    if(conf) conf.style.display = "";
  };
  window.wbhsPhotoSheetBack = function(){
    const main = document.getElementById("wbhsPhotoSheetMain");
    const conf = document.getElementById("wbhsPhotoSheetConfirm");
    if(main) main.style.display = "";
    if(conf) conf.style.display = "none";
  };
  window.wbhsPhotoSheetContinueWithout = function(){
    const img = document.getElementById("wbhsProfAvatarImg");
    const hasPhoto = img && !img.hidden && img.getAttribute("src") && img.getAttribute("src").trim().length > 0;
    if(hasPhoto){ window.wbhsDoRemovePhotoNoConfirm(); }
    else{ window.wbhsCloseModal && window.wbhsCloseModal("wbhsPhotoSheetModal"); }
  };
  window.wbhsDoRemovePhotoNoConfirm = async function(){
    window.wbhsCloseModal && window.wbhsCloseModal("wbhsPhotoSheetModal");
    const img = document.getElementById("wbhsProfAvatarImg");
    const fb = document.getElementById("wbhsProfAvatarFallback");
    if(img){ img.removeAttribute("src"); img.hidden = true; }
    if(fb){ fb.hidden = false; fb.style.display = ""; }
    syncInitialAvatar();
    try{
      if(window.atySupabase && window.atySupabase.auth){
        const { data } = await window.atySupabase.auth.getSession();
        const uid = data?.session?.user?.id;
        const tok = data?.session?.access_token;
        if(uid && tok){
          await fetch("https://hvlrclvfqyvsksurnnur.supabase.co/rest/v1/wbhs_user_profiles?id=eq." + encodeURIComponent(uid), {
            method: "PATCH",
            headers: {
              "apikey": "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh",
              "Authorization": "Bearer " + tok,
              "Content-Type": "application/json",
              "Prefer": "return=minimal"
            },
            body: JSON.stringify({ avatar_url: null })
          }).catch(()=>{});
        }
      }
      showAuthToast("Profile photo removed.");
    }catch(e){}
  };

  window.addEventListener("load", function(){
    // Make avatar wrap open our Photo Sheet instead of immediately opening OS file picker
    const wrap = document.querySelector(".wbhs-prof-avatar-wrap");
    if(wrap){
      wrap.addEventListener("click", function(ev){
        if(ev.target && ev.target.id === "wbhsProfPhotoInput") return;
        ev.preventDefault();
        ev.stopPropagation();
        window.wbhsOpenPhotoSheet();
      }, true);
    }
    const img = document.getElementById("wbhsProfAvatarImg");
    if(img){
      new MutationObserver(syncInitialAvatar).observe(img, { attributes: true, attributeFilter: ["src", "hidden"] });
    }
    setTimeout(syncInitialAvatar, 900);
    setTimeout(syncInitialAvatar, 2200);

    // Login UX: Enter key submits cleanly + friendly success toast + clear wrong-credential warning
    const form = document.getElementById("wbhsAuthForm");
    if(form){
      form.addEventListener("keydown", function(ev){
        if(ev.key === "Enter" && ev.target && (ev.target.tagName === "INPUT")){
          ev.preventDefault();
          const btn = form.querySelector("button[type='submit']");
          if(btn) btn.click();
        }
      });
    }
    // Mark explicit user-initiated sign-in so background token refresh/tab focus never shows "Welcome back"
    document.addEventListener("submit", function(ev){
      const f = ev.target;
      if(f && (f.id === "wbhsProfInlineLoginForm" || f.id === "wbhsAuthForm" || (f.closest && f.closest("#wbhsAuthModal")))){
        window.__wbhsManualSignInAt = Date.now();
      }
    }, true);
    if(window.atySupabase && window.atySupabase.auth && typeof window.atySupabase.auth.onAuthStateChange === "function"){
      let prevUid = null;
      window.atySupabase.auth.onAuthStateChange(function(event, session){
        const uid = session?.user?.id || null;
        if(event === "SIGNED_IN" && uid && uid !== prevUid && !session?.user?.is_anonymous){
          prevUid = uid;
          const isManual = window.__wbhsManualSignInAt && (Date.now() - window.__wbhsManualSignInAt) < 15000;
          if(isManual){
            window.__wbhsManualSignInAt = 0;
            showAuthToast("Signed in successfully! Welcome back.");
          }
          setTimeout(syncInitialAvatar, 600);
        }else if(event === "SIGNED_OUT"){
          prevUid = null;
          window.__wbhsManualSignInAt = 0;
        }
      });
    }
    // Enhance raw auth error messages into clearer warnings
    const errBox = document.getElementById("wbhsAuthMsg") || document.getElementById("authErr");
    if(errBox){
      new MutationObserver(function(){
        const txt = (errBox.textContent || "").trim();
        if(/invalid login credentials/i.test(txt)){
          errBox.textContent = "Incorrect email or password. Please enter the correct credentials and try again.";
        }
      }).observe(errBox, { childList: true, characterData: true, subtree: true });
    }
  });
})();

;
/* id="wbhs-v131-quota-and-download-guard" */
!function(){"use strict";
const GUEST_LIMIT=5,USER_TOTAL_LIMIT=15,GUEST_KEY="wbhs_aty_guest_daily_v1",USER_KEY_PREFIX="wbhs_aty_user_daily_v1_";
function today(){const d=new Date;return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
function readDaily(k){try{const v=JSON.parse(localStorage.getItem(k)||"{}");return v&&v.date===today()?Math.max(0,Number(v.count||0)):0}catch(_){return 0}}
function writeDaily(k,c){try{localStorage.setItem(k,JSON.stringify({date:today(),count:Math.max(0,Number(c||0))}))}catch(_){}}
function getUid(){const s=window.__atyLastSession;return s&&s.user&&!s.user.is_anonymous&&s.user.id?String(s.user.id):""}
function isLoggedIn(){return"function"==typeof window.wbhsIsLoggedInUser?window.wbhsIsLoggedInUser():Boolean(getUid())}

window.wbhsGetAtyQuotaState=function(){
  const logged=isLoggedIn(),guestUsed=readDaily(GUEST_KEY);
  if(!logged){
    const used=guestUsed,left=Math.max(0,GUEST_LIMIT-used);
    return{logged:!1,limit:GUEST_LIMIT,used:used,left:left};
  }
  const uid=getUid(),userKey=USER_KEY_PREFIX+(uid||"member"),userUsed=readDaily(userKey);
  const used=Math.min(GUEST_LIMIT,guestUsed)+userUsed,left=Math.max(0,USER_TOTAL_LIMIT-used);
  return{logged:!0,limit:USER_TOTAL_LIMIT,used:used,left:left,userKey:userKey,userUsed:userUsed};
};

window.wbhsRecordAtyChatUsed=function(){
  const st=window.wbhsGetAtyQuotaState();
  if(!st.logged){writeDaily(GUEST_KEY,st.used+1)}
  else{writeDaily(st.userKey,st.userUsed+1)}
  window.wbhsUpdateAtyQuotaUI();
};

window.wbhsUpdateAtyQuotaUI=function(){
  const pill=document.getElementById("wbhsGrQuotaPill");
  if(!pill)return;
  const st=window.wbhsGetAtyQuotaState();
  pill.classList.toggle("is-empty",st.left===0);
  pill.classList.toggle("is-low",st.left>0&&st.left<=(st.logged?2:1));
  if(!st.logged){
    pill.textContent=st.left>0?(st.left+"/"+st.limit+" free left · +10 with Sign In"):"0/"+st.limit+" free left · Sign In";
    pill.title="Sign in for +10 more Aty chats today (15 total/day).";
  }else{
    pill.textContent=st.left+"/"+st.limit+" left today";
    pill.title="Daily Ask Aty quota: "+st.used+" of "+st.limit+" used today.";
  }
};

window.wbhsRequireSignInForOrder=function(){
  if(isLoggedIn())return!0;
  "function"==typeof window.wbhsShowToast&&window.wbhsShowToast("Please sign in to download official WBHS Government Order PDFs.");
  "function"==typeof window.wbhsOpenAuthModal&&window.wbhsOpenAuthModal("signin","Sign in or create a free account to download official WBHS Government Order PDFs.");
  return!1;
};

function installQuotaWrapper(){
  const orig=window.wbhsGrSend;
  if("function"!=typeof orig||orig.__wbhsV131Wrapped)return;
  const wrapped=async function(){
    const inp=document.getElementById("wbhsGrInput"),txt=(inp?inp.value:"").trim();
    if(txt.length<2)return orig.apply(this,arguments);
    const st=window.wbhsGetAtyQuotaState();
    if(st.left<=0){
      if(!st.logged){
        "function"==typeof window.wbhsOpenAuthModal&&window.wbhsOpenAuthModal("signin","You've used all 5 free daily Aty chats. Sign in or create a free account to unlock 10 more today (15 total/day)!");
      }else{
        "function"==typeof window.wbhsShowToast&&window.wbhsShowToast("Daily limit reached (15/15 chats used today). Please come back tomorrow.");
      }
      window.wbhsUpdateAtyQuotaUI();
      return;
    }
    const res=await orig.apply(this,arguments);
    window.wbhsRecordAtyChatUsed();
    return res;
  };
  wrapped.__wbhsV131Wrapped=!0;
  window.wbhsGrSend=wrapped;
}

window.wbhsGetGuestDailyCount=function(){return 0};
window.wbhsIncrementGuestDailyCount=function(){return 0};

const origOpen=window.wbhsOpenAtyDrawer;
if("function"==typeof origOpen){
  window.wbhsOpenAtyDrawer=function(){const r=origOpen.apply(this,arguments);setTimeout(window.wbhsUpdateAtyQuotaUI,30);return r};
}
const origRefresh=window.wbhsRefreshProfileView;
if("function"==typeof origRefresh){
  window.wbhsRefreshProfileView=function(){const r=origRefresh.apply(this,arguments);window.wbhsUpdateAtyQuotaUI();return r};
}
document.addEventListener("DOMContentLoaded",function(){setTimeout(function(){installQuotaWrapper();window.wbhsUpdateAtyQuotaUI()},50)});
if("loading"!==document.readyState){setTimeout(function(){installQuotaWrapper();window.wbhsUpdateAtyQuotaUI()},50)}
}();
;
/* id="wbhs-v132-clean-url-router" */
!function(){"use strict";
const ROUTE_MAP={"home": "/", "hospitals": "/wbhs-hospitals/", "doctors": "/wbhs-doctors/", "departments": "/wbhs-departments/", "rates": "/wbhs-rates/", "orders": "/wbhs-orders/", "forms": "/wbhs-forms/", "inadmissible": "/wbhs-inadmissible/", "faq": "/wbhs-faq/", "support": "/wbhs-support/", "about": "/wbhs-about/", "contact": "/wbhs-contact/", "profile": "/wbhs-profile/", "aty": "/wbhs-ask-aty/", "claimassistant": "/wbhs-claim-assistant/", "hooddo": "/wbhs-hoo-ddo/"};
const TITLE_MAP={"home": "WBHS Care — My Health Mentor | Hospitals, Doctors, 70-F Rates & Ask Aty", "hospitals": "WBHS Hospitals — Empanelled Cashless Hospital Directory | My Health Mentor", "doctors": "WBHS Doctors — Specialist Directory & OPD Timings | My Health Mentor", "departments": "WBHS Departments — Medical Specialities Directory | My Health Mentor", "rates": "WBHS Rates — 70-F Package Rates & Claim Estimator | My Health Mentor", "orders": "WBHS Orders — Verified Government Orders & Circulars | My Health Mentor", "forms": "WBHS Forms — Claim Forms, Annexures & Form Finder | My Health Mentor", "inadmissible": "WBHS Inadmissible Items — Non-Payable List | My Health Mentor", "faq": "WBHS FAQ — Cashless, OPD & Reimbursement Guide | My Health Mentor", "support": "WBHS Support — Helplines & Official Links | My Health Mentor", "about": "WBHS About — My Health Mentor Initiative", "contact": "WBHS Contact — My Health Mentor", "profile": "WBHS Profile — My Account & Saved Items | My Health Mentor", "aty": "WBHS Ask Aty — AI Assistant for Verified WBHS Rules | My Health Mentor", "claimassistant": "WBHS Claim Assistant — Employee & Clerical Guide | My Health Mentor", "hooddo": "HOO / DDO Lookup — WBHS Office Directory | My Health Mentor"};
const SLUG_MAP={"wbhs-hospitals": "hospitals", "wbhs-doctors": "doctors", "wbhs-departments": "departments", "wbhs-rates": "rates", "wbhs-orders": "orders", "wbhs-forms": "forms", "wbhs-inadmissible": "inadmissible", "wbhs-faq": "faq", "wbhs-support": "support", "wbhs-about": "about", "wbhs-contact": "contact", "wbhs-profile": "profile", "wbhs-ask-aty": "aty", "wbhs-claim-assistant": "claimassistant", "wbhs-hoo-ddo": "hooddo"};
window.wbhsPageToPath=function(p){
  const k=String(p||"home").toLowerCase();
  return ROUTE_MAP[k]||"/";
};
window.wbhsPathToPage=function(pathname){
  const s=String(pathname||"").replace(/^\/+|\/+$/g,"").toLowerCase();
  if(!s)return"home";
  if(SLUG_MAP[s])return SLUG_MAP[s];
  const alt=s.replace(/^wbhs-/,"");
  if(ROUTE_MAP[alt])return alt;
  return"home";
};
function syncTitleAndCanonical(p){
  const k=String(p||"home").toLowerCase();
  if(TITLE_MAP[k])document.title=TITLE_MAP[k];
  const canon=document.querySelector('link[rel="canonical"]');
  if(canon)canon.href="https://www.myhealthmentor.in"+window.wbhsPageToPath(k);
}
const origActivate=window.activatePage;
if("function"==typeof origActivate){
  window.activatePage=function(p){
    const r=origActivate.apply(this,arguments);
    syncTitleAndCanonical(p);
    return r;
  };
}
const origOpenAty=window.wbhsOpenAtyDrawer;
if("function"==typeof origOpenAty){
  window.wbhsOpenAtyDrawer=function(){
    const r=origOpenAty.apply(this,arguments);
    if(!/access_token=|refresh_token=|error=/i.test(location.hash||"")){
      try{if(location.pathname!=="/wbhs-ask-aty/")history.pushState({page:"aty",wbhsAty:!0},"","/wbhs-ask-aty/")}catch(_){}
      syncTitleAndCanonical("aty");
    }
    return r;
  };
}
function bootRoute(){
  if(/access_token=|refresh_token=|error=|type=recovery/i.test(location.hash||""))return;
  const target=window.__WBHS_INITIAL_ROUTE__||window.wbhsPathToPage(location.pathname);
  if(target==="aty"){
    syncTitleAndCanonical("aty");
    setTimeout(function(){if("function"==typeof window.wbhsOpenAtyDrawer)window.wbhsOpenAtyDrawer()},180);
    return;
  }
  if(target&&target!=="home"){
    syncTitleAndCanonical(target);
    try{history.replaceState({page:target},"",window.wbhsPageToPath(target))}catch(_){}
    if("function"==typeof window.activatePage){
      window.activatePage(target);
    }else{
      setTimeout(function(){if("function"==typeof window.activatePage)window.activatePage(target)},120);
    }
  }else{
    syncTitleAndCanonical("home");
  }
}
window.addEventListener("popstate",function(ev){
  const p=(ev.state&&ev.state.page)||window.wbhsPathToPage(location.pathname);
  syncTitleAndCanonical(p);
  if(p!=="aty"&&"function"==typeof window.activatePage)window.activatePage(p);
});
if("loading"===document.readyState)document.addEventListener("DOMContentLoaded",function(){setTimeout(bootRoute,40)});
else setTimeout(bootRoute,40);
}();
;
/* id="wbhs-v133-go-readmore-fix" */
!function(){"use strict";
const SB_URL="https://hvlrclvfqyvsksurnnur.supabase.co";
const SB_KEY="sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh";

function normalizeDetail(raw){
  if(!raw||typeof raw!=="object")return null;
  const s=raw.summaries||raw.summary||{};
  const out={...raw};
  out.detailed_summary_en=raw.detailed_summary_en||raw.detailed_summary||s.detailed_en||s.detailed_summary_en||"";
  out.detailed_summary_bn=raw.detailed_summary_bn||s.detailed_bn||s.detailed_summary_bn||"";
  out.key_provisions_en=raw.key_provisions_en||raw.key_provisions||raw.key_takeaways_en||raw.key_takeaways||s.key_provisions_en||s.key_takeaways_en||"";
  out.key_provisions_bn=raw.key_provisions_bn||raw.key_takeaways_bn||s.key_provisions_bn||s.key_takeaways_bn||"";
  if(Array.isArray(out.key_provisions_en))out.key_provisions_en=out.key_provisions_en.join("\n");
  if(Array.isArray(out.key_provisions_bn))out.key_provisions_bn=out.key_provisions_bn.join("\n");
  return out;
}

const origFetch=window.wbhsFetchOrderDetail;
window.wbhsFetchOrderDetail=async function(sid){
  const key=String(sid||"").trim();
  if(!key)return null;
  const cache=window.__wbhsOrderDetailCache=window.__wbhsOrderDetailCache||{};
  if(cache[key]&&(cache[key].detailed_summary_en||cache[key].detailed_summary_bn||cache[key].key_provisions_en||cache[key].key_provisions_bn)){
    return cache[key];
  }
  let det=null;
  if("function"==typeof origFetch){
    try{det=normalizeDetail(await origFetch(key))}catch(_){}
  }
  const hasRich=d=>Boolean(d&&(d.detailed_summary_en||d.detailed_summary_bn||d.key_provisions_en||d.key_provisions_bn));
  if(!hasRich(det)){
    // Fallback: read directly from documents.order_summaries by source_id
    try{
      const r=await fetch(`${SB_URL}/rest/v1/order_summaries?select=*&source_id=eq.${encodeURIComponent(key)}&limit=1`,{
        headers:{apikey:SB_KEY,"Accept-Profile":"documents",Accept:"application/json"}
      });
      if(r.ok){
        const rows=await r.json().catch(()=>[]);
        if(Array.isArray(rows)&&rows[0]){
          const extra=normalizeDetail(rows[0]);
          det=det?{...det,...extra}:extra;
        }
      }
    }catch(_){}
  }
  if(!hasRich(det)){
    // Secondary fallback: try summary_en/bn or documents.order_clauses
    try{
      const r2=await fetch(`${SB_URL}/rest/v1/order_clauses?select=clause_number,clause_title,clause_text,summary_en,summary_bn&source_id=eq.${encodeURIComponent(key)}&order=clause_number.asc&limit=20`,{
        headers:{apikey:SB_KEY,"Accept-Profile":"documents",Accept:"application/json"}
      });
      if(r2.ok){
        const cls=await r2.json().catch(()=>[]);
        if(Array.isArray(cls)&&cls.length){
          const enLines=cls.map(c=>[c.clause_number,c.clause_title,c.summary_en||c.clause_text].filter(Boolean).join(": ")).filter(Boolean);
          const bnLines=cls.map(c=>[c.clause_number,c.clause_title,c.summary_bn||c.summary_en||c.clause_text].filter(Boolean).join(": ")).filter(Boolean);
          det=det||{source_id:key};
          if(!det.key_provisions_en&&enLines.length)det.key_provisions_en=enLines.join("\n");
          if(!det.key_provisions_bn&&bnLines.length)det.key_provisions_bn=bnLines.join("\n");
        }
      }
    }catch(_){}
  }
  if(det){cache[key]=det;return det}
  return null;
};

// Always ensure Read More button is visible on WBHS GO cards and shows loading/fallback gracefully
document.addEventListener("click",async function(ev){
  const btn=ev.target&&ev.target.closest?ev.target.closest("#wbhsFullReadMoreBtn"):null;
  if(!btn)return;
  const modal=document.getElementById("wbhsInshortsFullModal");
  const wrap=modal?modal.querySelector("#wbhsFullMoreWrap"):null;
  if(!wrap)return;
  // Wait briefly if existing click handler already opened it
  setTimeout(async function(){
    const detWrap=modal.querySelector("#wbhsFullDetWrap"),detEl=modal.querySelector("#wbhsFullDetText");
    const kpWrap=modal.querySelector("#wbhsFullKpWrap"),kpEl=modal.querySelector("#wbhsFullKpText");
    const hasContent=(detEl&&detEl.textContent.trim())||(kpEl&&kpEl.textContent.trim());
    if(!wrap.hidden&&!hasContent){
      let note=wrap.querySelector(".wbhs-det-empty-note");
      if(!note){
        note=document.createElement("div");
        note.className="wbhs-det-empty-note";
        wrap.prepend(note);
      }
      note.innerHTML='<i class="fa-solid fa-spinner fa-spin"></i> Loading detailed summary &amp; key takeaways…';
      const sid=modal.dataset.curSid||"";
      if(sid&&"function"==typeof window.wbhsFetchOrderDetail){
        const det=await window.wbhsFetchOrderDetail(sid);
        if(det){
          const esc=v=>String(v||"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
          const dTxt=det.detailed_summary_en||det.detailed_summary_bn||"";
          const kTxt=det.key_provisions_en||det.key_provisions_bn||"";
          if(dTxt&&detWrap&&detEl){
            detEl.innerHTML="function"==typeof window.wbhsRenderSummaryHtml?window.wbhsRenderSummaryHtml(dTxt,esc):esc(dTxt);
            detWrap.hidden=false;
          }
          if(kTxt&&kpWrap&&kpEl){
            kpEl.innerHTML="function"==typeof window.wbhsRenderKpHtml?window.wbhsRenderKpHtml(kTxt,esc):esc(kTxt);
            kpWrap.hidden=false;
          }
          if(dTxt||kTxt){note.remove();return}
        }
      }
      note.textContent="Detailed breakdown is not yet available for this order. You can open or download the official PDF below.";
    }
  },80);
},true);
}();
;
/* id="wbhs-v135-google-only-controller" */

(function(){
  "use strict";
  const DEPTS = [
    "Public Works Department (PWD)","Finance Department","Health & Family Welfare Department",
    "Home & Hill Affairs Department","School Education Department","Higher Education Department",
    "Technical Education, Training & Skill Development","Irrigation & Waterways Department",
    "Agriculture Department","Panchayat & Rural Development Department",
    "Urban Development & Municipal Affairs","Land & Land Reforms and Refugee Relief",
    "Transport Department","Power Department","Public Health Engineering (PHE) Department",
    "Police / West Bengal Police","Judicial Department","Forest Department","Fisheries Department",
    "Labour Department","Food & Supplies Department",
    "Women & Child Development and Social Welfare","Information & Cultural Affairs Department",
    "Animal Resources Development Department","Micro, Small & Medium Enterprises (MSME)",
    "Tourism Department","Other WB Govt Department"
  ];
  const ACCOM_GOVT = ["Not Sure","General","Double Occupancy Large Cabin","Single Occupancy / Cabin"];
  const ACCOM_TMC = ["Not Sure","General","Semi-Private","Private"];
  const ACCOM_PVT = ["Not Sure","General","Semi-Private","Private"];
  const RELATIONS = ["Self","Wife","Husband","Son","Daughter","Father","Mother","Dependent"];
  const BLOOD_GROUPS = ["Unknown","A+","A-","B+","B-","O+","O-","AB+","AB-"];
  const OB_KEY_PREFIX = "wbhs_ob_done_v1_";
  const OB_DATA_KEY = "wbhs_onboarding_data_v1";

  function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}

  function enhanceAuthUI(){
    // 1. Add reassuring note inside #wbhsAuthModal
    const modal = document.getElementById("wbhsAuthModal");
    if (modal) {
      const oauthWrap = modal.querySelector(".wbhs-auth-oauth");
      if (oauthWrap && !modal.querySelector(".wbhs-v135-google-note")) {
        const note = document.createElement("div");
        note.className = "wbhs-v135-google-note";
        note.innerHTML = "<strong>1-tap Google Sign-In</strong> · No password or email verification required. After sign-in, you can optionally choose your WBHS entitlement &amp; family details.";
        oauthWrap.appendChild(note);
      }
      const sub = document.getElementById("wbhsAuthSubtitle");
      if (sub) sub.textContent = "Sign in instantly with your Google account";
    }

    // 2. Replace inline profile login form with clean Google button
    const inlineForm = document.getElementById("wbhsProfInlineLoginForm");
    if (inlineForm && !document.getElementById("wbhsInlineGoogleOnlyWrap")) {
      const wrap = document.createElement("div");
      wrap.id = "wbhsInlineGoogleOnlyWrap";
      wrap.style.cssText = "max-width:360px;margin:14px auto 0;text-align:center;";
      wrap.innerHTML =
        '<button type="button" class="wbhs-v135-inline-google-btn" onclick="wbhsOAuthLogin(\'google\')">' +
        '<i class="fa-brands fa-google" style="color:#ea4335"></i> Continue with Google</button>' +
        '<div class="wbhs-v135-google-note">No password or email OTP needed. Optional WBHS entitlement details can be added right after sign-in.</div>';
      inlineForm.parentNode.insertBefore(wrap, inlineForm);
    }
  }

  function buildModal(){
    if (document.getElementById("wbhsOnboardingModal")) return document.getElementById("wbhsOnboardingModal");
    const div = document.createElement("div");
    div.id = "wbhsOnboardingModal";
    div.hidden = true;
    div.setAttribute("role", "dialog");
    div.setAttribute("aria-modal", "true");
    div.innerHTML = `
      <div class="wbhs-ob-card">
        <div class="wbhs-ob-head">
          <div>
            <h3>Complete Your Profile (Optional)</h3>
            <p>Helps Ask Aty give tailored ward entitlement &amp; WBHS answers.</p>
          </div>
          <button type="button" class="wbhs-ob-skip-top" id="wbhsObSkipTop">Skip</button>
        </div>
        <div class="wbhs-ob-privacy">
          <i class="fa-solid fa-shield-heart" style="margin-top:2px"></i>
          <span>We <strong>never</strong> ask for Aadhaar, GPF, HRMS ID, full address, photo, or PDF uploads. Every field below is optional.</span>
        </div>
        <div class="wbhs-ob-grid">
          <label class="wbhs-ob-field">User Type
            <select id="obUserType">
              <option value="WB Govt Employee">WB Govt Employee</option>
              <option value="WB Govt Pensioner">WB Govt Pensioner</option>
              <option value="WBHS Beneficiary">WBHS Beneficiary</option>
              <option value="Others">Others</option>
            </select>
          </label>
          <label class="wbhs-ob-field">Designation (optional)
            <input type="text" id="obDesignation" placeholder="e.g. UDC, AE, Teacher" />
          </label>
        </div>
        <label class="wbhs-ob-field" id="obDeptWrap">Department (optional)
          <select id="obDepartment">
            <option value="">-- Select Department --</option>
            ${DEPTS.map(d=>`<option value="${esc(d)}">${esc(d)}</option>`).join("")}
          </select>
        </label>
        <div class="wbhs-ob-sec">
          <div class="wbhs-ob-sec-title">Hospital Accommodation Entitlement</div>
          <label class="wbhs-ob-field">Govt Hospital Pay Bed
            <select id="obAccomGovt">${ACCOM_GOVT.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join("")}</select>
          </label>
          <div class="wbhs-ob-grid">
            <label class="wbhs-ob-field">TMC / CNCI Rajarhat
              <select id="obAccomTmc">${ACCOM_TMC.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join("")}</select>
            </label>
            <label class="wbhs-ob-field">Private Empanelled HCOs
              <select id="obAccomPvt">${ACCOM_PVT.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join("")}</select>
            </label>
          </div>
        </div>
        <div class="wbhs-ob-sec">
          <div class="wbhs-ob-sec-title">Family Beneficiaries (Optional)</div>
          <div id="obBenList"></div>
          <button type="button" class="wbhs-ob-add-btn" id="obAddBenBtn">+ Add Family Beneficiary</button>
        </div>
        <div class="wbhs-ob-actions">
          <button type="button" class="wbhs-ob-skip" id="wbhsObSkipBtn">Skip for now</button>
          <button type="button" class="wbhs-ob-save" id="wbhsObSaveBtn">Save Details</button>
        </div>
      </div>
    `;
    document.body.appendChild(div);

    div.querySelector("#wbhsObSkipTop").onclick = skipOnboarding;
    div.querySelector("#wbhsObSkipBtn").onclick = skipOnboarding;
    div.querySelector("#wbhsObSaveBtn").onclick = saveOnboarding;
    div.querySelector("#obAddBenBtn").onclick = () => addBenRow({});
    div.addEventListener("click", (e) => { if (e.target === div) skipOnboarding(); });
    return div;
  }

  function addBenRow(data){
    const list = document.getElementById("obBenList");
    if (!list) return;
    const row = document.createElement("div");
    row.className = "wbhs-ob-ben-row";
    const rel = data.relation || "Wife";
    const bg = data.blood_group || "Unknown";
    const name = data.name || "";
    row.innerHTML =
      `<select class="ob-ben-rel">${RELATIONS.map(r=>`<option value="${esc(r)}"${r===rel?" selected":""}>${esc(r)}</option>`).join("")}</select>` +
      `<select class="ob-ben-bg">${BLOOD_GROUPS.map(b=>`<option value="${esc(b)}"${b===bg?" selected":""}>${esc(b)}</option>`).join("")}</select>` +
      `<input type="text" class="ob-ben-name" placeholder="Name (optional)" value="${esc(name)}" />` +
      `<button type="button" class="wbhs-ob-ben-del" aria-label="Remove">×</button>`;
    row.querySelector(".wbhs-ob-ben-del").onclick = () => { if (!confirm("Remove this beneficiary?")) return; row.remove(); const _bl = document.getElementById("profBenList"); if (_bl) _bl.dataset.v190fBenDirty = "1"; };
    list.appendChild(row);
  }

  let currentUser = null;

  function readLocalOb(){
    try { return JSON.parse(localStorage.getItem(OB_DATA_KEY) || "{}") || {}; } catch(e){ return {}; }
  }

  window.wbhsOpenOnboardingModal = function(prefill){
    const modal = buildModal();
    const meta = (currentUser && currentUser.user_metadata && currentUser.user_metadata.wbhs_onboarding) || {};
    const localOb = readLocalOb();
    const src = Object.assign({}, localOb, meta, prefill || {});
    let profLocal = {};
    try { profLocal = JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {}; } catch(e){}

    document.getElementById("obUserType").value = src.user_type || profLocal.user_type || "WB Govt Employee";
    document.getElementById("obDepartment").value = src.department || profLocal.department || "";
    document.getElementById("obDesignation").value = src.designation || profLocal.designation || "";
    document.getElementById("obAccomGovt").value = (src.entitlement && src.entitlement.govt_pay_bed) || "Not Sure";
    document.getElementById("obAccomTmc").value = (src.entitlement && src.entitlement.tmc_cnci) || "Not Sure";
    document.getElementById("obAccomPvt").value = (src.entitlement && src.entitlement.private_hco) || "Not Sure";

    const list = document.getElementById("obBenList");
    list.innerHTML = "";
    const bens = Array.isArray(src.beneficiaries) ? src.beneficiaries : [];
    if (bens.length) bens.forEach(b => addBenRow(b));
    modal.hidden = false;
  };

  function skipOnboarding(){
    const modal = document.getElementById("wbhsOnboardingModal");
    if (modal) modal.hidden = true;
    if (currentUser && currentUser.id) {
      try { localStorage.setItem(OB_KEY_PREFIX + currentUser.id, "skipped"); } catch(e){}
    }
  }

  async function saveOnboarding(){
    const btn = document.getElementById("wbhsObSaveBtn");
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = "Saving...";

    const user_type = document.getElementById("obUserType").value;
    const department = document.getElementById("obDepartment").value;
    const designation = document.getElementById("obDesignation").value.trim();
    const entitlement = {
      govt_pay_bed: document.getElementById("obAccomGovt").value,
      tmc_cnci: document.getElementById("obAccomTmc").value,
      private_hco: document.getElementById("obAccomPvt").value
    };
    const beneficiaries = Array.from(document.querySelectorAll("#obBenList .wbhs-ob-ben-row")).map(r => ({
      relation: r.querySelector(".ob-ben-rel").value,
      blood_group: r.querySelector(".ob-ben-bg").value,
      dob: (r.querySelector(".ob-ben-dob")?.value || "").trim(),
      name: r.querySelector(".ob-ben-name").value.trim()
    }));

    const obPayload = { user_type, department, designation, entitlement, beneficiaries, updated_at: new Date().toISOString() };
    try { localStorage.setItem(OB_DATA_KEY, JSON.stringify(obPayload)); } catch(e){}
    try {
      const p = JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {};
      p.user_type = user_type;
      p.department = department;
      p.designation = designation;
      localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(p));
    } catch(e){}

    if (currentUser && currentUser.id) {
      try { localStorage.setItem(OB_KEY_PREFIX + currentUser.id, "saved"); } catch(e){}
      try {
        if (window.atySupabase) {
          await window.atySupabase.from("wbhs_user_profiles").upsert({
            user_id: currentUser.id,
            user_type, department, designation,
            updated_at: new Date().toISOString()
          }, { onConflict: "user_id" });
          await window.atySupabase.auth.updateUser({ data: { wbhs_onboarding: obPayload } });
        }
      } catch(e){}
    }

    btn.disabled = false;
    btn.textContent = orig;
    const modal = document.getElementById("wbhsOnboardingModal");
    if (modal) modal.hidden = true;
    try {
      const toast = document.getElementById("wbhsAuthToast");
      const toastTxt = document.getElementById("wbhsAuthToastTxt");
      if (toast && toastTxt) {
        toastTxt.textContent = "Profile preferences saved!";
        toast.hidden = false;
        setTimeout(() => { toast.hidden = true; }, 2600);
      }
    } catch(e){}
  }

  function injectProfileEditBtn(){
    const host = document.getElementById("wbhsProfLoggedIn") || document.getElementById("wbhsProfileLoggedCard");
    if (!host || document.getElementById("wbhsObEditBtn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "wbhsObEditBtn";
    btn.className = "wbhs-ob-edit-trigger";
    btn.innerHTML = '<i class="fa-solid fa-hospital-user"></i> Edit Entitlement &amp; Family (Optional)';
    btn.onclick = () => window.wbhsOpenOnboardingModal();
    host.appendChild(btn);
  }

  async function checkPostGoogleLogin(){
    try {
      if (typeof window.atyInit === "function") await window.atyInit();
      if (!window.atySupabase) return;
      const { data } = await window.atySupabase.auth.getSession();
      const user = data && data.session && data.session.user;
      if (!user || user.is_anonymous) return;
      currentUser = user;
      injectProfileEditBtn();

      const doneFlag = localStorage.getItem(OB_KEY_PREFIX + user.id);
      const hasMeta = !!(user.user_metadata && user.user_metadata.wbhs_onboarding && user.user_metadata.wbhs_onboarding.entitlement);
      if (!doneFlag && !hasMeta) {
        setTimeout(() => { window.wbhsOpenOnboardingModal(); }, 650);
      }

      window.atySupabase.auth.onAuthStateChange((_evt, session) => {
        const u = session && session.user;
        if (u && !u.is_anonymous) {
          currentUser = u;
          injectProfileEditBtn();
          const df = localStorage.getItem(OB_KEY_PREFIX + u.id);
          const hm = !!(u.user_metadata && u.user_metadata.wbhs_onboarding && u.user_metadata.wbhs_onboarding.entitlement);
          if (!df && !hm) setTimeout(() => { window.wbhsOpenOnboardingModal(); }, 650);
        }
      });
    } catch(e){}
  }

  document.addEventListener("DOMContentLoaded", () => {
    enhanceAuthUI();
    setTimeout(enhanceAuthUI, 600);
    setTimeout(checkPostGoogleLogin, 900);
  });
})();

;
/* id="wbhs-v136-master-controller" */

(function(){
  "use strict";
  const OB_KEY_PREFIX = "wbhs_ob_done_v1_";
  const OB_DATA_KEY = "wbhs_onboarding_data_v1";
  const REM_KEY_PREFIX = "wbhs_rem_seen_v1_";
  const RELATIONS = ["Self","Wife","Husband","Son","Daughter","Father","Mother","Dependent"];
  const BLOOD_GROUPS = ["Unknown","A+","A-","B+","B-","O+","O-","AB+","AB-"];

  const SLABS = {
    employee: [
      { id:"e1", label:"Basic Pay: Below ₹46,260", pvt:"General Ward (₹1,500/day)", govt:"General Bed", tmc:"General Bed" },
      { id:"e2", label:"Basic Pay: ₹46,260 to ₹69,389", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Double Large Cabin", tmc:"General Bed" },
      { id:"e3", label:"Basic Pay: ₹69,390 to ₹1,49,999", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Single Small Cabin", tmc:"General Bed" },
      { id:"e4", label:"Basic Pay: ₹1,50,000 & above", pvt:"Private Room / Cabin (₹4,500/day)", govt:"Single Large Cabin", tmc:"Private Bed" }
    ],
    pensioner: [
      { id:"p1", label:"Basic Pension: Below ₹23,130", pvt:"General Ward (₹1,500/day)", govt:"General Bed", tmc:"General Bed" },
      { id:"p2", label:"Basic Pension: ₹23,130 to ₹34,694", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Double Large Cabin", tmc:"General Bed" },
      { id:"p3", label:"Basic Pension: ₹34,695 to ₹74,999", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Single Small Cabin", tmc:"General Bed" },
      { id:"p4", label:"Basic Pension: ₹75,000 & above", pvt:"Private Room / Cabin (₹4,500/day)", govt:"Single Large Cabin", tmc:"Private Bed" }
    ]
  };

  function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function getSlab(mode, id){
    const arr = SLABS[mode === "pensioner" ? "pensioner" : "employee"];
    return arr.find(x => x.id === id) || arr[0];
  }
  function readOb(){ try { return JSON.parse(localStorage.getItem(OB_DATA_KEY) || "{}") || {}; } catch(e){ return {}; } }
  function readProf(){ try { return JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {}; } catch(e){ return {}; } }
  function cleanPhone(v){ return String(v||"").replace(/\D/g,"").slice(-10); }

  // Fix #7: Admin Panel new-tab close button cleanly closes tab or exits ?page=admin
  window.wbhsCancelAdminPassGate = function(){
    const g = document.getElementById("wbhsAdminPassGate");
    if (g) { g.classList.remove("open"); g.style.display = "none"; }
    if (new URLSearchParams(location.search).get("page") === "admin") {
      try { window.close(); } catch(e){}
      setTimeout(() => {
        if (!window.closed) {
          try {
            const u = new URL(location.href);
            u.searchParams.delete("page");
            history.replaceState({}, "", u.pathname + (u.search || "") + (u.hash || ""));
          } catch(e){}
          if (typeof showPage === "function") showPage("profile");
        }
      }, 150);
    }
  };

  // Fix #7b: Remove "noopener" when opening admin tab so window.close() works reliably
  const origOpenAdmin = window.wbhsOpenAdminIfAllowed;
  if (typeof origOpenAdmin === "function") {
    window.wbhsOpenAdminIfAllowed = function(){
      const adminUrl = location.origin + location.pathname + "?page=admin";
      const w = window.open(adminUrl, "_blank");
      if (!w && typeof window.wbhsOpenAdminPassGate === "function") window.wbhsOpenAdminPassGate();
    };
  }

  // Fix #1: Ensure any dynamic "Get App" becomes "Download App"
  function renameGetApp(){
    document.querySelectorAll("button span, a span").forEach(sp => {
      if (sp.textContent.trim() === "Get App") sp.textContent = "Download App";
    });
  }

  // Fix #6: Fuzzy match User Type & Department dropdowns so they never appear blank
  function syncProfileDropdowns(){
    const p = readProf();
    const ob = readOb();
    const utEl = document.getElementById("profUserType");
    if (utEl && !utEl.value) {
      const raw = String(p.user_type || ob.user_type || "").toLowerCase();
      if (raw.includes("pension")) utEl.value = "WB Govt Pensioner";
      else if (raw.includes("emp") || raw.includes("govt")) utEl.value = "WB Govt Employee";
      else if (raw.includes("benef")) utEl.value = "WBHS Beneficiary";
      else if (raw) utEl.value = "Others";
    }
    const dEl = document.getElementById("profDepartment");
    if (dEl && !dEl.value) {
      const rawD = String(p.department || ob.department || "").toLowerCase().trim();
      if (rawD) {
        const match = Array.from(dEl.options).find(o => o.value && (o.value.toLowerCase().includes(rawD) || rawD.includes(o.value.toLowerCase().split(" ")[0])));
        if (match) dEl.value = match.value;
      }
    }
    // Hide Office Address wrapper cleanly
    const offInput = document.getElementById("profOfficeAddr");
    if (offInput) {
      const lbl = offInput.closest("label");
      if (lbl) lbl.classList.add("wbhs-v136-hide-office");
    }
    // Rename Designation / Card Info -> Designation (Optional)
    const desEl = document.getElementById("profDesignation");
    if (desEl) {
      desEl.placeholder = "";
      const lbl = desEl.closest("label");
      if (lbl && lbl.childNodes[0] && lbl.childNodes[0].nodeType === 3) {
        lbl.childNodes[0].textContent = "Designation (Optional)";
      }
    }
    // Format Home & Office subhead -> Home Address
    document.querySelectorAll(".wbhs-prof-subhead").forEach(el => {
      if (el.textContent.includes("Home & Office Address")) {
        el.textContent = "Home Address";
      }
    });
  }

  // Compute profile completion %
  function calcCompletion(){
    const p = readProf();
    const ob = readOb();
    const meta = (function(){
      try {
        if (window.__wbhsAuthMetaCache && typeof window.__wbhsAuthMetaCache === "object") return window.__wbhsAuthMetaCache;
        const u = window.__atyCurrentUser;
        if (u && u.user_metadata && u.user_metadata.wbhs_onboarding) return u.user_metadata.wbhs_onboarding;
      } catch(_){}
      return {};
    })();
    const um = (function(){
      try { return (window.__atyCurrentUser && window.__atyCurrentUser.user_metadata) || {}; } catch(_){ return {}; }
    })();
    const ut = String(p.user_type || ob.user_type || meta.user_type || (document.getElementById("profUserType") && document.getElementById("profUserType").value) || "").trim();
    const isGovt = (ut === "WB Govt Employee" || ut === "WB Govt Pensioner");
    const dobVal = (document.getElementById("profDob") && document.getElementById("profDob").value) || (function(){ try { return localStorage.getItem("wbhs_dob_persist_v1") || ""; } catch(e){ return ""; } })() || (typeof p !== "undefined" && p && p.dob) || (ob && ob.dob) || meta.dob || um.wbhs_dob || "";
    const hasSlabObj = function(s){
      if (!s) return false;
      if (typeof s === "string") return s.trim().length > 0;
      if (typeof s === "object") return !!(s.id || s.label || s.pay_slab);
      return false;
    };
    const hasEntObj = function(e){
      if (!e || typeof e !== "object") return false;
      return !!(e.govt_pay_bed || e.private_bed || e.private_hco || e.tmc_cnci);
    };
    const hasSlab = hasSlabObj(ob.slab) || hasSlabObj(meta.slab) || hasEntObj(ob.entitlement) || hasEntObj(meta.entitlement) || hasEntObj(p.entitlement) || !!(ob.slab_id || meta.slab_id || ob.pay_slab || meta.pay_slab);
    const bens = (Array.isArray(ob.beneficiaries) && ob.beneficiaries.length > 0) ? ob.beneficiaries : ((Array.isArray(meta.beneficiaries) && meta.beneficiaries.length > 0) ? meta.beneficiaries : []);
    const checks = [
      { key:"Name", ok: !!(p.full_name && p.full_name.trim().length >= 2) },
      { key:"Mobile (+91)", ok: cleanPhone(p.mobile || ob.mobile || meta.mobile).length === 10 },
      { key: isGovt ? "User Type / Dept" : "User Type", ok: isGovt ? !!(p.department || ob.department || meta.department) : !!ut },
      { key:"Your DOB", ok: !!dobVal }
    ];
    if (isGovt) {
      checks.push({ key:"Pay/Pension Slab", ok: hasSlab });
      checks.push({ key:"Family Beneficiary", ok: bens.length > 0 });
    }
    const done = checks.filter(c => c.ok).length;
    const pct = Math.round((done / checks.length) * 100);
    return { pct, done, total: checks.length, missing: checks.filter(c => !c.ok).map(c => c.key) };
  }

  function renderSlabWidget(containerId, state, onChange){
    const box = document.getElementById(containerId);
    if (!box) return;
    const mode = state.mode === "pensioner" ? "pensioner" : "employee";
    const arr = SLABS[mode];
    if (!arr.find(x => x.id === state.id)) state.id = arr[0].id;
    const cur = getSlab(mode, state.id);

    box.innerHTML =
      `<div class="wbhs-v136-slab-head">` +
        `<span style="font-size:12px;font-weight:800;color:#334155">Pay / Pension Slab (Bed Entitlement)</span>` +
        `<div class="wbhs-v136-slab-toggle">` +
          `<button type="button" class="wbhs-v136-slab-btn ${mode==="employee"?"active":""}" data-m="employee">Employee</button>` +
          `<button type="button" class="wbhs-v136-slab-btn ${mode==="pensioner"?"active":""}" data-m="pensioner">Pensioner</button>` +
        `</div>` +
      `</div>` +
      `<select class="wbhs-v136-slab-sel" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:11px;font-size:13px;background:#fff;box-sizing:border-box">` +
        arr.map(x => `<option value="${x.id}"${x.id===cur.id?" selected":""}>${esc(x.label)}</option>`).join("") +
      `</select>` +
      `<div class="wbhs-v136-ent-grid">` +
        `<div class="wbhs-v136-ent-card"><div class="wbhs-v136-ent-k">Pvt Empanelled</div><div class="wbhs-v136-ent-v">${esc(cur.pvt)}</div></div>` +
        `<div class="wbhs-v136-ent-card"><div class="wbhs-v136-ent-k">Govt Hospital</div><div class="wbhs-v136-ent-v">${esc(cur.govt)}</div></div>` +
        `<div class="wbhs-v136-ent-card"><div class="wbhs-v136-ent-k">TMC / CNCI Rajarhat</div><div class="wbhs-v136-ent-v">${esc(cur.tmc)}</div></div>` +
      `</div>`;

    box.querySelectorAll(".wbhs-v136-slab-btn").forEach(b => {
      b.onclick = () => {
        state.mode = b.dataset.m;
        state.id = SLABS[state.mode][0].id;
        renderSlabWidget(containerId, state, onChange);
        if (onChange) onChange(getSlab(state.mode, state.id), state);
      };
    });
    box.querySelector(".wbhs-v136-slab-sel").onchange = (e) => {
      state.id = e.target.value;
      renderSlabWidget(containerId, state, onChange);
      if (onChange) onChange(getSlab(state.mode, state.id), state);
    };
  }

  function makeBenRow(data){
    const row = document.createElement("div");
    row.className = "wbhs-ob-ben-row";
    const rel = data.relation || "Wife";
    const bg = data.blood_group || "Unknown";
    const name = data.name || "";
    row.innerHTML =
      `<select class="ob-ben-rel">${RELATIONS.map(r=>`<option value="${esc(r)}"${r===rel?" selected":""}>${esc(r)}</option>`).join("")}</select>` +
      `<select class="ob-ben-bg">${BLOOD_GROUPS.map(b=>`<option value="${esc(b)}"${b===bg?" selected":""}>${esc(b)}</option>`).join("")}</select>` +
      `<input type="text" class="ob-ben-name" placeholder="Name (optional)" value="${esc(name)}" />` +
      `<button type="button" class="wbhs-ob-ben-del" aria-label="Remove">×</button>`;
    row.querySelector(".wbhs-ob-ben-del").onclick = () => { if (!confirm("Remove this beneficiary?")) return; row.remove(); const _bl = document.getElementById("profBenList"); if (_bl) _bl.dataset.v190fBenDirty = "1"; };
    return row;
  }

  function readBensFrom(listEl){
    if (!listEl) return [];
    return Array.from(listEl.querySelectorAll(".wbhs-ob-ben-row")).map(r => ({
      relation: r.querySelector(".ob-ben-rel").value,
      blood_group: r.querySelector(".ob-ben-bg").value,
      dob: (r.querySelector(".ob-ben-dob")?.value || "").trim(),
      name: r.querySelector(".ob-ben-name").value.trim()
    }));
  }

  async function persistAll(payload){
    const { mobile, user_type, department, designation, slab, beneficiaries } = payload;
    const slabObj = getSlab(slab.mode, slab.id);
    const obData = {
      mobile, user_type, department, designation,
      slab: { mode: slab.mode, id: slab.id, label: slabObj.label },
      entitlement: {
        govt_pay_bed: slabObj.govt,
        tmc_cnci: slabObj.tmc,
        private_hco: slabObj.pvt
      },
      beneficiaries,
      updated_at: new Date().toISOString()
    };
    try { localStorage.setItem(OB_DATA_KEY, JSON.stringify(obData)); } catch(e){}
    try {
      const p = readProf();
      if (mobile) p.mobile = mobile;
      if (user_type) p.user_type = user_type;
      if (department !== undefined) p.department = department;
      if (designation !== undefined) p.designation = designation;
      localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(p));
    } catch(e){}

    try {
      if (window.atySupabase) {
        const { data } = await window.atySupabase.auth.getSession();
        const u = data && data.session && data.session.user;
        if (u && !u.is_anonymous) {
          localStorage.setItem(OB_KEY_PREFIX + u.id, "saved");
          await window.atySupabase.from("wbhs_user_profiles").upsert({
            user_id: u.id,
            mobile: mobile || null,
            user_type: user_type || null,
            department: department || null,
            designation: designation || null,
            updated_at: new Date().toISOString()
          }, { onConflict: "user_id" });
          await window.atySupabase.auth.updateUser({ data: { wbhs_onboarding: obData } });
        }
      }
    } catch(e){}
    updateCompletionUI();
    return obData;
  }

  // Upgrade the v135 onboarding modal to v136 (single Skip, +91 mobile, Rates-style Slab, Designation Optional)
  let obSlabState = { mode:"employee", id:"e1" };
  const origOpenOb = window.wbhsOpenOnboardingModal;
  window.wbhsOpenOnboardingModal = function(prefill){
    if (typeof origOpenOb === "function") origOpenOb(prefill);
    const modal = document.getElementById("wbhsOnboardingModal");
    if (!modal) return;
    const ob = readOb();
    const prof = readProf();

    // Ensure +91 Mobile field exists inside modal
    if (!document.getElementById("obMobileWrap")) {
      const priv = modal.querySelector(".wbhs-ob-privacy");
      if (priv) {
        const mw = document.createElement("label");
        mw.id = "obMobileWrap";
        mw.className = "wbhs-ob-field";
        mw.innerHTML = 'Mobile Number <span style="color:#dc2626">*</span>' +
          '<div class="wbhs-v136-phone-wrap"><span class="wbhs-v136-phone-prefix">+91</span>' +
          '<input type="tel" id="obMobileInput" inputmode="numeric" maxlength="10" placeholder="10-digit mobile number" /></div>' +
          '<div id="obMobileErr" style="display:none;color:#dc2626;font-size:11px;margin-top:3px;font-weight:600">Please enter a valid 10-digit Indian mobile number.</div>';
        priv.insertAdjacentElement("afterend", mw);
      }
    }
    const mInp = document.getElementById("obMobileInput");
    if (mInp) mInp.value = cleanPhone(prof.mobile || ob.mobile || "");

    // Fix Designation label & empty placeholder
    const desInp = document.getElementById("obDesignation");
    if (desInp) {
      desInp.placeholder = "";
      const lbl = desInp.closest("label");
      if (lbl && lbl.childNodes[0] && lbl.childNodes[0].nodeType === 3) {
        lbl.childNodes[0].textContent = "Designation (Optional)";
      }
    }

    // Replace the old 3 Not-Sure dropdowns section with Rates-style Pay/Pension Slab widget!
    const acGovt = document.getElementById("obAccomGovt");
    if (acGovt) {
      const sec = acGovt.closest(".wbhs-ob-sec");
      if (sec) {
        sec.innerHTML = '<div id="obSlabWidget"></div>';
        obSlabState = (ob.slab && ob.slab.id) ? { mode: ob.slab.mode || "employee", id: ob.slab.id } : { mode:"employee", id:"e1" };
        renderSlabWidget("obSlabWidget", obSlabState);
      }
    }

    // Rename single bottom Skip button -> "Skip (Complete Later)"
    const skipBtn = document.getElementById("wbhsObSkipBtn");
    if (skipBtn) skipBtn.textContent = "Skip for now";

    // Wire Save button to validate +91 10-digit mobile and persist
    const saveBtn = document.getElementById("wbhsObSaveBtn");
    if (saveBtn) {
      saveBtn.onclick = async () => {
        const mob = cleanPhone(document.getElementById("obMobileInput")?.value || "");
        const errEl = document.getElementById("obMobileErr");
        if (mob.length > 0 && !/^[6-9]\d{9}$/.test(mob)) {
          if (errEl) errEl.style.display = "block";
          return;
        }
        if (errEl) errEl.style.display = "none";
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
        await persistAll({
          mobile: mob,
          user_type: document.getElementById("obUserType")?.value || "WB Govt Employee",
          department: document.getElementById("obDepartment")?.value || "",
          designation: (document.getElementById("obDesignation")?.value || "").trim(),
          slab: obSlabState,
          beneficiaries: readBensFrom(document.getElementById("obBenList"))
        });
        saveBtn.disabled = false;
        saveBtn.textContent = "Save Details";
        modal.hidden = true;
        syncProfileDropdowns();
      };
    }
  };

  // Inject Completion Bar + Bed Entitlement + Family Beneficiaries directly on Profile Page!
  let profSlabState = { mode:"employee", id:"e1" };
  function injectProfileSections(){
    const tab = document.getElementById("wbhsProfTabDetails");
    if (!tab) return;
    syncProfileDropdowns();

    // 1. Completion % bar at top of Profile Details tab
    if (!document.getElementById("wbhsV136CompCard")) {
      const card = document.createElement("div");
      card.id = "wbhsV136CompCard";
      card.className = "wbhs-v136-comp-card";
      tab.insertBefore(card, tab.firstChild);
    }

    // 2. Bed Entitlement & Family Beneficiaries directly inside Profile form (above Save button)
    const form = tab.querySelector("form");
    if (form && !document.getElementById("wbhsV136ProfExtras")) {
      const ob = readOb();
      profSlabState = (ob.slab && ob.slab.id) ? { mode: ob.slab.mode || "employee", id: ob.slab.id } : { mode:"employee", id:"e1" };
      const sec = document.createElement("div");
      sec.id = "wbhsV136ProfExtras";
      sec.innerHTML =
        `<div class="wbhs-v136-prof-sec">` +
          `<h4><i class="fa-solid fa-bed" style="color:#6d28d9"></i> Hospital Accommodation Entitlement</h4>` +
          `<div id="profSlabWidget"></div>` +
        `</div>` +
        `<div class="wbhs-v136-prof-sec">` +
          `<h4><i class="fa-solid fa-users" style="color:#6d28d9"></i> Family Beneficiaries (Optional)</h4>` +
          `<div id="profBenList"></div>` +
          `<button type="button" class="wbhs-ob-add-btn" id="profAddBenBtn">+ Add Family Beneficiary</button>` +
          `<div style="font-size:11px;color:#64748b;margin-top:6px"><i class="fa-solid fa-shield-heart" style="color:#16a34a"></i> No Aadhaar, GPF, HRMS ID, or PDF upload required.</div>` +
        `</div>`;
      const submitBtn = form.querySelector('button[type="submit"]');
      const _sr = form.querySelector(".wbhs-prof-save-row"); if (_sr && _sr.parentNode === form) form.insertBefore(sec, _sr); else form.appendChild(sec);

      renderSlabWidget("profSlabWidget", profSlabState);
      const benList = document.getElementById("profBenList");
      const bens = Array.isArray(ob.beneficiaries) ? ob.beneficiaries : [];
      bens.forEach(b => benList.appendChild(makeBenRow(b)));
      document.getElementById("profAddBenBtn").onclick = () => benList.appendChild(makeBenRow({}));

      // Hook save on Profile form to also persist Slab & Beneficiaries
      form.addEventListener("submit", () => {
        setTimeout(() => {
          persistAll({
            mobile: cleanPhone(document.getElementById("profMobile")?.value || ""),
            user_type: document.getElementById("profUserType")?.value || "",
            department: document.getElementById("profDepartment")?.value || "",
            designation: (document.getElementById("profDesignation")?.value || "").trim(),
            slab: profSlabState,
            beneficiaries: readBensFrom(document.getElementById("profBenList"))
          });
        }, 250);
      });
    }

    // Hide the redundant old v135 "Edit Entitlement & Family" button since it's now inline!
    const oldBtn = document.getElementById("wbhsObEditBtn");
    if (oldBtn) oldBtn.style.display = "none";

    updateCompletionUI();
  }

  function updateCompletionUI(){
    const card = document.getElementById("wbhsV136CompCard");
    if (!card) return;
    const c = calcCompletion();
    if (c.pct === 100) {
      card.innerHTML =
        `<div class="wbhs-v136-comp-top"><span><i class="fa-solid fa-circle-check" style="color:#16a34a"></i> Profile 100% Complete</span><span style="color:#16a34a">100%</span></div>` +
        `<div class="wbhs-v136-comp-bar"><div class="wbhs-v136-comp-fill" style="width:100%;background:#16a34a"></div></div>`;
    } else {
      card.innerHTML =
        `<div class="wbhs-v136-comp-top"><span>Profile Completion</span><span>${c.pct}%</span></div>` +
        `<div class="wbhs-v136-comp-bar"><div class="wbhs-v136-comp-fill" style="width:${c.pct}%"></div></div>` +
        `<div class="wbhs-v136-comp-sub">Remaining: <strong>${esc(c.missing.join(", "))}</strong></div>`;
    }
  }

  // Gentle periodic reminder toast (once per day max if logged in & <100% complete)
  async function maybeShowReminder(){
    try {
      if (typeof window.atyInit === "function") await window.atyInit();
      if (!window.atySupabase) return;
      const { data } = await window.atySupabase.auth.getSession();
      const u = data && data.session && data.session.user;
      if (!u || u.is_anonymous) return;
      if (!localStorage.getItem(OB_KEY_PREFIX + u.id)) return; // modal will handle first time
      const today = new Date().toISOString().slice(0, 10);
      const rk = REM_KEY_PREFIX + u.id;
      if (localStorage.getItem(rk) === today) return;
      const c = calcCompletion();
      if (c.pct >= 100) return;

      let t = document.getElementById("wbhsV136ReminderToast");
      if (!t) {
        t = document.createElement("div");
        t.id = "wbhsV136ReminderToast";
        document.body.appendChild(t);
      }
      t.innerHTML =
        `<span>Your profile is <strong>${c.pct}%</strong> complete (${100 - c.pct}% left).</span>` +
        `<div style="display:flex;align-items:center;gap:6px">` +
          `<button type="button" class="wbhs-v136-rem-btn">Complete</button>` +
          `<button type="button" class="wbhs-v136-rem-x" aria-label="Dismiss">&times;</button>` +
        `</div>`;
      t.hidden = false;
      localStorage.setItem(rk, today);
      t.querySelector(".wbhs-v136-rem-btn").onclick = () => {
        t.hidden = true;
        window.wbhsOpenOnboardingModal();
      };
      t.querySelector(".wbhs-v136-rem-x").onclick = () => { t.hidden = true; };
    } catch(e){}
  }

  document.addEventListener("DOMContentLoaded", () => {
    renameGetApp();
    injectProfileSections();
    setTimeout(() => { renameGetApp(); injectProfileSections(); }, 700);
    setTimeout(() => { injectProfileSections(); maybeShowReminder(); }, 2200);
  });
})();

;
/* id="wbhs-v137-hotfix" */

(function(){
  "use strict";
  const OB_DATA_KEY = "wbhs_onboarding_data_v1";
  const RELATIONS = ["Self","Wife","Husband","Son","Daughter","Father","Mother","Dependent"];
  const BLOOD_GROUPS = ["Unknown","A+","A-","B+","B-","O+","O-","AB+","AB-"];
  const SLABS = {
    employee: [
      { id:"e1", label:"Basic Pay: Below ₹46,260", pvt:"General Ward (₹1,500/day)", govt:"General Bed", tmc:"General Bed" },
      { id:"e2", label:"Basic Pay: ₹46,260 to ₹69,389", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Double Large Cabin", tmc:"General Bed" },
      { id:"e3", label:"Basic Pay: ₹69,390 to ₹1,49,999", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Single Small Cabin", tmc:"General Bed" },
      { id:"e4", label:"Basic Pay: ₹1,50,000 & above", pvt:"Private Room / Cabin (₹4,500/day)", govt:"Single Large Cabin", tmc:"Private Bed" }
    ],
    pensioner: [
      { id:"p1", label:"Basic Pension: Below ₹23,130", pvt:"General Ward (₹1,500/day)", govt:"General Bed", tmc:"General Bed" },
      { id:"p2", label:"Basic Pension: ₹23,130 to ₹34,694", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Double Large Cabin", tmc:"General Bed" },
      { id:"p3", label:"Basic Pension: ₹34,695 to ₹74,999", pvt:"Semi-Private Ward (₹3,000/day)", govt:"Single Small Cabin", tmc:"General Bed" },
      { id:"p4", label:"Basic Pension: ₹75,000 & above", pvt:"Private Room / Cabin (₹4,500/day)", govt:"Single Large Cabin", tmc:"Private Bed" }
    ]
  };

  function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function getSlab(mode, id){
    const arr = SLABS[mode === "pensioner" ? "pensioner" : "employee"];
    return arr.find(x => x.id === id) || arr[0];
  }
  function readOb(){ try { return JSON.parse(localStorage.getItem(OB_DATA_KEY) || "{}") || {}; } catch(e){ return {}; } }
  function readProf(){ try { return JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {}; } catch(e){ return {}; } }
  function cleanPhone(v){ return String(v||"").replace(/\D/g,"").slice(-10); }

  function calcCompletion(){
    const p = readProf();
    const ob = readOb();
    const meta = (function(){
      try {
        if (window.__wbhsAuthMetaCache && typeof window.__wbhsAuthMetaCache === "object") return window.__wbhsAuthMetaCache;
        const u = window.__atyCurrentUser;
        if (u && u.user_metadata && u.user_metadata.wbhs_onboarding) return u.user_metadata.wbhs_onboarding;
      } catch(_){}
      return {};
    })();
    const um = (function(){
      try { return (window.__atyCurrentUser && window.__atyCurrentUser.user_metadata) || {}; } catch(_){ return {}; }
    })();
    const ut = String(p.user_type || ob.user_type || meta.user_type || (document.getElementById("profUserType") && document.getElementById("profUserType").value) || "").trim();
    const isGovt = (ut === "WB Govt Employee" || ut === "WB Govt Pensioner");
    const dobVal = (document.getElementById("profDob") && document.getElementById("profDob").value) || (function(){ try { return localStorage.getItem("wbhs_dob_persist_v1") || ""; } catch(e){ return ""; } })() || (typeof p !== "undefined" && p && p.dob) || (ob && ob.dob) || meta.dob || um.wbhs_dob || "";
    const hasSlabObj = function(s){
      if (!s) return false;
      if (typeof s === "string") return s.trim().length > 0;
      if (typeof s === "object") return !!(s.id || s.label || s.pay_slab);
      return false;
    };
    const hasEntObj = function(e){
      if (!e || typeof e !== "object") return false;
      return !!(e.govt_pay_bed || e.private_bed || e.private_hco || e.tmc_cnci);
    };
    const hasSlab = hasSlabObj(ob.slab) || hasSlabObj(meta.slab) || hasEntObj(ob.entitlement) || hasEntObj(meta.entitlement) || hasEntObj(p.entitlement) || !!(ob.slab_id || meta.slab_id || ob.pay_slab || meta.pay_slab);
    const bens = (Array.isArray(ob.beneficiaries) && ob.beneficiaries.length > 0) ? ob.beneficiaries : ((Array.isArray(meta.beneficiaries) && meta.beneficiaries.length > 0) ? meta.beneficiaries : []);
    const checks = [
      { key:"Name", ok: !!(p.full_name && p.full_name.trim().length >= 2) },
      { key:"Mobile (+91)", ok: cleanPhone(p.mobile || ob.mobile || meta.mobile).length === 10 },
      { key: isGovt ? "User Type / Dept" : "User Type", ok: isGovt ? !!(p.department || ob.department || meta.department) : !!ut },
      { key:"Your DOB", ok: !!dobVal }
    ];
    if (isGovt) {
      checks.push({ key:"Pay/Pension Slab", ok: hasSlab });
      checks.push({ key:"Family Beneficiary", ok: bens.length > 0 });
    }
    const done = checks.filter(c => c.ok).length;
    const pct = Math.round((done / checks.length) * 100);
    return { pct, done, total: checks.length, missing: checks.filter(c => !c.ok).map(c => c.key) };
  }

  function renderRingCard(){
    const tab = document.getElementById("wbhsProfTabDetails");
    if (!tab) return;
    let card = document.getElementById("wbhsV136CompCard");
    if (!card) {
      card = document.createElement("div");
      card.id = "wbhsV136CompCard";
      card.className = "wbhs-v136-comp-card";
      tab.insertBefore(card, tab.firstChild);
    }
    const c = calcCompletion();
    const r = 23, circ = 2 * Math.PI * r;
    const offset = circ * (1 - c.pct / 100);
    const strokeCol = c.pct === 100 ? "#16a34a" : "#7c3aed";
    card.innerHTML =
      `<div class="wbhs-v137-ring-wrap">` +
        `<svg viewBox="0 0 56 56">` +
          `<circle cx="28" cy="28" r="${r}" fill="none" stroke="#e9d5ff" stroke-width="5.5"/>` +
          `<circle cx="28" cy="28" r="${r}" fill="none" stroke="${strokeCol}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" style="transition:stroke-dashoffset .4s ease"/>` +
        `</svg>` +
        `<span class="wbhs-v137-ring-txt" style="color:${c.pct===100?"#15803d":"#3b0764"}">${c.pct}%</span>` +
      `</div>` +
      `<div class="wbhs-v137-comp-body">` +
        `<div class="wbhs-v136-comp-top" style="margin-bottom:5px"><span>${c.pct===100?"Profile Complete!":"Profile Completion"}</span><span style="color:${strokeCol}">${c.done}/${c.total} done</span></div>` +
        `<div class="wbhs-v136-comp-bar"><div class="wbhs-v136-comp-fill" style="width:${c.pct}%;background:${strokeCol}"></div></div>` +
        `<div class="wbhs-v136-comp-sub">${c.pct===100?"Everything looks great — Ask Aty can now personalize your WBHS answers.":"Remaining: <strong>"+esc(c.missing.join(", "))+"</strong>"}</div>` +
      `</div>`;
  }

  function renderSlab(containerId, state){
    const box = document.getElementById(containerId);
    if (!box) return;
    const mode = state.mode === "pensioner" ? "pensioner" : "employee";
    const arr = SLABS[mode];
    if (!arr.find(x => x.id === state.id)) state.id = arr[0].id;
    const cur = getSlab(mode, state.id);
    box.innerHTML =
      `<div class="wbhs-v136-slab-head">` +
        `<span style="font-size:12px;font-weight:800;color:#334155">Pay / Pension Slab (Bed Entitlement)</span>` +
        `<div class="wbhs-v136-slab-toggle">` +
          `<button type="button" class="wbhs-v136-slab-btn ${mode==="employee"?"active":""}" data-m="employee">Employee</button>` +
          `<button type="button" class="wbhs-v136-slab-btn ${mode==="pensioner"?"active":""}" data-m="pensioner">Pensioner</button>` +
        `</div>` +
      `</div>` +
      `<select class="wbhs-v136-slab-sel" style="width:100%;padding:9px 11px;border:1px solid #cbd5e1;border-radius:11px;font-size:13px;background:#fff;box-sizing:border-box">` +
        arr.map(x => `<option value="${x.id}"${x.id===cur.id?" selected":""}>${esc(x.label)}</option>`).join("") +
      `</select>` +
      `<div class="wbhs-v136-ent-grid">` +
        `<div class="wbhs-v136-ent-card"><div class="wbhs-v136-ent-k">Pvt Empanelled</div><div class="wbhs-v136-ent-v">${esc(cur.pvt)}</div></div>` +
        `<div class="wbhs-v136-ent-card"><div class="wbhs-v136-ent-k">Govt Hospital</div><div class="wbhs-v136-ent-v">${esc(cur.govt)}</div></div>` +
        `<div class="wbhs-v136-ent-card"><div class="wbhs-v136-ent-k">TMC / CNCI Rajarhat</div><div class="wbhs-v136-ent-v">${esc(cur.tmc)}</div></div>` +
      `</div>`;
    box.querySelectorAll(".wbhs-v136-slab-btn").forEach(b => {
      b.onclick = () => { state.mode = b.dataset.m; state.id = SLABS[state.mode][0].id; renderSlab(containerId, state); };
    });
    box.querySelector(".wbhs-v136-slab-sel").onchange = (e) => { state.id = e.target.value; renderSlab(containerId, state); };
  }

  function makeBenRow(data){
    const row = document.createElement("div");
    row.className = "wbhs-ob-ben-row";
    const rel = data.relation || "Wife";
    const bg = data.blood_group || "Unknown";
    const name = data.name || "";
    row.innerHTML =
      `<select class="ob-ben-rel">${RELATIONS.map(r=>`<option value="${esc(r)}"${r===rel?" selected":""}>${esc(r)}</option>`).join("")}</select>` +
      `<select class="ob-ben-bg">${BLOOD_GROUPS.map(b=>`<option value="${esc(b)}"${b===bg?" selected":""}>${esc(b)}</option>`).join("")}</select>` +
      `<input type="text" class="ob-ben-name" autocomplete="off" placeholder="Name (optional)" value="${esc(name)}" />` +
      `<button type="button" class="wbhs-ob-ben-del" aria-label="Remove">×</button>`;
    row.querySelector(".wbhs-ob-ben-del").onclick = () => { if (!confirm("Remove this beneficiary?")) return; row.remove(); const _bl = document.getElementById("profBenList"); if (_bl) _bl.dataset.v190fBenDirty = "1"; };
    return row;
  }

  let profSlabState = { mode:"employee", id:"e1" };
  async function persistExtras(){
    const obPrev = readOb();
    const slabObj = getSlab(profSlabState.mode, profSlabState.id);
    const benList = document.getElementById("profBenList");
    const beneficiaries = benList ? Array.from(benList.querySelectorAll(".wbhs-ob-ben-row")).map(r => ({
      relation: r.querySelector(".ob-ben-rel").value,
      blood_group: r.querySelector(".ob-ben-bg").value,
      dob: (r.querySelector(".ob-ben-dob")?.value || "").trim(),
      name: r.querySelector(".ob-ben-name").value.trim()
    })) : (obPrev.beneficiaries || []);

    const mobile = cleanPhone(document.getElementById("profMobile")?.value || "");
    const user_type = document.getElementById("profUserType")?.value || "";
    const department = document.getElementById("profDepartment")?.value || "";
    const designation = (document.getElementById("profDesignation")?.value || "").trim();

    const obData = {
      ...obPrev, mobile, user_type, department, designation,
      slab: { mode: profSlabState.mode, id: profSlabState.id, label: slabObj.label },
      entitlement: { govt_pay_bed: slabObj.govt, tmc_cnci: slabObj.tmc, private_hco: slabObj.pvt },
      beneficiaries,
      updated_at: new Date().toISOString()
    };
    try { localStorage.setItem(OB_DATA_KEY, JSON.stringify(obData)); } catch(e){}
    try {
      const p = readProf();
      p.mobile = mobile; p.user_type = user_type; p.department = department; p.designation = designation;
      localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(p));
    } catch(e){}
    try {
      if (window.atySupabase) {
        const { data } = await window.atySupabase.auth.getSession();
        const u = data && data.session && data.session.user;
        if (u && !u.is_anonymous) {
          await window.atySupabase.from("wbhs_user_profiles").upsert({
            user_id: u.id, mobile: mobile || null, user_type: user_type || null,
            department: department || null, designation: designation || null,
            updated_at: new Date().toISOString()
          }, { onConflict:"user_id" });
          await window.atySupabase.auth.updateUser({ data: { wbhs_onboarding: obData } });
        }
      }
    } catch(e){}
    renderRingCard();
  }

  function applyV137Profile(){
    // 0. Hide irrelevant "Health & WBHS Interests" heading + chips
    document.querySelectorAll(".wbhs-prof-subhead").forEach(el => {
      if (el.textContent.toLowerCase().includes("interests")) el.classList.add("wbhs-v137-hide-interests");
    });

    // 1. Disable browser autocomplete history popup on Designation (no "Assistant" popup!)
    ["profDesignation","obDesignation"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.placeholder = "";
        el.setAttribute("autocomplete", "new-password");
        el.setAttribute("data-lpignore", "true");
        el.setAttribute("name", id + "_nofill");
      }
    });

    // 2. Render circular completion ring
    renderRingCard();

    // 3. Safely inject Bed Entitlement & Family Beneficiaries BEFORE .wbhs-prof-save-row
    const form = document.getElementById("wbhsProfForm");
    if (form && !document.getElementById("wbhsV136ProfExtras")) {
      const ob = readOb();
      profSlabState = (ob.slab && ob.slab.id) ? { mode: ob.slab.mode || "employee", id: ob.slab.id } : { mode:"employee", id:"e1" };
      const sec = document.createElement("div");
      sec.id = "wbhsV136ProfExtras";
      sec.innerHTML =
        `<div class="wbhs-v136-prof-sec">` +
          `<h4><i class="fa-solid fa-bed" style="color:#6d28d9"></i> Hospital Accommodation Entitlement</h4>` +
          `<div id="profSlabWidget"></div>` +
        `</div>` +
        `<div class="wbhs-v136-prof-sec">` +
          `<h4><i class="fa-solid fa-users" style="color:#6d28d9"></i> Family Beneficiaries (Optional)</h4>` +
          `<div id="profBenList"></div>` +
          `<button type="button" class="wbhs-ob-add-btn" id="profAddBenBtn">+ Add Family Beneficiary</button>` +
          `<div style="font-size:11px;color:#64748b;margin-top:6px"><i class="fa-solid fa-shield-heart" style="color:#16a34a"></i> No Aadhaar, GPF, HRMS ID, or PDF upload required.</div>` +
        `</div>`;

      const saveRow = form.querySelector(".wbhs-prof-save-row");
      if (saveRow && saveRow.parentNode === form) {
        form.insertBefore(sec, saveRow);
      } else {
        form.appendChild(sec);
      }
      renderSlab("profSlabWidget", profSlabState);
      const benList = document.getElementById("profBenList");
      const bens = Array.isArray(ob.beneficiaries) ? ob.beneficiaries : [];
      bens.forEach(b => benList.appendChild(makeBenRow(b)));
      document.getElementById("profAddBenBtn").onclick = () => benList.appendChild(makeBenRow({}));

      form.addEventListener("submit", () => { setTimeout(persistExtras, 200); });
    }

    // 4. Split "Save Profile & Find Nearest Hospitals" into 2 separate buttons
    const saveBtn = document.getElementById("wbhsProfSaveBtn");
    if (saveBtn) {
      saveBtn.textContent = "Save Profile";
      const row = saveBtn.closest(".wbhs-prof-save-row");
      if (false && row && !document.getElementById("wbhsV137NearestBtn")) {
        const nb = document.createElement("button");
        nb.type = "button";
        nb.id = "wbhsV137NearestBtn";
        nb.className = "wbhs-v137-nearest-btn";
        nb.innerHTML = '<i class="fa-solid fa-hospital"></i> Find Nearest Hospitals &rarr;';
        nb.onclick = () => {
          if (typeof showPage === "function") showPage("hospitals");
          else window.location.href = "/wbhs-hospitals/";
        };
        saveBtn.insertAdjacentElement("afterend", nb);
      }
    }

    // 5. Add live Address Autocomplete suggestions (OpenStreetMap Nominatim, India / West Bengal)
    const addrInput = null;
    if (addrInput && !addrInput.dataset.wbhsAcBound) {
      addrInput.dataset.wbhsAcBound = "1";
      addrInput.setAttribute("autocomplete", "off");
      const wrap = document.createElement("div");
      wrap.className = "wbhs-v137-addr-wrap";
      addrInput.parentNode.insertBefore(wrap, addrInput);
      wrap.appendChild(addrInput);

      const pop = document.createElement("div");
      pop.className = "wbhs-v137-addr-pop";
      pop.hidden = true;
      wrap.appendChild(pop);

      let timer = null;
      let ctrl = null;
      addrInput.addEventListener("input", () => {
        const q = addrInput.value.trim();
        if (timer) clearTimeout(timer);
        if (q.length < 3) { pop.hidden = true; pop.innerHTML = ""; return; }
        timer = setTimeout(async () => {
          if (ctrl) ctrl.abort();
          ctrl = new AbortController();
          try {
            const url = "about:blank#disabled-nominatim??format=json&limit=5&countrycodes=in&addressdetails=1&q=" + encodeURIComponent(q + ", West Bengal");
            const res = await fetch(url, { signal: ctrl.signal, headers: { "Accept": "application/json" } });
            const items = await res.json();
            if (!Array.isArray(items) || !items.length) { pop.hidden = true; pop.innerHTML = ""; return; }
            pop.innerHTML = items.map((it, idx) =>
              `<div class="wbhs-v137-addr-item" data-idx="${idx}"><i class="fa-solid fa-location-dot"></i><span>${esc(it.display_name)}</span></div>`
            ).join("");
            pop.hidden = false;
            pop.querySelectorAll(".wbhs-v137-addr-item").forEach(el => {
              el.onclick = () => {
                const it = items[Number(el.dataset.idx)];
                addrInput.value = it.display_name;
                pop.hidden = true;
                try {
                  const p = readProf();
                  p.home_address = it.display_name;
                  p.home_lat = parseFloat(it.lat);
                  p.home_lng = parseFloat(it.lon);
                  localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(p));
                } catch(e){}
              };
            });
          } catch(e) { pop.hidden = true; }
        }, 380);
      });
      document.addEventListener("click", (e) => {
        if (!wrap.contains(e.target)) pop.hidden = true;
      });
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyV137Profile();
    setTimeout(applyV137Profile, 600);
    setTimeout(applyV137Profile, 1600);
  });
})();

;
/* id="wbhs-v139-controller" */

(function(){
  "use strict";
  const OB_DATA_KEY = "wbhs_onboarding_data_v1";
  const RELATIONS = ["Self","Wife","Husband","Son","Daughter","Father","Mother","Dependent"];
  const BLOOD_GROUPS = ["A+","A-","B+","B-","O+","O-","AB+","AB-"];

  function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function readOb(){ try { return JSON.parse(localStorage.getItem(OB_DATA_KEY) || "{}") || {}; } catch(e){ return {}; } }
  function readProf(){ try { return JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {}; } catch(e){ return {}; } }
  function cleanPhone(v){ return String(v||"").replace(/\D/g,"").slice(-10); }

  function saveObPatch(patch){
    const cur = readOb();
    const next = Object.assign({}, cur, patch, { updated_at: new Date().toISOString() });
    try { localStorage.setItem(OB_DATA_KEY, JSON.stringify(next)); } catch(e){}
    return next;
  }

  // Build crisp Beneficiary Row with clean placeholders (NO "Unknown" pre-selected!) + DOB
  function makeBenRowV139(data){
    data = data || {};
    const row = document.createElement("div");
    row.className = "wbhs-v139-ben-row wbhs-ob-ben-row";
    const rel = data.relation || "";
    const bg = (data.blood_group && data.blood_group !== "Unknown") ? data.blood_group : "";
    const dob = data.dob || "";
    const name = data.name || "";
    row.innerHTML =
      `<div class="wbhs-v139-ben-f"><span>Relation (Optional)</span>` +
        `<select class="ob-ben-rel"><option value="">Select Relation</option>` +
        RELATIONS.map(r=>`<option value="${esc(r)}"${r===rel?" selected":""}>${esc(r)}</option>`).join("") +
        `</select></div>` +
      `<div class="wbhs-v139-ben-f"><span>Blood Group (Optional)</span>` +
        `<select class="ob-ben-bg"><option value="">Select Group</option>` +
        BLOOD_GROUPS.map(b=>`<option value="${esc(b)}"${b===bg?" selected":""}>${esc(b)}</option>`).join("") +
        `</select></div>` +
      `<div class="wbhs-v139-ben-f"><span>DOB (Optional)</span>` +
        `<input type="date" class="ob-ben-dob" value="${esc(dob)}" /></div>` +
      `<div class="wbhs-v139-ben-f"><span>Name (Optional)</span>` +
        `<input type="text" class="ob-ben-name" autocomplete="off" placeholder="Optional name" value="${esc(name)}" /></div>` +
      `<button type="button" class="wbhs-ob-ben-del" aria-label="Remove" style="margin-bottom:2px">×</button>`;
    row.querySelector(".wbhs-ob-ben-del").onclick = () => { if (!confirm("Remove this beneficiary?")) return; row.remove(); const _bl = document.getElementById("profBenList"); if (_bl) _bl.dataset.v190fBenDirty = "1"; };
    return row;
  }

  function readBens(listEl){
    if (!listEl) return [];
    return Array.from(listEl.querySelectorAll(".wbhs-ob-ben-row")).map(r => ({
      relation: r.querySelector(".ob-ben-rel")?.value || "",
      blood_group: r.querySelector(".ob-ben-bg")?.value || "",
      dob: r.querySelector(".ob-ben-dob")?.value || "",
      name: (r.querySelector(".ob-ben-name")?.value || "").trim()
    }));
  }

  function calcCompletion(){
    const p = readProf();
    const ob = readOb();
    const meta = (function(){
      try {
        if (window.__wbhsAuthMetaCache && typeof window.__wbhsAuthMetaCache === "object") return window.__wbhsAuthMetaCache;
        const u = window.__atyCurrentUser;
        if (u && u.user_metadata && u.user_metadata.wbhs_onboarding) return u.user_metadata.wbhs_onboarding;
      } catch(_){}
      return {};
    })();
    const um = (function(){
      try { return (window.__atyCurrentUser && window.__atyCurrentUser.user_metadata) || {}; } catch(_){ return {}; }
    })();
    const ut = String(p.user_type || ob.user_type || meta.user_type || (document.getElementById("profUserType") && document.getElementById("profUserType").value) || "").trim();
    const isGovt = (ut === "WB Govt Employee" || ut === "WB Govt Pensioner");
    const dobVal = (document.getElementById("profDob") && document.getElementById("profDob").value) || (function(){ try { return localStorage.getItem("wbhs_dob_persist_v1") || ""; } catch(e){ return ""; } })() || (typeof p !== "undefined" && p && p.dob) || (ob && ob.dob) || meta.dob || um.wbhs_dob || "";
    const hasSlabObj = function(s){
      if (!s) return false;
      if (typeof s === "string") return s.trim().length > 0;
      if (typeof s === "object") return !!(s.id || s.label || s.pay_slab);
      return false;
    };
    const hasEntObj = function(e){
      if (!e || typeof e !== "object") return false;
      return !!(e.govt_pay_bed || e.private_bed || e.private_hco || e.tmc_cnci);
    };
    const hasSlab = hasSlabObj(ob.slab) || hasSlabObj(meta.slab) || hasEntObj(ob.entitlement) || hasEntObj(meta.entitlement) || hasEntObj(p.entitlement) || !!(ob.slab_id || meta.slab_id || ob.pay_slab || meta.pay_slab);
    const bens = (Array.isArray(ob.beneficiaries) && ob.beneficiaries.length > 0) ? ob.beneficiaries : ((Array.isArray(meta.beneficiaries) && meta.beneficiaries.length > 0) ? meta.beneficiaries : []);
    const checks = [
      { key:"Name", ok: !!(p.full_name && p.full_name.trim().length >= 2) },
      { key:"Mobile (+91)", ok: cleanPhone(p.mobile || ob.mobile || meta.mobile).length === 10 },
      { key: isGovt ? "User Type / Dept" : "User Type", ok: isGovt ? !!(p.department || ob.department || meta.department) : !!ut },
      { key:"Your DOB", ok: !!dobVal }
    ];
    if (isGovt) {
      checks.push({ key:"Pay/Pension Slab", ok: hasSlab });
      checks.push({ key:"Family Beneficiary", ok: bens.length > 0 });
    }
    const done = checks.filter(c => c.ok).length;
    const pct = Math.round((done / checks.length) * 100);
    return { pct, done, total: checks.length, missing: checks.filter(c => !c.ok).map(c => c.key) };
  }

  function forceRenderRing(){
    const tab = document.getElementById("wbhsProfTabDetails");
    if (!tab) return;
    let card = document.getElementById("wbhsV136CompCard");
    if (!card) {
      card = document.createElement("div");
      card.id = "wbhsV136CompCard";
      card.className = "wbhs-v136-comp-card";
      tab.insertBefore(card, tab.firstChild);
    }
    const c = calcCompletion();
    const r = 23, circ = 2 * Math.PI * r;
    const offset = circ * (1 - c.pct / 100);
    const col = c.pct === 100 ? "#16a34a" : "#7c3aed";
    card.innerHTML =
      `<div class="wbhs-v137-ring-wrap">` +
        `<svg viewBox="0 0 56 56">` +
          `<circle cx="28" cy="28" r="${r}" fill="none" stroke="#e9d5ff" stroke-width="5.5"/>` +
          `<circle cx="28" cy="28" r="${r}" fill="none" stroke="${col}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" style="transition:stroke-dashoffset .4s ease"/>` +
        `</svg>` +
        `<span class="wbhs-v137-ring-txt" style="color:${c.pct===100?"#15803d":"#3b0764"}">${c.pct}%</span>` +
      `</div>` +
      `<div class="wbhs-v137-comp-body">` +
        `<div class="wbhs-v136-comp-top" style="margin-bottom:5px"><span>${c.pct===100?"Profile Complete!":"Profile Completion"}</span><span style="color:${col}">${c.done}/${c.total} done</span></div>` +
        `<div class="wbhs-v136-comp-bar"><div class="wbhs-v136-comp-fill" style="width:${c.pct}%;background:${col}"></div></div>` +
        `<div class="wbhs-v136-comp-sub">${c.pct===100?"Everything looks great — Ask Aty can personalize your WBHS answers.":"Remaining: <strong>"+esc(c.missing.join(", "))+"</strong>"}</div>` +
      `</div>`;
  }

  function upgradeSignOutModal(){
    const m = document.getElementById("wbhsSignOutConfirmModal");
    if (!m || m.dataset.wbhsV139 === "1") return;
    m.dataset.wbhsV139 = "1";
    const card = m.querySelector(".wbhs-auth-card");
    if (!card) return;
    card.style.maxWidth = "400px";
    card.innerHTML =
      `<div style="width:50px;height:50px;margin:0 auto 10px;border-radius:999px;background:#f5f3ff;color:#6d28d9;display:flex;align-items:center;justify-content:center;font-size:22px;"><i class="fa-solid fa-heart-crack"></i></div>` +
      `<h3 id="wbhsSignOutTitle" style="margin:0 0 6px;font-size:17px;font-weight:800;color:#2e1065;">We're sorry to see you go!</h3>` +
      `<p style="margin:0 0 12px;font-size:12.5px;color:#475569;line-height:1.4">If you sign out now, you'll miss out on:</p>` +
      `<ul class="wbhs-v139-so-list">` +
        `<li><i class="fa-solid fa-sparkles"></i><span><strong>+10 extra daily Ask Aty AI questions</strong> (drops from 15/day to 5/day)</span></li>` +
        `<li><i class="fa-solid fa-file-pdf"></i><span><strong>Instant WBHS Order PDF downloads</strong> (requires sign-in)</span></li>` +
        `<li><i class="fa-solid fa-bookmark"></i><span><strong>Your Saved Hospitals, Doctors, GOs &amp; chat history</strong></span></li>` +
        `<li><i class="fa-solid fa-bed"></i><span><strong>Your Bed Entitlement &amp; Family Beneficiary profile</strong></span></li>` +
      `</ul>` +
      `<div style="display:grid;grid-template-columns:1.25fr 1fr;gap:10px;">` +
        `<button type="button" onclick="document.getElementById('wbhsSignOutConfirmModal').hidden=true" style="padding:11px 14px;border-radius:12px;border:0;background:linear-gradient(135deg,#6d28d9,#4c1d95);color:#fff;font-weight:700;font-size:13px;cursor:pointer;">Stay Signed In</button>` +
        `<button type="button" onclick="wbhsConfirmSignOut()" style="padding:11px 14px;border-radius:12px;border:1.5px solid #e2e8f0;background:#fff;color:#64748b;font-weight:700;font-size:13px;cursor:pointer;">Sign Out Now</button>` +
      `</div>`;
  }

  function applyV139(){
    forceRenderRing();
    upgradeSignOutModal();

    // 1. Make Home Address field full width
    const addr = document.getElementById("profHomeAddr");
    if (addr) {
      const lbl = addr.closest("label");
      if (lbl) lbl.classList.add("wbhs-v139-addr-full");
      // Replace input listener with smarter Nominatim formatter (clean title + subtitle)
      if (!addr.dataset.v139Ac) {
        addr.dataset.v139Ac = "1";
        const wrap = addr.closest(".wbhs-v137-addr-wrap");
        const pop = wrap ? wrap.querySelector(".wbhs-v137-addr-pop") : null;
        if (pop) {
          let tmr = null, ctl = null;
          addr.addEventListener("input", () => {
            const q = addr.value.trim();
            if (tmr) clearTimeout(tmr);
            if (q.length < 3) { pop.hidden = true; return; }
            tmr = setTimeout(async () => {
              if (ctl) ctl.abort();
              ctl = new AbortController();
              try {
                const needsWB = !/\b(wb|west bengal|kolkata|hooghly|nadia|howrah|barasat|durgapur|siliguri|asansol|7\d{5})\b/i.test(q);
                const query = needsWB ? (q + ", West Bengal") : q;
                const url = "about:blank#disabled-nominatim??format=json&limit=6&countrycodes=in&addressdetails=1&q=" + encodeURIComponent(query);
                const res = await fetch(url, { signal: ctl.signal, headers: { "Accept": "application/json" } });
                const items = await res.json();
                if (!Array.isArray(items) || !items.length) { pop.hidden = true; return; }
                pop.innerHTML = items.map((it, i) => {
                  const parts = String(it.display_name || "").split(",");
                  const title = parts.slice(0, 2).join(",").trim();
                  const sub = parts.slice(2, 5).join(",").trim();
                  return `<div class="wbhs-v137-addr-item" data-i="${i}">` +
                    `<div class="wbhs-v139-addr-main"><i class="fa-solid fa-location-dot" style="color:#7c3aed"></i><span>${esc(title)}</span></div>` +
                    (sub ? `<div class="wbhs-v139-addr-sub">${esc(sub)}</div>` : ``) +
                    `</div>`;
                }).join("");
                pop.hidden = false;
                pop.querySelectorAll(".wbhs-v137-addr-item").forEach(el => {
                  el.onclick = () => {
                    const it = items[Number(el.dataset.i)];
                    addr.value = it.display_name;
                    pop.hidden = true;
                    try {
                      const p = readProf();
                      p.home_address = it.display_name;
                      p.home_lat = parseFloat(it.lat);
                      p.home_lng = parseFloat(it.lon);
                      localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(p));
                    } catch(e){}
                  };
                });
              } catch(e) { pop.hidden = true; }
            }, 350);
          });
        }
      }
    }

    // 2. Add User DOB (Optional) inside Profile grid right after Designation
    const desEl = document.getElementById("profDesignation");
    if (desEl && !document.getElementById("profDob")) {
      const desLbl = desEl.closest("label");
      if (desLbl && desLbl.parentNode) {
        const dobLbl = document.createElement("label");
        dobLbl.innerHTML = 'Date of Birth (Optional)<input type="date" id="profDob" />';
        desLbl.insertAdjacentElement("afterend", dobLbl);
        const ob = readOb();
        document.getElementById("profDob").value = ob.dob || "";
      }
    }

    // 3. Upgrade Beneficiary rows inside Profile page to clean placeholder + DOB rows
    const profBenList = document.getElementById("profBenList");
    const profAddBtn = document.getElementById("profAddBenBtn");
    if (profBenList && profAddBtn && !profBenList.dataset.v139Upgraded) {
      profBenList.dataset.v139Upgraded = "1";
      const ob = readOb();
      profBenList.innerHTML = "";
      (Array.isArray(ob.beneficiaries) ? ob.beneficiaries : []).forEach(b => profBenList.appendChild(makeBenRowV139(b)));
      profAddBtn.onclick = () => profBenList.appendChild(makeBenRowV139({}));
    }

    // Hook Profile form submit to also persist DOB + updated Beneficiaries
    const form = document.getElementById("wbhsProfForm");
    if (form && !form.dataset.v139SaveHook) {
      form.dataset.v139SaveHook = "1";
      const dobInputNow = document.getElementById("profDob");
      if (dobInputNow && !dobInputNow.dataset.v190fDobBound) {
        dobInputNow.dataset.v190fDobBound = "1";
        const persistDobNow = () => {
          const v = dobInputNow.value || "";
          saveObPatch({ dob: v });
          try { const pCur = readProf(); pCur.dob = v; localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(pCur)); } catch(e){}
          forceRenderRing();
        };
        dobInputNow.addEventListener("input", persistDobNow);
        dobInputNow.addEventListener("change", persistDobNow);
      }
      form.addEventListener("submit", () => {
        const dob = document.getElementById("profDob")?.value || readOb().dob || "";
        const bens = readBens(document.getElementById("profBenList"));
        const obNext = saveObPatch({ dob, beneficiaries: bens });
        try { const pCur = readProf(); if (dob) pCur.dob = dob; localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(pCur)); } catch(e){}
        (async () => {
          try {
            if (window.atySupabase) {
              const { data } = await window.atySupabase.auth.getSession();
              const u = data && data.session && data.session.user;
              if (u && !u.is_anonymous) await window.atySupabase.auth.updateUser({ data: { wbhs_onboarding: obNext } });
            }
          } catch(e){}
          const dEl = document.getElementById("profDob");
          if (dEl && dob && !dEl.value) dEl.value = dob;
          forceRenderRing();
        })();
      });
    }
  }

  // Upgrade Onboarding modal too (add User DOB + clean Beneficiary placeholders)
  const prevOpen = window.wbhsOpenOnboardingModal;
  if (typeof prevOpen === "function") {
    window.wbhsOpenOnboardingModal = function(prefill){
      prevOpen(prefill);
      const modal = document.getElementById("wbhsOnboardingModal");
      if (!modal) return;
      const ob = readOb();
      if (!document.getElementById("obDob")) {
        const desInp = document.getElementById("obDesignation");
        const desLbl = desInp ? desInp.closest("label") : null;
        if (desLbl) {
          const dl = document.createElement("label");
          dl.className = "wbhs-ob-field";
          dl.innerHTML = 'Your Date of Birth (Optional)<input type="date" id="obDob" />';
          desLbl.insertAdjacentElement("afterend", dl);
        }
      }
      const obDob = document.getElementById("obDob");
      if (obDob) obDob.value = ob.dob || "";

      const obList = document.getElementById("obBenList");
      const obAdd = document.getElementById("obAddBenBtn");
      if (obList && obAdd) {
        obList.innerHTML = "";
        (Array.isArray(ob.beneficiaries) ? ob.beneficiaries : []).forEach(b => obList.appendChild(makeBenRowV139(b)));
        obAdd.onclick = () => obList.appendChild(makeBenRowV139({}));
      }

      const saveBtn = document.getElementById("wbhsObSaveBtn");
      if (saveBtn) {
        const prevClick = saveBtn.onclick;
        saveBtn.onclick = async function(ev){
          const dob = document.getElementById("obDob")?.value || "";
          const bens = readBens(document.getElementById("obBenList"));
          saveObPatch({ dob, beneficiaries: bens });
          if (typeof prevClick === "function") await prevClick.call(this, ev);
          forceRenderRing();
        };
      }
    };
  }

  document.addEventListener("DOMContentLoaded", () => {
    applyV139();
    setTimeout(applyV139, 700);
    setTimeout(applyV139, 1800);
    setInterval(() => {
      const p = document.getElementById("wbhsProfTabDetails");
      if (p && !p.hidden && p.offsetParent !== null) {
        const c = document.getElementById("wbhsV136CompCard");
        if (!c || !c.innerHTML.trim()) forceRenderRing();
        if (!document.getElementById("profDob")) applyV139();
      }
    }, 1000);
  });
})();

;
/* id="wbhs-v140-stepper-controller" */

(function(){
  "use strict";
  const OB_KEY_PREFIX = "wbhs_ob_done_v1_";
  const OB_DATA_KEY = "wbhs_onboarding_data_v1";

  function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function readOb(){ try { return JSON.parse(localStorage.getItem(OB_DATA_KEY) || "{}") || {}; } catch(e){ return {}; } }
  function readProf(){ try { return JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {}; } catch(e){ return {}; } }
  function cleanPhone(v){ return String(v||"").replace(/\D/g,"").slice(-10); }

  function calcCompletion(){
    const p = readProf();
    const ob = readOb();
    const meta = (function(){
      try {
        if (window.__wbhsAuthMetaCache && typeof window.__wbhsAuthMetaCache === "object") return window.__wbhsAuthMetaCache;
        const u = window.__atyCurrentUser;
        if (u && u.user_metadata && u.user_metadata.wbhs_onboarding) return u.user_metadata.wbhs_onboarding;
      } catch(_){}
      return {};
    })();
    const um = (function(){
      try { return (window.__atyCurrentUser && window.__atyCurrentUser.user_metadata) || {}; } catch(_){ return {}; }
    })();
    const ut = String(p.user_type || ob.user_type || meta.user_type || (document.getElementById("profUserType") && document.getElementById("profUserType").value) || "").trim();
    const isGovt = (ut === "WB Govt Employee" || ut === "WB Govt Pensioner");
    const dobVal = (document.getElementById("profDob") && document.getElementById("profDob").value) || (function(){ try { return localStorage.getItem("wbhs_dob_persist_v1") || ""; } catch(e){ return ""; } })() || (typeof p !== "undefined" && p && p.dob) || (ob && ob.dob) || meta.dob || um.wbhs_dob || "";
    const hasSlabObj = function(s){
      if (!s) return false;
      if (typeof s === "string") return s.trim().length > 0;
      if (typeof s === "object") return !!(s.id || s.label || s.pay_slab);
      return false;
    };
    const hasEntObj = function(e){
      if (!e || typeof e !== "object") return false;
      return !!(e.govt_pay_bed || e.private_bed || e.private_hco || e.tmc_cnci);
    };
    const hasSlab = hasSlabObj(ob.slab) || hasSlabObj(meta.slab) || hasEntObj(ob.entitlement) || hasEntObj(meta.entitlement) || hasEntObj(p.entitlement) || !!(ob.slab_id || meta.slab_id || ob.pay_slab || meta.pay_slab);
    const bens = (Array.isArray(ob.beneficiaries) && ob.beneficiaries.length > 0) ? ob.beneficiaries : ((Array.isArray(meta.beneficiaries) && meta.beneficiaries.length > 0) ? meta.beneficiaries : []);
    const checks = [
      { key:"Name", ok: !!(p.full_name && p.full_name.trim().length >= 2) },
      { key:"Mobile (+91)", ok: cleanPhone(p.mobile || ob.mobile || meta.mobile).length === 10 },
      { key: isGovt ? "User Type / Dept" : "User Type", ok: isGovt ? !!(p.department || ob.department || meta.department) : !!ut },
      { key:"Your DOB", ok: !!dobVal }
    ];
    if (isGovt) {
      checks.push({ key:"Pay/Pension Slab", ok: hasSlab });
      checks.push({ key:"Family Beneficiary", ok: bens.length > 0 });
    }
    const done = checks.filter(c => c.ok).length;
    const pct = Math.round((done / checks.length) * 100);
    return { pct, done, total: checks.length, missing: checks.filter(c => !c.ok).map(c => c.key) };
  }

  // Always upgrade #wbhsV136CompCard to crisp SVG Circular Ring + Bar
  function ensureRingCard(){
    const tab = document.getElementById("wbhsProfTabDetails");
    if (!tab) return;
    let card = document.getElementById("wbhsV136CompCard");
    if (!card) {
      card = document.createElement("div");
      card.id = "wbhsV136CompCard";
      card.className = "wbhs-v136-comp-card";
      tab.insertBefore(card, tab.firstChild);
    }
    const c = calcCompletion();
    const r = 23, circ = 2 * Math.PI * r;
    const offset = circ * (1 - c.pct / 100);
    const col = c.pct === 100 ? "#16a34a" : "#7c3aed";
    const key = c.pct + "|" + c.done + "|" + c.missing.join(",");
    if (card.dataset.v140Key === key && card.querySelector("svg")) return;
    card.dataset.v140Key = key;

    card.innerHTML =
      `<div class="wbhs-v137-ring-wrap">` +
        `<svg viewBox="0 0 56 56">` +
          `<circle cx="28" cy="28" r="${r}" fill="none" stroke="#e9d5ff" stroke-width="5.5"/>` +
          `<circle cx="28" cy="28" r="${r}" fill="none" stroke="${col}" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" style="transition:stroke-dashoffset .4s ease"/>` +
        `</svg>` +
        `<span class="wbhs-v137-ring-txt" style="color:${c.pct===100?"#15803d":"#3b0764"}">${c.pct}%</span>` +
      `</div>` +
      `<div class="wbhs-v137-comp-body">` +
        `<div class="wbhs-v136-comp-top" style="margin-bottom:5px;display:flex;justify-content:space-between;align-items:center;font-size:12.5px;font-weight:800;color:#3b0764">` +
          `<span>${c.pct===100?"Profile Complete!":"Profile Completion"}</span>` +
          `<span style="color:${col}">${c.done}/${c.total} done</span>` +
        `</div>` +
        `<div class="wbhs-v136-comp-bar" style="height:8px;background:#e9d5ff;border-radius:999px;overflow:hidden">` +
          `<div class="wbhs-v136-comp-fill" style="height:100%;width:${c.pct}%;background:${col};border-radius:999px;transition:width .3s ease"></div>` +
        `</div>` +
        `<div class="wbhs-v136-comp-sub" style="margin-top:6px;font-size:11.5px;color:#5b21b6">${c.pct===100?"Everything looks great — Ask Aty can now personalize your WBHS answers.":"Remaining: <strong>"+esc(c.missing.join(", "))+"</strong>"}</div>` +
      `</div>`;
  }

  // Upgrade Onboarding Modal into crystal-clear 2-step flow:
  // Step 1: Google info + Mobile (+91) -> [Skip for now] (saves ONLY Google+Mobile, NO fake defaults!) or [Continue ->]
  // Step 2: Dept / Designation / DOB / Slab / Beneficiaries -> [<- Back] and [Save Details]
  const prevOpen = window.wbhsOpenOnboardingModal;
  if (typeof prevOpen === "function") {
    window.wbhsOpenOnboardingModal = function(prefill){
      prevOpen(prefill);
      const modal = document.getElementById("wbhsOnboardingModal");
      if (!modal) return;
      const card = modal.querySelector(".wbhs-ob-card");
      if (!card) return;

      // Remove old step bar if re-opening
      const oldSteps = card.querySelector(".wbhs-v140-steps");
      if (oldSteps) oldSteps.remove();
      const oldChip = card.querySelector(".wbhs-v140-google-chip");
      if (oldChip) oldChip.remove();

      // Add step indicator
      const steps = document.createElement("div");
      steps.className = "wbhs-v140-steps";
      steps.innerHTML =
        `<div class="wbhs-v140-step-pill active" id="obStepPill1">1. Basic &amp; Mobile</div>` +
        `<div class="wbhs-v140-step-pill" id="obStepPill2">2. WBHS Details</div>`;
      const priv = card.querySelector(".wbhs-ob-privacy");
      if (priv) priv.insertAdjacentElement("beforebegin", steps);

      // Show captured Google email/name chip
      const p = readProf();
      const chip = document.createElement("div");
      chip.className = "wbhs-v140-google-chip";
      chip.innerHTML = `<i class="fa-solid fa-circle-check"></i><div><strong>${esc(p.full_name || "Google Account Connected")}</strong><br/><span style="font-size:11.5px;color:#64748b">${esc(p.email || "Signed in via Google")}</span></div>`;
      if (priv) priv.insertAdjacentElement("afterend", chip);

      // Group Step 1 elements (mobile) vs Step 2 elements (everything else)
      const mobileWrap = document.getElementById("obMobileWrap");
      const step2Els = [];
      const deptWrap = document.getElementById("obDeptWrap");
      if (deptWrap) step2Els.push(deptWrap);
      const grid = card.querySelector(".wbhs-ob-grid");
      if (grid) step2Els.push(grid);
      card.querySelectorAll(".wbhs-ob-sec").forEach(s => step2Els.push(s));

      const skipBtn = document.getElementById("wbhsObSkipBtn");
      const saveBtn = document.getElementById("wbhsObSaveBtn");
      const actions = card.querySelector(".wbhs-ob-actions");

      // Create Continue -> & <- Back buttons if not present
      let contBtn = document.getElementById("wbhsV140ContBtn");
      if (!contBtn && actions) {
        contBtn = document.createElement("button");
        contBtn.type = "button";
        contBtn.id = "wbhsV140ContBtn";
        contBtn.className = "wbhs-ob-save";
        contBtn.innerHTML = "Continue &rarr;";
        actions.appendChild(contBtn);
      }
      let backBtn = document.getElementById("wbhsV140BackBtn");
      if (!backBtn && actions) {
        backBtn = document.createElement("button");
        backBtn.type = "button";
        backBtn.id = "wbhsV140BackBtn";
        backBtn.className = "wbhs-v140-back-btn";
        backBtn.innerHTML = "&larr; Back";
        actions.insertBefore(backBtn, actions.firstChild);
      }

      function setStep(n){
        const p1 = document.getElementById("obStepPill1");
        const p2 = document.getElementById("obStepPill2");
        if (n === 1) {
          p1?.classList.add("active"); p2?.classList.remove("active");
          if (mobileWrap) mobileWrap.classList.remove("wbhs-v140-hidden");
          step2Els.forEach(el => el.classList.add("wbhs-v140-hidden"));
          if (skipBtn) { skipBtn.classList.remove("wbhs-v140-hidden"); skipBtn.textContent = "Skip for now"; }
          if (contBtn) contBtn.classList.remove("wbhs-v140-hidden");
          if (backBtn) backBtn.classList.add("wbhs-v140-hidden");
          if (saveBtn) saveBtn.classList.add("wbhs-v140-hidden");
        } else {
          p1?.classList.remove("active"); p2?.classList.add("active");
          if (mobileWrap) mobileWrap.classList.add("wbhs-v140-hidden");
          step2Els.forEach(el => el.classList.remove("wbhs-v140-hidden"));
          if (skipBtn) skipBtn.classList.add("wbhs-v140-hidden");
          if (contBtn) contBtn.classList.add("wbhs-v140-hidden");
          if (backBtn) backBtn.classList.remove("wbhs-v140-hidden");
          if (saveBtn) { saveBtn.classList.remove("wbhs-v140-hidden"); saveBtn.textContent = "Save Details"; }
        }
      }

      setStep(1);

      if (contBtn) {
        contBtn.onclick = () => {
          const mob = cleanPhone(document.getElementById("obMobileInput")?.value || "");
          const errEl = document.getElementById("obMobileErr");
          if (mob.length > 0 && !/^[6-9]\d{9}$/.test(mob)) {
            if (errEl) errEl.style.display = "block";
            return;
          }
          if (errEl) errEl.style.display = "none";
          setStep(2);
        };
      }
      if (backBtn) backBtn.onclick = () => setStep(1);

      // SKIP FOR NOW: Save ONLY Google info + Mobile (if typed), NEVER save fake defaults!
      if (skipBtn) {
        skipBtn.onclick = async () => {
          const mob = cleanPhone(document.getElementById("obMobileInput")?.value || "");
          const validMob = /^[6-9]\d{9}$/.test(mob) ? mob : "";
          try {
            if (validMob) {
              const curP = readProf(); curP.mobile = validMob;
              localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(curP));
              const curOb = readOb(); curOb.mobile = validMob;
              localStorage.setItem(OB_DATA_KEY, JSON.stringify(curOb));
            }
            if (window.atySupabase) {
              const { data } = await window.atySupabase.auth.getSession();
              const u = data && data.session && data.session.user;
              if (u && !u.is_anonymous) {
                localStorage.setItem(OB_KEY_PREFIX + u.id, "skipped");
                if (validMob) {
                  await window.atySupabase.from("wbhs_user_profiles").upsert({
                    user_id: u.id, mobile: validMob, updated_at: new Date().toISOString()
                  }, { onConflict: "user_id" });
                }
              }
            }
          } catch(e){}
          modal.hidden = true;
          ensureRingCard();
        };
      }

      // SAVE DETAILS (Step 2): Mark slab_saved = true so completion % accurately updates
      if (saveBtn) {
        const origSave = saveBtn.onclick;
        saveBtn.onclick = async function(ev){
          const curOb = readOb();
          curOb.slab_saved = true;
          try { localStorage.setItem(OB_DATA_KEY, JSON.stringify(curOb)); } catch(e){}
          if (typeof origSave === "function") await origSave.call(this, ev);
          ensureRingCard();
        };
      }
    };
  }

  // Mark slab_saved = true when saving from Profile page too
  document.addEventListener("DOMContentLoaded", () => {
    ensureRingCard();
    setTimeout(ensureRingCard, 700);
    setTimeout(() => {
      ensureRingCard();
      const form = document.getElementById("wbhsProfForm");
      if (form && !form.dataset.v140Hook) {
        form.dataset.v140Hook = "1";
        form.addEventListener("submit", () => {
          const curOb = readOb();
          curOb.slab_saved = true;
          try { localStorage.setItem(OB_DATA_KEY, JSON.stringify(curOb)); } catch(e){}
          setTimeout(ensureRingCard, 450);
        });
      }
    }, 1500);
    setInterval(() => {
      const p = document.getElementById("wbhsProfTabDetails");
      if (p && !p.hidden && p.offsetParent !== null) ensureRingCard();
    }, 1000);
  });
})();

;
/* id="wbhs-v141-local-wb-autocomplete" */

(function(){
  "use strict";
  // Zero-cost, instant offline West Bengal Districts & major towns/localities (plus dynamic live WBHS Hospital cities!)
  const WB_PLACES = [
    ["Salt Lake / Bidhannagar","Kolkata",22.5867,88.4178,"Area"],
    ["Park Street","Kolkata",22.5535,88.3525,"Area"],
    ["Alipore","Kolkata",22.5322,88.3324,"Area"],
    ["Ballygunge","Kolkata",22.5280,88.3659,"Area"],
    ["Behala","Kolkata",22.4981,88.3108,"Area"],
    ["Jadavpur","Kolkata",22.4989,88.3717,"Area"],
    ["Tollygunge","Kolkata",22.4998,88.3489,"Area"],
    ["Garia","Kolkata",22.4631,88.3935,"Area"],
    ["Kasba / Ruby","Kolkata",22.5150,88.3990,"Area"],
    ["New Town / Rajarhat","North 24 Parganas",22.5958,88.4795,"Area"],
    ["Dum Dum","North 24 Parganas",22.6420,88.4312,"Area"],
    ["Barasat","North 24 Parganas",22.7248,88.4789,"HQ"],
    ["Barrackpore","North 24 Parganas",22.7674,88.3883,"Town"],
    ["Basirhat","North 24 Parganas",22.6574,88.8672,"Town"],
    ["Bangaon","North 24 Parganas",23.0435,88.8318,"Town"],
    ["Habra","North 24 Parganas",22.8434,88.6500,"Town"],
    ["Naihati","North 24 Parganas",22.8895,88.4220,"Town"],
    ["Kanchrapara","North 24 Parganas",22.9442,88.4494,"Town"],
    ["Madhyamgram","North 24 Parganas",22.6924,88.4470,"Town"],
    ["Bandel","Hooghly",22.9278,88.3761,"Town"],
    ["Chinsurah / Hooghly","Hooghly",22.9012,88.3900,"HQ"],
    ["Chandannagar","Hooghly",22.8671,88.3674,"Town"],
    ["Serampore","Hooghly",22.7533,88.3426,"Town"],
    ["Uttarpara","Hooghly",22.6606,88.3474,"Town"],
    ["Rishra","Hooghly",22.7186,88.3522,"Town"],
    ["Konnagar","Hooghly",22.7000,88.3500,"Town"],
    ["Dankuni","Hooghly",22.6774,88.2943,"Town"],
    ["Arambagh","Hooghly",22.8833,87.7833,"Town"],
    ["Tarakeswar","Hooghly",22.8886,88.0125,"Town"],
    ["Singur","Hooghly",22.8117,88.2342,"Town"],
    ["Mogra / Tribeni","Hooghly",22.9904,88.4040,"Town"],
    ["Howrah / Nabanna","Howrah",22.5958,88.2636,"HQ"],
    ["Shibpur","Howrah",22.5673,88.3168,"Area"],
    ["Bally","Howrah",22.6500,88.3400,"Town"],
    ["Uluberia","Howrah",22.4744,88.1000,"Town"],
    ["Baruipur","South 24 Parganas",22.3596,88.4317,"Town"],
    ["Diamond Harbour","South 24 Parganas",22.1927,88.1895,"Town"],
    ["Sonarpur","South 24 Parganas",22.4375,88.4267,"Town"],
    ["Canning","South 24 Parganas",22.3130,88.6650,"Town"],
    ["Kakdwip","South 24 Parganas",21.8760,88.1853,"Town"],
    ["Ranaghat","Nadia",23.1755,88.5674,"Town"],
    ["Kalyani","Nadia",22.9751,88.4345,"Town"],
    ["Krishnanagar","Nadia",23.4013,88.5021,"HQ"],
    ["Chakdaha","Nadia",23.0764,88.5180,"Town"],
    ["Santipur","Nadia",23.2528,88.4348,"Town"],
    ["Nabadwip","Nadia",23.4088,88.3657,"Town"],
    ["Tehatta","Nadia",23.7243,88.5260,"Town"],
    ["Bardhaman / Burdwan","Purba Bardhaman",23.2324,87.8615,"HQ"],
    ["Katwa","Purba Bardhaman",23.6438,88.1286,"Town"],
    ["Kalna","Purba Bardhaman",23.2188,88.3650,"Town"],
    ["Memari","Purba Bardhaman",23.1725,88.0956,"Town"],
    ["Durgapur","Paschim Bardhaman",23.5204,87.3119,"City"],
    ["Asansol","Paschim Bardhaman",23.6739,86.9524,"HQ"],
    ["Raniganj","Paschim Bardhaman",23.6197,87.1277,"Town"],
    ["Siliguri","Darjeeling",26.7271,88.3953,"City"],
    ["Darjeeling","Darjeeling",27.0410,88.2663,"HQ"],
    ["Kurseong","Darjeeling",26.8821,88.2789,"Town"],
    ["Kalimpong","Kalimpong",27.0594,88.4695,"HQ"],
    ["Jalpaiguri","Jalpaiguri",26.5435,88.7196,"HQ"],
    ["Alipurduar","Alipurduar",26.4892,89.5271,"HQ"],
    ["Cooch Behar","Cooch Behar",26.3452,89.4482,"HQ"],
    ["Malda / English Bazar","Malda",25.0108,88.1411,"HQ"],
    ["Raiganj","Uttar Dinajpur",25.6167,88.1167,"HQ"],
    ["Balurghat","Dakshin Dinajpur",25.2248,88.7775,"HQ"],
    ["Baharampur","Murshidabad",24.1000,88.2500,"HQ"],
    ["Jangipur","Murshidabad",24.4628,88.0672,"Town"],
    ["Lalbagh / Murshidabad","Murshidabad",24.1800,88.2700,"Town"],
    ["Bolpur / Santiniketan","Birbhum",23.6687,87.6828,"Town"],
    ["Suri","Birbhum",23.9102,87.5260,"HQ"],
    ["Rampurhat","Birbhum",24.1700,87.7800,"Town"],
    ["Bankura","Bankura",23.2313,87.0784,"HQ"],
    ["Bishnupur","Bankura",23.0679,87.3199,"Town"],
    ["Purulia","Purulia",23.3322,86.3616,"HQ"],
    ["Midnapore / Medinipur","Paschim Medinipur",22.4257,87.3199,"HQ"],
    ["Kharagpur","Paschim Medinipur",22.3460,87.2320,"City"],
    ["Ghatal","Paschim Medinipur",22.6660,87.7350,"Town"],
    ["Jhargram","Jhargram",22.4550,86.9974,"HQ"],
    ["Tamluk","Purba Medinipur",22.2974,87.9235,"HQ"],
    ["Haldia","Purba Medinipur",22.0667,88.0698,"City"],
    ["Contai / Kanthi","Purba Medinipur",21.7781,87.7517,"Town"],
    ["Egra","Purba Medinipur",21.8998,87.5378,"Town"],
    ["Kolkata","Kolkata",22.5726,88.3639,"District"]
  ];

  function esc(s){return String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function readProf(){ try { return JSON.parse(localStorage.getItem("wbhs_user_profile_local_v1") || "{}") || {}; } catch(e){ return {}; } }

  // Dynamically harvest any extra City/District entries from already-loaded WBHS hospitals (0 API cost!)
  let mergedPlaces = null;
  function getAllPlaces(){
    if (mergedPlaces) return mergedPlaces;
    const map = new Map();
    WB_PLACES.forEach(p => {
      const k = (p[0] + "|" + p[1]).toLowerCase();
      map.set(k, { name:p[0], dist:p[1], lat:p[2], lng:p[3], tag:p[4] });
    });
    try {
      const pools = [window.WBHS_HOSPITALS, window.allHospitals, window.__wbhsHospitals, window.hospitalsData];
      pools.forEach(arr => {
        if (!Array.isArray(arr)) return;
        arr.forEach(h => {
          const city = String(h.city || h.town || h.locality || "").trim();
          const dist = String(h.district || "").trim();
          const lat = parseFloat(h.lat ?? h.latitude);
          const lng = parseFloat(h.lng ?? h.lon ?? h.longitude);
          if (city && dist && isFinite(lat) && isFinite(lng)) {
            const k = (city + "|" + dist).toLowerCase();
            if (!map.has(k)) map.set(k, { name:city, dist:dist, lat, lng, tag:"WBHS Area" });
          }
        });
      });
    } catch(e){}
    mergedPlaces = Array.from(map.values());
    return mergedPlaces;
  }

  function bindLocalAC(){
    const addr = document.getElementById("profHomeAddr");
    if (!addr || addr.dataset.v141LocalAc) return;
    addr.dataset.v141LocalAc = "1";
    addr.setAttribute("autocomplete", "off");
    addr.placeholder = "Type area or district (e.g. Bandel, Hooghly, Salt Lake)";

    let wrap = addr.closest(".wbhs-v137-addr-wrap");
    if (!wrap) {
      wrap = document.createElement("div");
      wrap.className = "wbhs-v137-addr-wrap";
      addr.parentNode.insertBefore(wrap, addr);
      wrap.appendChild(addr);
    }
    const pop = document.createElement("div");
    pop.className = "wbhs-v141-pop";
    pop.hidden = true;
    wrap.appendChild(pop);

    function renderMatches(q){
      const all = getAllPlaces();
      const ql = q.trim().toLowerCase();
      let hits;
      if (!ql) {
        hits = all.slice(0, 8);
      } else {
        hits = all.filter(p =>
          p.name.toLowerCase().includes(ql) ||
          p.dist.toLowerCase().includes(ql)
        ).sort((a, b) => {
          const ap = a.name.toLowerCase().startsWith(ql) ? 0 : 1;
          const bp = b.name.toLowerCase().startsWith(ql) ? 0 : 1;
          return ap - bp;
        }).slice(0, 8);
      }
      if (!hits.length) {
        pop.hidden = true;
        return;
      }
      pop.innerHTML = hits.map((p, i) =>
        `<div class="wbhs-v141-item" data-i="${i}">` +
          `<div class="wbhs-v141-left">` +
            `<i class="fa-solid fa-location-dot" style="color:#7c3aed;font-size:13px"></i>` +
            `<div><div class="wbhs-v141-title">${esc(p.name)}</div><div class="wbhs-v141-sub">${esc(p.dist)}, West Bengal</div></div>` +
          `</div>` +
          `<span class="wbhs-v141-badge">${esc(p.tag)}</span>` +
        `</div>`
      ).join("");
      pop.hidden = false;
      pop.querySelectorAll(".wbhs-v141-item").forEach(el => {
        el.onmousedown = (ev) => {
          ev.preventDefault();
          const p = hits[Number(el.dataset.i)];
          const full = `${p.name}, ${p.dist}, West Bengal`;
          addr.value = full;
          pop.hidden = true;
          try {
            const prof = readProf();
            prof.home_address = full;
            prof.home_lat = p.lat;
            prof.home_lng = p.lng;
            localStorage.setItem("wbhs_user_profile_local_v1", JSON.stringify(prof));
          } catch(e){}
        };
      });
    }

    addr.addEventListener("focus", () => renderMatches(addr.value));
    addr.addEventListener("input", () => renderMatches(addr.value));
    addr.addEventListener("blur", () => setTimeout(() => { pop.hidden = true; }, 160));
  }

  document.addEventListener("DOMContentLoaded", () => {
    bindLocalAC();
    setTimeout(bindLocalAC, 800);
    setTimeout(bindLocalAC, 2000);
  });
})();

;
/* id="wbhs-v143-1-unified-quota-and-orders" */

(function(){
  "use strict";
  // SINGLE SOURCE OF TRUTH: Backend aty-chat (consume_aty_quota RPC).
  // localStorage below is STRICTLY display-only + stores server-issued HMAC-signed guest token.
  const QUOTA_DISPLAY_KEY = "wbhs_aty_quota_display_v143_1";
  const GUEST_TOKEN_KEY   = "wbhs_aty_guest_token_v143_1"; // Server-issued HMAC-signed token (gid.exp.sig)
  const GUEST_LIMIT = 5;
  const TOTAL_LIMIT = 15;

  function istDateStr(){
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
      }).format(new Date());
    } catch(e) {
      return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    }
  }

  function readDisplay(){
    try {
      const d = JSON.parse(localStorage.getItem(QUOTA_DISPLAY_KEY) || "{}") || {};
      if (d.ist_date !== istDateStr()) {
        return { ist_date: istDateStr(), guest_used: 0, auth_used: 0, total_used: 0, remaining: GUEST_LIMIT, mode: "guest", synced: false };
      }
      return d;
    } catch(e) {
      return { ist_date: istDateStr(), guest_used: 0, auth_used: 0, total_used: 0, remaining: GUEST_LIMIT, mode: "guest", synced: false };
    }
  }

  function writeDisplay(q){
    if (!q || typeof q !== "object") return;
    const state = {
      ist_date: q.ist_date || istDateStr(),
      guest_used: Number(q.guest_used ?? 0),
      auth_used: Number(q.auth_used ?? 0),
      total_used: Number(q.total_used ?? ((Number(q.guest_used || 0)) + (Number(q.auth_used || 0)))),
      remaining: Number(q.remaining ?? 0),
      limit: Number(q.limit ?? TOTAL_LIMIT),
      mode: q.mode || (isGenuineSignedIn() ? "authenticated" : "guest"),
      synced: true
    };
    try { localStorage.setItem(QUOTA_DISPLAY_KEY, JSON.stringify(state)); } catch(e){}
    renderPill(state);
    try { if (typeof window.wbhsRenderQuotaClock === 'function') window.wbhsRenderQuotaClock(state); } catch(e){}
  }

  function readGuestToken(){
    try { return localStorage.getItem(GUEST_TOKEN_KEY) || ""; } catch(e){ return ""; }
  }
  function saveGuestToken(tok){
    if (!tok || typeof tok !== "string") return;
    try { localStorage.setItem(GUEST_TOKEN_KEY, tok); } catch(e){}
  }

  function isGenuineSignedIn(){
    try { return typeof window.wbhsIsLoggedInUser === "function" && !!window.wbhsIsLoggedInUser(); } catch(e){ return false; }
  }

  function renderPill(state){
    const pill = document.getElementById("wbhsGrQuotaPill");
    if (!pill) return;
    const s = state || readDisplay();
    if (!isGenuineSignedIn()) {
      const rem = Math.max(0, GUEST_LIMIT - (s.guest_used || 0));
      pill.textContent = rem > 0 ? `${rem}/${GUEST_LIMIT} free left` : `Sign in (+10 more)`;
      pill.title = "Server-enforced limit: 5 guest questions/day (IST). Sign in with Google for 10 more (max 15/day total).";
    } else {
      const used = s.total_used ?? ((s.guest_used || 0) + (s.auth_used || 0));
      const rem = Math.max(0, TOTAL_LIMIT - used);
      pill.textContent = rem > 0 ? `${rem}/${TOTAL_LIMIT} left today` : `Daily limit reached (00:00 IST)`;
      pill.title = "Includes carried-over guest usage for today (IST). Resets at 00:00 IST.";
    }
  }

  // Retire legacy duplicate globals so NOTHING blocks locally or increments fake localStorage counts
  window.wbhsGetGuestDailyCount = function(){ return 0; }; // Display-only retirement; backend always enforces
  window.wbhsIncrementGuestDailyCount = function(){ return 0; };
  window.wbhsV143GetQuotaDisplay = readDisplay;
  window.wbhsV143SyncQuotaFromServer = writeDisplay;

  // Intercept aty-chat & aty-orders network calls to attach signed guest token & surface server errors cleanly
  const origFetch = window.fetch.bind(window);
  window.fetch = async function(input, init){
    const urlStr = typeof input === "string" ? input : (input && input.url ? input.url : "");
    const isAtyChat = urlStr.includes("/functions/v1/aty-chat");
    const isAtyOrders = urlStr.includes("/functions/v1/aty-orders");

    if (isAtyChat) {
      const opts = Object.assign({}, init || {});
      const headers = new Headers(opts.headers || {});
      const gTok = readGuestToken();
      if (gTok) headers.set("x-wbhs-guest-token", gTok);
      opts.headers = headers;

      const res = await origFetch(input, opts);
      try {
        const hdrTok = res.headers.get("x-wbhs-guest-token");
        if (hdrTok) saveGuestToken(hdrTok);
        const clone = res.clone();
        if ((clone.headers.get("content-type") || "").includes("application/json")) {
          const data = await clone.json();
          if (data && data.guest_token) saveGuestToken(data.guest_token);
          if (data && data.quota) writeDisplay(data.quota);
          if (res.status === 429 && data && data.code === "GUEST_QUOTA_EXCEEDED") {
            if (typeof window.wbhsOpenAuthModal === "function") {
              window.wbhsOpenAuthModal("signin", data.message || "You have used your 5 free guest questions today (IST). Sign in with Google for 10 more.");
            }
          }
          if (res.status === 429 && data && data.code === "IP_RATE_LIMIT_EXCEEDED") {
            if (typeof window.wbhsOpenAuthModal === "function") {
              window.wbhsOpenAuthModal("signin", data.message || "Too many guest questions from this network today. Please sign in with Google to continue.");
            }
          }
        }
      } catch(e){}
      return res;
    }

    if (isAtyOrders) {
      const res = await origFetch(input, init);
      if (res.status === 401 || res.status === 403) {
        try {
          const d = await res.clone().json();
          if (d && (d.code === "AUTH_REQUIRED" || d.error === "AUTH_REQUIRED")) {
            if (typeof window.wbhsOpenAuthModal === "function") {
              window.wbhsOpenAuthModal("signin", "Please sign in with Google to download official WBHS Order PDFs.");
            }
          }
        } catch(e){}
      }
      return res;
    }

    return origFetch(input, init);
  };

  // UI convenience guard for Order PDF download (backend independently enforces AUTH_REQUIRED!)
  const origResolveDl = window.wbhsResolveOrderDownloadUrl;
  if (typeof origResolveDl === "function") {
    window.wbhsResolveOrderDownloadUrl = async function(){
      if (!isGenuineSignedIn()) {
        if (typeof window.wbhsOpenAuthModal === "function") {
          window.wbhsOpenAuthModal("signin", "Please sign in with Google to download WBHS Order PDFs.");
        }
        return null;
      }
      return origResolveDl.apply(this, arguments);
    };
  }

  let __lastQuotaSyncTs = 0;
  let __quotaSyncInFlight = false;
  async function syncAuthQuotaFromServer(force){
    if (__quotaSyncInFlight) return;
    const now = Date.now();
    if (!force && now - __lastQuotaSyncTs < 15000) return;
    const sess = window.__atyLastSession;
    if (!sess || !sess.access_token || !sess.user || sess.user.is_anonymous) return;
    __quotaSyncInFlight = true;
    try {
      const r = await origFetch("https://hvlrclvfqyvsksurnnur.supabase.co/rest/v1/rpc/get_my_aty_quota", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "apikey": "sb_publishable_jqm-5umQuCeex6qe_kF-vg_p3wvmISh",
          "Authorization": "Bearer " + sess.access_token
        },
        body: "{}"
      });
      if (r && r.ok) {
        const data = await r.json();
        if (data && typeof data === "object" && typeof data.remaining === "number") {
          __lastQuotaSyncTs = Date.now();
          writeDisplay(data);
        }
      }
    } catch (e) {
    } finally {
      __quotaSyncInFlight = false;
    }
  }
  window.wbhsSyncMyQuota = function(){ return syncAuthQuotaFromServer(true); };

  document.addEventListener("DOMContentLoaded", () => {
    renderPill();
    setTimeout(() => { renderPill(); syncAuthQuotaFromServer(true); }, 900);
    setTimeout(() => { syncAuthQuotaFromServer(false); }, 2500);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) syncAuthQuotaFromServer(false);
  });
  window.addEventListener("focus", () => {
    syncAuthQuotaFromServer(false);
  });
})();

;
/* id="wbhs-v143-2-round-clock-quota" */

(function(){
  "use strict";
  const GUEST_LIMIT = 5;
  const TOTAL_LIMIT = 15;
  const QUOTA_DISPLAY_KEY = "wbhs_aty_quota_display_v143_1";
  const R = 12;
  const CIRC = 2 * Math.PI * R;

  function istDateStr(){
    try {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit"
      }).format(new Date());
    } catch(e) {
      return new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
    }
  }

  function isSignedIn(){
    try { return typeof window.wbhsIsLoggedInUser === "function" && !!window.wbhsIsLoggedInUser(); }
    catch(e){ return false; }
  }

  function getDisplay(){
    if (typeof window.wbhsV143GetQuotaDisplay === "function") {
      try { return window.wbhsV143GetQuotaDisplay() || {}; } catch(e){}
    }
    try {
      const d = JSON.parse(localStorage.getItem(QUOTA_DISPLAY_KEY) || "{}") || {};
      if (d.ist_date !== istDateStr()) return { guest_used: 0, auth_used: 0, total_used: 0 };
      return d;
    } catch(e){ return { guest_used: 0, auth_used: 0, total_used: 0 }; }
  }

  function buildTicks(limit, used, colorActive, colorDim){
    const parts = [];
    for (let i = 0; i < limit; i++) {
      const ang = (i * 360 / limit) - 90;
      const rad = ang * Math.PI / 180;
      const r1 = 14.3, r2 = (limit === 5 ? 11.4 : 12.2);
      const x1 = (16 + Math.cos(rad) * r1).toFixed(2);
      const y1 = (16 + Math.sin(rad) * r1).toFixed(2);
      const x2 = (16 + Math.cos(rad) * r2).toFixed(2);
      const y2 = (16 + Math.sin(rad) * r2).toFixed(2);
      const col = i < used ? colorActive : colorDim;
      const sw = limit === 5 ? "1.6" : "1.0";
      parts.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`);
    }
    return parts.join("");
  }

  function ensureClockMounted(){
    const hdr = document.getElementById("wbhsGrHeaderActions");
    const head = document.querySelector(".wbhs-gr-prompts-head");
    const host = hdr || head;
    if (!host) return null;
    let btn = document.getElementById("wbhsQuotaClockBtn");
    if (btn) {
      if (hdr && btn.parentElement !== hdr) hdr.insertBefore(btn, hdr.firstChild);
      return btn;
    }
    const rightWrap = host;

    btn = document.createElement("button");
    btn.type = "button";
    btn.id = "wbhsQuotaClockBtn";
    btn.className = "wbhs-qclock-btn";
    btn.setAttribute("aria-label", "Ask Aty daily question quota clock");
    btn.innerHTML = [
      `<svg class="wbhs-qclock-svg" viewBox="0 0 32 32" aria-hidden="true">`,
        `<circle cx="16" cy="16" r="14.5" fill="#ffffff" stroke="rgba(109,40,217,0.16)" stroke-width="1"/>`,
        `<g class="wbhs-qclock-ticks"></g>`,
        `<circle class="wbhs-qclock-bg" cx="16" cy="16" r="${R}" fill="none" stroke="rgba(109,40,217,0.12)" stroke-width="2.6"/>`,
        `<circle class="wbhs-qclock-arc" cx="16" cy="16" r="${R}" fill="none" stroke="#7c3aed" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="${CIRC.toFixed(2)}" stroke-dashoffset="${CIRC.toFixed(2)}" transform="rotate(-90 16 16)"/>`,
        `<line class="wbhs-qclock-hand" x1="16" y1="16" x2="16" y2="7.2" stroke="#5b21b6" stroke-width="1.8" stroke-linecap="round"/>`,
        `<circle cx="16" cy="16" r="1.8" fill="#5b21b6"/>`,
      `</svg>`,
      `<span class="wbhs-qclock-meta"><span class="wbhs-qclock-num">5/5</span><span class="wbhs-qclock-sub">free left</span></span>`
    ].join("");
    btn.addEventListener("click", function(){
      if (!isSignedIn() && typeof window.wbhsOpenAuthModal === "function") {
        window.wbhsOpenAuthModal("signin", "Sign in with Google to unlock +10 more daily Aty questions (15 total/day IST).");
      }
    });
    rightWrap.insertBefore(btn, rightWrap.firstChild);
    return btn;
  }

  function renderClock(state){
    const btn = ensureClockMounted();
    if (!btn) return;
    const s = state || getDisplay();
    const signed = isSignedIn() || (s && s.mode === 'authenticated');
    const limit = signed ? TOTAL_LIMIT : GUEST_LIMIT;
    const guestUsed = Math.max(0, Number(s.guest_used || 0));
    const authUsed = Math.max(0, Number(s.auth_used || 0));
    const rawUsed = signed ? Number(s.total_used ?? (guestUsed + authUsed)) : guestUsed;
    const used = Math.min(limit, Math.max(0, rawUsed));
    const rem = Math.max(0, limit - used);
    const frac = limit > 0 ? (used / limit) : 0;
    const deg = (frac * 360).toFixed(1);
    const offset = (CIRC * (1 - frac)).toFixed(2);

    const isEmpty = rem === 0;
    const isLow = rem > 0 && rem <= (signed ? 3 : 1);

    let stroke = signed ? "#059669" : "#7c3aed";
    let handCol = signed ? "#065f46" : "#5b21b6";
    let dimCol = signed ? "rgba(5,150,105,0.22)" : "rgba(109,40,217,0.22)";
    if (isLow) { stroke = "#d97706"; handCol = "#b45309"; }
    if (isEmpty) { stroke = "#dc2626"; handCol = "#b91c1c"; }

    btn.classList.toggle("is-auth", signed);
    btn.classList.toggle("is-low", isLow);
    btn.classList.toggle("is-empty", isEmpty);

    const arc = btn.querySelector(".wbhs-qclock-arc");
    const hand = btn.querySelector(".wbhs-qclock-hand");
    const ticks = btn.querySelector(".wbhs-qclock-ticks");
    const num = btn.querySelector(".wbhs-qclock-num");
    const sub = btn.querySelector(".wbhs-qclock-sub");
    const dot = btn.querySelector('circle[r="1.8"]');

    if (arc) { arc.setAttribute("stroke-dashoffset", offset); arc.setAttribute("stroke", stroke); }
    if (hand) { hand.style.transform = `rotate(${deg}deg)`; hand.setAttribute("stroke", handCol); }
    if (dot) { dot.setAttribute("fill", handCol); }
    if (ticks) { ticks.innerHTML = buildTicks(limit, used, stroke, dimCol); }

    if (signed) {
      if (num) num.textContent = `${rem}/${TOTAL_LIMIT}`;
      if (sub) sub.textContent = isEmpty ? "resets 00:00" : "left today";
      btn.title = `Signed in: ${used}/${TOTAL_LIMIT} used today (${rem} left, includes guest questions). Resets at 00:00 IST.`;
    } else {
      if (num) num.textContent = `${rem}/${GUEST_LIMIT}`;
      if (sub) sub.textContent = isEmpty ? "Sign in +10" : "free left";
      btn.title = isEmpty
        ? "5 free guest questions used today. Click to sign in with Google for +10 more (max 15/day IST)."
        : `Guest: ${used}/${GUEST_LIMIT} used today. Click to sign in with Google for +10 more (max 15/day IST).`;
    }
  }

  // Wrap wbhsV143SyncQuotaFromServer so every server response updates the clock immediately
  const prevSync = window.wbhsV143SyncQuotaFromServer;
  window.wbhsV143SyncQuotaFromServer = function(q){
    if (typeof prevSync === "function") prevSync(q);
    renderClock(q);
  };
  window.wbhsRenderQuotaClock = renderClock;

  document.addEventListener("DOMContentLoaded", function(){
    renderClock();
    setTimeout(renderClock, 400);
    setTimeout(renderClock, 1500);
  });
  window.addEventListener("wbhs-auth-changed", function(){ renderClock(); });
})();

