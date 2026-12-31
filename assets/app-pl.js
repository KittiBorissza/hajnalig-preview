import {attachPartnerClickTracking} from './partner-click-tracking.1c1088743d.js';
const $=s=>document.querySelector(s);
const menu=$('.menu');menu?.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));$('#nav').classList.toggle('open',open)});
const norm=s=>s.toLocaleLowerCase('hu').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const cards=[...document.querySelectorAll('.partner-card')];function filter(){let count=0;for(const c of cards){c.hidden=!(norm(c.dataset.name).includes(norm($('#search').value))&&(!$('#policy').value||c.dataset.policy===$('#policy').value));if(!c.hidden)count++}$('#results').textContent=count+(count===1?' wynik':(count%10>=2&&count%10<=4&&!(count%100>=12&&count%100<=14)?' wyniki':' wyników'));document.querySelectorAll('.venue-group').forEach(g=>g.hidden=!g.querySelector('.partner-card:not([hidden])'));}$('#search')?.addEventListener('input',filter);$('#policy')?.addEventListener('change',filter);
const key='hajnalig-preview-clicks', consentKey='hajnalig-preview-consent';function read(){try{const value=JSON.parse(localStorage.getItem(key)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch{return {}}}function consent(){try{return localStorage.getItem(consentKey)==='yes'}catch{return false}}function render(){const target=$('#stats');if(!target)return;target.replaceChildren();const stats=read();for(const [id,n] of Object.entries(stats).sort((a,b)=>b[1]-a[1])){const el=document.createElement('div');el.className='stats-row';el.textContent=id+' · '+n+' kattintás';target.append(el)}if(!Object.keys(stats).length)target.textContent='Még nincs tesztkattintás.'}attachPartnerClickTracking({hasConsent:consent,send:(name,data)=>{const stats=read();const id=data.partner_id+' / '+data.link_type;stats[id]=(stats[id]||0)+1;localStorage.setItem(key,JSON.stringify(stats));render()}});if($('#consent')){$('#consent').checked=consent();$('#consent').addEventListener('change',e=>{localStorage.setItem(consentKey,e.target.checked?'yes':'no');if(!e.target.checked)localStorage.removeItem(key);render()});$('#clear').addEventListener('click',()=>{localStorage.removeItem(key);render()});render()}
const claim=$('#claim');if(claim){const id=new URLSearchParams(location.search).get('profil');if(id)$('#claim-profile').value=id;claim.addEventListener('submit',e=>{e.preventDefault();const f=new FormData(claim);const blob=new Blob(['Szent György-hegy Hajnalig – profilpontosítás\nHelyszín: '+f.get('profile')+'\n\n'+f.get('changes')],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='profil-javaslat.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)})}

const strip=$('#spotlight-strip');
if(strip){
 const nodes=[...strip.children],day=Math.floor(Date.now()/86400000),shift=(day*3)%nodes.length;
 nodes.slice(shift).concat(nodes.slice(0,shift)).forEach(n=>strip.append(n));
 const prev=$('#strip-prev'),next=$('#strip-next');
 const scroll=direction=>{
  const first=strip.firstElementChild, gap=parseFloat(getComputedStyle(strip).columnGap)||0;
  const step=first.getBoundingClientRect().width+gap;
  strip.scrollBy({left:direction*step,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 };
 const update=()=>{prev.disabled=strip.scrollLeft<2;next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-2};
 prev.addEventListener('click',()=>scroll(-1));next.addEventListener('click',()=>scroll(1));
 strip.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);update();
}
if(document.body.dataset.page==='home'&&new URLSearchParams(location.search).has('helyszin'))location.replace('/hajnalig-preview/pl/hajnalig.html'+location.search+'#terkep');
const placeSelect=$('#map-place');
if(placeSelect){
 let places={},map=null,markers={},mode='art';
 const external=$('#map-external'),profile=$('#map-profile'),source=$('#map-source'),info=$('#map-selection');
 function setMode(next){
  mode=next;
  $('#illustrated-map').hidden=next!=='art';$('#geographic-map').hidden=next!=='geo';
  $('#map-art-tab').setAttribute('aria-pressed',String(next==='art'));
  $('#google-map-panel').hidden=next!=='google';$('#map-google-tab').setAttribute('aria-pressed',String(next==='google'));
  if(next==='google')loadGoogle(places[placeSelect.value]);
  $('#map-geo-tab').setAttribute('aria-pressed',String(next==='geo'));
  if(next==='geo'){
   if(!globalThis.L){info.textContent='Nie udało się załadować mapy geograficznej. Mapa ilustrowana jest nadal dostępna.';setMode('art');return}
   if(!map){
    map=L.map('geo-map',{scrollWheelPowiększ:false}).setView([46.835,17.453],14);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxPowiększ:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
    const points=[];
    for(const [id,p] of Object.entries(places)){
     if(!Number.isFinite(p.lat)||!Number.isFinite(p.lon)||Math.abs(p.lat)>90||Math.abs(p.lon)>180||!Number.isInteger(p.number))continue;
     const marker=L.marker([p.lat,p.lon],{title:p.name,alt:p.name,icon:L.divIcon({className:'geo-pin',html:'<span>'+p.number+'</span>',iconSize:[34,34],iconAnchor:[17,17]})}).addTo(map);
     marker.on('click',()=>selectPlace(id,false));markers[id]=marker;points.push([p.lat,p.lon]);
    }
    if(points.length)map.fitBounds(points,{padding:[22,22]});
   }
   requestAnimationFrame(()=>{map.invalidateSize();if(markers[placeSelect.value])map.panTo(markers[placeSelect.value].getLatLng());});
  }
 }
 function loadGoogle(p){
  const query=p ? (p.lat!=null?p.lat+','+p.lon:p.name+' Szent György-hegy Magyarország'):'Szent György-hegy, Magyarország';
  const frame=$('#google-map-frame');const url='https://maps.google.com/maps?'+new URLSearchParams({q:query,output:'embed'});if(frame.src!==url)frame.src=url;
 }
 function selectPlace(id,pan=true){
  placeSelect.value=id;const item=places[id];profile.hidden=!item;external.hidden=!item;source.hidden=true;
  document.querySelectorAll('.illustrated-pin').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mapId===id)));
  for(const [key,marker] of Object.entries(markers))marker.getElement()?.classList.toggle('is-selected',key===id);
  if(!item){if(mode==='google')loadGoogle();info.textContent='';return}
  profile.href='/hajnalig-preview/pl/places/'+encodeURIComponent(id)+'.html';
  info.textContent=item.name;
  try{const u=new URL(item.source);source.href=u.protocol==='https:'?u.href:'#'}catch{source.href='#'}
  const query=item.lat==null?item.name+' Szent György-hegy Magyarország':item.lat+','+item.lon;
  external.href='https://www.google.com/maps/search/?'+new URLSearchParams({api:'1',query});
  external.textContent=item.lat==null?'Znajdź w Mapach Google':'Lokalizacja w Mapach Google';
  for(const [key,val] of Object.entries({'id':id,'link-id':item.link?.link_id||id+'-map','link-type':'maps','relationship':'partner','placement':'terkep','campaign':'hegyi_kalauz'}))external.setAttribute('data-partner-'+key,val);
  if(mode==='geo'&&item.lat==null)setMode('art');
  if(mode==='google')loadGoogle(item);
  if(mode==='geo'&&markers[id]&&pan)map.panTo(markers[id].getLatLng());
  if(mode==='art'&&pan){
   const b=[...document.querySelectorAll('.illustrated-pin')].find(x=>x.dataset.mapId===id),sc=$('.illustrated-scroll');
   if(b&&sc){
    if(sc.clientWidth<700){sc.classList.add('zoomed');const z=$('.map-zoom');if(z){z.setAttribute('aria-pressed','true');z.textContent='Cała mapa';}}
    sc.scrollLeft=b.offsetLeft-sc.clientWidth/2;
   }
  }
 }
 fetch('/hajnalig-preview/assets/map-places.json').then(r=>{if(!r.ok)throw Error();return r.json()}).then(data=>{
  places=data;
  const initial=new URLSearchParams(location.search).get('helyszin');
  if(initial&&places[initial])selectPlace(initial);
  placeSelect.addEventListener('change',()=>selectPlace(placeSelect.value));
  document.querySelectorAll('.illustrated-pin').forEach(b=>b.addEventListener('click',()=>selectPlace(b.dataset.mapId,false)));
  $('#map-art-tab').addEventListener('click',()=>{setMode('art');selectPlace(placeSelect.value)});
  $('#map-geo-tab').addEventListener('click',()=>{setMode('geo');if(places[placeSelect.value]?.lat==null)selectPlace('');else selectPlace(placeSelect.value)});
  $('#map-google-tab').addEventListener('click',()=>{setMode('google');selectPlace(placeSelect.value)});
 }).catch(()=>{info.textContent='Nie udało się załadować informacji o miejscu. Spróbuj ponownie.'});
}
const pressFilters=[...document.querySelectorAll('[data-press-filter]')];
if(pressFilters.length){
 const rows=[...document.querySelectorAll('[data-media-category]')];
 const apply=(kind)=>{let n=0;rows.forEach(row=>{row.hidden=kind!=='all'&&row.dataset.mediaCategory!==kind;if(!row.hidden)n++});pressFilters.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pressFilter===kind)));$('#press-results').textContent=n+(n===1?' artykuł':(n%10>=2&&n%10<=4&&!(n%100>=12&&n%100<=14)?' artykuły':' artykułów'))};
 pressFilters.forEach(b=>b.addEventListener('click',()=>apply(b.dataset.pressFilter)));apply('all');
}

// Press identities travel in a single continuous row; motion can be stopped.
document.querySelectorAll('.media-marquee').forEach(m=>{
 const button=m.querySelector('.media-pause');
 const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
 const activate=()=>{m.classList.toggle('is-ready',!reduced.matches);};
 activate();reduced.addEventListener?.('change',activate);
 button.addEventListener('click',()=>{
  const paused=m.classList.toggle('is-paused');button.setAttribute('aria-pressed',String(paused));
  button.setAttribute('aria-label',paused?'Uruchom przewijanie logotypów':'Zatrzymaj przewijanie logotypów');button.textContent=paused?'▶':'Ⅱ';
 });
});

// Subtle sticky header; map controls and native lightbox.
const header=document.querySelector('header');
const updateHeader=()=>header?.classList.toggle('is-scrolled',window.scrollY>8);
window.addEventListener('scroll',updateHeader,{passive:true});updateHeader();
document.querySelectorAll('.map-zoom').forEach(button=>{
 const sc=button.closest('#illustrated-map').querySelector('.illustrated-scroll');
 button.addEventListener('click',()=>{
  const on=sc.classList.toggle('zoomed');button.setAttribute('aria-pressed',String(on));
  button.textContent=on?'Cała mapa':'Powiększ';
  if(on)sc.scrollLeft=(sc.scrollWidth-sc.clientWidth)/2;else sc.scrollLeft=0;
 });
});
document.querySelectorAll('.map-lightbox-open').forEach(link=>{
 link.addEventListener('click',e=>{
  if(!('HTMLDialogElement' in window))return;
  e.preventDefault();const dlg=document.createElement('dialog');dlg.className='map-lightbox';
  dlg.setAttribute('aria-label','Pełna mapa Hajnalig 2026');
  const close=document.createElement('button');close.type='button';close.textContent='Zamknij';
  const picture=document.createElement('img');picture.src=link.href;picture.alt='Pełna ilustrowana mapa Hajnalig 2026';
  dlg.append(close,picture);document.body.append(dlg);close.addEventListener('click',()=>dlg.close());
  dlg.addEventListener('close',()=>{dlg.remove();link.focus()},{once:true});dlg.showModal();close.focus();
 });
});

// Partner offer / fake-door prototype. Local, reversible expression of interest,
// no personal information, no active order or service promised.
const offerKey='hajnalig-preview-offer-interest-v1';
function readOffers(){try{const value=JSON.parse(localStorage.getItem(offerKey)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value:{}}catch{return {}}}
function updateOfferUI(){
 const offers=readOffers();
 document.querySelectorAll('[data-offer]').forEach(button=>{
  const selected=!!offers[button.dataset.offer];button.setAttribute('aria-pressed',String(selected));
  const msg=button.closest('.offer-card').querySelector('.offer-response');
  msg.hidden=!selected;msg.textContent=selected?'Köszönjük! Ez egy tervezett lehetőség, még nem elérhető. Az érdeklődésed ebben a böngészőben rögzítettük. Újabb kattintással visszavonhatod.':'';
 });
 const summary=document.querySelector('#offer-stats');
 if(summary){summary.replaceChildren();const active=Object.entries(offers).filter(([,n])=>n);if(!active.length)summary.textContent='Még nincs érdeklődési jelzés ebben a böngészőben.';
  for(const [key] of active){const row=document.createElement('p');row.textContent=key+' · 1 érdeklődési jelzés';summary.append(row);}}
}
document.querySelectorAll('[data-offer]').forEach(button=>button.addEventListener('click',()=>{
 const offers=readOffers(),key=button.dataset.offer; if(offers[key])delete offers[key];else offers[key]=1;
 try{localStorage.setItem(offerKey,JSON.stringify(offers))}catch{const msg=button.closest('.offer-card').querySelector('.offer-response');msg.hidden=false;msg.textContent='A helyi tárolás nem elérhető; a jelzést nem rögzítettük.';return;}updateOfferUI();
}));
document.querySelector('#clear-offers')?.addEventListener('click',()=>{try{localStorage.removeItem(offerKey)}catch{}updateOfferUI()});
updateOfferUI();

// Personal press digest, keyed by venue URL hash, with no tracking or local storage.
const venueReportSelect=$('#venue-report-select');
if(venueReportSelect){
 const panels=[...document.querySelectorAll('[data-venue-digest]')];
 const copyBtn=$('#copy-venue-report'),hint=$('#venue-report-hint'),status=$('#venue-report-status');
 const show=(id,changeHash=false)=>{
  const panel=panels.find(x=>x.id===id);
  panels.forEach(x=>x.hidden=x!==panel);
  venueReportSelect.value=panel?id:'';
  copyBtn.hidden=!panel;
  hint.hidden=!!panel;
  status.textContent='';
  if(changeHash){history.replaceState(null,'',location.pathname+location.search+(panel?'#'+panel.id:''))}
 };
 const fromHash=()=>{try{show(decodeURIComponent(location.hash.slice(1)))}catch{show('')}};
 venueReportSelect.addEventListener('change',()=>show(venueReportSelect.value,true));
 window.addEventListener('hashchange',fromHash);
 copyBtn.addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(location.href);status.textContent='Az összefoglaló linkje a vágólapra került.'}
  catch{status.textContent='A címsorból másolható az összefoglaló linkje.'}
 });
 fromHash();
}

// Detail-page navigation: an intentional sideways swipe or horizontal trackpad scroll.
// Vertical reading scroll, pinch zoom and interactions with controls are untouched.
const profileMain=document.querySelector('body[data-page^="partner/"] main');
if(profileMain){
 const targetFor=direction=>profileMain.querySelector('.profile-page-link.'+direction)?.href;
 let navigating=false,gesture=null,wheelSum=0,lastWheel=0;
 const excluded=el=>!!el.closest('a,button,input,textarea,select,summary,[contenteditable],iframe,video,[data-no-swipe]');
 const jump=direction=>{
  const url=targetFor(direction);if(!url||navigating)return;
  navigating=true;location.assign(url);
 };
 profileMain.addEventListener('touchstart',e=>{
  if(e.touches.length!==1||excluded(e.target)){gesture=null;return;}
  const t=e.touches[0];
  if(t.clientX<24||t.clientX>innerWidth-24){gesture=null;return;}
  gesture={x:t.clientX,y:t.clientY,start:Date.now(),vertical:false};
 },{passive:true});
 profileMain.addEventListener('touchmove',e=>{
  if(!gesture||e.touches.length!==1){gesture=null;return;}
  const t=e.touches[0],x=Math.abs(t.clientX-gesture.x),y=Math.abs(t.clientY-gesture.y);
  if(y>25&&y>x)gesture.vertical=true;
 },{passive:true});
 profileMain.addEventListener('touchend',e=>{
  if(!gesture||e.touches.length){gesture=null;return;}
  const t=e.changedTouches[0],dx=t.clientX-gesture.x,dy=t.clientY-gesture.y;
  if(!gesture.vertical&&Math.abs(dx)>Math.max(75,innerWidth*.18)&&Math.abs(dx)>Math.abs(dy)*1.6&&Date.now()-gesture.start<1200&&!window.getSelection()?.toString())jump(dx<0?'next':'prev');
  gesture=null;
 },{passive:true});
 profileMain.addEventListener('touchcancel',()=>{gesture=null},{passive:true});
 profileMain.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||excluded(e.target))return;
  const dx=e.deltaX||(e.shiftKey?e.deltaY:0),dy=e.shiftKey?0:e.deltaY;
  if(Math.abs(dx)<Math.abs(dy)*1.5||Math.abs(dx)<1){wheelSum=0;return;}
  e.preventDefault();
  const now=Date.now();if(now-lastWheel>300||Math.sign(wheelSum)!==Math.sign(dx))wheelSum=0;
  lastWheel=now;wheelSum+=dx*(e.deltaMode===1?16:e.deltaMode===2?innerWidth:1);
  if(Math.abs(wheelSum)>100)jump(wheelSum>0?'next':'prev');
 },{passive:false});
 window.addEventListener('pageshow',()=>{navigating=false;wheelSum=0;gesture=null});
}

const partnerSearch=document.querySelector('#partner-search');
partnerSearch?.addEventListener('input',()=>{
 const query=norm(partnerSearch.value.trim());
 document.querySelectorAll('.partner-report-directory li').forEach(li=>li.hidden=!norm(li.textContent).includes(query));
});


/* Enlarged hit boxes share overlapping space by nearest pin centre.
   The original illustrated map and its coordinates never move. */
function polishMapHitAreas(){
 document.querySelectorAll('.illustrated-canvas').forEach(canvas=>{
  const buttons=[...canvas.querySelectorAll('button.illustrated-pin')];
  if(!buttons.length)return;
  function refresh(){
   const rects=buttons.map(b=>b.getBoundingClientRect());
   if(rects.some(r=>!r.width||!r.height))return;
   const centers=rects.map(r=>({x:r.left+r.width/2,y:r.top+r.height/2}));
   buttons.forEach((b,i)=>{
    const r=rects[i],c=centers[i];
    let poly=[{x:0,y:0},{x:r.width,y:0},{x:r.width,y:r.height},{x:0,y:r.height}];
    for(let j=0;j<centers.length;j++){
     if(j===i)continue;
     const other=centers[j],dx=other.x-c.x,dy=other.y-c.y;
     if(!dx&&!dy)continue;
     const midX=(c.x+other.x)/2-r.left,midY=(c.y+other.y)/2-r.top;
     const side=p=>(p.x-midX)*dx+(p.y-midY)*dy;
     const clipped=[];
     for(let k=0;k<poly.length;k++){
      const a=poly[k],z=poly[(k+1)%poly.length],sa=side(a),sz=side(z);
      if(sa<=0)clipped.push(a);
      if((sa<=0)!==(sz<=0)){const t=sa/(sa-sz);clipped.push({x:a.x+(z.x-a.x)*t,y:a.y+(z.y-a.y)*t});}
     }
     poly=clipped;
     if(!poly.length)break;
    }
    b.style.clipPath=poly.length?'polygon('+poly.map(p=>p.x.toFixed(3)+'px '+p.y.toFixed(3)+'px').join(',')+')':'none';
   });
  }
  refresh();
  if('ResizeObserver' in window)new ResizeObserver(refresh).observe(canvas);
  canvas.querySelector('img')?.addEventListener('load',refresh);
  window.addEventListener('resize',refresh,{passive:true});
 });
}
polishMapHitAreas();
