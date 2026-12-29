const app = document.querySelector('#app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names = {federation:'Fédération',ligue:'Ligue',club:'Club'};
const wilayas=['Adrar','Chlef','Laghouat','Oum El Bouaghi','Batna','Béjaïa','Biskra','Béchar','Blida','Bouira','Tamanrasset','Tébessa','Tlemcen','Tiaret','Tizi Ouzou','Alger','Djelfa','Jijel','Sétif','Saïda','Skikda','Sidi Bel Abbès','Annaba','Guelma','Constantine','Médéa','Mostaganem','M’Sila','Mascara','Ouargla','Oran','El Bayadh','Illizi','Bordj Bou Arréridj','Boumerdès','El Tarf','Tindouf','Tissemsilt','El Oued','Khenchela','Souk Ahras','Tipaza','Mila','Aïn Defla','Naâma','Aïn Témouchent','Ghardaïa','Relizane','Timimoun','Bordj Badji Mokhtar','Ouled Djellal','Béni Abbès','In Salah','In Guezzam','Touggourt','Djanet','El M’Ghair','El Meniaa','Aflou','Barika','Ksar Chellah','Messaad','Aïn Oussara','Boussaâda','El Bayadh Sidi Cheikh','Al-Qantara','Bir Al-Ater','Qasr Al-Bukhari','Al-Arisha'];
let role='federation', scope=1, section='Vue générale', data=null, page='accueil', timer;
let clubEditor=null;
function toast(msg){const t=document.querySelector('#toast');t.textContent=msg;t.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>t.classList.remove('show'),3500)}
async function load(){
  let res;
  try{res=await fetch('/api/data?'+new URLSearchParams({role,scope}),{cache:'no-store'})}
  catch{throw Error('Le serveur Python ne répond pas à cette page.')}
  let body;
  try{body=await res.json()}catch{throw Error('Le serveur ne renvoie pas les données attendues.')}
  if(!res.ok) throw Error(body.error||'Le serveur a signalé une erreur.');
  if(!body.sport||!body.directory) throw Error('Le serveur lancé correspond à une ancienne version du projet.');
  data=body;
}
function clubName(id){return data.clubs.find(c=>c.id===id)?.name || '—'}
function leagueName(id){return data.leagues.find(l=>l.id===id)?.name || '—'}
function dateLabel(s){return new Date(s+'T12:00:00').toLocaleDateString('fr-DZ',{day:'numeric',month:'long',year:'numeric'})}
function heading(k,t){return '<div class="section-head"><div><div class="kicker">'+k+'</div><h2>'+t+'</h2></div></div>'}
function stats(items){return '<div class="stats">'+items.map(([icon,n,label])=>'<div class="stat"><span class="stat-icon">'+icon+'</span><div><b>'+esc(n)+'</b><small>'+esc(label)+'</small></div></div>').join('')+'</div>'}
function newsCards(items){return '<div class="grid">'+items.map(n=>'<article class="card"><div class="card-art"><span class="tag">ACTUALITÉ</span></div><div class="card-body"><h3>'+esc(n.title)+'</h3><p>'+esc(n.summary)+'</p></div></article>').join('')+'</div>'}
function eventCards(items){return '<div class="grid">'+items.map(e=>'<article class="card"><div class="card-art"><span class="tag">'+esc(dateLabel(e.date))+'</span></div><div class="card-body"><h3>'+esc(e.title)+'</h3><p>Lieu · '+esc(e.location)+'</p></div></article>').join('')+'</div>'}
function renderPublic(){
  if(page==='accueil'){
    app.innerHTML='<div class="wrap"><section class="hero"><div class="hero-copy"><div class="eyebrow">Fédération algérienne</div><h1>Vovinam<br>Viet Vo Dao</h1><p>Une discipline, des valeurs, une communauté sportive à travers l’Algérie.</p><div class="actions"><a class="primary" href="#evenements">Découvrir les événements →</a><a class="secondary" href="#clubs">Nos clubs</a></div></div><div class="hero-art" role="img" aria-label="Illustration originale d’un pratiquant de Vovinam"></div></section>'+
    stats([['◈',data.leagues.length,'Ligues'],['⌂',data.clubs.length,'Clubs'],['♙',data.athletes.length,'Athlètes'],['▦',data.events.length,'Événements']])+
    heading('La vie fédérale','Dernières actualités')+newsCards(data.news.slice(0,3))+
    heading('Calendrier sportif','Événements')+eventCards(data.events.slice(0,3))+'</div>';
  } else if(page==='actualites') app.innerHTML='<div class="wrap">'+heading('Communication','Toutes les actualités')+newsCards(data.news)+'</div>';
  else if(page==='evenements') app.innerHTML='<div class="wrap">'+heading('Calendrier sportif','Événements')+eventCards(data.events)+'</div>';
  else if(page==='clubs'){
    app.innerHTML='<div class="wrap">'+heading('Annuaire national','Clubs et ligues')+'<div class="toolbar"><label for="filter">Wilaya</label><select id="filter"><option value="">Toutes les wilayas</option>'+data.leagues.map(l=>'<option value="'+l.id+'">'+esc(l.name)+'</option>').join('')+'</select></div><div id="directory"></div></div>';
    const show=()=>{const val=document.querySelector('#filter').value;document.querySelector('#directory').innerHTML=table(['Club','Ligue'],data.clubs.filter(c=>!val||c.league_id==val).map(c=>[esc(c.name),esc(leagueName(c.league_id))]))};
    document.querySelector('#filter').onchange=show;show();
  }
}
function table(headers,rows){return '<div class="panel table-wrap"><table><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'" class="empty">Aucune donnée pour le moment.</td></tr>')+'</tbody></table></div>'}
function field(label,name,type='text',options=''){return '<div class="field"><label for="f-'+name+'">'+label+'</label>'+(type==='select'?'<select id="f-'+name+'" name="'+name+'" required>'+options+'</select>':type==='textarea'?'<textarea id="f-'+name+'" name="'+name+'" required maxlength="200"></textarea>':'<input id="f-'+name+'" name="'+name+'" type="'+type+'" required '+(type==='text'?'maxlength="200"':'')+'>')+'</div>'}
function form(action,title,fields,button){return '<form class="panel" data-action="'+action+'"><h3>'+title+'</h3>'+fields+'<button class="primary" type="submit">'+button+'</button></form>'}
function opts(items,label){return '<option value="">Sélectionner</option>'+items.map(i=>'<option value="'+i.id+'">'+esc(i[label])+'</option>').join('')}
function logoField(){return '<div class="field"><label for="f-logo">Logo (facultatif, 1 Mo maximum)</label><input id="f-logo" name="logo" type="file" accept="image/png,image/jpeg,image/webp"></div>'}
function fullLeagueName(w){return 'Ligue de la Wilaya '+(/^[aàâäeéèêëiîïoôöuùûüh]/i.test(w)?'d’':'de ')+w}
function contactFields(){return field('Nom du président','president')+field('Adresse','address')+field('Téléphone public','public_phone','tel')+field('E-mail public','public_email','email')+logoField()}
function leagueForm(){
  return form('league','Créer une ligue',
    '<div class="field"><label for="wilaya">Wilaya</label><input id="wilaya" name="name" list="wilayas" required maxlength="100" placeholder="Exemple : Tizi Ouzou"><datalist id="wilayas">'+wilayas.map(w=>'<option value="'+esc(w)+'"></option>').join('')+'</datalist></div>'+
    '<p class="muted" id="league-preview">Le nom de la ligue sera généré automatiquement.</p>'+
    contactFields(),'Créer la ligue');
}
function filledClubField(label,key,value='',type='text',required=true){
  return '<div class="field"><label for="cf-'+key+'">'+esc(label)+'</label><input id="cf-'+key+'" name="'+key+'" type="'+type+'" value="'+esc(value)+'" maxlength="200" '+(required?'required':'')+'></div>';
}
function clubForm(c=null){
  const x=c||{};
  const options='<option value="">Sélectionner</option>'+data.leagues.map(l=>'<option value="'+l.id+'" '+(l.id===x.league_id?'selected':'')+'>'+esc(l.name)+'</option>').join('');
  const fields=(c?'<input type="hidden" name="club_id" value="'+c.id+'">':'')+
    filledClubField('Nom du club','name',x.name)+field('Wilaya de rattachement','league_id','select',options)+
    '<p class="muted">La Fédération rattache le club à la ligue de la wilaya choisie.</p>'+
    filledClubField('Commune','commune',x.commune)+filledClubField('Nom du président','president',x.president)+
    filledClubField('Adresse','address',x.address)+filledClubField('Téléphone public','public_phone',x.public_phone,'tel')+
    filledClubField('E-mail public','public_email',x.public_email,'email')+filledClubField('Présentation','description',x.description,'text',false)+logoField();
  const html=form(c?'update_club':'club',c?'Modifier la fiche du club':'Créer un club',fields,c?'Enregistrer les modifications':'Créer le club');
  return c?html.replace('</form>','<button type="button" class="secondary" data-cancel-club>Annuler</button></form>'):html;
}
function clubDetails(c){
  if(!c)return '<p class="muted">Fiche introuvable.</p>';
  const fields=[['Wilaya / Ligue',leagueName(c.league_id)],['Commune',c.commune],['Président',c.president],
    ['Adresse',c.address],['Téléphone',c.public_phone],['E-mail',c.public_email],['Présentation',c.description]];
  return '<section class="panel"><div class="toolbar">'+(c.logo?'<img class="club-detail-logo" src="'+esc(c.logo)+'" alt="Logo du club">':'')+
    '<h3>'+esc(c.name)+'</h3></div>'+table(['Information','Valeur'],fields.map(([label,value])=>[esc(label),esc(value||'Non renseigné')]))+'</section>';
}
function readLogo(file){return new Promise((resolve,reject)=>{
  if(!file || !file.size){resolve('');return}
  if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>1048576){reject(Error('Choisissez un logo PNG, JPEG ou WebP de 1 Mo maximum.'));return}
  const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Lecture du logo impossible.'));reader.readAsDataURL(file);
})}
function sections(){return ['Vue générale',...(role==='federation'?['Ligues','Clubs','Athlètes','Validations saisonnières','Saisons et catégories','Demandes','Publications','Événements','Compétitions']:role==='ligue'?['Clubs','Athlètes','Validations saisonnières','Demandes','Événements','Compétitions']:['Tous les athlètes','Athlètes engagés','Athlètes non confirmés','Athlètes supprimés','Fiche du club','Compétitions'])]}
function scopeName(){return role==='federation'?'National':role==='ligue'?leagueName(scope):clubName(scope)}
function renderManagement(){
  const label=scopeName();
  let choices=role==='ligue'?data.leagues:role==='club'?data.directory:[];
  const sidebar=role==='club'?
    ['Vue générale','Gestion des athlètes','Fiche du club','Compétitions'].map(s=>s==='Gestion des athlètes'?
      '<details class="sidebar-group" open><summary>Gestion des athlètes</summary>'+sportSections.map(item=>'<button class="'+(section===item?'selected':'')+'" data-section="'+item+'">'+item+'</button>').join('')+'</details>':
      '<button class="'+(section===s?'selected':'')+'" data-section="'+s+'">'+(s==='Vue générale'?'Accueil':s)+'</button>').join(''):
    sections().map(s=>'<button class="'+(section===s?'selected':'')+'" data-section="'+s+'">'+s+'</button>').join('');
  app.innerHTML='<div class="wrap"><div class="intro"><div class="kicker">Espace de gestion · Démonstration</div><h1 class="page-title">Tableau de bord '+names[role]+'</h1><p class="muted">Sélectionnez un niveau pour explorer la démonstration.</p></div>'+
  '<div class="toolbar">'+
  (role==='ligue'||role==='club'?'<label for="scope">'+(role==='ligue'?'Ligue':'Club')+' de démonstration</label><select id="scope">'+choices.map(c=>'<option value="'+c.id+'" '+(c.id==scope?'selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select>':'')+'</div>'+
  '<div class="management '+(role==='club'?'club-management':'')+'"><aside class="sidebar"><div class="eyebrow">Espace '+names[role]+'</div><h3>'+esc(label)+'</h3>'+sidebar+'</aside><section id="workspace"></section></div></div>';
  const sc=document.querySelector('#scope');if(sc) sc.onchange=async e=>{scope=Number(e.target.value);section='Vue générale';sportEditor=null;await refresh()};
  document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{section=b.dataset.section;sportEditor=null;clubEditor=null;renderManagement()});
  renderSection();
}
function renderSection(){
  const el=document.querySelector('#workspace');
  el.onclick=null;
  if(section==='Compétitions'){renderCompetitions(el);return}
  if(renderSports(el)) return;
  let html='<h2 class="page-title">'+esc(section)+'</h2>';
  if(section==='Vue générale'){
    html+=stats([['⌂',data.clubs.length,'Clubs'],['♙',data.athletes.length,'Athlètes'],['▤',data.requests.filter(r=>['À examiner','À valider'].includes(r.status)).length,'Demandes en cours'],['✓',data.requests.filter(r=>r.status==='Validée').length,'Licences validées']]);
    html+='<div class="panel"><h3>Périmètre de gestion</h3><p>'+esc(scopeName())+' · '+names[role]+'</p><p class="muted">Utilisez le menu pour consulter les données et effectuer les opérations de démonstration.</p></div>';
    html+='<h3>Demandes récentes</h3>'+requestTable(data.requests.slice(0,5));
  } else if(section==='Ligues'){
    html+=table(['Ligue','Clubs'],data.leagues.map(l=>[esc(fullLeagueName(l.name)),data.clubs.filter(c=>c.league_id===l.id).length]));
    if(role==='federation') html+=leagueForm();
  }
  else if(section==='Clubs'){
    html+=table(['Club','Ligue','Fiche'],data.clubs.map(c=>[esc(c.name),esc(leagueName(c.league_id)),
      '<button class="mini" data-club-detail="'+c.id+'">Voir la fiche</button>']));
    html+='<div id="club-detail"></div>';
    if(role==='federation') html+=clubForm(clubEditor?data.clubs.find(c=>c.id===clubEditor):null);
  } else if(section==='Athlètes'){
    html+=table(['Nom','Catégorie','Club'],data.athletes.map(a=>[esc(a.name),esc(a.category),esc(clubName(a.club_id))]));
    if(role==='club') html+=form('athlete','Ajouter un athlète',field('Nom','name')+field('Catégorie','category','select',['Cadet','Cadette','Junior','Senior'].map(c=>'<option>'+c+'</option>').join('')),'Enregistrer');
  } else if(section==='Demandes'){
    html+=requestTable(data.requests);
    if(role==='club' && data.athletes.length) html+=form('request','Demander une licence',field('Athlète','athlete_id','select',opts(data.athletes,'name')),'Soumettre la demande');
  } else if(section==='Fiche du club'){
    const c=data.clubs.find(x=>x.id===scope);
    html+='<p class="muted">Fiche renseignée et mise à jour par la Fédération.</p>'+clubDetails(c);
  } else if(section==='Publications') html+=newsCards(data.news)+form('news','Publier une actualité',field('Titre','title')+field('Résumé','summary','textarea'),'Publier');
  else if(section==='Événements') html+=eventCards(role==='ligue'?data.events.filter(e=>e.league_id===scope):data.events)+form('event','Ajouter un événement',field('Nom','title')+field('Type','event_type','select',['Stage technique','Passage de grade','Coupe','Tournoi','Formation','Autre'].map(t=>'<option>'+t+'</option>').join(''))+field('Lieu','location')+field('Date','date','date')+(role==='federation'?'<p class="muted">Événement national créé par la Fédération.</p>':''),'Enregistrer')+'<p class="muted">Pour les qualifications, utilisez le menu Compétitions.</p>';
  el.innerHTML=html;
  el.querySelectorAll('[data-club-detail]').forEach(b=>b.onclick=()=>{
    const c=data.clubs.find(x=>x.id===Number(b.dataset.clubDetail));
    if(!c)return;
    const target=el.querySelector('#club-detail');
    target.innerHTML=clubDetails(c)+'<div class="actions"><a class="secondary" href="/annuaire.html?vue=club&id='+c.id+'">Fiche publique ↗</a>'+
      (role==='federation'?'<button class="secondary" id="edit-club">Modifier la fiche</button>':'')+'<button class="secondary" id="close-club-detail">Fermer</button></div>';
    target.querySelector('#close-club-detail').onclick=()=>target.replaceChildren();
    const edit=target.querySelector('#edit-club');
    if(edit)edit.onclick=()=>{clubEditor=c.id;renderSection();el.querySelector('form[data-action="update_club"]')?.scrollIntoView({behavior:'smooth'})};
    target.scrollIntoView({behavior:'smooth',block:'nearest'});
  });
  const cancelClub=el.querySelector('[data-cancel-club]');
  if(cancelClub)cancelClub.onclick=()=>{clubEditor=null;renderSection()};
  const wilaya=el.querySelector('#wilaya');
  if(wilaya) wilaya.oninput=()=>{el.querySelector('#league-preview').textContent=wilaya.value.trim()?'Nom généré · '+fullLeagueName(wilaya.value.trim()):'Le nom de la ligue sera généré automatiquement.'};
  el.querySelectorAll('form[data-action]').forEach(f=>f.onsubmit=async e=>{
    e.preventDefault();
    try{
      const values=Object.fromEntries(new FormData(f));
      if('logo' in values) values.logo=await readLogo(values.logo);
      const editing=f.dataset.action==='update_club', old=clubEditor;
      if(editing)clubEditor=null;
      if(!await action({action:f.dataset.action,...values})&&editing){clubEditor=old;renderSection()}
    }catch(err){toast(err.message)}
  });
  el.querySelectorAll('[data-review]').forEach(b=>b.onclick=()=>action({action:'review',id:b.dataset.review,decision:b.dataset.decision}));
}
function requestTable(items){return table(['Athlète','Club','Statut','Décision'],items.map(r=>{
  const ready=(role==='ligue'&&r.status==='À examiner')||(role==='federation'&&r.status==='À valider');
  const status='<span class="status '+(r.status==='Validée'?'good':r.status.startsWith('À ')?'wait':'')+'">'+esc(r.status)+'</span>';
  const buttons=ready?'<button class="mini" data-review="'+r.id+'" data-decision="accept">Valider</button><button class="mini danger" data-review="'+r.id+'" data-decision="refuse">Refuser</button>':'—';
  return [esc(r.athlete_name),esc(clubName(r.club_id)),status,buttons];
}))}
async function action(payload){
  try{
    const res=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...payload,role,scope})});
    const result=await res.json();if(!res.ok) throw Error(result.error);
    await refresh();toast('Enregistrement effectué.');return true;
  }catch(e){toast(e.message);return false}
}
async function refresh(){
  try{
    if(location.protocol==='file:'){
      app.innerHTML='<div class="wrap"><div class="notice">Cette page a été ouverte directement depuis un fichier. Démarrez <b>python server.py</b> dans le dossier FAVVD, puis ouvrez <a href="http://127.0.0.1:8000">http://127.0.0.1:8000</a>.</div></div>';
      return;
    }
    await load();
    if(page==='gestion') renderManagement();else renderPublic();
    document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.dataset.page===page));
  }catch(e){
    app.innerHTML='<div class="wrap"><h2>Tableau de bord indisponible</h2><div class="notice">'+esc(e.message)+'</div><p>Arrêtez le serveur précédent avec Ctrl+C, puis relancez le serveur depuis le dossier FAVVD contenant server.py et sports.py.</p><button class="primary" id="retry-load">Réessayer</button></div>';
    document.querySelector('#retry-load').onclick=refresh;
  }
}
async function route(){
  clubEditor=null;sportEditor=null;
  page=location.hash.slice(1)||'accueil';
  if(page==='gestion-ligue'||page==='gestion-club'){
    role=page==='gestion-ligue'?'ligue':'club';
    scope=1;section='Vue générale';page='gestion';
  } else if(page==='gestion'){
    role='federation';scope=1;section='Vue générale';
  }
  if(!['accueil','actualites','evenements','clubs','gestion'].includes(page)) page='accueil';
  if(page!=='gestion'){role='federation';scope=1}
  await refresh();
}
window.addEventListener('hashchange',route);route();
let lastSportDay=todayISO();
function refreshSeasonDay(){
  const day=todayISO();
  if(day!==lastSportDay){lastSportDay=day;if(page==='gestion')refresh()}
}
window.addEventListener('focus',refreshSeasonDay);
setInterval(refreshSeasonDay,60000);
