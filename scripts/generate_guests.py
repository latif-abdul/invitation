import csv
import json
import secrets
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
base = json.loads((ROOT / "config.js").read_text().split('BASE_URL:')[1].split(',')[0])
if urlsplit(base).scheme != 'https' or not urlsplit(base).netloc or '?' in base or '#' in base:
    raise SystemExit('Periksa BASE_URL di config.js')

guests, links, ids = {}, [], set()
with (ROOT / 'guests_raw.csv').open(encoding='utf-8-sig', newline='') as f:
    for n, row in enumerate(csv.DictReader(f), 2):
        uid, name, pax, session = (row[k].strip() for k in ('id_tamu','nama','pax','sesi'))
        if not uid or uid in ids or not name or not pax.isdecimal() or int(pax)<1 or session not in ('1','2'):
            raise SystemExit(f'Data tidak valid atau ID ganda di baris {n}')
        ids.add(uid)
        token = 't' + secrets.token_urlsafe(18)
        guests[token] = dict(nama=name, pax=int(pax), sesi=session)
        links.append([name, token, base.rstrip('/')+'/?id='+token, pax, session])
if not guests:
    raise SystemExit('Daftar kosong')
(ROOT/'data').mkdir(exist_ok=True)
(ROOT/'data/guests.json').write_text(json.dumps(guests, ensure_ascii=False, indent=2),encoding='utf8')
with (ROOT/'output_links.csv').open('w',newline='',encoding='utf-8-sig') as f:
    writer = csv.writer(f)
    writer.writerow(['nama','token','link','pax','sesi'])
    writer.writerows(links)
print(len(links), 'undangan dibuat')
