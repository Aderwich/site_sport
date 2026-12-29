const params=new URLSearchParams(location.search);
const view=params.get('vue')||'ligues';
const id=Number(params.get('id')||0);
const content=document.querySelector('#directory-content');
const crumb=document.querySelector('#breadcrumbs');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const url=(v,n)=>'annuaire.html?'+new URLSearchParams(n?{vue:v,id:n}:{vue:v});
const link=(text,v,n)=>'<a href="'+esc(url(v,n))+'">'+esc(text)+'</a>';
const mapUrl=address=>'https://www.openstreetmap.org/search?query='+encodeURIComponent(address);
function localToday(){
  const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function dateLabel(s){return new Date(s+'T12:00:00').toLocaleDateString('fr-DZ',{day:'numeric',month:'long',year:'numeric'})}
function banner(k,title,description){return '<section class="directory-banner"><div class="eyebrow">'+esc(k)+'</div><h1>'+esc(title)+'</h1><p>'+esc(description)+'</p></section>'}
function section(title,body){return '<section class="directory-section"><h2>'+esc(title)+'</h2>'+body+'</section>'}
function empty(text){return '<div class="directory-empty">'+esc(text)+'</div>'}
function button(text,v,n){return '<a class="directory-button" href="'+esc(url(v,n))+'">'+esc(text)+' →</a>'}
function leagueName(l){return 'Ligue de la Wilaya '+(/^[aàâäeéèêëiîïoôöuùûüh]/i.test(l.name)?'d’':'de ')+l.name}
function logoImage(item){return item.logo?'<img class="directory-logo" src="'+esc(item.logo)+'" alt="">':''}
function leagueCard(l,clubs){const count=clubs.filter(c=>c.league_id===l.id).length;
  return '<a class="directory-card" href="'+esc(url('ligue',l.id))+'">'+logoImage(l)+'<span class="eyebrow">Ligue de wilaya</span><h3>'+esc(leagueName(l))+'</h3><p>Wilaya · '+esc(l.name)+'</p><p>'+count+' club'+(count>1?'s':'')+' affilié'+(count>1?'s':'')+'</p><span class="card-action">Voir la ligue →</span></a>';
}
function clubCard(c,leagues){const l=leagues.find(l=>l.id===c.league_id);
  return '<a class="directory-card" href="'+esc(url('club',c.id))+'">'+logoImage(c)+'<span class="eyebrow">Club affilié</span><h3>'+esc(c.name)+'</h3><p>Wilaya · '+esc(l?.name||'—')+'</p><p>📍 '+esc(c.commune||c.address||'Emplacement non renseigné')+'</p><span class="card-action">Voir la fiche du club →</span></a>';
}
function eventCards(events){
  if(!events.length)return empty('Aucun événement dans cette catégorie pour le moment.');
  return '<div class="event-list">'+events.map(e=>'<article class="directory-card"><span class="date-pill">'+esc(dateLabel(e.date))+'</span><h3>'+esc(e.title)+'</h3><p>📍 '+esc(e.location)+'</p></article>').join('')+'</div>';
}
function grid(items){return items.length?'<div class="directory-grid">'+items.join('')+'</div>':empty('Aucun résultat pour le moment.')}
function breadcrumbs(items){crumb.innerHTML=items.map((item,i)=>(i?'<span aria-hidden="true">/</span>':'')+(item[1]?link(item[0],item[1],item[2]):'<span aria-current="page">'+esc(item[0])+'</span>')).join('')}
function missing(){breadcrumbs([['Ligues','ligues'],['Page introuvable']]);content.innerHTML=empty('Cette fiche est introuvable.')+button('Retour aux ligues','ligues')}
async function start(){
  const res=await fetch('/api/public');if(!res.ok)throw Error('Chargement impossible');
  const {leagues,clubs,events}=await res.json();
  const league=leagues.find(l=>l.id===id);
  const club=clubs.find(c=>c.id===id);
  document.querySelector(view==='clubs'||view==='club'?'#nav-clubs':'#nav-ligues').classList.add('active');
  if(view==='ligues'){
    breadcrumbs([['Accueil','ligues'],['Ligues']]);
    crumb.innerHTML='<a href="accueil.html">Accueil</a><span>/</span><span aria-current="page">Ligues</span>';
    content.innerHTML=banner('Réseau fédéral','Les ligues de wilaya','Choisissez une ligue pour découvrir ses événements et les clubs de sa wilaya.')+
      section('Toutes les ligues',grid(leagues.map(l=>leagueCard(l,clubs))));
  } else if(view==='ligue'){
    if(!league)return missing();
    const local=clubs.filter(c=>c.league_id===id);
    const all=events.filter(e=>e.league_id===id);
    const today=localToday();
    const upcoming=all.filter(e=>e.date>=today).sort((a,b)=>a.date.localeCompare(b.date));
    const past=all.filter(e=>e.date<today).sort((a,b)=>b.date.localeCompare(a.date));
    breadcrumbs([['Accueil'],['Ligues','ligues'],[leagueName(league)]]);
    crumb.querySelector('span').outerHTML='<a href="accueil.html">Accueil</a>';
    content.innerHTML=banner('Ligue de wilaya',leagueName(league),'Wilaya · '+league.name)+
      '<div class="directory-stats">'+[['Clubs affiliés',local.length],['Événements à venir',upcoming.length],['Événements passés',past.length]].map(([label,n])=>'<div class="directory-stat"><strong>'+n+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
      button('Voir les clubs de la wilaya','clubs',id)+
      (league.president||league.address||league.public_phone||league.public_email?section('Informations de la ligue','<div class="detail-panel">'+logoImage(league)+[
        ['Président',league.president],['Adresse',league.address],['Téléphone',league.public_phone],['E-mail',league.public_email]
      ].filter(x=>x[1]).map(([label,value])=>'<div class="contact-line"><b>'+esc(label)+'</b>'+esc(value)+'</div>').join('')+'</div>'):'')+
      section('Événements à venir',eventCards(upcoming))+
      section('Événements passés',eventCards(past));
  } else if(view==='clubs'){
    if(id&&!league)return missing();
    breadcrumbs([['Ligues','ligues'],...(league?[['Ligue · '+league.name,'ligue',id]]:[]),['Clubs']]);
    const filtered=league?clubs.filter(c=>c.league_id===id):clubs;
    content.innerHTML=banner('Annuaire des clubs',league?'Clubs de '+league.name:'Tous les clubs','Sélectionnez un club pour consulter son emplacement et ses coordonnées.')+
      '<div class="directory-filter"><label for="wilaya-filter">Wilaya</label><select id="wilaya-filter"><option value="">Toutes les wilayas</option>'+leagues.map(l=>'<option value="'+l.id+'" '+(l.id===id?'selected':'')+'>'+esc(l.name)+'</option>').join('')+'</select></div>'+
      section(filtered.length+' club'+(filtered.length>1?'s':''),grid(filtered.map(c=>clubCard(c,leagues))));
    document.querySelector('#wilaya-filter').onchange=e=>location.href=url('clubs',Number(e.target.value));
  } else if(view==='club'){
    if(!club)return missing();
    const l=leagues.find(l=>l.id===club.league_id);
    breadcrumbs([['Ligues','ligues'],...(l?[[l.name,'ligue',l.id],['Clubs','clubs',l.id]]:[['Clubs','clubs']]),[club.name]]);
    const phone=club.public_phone.replace(/[^+\d]/g,'');
    const email=club.public_email;
    const contact='<div class="contact-line"><b>Adresse</b>'+esc(club.address||'Non renseignée')+'</div>'+
      '<div class="contact-line"><b>Téléphone</b>'+(phone?'<a href="tel:'+esc(phone)+'">'+esc(club.public_phone)+'</a>':'Non renseigné')+'</div>'+
      '<div class="contact-line"><b>E-mail</b>'+(email?'<a href="mailto:'+esc(encodeURIComponent(email))+'">'+esc(email)+'</a>':'Non renseigné')+'</div>';
    content.innerHTML=banner('Fiche du club',club.name,'Wilaya · '+(l?.name||'Non renseignée'))+
      '<div class="detail-layout"><section class="detail-panel">'+logoImage(club)+'<h2>Présentation</h2><p>'+esc(club.description||'Présentation non renseignée.')+'</p>'+
      (club.commune?'<p>Commune · '+esc(club.commune)+'</p>':'')+
      (club.president?'<p>Président · '+esc(club.president)+'</p>':'')+
      (club.address?'<a class="directory-button" href="'+esc(mapUrl(club.address))+'" target="_blank" rel="noopener">Voir la zone sur la carte ↗</a>':'')+
      (l?button('Retour à la liste des clubs','clubs',l.id):button('Retour aux clubs','clubs'))+
      '</section><aside class="detail-panel"><h2>Contact</h2>'+contact+'</aside></div>';
  } else missing();
}
start().catch(()=>{content.innerHTML=empty('Impossible de charger l’annuaire. Lancez le serveur Python puis actualisez la page.')});
