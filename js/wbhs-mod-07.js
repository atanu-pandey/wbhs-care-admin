/* inline */
window.wbhsShowToast=function(t){const o=document.getElementById("wbhsToastHost");o&&(o.textContent=t,o.style.display="block",clearTimeout(window.__wbhsToastTimer),window.__wbhsToastTimer=setTimeout((()=>{o.style.display="none"}),3400))},window.wbhsEstimatorInfo=function(){const t=document.getElementById("wbhsEstimatorInfoModal");t&&(t.hidden=!1,t.classList.add("open"))},window.wbhsEstimatorInfoClose=function(){const t=document.getElementById("wbhsEstimatorInfoModal");t&&(t.hidden=!0,t.classList.remove("open"))},window.wbhsRateSearchSubmit=function(){"function"==typeof wbhsRateRender&&wbhsRateRender()};
;
/* id="wbhs-header-height-sync" */
!function(){function e(){var e=document.querySelector("header");e&&document.documentElement.style.setProperty("--wbhs-header-height",e.offsetHeight+"px")}"loading"===document.readyState?document.addEventListener("DOMContentLoaded",e):e(),window.addEventListener("resize",e)}();
;
/* id="mhm-keyboard-nav-guard" */
!function(){var e=window.innerHeight;function t(){var t=document.activeElement,i=t&&("INPUT"===t.tagName||"TEXTAREA"===t.tagName||"SELECT"===t.tagName),n=!!window.visualViewport&&window.visualViewport.height<.78*e;document.body.classList.toggle("mhm-kbd-open",!!n&&!!i)}document.addEventListener("focusin",t),document.addEventListener("focusout",(function(){setTimeout(t,120)})),window.visualViewport&&window.visualViewport.addEventListener("resize",t)}();
