"""Gestion des compétitions et qualifications de démonstration."""
import json
from datetime import date


def initialize(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS competitions(
      id INTEGER PRIMARY KEY, title TEXT NOT NULL, day TEXT NOT NULL, location TEXT NOT NULL,
      season_id INTEGER NOT NULL, league_id INTEGER, parent_id INTEGER);
    CREATE TABLE IF NOT EXISTS disciplines(
      id INTEGER PRIMARY KEY, competition_id INTEGER NOT NULL, category_id INTEGER NOT NULL,
      sex TEXT NOT NULL, kind TEXT NOT NULL, name TEXT NOT NULL, members INTEGER NOT NULL,
      quotas TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS participation_limits(
      competition_id INTEGER NOT NULL, category_id INTEGER NOT NULL, sex TEXT NOT NULL,
      total INTEGER NOT NULL, technical INTEGER NOT NULL, combat INTEGER NOT NULL,
      PRIMARY KEY(competition_id,category_id,sex));
    CREATE TABLE IF NOT EXISTS competition_entries(
      id INTEGER PRIMARY KEY, competition_id INTEGER NOT NULL, discipline_id INTEGER NOT NULL,
      club_id INTEGER NOT NULL, members TEXT NOT NULL, rank INTEGER,
      source_id INTEGER UNIQUE);
    CREATE TABLE IF NOT EXISTS published_results(
      competition_id INTEGER PRIMARY KEY, published TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS replacement_requests(
      id INTEGER PRIMARY KEY, entry_id INTEGER NOT NULL, old_id INTEGER NOT NULL,
      new_id INTEGER NOT NULL, reason TEXT NOT NULL, document TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'En attente', created TEXT DEFAULT CURRENT_TIMESTAMP);
    """)
    cols={r['name'] for r in db.execute('PRAGMA table_info(competitions)')}
    if 'replacement_deadline' not in cols:
        db.execute("ALTER TABLE competitions ADD COLUMN replacement_deadline TEXT NOT NULL DEFAULT ''")
    if 'injury_document' not in cols:
        db.execute("ALTER TABLE competitions ADD COLUMN injury_document INTEGER NOT NULL DEFAULT 1")
    cols={r['name'] for r in db.execute('PRAGMA table_info(disciplines)')}
    for key in ('weight_min','weight_max'):
        if key not in cols: db.execute('ALTER TABLE disciplines ADD COLUMN '+key+' REAL')
    for table,key in (('competition_entries','declared_weight'),('replacement_requests','new_weight')):
        if key not in {r['name'] for r in db.execute('PRAGMA table_info('+table+')')}:
            db.execute('ALTER TABLE '+table+' ADD COLUMN '+key+' REAL')
    if 'document_file' not in {r['name'] for r in db.execute('PRAGMA table_info(replacement_requests)')}:
        db.execute("ALTER TABLE replacement_requests ADD COLUMN document_file TEXT NOT NULL DEFAULT ''")


def snapshot(db, role, scope):
    def rows(table):
        return [dict(r) for r in db.execute('SELECT * FROM '+table)]
    competitions=rows('competitions')
    if role=='ligue':
        competitions=[c for c in competitions if c['league_id'] in (None,scope)]
    elif role=='club':
        club=db.execute('SELECT league_id FROM clubs WHERE id=?',(scope,)).fetchone()
        competitions=[c for c in competitions if c['league_id'] in (None,club['league_id'])]
    ids={c['id'] for c in competitions}
    entries=[e for e in rows('competition_entries') if e['competition_id'] in ids]
    if role=='club': entries=[e for e in entries if e['club_id']==scope]
    if role=='ligue':
        clubs={r['id'] for r in db.execute('SELECT id FROM clubs WHERE league_id=?',(scope,))}
        entries=[e for e in entries if e['club_id'] in clubs]
    entry_ids={e['id'] for e in entries}
    return dict(competitions=competitions,
                disciplines=[d for d in rows('disciplines') if d['competition_id'] in ids],
                limits=[l for l in rows('participation_limits') if l['competition_id'] in ids],
                entries=entries,
                published=[p for p in rows('published_results') if p['competition_id'] in ids],
                replacements=[r for r in rows('replacement_requests') if r['entry_id'] in entry_ids and role!='ligue'])


def perform(db, data, role, scope):
    action=data.get('action')
    def text(key):
        value=str(data.get(key,'')).strip()
        if not value or len(value)>300: raise ValueError('Champ requis : '+key)
        return value
    def number(key, minimum=1):
        value=int(data.get(key,0))
        if value<minimum: raise ValueError('Valeur invalide : '+key)
        return value
    def day(key): return date.fromisoformat(text(key)).isoformat()
    def get(table, ident):
        row=db.execute('SELECT * FROM '+table+' WHERE id=?',(ident,)).fetchone()
        if not row: raise ValueError('Élément introuvable')
        return row
    def published(cid):
        return db.execute('SELECT 1 FROM published_results WHERE competition_id=?',(cid,)).fetchone()
    def category(cid, cat):
        c=get('competitions',cid); a=get('age_categories',cat)
        if a['season_id']!=c['season_id']: raise ValueError('Catégorie hors saison')
        return c,a
    def athlete_ids(raw):
        if not isinstance(raw,list) or not raw or len(raw)>50: raise ValueError('Sélectionnez les athlètes')
        ids=[int(x) for x in raw]
        if len(set(ids))!=len(ids): raise ValueError('Athlète sélectionné deux fois')
        return ids
    def eligible(aid, club, comp, disc):
        a=get('athletes',aid)
        if a['club_id']!=club or a['archived']: raise ValueError('Athlète hors du club')
        rec=db.execute('SELECT club_ok FROM season_records WHERE athlete_id=? AND season_id=?',(aid,comp['season_id'])).fetchone()
        d=json.loads(a['details'] or '{}')
        cat=get('age_categories',disc['category_id'])
        if not rec or not rec['club_ok'] or d.get('sex')!=disc['sex'] or not cat['birth_from']<=d.get('birth_date','')<=cat['birth_to']:
            raise ValueError('Athlète non confirmé ou catégorie/sexe incompatible')
    def weight_for(disc,key):
        if disc['kind']!='Combat': return None
        weight=float(data.get(key,0))
        if not disc['weight_min']<=weight<=disc['weight_max']:
            raise ValueError('Poids déclaré hors catégorie')
        return weight
    if action=='competition' and role=='federation':
        sid=number('season_id'); s=get('seasons',sid)
        when=day('day')
        if not s['start_date']<=when<=s['end_date']: raise ValueError('Date hors saison')
        deadline=str(data.get('replacement_deadline','')).strip()
        if deadline: deadline=date.fromisoformat(deadline).isoformat()
        db.execute('INSERT INTO competitions(title,day,location,season_id,replacement_deadline) VALUES (?,?,?,?,?)',
                   (text('title'),when,text('location'),sid,deadline))
    elif action=='regional_competition' and role=='ligue':
        parent=get('competitions',number('parent_id'))
        if parent['league_id'] is not None: raise ValueError('Choisissez une compétition nationale')
        s=get('seasons',parent['season_id']); when=day('day')
        if not s['start_date']<=when<=s['end_date']: raise ValueError('Date hors saison')
        if db.execute('SELECT 1 FROM competitions WHERE parent_id=? AND league_id=?',(parent['id'],scope)).fetchone():
            raise ValueError('Une qualification existe déjà pour cette ligue')
        db.execute('INSERT INTO competitions(title,day,location,season_id,league_id,parent_id) VALUES (?,?,?,?,?,?)',
                   (text('title'),when,text('location'),parent['season_id'],scope,parent['id']))
    elif action=='discipline' and role=='federation':
        cid=number('competition_id'); c,_=category(cid,number('category_id'))
        if c['league_id'] is not None: raise ValueError('La Fédération définit les épreuves nationales')
        sex=text('sex'); kind=text('kind')
        if sex not in ('Masculin','Féminin') or kind not in ('Technique','Combat'): raise ValueError('Choix invalide')
        count=number('members')
        if kind=='Combat' and count!=1: raise ValueError('Le combat est individuel')
        low=high=None
        if kind=='Combat':
            low=float(data.get('weight_min',0)); high=float(data.get('weight_max',0))
            if not 0<=low<high<=250: raise ValueError('Plage de poids invalide')
        quotas=json.loads(data.get('quotas','{}')) if isinstance(data.get('quotas'),str) else data.get('quotas',{})
        if not isinstance(quotas,dict): raise ValueError('Quotas invalides')
        for lid,q in quotas.items():
            get('leagues',int(lid))
            if int(q)<0: raise ValueError('Quota invalide')
        db.execute('INSERT INTO disciplines(competition_id,category_id,sex,kind,name,members,quotas,weight_min,weight_max) VALUES (?,?,?,?,?,?,?,?,?)',
                   (cid,number('category_id'),sex,kind,text('name'),count,json.dumps(quotas),low,high))
    elif action=='participation_limit' and role=='federation':
        cid=number('competition_id'); cat=number('category_id'); c,_=category(cid,cat)
        sex=text('sex')
        if c['league_id'] is not None or sex not in ('Masculin','Féminin'): raise ValueError('Choix invalide')
        db.execute('INSERT OR REPLACE INTO participation_limits VALUES (?,?,?,?,?,?)',
                   (cid,cat,sex,number('total',0),number('technical',0),number('combat',0)))
    elif action=='competition_entry' and role=='club':
        cid=number('competition_id'); c=get('competitions',cid)
        if c['league_id'] is None or c['league_id']!=get('clubs',scope)['league_id'] or published(cid):
            raise ValueError('Inscription indisponible')
        disc=get('disciplines',number('discipline_id'))
        if disc['competition_id']!=c['parent_id']: raise ValueError('Épreuve hors compétition')
        ids=athlete_ids(data.get('members'))
        if len(ids)!=disc['members']: raise ValueError('Nombre de participants incorrect')
        for aid in ids: eligible(aid,scope,c,disc)
        weight=weight_for(disc,'declared_weight')
        existing=db.execute('SELECT e.*,d.category_id,d.sex,d.kind FROM competition_entries e JOIN disciplines d ON d.id=e.discipline_id WHERE e.competition_id=?',(cid,)).fetchall()
        limit=db.execute('SELECT * FROM participation_limits WHERE competition_id=? AND category_id=? AND sex=?',
                         (c['parent_id'],disc['category_id'],disc['sex'])).fetchone()
        for aid in ids:
            relevant=[e for e in existing if e['category_id']==disc['category_id'] and e['sex']==disc['sex'] and aid in json.loads(e['members'])]
            if any(e['discipline_id']==disc['id'] for e in relevant): raise ValueError('Athlète déjà inscrit à cette épreuve')
            if limit:
                key='technical' if disc['kind']=='Technique' else 'combat'
                if len(relevant)>=limit['total'] or sum(e['kind']==disc['kind'] for e in relevant)>=limit[key]:
                    raise ValueError('Limite de participation atteinte')
        db.execute('INSERT INTO competition_entries(competition_id,discipline_id,club_id,members,declared_weight) VALUES (?,?,?,?,?)',
                   (cid,disc['id'],scope,json.dumps(ids),weight))
    elif action=='publish_results' and role=='ligue':
        cid=number('competition_id'); c=get('competitions',cid)
        if c['league_id']!=scope or not c['parent_id'] or published(cid): raise ValueError('Publication indisponible')
        ranks=data.get('ranks',{})
        entries=db.execute('SELECT * FROM competition_entries WHERE competition_id=?',(cid,)).fetchall()
        if not entries: raise ValueError('Aucune inscription')
        ranked=[]
        for e in entries:
            rank=int(ranks.get(str(e['id']),0))
            if rank<1: raise ValueError('Renseignez tous les classements')
            ranked.append((e,rank))
        seen=set()
        for e,rank in ranked:
            key=(e['discipline_id'],rank)
            if key in seen: raise ValueError('Classement identique dans une épreuve')
            seen.add(key)
            db.execute('UPDATE competition_entries SET rank=? WHERE id=?',(rank,e['id']))
            disc=get('disciplines',e['discipline_id'])
            quota=int(json.loads(disc['quotas']).get(str(scope),0))
            if rank<=quota:
                db.execute('INSERT INTO competition_entries(competition_id,discipline_id,club_id,members,rank,source_id,declared_weight) VALUES (?,?,?,?,NULL,?,?)',
                           (c['parent_id'],disc['id'],e['club_id'],e['members'],e['id'],e['declared_weight']))
        db.execute('INSERT INTO published_results VALUES (?,?)',(cid,date.today().isoformat()))
    elif action=='replacement_request' and role=='club':
        e=get('competition_entries',number('entry_id')); c=get('competitions',e['competition_id'])
        if e['club_id']!=scope or c['league_id'] is not None or not e['source_id']: raise ValueError('Qualification inconnue')
        if not c['replacement_deadline'] or date.today().isoformat()>c['replacement_deadline']: raise ValueError('Délai de remplacement dépassé ou non défini')
        old=number('old_id'); new=number('new_id'); members=json.loads(e['members'])
        if old not in members or new in members: raise ValueError('Remplacement invalide')
        disc=get('disciplines',e['discipline_id']); eligible(new,scope,c,disc)
        weight=weight_for(disc,'new_weight')
        reason=text('reason'); document=str(data.get('document','')).strip()[:300]
        attachment=str(data.get('document_file',''))
        if attachment and (len(attachment)>1450000 or not attachment.startswith(('data:application/pdf;base64,','data:image/png;base64,','data:image/jpeg;base64,'))):
            raise ValueError('Justificatif PDF, PNG ou JPEG de 1 Mo maximum')
        if reason.casefold().startswith('blessure') and c['injury_document'] and not attachment:
            raise ValueError('Certificat médical requis')
        db.execute('INSERT INTO replacement_requests(entry_id,old_id,new_id,reason,document,new_weight,document_file) VALUES (?,?,?,?,?,?,?)',
                   (e['id'],old,new,reason,document,weight,attachment))
    elif action=='replacement_decision' and role=='federation':
        r=get('replacement_requests',number('request_id')); e=get('competition_entries',r['entry_id'])
        c=get('competitions',e['competition_id'])
        if r['status']!='En attente' or not c['replacement_deadline'] or date.today().isoformat()>c['replacement_deadline']:
            raise ValueError('Demande clôturée ou délai dépassé')
        accept=data.get('decision')=='accept'
        if accept:
            members=json.loads(e['members'])
            if r['old_id'] not in members or r['new_id'] in members: raise ValueError('Composition modifiée')
            eligible(r['new_id'],e['club_id'],c,get('disciplines',e['discipline_id']))
            members[members.index(r['old_id'])]=r['new_id']
            db.execute('UPDATE competition_entries SET members=?,declared_weight=? WHERE id=?',(json.dumps(members),r['new_weight'],e['id']))
        db.execute('UPDATE replacement_requests SET status=? WHERE id=?',('Acceptée' if accept else 'Refusée',r['id']))
    else: raise ValueError('Action indisponible')
