"""Import the complete public feed; translate only new text; retain raw source fields."""
import concurrent.futures, datetime as dt, hashlib, html, json, os, pathlib, re, time
import urllib.parse, urllib.request
ROOT = pathlib.Path(__file__).resolve().parents[1]
SOURCE = 'https://www.mcoccalendar.com/'
FIELDS = ('title', 'subtitle', 'description')

def fetch(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'CalendarioMCOC/1.0 (+https://github.com/TheShori/calendario-mcoc)'})
    with urllib.request.urlopen(req, timeout=30) as r:
        return r.read(), dict(r.headers)

def validate(raw):
    if not isinstance(raw, dict) or not raw or any(not isinstance(v,list) for v in raw.values()):
        raise ValueError('La estructura de la fuente ha cambiado')
    events = [e for group in raw.values() for e in group]
    if not events: raise ValueError('La fuente está vacía; conservamos la última copia')
    for e in events:
        if not isinstance(e,dict) or not isinstance(e.get('title'),str) or not isinstance(e.get('start'),str):
            raise ValueError('Evento sin título o fecha')
        if e['start'].lower() != 'coming soon':
            dt.datetime.strptime(e['start'], '%m/%d/%y')
            dt.datetime.strptime(e.get('time') or '18:00', '%H:%M')
        if e.get('duration') and not re.fullmatch(r'\d+[dhm]',e['duration']):
            raise ValueError('Duración no reconocida: '+e['duration'])
    return events

def translate(text):
    # MyMemory's public endpoint accepts at most 500 UTF-8 bytes per segment.
    chunks=[]; part=''
    for word in text.split():
        trial=(part+' '+word).strip()
        if len(trial.encode()) > 450 and part: chunks.append(part); part=word
        else: part=trial
    if part: chunks.append(part)
    results=[]
    for part in chunks:
        url='https://api.mymemory.translated.net/get?'+urllib.parse.urlencode({'q':part,'langpair':'en|es'})
        data=json.loads(fetch(url)[0])
        if str(data.get('responseStatus')) != '200' or data.get('quotaFinished'):
            raise RuntimeError('Servicio de traducción temporalmente no disponible')
        translated=data.get('responseData',{}).get('translatedText')
        if not isinstance(translated,str) or not translated.strip(): raise RuntimeError('Traducción vacía')
        results.append(html.unescape(translated))
    return ' '.join(results)

def atomic_json(path, data):
    temp=path.with_suffix('.tmp'); temp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n'); temp.replace(path)

def main():
    raw_bytes, headers=fetch(SOURCE+'json/events.json')
    raw=json.loads(raw_bytes); events=validate(raw)
    cache_path=ROOT/'data/translations.json'; cache=json.loads(cache_path.read_text())
    strings=set()
    for e in events:
        strings.update(e[f] for f in FIELDS if e.get(f))
        strings.update(l['label'] for l in e.get('link',[]) if l.get('label'))
        if e['start'].lower()=='coming soon' and e.get('time'): strings.add(e['time'])
    pending=[]
    for s in sorted(strings):
        if s in cache: continue
        try: cache[s]=translate(s)
        except Exception as exc:
            print('::warning::Traducción pendiente: '+str(exc)); pending.append(s)
        time.sleep(0.25)
    enriched=[]
    for e in events:
        es={f:cache.get(e[f],e[f]) if e.get(f) else None for f in FIELDS}
        es['time']=cache.get(e.get('time'),e.get('time'))
        es['link']=[{**link,'label':cache.get(link.get('label'),link.get('label','Más información'))} for link in e.get('link',[])]
        key=json.dumps([e['title'],e['start'],e.get('subtitle'),e.get('image')],ensure_ascii=False)
        enriched.append({**e,'id':hashlib.sha256(key.encode()).hexdigest()[:16], 'es':es,
                         'translationPending':any(e.get(f) in pending for f in FIELDS)})
    previous={}
    target=ROOT/'data/events.json'
    if target.exists(): previous=json.loads(target.read_text())
    stamp=dt.datetime.now(dt.timezone.utc).isoformat()
    result={'source':SOURCE,'sourceTimezone':'UTC','checkedAt':stamp,
            'changedAt':stamp if previous.get('events')!=enriched else previous.get('changedAt',stamp),
            'sourceLastModified':headers.get('Last-Modified') or headers.get('last-modified'),
            'count':len(enriched),'translationPendingCount':len(pending),'events':enriched}
    atomic_json(cache_path,cache); atomic_json(target,result)
    print(f'{len(enriched)} eventos importados; {len(pending)} textos pendientes.')
    if pending: print('::warning::Algunos textos se muestran en el idioma original hasta la próxima sincronización.')

if __name__=='__main__':main()
