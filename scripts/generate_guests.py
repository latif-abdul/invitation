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
        code = (row.get('kode') or '').strip().upper() or f'M-{n-1:03}'
        note = (row.get('keterangan') or '').strip()
        if any(g['kode']==code for g in guests.values()):
            raise SystemExit(f'Kode ganda di baris {n}')
        token = 't' + secrets.token_urlsafe(18)
        guests[token] = dict(nama=name, pax=int(pax), sesi=session, kode=code, keterangan=note)
        links.append([name, token, base.rstrip('/')+'/?id='+token, pax, session,'','','','',code,note])
if not guests:
    raise SystemExit('Daftar kosong')
(ROOT/'data').mkdir(exist_ok=True)
(ROOT/'data/guests.json').write_text(json.dumps(guests, ensure_ascii=False, indent=2),encoding='utf8')
with (ROOT/'output_links.csv').open('w',newline='',encoding='utf-8-sig') as f:
    writer = csv.writer(f)
    writer.writerow(['nama','token','link','pax','sesi','kehadiran','jumlah','ucapan','checkin','kode','keterangan','pax_hadir','kategori','request_id'])
    writer.writerows(links)
print(len(links), 'undangan dibuat')
