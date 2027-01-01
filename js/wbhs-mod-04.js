/* inline */
try{const _r=window.__mhNearRadiusKm||5;document.querySelectorAll("#morePop [data-radius-km]").forEach((b=>b.classList.toggle("active",Number(b.dataset.radiusKm)===_r)));const _rs=document.getElementById("wbhsHospRadiusSelect");if(_rs)_rs.value=(window.__mhGps&&window.__hospitalMode==="near")?String(_r):"all"}catch(e){}
