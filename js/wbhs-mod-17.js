/* id="wbhs-v118-installed-script" */

(function(){
  var lastShown = 0;
  window.wbhsShowInstalledModal = function(){
    var now = Date.now();
    if(now - lastShown < 5000) return;
    lastShown = now;
    setTimeout(function(){
      var m = document.getElementById("wbhsInstalledModal");
      if(m){
        if(m.parentNode !== document.body) document.body.appendChild(m);
        m.classList.add("open");
      }
    }, 300);
  };
  window.addEventListener("appinstalled", function(){
    window.wbhsShowInstalledModal();
  });
})();

;
/* id="wbhs-v116-remove-photo-shim" */

(function(){
  // Redirect any legacy caller straight to the in-app Profile Photo Action Sheet (zero browser confirm())
  window.wbhsRemoveProfilePhoto = function(){
    if(typeof window.wbhsOpenPhotoSheet === "function"){
      window.wbhsOpenPhotoSheet();
      if(typeof window.wbhsPhotoSheetConfirmRemove === "function"){
        window.wbhsPhotoSheetConfirmRemove();
      }
      return;
    }
    if(typeof window.wbhsDoRemovePhotoNoConfirm === "function"){
      window.wbhsDoRemovePhotoNoConfirm();
    }
  };
})();

