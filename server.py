from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
import sqlite3, json, sys
import unicodedata
from contextlib import contextmanager
from urllib.parse import urlparse, parse_qs
from datetime import date, timedelta
import sports
import competitions
import bordereau_pdf, base64

ROOT = Path(__file__).resolve().parent
DB = ROOT / 'data.sqlite3'

def normalized(value):
    return ''.join(c for c in unicodedata.normalize('NFKD', value.casefold()) if c.isalnum())

@contextmanager
def connect():
    db = sqlite3.connect(DB)
    db.row_factory = sqlite3.Row
    try:
        with db:
            yield db
    finally:
        db.close()

def initialize():
    with connect() as db:
        db.executescript('''
        CREATE TABLE IF NOT EXISTS leagues(id INTEGER PRIMARY KEY, name TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS clubs(id INTEGER PRIMARY KEY, name TEXT NOT NULL, league_id INTEGER NOT NULL REFERENCES leagues(id));
        CREATE TABLE IF NOT EXISTS athletes(id INTEGER PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, club_id INTEGER NOT NULL REFERENCES clubs(id));
        CREATE TABLE IF NOT EXISTS requests(id INTEGER PRIMARY KEY, athlete_id INTEGER NOT NULL REFERENCES athletes(id), status TEXT NOT NULL, created TEXT DEFAULT CURRENT_TIMESTAMP);
        CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY, title TEXT NOT NULL, summary TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS events(id INTEGER PRIMARY KEY, title TEXT NOT NULL, location TEXT NOT NULL, date TEXT NOT NULL);
        ''')
        if not db.execute('SELECT 1 FROM leagues LIMIT 1').fetchone():
            db.executemany('INSERT INTO leagues VALUES (?,?)', [(1,'Alger'),(2,'Oran'),(3,'Sétif')])
            db.executemany('INSERT INTO clubs VALUES (?,?,?)', [(1,'Club Alger Centre',1),(2,'Académie El Biar',1),(3,'Club Oran Océan',2),(4,'Club Sétif Sport',3)])
            db.executemany('INSERT INTO athletes VALUES (?,?,?,?)', [(1,'Amine B.','Senior',1),(2,'Lina M.','Junior',1),(3,'Yacine K.','Senior',2),(4,'Sara A.','Cadette',3),(5,'Nassim D.','Junior',4)])
            db.executemany('INSERT INTO requests(id,athlete_id,status) VALUES (?,?,?)', [(1,1,'À examiner'),(2,3,'À valider'),(3,4,'Validée')])
            db.executemany('INSERT INTO news VALUES (?,?,?)', [(1,'La saison sportive se prépare','Retrouvez les informations de la nouvelle saison et les activités des ligues.'),(2,'Stage national des encadrants','Un rendez-vous de partage et de formation pour les encadrants de la discipline.'),(3,'Les clubs à l’honneur','Découvrez le réseau des clubs et leur engagement dans le développement du Vovinam.')])
            db.executemany('INSERT INTO events VALUES (?,?,?,?)', [(1,'Championnat national','Alger','2027-03-20'),(2,'Stage des ligues','Oran','2027-02-14'),(3,'Rencontre de wilaya','Sétif','2027-01-30')])
        # Extend existing demo databases without replacing their contents.
        def add_column(table, column, definition):
            if column not in {r['name'] for r in db.execute('PRAGMA table_info('+table+')')}:
                db.execute('ALTER TABLE '+table+' ADD COLUMN '+column+' '+definition)
        for column in ('address','public_email','public_phone','description'):
            add_column('clubs', column, "TEXT NOT NULL DEFAULT ''")
        for column in ('president','commune','logo'):
            add_column('clubs', column, "TEXT NOT NULL DEFAULT ''")
        for column in ('president','address','public_phone','public_email','logo'):
            add_column('leagues', column, "TEXT NOT NULL DEFAULT ''")
        add_column('events','league_id','INTEGER REFERENCES leagues(id)')
        add_column('events','event_type',"TEXT NOT NULL DEFAULT 'Autre'")
        db.execute('CREATE TABLE IF NOT EXISTS demo_migrations(name TEXT PRIMARY KEY)')
        if not db.execute("SELECT 1 FROM demo_migrations WHERE name='directory-v1'").fetchone():
            samples = [(1,'Club Alger Centre','Alger-Centre, Alger'),(2,'Académie El Biar','El Biar, Alger'),(3,'Club Oran Océan','Oran, Oran'),(4,'Club Sétif Sport','Sétif, Sétif')]
            for cid, name, address in samples:
                db.execute("UPDATE clubs SET address=?, description=? WHERE id=? AND name=? AND address=''",
                           (address,'Fiche de démonstration du club de Vovinam Viet Vo Dao.',cid,name))
            db.execute('UPDATE events SET league_id=(SELECT id FROM leagues WHERE name=events.location) WHERE league_id IS NULL')
            for league in db.execute('SELECT id,name FROM leagues').fetchall():
                for title, days in [('Rencontre de wilaya',-30),('Stage de ligue',45)]:
                    db.execute('INSERT INTO events(title,location,date,league_id) VALUES (?,?,?,?)',
                               (title+' · '+league['name'],league['name'],(date.today()+timedelta(days=days)).isoformat(),league['id']))
            db.execute("INSERT INTO demo_migrations VALUES ('directory-v1')")
        if not db.execute("SELECT 1 FROM demo_migrations WHERE name='event-types-v1'").fetchone():
            db.execute("UPDATE events SET event_type='Compétition' WHERE title='Championnat national'")
            db.execute("UPDATE events SET event_type='Stage technique' WHERE title LIKE 'Stage%'")
            db.execute("INSERT INTO demo_migrations VALUES ('event-types-v1')")
        sports.initialize(db)
        competitions.initialize(db)

class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT / 'web'), **kwargs)

    def reply(self, data, code=200):
        body = json.dumps(data, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type','application/json; charset=utf-8')
        self.send_header('Content-Length',str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def context(self, params):
        role = params.get('role','federation')
        ident = int(params.get('scope','1'))
        if role not in ('federation','ligue','club'):
            raise ValueError('Niveau inconnu')
        return role, ident

    def do_GET(self):
        url = urlparse(self.path)
        if url.path == '/':
            self.path = '/accueil.html'
            return super().do_GET()
        if url.path == '/api/public':
            with connect() as db:
                def public_rows(sql): return [dict(r) for r in db.execute(sql)]
                result = dict(
                    leagues=public_rows('SELECT id,name,president,address,public_phone,public_email,logo FROM leagues ORDER BY name'),
                    clubs=public_rows('SELECT id,name,league_id,address,public_email,public_phone,description,president,commune,logo FROM clubs ORDER BY name'),
                    events=public_rows('SELECT id,title,location,date,league_id FROM events ORDER BY date'))
                result['events'] += public_rows('SELECT -id AS id,title,location,day AS date,league_id FROM competitions')
                result['events'].sort(key=lambda e:e['date'])
            return self.reply(result)
        if url.path != '/api/data':
            return super().do_GET()
        try:
            params = {k:v[0] for k,v in parse_qs(url.query).items()}
            role, ident = self.context(params)
            with connect() as db:
                def rows(sql, args=()): return [dict(r) for r in db.execute(sql,args)]
                leagues = rows('SELECT * FROM leagues ORDER BY name')
                clubs = rows('SELECT * FROM clubs ORDER BY name')
                directory = clubs.copy()
                athletes = rows('SELECT * FROM athletes ORDER BY name')
                requests = rows('SELECT r.*, a.name athlete_name, a.club_id FROM requests r JOIN athletes a ON a.id=r.athlete_id ORDER BY r.id DESC')
                if role == 'ligue':
                    if not any(l['id']==ident for l in leagues): raise ValueError('Ligue inconnue')
                    clubs = [c for c in clubs if c['league_id']==ident]
                elif role == 'club':
                    clubs = [c for c in clubs if c['id']==ident]
                    if not clubs: raise ValueError('Club inconnu')
                if role != 'federation':
                    ids = {c['id'] for c in clubs}
                    athletes = [a for a in athletes if a['club_id'] in ids]
                    requests = [r for r in requests if r['club_id'] in ids]
                result = dict(leagues=leagues, directory=directory, clubs=clubs, athletes=athletes, requests=requests,
                              news=rows('SELECT * FROM news ORDER BY id DESC'), events=rows('SELECT * FROM events ORDER BY date'))
                sport = sports.snapshot(db)
                athlete_ids = {a['id'] for a in athletes}
                sport['records'] = [r for r in sport['records'] if r['athlete_id'] in athlete_ids]
                sport['entries'] = [r for r in sport['entries'] if r['athlete_id'] in athlete_ids]
                sport['insurance'] = [r for r in sport['insurance'] if r['athlete_id'] in athlete_ids]
                result['sport'] = sport
                result['competition'] = competitions.snapshot(db, role, ident)
            self.reply(result)
        except (ValueError, sqlite3.Error) as exc:
            self.reply({'error':str(exc)},400)

    def do_POST(self):
        if self.path != '/api/action': return self.reply({'error':'Page inconnue'},404)
        try:
            size = int(self.headers.get('Content-Length','0'))
            if size > 1500000: raise ValueError('Demande trop longue')
            data = json.loads(self.rfile.read(size))
            role, ident = self.context(data)
            action = data.get('action')
            def field(key):
                value = str(data.get(key,'')).strip()
                if not value or len(value)>200: raise ValueError('Champ invalide : '+key)
                return value
            def optional(key):
                return str(data.get(key,'')).strip()[:200]
            def logo():
                value = str(data.get('logo',''))
                if value and (len(value)>1450000 or not value.startswith(('data:image/png;base64,','data:image/jpeg;base64,','data:image/webp;base64,'))):
                    raise ValueError('Logo PNG, JPEG ou WebP de 1 Mo maximum')
                return value
            with connect() as db:
                extra = {}
                if action in ('competition','regional_competition','discipline','participation_limit','competition_entry','publish_results','replacement_request','replacement_decision'):
                    extra = competitions.perform(db,data,role,ident) or {}
                elif action in ('bulk_confirm','license_batch','insurance','bulk_insurance','season','category','remove_category','new_athlete','edit_athlete','confirm_season','archive_athlete','restore_athlete','entry'):
                    extra = sports.perform(db,data,role,ident) or {}
                    if action=='license_batch' and 'bordereau' in extra:
                        extra['pdf']=base64.b64encode(bordereau_pdf.render(extra['bordereau'])).decode('ascii')
                elif action == 'league' and role == 'federation':
                    wilaya = field('name')
                    if any(normalized(r['name'])==normalized(wilaya) for r in db.execute('SELECT name FROM leagues')):
                        raise ValueError('Une ligue existe déjà pour cette wilaya')
                    db.execute('INSERT INTO leagues(name,president,address,public_phone,public_email,logo) VALUES (?,?,?,?,?,?)',
                               (wilaya,field('president'),field('address'),field('public_phone'),field('public_email'),logo()))
                elif action == 'club' and role == 'federation':
                    league = int(field('league_id'))
                    if not db.execute('SELECT 1 FROM leagues WHERE id=?',(league,)).fetchone(): raise ValueError('Ligue inconnue')
                    db.execute('INSERT INTO clubs(name,league_id,commune,president,address,public_phone,public_email,logo,description) VALUES (?,?,?,?,?,?,?,?,?)',
                               (field('name'),league,field('commune'),field('president'),field('address'),field('public_phone'),field('public_email'),logo(),optional('description')))
                elif action == 'update_club' and role == 'federation':
                    cid,league=int(field('club_id')),int(field('league_id'))
                    current=db.execute('SELECT logo FROM clubs WHERE id=?',(cid,)).fetchone()
                    if not current: raise ValueError('Club inconnu')
                    if not db.execute('SELECT 1 FROM leagues WHERE id=?',(league,)).fetchone(): raise ValueError('Ligue inconnue')
                    db.execute('UPDATE clubs SET name=?,league_id=?,commune=?,president=?,address=?,public_phone=?,public_email=?,logo=?,description=? WHERE id=?',
                               (field('name'),league,field('commune'),field('president'),field('address'),field('public_phone'),field('public_email'),logo() or current['logo'],optional('description'),cid))
                elif action == 'athlete' and role == 'club':
                    if not db.execute('SELECT 1 FROM clubs WHERE id=?',(ident,)).fetchone(): raise ValueError('Club inconnu')
                    db.execute('INSERT INTO athletes(name,category,club_id) VALUES (?,?,?)',(field('name'),field('category'),ident))
                elif action == 'request' and role == 'club':
                    aid = int(field('athlete_id'))
                    if not db.execute('SELECT 1 FROM athletes WHERE id=? AND club_id=?',(aid,ident)).fetchone(): raise ValueError('Athlète hors du club')
                    if db.execute("SELECT 1 FROM requests WHERE athlete_id=? AND status IN ('À examiner','À valider')",(aid,)).fetchone(): raise ValueError('Demande déjà en cours')
                    db.execute("INSERT INTO requests(athlete_id,status) VALUES (?,'À examiner')",(aid,))
                elif action == 'review' and role in ('ligue','federation'):
                    rid = int(field('id'))
                    row = db.execute('SELECT r.status,c.league_id FROM requests r JOIN athletes a ON a.id=r.athlete_id JOIN clubs c ON c.id=a.club_id WHERE r.id=?',(rid,)).fetchone()
                    if not row or (role=='ligue' and (row['league_id']!=ident or row['status']!='À examiner')) or (role=='federation' and row['status']!='À valider'):
                        raise ValueError('Demande indisponible à ce niveau')
                    status = 'Refusée' if data.get('decision')=='refuse' else ('À valider' if role=='ligue' else 'Validée')
                    db.execute('UPDATE requests SET status=? WHERE id=?',(status,rid))
                elif action == 'news' and role == 'federation':
                    db.execute('INSERT INTO news(title,summary) VALUES (?,?)',(field('title'),field('summary')))
                elif action == 'event' and role in ('federation','ligue'):
                    event_date = date.fromisoformat(field('date')).isoformat()
                    kind=field('event_type')
                    if kind not in ('Stage technique','Passage de grade','Coupe','Tournoi','Formation','Autre'):
                        raise ValueError('Utilisez le module Compétitions pour les qualifications')
                    lid = ident if role=='ligue' else None
                    if lid and not db.execute('SELECT 1 FROM leagues WHERE id=?',(lid,)).fetchone(): raise ValueError('Ligue inconnue')
                    db.execute('INSERT INTO events(title,location,date,league_id,event_type) VALUES (?,?,?,?,?)',(field('title'),field('location'),event_date,lid,kind))
                else: raise ValueError('Action indisponible pour ce niveau')
            self.reply({'ok':True,**extra})
        except (ValueError, TypeError, KeyError, sqlite3.Error) as exc:
            self.reply({'error':str(exc)},400)

if __name__ == '__main__':
    initialize()
    args = [arg for arg in sys.argv[1:] if arg != '--open']
    port = int(args[0]) if args else 8000
    http = ThreadingHTTPServer(('127.0.0.1',port),Handler)
    print(f'FAVVD — http://127.0.0.1:{port}', flush=True)
    if '--open' in sys.argv:
        import webbrowser
        from threading import Timer
        Timer(0.8, lambda: webbrowser.open(f'http://127.0.0.1:{port}')).start()
    http.serve_forever()
