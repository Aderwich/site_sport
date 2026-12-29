"""Seasonal athlete records for the local FAVVD demonstration."""
import json
from datetime import date

def initialize(db):
    db.executescript("""
    CREATE TABLE IF NOT EXISTS seasons(id INTEGER PRIMARY KEY, label TEXT NOT NULL UNIQUE,
      start_date TEXT NOT NULL, end_date TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS age_categories(id INTEGER PRIMARY KEY, season_id INTEGER NOT NULL,
      name TEXT NOT NULL, birth_from TEXT NOT NULL, birth_to TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS season_records(athlete_id INTEGER NOT NULL, season_id INTEGER NOT NULL,
      club_ok INTEGER NOT NULL DEFAULT 0, league_ok INTEGER NOT NULL DEFAULT 0,
      federation_ok INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(athlete_id,season_id));
    CREATE TABLE IF NOT EXISTS entries(athlete_id INTEGER NOT NULL, event_id INTEGER NOT NULL,
      PRIMARY KEY(athlete_id,event_id));
    CREATE TABLE IF NOT EXISTS athlete_insurance(athlete_id INTEGER NOT NULL, season_id INTEGER NOT NULL,
      insured INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(athlete_id,season_id));
    CREATE TABLE IF NOT EXISTS license_batches(id INTEGER PRIMARY KEY, club_id INTEGER NOT NULL,
      season_id INTEGER NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE IF NOT EXISTS license_batch_items(batch_id INTEGER NOT NULL, athlete_id INTEGER NOT NULL,
      PRIMARY KEY(batch_id,athlete_id));
    """)
    columns = {r['name'] for r in db.execute('PRAGMA table_info(athletes)')}
    for name, definition in [('details',"TEXT NOT NULL DEFAULT '{}'"),('grade',"TEXT NOT NULL DEFAULT 'Bleu ciel'"),
                             ('archived','INTEGER NOT NULL DEFAULT 0')]:
        if name not in columns:
            db.execute('ALTER TABLE athletes ADD COLUMN '+name+' '+definition)
    year = date.today().year if date.today().month >= 8 else date.today().year-1
    if not db.execute("SELECT 1 FROM demo_migrations WHERE name='sports-v1'").fetchone():
        for y in (year-1, year, year+1):
            db.execute('INSERT OR IGNORE INTO seasons(label,start_date,end_date) VALUES (?,?,?)',
                       (f'{y}/{y+1}',f'{y}-08-01',f'{y+1}-07-31'))
        sid = db.execute('SELECT id FROM seasons WHERE label=?',(f'{year}/{year+1}',)).fetchone()['id']
        # Illustrative birth-date ranges, replaceable by the federation.
        for name, oldest, youngest in [('Minimes',11,10),('Cadets',14,12),('Juniors',17,15),('Seniors',99,18)]:
            db.execute('INSERT INTO age_categories(season_id,name,birth_from,birth_to) VALUES (?,?,?,?)',
                       (sid,name,f'{year-oldest}-01-01',f'{year-youngest}-12-31'))
        for aid, name, age, sex in [(1,'Amine B.',19,'Masculin'),(2,'Lina M.',16,'Féminin'),
                                   (3,'Yacine K.',20,'Masculin'),(4,'Sara A.',13,'Féminin'),(5,'Nassim D.',16,'Masculin')]:
            row=db.execute('SELECT name FROM athletes WHERE id=?',(aid,)).fetchone()
            if row and row['name']==name:
                details={'surname':name,'given':'','birth_date':f'{year-age}-06-15','sex':sex}
                db.execute('UPDATE athletes SET details=? WHERE id=?',(json.dumps(details,ensure_ascii=False),aid))
                if aid==2:
                    previous=db.execute('SELECT id FROM seasons WHERE label=?',(f'{year-1}/{year}',)).fetchone()['id']
                    db.execute('INSERT OR IGNORE INTO season_records VALUES (?,?,?,?,?)',(aid,previous,1,1,1))
                else:
                    db.execute('INSERT OR IGNORE INTO season_records VALUES (?,?,?,?,?)',(aid,sid,1,int(aid in (3,4)),int(aid==4)))
        db.execute("INSERT INTO demo_migrations VALUES ('sports-v1')")

def snapshot(db):
    seasons=[dict(r) for r in db.execute('SELECT * FROM seasons ORDER BY start_date DESC')]
    categories=[dict(r) for r in db.execute('SELECT * FROM age_categories ORDER BY birth_from')]
    records=[dict(r) for r in db.execute('SELECT * FROM season_records')]
    entries=[dict(r) for r in db.execute('SELECT * FROM entries')]
    insurance=[dict(r) for r in db.execute('SELECT * FROM athlete_insurance')]
    ended={s['id'] for s in seasons if s['end_date']<date.today().isoformat()}
    for item in insurance:
        if item['season_id'] in ended: item['insured']=0
    return dict(seasons=seasons,categories=categories,records=records,entries=entries,insurance=insurance)

def perform(db, data, role, scope):
    action=data.get('action')
    def required(key):
        value=str(data.get(key,'')).strip()
        if not value or len(value)>200: raise ValueError('Champ requis : '+key)
        return value
    def iso(key):
        return date.fromisoformat(required(key)).isoformat()
    def season():
        sid=int(data.get('season_id',0))
        if not db.execute('SELECT 1 FROM seasons WHERE id=?',(sid,)).fetchone(): raise ValueError('Saison inconnue')
        return sid
    def athlete():
        aid=int(data.get('athlete_id',0))
        row=db.execute('SELECT a.*,c.league_id FROM athletes a JOIN clubs c ON c.id=a.club_id WHERE a.id=?',(aid,)).fetchone()
        if not row or (role=='club' and row['club_id']!=scope): raise ValueError('Athlète introuvable')
        if role=='ligue' and row['league_id']!=scope: raise ValueError('Athlète hors de la ligue')
        return row
    if action in ('bulk_confirm','license_batch','insurance','bulk_insurance') and role=='club':
        sid=season()
        raw=data.get('athlete_ids',[]) if action!='insurance' else [data.get('athlete_id')]
        if not isinstance(raw,list) or not raw or len(raw)>500: raise ValueError('Sélectionnez des athlètes')
        ids=list(dict.fromkeys(int(x) for x in raw))
        athletes=[]
        for aid in ids:
            row=db.execute('SELECT * FROM athletes WHERE id=? AND club_id=? AND archived=0',(aid,scope)).fetchone()
            if not row: raise ValueError('Athlète introuvable dans ce club')
            athletes.append(row)
        if action in ('insurance','bulk_insurance'):
            end=db.execute('SELECT end_date FROM seasons WHERE id=?',(sid,)).fetchone()['end_date']
            if data.get('insured') and end<date.today().isoformat():
                raise ValueError('La saison est terminée : la couverture a expiré')
            for aid in ids:
                db.execute('INSERT INTO athlete_insurance VALUES (?,?,?) ON CONFLICT(athlete_id,season_id) DO UPDATE SET insured=excluded.insured',
                           (aid,sid,int(bool(data.get('insured')))))
            return {}
        if action=='bulk_confirm':
            for aid in ids:
                db.execute('INSERT INTO season_records VALUES (?,?,1,0,0) ON CONFLICT(athlete_id,season_id) DO UPDATE SET club_ok=1',(aid,sid))
            return {}
        batch=db.execute('INSERT INTO license_batches(club_id,season_id) VALUES (?,?)',(scope,sid)).lastrowid
        club=db.execute('SELECT name FROM clubs WHERE id=?',(scope,)).fetchone()['name']
        season_info=db.execute('SELECT label,end_date FROM seasons WHERE id=?',(sid,)).fetchone()
        label=season_info['label']
        lines=[]
        for row in athletes:
            db.execute('INSERT INTO license_batch_items VALUES (?,?)',(batch,row['id']))
            details=json.loads(row['details'] or '{}')
            birth=details.get('birth_date','')
            category=db.execute('SELECT name FROM age_categories WHERE season_id=? AND birth_from<=? AND birth_to>=?',(sid,birth,birth)).fetchone() if birth else None
            insurance=db.execute('SELECT insured FROM athlete_insurance WHERE athlete_id=? AND season_id=?',(row['id'],sid)).fetchone()
            lines.append([row['id'],details.get('surname',''),details.get('given',''),birth,details.get('sex',''),
                          category['name'] if category else 'À définir',row['grade'],
                          'Assuré' if insurance and insurance['insured'] and season_info['end_date']>=date.today().isoformat() else 'Non assuré',club,label])
        return {'bordereau':{'number':batch,'date':date.today().isoformat(),
                            'headers':['N° dossier','Nom','Prénom','Date de naissance','Sexe','Catégorie','Grade','Assurance','Club','Saison'],
                            'rows':lines}}
    if action=='season' and role=='federation':
        start,end=iso('start_date'),iso('end_date')
        if end<start: raise ValueError('Dates de saison invalides')
        db.execute('INSERT INTO seasons(label,start_date,end_date) VALUES (?,?,?)',(required('label'),start,end))
    elif action=='category' and role=='federation':
        sid=season(); first,last=iso('birth_from'),iso('birth_to')
        if last<first: raise ValueError('Dates de naissance invalides')
        if db.execute('SELECT 1 FROM age_categories WHERE season_id=? AND birth_from<=? AND birth_to>=?',(sid,last,first)).fetchone():
            raise ValueError('Cette plage chevauche une catégorie existante')
        db.execute('INSERT INTO age_categories(season_id,name,birth_from,birth_to) VALUES (?,?,?,?)',(sid,required('name'),first,last))
    elif action=='remove_category' and role=='federation':
        db.execute('DELETE FROM age_categories WHERE id=?',(int(data['id']),))
    elif action in ('new_athlete','edit_athlete') and role=='club':
        sid=season()
        existing=athlete() if action=='edit_athlete' else None
        if existing and existing['archived']: raise ValueError('Dossier archivé')
        if not db.execute('SELECT 1 FROM clubs WHERE id=?',(scope,)).fetchone(): raise ValueError('Club inconnu')
        birth=iso('birth_date')
        if birth>date.today().isoformat(): raise ValueError('Date de naissance invalide')
        details={k:str(data.get(k,'')).strip()[:200] for k in (
            'surname','given','surname_ar','given_ar','birth_place','sex','father_ar','mother_ar','address',
            'wilaya','commune','email','phone','education','blood_group','guardian_name','guardian_birth',
            'guardian_relation','guardian_phone','guardian_document','guardian_issue_date','guardian_issuer')}
        for key in ('surname','given','sex'): details[key]=required(key)
        details['birth_date']=birth
        today=date.today()
        born=date.fromisoformat(birth)
        age=today.year-born.year-((today.month,today.day)<(born.month,born.day))
        if age>=18:
            for key in list(details):
                if key.startswith('guardian_'): details[key]=''
        details['guardian_authorization']=bool(data.get('guardian_authorization')) if age<18 else False
        photo=str(data.get('photo',''))
        if photo and (len(photo)>1450000 or not photo.startswith(('data:image/png;base64,','data:image/jpeg;base64,','data:image/webp;base64,'))):
            raise ValueError('Photo PNG, JPEG ou WebP de 1 Mo maximum')
        details['photo']=photo or (json.loads(existing['details']).get('photo','') if existing else '')
        name=details['surname']+' '+details['given']
        if existing:
            db.execute('UPDATE athletes SET name=?,details=? WHERE id=?',(name,json.dumps(details,ensure_ascii=False),existing['id']))
        else:
            cur=db.execute('INSERT INTO athletes(name,category,club_id,details,grade) VALUES (?,?,?,?,?)',
                           (name,'À définir',scope,json.dumps(details,ensure_ascii=False),'Bleu ciel'))
            db.execute('INSERT INTO season_records VALUES (?,?,?,?,?)',(cur.lastrowid,sid,1,0,0))
    elif action=='confirm_season' and role in ('club','ligue','federation'):
        row=athlete(); sid=season(); aid=row['id']
        if row['archived']: raise ValueError('Dossier archivé')
        rec=db.execute('SELECT * FROM season_records WHERE athlete_id=? AND season_id=?',(aid,sid)).fetchone()
        if role=='club':
            db.execute('INSERT INTO season_records VALUES (?,?,1,0,0) ON CONFLICT(athlete_id,season_id) DO UPDATE SET club_ok=1',(aid,sid))
        elif role=='ligue' and rec and rec['club_ok']:
            db.execute('UPDATE season_records SET league_ok=1 WHERE athlete_id=? AND season_id=?',(aid,sid))
        elif role=='federation' and rec and rec['league_ok']:
            db.execute('UPDATE season_records SET federation_ok=1 WHERE athlete_id=? AND season_id=?',(aid,sid))
        else: raise ValueError('Étape précédente non confirmée')
    elif action in ('archive_athlete','restore_athlete') and role=='club':
        row=athlete()
        db.execute('UPDATE athletes SET archived=? WHERE id=?',(int(action=='archive_athlete'),row['id']))
    elif action=='entry' and role=='club':
        row=athlete(); sid=season()
        rec=db.execute('SELECT club_ok FROM season_records WHERE athlete_id=? AND season_id=?',(row['id'],sid)).fetchone()
        eid=int(data.get('event_id',0))
        event=db.execute('SELECT e.*,s.start_date,s.end_date FROM events e JOIN seasons s ON s.id=? WHERE e.id=?',(sid,eid)).fetchone()
        if row['archived'] or not rec or not rec['club_ok'] or not event or event['event_type']=='Compétition' or not event['start_date']<=event['date']<=event['end_date']:
            raise ValueError('Inscription indisponible pour cette saison')
        db.execute('INSERT OR IGNORE INTO entries VALUES (?,?)',(row['id'],eid))
    else:
        raise ValueError('Action indisponible pour ce niveau')
