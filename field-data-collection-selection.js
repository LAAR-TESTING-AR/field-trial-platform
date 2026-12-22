/* FTP Data Collection: AOI selection sync and data indicator. Load after UX. */
(()=>{'use strict';
const css=document.createElement('style');css.textContent='#fdc-root .fdc-aoi-fixed{display:inline-flex;align-items:center;min-height:37px;padding:8px 12px;background:#e4f1ea;border:1px solid #b4d7c6;border-radius:8px;font-weight:700;max-width:100%;overflow-wrap:anywhere}#fdc-root .fdc-data-hint{font-size:12px;color:#1a7554;margin-left:6px}';document.head.append(css);
const norm=v=>String(v||'').trim();
let active=false, cache=null, loading=false;
function getUrl(){try{return window.FTP_CONFIG.getFlowUrl('dataCollectionGet')}catch{return ''}}
async function records(){if(cache)return cache;if(loading)return [];const url=getUrl();if(!url)return [];loading=true;try{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'records'})});if(!r.ok)throw Error('HTTP '+r.status);const data=await r.json();cache=Array.isArray(data)?data:[];return cache}catch(e){console.warn('Data Collection indicator:',e);return []}finally{loading=false}}
function update(){const root=document.getElementById('fdc-root');if(!root)return;const main=root.querySelector('main');if(!main)return;const view=[...main.querySelectorAll('label')].find(l=>/^Localidad\s/.test(l.textContent));const form=main.querySelector('form');const aoi=form&&[...form.querySelectorAll('label')].find(l=>/^AOI\s/.test(l.textContent));const top=view?.querySelector('select'),bottom=aoi?.querySelector('select');if(!top||!bottom)return;
const id=top.value;bottom.value=id;
if(!aoi.querySelector('.fdc-aoi-fixed')){const fixed=document.createElement('span');fixed.className='fdc-aoi-fixed';aoi.append(fixed)}
const fixed=aoi.querySelector('.fdc-aoi-fixed');const label=id?(top.selectedOptions[0]?.textContent||id):'Seleccioná una localidad arriba';if(fixed.textContent!==label)fixed.textContent=label;bottom.style.display='none';bottom.tabIndex=-1;bottom.setAttribute('aria-hidden','true');
if(!top.dataset.fdcSynced){top.addEventListener('change',()=>{bottom.value=top.value;update()});top.dataset.fdcSynced='1'}
if(!top.dataset.fdcHinted){const hint=document.createElement('span');hint.className='fdc-data-hint';view.append(hint);top.dataset.fdcHinted='1'}
const hint=view.querySelector('.fdc-data-hint');const count=(cache||[]).filter(r=>norm(r.AOI_ID)===id).length;const hintText=id&&count?`● ${count} trait${count===1?'':'s'} relevado${count===1?'':'s'}`:'';if(hint.textContent!==hintText)hint.textContent=hintText;
if(cache){for(const option of top.options){if(!option.value)continue;const n=cache.filter(r=>norm(r.AOI_ID)===option.value).length;const plain=option.textContent.replace(/^●\s*/, '');const newText=n?'● '+plain:plain;if(option.textContent!==newText)option.textContent=newText}}
}
let scheduled=false;new MutationObserver(()=>{if(scheduled)return;scheduled=true;requestAnimationFrame(()=>{scheduled=false;update()})}).observe(document.body,{childList:true,subtree:true});
const oldOpen=()=>{if(document.getElementById('fdc-root')&&!active){active=true;records().then(()=>update())}if(!document.getElementById('fdc-root'))active=false};setInterval(oldOpen,1200);
})();
