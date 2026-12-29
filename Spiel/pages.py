"""Local pages using the supplied classic textures and animated characters."""
from html import escape
from datetime import datetime
import json
import time
from game import CATALOG, CHARACTERS, MISSIONS

NAV=[('lager','Lagerstätte'),('markt','Markt'),('bank','Bank'),('katakomben','Katakomben'),('soeldner','Söldner'),('liga','Arena'),('rank','Rangliste'),('nachrichten','Nachrichten'),('hilfe','Hilfe')]
TITLES=dict(NAV,editor='Karten bearbeiten',auktionshaus='Feilschen',character_select='Gladiator wählen',einstellungen='Einstellungen',advent='Tagesbelohnung',logout='Spielstand gespeichert')
def e(value):return escape(str(value),quote=True)
def num(value):return f'{value:,.2f}'.rstrip('0').rstrip('.').replace(',','X').replace('.',',').replace('X','.') if isinstance(value,float) else f'{value:,}'.replace(',','.')
def form(action,label,page='lager',disabled=False,**fields):
    inputs=''.join(f'<input type="hidden" name="{e(k)}" value="{e(v)}">' for k,v in dict(action=action,return_page=page,**fields).items())
    return f'<form method="post" action="/action">{inputs}<button {"disabled" if disabled else ""}>{e(label)}</button></form>'
def panel(title,body,cls=''):
    return f'<section class="panel {cls}"><h2>{e(title)}</h2><div class="panel-body">{body}</div></section>'
def progress(current,maximum):
    return f'<div class="progress"><i style="width:{max(0,min(100,current/max(1,maximum)*100)):.2f}%"></i><span>{num(current)} / {num(maximum)}</span></div>'
def portrait(v):
    return f'<div class="portrait"><div id="char-3d-container" aria-label="Animierter {e(v["character_name"])}"></div><span class="portrait-error" id="portrait-error" role="status"></span><div class="portrait-caption">{e(v["character_name"])} · Stufe {v["level"]}</div></div>'
def item_card(item,v,page='lager',market=False):
    key=str(item['id']);owned=key in v['inventory'];active=item['id']==v['weapon'];kind=item['kind']
    stats=f'Schaden {num(item["damage"])}' if kind=='weapon' else ('Schutz '+num(v['max_hp']) if kind=='armor' else {'tin':'12 Treffer · Schaden ×2','fire':'12 Treffer · Schaden ×4','heal':'Stellt 35 % Schutz wieder her'}[kind])
    content=f'<article class="item"><div class="item-icon"><img src="/assets/images/items/{e(item["icon"])}" alt=""></div><div class="item-info"><h3>{e(item["name"])}</h3><p>{stats}</p>'
    if market:
        content+=f'<p class="price">{num(item["price"])} Silber</p>'
        if kind in ('weapon','armor'):
            content+=form('buy','Im Besitz' if owned else 'Kaufen',page,disabled=owned or v['silver']<item['price'],item_id=item['id'])
        else:
            content+=f'<form method="post" action="/action"><input type="hidden" name="action" value="buy"><input type="hidden" name="return_page" value="markt"><input type="hidden" name="item_id" value="{item["id"]}"><label>Anzahl <input class="qty" name="quantity" type="number" min="1" max="99" value="1" required></label><button>Kaufen</button></form>'
    else:
        content+=f'<p>Stufe {item["level"]} · Haltbarkeit {num(item["durability"])} %</p><div class="actions">'
        if kind=='weapon':content+=form('equip','Angelegt' if active else 'Anlegen',page,disabled=active,item_id=item['id'])
        content+=form('upgrade',f'Verbessern · {num(item["upgrade_cost"])} S',page,disabled=item['level']>=10 or v['silver']<item['upgrade_cost'],item_id=item['id'])
        content+=form('repair',f'Reparieren · {num(item["repair_cost"])} S',page,disabled=item['durability']>=100,item_id=item['id'])
        if kind=='weapon' and not active:content+=form('sell',f'Verkaufen · {num(item["price"]//2)} S',page,item_id=item['id'])
        content+='</div>'
    return content+'</div></article>'

def render(page,v,query=None):
    query=query or {};page=page if page in TITLES else 'hilfe';title=TITLES[page]
    body='';char=v['character_name'];maxhp=v['max_hp'];hp=v['hp'];silver=v['silver']
    if page=='lager':
        stats=f'<dl><dt>Gladiator</dt><dd>{e(char)}</dd><dt>Ausbildung</dt><dd>{["","Usitatus","Validus","Robustus"][v["training"]]}</dd><dt>Stärke-Punkte</dt><dd>{num(v["sp"])} SP</dd><dt>Waffe</dt><dd>{e(v["active_weapon"]["name"])}</dd><dt>Angriff</dt><dd>{num(v["damage"])}</dd><dt>Gegner besiegt</dt><dd>{v["kills"]}</dd><dt>Kisten zerstört</dt><dd>{v["crates"]}</dd></dl><h3>Schutzpunkte</h3>'+progress(hp,maxhp)
        stats+='<div class="actions">'+form('heal',f'Heilen · {int(__import__("math").ceil((maxhp-hp)/100))} S',disabled=hp>=maxhp)+form('heal_potion',f'Heiltrank ({v["heal"]})',disabled=v['heal']<1 or hp>=maxhp)+'</div><a class="text-link" href="/index.php?page=character_select">Gladiator wechseln</a>'
        training=''
        for tier,name in enumerate(('Usitatus','Validus','Robustus'),1):
            training+=f'<div class="training"><b>{name}</b><span>Stufe {tier} · Faktor ×{tier}</span>'+form('train','Aktuell' if tier==v['training'] else f'Ausbilden · {num(5000*(tier-1))} S',disabled=tier!=v['training']+1 or silver<5000*(tier-1),tier=tier)+'</div>'
        body=f'<div class="camp-grid">{portrait(v)}<div>{panel(e(v["name"]),stats)}{panel("Ausbildung",training)}</div></div>'
        body+=panel('Ausrüstung','<div class="inventory">'+''.join(item_card(i,v) for i in v['items'])+'</div>')
        supplies=f'<div class="supply"><img src="/assets/images/items/alloys/tin.png" alt="">Zinnstaub <b>{v["tin"]}</b><img src="/assets/images/items/alloys/fire.png" alt="">Feuerstaub <b>{v["fire"]}</b><img src="/assets/images/items/potions/rot.png" alt="">Heiltränke <b>{v["heal"]}</b><a href="/index.php?page=markt">Vorräte kaufen</a></div>'
        body+=panel('Vorräte',supplies)
    elif page=='markt':
        category=query.get('category','weapon')
        tabs='<div class="tabs">'+''.join(f'<a class="{"selected" if category==k else ""}" href="/index.php?page=markt&amp;category={k}">{label}</a>' for k,label in [('weapon','Waffen'),('armor','Rüstung'),('supplies','Vorräte')])+'</div>'
        items=[i for i in v['catalog'] if (i['kind']==category or category=='supplies' and i['kind'] in ('tin','fire','heal'))]
        body=panel('Waren des Händlers',tabs+'<div class="inventory">'+''.join(item_card(i,v,'markt',True) for i in items)+'</div><p class="muted">Preise der lokalen Spielfassung. Gekaufte Ausrüstung findest du in der Lagerstätte.</p>')
    elif page=='bank':
        body=panel('Deine Schatzkammer',f'<div class="bank-balance">{num(v["bank"])} <small>Silber im Tresor</small></div><p>In der Börse: {num(silver)} Silber</p><div class="bank-forms">'+''.join(f'<form action="/action" method="post"><input type="hidden" name="action" value="{action}"><input type="hidden" name="return_page" value="bank"><label for="{action}">{label}</label><input id="{action}" name="amount" type="number" min="1" max="{maximum}" required placeholder="Silberbetrag"><button>{label}</button></form>' for action,label,maximum in [('deposit','Einzahlen',silver),('withdraw','Abheben',v['bank'])])+'</div><p class="muted">Diese Bank verwaltet ausschließlich deine lokale Spielwährung.</p>')
    elif page in ('liga','katakomben'):
        cat=page=='katakomben';name='Katakomben' if cat else 'Übungsarena'
        body=panel(name,f'<div class="arena-entry">{portrait(v)}<div><h3>{name}</h3><p>{"Stärkere Löwen und dunkler Steinboden erwarten dich." if cat else "Kisten, Löwen und frei begehbare Ruinen. Kämpfe für Silber und Stärke-Punkte."}</p><dl><dt>Eintritt</dt><dd>Kostenlos</dd><dt>Modus</dt><dd>Lokaler Einzelspieler</dd><dt>Waffe</dt><dd>{e(v["active_weapon"]["name"])}</dd></dl>'+form('enter','Arena betreten',page,disabled=hp<=0 or v['durability']<=0,league='catacombs' if cat else 'training')+'<p class="muted">WASD / Pfeiltasten: bewegen · Strg: angreifen · 1–9: Waffe wählen · Leertaste: Spezialfähigkeit</p><p class="muted">Falls Schutz oder Haltbarkeit aufgebraucht sind, zuerst in der Lagerstätte heilen oder reparieren.</p></div></div>')
    elif page=='character_select':
        cards=''
        for key,(name,skill) in CHARACTERS.items():
            model=f'assets/models/{key}_tier1/{key}_tier1_full.glb'
            cards+=f'<article class="character-card"><h3>{name}</h3><p>{skill}</p>'+form('character','Ausgewählt' if v['character']==key else name+' wählen','character_select',disabled=v['character']==key,character=key)+'</article>'
        body=panel('Dein Gladiator',portrait(v)+'<div class="characters">'+cards+'</div><p>Ausrüstung, Ausbildung und Fortschritt bleiben beim Wechsel erhalten.</p>')
    elif page=='rank':
        body=panel('Lokaler Spielstand',f'<table><thead><tr><th>Platz</th><th>Name</th><th>Gladiator</th><th>Stufe</th><th>SP</th><th>Siege</th></tr></thead><tbody><tr><td>1</td><td>{e(v["name"])}</td><td>{char}</td><td>{v["level"]}</td><td>{num(v["sp"])}</td><td>{v["kills"]}</td></tr></tbody></table><p class="muted">Die Rangliste umfasst die hier gespeicherten Spieler. Ein Mehrspieler-Server ist nicht angeschlossen.</p>')
    elif page=='soeldner':
        remaining=max(0,int(v['mercenary_until']-time.time()));hired=bool(v['mercenary_until'])
        content='<p>Ein Söldner erkundet fünf Minuten lang die Umgebung. Anwerbung: 300 Silber. Rückkehr: 450 Silber.</p>'
        if hired:content+=f'<p>{"Rückkehr in "+str(remaining)+" Sekunden." if remaining else "Dein Söldner ist zurückgekehrt."}</p>'+form('collect_mercenary','Lohn abholen','soeldner',disabled=remaining>0)
        else:content+=form('hire','Söldner anwerben · 300 S','soeldner',disabled=silver<300)
        body=panel('Söldner anwerben',content)
    elif page=='nachrichten':
        body=panel('Spielnachrichten','<ul class="journal">'+''.join(f'<li><time>{datetime.fromtimestamp(row["at"]).strftime("%d.%m. %H:%M")}</time><span>{e(row["text"])}</span></li>' for row in v['journal'])+'</ul>')
    elif page=='advent':
        body=panel('Tagesbelohnung','<p>Einmal täglich warten 250 Silber auf deinen Gladiator.</p>'+form('daily','Belohnung abholen','advent',disabled=v['daily']==time.strftime('%Y-%m-%d')))
    elif page=='einstellungen':
        body=panel('Einstellungen',f'<form class="settings" method="post" action="/action"><input type="hidden" name="action" value="settings"><input type="hidden" name="return_page" value="einstellungen"><label for="name">Spielername</label><input id="name" name="name" value="{e(v["name"])}" maxlength="24" required><label for="graphics">Grafik</label><select id="graphics" name="graphics">'+''.join(f'<option value="{i}" {"selected" if v["settings"]["graphics"]==i else ""}>{n}</option>' for i,n in [(1,'Niedrig'),(2,'Mittel'),(3,'Hoch')])+f'</select><label class="check"><input type="checkbox" name="sound" {"checked" if v["settings"]["sound"] else ""}> Spielton</label><button>Speichern</button></form><hr><p>Spielstand wird nach jeder Aktion automatisch auf diesem Computer gespeichert.</p><a class="button" href="/save-export">Spielstand herunterladen</a>')
    elif page=='logout':
        body=panel('Bis zum nächsten Kampf','<p>Dein Fortschritt ist gespeichert. Du kannst dieses Fenster schließen.</p><a class="button" href="/index.php?page=lager">Weiterspielen</a>')
    else:
        body=panel('Steuerung & Spielablauf','<dl><dt>Bewegen</dt><dd>WASD oder Pfeiltasten</dd><dt>Angreifen</dt><dd>Strg halten, nahe am Gegner</dd><dt>Waffe wechseln</dt><dd>1–9 oder Waffenleiste anklicken</dd><dt>Spezialfähigkeit</dt><dd>Leertaste · 3 Anwendungen pro Arenabesuch</dd><dt>Legierung</dt><dd>Zinn- oder Feuerstaub im Arena-Menü wählen</dd><dt>Verlassen</dt><dd>Zur Lagerstätte oben im Spiel</dd></dl><p>Auf dem Markt kaufst du Waffen und Vorräte. In der Lagerstätte legst du Waffen an, verbesserst und reparierst deine Ausrüstung und heilst deinen Gladiator. Erbeutetes Silber und SP werden sofort gespeichert.</p><p>Die mitgelieferten Modelle und Oberflächen werden lokal verwendet. Arena-Karten und fehlende Serverregeln sind lokal ergänzt; eine historische 1:1-Übereinstimmung ist damit noch nicht belegt.</p><a href="/viewer.html">Alle gelieferten Modelle und Animationen ansehen</a>')
    if page=='lager':
        quests=''
        for key,(label,goal,reward) in MISSIONS.items():
            quests+=f'<div class="quest"><div><b>{label}</b><p>{min(v[key],goal)} / {goal} · Belohnung {reward} Silber</p></div>'+form('claim','Abgeholt' if key in v['claims'] else 'Belohnung abholen',disabled=key in v['claims'] or v[key]<goal,mission=key)+'</div>'
        body+=panel('Aufträge',quests)
    toast=query.get('message','');error=query.get('error')=='1'
    menu=''.join(f'<a class="{"active" if page==key else ""}" href="/index.php?page={key}">{label}</a>' for key,label in NAV)
    data=json.dumps(v,ensure_ascii=False).replace('<','\\u003c')
    return f'''<!doctype html><html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{e(title)} · Legends of Glory</title><link rel="icon" href="/favicon.png"><link rel="stylesheet" href="/game.css"><link rel="stylesheet" href="/gamer-theme.css"><script src="/gamer-theme.js"></script><script type="importmap">{{"imports":{{"three":"/assets/vendor/three/build/three.module.js","three/addons/":"/assets/vendor/three/examples/jsm/"}}}}</script><script>window.LocalGame={data};</script><script type="module" src="/camp.js"></script></head><body><div class="game-shell"><header><a class="brand" href="/index.php?page=lager"><img src="/assets/classic-reference/logo.webp" alt="Legends of Glory"></a><div class="wallet"><span><img src="/assets/images/items/silber.webp" alt=""> <b id="wallet-silver">{num(silver)}</b> Silber</span><span><img src="/assets/images/items/gold.webp" alt=""> {num(v['gold'])} Gold</span></div><div class="account">{e(v['name'])}<br><a href="/index.php?page=einstellungen">Einstellungen</a> · <a href="/index.php?page=logout">Beenden</a></div></header><nav aria-label="Hauptnavigation">{menu}</nav><div class="announcement"><span>Lokale Spielfassung</span><a href="/index.php?page=advent">Tagesbelohnung abholen</a><a href="/save-export">Spielstand sichern</a></div><main><div class="page-title"><h1>{e(title)}</h1><a class="button arena-button" href="/index.php?page=liga">In die Arena</a></div>{f'<div class="toast {"error" if error else ""}" role="status">{e(toast)}</div>' if toast else ''}{body}</main><footer>Automatisch gespeichert · {v['revision']} &nbsp;|&nbsp; <a href="/index.php?page=hilfe">Hilfe</a> &nbsp;|&nbsp; <a href="/viewer.html">Modellbestand</a></footer></div></body></html>'''.encode('utf-8')
