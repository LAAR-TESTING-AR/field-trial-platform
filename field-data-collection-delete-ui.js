/* FTP Data Collection: delete connector and quality card styling, for V4. */
(()=>{'use strict';
const api=window.FTPDataCollection;
if(!api)return;
api.configure({deleteRecord:async record=>{
  const id=Number(record.ID??record.Id??record.id);
  if(!Number.isSafeInteger(id)||id<=0)throw Error('ID de SharePoint inválido');
  const url=window.FTP_CONFIG.getFlowUrl('dataCollectionDelete');
  const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({itemId:id})});
  if(!res.ok)throw Error('HTTP '+res.status);
  const result=await res.json();
  if(result.success!==true)throw Error(result.message||'El flujo no confirmó la eliminación');
  return result;
}});
const css=document.createElement('style');css.textContent=`#fdc-root .fdc-card{position:relative;border:2px solid #aebcb4!important;padding:17px!important;display:flex;flex-direction:column;gap:9px;min-height:170px}#fdc-root .fdc-card.fdc-card-G{border-color:#20a45c!important}#fdc-root .fdc-card.fdc-card-Q{border-color:#e5b02c!important}#fdc-root .fdc-card.fdc-card-S{border-color:#d84b4b!important}#fdc-root .fdc-card .fdc-q{order:-1;align-self:flex-end;display:inline-block;font-weight:800;font-size:14px;border-radius:20px;padding:5px 11px}#fdc-root .fdc-card strong{display:block;padding-right:4px}#fdc-root .fdc-card p{margin:0 0 6px}#fdc-root .fdc-card button{margin-top:auto;align-self:flex-start}#fdc-root .fdc-card button+button{margin-top:3px;background:#ffe1df!important;color:#8e2525!important}`;document.head.append(css);
function enhance(){const root=document.getElementById('fdc-root');if(!root)return;for(const card of root.querySelectorAll('.fdc-card')){const q=card.querySelector('.fdc-q');if(!q)continue;const v=q.textContent.trim().toUpperCase();card.classList.remove('fdc-card-G','fdc-card-Q','fdc-card-S');if(['G','Q','S'].includes(v))card.classList.add('fdc-card-'+v);const b=[...card.querySelectorAll('button')].find(x=>/detalles\s*\/\s*actualizar/i.test(x.textContent));if(b)b.textContent='✏️ Actualizar';}}
let pending=false;new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;enhance()})}).observe(document.body,{childList:true,subtree:true});enhance();
})();
