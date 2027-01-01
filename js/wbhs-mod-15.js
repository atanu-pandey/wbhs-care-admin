/* id="wbhs-v103-script" */

(function(){
  // 1. v95 Splash Sequence: Static logo first (260ms) -> glow/ripple/breathe (1150ms) -> soft fade out
  const ov = null; /* v25: single splash ctrl at top */
  if(ov){
    let spDone = false;
    function v95Exit(){
      if(spDone) return; spDone = true;
      const orbWrap = document.getElementById("wbhsSpOrbWrap");
      const target = document.querySelector(".fab-aty, #wbhsAtyDock button, .mhm-aty-fab, .bnav-aty-btn, [data-bottom='aty']");
      if(orbWrap && target){
        try{
          const r1 = orbWrap.getBoundingClientRect(), r2 = target.getBoundingClientRect();
          if(r2.width > 0 && r2.height > 0){
            const dx = (r2.left + r2.width/2) - (r1.left + r1.width/2);
            const dy = (r2.top + r2.height/2) - (r1.top + r1.height/2);
            const sc = Math.max(.36, Math.min(.75, (r2.width||52)/(r1.width||116)));
            ov.classList.add("wbhs-sp-morph");
            orbWrap.style.transform = "translate(" + dx.toFixed(1) + "px," + dy.toFixed(1) + "px) scale(" + sc.toFixed(2) + ")";
            orbWrap.style.opacity = "0.15";
          }
        }catch(e){}
      }
      setTimeout(()=>{
        ov.classList.add("wbhs-splash-hide");
        setTimeout(()=>{ try{ ov.remove(); }catch(e){} }, 420);
      }, 200);
    }
    ov.classList.add("wbhs-sp-live");
    setTimeout(v95Exit, 1450);
  }

  // 2. Ensure Analytics button inside Admin bar always opens cleanly even on slow auth
  const _origAnalytics = window.wbhsOpenAnalyticsModal;
  window.wbhsOpenAnalyticsModal = function(){
    const m = document.getElementById("wbhsAnalyticsModal");
    if(m){ m.style.display = ""; m.classList.add("open"); }
    if(typeof _origAnalytics === "function"){
      try{ return _origAnalytics.apply(this, arguments); }catch(e){ console.error(e); }
    }
  };
  document.addEventListener("click", function(ev){
    const closeBtn = ev.target && ev.target.closest && ev.target.closest("#wbhsAnalyticsModal .wbhs-v99-x, #wbhsPushModal .wbhs-v99-x, #wbhsPrivacyModal .wbhs-v99-x");
    if(closeBtn){
      const bg = closeBtn.closest(".wbhs-v99-modal-bg");
      if(bg){ bg.classList.remove("open"); bg.style.display = ""; }
    }
  });

  // 3. Admin Password Gate + New-Tab (?page=admin) unlock
  window.wbhsOpenAdminPassGate = function(){
    const g = document.getElementById("wbhsAdminPassGate");
    const err = document.getElementById("wbhsAdminGateErr");
    if(err) err.textContent = "";
    if(g){ g.style.display = "flex"; g.classList.add("open"); }
  };
  window.wbhsCancelAdminPassGate = function(){
    const g = document.getElementById("wbhsAdminPassGate");
    if(g){ g.classList.remove("open"); g.style.display = ""; }
    if(new URLSearchParams(location.search).get("page") === "admin"){
      if(typeof showPage === "function") showPage("home");
    }
  };
  window.wbhsSubmitAdminPassGate = async function(ev){
    ev.preventDefault();
    const email = (document.getElementById("wbhsAdminGateEmail")?.value || "").trim();
    const password = document.getElementById("wbhsAdminGatePass")?.value || "";
    const err = document.getElementById("wbhsAdminGateErr");
    const btn = document.getElementById("wbhsAdminGateBtn");
    if(err) err.textContent = "";
    if(btn){ btn.disabled = true; btn.textContent = "Verifying…"; }
    try{
      if(!window.atySupabase || !window.atySupabase.auth){
        throw new Error("Auth service not ready. Please wait 2 seconds and retry.");
      }
      const { data, error } = await window.atySupabase.auth.signInWithPassword({ email, password });
      if(error) throw error;
      const role = data?.user?.app_metadata?.role;
      if(role !== "admin"){
        throw new Error("This account does not have Admin permission.");
      }
      sessionStorage.setItem("wbhs_admin_unlocked", "1");
      const g = document.getElementById("wbhsAdminPassGate");
      if(g){ g.classList.remove("open"); g.style.display = ""; }
      if(typeof showPage === "function") showPage("admin");
    }catch(e){
      if(err) err.textContent = (e && e.message) || "Invalid email or password.";
    }finally{
      if(btn){ btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-shield-halved"></i> Verify &amp; Open Admin'; }
    }
    return false;
  };

  // Override wbhsOpenAdminIfAllowed to open in a new tab
  window.wbhsOpenAdminIfAllowed = function(){
    if(typeof window.__wbhsIsAdminUser === "function" && !window.__wbhsIsAdminUser()){
      try{ alert("Admin access required."); }catch(e){}
      return;
    }
    const adminUrl = location.origin + location.pathname + "?page=admin";
    const win = window.open(adminUrl, "_blank", "noopener");
    if(!win) window.wbhsOpenAdminPassGate();
  };

  // Guard ?page=admin on load: always require password once per browser tab session
  window.addEventListener("load", function(){
    try{
      if(new URLSearchParams(location.search).get("page") === "admin"){
        if(sessionStorage.getItem("wbhs_admin_unlocked") === "1"){
          setTimeout(()=>{ if(typeof showPage === "function") showPage("admin"); }, 500);
        }else{
          setTimeout(()=>window.wbhsOpenAdminPassGate(), 900);
        }
      }
    }catch(e){}
  });
})();

