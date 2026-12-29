const slides = [
  {category:'Championnat national · Sétif 2026',title:'Les minimes et cadets à Sétif',description:'Retour sur le championnat d’Algérie des minimes et cadets, du 23 au 26 décembre 2026.',color:'blue',photo:'https://favvdz.org/upload/8145'},
  {category:'Championnat d’Afrique · Dakar 2026',title:'L’Algérie à l’honneur',description:'La sélection algérienne célèbre son sixième titre africain consécutif.',color:'red'},
  {category:'Événement international · 2027',title:'Cap sur le championnat du monde',description:'L’Algérie se prépare à accueillir un grand rendez-vous du Vovinam Viet Vo Dao.',color:'green'}
];
const activities = [
  {type:'Championnat',title:'Résumé de la première journée du 6e Championnat d’Afrique – Dakar 2026',url:'https://www.facebook.com/share/v/1Cy8HWuVSn/'},
  {type:'Fédération',title:'Réunion de la Fédération africaine de Vovinam Viet Vo Dao – Dakar 2026',url:'https://www.facebook.com/share/r/1FjjiyfUcV/'},
  {type:'Institution',title:'Mot du président de la Fédération africaine, Maître Mohamed Djouadj',url:'https://www.facebook.com/share/v/14w7abxZ9Ja/'},
  {type:'Palmarès',title:'L’Algérie obtient le titre africain pour la sixième fois consécutive',url:'https://www.facebook.com/reel/1506789571349643?locale=fr_FR'},
  {type:'Formation',title:'Résumé du stage des maîtres à Tikjda',url:'https://www.facebook.com/reel/2390121988486708?locale=fr_FR'},
  {type:'Médias',title:'Koktel Sport sur la chaîne Ennahar TV',url:'https://www.youtube.com/watch?v=maONq5nmiHs'}
];
const resources = [
  {title:'Guide du Vovinam en Algérie',sub:'Guide pratique',url:'https://vovinam-dz.vercel.app/'},
  {title:'Système numérique de notation',sub:'Outil numérique',url:'https://avvf-digital-scoring-2026-o859.vercel.app/'},
  {title:'Championnat du monde Algérie 2027',sub:'Événement international',url:'https://www.facebook.com/share/r/1BrgemGUs3/'},
  {title:'Championnat d’Algérie juniors-seniors',sub:'Publication',url:'https://favvdz.org/FR/'}
];
const pictograms = [
  '<path d="M22 42V24l14-8 14 8v18M17 46h38M28 42V29h16v13"/>',
  '<path d="M20 18h32v28H20zM26 25h20M26 32h20M26 39h12"/>',
  '<circle cx="36" cy="27" r="9"/><path d="M18 48c2-10 10-15 18-15s16 5 18 15"/>',
  '<circle cx="36" cy="29" r="12"/><path d="m28 39-4 13 12-6 12 6-4-13"/>',
  '<path d="M18 24l18-9 18 9-18 9zM24 30v12c8 8 16 8 24 0V30"/>',
  '<rect x="18" y="20" width="36" height="27" rx="4"/><path d="m32 27 12 7-12 7z"/>'
];
function icon(i){return '<svg viewBox="0 0 72 64" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+pictograms[i%pictograms.length]+'</svg>'}
let active=0;
const dots=document.querySelector('#dots');
function showSlide(i){
  active=(i+slides.length)%slides.length;
  const s=slides[active];
  document.querySelector('.feature').dataset.color=s.color;
  document.querySelector('#feature-category').textContent=s.category;
  document.querySelector('#feature-title').textContent=s.title;
  document.querySelector('#feature-description').textContent=s.description;
  const photo=document.querySelector('#feature-photo');
  photo.hidden=true;
  photo.onload=()=>{photo.hidden=false};
  photo.onerror=()=>{photo.hidden=true};
  if(s.photo) photo.src=s.photo;
  else {photo.onload=null;photo.removeAttribute('src')}
  dots.querySelectorAll('button').forEach((b,j)=>{b.classList.toggle('selected',j===active);b.setAttribute('aria-pressed',String(j===active))});
}
slides.forEach((s,i)=>{
  const b=document.createElement('button');b.setAttribute('aria-label','Actualité '+(i+1));b.onclick=()=>showSlide(i);dots.append(b);
});
document.querySelector('#prev').onclick=()=>showSlide(active-1);
document.querySelector('#next').onclick=()=>showSlide(active+1);
showSlide(0);
const grid=document.querySelector('#activity-grid');
activities.forEach((a,i)=>{
  const card=document.createElement('article');card.className='activity-card';
  card.innerHTML='<div class="card-visual visual-'+i+'"><div class="rings"></div><div class="visual-icon">'+icon(i)+'</div><span class="card-number">0'+(i+1)+'</span></div><div class="card-copy"><span class="card-type"></span><h3></h3><button class="read">Découvrir <span>→</span></button></div>';
  card.querySelector('.card-type').textContent=a.type;
  card.querySelector('h3').textContent=a.title;
  const photo=document.createElement('img');
  photo.alt='';photo.loading='lazy';photo.className='activity-photo';
  photo.onerror=()=>photo.remove();
  photo.src='https://favvdz.org/upload/'+[8143,8163,8196,8240,8237,8262][i];
  card.querySelector('.card-visual').prepend(photo);
  card.querySelector('button').onclick=()=>detail(a.title,a.type,a.url);
  grid.append(card);
});
const resourceGrid=document.querySelector('#resource-grid');
resources.forEach((r,i)=>{
  const b=document.createElement('button');b.className='resource';
  b.innerHTML='<span class="resource-icon">'+icon(i+1)+'</span><span class="resource-copy"><small></small><strong></strong></span><span class="resource-arrow">↗</span>';
  b.querySelector('small').textContent=r.sub;b.querySelector('strong').textContent=r.title;
  b.onclick=()=>detail(r.title,r.sub,r.url);resourceGrid.append(b);
});
const dialog=document.querySelector('#detail');
function detail(title,category,url){
  const content=document.querySelector('#detail-content');content.replaceChildren();
  const label=document.createElement('div');label.className='eyebrow';label.textContent=category;
  const h=document.createElement('h2');h.textContent=title;
  const p=document.createElement('p');p.textContent='Consulter la publication ou la ressource sur son site de référence.';
  const a=document.createElement('a');a.className='dialog-link';a.href=url;a.target='_blank';a.rel='noopener';a.textContent='Ouvrir la ressource ↗';
  content.append(label,h,p,a);dialog.showModal();
}
document.querySelector('#close-detail').onclick=()=>dialog.close();
const toggle=document.querySelector('.menu-toggle'), nav=document.querySelector('#main-nav');
toggle.onclick=()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('open',open)};
nav.querySelectorAll('a').forEach(a=>a.onclick=()=>{nav.classList.remove('open');toggle.setAttribute('aria-expanded','false')});
