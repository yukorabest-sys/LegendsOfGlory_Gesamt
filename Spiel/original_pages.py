"""Serve the saved original pages, with one local account adapter."""
from pathlib import Path
from html import escape
import json

HERE=Path(__file__).resolve().parent
def original_page(page,state,query=None):
    query=query or {};key=page
    if page=='markt':key='markt_'+query.get('cat',{'supplies':'items','weapons':'silber_waffen','armor':'silber_ruestung'}.get(query.get('category'),'items'))
    if page=='editor' and query.get('view')=='data':return None
    if page=='liga' and query.get('view') in ('missions','clan','turnier'):key='liga_'+query['view']
    if page=='katakomben' and query.get('view') in ('settings','avatar','battles'):key='katakomben_'+query['view']
    path=HERE/'original'/f'{key}.html'
    if not path.is_file():return None
    payload=json.dumps(dict(page=page,key=key,state=state,query=query),ensure_ascii=False).replace('<','\\u003c')
    text=path.read_text(encoding='utf-8').replace('__ORIGINAL_LOCAL_JSON__',payload)
    text=text.replace('</head>','<link rel="stylesheet" href="/gamer-theme.css"><script src="/gamer-theme.js"></script></head>')
    return text.encode('utf-8')
