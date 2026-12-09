'use strict';
const SOURCE='https://www.mcoccalendar.com/';
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl=url=>{try{const u=new URL(url);return ['https:','http:'].includes(u.protocol)?u.href:'#';}catch{return '#';}};
const imageUrl=(name,pool=false)=>name?`${SOURCE}assets/${pool?'pools':'images'}/${encodeURIComponent(name)}.webp`:'icon.svg';
const readPreference=(key,fallback)=>{try{return localStorage.getItem(key)||fallback;}catch{return fallback;}};
const writePreference=(key,value)=>{try{localStorage.setItem(key,value);}catch{}};
let zone=readPreference('mcoc-zone',Intl.DateTimeFormat().resolvedOptions().timeZone||'Europe/Madrid');
try{new Intl.DateTimeFormat('es',{timeZone:zone});}catch{zone='Europe/Madrid';}
let data=null,events=[],active='all',chosenDay=null,month=new Date(),loading=false,installPrompt=null;
const filters=[['all','Todos'],['week','Esta semana'],['live','En curso'],['alliance','Alianza'],['battlegrounds','Campos de batalla'],['coliseum','Coliseo'],['towers','Torres'],['champions','Personajes'],['sales','Ofertas']];
function startDate(e){
 if(!/^\d{1,2}\/\d{1,2}\/\d{2}$/.test(e.start))return null;
 const [m,d,y]=e.start.split('/').map(Number),[h,min]=(e.time||'18:00').split(':').map(Number);
 return new Date(Date.UTC(2000+y,m-1,d,h,min));
}
function endDate(e){const start=startDate(e),match=/^(\d+)([dhm])$/.exec(e.duration||'');return start&&match?new Date(+start+Number(match[1])*({d:86400000,h:3600000,m:60000}[match[2]])):null;}
function key(date){return new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(date);}
function dayLabel(k){return new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(k+'T12:00:00Z'));}
function fmt(date,full=false){return date?new Intl.DateTimeFormat('es-ES',{timeZone:zone,day:'numeric',month:full?'long':'short',...(full?{year:'numeric',hour:'2-digit',minute:'2-digit'}:{})}).format(date):'Fecha por confirmar';}
function title(e){return e.es?.title||e.title;}
function subtitle(e){return e.es?.subtitle||e.subtitle||'';}
function tags(e){return(e.tags||[]).map(t=>t.replace(/,+$/,'').toLowerCase());}
function fold(s){return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();}
function onDay(e,k){const s=startDate(e),end=endDate(e);return s&&key(s)<=k&&(end?key(new Date(+end-1))>=k:key(s)===k);}
function matchEvent(e){
 const query=fold($('search').value.trim());
 if(query&&!fold([title(e),subtitle(e),e.es?.description,e.title,e.subtitle,...tags(e)].join(' ')).includes(query))return false;
 const now=new Date(),s=startDate(e),end=endDate(e);
 if(active==='live'&&!(s&&s<=now&&end&&end>now))return false;
 if(active==='week'){
  const today=key(now),d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));const lo=d.toISOString().slice(0,10);d.setUTCDate(d.getUTCDate()+6);const hi=d.toISOString().slice(0,10);
  if(!s||key(s)>hi||(end?key(new Date(+end-1)):key(s))<lo)return false;
 }
 if(!['all','week','live'].includes(active)&&!tags(e).includes(active))return false;
 if(chosenDay&&!onDay(e,chosenDay))return false;
 return true;
}
function card(e,ending=false){
 if(ending)return `<button class="ended" data-event="${e.id}"><span>TERMINA</span>${esc(title(e))} ${esc(subtitle(e))}</button>`;
 return `<button class="event" data-event="${e.id}"><img loading="lazy" src="${imageUrl(e.image)}" alt=""><span class="copy"><strong>${esc(title(e))}</strong><small>${esc(subtitle(e))}${e.translationPending?' · Traducción pendiente':''}</small></span>${e.duration?`<span class="duration">${esc(e.duration.replace('d',' días').replace('h',' h').replace('m',' min'))}</span>`:!startDate(e)?`<span class="duration">${esc(e.es?.time||'Por confirmar')}</span>`:''}</button>`;
}
function render(){
 if(!data)return;
 $('filters').innerHTML=filters.map(([id,label])=>`<button data-filter="${id}" class="${active===id?'active':''}" aria-pressed="${active===id}">${label}</button>`).join('');
 const selected=events.filter(matchEvent),today=key(new Date()),groups=new Map(),shown=new Set();
 function add(k,e,ending=false){if(!groups.has(k))groups.set(k,[]);groups.get(k).push({e,ending});shown.add(e.id);}
 selected.forEach(e=>{
  const s=startDate(e),end=endDate(e);
  if(chosenDay){add(chosenDay,e);return;}
  if(active==='live'){add(today,e);return;}
  if(!s){if(active!=='week')add('soon',e);return;}
  if($('past').checked||key(s)>=today||(end&&key(end)>=today)){
   if(!$('past').checked&&key(s)<today&&end&&end>new Date())add('active',e);
   else if($('past').checked||key(s)>=today)add(key(s),e);
  }
  if(end&&($('past').checked||key(end)>=today))add(key(end),e,true);
 });
 const order=k=>k==='active'?'0000':k==='soon'?'9999':k;
 $('events').innerHTML=[...groups].sort(([a],[b])=>order(a).localeCompare(order(b))).map(([k,rows])=>`<section class="day-group"><h2>${k==='active'?'Ya están en curso':k==='soon'?'Próximamente · fecha por confirmar':esc(dayLabel(k))}${k===today?'<span class="today-dot" aria-label="Hoy"></span>':''}</h2>${rows.sort((a,b)=>Number(a.ending)-Number(b.ending)).map(({e,ending})=>card(e,ending)).join('')}</section>`).join('')||'<p class="empty">No hay eventos con estos filtros. Prueba otra fecha o búsqueda.</p>';
 $('result-count').textContent=`${shown.size} de ${events.length} eventos${chosenDay?' · '+dayLabel(chosenDay):''}`;
 renderCalendar();
}
function renderCalendar(){
 const y=month.getFullYear(),m=month.getMonth();
 $('month-label').textContent=new Intl.DateTimeFormat('es-ES',{month:'long',year:'numeric'}).format(new Date(y,m,1));
 const offset=(new Date(y,m,1).getDay()+6)%7,n=new Date(y,m+1,0).getDate(),today=key(new Date());
 let out='<span></span>'.repeat(offset);
 for(let d=1;d<=n;d++){
  const k=`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`,count=events.filter(e=>onDay(e,k)).length;
  out+=`<button data-day="${k}" class="${k===today?'today ':''}${k===chosenDay?'selected':''}" aria-pressed="${k===chosenDay}" aria-label="${esc(dayLabel(k))}: ${count} eventos">${d}${count?'<i></i>':''}</button>`;
 }
 $('calendar-grid').innerHTML=out;
}
function renderFeatured(){
 $('featured').innerHTML=events.filter(e=>tags(e).includes('featured')).sort((a,b)=>(startDate(a)||Infinity)-(startDate(b)||Infinity)).map(e=>`<button class="feature" data-event="${e.id}"><img src="${imageUrl(e.image)}" alt="" loading="lazy"><div><strong>${esc(title(e))}</strong><small>${esc(fmt(startDate(e)))}</small></div></button>`).join('');
}
function openDetail(id){
 const e=events.find(e=>e.id===id);if(!e)return;
 const s=startDate(e),end=endDate(e);
 $('detail-body').innerHTML=`<img class="hero-img" src="${imageUrl(e.image)}" alt="${esc(title(e))}"><div class="detail-content"><h2 id="detail-title">${esc(title(e))}</h2><p class="subtitle">${esc(subtitle(e))}</p><div class="date-box">${s?`<b>Empieza:</b> ${fmt(s,true)}<br>${end?`<b>Termina:</b> ${fmt(end,true)}<br>`:''}<span>Horario: ${esc(zone)}</span>`:`<b>Fecha por confirmar</b> · ${esc(e.es?.time||e.time)}`}</div>${e.es?.description||e.description?`<p class="description">${esc(e.es?.description||e.description)}</p>`:''}${e.translationPending?'<p class="credit">Texto nuevo: traducción pendiente. Se conserva la información original.</p>':''}<div class="detail-links">${(e.es?.link||e.link||[]).map(l=>`<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener noreferrer">${esc(l.label)} ↗</a>`).join('')}</div>${e.extra?`<a href="${imageUrl(e.extra,true)}" target="_blank" rel="noopener"><img class="pool-img" loading="lazy" src="${imageUrl(e.extra,true)}" alt="Personajes y recompensas de ${esc(title(e))}. Imagen original; pulsa para ampliar."></a>`:''}<div class="detail-links">${s?`<button class="primary" data-ics="${e.id}">＋ Añadir a mi calendario</button>`:''}<button data-share="${e.id}">Copiar enlace</button></div><p class="credit">Fuente: <a href="${SOURCE}" target="_blank" rel="noopener">Norm’s MCOC Calendar</a>. Imágenes originales; los enlaces externos pueden estar en inglés.</p></div>`;
 if(!$('detail').open)$('detail').showModal();
 history.replaceState(null,'','#evento='+id);
}
function closeDetail(){ $('detail').close();history.replaceState(null,'',location.pathname+location.search); }
function notify(message){$('toast').textContent=message;$('toast').hidden=false;setTimeout(()=>$('toast').hidden=true,5000);}
function icsText(e){
 const stamp=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}Z$/,'Z');
 const escape=s=>String(s||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
 const s=startDate(e),end=endDate(e);
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TheShori//Calendario MCOC//ES','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:${e.id}@calendario-mcoc.theshori`,`DTSTAMP:${stamp(new Date())}`,`DTSTART:${stamp(s)}`,...(end?[`DTEND:${stamp(end)}`]:[]),`SUMMARY:${escape(title(e)+(subtitle(e)?' · '+subtitle(e):''))}`,`DESCRIPTION:${escape((e.es?.description||'')+'\nFuente: '+SOURCE)}`,`URL:${location.href.split('#')[0]}#evento=${e.id}`,'END:VEVENT','END:VCALENDAR'];
 // RFC 5545 folding is byte-based, not character-based.
 return lines.map(line=>{let rows=[],part='',bytes=0;for(const c of line){let n=new TextEncoder().encode(c).length;if(bytes+n>74){rows.push(part);part=' ';bytes=1;}part+=c;bytes+=n;}rows.push(part);return rows.join('\r\n');}).join('\r\n')+'\r\n';
}
function downloadIcs(id){const e=events.find(e=>e.id===id);if(!e||!startDate(e))return;const url=URL.createObjectURL(new Blob([icsText(e)],{type:'text/calendar;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='mcoc-'+id+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
async function load(){
 if(loading)return;loading=true;$('refresh').disabled=true;
 try{
  const r=await fetch('data/events.json?t='+Math.floor(Date.now()/60000),{cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);
  const incoming=await r.json();if(!Array.isArray(incoming.events)||!incoming.events.length)throw Error('Datos no válidos');
  data=incoming;events=data.events;renderFeatured();render();
  $('sync').textContent='Fuente comprobada: '+fmt(new Date(data.checkedAt),true);
  const stale=Date.now()-new Date(data.checkedAt)>3*3600000;
  $('notice').hidden=!stale&&!data.translationPendingCount;
  $('notice').textContent=stale?'La última comprobación tiene más de 3 horas. Se muestra la última copia disponible; puedes contrastarla con la fuente.':`${data.translationPendingCount} textos nuevos pendientes de traducción. Se actualizarán en próximas sincronizaciones.`;
  const id=new URLSearchParams(location.hash.slice(1)).get('evento');if(id&&!$('detail').open)openDetail(id);
 }catch(err){
  $('sync').textContent='No se ha podido actualizar';$('notice').hidden=false;$('notice').textContent='No se pudo cargar el calendario. Revisa tu conexión y pulsa ↻ para reintentar.';
  if(!data)$('events').innerHTML='<p class="empty">Calendario no disponible temporalmente. <a href="https://www.mcoccalendar.com/">Consultar la fuente ↗</a></p>';
 }finally{loading=false;$('refresh').disabled=false;}
}
const zones=[...new Set([zone,'Europe/Madrid','Atlantic/Canary','America/Mexico_City','America/Bogota','America/Argentina/Buenos_Aires','America/Santiago','UTC'])];
$('timezone').innerHTML=zones.map(z=>`<option value="${esc(z)}" ${z===zone?'selected':''}>${esc(z.replaceAll('_',' '))}</option>`).join('');
$('timezone').onchange=()=>{zone=$('timezone').value;writePreference('mcoc-zone',zone);render();renderFeatured();if($('detail').open)openDetail(new URLSearchParams(location.hash.slice(1)).get('evento'));};
$('search').oninput=render;$('past').onchange=render;$('refresh').onclick=load;
$('calendar-toggle').onclick=()=>{$('calendar-panel').hidden=!$('calendar-panel').hidden;if(!$('calendar-panel').hidden)$('calendar-panel').scrollIntoView({behavior:'smooth',block:'center'});};
$('prev').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);renderCalendar();};
$('next').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);renderCalendar();};
$('clear-day').onclick=()=>{chosenDay=null;render();};
$('close').onclick=closeDetail;$('detail').addEventListener('cancel',e=>{e.preventDefault();closeDetail();});
$('detail').onclick=e=>{if(e.target===$('detail')){const r=$('detail').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closeDetail();}};
document.addEventListener('click',async e=>{
 const button=e.target.closest('[data-event],[data-filter],[data-day],[data-ics],[data-share]');if(!button)return;
 if(button.dataset.event)openDetail(button.dataset.event);
 if(button.dataset.filter){active=button.dataset.filter;render();}
 if(button.dataset.day){chosenDay=button.dataset.day;render();}
 if(button.dataset.ics)downloadIcs(button.dataset.ics);
 if(button.dataset.share){try{await navigator.clipboard.writeText(location.href.split('#')[0]+'#evento='+button.dataset.share);notify('Enlace copiado');}catch{notify('Puedes copiar el enlace desde la barra de direcciones.');}}
});
document.addEventListener('error',e=>{if(e.target.tagName==='IMG'&&!e.target.classList.contains('image-fallback')){e.target.classList.add('image-fallback');e.target.src='icon.svg';}},true);
window.addEventListener('hashchange',()=>{const id=new URLSearchParams(location.hash.slice(1)).get('evento');if(id)openDetail(id);else if($('detail').open)$('detail').close();});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
$('install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;}else notify('En el menú de tu navegador, elige «Añadir a pantalla de inicio» o «Instalar aplicación».');};
if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
load();setInterval(()=>{if(!document.hidden)load();},300000);
