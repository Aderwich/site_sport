let selectedCompetition=0;
function compOptions(items, label, selected=0){
  return '<option value="">Sélectionner</option>'+items.map(x=>'<option value="'+x.id+'" '+(x.id===selected?'selected':'')+'>'+esc(label(x))+'</option>').join('');
}
function compField(label,name,type='text',value='',required=true){
  return '<div class="field"><label>'+esc(label)+'<input name="'+name+'" type="'+type+'" '+(type==='number'?'step="any" min="0"':'')+' value="'+esc(value)+'" '+(required?'required':'')+'></label></div>';
}
function compSelect(label,name,options){
  return '<div class="field"><label>'+esc(label)+'<select name="'+name+'" required>'+options+'</select></label></div>';
}
function compFixed(values){return values.map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('')}
function compForm(id,title,content,button){
  return '<form class="panel comp-form" id="'+id+'"><h3>'+esc(title)+'</h3>'+content+'<button class="primary" type="submit">'+esc(button)+'</button></form>';
}
function compMembers(e){try{return JSON.parse(e.members)}catch{return []}}
function compAthleteName(id){const a=data.athletes.find(x=>x.id===id);return a?athleteLabel(a):'Dossier '+id}
function compDocument(file){
  if(!file?.size)return Promise.resolve('');
  if(file.size>1048576||!['application/pdf','image/png','image/jpeg'].includes(file.type))
    return Promise.reject(Error('Choisissez un PDF, PNG ou JPEG de 1 Mo maximum.'));
  return new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(Error('Lecture du document impossible.'));reader.readAsDataURL(file)});
}
function renderCompetitions(el){
  const cdata=data.competition;
  const all=cdata.competitions;
  const visible=all.filter(c=>role==='federation'?c.league_id===null:role==='ligue'?c.league_id===scope:
    c.league_id===scopeLeague()||(c.league_id===null&&cdata.entries.some(e=>e.competition_id===c.id&&e.source_id)));
  function scopeLeague(){return data.clubs.find(c=>c.id===scope)?.league_id}
  const national=all.filter(c=>c.league_id===null);
  if(!visible.some(c=>c.id===selectedCompetition)) selectedCompetition=visible[0]?.id||0;
  const c=all.find(x=>x.id===selectedCompetition);
  const parent=c?.parent_id||c?.id;
  const discs=cdata.disciplines.filter(d=>d.competition_id===parent);
  const entries=cdata.entries.filter(e=>e.competition_id===c?.id);
  const published=cdata.published.some(p=>p.competition_id===c?.id);
  const cats=data.sport.categories.filter(x=>x.season_id===c?.season_id);
  const catName=id=>data.sport.categories.find(x=>x.id===id)?.name||'Catégorie';
  const discName=id=>{const d=cdata.disciplines.find(x=>x.id===id);return d?d.name+' · '+catName(d.category_id)+' · '+d.sex:'Épreuve'};
  let html='<h2 class="page-title">Compétitions</h2><p class="muted">Épreuves, inscriptions et qualifications nationales.</p>';
  if(visible.length) html+='<div class="toolbar"><label>Compétition <select id="comp-picker">'+compOptions(visible,x=>x.title+' · '+x.day,selectedCompetition)+'</select></label></div>';
  else html+='<div class="notice">Aucune compétition dans cet espace pour le moment.</div>';
  if(role==='federation'){
    html+=compForm('new-comp','Créer une compétition nationale',
      compSelect('Saison sportive','season_id',compOptions(data.sport.seasons,s=>s.label))+
      compField('Nom de la compétition','title')+compField('Lieu','location')+
      compField('Date','day','date')+compField('Date limite des demandes de remplacement','replacement_deadline','date','',false),'Créer la compétition');
  }
  if(role==='ligue'){
    html+=compForm('regional-comp','Créer une qualification de wilaya',
      compSelect('Compétition nationale de référence','parent_id',compOptions(national,x=>x.title))+
      compField('Nom','title')+compField('Lieu','location')+compField('Date','day','date'),'Créer la qualification');
  }
  if(c){
    html+='<div class="panel"><h3>'+esc(c.title)+'</h3><p>'+esc(c.location)+' · '+esc(c.day)+' · '+(c.league_id?'Wilaya':'National')+'</p></div>';
    if(discs.length) html+= '<div class="panel"><h3>Épreuves de référence</h3>'+
      table(['Catégorie','Sexe','Type','Épreuve','Participants','Quota par ligue'],discs.map(d=>[
        esc(catName(d.category_id)),esc(d.sex),esc(d.kind),esc(d.name)+(d.kind==='Combat'?' · '+d.weight_min+'–'+d.weight_max+' kg':''),
        d.members,esc(Object.entries(JSON.parse(d.quotas)).map(([id,n])=>leagueName(Number(id))+' : '+n).join(' · ')||'À définir')
      ]))+'</div>';
    if(role==='federation'){
      const catOpts=compOptions(cats,x=>x.name);
      const quotas='<h4>Quotas de qualification par wilaya</h4><div class="comp-quotas">'+data.leagues.map(l=>
        '<label>'+esc(l.name)+'<input type="number" min="0" max="1000" value="0" data-quota="'+l.id+'"></label>').join('')+'</div>';
      html+=compForm('new-disc','Créer une épreuve',
        compSelect('Catégorie d’âge','category_id',catOpts)+compSelect('Sexe','sex',compFixed(['Masculin','Féminin']))+
        compSelect('Type','kind',compFixed(['Technique','Combat']))+compField('Nom de l’épreuve','name')+
        compField('Nombre de participants par inscription','members','number',1)+
        '<div id="weight-fields" hidden>'+compField('Poids minimum (kg)','weight_min','number',0,false)+compField('Poids maximum (kg)','weight_max','number',0,false)+'</div>'+quotas,'Ajouter l’épreuve');
      html+=compForm('limit-comp','Définir les limites de participation',
        compSelect('Catégorie d’âge','category_id',catOpts)+compSelect('Sexe','sex',compFixed(['Masculin','Féminin']))+
        compField('Nombre maximal total','total','number',1)+compField('Maximum technique','technical','number',1)+
        compField('Maximum combat','combat','number',1),'Enregistrer les limites');
      const limits=cdata.limits.filter(l=>l.competition_id===c.id);
      if(limits.length) html+=table(['Catégorie','Sexe','Total','Technique','Combat'],limits.map(l=>[esc(catName(l.category_id)),esc(l.sex),l.total,l.technical,l.combat]));
    }
    if(role==='club'&&c.league_id!==null&&!published&&discs.length){
      const available=data.athletes.filter(a=>!a.archived&&data.sport.records.some(r=>r.athlete_id===a.id&&r.season_id===c.season_id&&r.club_ok));
      html+=compForm('register-comp','Inscrire un athlète ou une équipe',
        compSelect('Épreuve','discipline_id',compOptions(discs,d=>discName(d.id)))+
        '<div id="declared-weight" hidden>'+compField('Poids déclaré (kg)','declared_weight','number','',false)+'</div>'+
        '<p class="muted">Sélectionnez les membres de votre club correspondant à l’épreuve.</p>'+
        '<div class="comp-choices">'+available.map(a=>'<label><input type="checkbox" name="members" value="'+a.id+'"> '+esc(compAthleteName(a.id))+'</label>').join('')+'</div>','Enregistrer l’inscription');
    }
    html+='<div class="panel"><h3>Inscriptions et résultats</h3>'+
      table(['Épreuve','Club','Participants','Classement'],entries.map(e=>[esc(discName(e.discipline_id)),esc(data.directory.find(x=>x.id===e.club_id)?.name||''),
        esc(compMembers(e).map(compAthleteName).join(', ')),e.rank||'—']))+'</div>';
    if(role==='ligue'&&!published&&entries.length){
      html+=compForm('results-comp','Publier les résultats définitifs',
        '<p class="notice">Les places qualificatives seront transférées automatiquement au national. Vérifiez les classements avant publication.</p>'+
        entries.map(e=>compField(discName(e.discipline_id)+' · '+compMembers(e).map(compAthleteName).join(', '),'rank_'+e.id,'number','')).join(''),'Publier les résultats');
    }
    if(role==='club'&&!c.league_id){
      entries.filter(e=>e.source_id).forEach(e=>{
        html+=compForm('replace-'+e.id,'Demander un remplacement · '+discName(e.discipline_id),
          compSelect('Athlète à remplacer','old_id',compOptions(compMembers(e).map(id=>({id})),x=>compAthleteName(x.id)))+
          compSelect('Remplaçant du club','new_id',compOptions(data.athletes.filter(a=>!a.archived&&!compMembers(e).includes(a.id)),a=>athleteLabel(a)))+
          (cdata.disciplines.find(d=>d.id===e.discipline_id)?.kind==='Combat'?compField('Poids déclaré du remplaçant (kg)','new_weight','number'):'')+
          compField('Motif (commencer par Blessure si applicable)','reason')+compField('Référence du justificatif','document','text','',false)+
          '<div class="field"><label>Certificat médical ou justificatif (PDF, PNG, JPEG · 1 Mo)<input type="file" name="document_file" accept=".pdf,.png,.jpg,.jpeg"></label></div>','Soumettre la demande');
      });
    }
  }
  const requests=cdata.replacements.filter(r=>entries.some(e=>e.id===r.entry_id));
  if(requests.length) html+='<div class="panel"><h3>Demandes de remplacement</h3>'+
    table(['Remplacement','Motif','Statut','Décision'],requests.map(r=>[
      esc(compAthleteName(r.old_id)+' → '+compAthleteName(r.new_id)),esc(r.reason)+(r.document_file?'<br><a download="justificatif" href="'+esc(r.document_file)+'">Télécharger le justificatif</a>':''),esc(r.status),
      role==='federation'&&r.status==='En attente'?'<button class="mini" data-decision="accept" data-id="'+r.id+'">Accepter</button> <button class="mini danger" data-decision="refuse" data-id="'+r.id+'">Refuser</button>':'—'
    ]))+'</div>';
  el.innerHTML='<div class="comp-area">'+html+'</div>';
  const picker=el.querySelector('#comp-picker');
  if(picker) picker.onchange=()=>{selectedCompetition=Number(picker.value);renderCompetitions(el)};
  const discForm=el.querySelector('#new-disc');
  if(discForm){
    const update=()=>{const combat=discForm.elements.kind.value==='Combat';el.querySelector('#weight-fields').hidden=!combat;
      if(combat)discForm.elements.members.value=1;discForm.elements.members.readOnly=combat};
    discForm.elements.kind.onchange=update;update();
  }
  const registration=el.querySelector('#register-comp');
  if(registration){
    const update=()=>{
      const combat=discs.find(d=>d.id===Number(registration.elements.discipline_id.value))?.kind==='Combat';
      el.querySelector('#declared-weight').hidden=!combat;
      registration.elements.declared_weight.required=combat;
    };
    registration.elements.discipline_id.onchange=update;update();
  }
  el.querySelectorAll('form.comp-form').forEach(f=>f.onsubmit=async e=>{
    e.preventDefault();
    const v=Object.fromEntries(new FormData(f));
    let op='';
    if(f.id==='new-comp')op='competition';
    if(f.id==='regional-comp')op='regional_competition';
    if(f.id==='new-disc'){
      op='discipline';v.competition_id=c.id;v.quotas={};
      f.querySelectorAll('[data-quota]').forEach(i=>v.quotas[i.dataset.quota]=Number(i.value));
    }
    if(f.id==='limit-comp'){op='participation_limit';v.competition_id=c.id}
    if(f.id==='register-comp'){op='competition_entry';v.competition_id=c.id;v.members=new FormData(f).getAll('members').map(Number)}
    if(f.id==='results-comp'){
      if(!confirm('Publier les résultats définitifs et qualifier les participants ?'))return;
      op='publish_results';v.competition_id=c.id;v.ranks={};
      entries.forEach(x=>v.ranks[x.id]=Number(v['rank_'+x.id]));
    }
    if(f.id.startsWith('replace-')){
      op='replacement_request';v.entry_id=Number(f.id.slice(8));
      try{v.document_file=await compDocument(v.document_file)}catch(err){toast(err.message);return}
    }
    if(op) await action({...v,action:op});
  });
  el.onclick=async e=>{const b=e.target.closest('[data-decision]');if(b)await action({action:'replacement_decision',request_id:Number(b.dataset.id),decision:b.dataset.decision})};
}
