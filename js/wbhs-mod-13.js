/* inline */
window.wbhsOpenSosModal=function(){document.getElementById("wbhsSosModal")?.classList.add("open")};window.wbhsCloseSosModal=function(){document.getElementById("wbhsSosModal")?.classList.remove("open")};
;
/* id="wbhs-pwa-installer" */
!function(){
  if("serviceWorker"in navigator&&/^https?:$/.test(location.protocol)){
    navigator.serviceWorker.register("/sw.js").catch(()=>{});
  }
  const DISMISS_KEY="wbhs_pwa_dismissed_v1",COOLDOWN_MS=7*864e5;
  let deferredPrompt=null;
  const isStandalone=()=>window.matchMedia?.("(display-mode: standalone)")?.matches||window.navigator.standalone===!0;
  const isIos=()=>/iPad|iPhone|iPod/.test(navigator.userAgent||"")||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  function hideMoreBtnIfInstalled(){
    const h=document.getElementById("wbhsHeroInstallBtn");
    h&&(h.style.display=isStandalone()?"none":"inline-flex");
    const b=document.getElementById("wbhsMoreInstallBtn");
    b&&(b.style.display=isStandalone()?"none":"");
  }
  function ensureBanner(){
    if(document.getElementById("wbhsPwaBanner"))return document.getElementById("wbhsPwaBanner");
    const st=document.createElement("style");
    st.textContent="#wbhsPwaBanner{position:fixed;left:12px;right:12px;bottom:84px;z-index:930;background:#ffffff;border:1px solid #ddd6fe;border-radius:16px;padding:10px 12px;box-shadow:0 14px 32px rgba(46,16,101,.18);display:none;align-items:center;gap:10px;max-width:460px;margin:0 auto}#wbhsPwaBanner.show{display:flex}@media(min-width:769px){#wbhsPwaBanner{bottom:20px;left:auto;right:20px}}#wbhsPwaBanner .pwa-ico{width:38px;height:38px;border-radius:11px;background:linear-gradient(135deg,#54218f,#7c3aed);color:#fff;display:flex;align-items:center;justify-content:center;font-size:17px;flex-shrink:0}#wbhsPwaBanner .pwa-txt{flex:1;min-width:0;font-size:12px;line-height:1.35;color:#1e293b}#wbhsPwaBanner .pwa-txt b{display:block;font-size:13px;color:#3b0764}#wbhsPwaBanner .pwa-act{background:#54218f;color:#fff;border:0;border-radius:10px;padding:7px 12px;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap}#wbhsPwaBanner .pwa-cls{background:transparent;border:0;color:#64748b;font-size:16px;cursor:pointer;padding:4px 6px;line-height:1}";
    document.head.appendChild(st);
    const el=document.createElement("div");el.id="wbhsPwaBanner";el.className="no-print";
    el.innerHTML='<div class="pwa-ico"><i class="fa-brands fa-google-play"></i></div><div class="pwa-txt"><b>My Health Mentor App</b><span id="wbhsPwaSub">Faster access to WBHS guides &amp; directories from your Home Screen.</span></div><button type="button" id="wbhsPwaInstallBtn" class="pwa-act">Install</button><button type="button" id="wbhsPwaCloseBtn" class="pwa-cls" aria-label="Not now">&times;</button>';
    document.body.appendChild(el);
    document.getElementById("wbhsPwaCloseBtn").onclick=function(){
      el.classList.remove("show");
      try{localStorage.setItem(DISMISS_KEY,String(Date.now()))}catch(_){}
    };
    document.getElementById("wbhsPwaInstallBtn").onclick=function(){window.wbhsTriggerPwaInstall()};
    return el;
  }
  function maybeShowBanner(){
    if(isStandalone())return;
    try{const ts=Number(localStorage.getItem(DISMISS_KEY)||0);if(ts&&Date.now()-ts<COOLDOWN_MS)return}catch(_){}
    if(!deferredPrompt&&!isIos())return;
    const el=ensureBanner(),sub=document.getElementById("wbhsPwaSub"),btn=document.getElementById("wbhsPwaInstallBtn");
    if(isIos()){
      sub&&(sub.textContent="Tap Share (↑) → Add to Home Screen to install.");
      btn&&(btn.textContent="How");
    }
    el.classList.add("show");
  }
  window.wbhsTriggerPwaInstall=async function(){
    if(isStandalone()){"function"==typeof window.wbhsShowToast&&window.wbhsShowToast("My Health Mentor App is already installed.");return}
    if(deferredPrompt){
      deferredPrompt.prompt();
      try{const res=await deferredPrompt.userChoice;if(res?.outcome==="accepted"){document.getElementById("wbhsPwaBanner")?.classList.remove("show");hideMoreBtnIfInstalled();window.wbhsShowInstalledModal&&window.wbhsShowInstalledModal()}}catch(_){}
      deferredPrompt=null;
      return;
    }
    if(isIos()){
      "function"==typeof window.wbhsShowToast&&window.wbhsShowToast("iPhone/iPad: Tap Share (↑) at bottom → Add to Home Screen.");
      return;
    }
    "function"==typeof window.wbhsShowToast&&window.wbhsShowToast("Tap browser menu (⋮) → Install app / Add to Home screen.");
  };
  window.addEventListener("beforeinstallprompt",(e)=>{
    e.preventDefault();deferredPrompt=e;
    setTimeout(maybeShowBanner,3500);
  });
  window.addEventListener("appinstalled",()=>{
    deferredPrompt=null;document.getElementById("wbhsPwaBanner")?.classList.remove("show");hideMoreBtnIfInstalled();
  });
  document.addEventListener("DOMContentLoaded",()=>{
    hideMoreBtnIfInstalled();
    if(isIos())setTimeout(maybeShowBanner,4000);
  });
}();
;
window.__wbhsIsAdminUser=function(){return false};window.wbhsSyncAdminTab=function(){};
