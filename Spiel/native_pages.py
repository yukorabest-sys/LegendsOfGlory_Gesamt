"""Preserve the extracted menu and camp markup; attach local behavior to it."""
import json
import re
from prepare import sanitized_page
from pages import render

def native_page(source,page,state,query=None):
    text=sanitized_page(source,'lager',state).decode('utf-8')
    # These are dated popups in the capture, unrelated to the camp itself.
    text=text.replace('startCharName: "Priscus"','startCharName: '+json.dumps(state['character_name']))
    text=re.sub(r'(trainingTier\s*:\s*)1\b',lambda m:m[1]+str(state['training']),text)
    content=''
    if page=='editor':
        from urllib.parse import urlencode
        content='<iframe title="Gesicherte Karten bearbeiten" src="/map-editor.html?'+urlencode({'map':(query or {}).get('map',156)})+'" style="width:100%;height:1000px;border:0;display:block"></iframe>'
    elif page!='lager':
        full=render(page,state,query).decode('utf-8')
        content=full.split('<main>',1)[1].split('</main>',1)[0]
    payload=json.dumps(dict(page=page,state=state,content=content,query=query or {}),ensure_ascii=False).replace('<','\\u003c')
    patch='<link rel="stylesheet" href="/native.css"><script>window.NativeLocal='+payload+';</script><script src="/native.js"></script>'
    text=text.replace('</body>',patch+'</body>')
    return text.encode('utf-8')
