/* FTP Data Collection UX enhancement. Load after field-data-collection.js. */
(()=>{'use strict';
const normalize=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const style=document.createElement('style');style.textContent=`#fdc-root .fdc-searchbar{display:flex;flex-wrap:wrap;gap:9px;margin:10px 0;padding:12px;background:#e5f1ea;border-radius:12px}#fdc-root .fdc-searchbar input,#fdc-root .fdc-searchbar select{min-width:150px;flex:1 1 170px}#fdc-root .fdc-searchbar input{background:white}#fdc-root .fdc-searchbar small{width:100%;color:#4e6a5b}`;document.head.append(style);
function placeButton(){
  const b=document.getElementById('fdcLaunch');
  const control=document.querySelector('.ftp-monitoring-control');
  const monitor=control?.querySelector('button');
  if(!b||!control||!monitor)return;
  if(b.parentElement!==control)control.appendChild(b);
  b.style.cssText='position:static!important;display:block!important;width:100%!important;min-height:40px!important;margin:0!important;background:#0b6b3a!important;color:#fff!important;border:2px solid white!important;border-radius:11px!important;padding:9px 11px!important;box-shadow:0 3px 12px #0004!important;font-weight:800!important;cursor:pointer!important;font-size:12px!important;line-height:1.25!important;text-align:center!important;white-space:normal!important;z-index:auto!important';
  // Leaflet control must retain button clicks without activating map actions.
  if(!b.dataset.fdcStopPropagation){b.addEventListener('click',e=>e.stopPropagation());b.dataset.fdcStopPropagation='1';}
}
function improve(){const root=document.getElementById('fdc-root');if(!root)return;const main=root.querySelector('main');if(!main)return;const labels=[...main.querySelectorAll('label')];const view=labels.find(l=>/^Localidad\s/.test(l.textContent));const form=main.querySelector('form');const formLabel=form&&[...form.querySelectorAll('label')].find(l=>/^AOI\s/.test(l.textContent));const original=view?.querySelector('select');const formSelect=formLabel?.querySelector('select');if(!original||!formSelect||main.querySelector('.fdc-searchbar'))return;
const all=[...original.options].filter(o=>o.value).map(o=>({id:o.value,text:o.textContent}));all.sort((a,b)=>a.text.localeCompare(b.text,'es',{sensitivity:'base'}));
const bar=document.createElement('div');bar.className='fdc-searchbar';const search=document.createElement('input');search.placeholder='🔎 Buscar localidad o AOI ID';search.setAttribute('aria-label','Buscar localidad o AOI');const crop=document.createElement('select');const station=document.createElement('select');const csv=window.__fdcUXRows||[];
function choices(sel,values,first){sel.append(new Option(first,''));values.filter(Boolean).sort((a,b)=>a.localeCompare(b,'es')).forEach(v=>sel.append(new Option(v,v)))}
choices(crop,[...new Set(csv.map(r=>r.Crop))],'Todos los cultivos');choices(station,[...new Set(csv.map(r=>r.Station))],'Todas las estaciones');const hint=document.createElement('small');bar.append(search,crop,station,hint);view.parentNode.insertBefore(bar,view);
function render(){const selected=original.value;const query=normalize(search.value);const matches=all.filter(o=>{const row=csv.find(r=>String(r['AOI ID']||'').trim()===o.id);return normalize(o.text).includes(query)&&(!crop.value||row?.Crop===crop.value)&&(!station.value||row?.Station===station.value)});original.replaceChildren(new Option('Seleccionar localidad',''));matches.forEach(o=>original.add(new Option(o.text,o.id)));if(matches.some(o=>o.id===selected))original.value=selected;hint.textContent=`${matches.length} localidades disponibles`;formSelect.replaceChildren();matches.forEach(o=>formSelect.add(new Option(o.text,o.id)));if(matches.some(o=>o.id===selected))formSelect.value=selected}
search.oninput=render;crop.onchange=render;station.onchange=render;original.addEventListener('change',()=>{formSelect.value=original.value});render();}
fetch('Sitios_test.csv',{cache:'no-store'}).then(r=>r.ok?r.text():Promise.reject(Error('CSV'))).then(t=>{if(window.Papa)window.__fdcUXRows=Papa.parse(t,{header:true,skipEmptyLines:true,transformHeader:h=>h.replace(/^\uFEFF/,'').trim()}).data}).catch(()=>{});
let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;improve();placeButton()})}).observe(document.body,{childList:true,subtree:true});window.addEventListener('resize',placeButton);setTimeout(()=>{improve();placeButton()},700);
})();
