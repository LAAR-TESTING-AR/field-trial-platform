/* FTP Medical Centers - radio inicial 200 km */
(function(){
'use strict';
const MAX_MEDICAL_DISTANCE_KM=200;
let cached=null, loading=null, requestId=0;
const overlay=document.createElement('div');overlay.className='ftp-med-overlay';overlay.hidden=true;
overlay.innerHTML='<section class="ftp-med-dialog" role="dialog" aria-modal="true" aria-labelledby="ftp-med-heading"><header><h2 id="ftp-med-heading">🏥 Centros médicos cercanos</h2><button type="button" class="ftp-med-close" aria-label="Cerrar">✕</button></header><p class="ftp-med-origin"></p><p class="ftp-med-status" role="status" aria-live="polite"></p><div class="ftp-med-list"></div><footer>Distancias en línea recta. Confirmá atención y recorrido antes de trasladarte.</footer></section>';
document.body.appendChild(overlay);
const origin=overlay.querySelector('.ftp-med-origin'),status=overlay.querySelector('.ftp-med-status'),list=overlay.querySelector('.ftp-med-list');
function close(){overlay.hidden=true;requestId++;}overlay.querySelector('.ftp-med-close').addEventListener('click',close);overlay.addEventListener('click',e=>{if(e.target===overlay)close();});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)close();});
const str=x=>String(x??'').trim();
function num(x){const v=Number(str(x).replace('°','').replace(',','.'));return Number.isFinite(v)?v:NaN;}
const valid=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180;
function distance(a,b,c,d){const r=Math.PI/180,dl=(c-a)*r,do_=(d-b)*r,h=Math.sin(dl/2)**2+Math.cos(a*r)*Math.cos(c*r)*Math.sin(do_/2)**2;return 12742*Math.asin(Math.min(1,Math.sqrt(h)));}
function element(parent,tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;e.textContent=txt;parent.appendChild(e);return e;}
function action(parent,label,url){const a=element(parent,'a','ftp-med-action',label);a.href=url;if(!url.startsWith('tel:')){a.target='_blank';a.rel='noopener noreferrer';}}
function tel(x){const v=str(x).replace(/[^\d+]/g,'');return /\d/.test(v)?'tel:'+v:'';}
async function centers(){if(cached)return cached;if(loading)return loading;loading=(async()=>{const url=window.FTP_CONFIG.getFlowUrl('medicalCentersGet');const response=await fetch(url,{method:'POST'});if(!response.ok)throw Error('HTTP '+response.status);const data=await response.json();const rows=Array.isArray(data)?data:(Array.isArray(data?.value)?data.value:(Array.isArray(data?.body)?data.body:null));if(!rows)throw Error('Respuesta JSON no reconocida');cached=rows;return rows;})().finally(()=>loading=null);return loading;}
async function show(lat,lon,source){const id=++requestId;overlay.hidden=false;origin.textContent='Origen: '+source;status.textContent='Consultando centros registrados…';list.replaceChildren();try{const rows=await centers();if(id!==requestId)return;const near=rows.map(row=>({row,lat:num(row.latitude),lon:num(row.longitude)})).filter(x=>valid(x.lat,x.lon)).map(x=>({...x,km:distance(lat,lon,x.lat,x.lon)})).filter(x=>x.km<=MAX_MEDICAL_DISTANCE_KM).sort((a,b)=>a.km-b.km).slice(0,5);status.textContent=near.length?'Mostrando '+near.length+' centros registrados dentro de 200 km.':'No hay centros médicos registrados dentro de un radio de 200 km. La base de FTP continúa en actualización.';for(const x of near){const v=x.row,c=element(list,'article','ftp-med-card','');element(c,'h3','',str(v.name)||'Centro sin nombre');element(c,'p','ftp-med-distance',x.km.toLocaleString('es-AR',{maximumFractionDigits:1})+' km en línea recta');for(const info of [[v.locality,v.province].map(str).filter(Boolean).join(', '),v.address,v.type,v.notes])if(str(info))element(c,'p','',str(info));if(str(v.antivenom))element(c,'p','','Suero antiofídico: '+str(v.antivenom));if(v.emergency24h===true||str(v.emergency24h).toLowerCase()==='true')element(c,'p','ftp-med-badge','Guardia 24 h (según registro)');const buttons=element(c,'div','ftp-med-actions','');if(tel(v.emergencyPhone))action(buttons,'🚨 Emergencias',tel(v.emergencyPhone));if(tel(v.phone))action(buttons,'📞 Llamar',tel(v.phone));action(buttons,'🗺️ Google Maps','https://www.google.com/maps/dir/?api=1&destination='+x.lat+','+x.lon);action(buttons,'Waze','https://waze.com/ul?ll='+x.lat+','+x.lon+'&navigate=yes');}}catch(e){if(id===requestId)status.textContent='No se pudo consultar la base médica: '+e.message;}}
function popupPosition(popup){const a=popup.querySelector('a.boton-mapa');if(!a)return null;try{const u=new URL(a.href),v=u.searchParams.get('destination');if(v){const [lat,lon]=v.split(',').map(num);if(valid(lat,lon))return {lat,lon};}const match=a.href.match(/(-?\d+\.\d+),\s*(-?\d+\.\d+)/);if(match){const lat=num(match[1]),lon=num(match[2]);if(valid(lat,lon))return {lat,lon};}}catch{}return null;}
function addPopup(){
  const popup=document.querySelector('.leaflet-popup-content .popup-sitio');
  if(!popup || popup.querySelector('.ftp-med-popup-button')) return;
  const coords=popupPosition(popup);
  if(!coords)return;
  const nav=popup.querySelector('.botones-navegacion');
  if(!nav)return;
  // El boton se agrega fuera de la fila de navegacion para evitar
  // recortes en las tarjetas compactas de iPhone y otros moviles.
  const button=element(popup,'button','ftp-med-popup-button','Centros médicos');
  button.type='button';
  button.style.cssText='display:flex;width:100%;margin:12px 0 6px;min-height:46px;';
  const perimeter=Array.from(popup.querySelectorAll('button,a')).find(el=>
    /cargar perímetro|cargar perimetro/i.test(el.textContent||''));
  if(perimeter){
    const block=perimeter.closest('.fila-botones,.botones-perimetro') || perimeter;
    block.insertAdjacentElement('afterend',button);
  }else{
    nav.insertAdjacentElement('afterend',button);
  }
  button.addEventListener('click',()=>show(coords.lat,coords.lon,
    (popup.classList.contains('popup-access')?'Bajada de ruta':'Ensayo')+' · '+str(popup.querySelector('h2')?.textContent)));
}
// El addon movil modifica el popup despues del evento popupopen.
// Observamos esos cambios sin reconstruir ni alterar sus controles.
if(typeof mapa!=='undefined' && mapa?.on){
  let scheduled=false;
  function schedule(){
    if(scheduled)return;
    scheduled=true;
    requestAnimationFrame(()=>{scheduled=false;addPopup();});
  }
  mapa.on('popupopen',()=>{
    schedule();
    setTimeout(schedule,100);
    setTimeout(schedule,300);
  });
  const observer=new MutationObserver(schedule);
  observer.observe(document.body,{childList:true,subtree:true});
}
const nearby=element(document.body,'button','ftp-med-nearby','Cerca de mí');nearby.type='button';nearby.addEventListener('click',()=>{if(!navigator.geolocation){overlay.hidden=false;origin.textContent='Origen: Mi ubicación';list.replaceChildren();status.textContent='GPS no disponible';return;}nearby.disabled=true;navigator.geolocation.getCurrentPosition(p=>{nearby.disabled=false;show(p.coords.latitude,p.coords.longitude,'Mi ubicación actual');},e=>{nearby.disabled=false;overlay.hidden=false;origin.textContent='Origen: Mi ubicación';list.replaceChildren();status.textContent='No se pudo obtener ubicación: '+e.message;},{enableHighAccuracy:true,timeout:15000,maximumAge:60000});});
})();
