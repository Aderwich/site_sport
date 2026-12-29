let sportSeason=null, sportEditor=null;
let sportSelection=new Set();
const sportSections=['Tous les athlètes','Athlètes engagés','Athlètes non confirmés','Athlètes supprimés'];
function todayISO(){const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function selectedSeason(){
  const seasons=data.sport.seasons, today=todayISO();
  if(!seasons.some(s=>s.id===sportSeason)){
    sportSeason=(seasons.find(s=>s.start_date<=today&&s.end_date>=today)||seasons.find(s=>s.start_date<=today)||seasons[0])?.id;
  }
  return seasons.find(s=>s.id===sportSeason);
}
function activeSeason(){
  const today=todayISO();
  return data.sport.seasons.find(s=>s.start_date<=today&&s.end_date>=today);
}
function seasonPicker(){
  selectedSeason();
  return '<div class="toolbar sport-toolbar"><label for="sport-season">Saison sportive</label><select id="sport-season">'+data.sport.seasons.map(s=>'<option value="'+s.id+'" '+(s.id===sportSeason?'selected':'')+'>'+esc(s.label)+'</option>').join('')+'</select></div>';
}
function detailsOf(a){try{return JSON.parse(a.details||'{}')}catch{return {}}}
function athleteLabel(a){const d=detailsOf(a);return [d.surname,d.given].filter(Boolean).join(' ')||a.name}
function categoryOf(a){
  const birth=detailsOf(a).birth_date;
  return data.sport.categories.find(c=>c.season_id===sportSeason&&birth&&c.birth_from<=birth&&c.birth_to>=birth)?.name||'À définir';
}
function seasonRecord(a){return data.sport.records.find(r=>r.athlete_id===a.id&&r.season_id===sportSeason)||{}}
function insured(a){
  const season=data.sport.seasons.find(s=>s.id===sportSeason);
  return !!season&&season.end_date>=todayISO()&&!!data.sport.insurance.find(r=>r.athlete_id===a.id&&r.season_id===sportSeason)?.insured;
}
function sportStatus(a,key){return seasonRecord(a)[key]?'<span class="status good">Confirmé</span>':'<span class="status wait">En attente</span>'}
function sportField(label,key,value='',type='text',required=false){
  return '<div class="field"><label for="sp-'+key+'">'+esc(label)+'</label><input id="sp-'+key+'" name="'+key+'" type="'+type+'" value="'+esc(value)+'" '+(required?'required':'')+' '+(type==='text'?'maxlength="200"':'')+'></div>';
}
function sportSelect(label,key,values,value='',required=false){
  return '<div class="field"><label for="sp-'+key+'">'+esc(label)+'</label><select id="sp-'+key+'" name="'+key+'" '+(required?'required':'')+'><option value="">Sélectionner</option>'+values.map(v=>'<option '+(v===value?'selected':'')+'>'+esc(v)+'</option>').join('')+'</select></div>';
}
function sportForm(a){
  const d=a?detailsOf(a):{wilaya:leagueName(data.clubs[0]?.league_id)};
  const personal=sportField('Nom en français','surname',d.surname,'text',true)+sportField('Prénom en français','given',d.given,'text',true)+
    sportField('Nom en arabe','surname_ar',d.surname_ar)+sportField('Prénom en arabe','given_ar',d.given_ar)+
    sportField('Date de naissance','birth_date',d.birth_date,'date',true)+sportField('Lieu de naissance','birth_place',d.birth_place)+
    sportSelect('Sexe','sex',['Masculin','Féminin'],d.sex,true)+
    sportField('Nom du père en arabe','father_ar',d.father_ar)+sportField('Nom et prénom de la mère en arabe','mother_ar',d.mother_ar)+
    sportField('Adresse de résidence','address',d.address)+sportField('Wilaya','wilaya',d.wilaya)+sportField('Commune','commune',d.commune)+
    sportField('E-mail','email',d.email,'email')+sportField('Téléphone personnel','phone',d.phone,'tel')+
    sportField('Niveau scolaire','education',d.education)+sportSelect('Groupe sanguin (facultatif)','blood_group',['A+','A−','B+','B−','AB+','AB−','O+','O−'],d.blood_group);
  const guardian=sportField('Nom et prénom du responsable légal','guardian_name',d.guardian_name)+
    sportField('Date de naissance du responsable','guardian_birth',d.guardian_birth,'date')+
    sportSelect('Qualité du responsable','guardian_relation',['Père','Mère','Tuteur légal','Autre'],d.guardian_relation)+
    sportField('Téléphone du responsable','guardian_phone',d.guardian_phone,'tel')+
    sportField('N° du document d’identité (facultatif)','guardian_document',d.guardian_document)+
    sportField('Date de délivrance','guardian_issue_date',d.guardian_issue_date,'date')+
    sportField('Autorité de délivrance','guardian_issuer',d.guardian_issuer);
  const club=data.clubs[0];
  return '<form id="sport-athlete-form" class="panel"><h3>'+(a?'Modifier le dossier':'Ajouter un athlète')+'</h3>'+
    '<div class="sport-context"><div><small>Club</small><b>'+esc(club?.name||'—')+'</b></div><div><small>Ligue</small><b>'+esc(leagueName(club?.league_id))+'</b></div><div><small>Saison sportive</small><b>'+esc(selectedSeason()?.label||'—')+'</b></div></div>'+
    '<div class="field"><label for="sp-photo">Photo (facultative, 1 Mo maximum)</label><input id="sp-photo" name="photo" type="file" accept="image/png,image/jpeg,image/webp"></div>'+
    '<h4>Informations personnelles</h4><div class="form-row">'+personal+'</div>'+
    '<div class="notice">Grade · '+esc(a?.grade||'Bleu ciel')+'<br>Catégorie · <span id="auto-category">À définir</span></div>'+
    '<section id="guardian-fields" hidden><h4>Responsable légal · athlète mineur</h4><div class="form-row">'+guardian+'</div>'+
    '<label><input name="guardian_authorization" type="checkbox" '+(d.guardian_authorization?'checked':'')+'> Autorisation du responsable en cas d’accident</label></section>'+
    '<div class="actions"><button class="primary" type="submit">'+(a?'Enregistrer les modifications':'Créer et confirmer pour la saison')+'</button><button class="secondary" type="button" id="cancel-sport">Annuler</button></div></form>';
}
function sportStats(){
  const season=selectedSeason();
  const list=data.athletes.filter(a=>!a.archived&&seasonRecord(a).club_ok);
  const grouped=new Map();
  list.forEach(a=>{
    const cat=categoryOf(a), sex=detailsOf(a).sex;
    if(!grouped.has(cat))grouped.set(cat,[0,0,0]);
    const row=grouped.get(cat);row[sex==='Masculin'?0:sex==='Féminin'?1:2]++;
  });
  const rows=[...grouped].sort((a,b)=>a[0].localeCompare(b[0]));
  const csvRows=[['Catégorie','Masculin','Féminin','Non renseigné','Total'],...rows.map(([c,n])=>[c,...n,n.reduce((a,b)=>a+b,0)])];
  const html='<h2 class="page-title">Accueil du Club</h2><p class="muted">'+esc(data.clubs[0]?.name||'')+'</p>'+seasonPicker()+
    '<div class="stats"><div class="stat"><span class="stat-icon">♙</span><div><b>'+list.length+'</b><small>Total des athlètes de la saison</small></div></div></div>'+
    '<div class="panel"><div class="toolbar"><h3>Statistiques par catégorie et sexe</h3><button class="secondary" id="download-stats">Télécharger les statistiques</button></div>'+
    table(['Catégorie','Masculin','Féminin','Non renseigné','Total'],csvRows.slice(1).map(r=>r.map(esc)))+'</div>';
  return {html,csvRows,season};
}
function sportList(){
  let list=data.athletes.slice();
  if(section==='Athlètes supprimés')list=list.filter(a=>a.archived);
  else list=list.filter(a=>!a.archived);
  const season=selectedSeason();
  if(section==='Athlètes non confirmés')list=list.filter(a=>!seasonRecord(a).club_ok&&data.sport.records.some(r=>{
    const previous=data.sport.seasons.find(s=>s.id===r.season_id);
    return r.athlete_id===a.id&&r.club_ok&&previous&&previous.start_date<season.start_date;
  }));
  if(section==='Athlètes engagés')list=list.filter(a=>!!seasonRecord(a).club_ok);
  const cats=[...new Set(data.athletes.map(categoryOf))].sort();
  const grades=[...new Set(data.athletes.map(a=>a.grade))].sort();
  return {list,html:'<h2 class="page-title">'+esc(section)+'</h2>'+seasonPicker()+
    (role==='club'&&section==='Tous les athlètes'?'<button class="primary" id="add-sport">+ Ajouter un athlète</button>':'')+
    (role==='club'&&section!=='Athlètes supprimés'?bulkMenu():'')+
    '<div class="toolbar sport-toolbar"><input id="sport-search" placeholder="Rechercher un nom" aria-label="Rechercher un nom">'+
    '<select id="sport-cat" aria-label="Catégorie"><option value="">Toutes les catégories</option>'+cats.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select>'+
    '<select id="sport-grade" aria-label="Grade"><option value="">Tous les grades</option>'+grades.map(c=>'<option>'+esc(c)+'</option>').join('')+'</select></div>'+
    '<div id="sport-results"></div>'};
}
function sportRows(list){
  const clubView=role==='club';
  const headers=[...(clubView?['<input id="select-visible" type="checkbox" aria-label="Sélectionner les athlètes affichés">']:[]),'N°','Photo','Nom et prénom','Sexe','Naissance','Catégorie','Grade','Assurance',...(!clubView?['Club']:[]),'Club ✓','Ligue ✓','Fédération ✓'];
  return table(headers,list.map(a=>{
    const d=detailsOf(a), rec=seasonRecord(a);
    const photo=d.photo?'<img class="athlete-thumb" src="'+esc(d.photo)+'" alt="">':'—';
    const name=clubView?(a.archived?esc(athleteLabel(a))+' <button class="mini" data-sport="restore" data-id="'+a.id+'">Restaurer</button>':
      '<button class="athlete-name" data-sport="edit" data-id="'+a.id+'" title="Ouvrir le dossier">'+esc(athleteLabel(a))+'</button>'):esc(athleteLabel(a));
    const insurance='<span class="status '+(insured(a)?'good':'wait')+'">'+(insured(a)?'Assuré':'Non assuré')+'</span>';
    return [...(clubView?['<input type="checkbox" class="athlete-select" data-select="'+a.id+'" aria-label="Sélectionner '+esc(athleteLabel(a))+'" '+(sportSelection.has(a.id)?'checked':'')+' '+(a.archived?'disabled':'')+'>']:[]),a.id,photo,name,esc(d.sex||'—'),esc(d.birth_date||'—'),esc(categoryOf(a)),esc(a.grade),insurance,...(!clubView?[esc(clubName(a.club_id))]:[]),sportStatus(a,'club_ok'),sportStatus(a,'league_ok'),sportStatus(a,'federation_ok')];
  }));
}
function downloadCSV(filename,rows){
  const csv='\ufeff'+rows.map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\r\n');
  const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const a=document.createElement('a');a.href=u;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);
}
function bulkMenu(){
  return '<div class="bulk-bar"><span id="selection-count">0 sélectionné</span><details class="bulk-menu"><summary aria-label="Actions sur les athlètes sélectionnés">⋮</summary><div class="bulk-options"><button data-bulk="confirm" disabled>Confirmer les athlètes</button><button data-bulk="insured" disabled>Marquer assuré</button><button data-bulk="uninsured" disabled>Marquer non assuré</button><button data-bulk="license" disabled>Faire les licences</button></div></details></div>';
}
async function makeBordereau(ids){
  try{
    const res=await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'license_batch',athlete_ids:ids,season_id:sportSeason,role,scope})});
    const result=await res.json();if(!res.ok)throw Error(result.error);
    const b=result.bordereau;
    const a=document.createElement('a');a.href='data:application/pdf;base64,'+result.pdf;a.download='bordereau-licences-'+b.number+'.pdf';a.click();
    toast('Bordereau téléchargé.');return true;
  }catch(e){toast(e.message);return false}
}
function renderSports(el){
  if(!data?.sport)return false;
  const isClub=role==='club', isFed=role==='federation';
  if(isClub&&section==='Vue générale'){
    const stats=sportStats();el.innerHTML=stats.html;
    el.querySelector('#download-stats').onclick=()=>{
      const csv='\ufeff'+stats.csvRows.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(';')).join('\r\n');
      const u=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
      const a=document.createElement('a');a.href=u;a.download='statistiques-'+stats.season.label.replaceAll('/','-')+'.csv';a.click();URL.revokeObjectURL(u);
    };
  } else if((isClub&&sportSections.includes(section))||(!isClub&&section==='Athlètes')){
    if(sportEditor&&isClub){
      const a=sportEditor==='new'?null:data.athletes.find(a=>a.id===sportEditor);
      el.innerHTML=sportForm(a);
      const f=el.querySelector('#sport-athlete-form');
      const update=()=>{
        const birth=f.elements.birth_date.value, now=todayISO();
        const age=birth?Number(now.slice(0,4))-Number(birth.slice(0,4))-(now.slice(5)<birth.slice(5)?1:0):0;
        el.querySelector('#guardian-fields').hidden=!birth||age>=18;
        const cat=data.sport.categories.find(c=>c.season_id===sportSeason&&birth&&c.birth_from<=birth&&c.birth_to>=birth);
        el.querySelector('#auto-category').textContent=cat?.name||'À définir par la Fédération';
      };
      f.elements.birth_date.onchange=update;update();
      el.querySelector('#cancel-sport').onclick=()=>{sportEditor=null;renderSection()};
      if(a){
        const archive=document.createElement('button');archive.type='button';archive.className='secondary danger';archive.textContent='Archiver le dossier';
        f.querySelector('.actions').append(archive);
        archive.onclick=async()=>{if(confirm('Archiver ce dossier ? Il pourra être restauré.')){sportEditor=null;await action({action:'archive_athlete',athlete_id:a.id})}};
      }
      f.onsubmit=async e=>{
        e.preventDefault();
        try{
          const values=Object.fromEntries(new FormData(f));values.photo=await readLogo(values.photo);
          values.guardian_authorization=!!values.guardian_authorization;
          const id=a?.id;const old=sportEditor;sportEditor=null;
          if(!await action({...values,action:id?'edit_athlete':'new_athlete',athlete_id:id,season_id:sportSeason})){sportEditor=old;renderSection()}
        }catch(err){toast(err.message)}
      };
    } else {
      sportSelection=new Set();
      const view=sportList();el.innerHTML=view.html;
      const updateSelection=()=>{
        const count=el.querySelector('#selection-count');
        if(count)count.textContent=sportSelection.size+' sélectionné'+(sportSelection.size>1?'s':'');
        el.querySelectorAll('[data-bulk]').forEach(b=>b.disabled=!sportSelection.size);
        const all=el.querySelector('#select-visible'), checks=[...el.querySelectorAll('[data-select]:not(:disabled)')];
        if(all){all.checked=checks.length>0&&checks.every(c=>c.checked);all.indeterminate=checks.some(c=>c.checked)&&!all.checked}
      };
      const show=()=>{
        sportSelection.clear();
        const q=el.querySelector('#sport-search').value.toLocaleLowerCase().trim();
        const cat=el.querySelector('#sport-cat').value, grade=el.querySelector('#sport-grade').value;
        el.querySelector('#sport-results').innerHTML=sportRows(view.list.filter(a=>athleteLabel(a).toLocaleLowerCase().includes(q)&&(!cat||categoryOf(a)===cat)&&(!grade||a.grade===grade)));
        el.querySelectorAll('[data-select]').forEach(c=>c.onchange=()=>{const id=Number(c.dataset.select);c.checked?sportSelection.add(id):sportSelection.delete(id);updateSelection()});
        const all=el.querySelector('#select-visible');
        if(all)all.onchange=()=>{el.querySelectorAll('[data-select]:not(:disabled)').forEach(c=>{c.checked=all.checked;const id=Number(c.dataset.select);c.checked?sportSelection.add(id):sportSelection.delete(id)});updateSelection()};
        updateSelection();
      };
      el.querySelectorAll('#sport-search,#sport-cat,#sport-grade').forEach(x=>x.oninput=show);show();
      if(el.querySelector('#add-sport'))el.querySelector('#add-sport').onclick=()=>{
        const current=activeSeason();
        if(!current){toast('La Fédération doit d’abord définir la saison en cours.');return}
        sportSeason=current.id;sportEditor='new';renderSection();
      };
      el.onclick=async e=>{
        const bulk=e.target.closest('[data-bulk]');
        if(bulk&&sportSelection.size){
          const ids=[...sportSelection];
          if(bulk.dataset.bulk==='confirm'){
            if(await action({action:'bulk_confirm',athlete_ids:ids,season_id:sportSeason}))sportSelection.clear();
          } else if(bulk.dataset.bulk==='insured'||bulk.dataset.bulk==='uninsured'){
            await action({action:'bulk_insurance',athlete_ids:ids,season_id:sportSeason,insured:bulk.dataset.bulk==='insured'});
          } else if(await makeBordereau(ids)){
            const menu=el.querySelector('.bulk-menu');if(menu)menu.open=false;
          }
          return;
        }
        const b=e.target.closest('[data-sport]');if(!b)return;
        const id=Number(b.dataset.id), op=b.dataset.sport;
        if(op==='edit'){sportEditor=id;renderSection()}
        if(op==='confirm')await action({action:'confirm_season',athlete_id:id,season_id:sportSeason});
        if(op==='archive'&&confirm('Archiver ce dossier ? Il pourra être restauré.'))await action({action:'archive_athlete',athlete_id:id});
        if(op==='restore')await action({action:'restore_athlete',athlete_id:id});
        if(op==='entry')showEntry(el,id);
      };
    }
  } else if(section==='Validations saisonnières'&&!isClub){
    const key=isFed?'federation_ok':'league_ok', previous=isFed?'league_ok':'club_ok';
    const pending=data.athletes.filter(a=>!a.archived&&seasonRecord(a)[previous]&&!seasonRecord(a)[key]);
    el.innerHTML='<h2 class="page-title">Validations saisonnières</h2>'+seasonPicker()+
      table(['Athlète','Club','Catégorie','Action'],pending.map(a=>[esc(athleteLabel(a)),esc(clubName(a.club_id)),esc(categoryOf(a)),'<button class="mini" data-sport="confirm" data-id="'+a.id+'">Confirmer</button>']));
    el.onclick=async e=>{const b=e.target.closest('[data-sport]');if(b)await action({action:'confirm_season',athlete_id:Number(b.dataset.id),season_id:sportSeason})};
  } else if(section==='Saisons et catégories'&&isFed){
    el.innerHTML='<h2 class="page-title">Saisons et catégories</h2>'+seasonPicker()+
      table(['Catégorie','Naissance à partir du','Naissance jusqu’au','Action'],data.sport.categories.filter(c=>c.season_id===sportSeason).map(c=>[esc(c.name),esc(c.birth_from),esc(c.birth_to),'<button class="mini danger" data-remove-cat="'+c.id+'">Retirer</button>']))+
      form('category','Définir une catégorie',field('Nom de la catégorie','name')+field('Date de naissance minimale','birth_from','date')+field('Date de naissance maximale','birth_to','date'),'Ajouter la catégorie')+
      form('season','Créer une saison',field('Libellé (ex. 2027/2028)','label')+field('Début','start_date','date')+field('Fin','end_date','date'),'Créer la saison');
    el.onclick=async e=>{const b=e.target.closest('[data-remove-cat]');if(b&&confirm('Retirer cette règle de catégorie ?'))await action({action:'remove_category',id:Number(b.dataset.removeCat)})};
    el.querySelectorAll('form').forEach(f=>f.onsubmit=async e=>{e.preventDefault();await action({action:f.dataset.action,...Object.fromEntries(new FormData(f)),season_id:sportSeason})});
  } else return false;
  const picker=el.querySelector('#sport-season');
  if(picker)picker.onchange=()=>{sportSeason=Number(picker.value);sportEditor=null;renderSection()};
  return true;
}
function showEntry(el,id){
  el.querySelector('#entry-form')?.remove();
  const season=selectedSeason(), events=data.events.filter(e=>e.event_type!=='Compétition'&&(!e.league_id||e.league_id===data.clubs[0]?.league_id)&&e.date>=season.start_date&&e.date<=season.end_date);
  const div=document.createElement('div');div.id='entry-form';div.className='panel';
  div.innerHTML='<h3>Engager l’athlète</h3>'+(events.length?'<form><div class="field"><label>Événement</label><select name="event_id" required>'+events.map(e=>'<option value="'+e.id+'">'+esc(e.title)+'</option>').join('')+'</select></div><button class="primary">Enregistrer</button></form>':'<p class="muted">Aucun événement pour cette saison.</p>');
  el.append(div);
  if(div.querySelector('form'))div.querySelector('form').onsubmit=async e=>{e.preventDefault();await action({action:'entry',athlete_id:id,season_id:sportSeason,event_id:Number(e.target.elements.event_id.value)})};
}
