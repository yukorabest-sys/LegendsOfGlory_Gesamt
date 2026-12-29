"""Persistent offline rules. Prices beyond the captured inventory are local balancing.

No production endpoint or account is used. Every mutation is validated before
committing an atomic JSON snapshot; failed commands leave the save unchanged.
"""
from pathlib import Path
from copy import deepcopy
import json
import math
import threading
import time
import uuid
from shop import CATALOG as SHOP, equipment, CHAR_IDS

WEAPONS = [
    ('Gladius', 'silbergladius.glb', 'gladius.png', 214, 400),
    ('Lanze', 'lanze.glb', 'speer-trans.png', 151, 650),
    ('Kampfbeil', 'kampfbeils.glb', 'kampfbeils.png', 215, 1200),
    ('Cornu-Äxte', 'cornu.glb', 'cornus.png', 240, 1800),
    ('Knochenbrecher', 'knochenbrecher.glb', 'knochenbrechers.png', 325, 2800),
    ('Blutkeule', 'blutkeule.glb', 'blutkeules.png', 340, 3500),
    ('Falcata-Klinge', 'falcataklinge.glb', 'falcatas.png', 390, 4800),
    ('Barbarenschwert', 'barbarenschwertsilber.glb', 'barbarenschwertsilber.png', 450, 6500),
    ('Gold.Halbmond-Axt', 'halbmondgold.glb', 'halbmondaxt.png', 510, 9000),
]
CATALOG = {str(i+1):dict(id=i+1,name=n,model='assets/models/'+m,
    icon='weapons/'+ic,damage=d,price=p,kind='weapon') for i,(n,m,ic,d,p) in enumerate(WEAPONS)}
CATALOG.update({
    '10':dict(id=10,name='Eisen-Armschienen',icon='armor/eisen-schienen.png',price=750,kind='armor',protection=140),
    '11':dict(id=11,name='Zinnstaub',icon='alloys/tin.png',price=80,kind='tin'),
    '12':dict(id=12,name='Feuerstaub',icon='alloys/fire.png',price=160,kind='fire'),
    '13':dict(id=13,name='Heiltrank',icon='potions/rot.png',price=120,kind='heal'),
})
CATALOG.update(equipment())
CHARACTERS = {'priscus':('Priscus','Akute Stärke'), 'magnus':('Magnus','Mutige Abwehr'), 'versus':('Versus','Intuitive Agilität'),'valerias':('Valerias','Ewige Macht')}
MISSIONS = {'kills':('Bezwinge 5 Gegner',5,500), 'crates':('Zerstöre 10 Kisten',10,350)}

def initial_state():
    return dict(version=2,revision=0,name='Gladiator',character='priscus',training=1,
        silver=20181,gold=0,bank=0,sp=7.6,hp=17800,weapon=1,tin=50,fire=50,heal=3,
        inventory={'1':dict(level=1,durability=100), '10':dict(level=1,durability=100)},
        kills=0,crates=0,deaths=0,claims=[],sessions=0,skill_uses=3,skill_until=0,
        session_id='',events={},alloy={'type':'','hits_left':0},league='training',
        journal=[dict(at=time.time(),text='Willkommen in deiner lokalen Lagerstätte.')],
        settings=dict(sound=False,graphics=3),mercenary_until=0,daily='')

class RuleError(ValueError):
    pass

class Game:
    def __init__(self,path):
        self.path=Path(path);self.lock=threading.RLock()
        if self.path.is_file():
            self.state=json.loads(self.path.read_text(encoding='utf-8'))
            if self.state.get('version') != 2: raise ValueError('Unbekannte Spielstand-Version')
        else:
            self.state=initial_state();self._save(self.state)
        self.state.setdefault('shop_stock',{'48':self.state['heal']})
        self.state.setdefault('belt',[{'item_id':48,'quantity':min(9,self.state['heal'])}]+[None]*8)
        self.state.setdefault('characters',['priscus'])
        self.state.setdefault('poison',0)
        self.state.setdefault('ability_depot',0)
        self.state.setdefault('profile_text','')
        self.state.setdefault('clan',None)
        self.state.setdefault('merc_training',0)
        self.state.setdefault('merc_contract',None)
        self.state.setdefault('merc_history',[])
        self.state.setdefault('mission',None)
        self.state.setdefault('local_messages',[])
        self.state.setdefault('avatar_character','priscus')

    def _save(self,s):
        self.path.parent.mkdir(parents=True,exist_ok=True)
        temp=self.path.with_suffix('.tmp')
        temp.write_text(json.dumps(s,ensure_ascii=False,indent=2,allow_nan=False),encoding='utf-8')
        temp.replace(self.path)

    def view(self,s=None):
        with self.lock:
            v=deepcopy(s if s is not None else self.state)
        v['max_hp']=int(17800*v['training']*(1+.1*(v['inventory'].get('10',{}).get('level',1)-1)))
        v['level']=1+sum(v['sp']>=x for x in (15.13,30.48,46.22,62.2,78.5,95.2,112.3,129.8,147.7))
        v['character_name'],v['active_skill']=CHARACTERS[v['character']]
        owned=[]
        for id,entry in v['inventory'].items():
            item=deepcopy(CATALOG[id]);item.update(entry)
            item['damage']=int(item.get('damage',0)*(1+.1*(entry['level']-1)))
            item['upgrade_cost']=(87 if item['kind']=='weapon' else 1497)*entry['level']
            item['repair_cost']=math.ceil((100-entry['durability'])*2)
            owned.append(item)
        v['items']=owned
        v['active_weapon']=next(i for i in owned if i['id']==v['weapon'])
        v['durability']=v['active_weapon']['durability']
        v['damage']=int((8+v['active_weapon']['damage'])*v['training'])
        v['catalog']=list(CATALOG.values())
        v['shop_catalog']=list(SHOP.values())
        v['shop_owned']={str(i.get('source_id')):i['id'] for i in owned if i.get('source_id')}
        # Existing saves keep their original internal IDs.
        for legacy,real in {1:8,3:90,4:110,5:102,6:113,7:106,9:88,10:36}.items():
            if str(legacy) in v['inventory']:v['shop_owned'].setdefault(str(real),legacy)
        v['protection']=v['hp']
        return v

    def command(self,action,data=None,commit=True):
        data=data or {}
        with self.lock:
            s=deepcopy(self.state);out={};message=''
            def number(key,default=0):
                try: n=float(data.get(key,default))
                except (ValueError,TypeError): raise RuleError('Ungültiger Zahlenwert.')
                if not math.isfinite(n): raise RuleError('Ungültiger Zahlenwert.')
                return n
            def spend(amount,currency='silver'):
                if amount<0 or s[currency]<amount: raise RuleError('Nicht genügend '+('Silber.' if currency=='silver' else 'Gold.'))
                s[currency]-=amount
            def owned():
                key=str(int(number('item_id',number('inventory_id',s['weapon']))))
                if key not in s['inventory']: raise RuleError('Dieser Gegenstand gehört dir nicht.')
                return key,s['inventory'][key],CATALOG[key]
            def once(key,seconds):
                now=time.time()
                if now-s['events'].get(key,0)<seconds:return False
                s['events'][key]=now;return True
            try:
                if action=='shop_buy':
                    key=str(int(number('item_id')))
                    if key not in SHOP or SHOP[key]['kind']=='character':raise RuleError('Unbekannter Händlergegenstand.')
                    item=SHOP[key];qty=int(number('quantity',number('amount',1)))
                    if qty<1 or qty>10000 or qty!=number('quantity',number('amount',1)):raise RuleError('Ungültige Kaufmenge.')
                    if item.get('disabled'):raise RuleError('Dieser Gegenstand ist deaktiviert.')
                    if item['kind'] in ('weapon','armor'):
                        if qty!=1:raise RuleError('Ausrüstung wird einzeln gekauft.')
                        if key in self.view(s)['shop_owned']:raise RuleError('Du besitzt diesen Gegenstand bereits.')
                        spend(item.get('shop_price',item['price']),item['currency'])
                        internal=str(10000+int(key));s['inventory'][internal]=dict(level=1,durability=100)
                        if item['kind']=='weapon':s['weapon']=int(internal)
                    else:
                        spend(item.get('shop_price',item['price'])*qty,item['currency'])
                        s['shop_stock'][key]=s['shop_stock'].get(key,0)+qty
                        if key=='48':s['heal']=s['shop_stock'][key]
                    message=item['name']+' gekauft.'
                elif action=='shop_character':
                    char=CHAR_IDS.get(int(number('char_id')))
                    if not char:raise RuleError('Unbekannter Gladiator.')
                    if char in s['characters']:raise RuleError('Du besitzt diesen Gladiator bereits.')
                    spend(250000);s['characters'].append(char);message=CHARACTERS[char][0]+' gekauft.'
                elif action=='belt_assign':
                    slot=int(number('slot'));key=str(int(number('item_id')))
                    if not 0<=slot<=9:raise RuleError('Ungültiger Gürtelslot.')
                    if key not in SHOP or SHOP[key]['kind']!='consumable':raise RuleError('Nur Items können in den Gürtel gelegt werden.')
                    if slot and s['shop_stock'].get(key,0)<1:raise RuleError('Dieser Gegenstand ist nicht im Depot.')
                    for index,entry in enumerate(s['belt']):
                        if entry and str(entry['item_id'])==key:s['belt'][index]=None
                    if slot:s['belt'][slot-1]=dict(item_id=int(key),quantity=min(9,s['shop_stock'][key]))
                    message='Item-Leiste gespeichert.'
                elif action=='exchange_gold_silver':
                    amount=round(number('gold_amount'),2)
                    if amount<=0 or abs(amount-number('gold_amount'))>1e-8:raise RuleError('Gib eine positive Goldmenge mit höchstens zwei Nachkommastellen ein.')
                    spend(amount,'gold');s['silver']+=amount*10;message=str(amount)+' Gold gegen '+str(amount*10)+' Silber getauscht.'
                elif action=='redeem_gift_code':
                    codes_path=self.path.parent/'vouchers.json'
                    codes=json.loads(codes_path.read_text(encoding='utf-8')) if codes_path.is_file() else {}
                    code=str(data.get('gift_code','')).strip()
                    if code not in codes or code in s.get('used_vouchers',[]):raise RuleError('Dieser Gutschein ist ungültig oder wurde bereits eingelöst.')
                    reward=codes[code]
                    for currency in ('gold','silver'):s[currency]+=max(0,float(reward.get(currency,0)))
                    s.setdefault('used_vouchers',[]).append(code);message='Gutschein eingelöst.'
                elif action=='update_text':
                    text=str(data.get('profile_text',''))
                    if len(text)>5000:raise RuleError('Der Profiltext darf höchstens 5.000 Zeichen haben.')
                    s['profile_text']=text;message='Profiltext gespeichert.'
                elif action=='create_clan':
                    if s['clan']:raise RuleError('Du bist bereits in einem Clan.')
                    name=str(data.get('clan_name','')).strip();tag=str(data.get('clan_tag','')).strip()
                    if not 3<=len(name)<=40 or not 1<=len(tag)<=8:raise RuleError('Bitte Clanname (3–40 Zeichen) und Kürzel (1–8 Zeichen) angeben.')
                    spend(200000);s['clan']=dict(name=name,tag=tag,web=str(data.get('clan_web',''))[:300],text=str(data.get('clan_text',''))[:5000],members=[s['name']],posts=[]);message='Clan gegründet.'
                elif action=='post_pin':
                    if not s['clan']:raise RuleError('Du bist in keinem Clan.')
                    text=str(data.get('pin_text','')).strip()
                    if not text or len(text)>1000:raise RuleError('Bitte einen Text mit 1–1.000 Zeichen eingeben.')
                    s['clan']['posts'].append(dict(name=s['name'],text=text,at=time.time()));message='Eintrag gespeichert.'
                elif action=='leave_clan':
                    if not s['clan']:raise RuleError('Du bist in keinem Clan.')
                    s['clan']=None;message='Clan verlassen.'
                elif action=='equip_character':
                    char=str(data.get('character',''))
                    if char not in s['characters']:raise RuleError('Dieser Gladiator gehört dir noch nicht.')
                    s['character']=char;message=CHARACTERS[char][0]+' ausgewählt.'
                elif action=='train_original':
                    tier=int(number('tier'))
                    if tier!=s['training']+1 or tier>3:raise RuleError('Diese Ausbildungsstufe ist nicht verfügbar.')
                    spend(60000 if tier==2 else 320000,'gold');s['training']=tier;s['hp']=self.view(s)['max_hp'];message='Ausbildung abgeschlossen.'
                elif action=='buy_alloy':
                    kind=str(data.get('alloy_type',''));qty=int(number('amount',1))
                    if kind not in ('tin','poison','fire') or not 1<=qty<=10000:raise RuleError('Ungültige Legierung oder Menge.')
                    price,currency={'tin':(600,'silver'),'poison':(275,'gold'),'fire':(525,'gold')}[kind]
                    spend(price*qty,currency);s[kind]+=qty;message='Legierung gekauft.'
                elif action=='buy_ability':
                    qty=int(number('amount',1))
                    if not 1<=qty<=10000:raise RuleError('Ungültige Menge.')
                    spend(qty*500,'gold');s['ability_depot']+=qty;message='Spezialfähigkeit gekauft.'
                elif action in ('repair_all_weapons','repair_all_armor'):
                    kind='weapon' if action=='repair_all_weapons' else 'armor'
                    entries=[entry for key,entry in s['inventory'].items() if CATALOG[key]['kind']==kind]
                    cost=sum(math.ceil((100-i['durability'])*2) for i in entries)
                    spend(cost)
                    for item in entries:item['durability']=100
                    message='Ausrüstung repariert.'
                elif action=='merc_start':
                    from mercenary import quote
                    if s['merc_contract']:raise RuleError('Dein Söldner hat bereits einen laufenden Auftrag.')
                    hours=number('duration_hours');arena_id=int(number('arena_id'));kind=str(data.get('contract_type','crates'));currency=str(data.get('crate_loot_type','silver'))
                    if not 1<=hours<=72 or hours*2!=int(hours*2):raise RuleError('Die Einsatzdauer muss 1–72 Stunden in halben Stunden betragen.')
                    if kind not in ('crates','sp') or currency not in ('gold','silver'):raise RuleError('Unbekannter Söldnerauftrag.')
                    week=time.strftime('%G-%V')
                    if s.get('merc_week')!=week:s['merc_week']=week;s['merc_hours']=0
                    if s.get('merc_hours',0)+hours>72:raise RuleError('Die 72 Wochenstunden sind ausgeschöpft.')
                    try:reward=quote(s,hours,arena_id,kind,currency,str(data.get('sp_loot_focus','')),data.get('sp_reward_enabled','1') in ('1',1,True))
                    except ValueError as error:raise RuleError(str(error))
                    s['merc_hours']=s.get('merc_hours',0)+hours
                    s['merc_contract']=dict(start=time.time(),end=time.time()+hours*3600,hours=hours,arena_id=arena_id,kind=kind,currency=currency,reward=reward)
                    message='Söldner für '+str(hours)+' Stunden entsandt.'
                elif action=='merc_train':
                    from mercenary import training_cost
                    current=s['merc_training'];target=int(number('train_target_level',0)) or current+int(number('train_steps',1))
                    if not current<target<=100:raise RuleError('Wähle eine Trainingsstufe zwischen '+str(current+1)+' und 100.')
                    cost=training_cost(current,target)
                    for currency,amount in cost.items():spend(amount,currency)
                    s['merc_training']=target;message='Söldner-Training auf Stufe '+str(target)+' verbessert.'
                elif action=='merc_collect':
                    contract=s['merc_contract']
                    if not contract or time.time()<contract['end']:raise RuleError('Der Söldner ist noch nicht zurück.')
                    for currency in ('silver','gold','sp'):s[currency]+=contract['reward'][currency]
                    s['merc_history'].insert(0,contract);s['merc_history']=s['merc_history'][:30];s['merc_contract']=None
                    message='Söldnerbeute abgeholt.'
                elif action=='merc_sync':pass
                elif action=='mission_start':
                    definitions={1:('Der Anfang',3,0,5,500,0),2:('Der erste Feind Kontakt',5,3,8,1200,50),3:('Zeit der Klingen',5,10,15,3000,150),4:('Test',0,100,1000,111,111)}
                    identifier=int(number('mission_id'))
                    if identifier not in definitions:raise RuleError('Unbekannte Mission.')
                    name,crates,kills,minutes,silver,gold=definitions[identifier]
                    s['mission']=dict(id=identifier,name=name,crates=crates,kills=kills,expires=time.time()+minutes*60,start_crates=s['crates'],start_kills=s['kills'],silver=silver,gold=gold,claimed=False)
                    message='Mission gestartet: '+name
                elif action=='mission_claim':
                    mission=s['mission']
                    if not mission or mission['claimed']:raise RuleError('Es gibt keine offene Missionsbelohnung.')
                    if time.time()>mission['expires']:raise RuleError('Das Zeitlimit ist abgelaufen.')
                    if s['crates']-mission['start_crates']<mission['crates'] or s['kills']-mission['start_kills']<mission['kills']:raise RuleError('Die Missionsziele sind noch nicht erfüllt.')
                    s['silver']+=mission['silver'];s['gold']+=mission['gold'];mission['claimed']=True;message='Missionsbelohnung erhalten.'
                elif action=='local_message':
                    receiver=str(data.get('receiver','')).strip();subject=str(data.get('subject','')).strip();text=str(data.get('message','')).strip()
                    if receiver.lower()!=s['name'].lower():raise RuleError('In dieser lokalen Fassung ist nur dein eigener Gladiator als Empfänger vorhanden.')
                    if not subject or not text or len(subject)>200 or len(text)>5000:raise RuleError('Bitte Betreff (max. 200 Zeichen) und Nachricht (max. 5.000 Zeichen) angeben.')
                    s['local_messages'].insert(0,dict(sender=s['name'],receiver=receiver,subject=subject,text=text,at=time.time()))
                    message='Lokale Nachricht gespeichert.'
                elif action=='change_avatar_char':
                    char=str(data.get('character',s['character']))
                    if char not in s['characters']:raise RuleError('Dieser Gladiator gehört dir nicht.')
                    s['avatar_character']=char;message='Profilbild geändert.'
                elif action=='change_username':
                    name=str(data.get('new_username','')).strip()
                    if not 1<=len(name)<=24:raise RuleError('Der Name muss 1 bis 24 Zeichen haben.')
                    spend(350000,'gold');s['name']=name;message='Name geändert.'
                elif action=='change_title':
                    s['title_id']=str(data.get('title_id',''))[:40];message='Titel gespeichert.'
                elif action=='buy':
                    key=str(int(number('item_id')))
                    if key not in CATALOG:raise RuleError('Unbekannter Gegenstand.')
                    item=CATALOG[key];qty=int(number('quantity',1))
                    if qty<1 or qty>99:raise RuleError('Wähle eine Anzahl zwischen 1 und 99.')
                    if item['kind'] in ('weapon','armor'):
                        if qty!=1 or key in s['inventory']:raise RuleError('Du besitzt diesen Gegenstand bereits.')
                        spend(item['price']);s['inventory'][key]=dict(level=1,durability=100)
                    else:spend(item['price']*qty);s[item['kind']]+=qty
                    message=item['name']+' gekauft.'
                elif action in ('equip','switch_weapon'):
                    key,item,cat=owned()
                    if cat['kind']!='weapon':raise RuleError('Wähle eine Waffe.')
                    s['weapon']=int(key);message=cat['name']+' angelegt.'
                elif action=='sell':
                    key,item,cat=owned()
                    if int(key)==s['weapon'] or key=='10':raise RuleError('Angelegte Ausrüstung kann nicht verkauft werden.')
                    s['silver']+=cat['price']//2;del s['inventory'][key];message=cat['name']+' verkauft.'
                elif action=='upgrade':
                    key,item,cat=owned()
                    if item['level']>=10:raise RuleError('Maximale Ausbaustufe erreicht.')
                    spend((87 if cat['kind']=='weapon' else 1497)*item['level']);item['level']+=1
                    message=cat['name']+' auf Stufe '+str(item['level'])+' verbessert.'
                elif action in ('repair','local_repair'):
                    if action=='repair':entries=[owned()[1]]
                    else:entries=list(s['inventory'].values())
                    cost=sum(math.ceil((100-i['durability'])*2) for i in entries)
                    spend(cost)
                    for i in entries:i['durability']=100
                    message='Ausrüstung für '+str(cost)+' Silber repariert.'
                elif action=='heal':
                    maximum=self.view(s)['max_hp'];cost=math.ceil((maximum-s['hp'])/100)
                    spend(cost);s['hp']=maximum;message='Für '+str(cost)+' Silber vollständig geheilt.'
                elif action=='use_item' and any(key.endswith('_cancel') and value for key,value in data.items()):
                    out.update(consumed=False)
                elif action=='use_item' and number('inventory_id',0)>=20000:
                    identifier=int(number('inventory_id'))-20000;key=str(identifier);slot=int(number('belt_slot'))
                    if not 1<=slot<=9:raise RuleError('Ungültiger Gürtelslot.')
                    entry=s['belt'][slot-1];item=SHOP.get(key)
                    if not entry or entry['item_id']!=identifier or entry['quantity']<1 or s['shop_stock'].get(key,0)<1:raise RuleError('Dieses Item liegt nicht im Gürtel.')
                    if not item or item.get('disabled'):raise RuleError('Dieses Item ist nicht verfügbar.')
                    effects={48:'heal',79:'heal',83:'heal',52:'repair_weapon',84:'repair_weapon',85:'repair_weapon',54:'throw_fire',55:'activate_3wurf',56:'activate_companion_lion',57:'activate_companion_bear',58:'transform',59:'apply_net_select',86:'apply_sleep_select',138:'apply_sleep_select',87:'apply_blend_select',157:'apply_dust_select',142:'apply_kleopatra_select',143:'apply_kleopatra_select',141:'magnus_whip',125:'range_boost',126:'range_boost',161:'apply_shrink_select'}
                    effect=effects.get(identifier)
                    if not effect:raise RuleError('Für dieses Item fehlen noch lokale Effektparameter.')
                    select=effect.startswith('apply_');target=False
                    for target_kind in ('net','sleep','blend','dust','kleopatra','shrink'):
                        for target_type in ('enemy','user'):
                            field=f'{target_kind}_target_{target_type}_id'
                            if data.get(field):target=True;out[field]=int(number(field));effect=target_kind+'_applied'
                    if select and not target:
                        out.update(effect=effect,consumed=False,item_name=item['name'],duration_sec=15,net_duration_sec=15,sleep_duration_sec=8,companion_duration_sec=30)
                    else:
                        if not once('item:'+key,1):raise RuleError('Dieses Item wurde gerade erst verwendet.')
                        if effect=='heal':
                            maximum=self.view(s)['max_hp'];current=max(0,min(maximum,number('current_protection',s['hp'])))
                            if current>=maximum:raise RuleError('Deine Schutzpunkte sind bereits voll.')
                            s['hp']=min(maximum,current+maximum*{48:.35,79:.5,83:1}[identifier]);out.update(amount=s['hp']-current,new_protection=s['hp'])
                        elif effect=='repair_weapon':
                            weapon=s['inventory'][str(s['weapon'])];previous=weapon['durability']
                            if previous>=100:raise RuleError('Deine Waffe ist bereits vollständig repariert.')
                            weapon['durability']=min(100,previous+{52:35,84:50,85:100}[identifier]);out.update(amount=weapon['durability']-previous,new_durability=weapon['durability'])
                        s['shop_stock'][key]-=1;entry['quantity']-=1;remaining=entry['quantity']
                        if not remaining:s['belt'][slot-1]=None
                        if identifier==48:s['heal']=s['shop_stock'][key]
                        out.update(effect=effect,consumed=True,slot_remaining=remaining,item_name=item['name'],duration_sec=60 if effect=='transform' else 15,net_duration_sec=15,sleep_duration_sec=3 if identifier==138 else 8,companion_duration_sec=30,charges_remaining=10,range_bonus_m=3 if identifier==125 else 6,throws_remaining=1 if identifier==125 else 10)
                    message=item['name']+' verwendet.' if out.get('consumed') else 'Ziel auswählen.'
                elif action in ('use_item','heal_potion'):
                    if s['heal']<1:raise RuleError('Keine Heiltränke vorhanden.')
                    maximum=self.view(s)['max_hp']
                    if s['hp']>=maximum:raise RuleError('Deine Schutzpunkte sind bereits voll.')
                    s['heal']-=1;s['shop_stock']['48']=s['heal'];s['hp']=min(maximum,s['hp']+maximum*.35);message='Heiltrank verwendet.'
                elif action in ('deposit','withdraw'):
                    amount=int(number('amount'))
                    if amount<=0 or amount!=number('amount'):raise RuleError('Gib einen positiven ganzen Betrag ein.')
                    source,target=('silver','bank') if action=='deposit' else ('bank','silver')
                    if s[source]<amount:raise RuleError('Nicht genügend Guthaben.')
                    s[source]-=amount;s[target]+=amount;message='Betrag '+('eingezahlt.' if action=='deposit' else 'abgehoben.')
                elif action=='train':
                    tier=int(number('tier'))
                    if tier!=s['training']+1 or tier>3:raise RuleError('Diese Ausbildungsstufe ist nicht verfügbar.')
                    spend(5000*(tier-1));s['training']=tier;s['hp']=self.view(s)['max_hp'];message='Ausbildung abgeschlossen.'
                elif action=='character':
                    char=str(data.get('character',''))
                    if char not in CHARACTERS:raise RuleError('Unbekannter Gladiator.')
                    s['character']=char;message=CHARACTERS[char][0]+' ausgewählt.'
                elif action=='claim':
                    key=str(data.get('mission',''))
                    if key not in MISSIONS:raise RuleError('Unbekannter Auftrag.')
                    title,goal,reward=MISSIONS[key]
                    if key in s['claims']:raise RuleError('Diese Belohnung wurde bereits abgeholt.')
                    if s[key]<goal:raise RuleError('Der Auftrag ist noch nicht abgeschlossen.')
                    s['claims'].append(key);s['silver']+=reward;message=str(reward)+' Silber erhalten.'
                elif action=='daily':
                    day=time.strftime('%Y-%m-%d')
                    if s['daily']==day:raise RuleError('Die heutige Belohnung wurde bereits abgeholt.')
                    s['daily']=day;s['silver']+=250;message='Tagesbelohnung: 250 Silber.'
                elif action=='hire':
                    if s['mercenary_until']>time.time():raise RuleError('Dein Söldner ist noch im Einsatz.')
                    spend(300);s['mercenary_until']=time.time()+300;message='Söldner entsandt. Er kehrt in fünf Minuten zurück.'
                elif action=='collect_mercenary':
                    if not s['mercenary_until'] or time.time()<s['mercenary_until']:raise RuleError('Dein Söldner ist noch nicht zurück.')
                    s['mercenary_until']=0;s['silver']+=450;message='Söldnerlohn: 450 Silber.'
                elif action=='settings':
                    name=str(data.get('name',s['name'])).strip()
                    if not 1<=len(name)<=24:raise RuleError('Der Name muss 1 bis 24 Zeichen lang sein.')
                    s['name']=name;s['settings']={'sound':data.get('sound') in ('on',True,'1'),'graphics':max(1,min(3,int(number('graphics',3))))};message='Einstellungen gespeichert.'
                elif action=='enter':
                    if s['hp']<=0:raise RuleError('Heile deinen Gladiator vor dem Kampf.')
                    if self.view(s)['durability']<=0:raise RuleError('Repariere deine Waffe vor dem Kampf.')
                    league=str(data.get('league','training'))
                    if league not in ('training','catacombs'):raise RuleError('Unbekannte Arena.')
                    if data.get('map_id') is not None:
                        from maps import MapStore
                        identifier=int(number('map_id'))
                        try:MapStore().read(identifier,bool(data.get('edited')))
                        except ValueError as error:raise RuleError(str(error))
                        s['map_id']=identifier;s['map_edited']=bool(data.get('edited'))
                    s['league']=league;s['session_id']=uuid.uuid4().hex;s['sessions']+=1;s['skill_uses']=3;s['skill_until']=0
                    message='Arena betreten.'
                elif action=='arena_switch_bundle':
                    from maps import MapStore
                    identifier=int(number('current_arena_id'))
                    edited=str(data.get('local_map_edited',s.get('map_edited',False))).lower() in ('true','1')
                    try:MapStore().read(identifier,edited)
                    except ValueError as error:raise RuleError(str(error))
                    s['map_id']=identifier;s['map_edited']=edited
                    s['hp']=max(0,min(self.view(s)['max_hp'],number('current_protection',s['hp'])))
                    s['session_id']=uuid.uuid4().hex
                elif action in ('mark_arena_entered','get_skill_state','arena_join_bundle','current_sp','arena_dust_counts','alloy_status','drachentoeter_status','milestone_gold_rain_status','must_return_lager','pet_arena_presence','update_arena_position','disconnect_linger_save','mark_arena_exit_intent','finish_arena_session','log_ctrl_w'):
                    pass
                elif action in ('save_protection','save'):
                    s['hp']=max(0,min(self.view(s)['max_hp'],number('current_protection',s['hp'])))
                elif action=='player_died':
                    if once('death',10):s['deaths']+=1
                    s['hp']=0
                elif action=='weapon_decay':
                    s['inventory'][str(s['weapon'])]['durability']=max(0,self.view(s)['durability']-.25)
                elif action=='armor_decay':
                    s['inventory']['10']['durability']=max(0,s['inventory']['10']['durability']-.1)
                elif action in ('kill_enemy','crate_destroyed','loot_crate'):
                    id=int(number('enemy_id',number('db_id',0)))
                    original_object=None
                    if s.get('map_id'):
                        from maps import MapStore
                        world=MapStore().read(s['map_id'],s.get('map_edited',False))
                        original_object=next((o for o in world.get('enemies' if action=='kill_enemy' else 'crates',[]) if str(o['id'])==str(id)),None)
                        valid=original_object is not None
                    else:valid=100<=id<=104 if action=='kill_enemy' else 1<=id<=12
                    if not valid:raise RuleError('Unbekanntes Arenaobjekt.')
                    key=s['session_id']+':'+action+':'+str(id)
                    fresh=once(key,25 if action!='kill_enemy' else 30)
                    if action=='crate_destroyed':
                        if fresh:s['crates']+=1
                        out.update(type='silver',amount=24,drop_type='silver',silver_reward=24,drop_amount=24)
                    else:
                        reward=60 if action=='kill_enemy' else 24;sp=1.2 if action=='kill_enemy' else .1
                        if original_object and action=='kill_enemy':
                            reward=float(original_object.get('silver_reward',0) or 0)
                            sp=float(original_object.get('sp_reward',0) or 0)
                        if fresh:
                            s['silver']+=reward;s['sp']=round(s['sp']+sp,2)
                            if action=='kill_enemy':s['kills']+=1
                        out.update(type='silver',amount=(sp if action=='kill_enemy' else reward) if fresh else 0,sp=sp if fresh else 0,
                            sp_gain=sp if fresh else 0,reward_sp=sp if fresh else 0,reward_silver=reward if fresh else 0,
                            duplicate_loot_ignored=not fresh,duplicate_kill_ignored=not fresh,db_id=id)
                elif action=='skill_try_use':
                    if s['skill_until']>time.time():raise RuleError('Die Spezialfähigkeit lädt noch auf.')
                    if s['skill_uses']<=0:raise RuleError('Keine Anwendungen in dieser Arena übrig.')
                    s['skill_uses']-=1;s['skill_until']=time.time()+120
                    out.update(duration=60,allowed=True)
                elif action=='use_alloy':
                    kind=str(data.get('type',data.get('alloy_type','tin')))
                    if kind not in ('tin','fire','poison'):raise RuleError('Unbekannte Legierung.')
                    if s[kind]<1:raise RuleError('Kein Legierungsstaub vorhanden.')
                    s[kind]-=1;s['alloy']={'type':kind,'hits_left':12};out.update(type=kind,hits=12,hits_left=12,damage_mult=2 if kind=='tin' else 4)
                elif action=='alloy_hit_batch':
                    s['alloy']['hits_left']=max(0,s['alloy']['hits_left']-max(1,int(number('hits',1))))
                elif action=='set_alloy_state':
                    s['alloy']['hits_left']=max(0,min(s['alloy']['hits_left'],int(number('hits_left',0))))
                else:
                    raise RuleError('Diese Aktion ist in der lokalen Fassung nicht verfügbar: '+str(action))
                if message:
                    s['journal'].insert(0,dict(at=time.time(),text=message));s['journal']=s['journal'][:80]
                s['revision']+=1
                if len(s['events'])>200:s['events']={k:v for k,v in s['events'].items() if time.time()-v<300}
                if commit:self._save(s);self.state=s
                v=self.view(s);weapon=v['active_weapon']
                common=dict(success=True,ok=True,error=False,message=message,
                    player_silver=s['silver'],player_gold=s['gold'],current_sp=s['sp'],new_sp=s['sp'],total_sp=s['sp'],new_level=v['level'],
                    player_hp=s['hp'],player_max_hp=v['max_hp'],current_protection=s['hp'],max_protection=v['max_hp'],
                    weapon_durability=weapon['durability'],durability=weapon['durability'],weapon_slot=s['weapon'],active_weapon_slot=s['weapon'],
                    weapon_name=weapon['name'],weapon_damage=weapon['damage'],active_weapon_damage=weapon['damage'],weapon_level=weapon['level'],weapon_model=weapon['model'],
                    tin=s['tin'],fire=s['fire'],poison=s['poison'],dust_counts={'tin':s['tin'],'fire':s['fire'],'poison':s['poison']},
                    dust_inventory={'tin':s['tin'],'fire':s['fire'],'poison':s['poison']},alloy_hits_left=s['alloy']['hits_left'],alloy_type=s['alloy']['type'],
                    active_skill=v['active_skill'],skill_uses=s['skill_uses'],uses_left=s['skill_uses'],arena_uses_remaining=s['skill_uses'],uses_remaining_effective=s['skill_uses'],
                    skill_cooldown_remaining=max(0,math.ceil(s['skill_until']-time.time())),must_return_lager=False,
                    inventory=v['items'],items=v['items'],players=[],messages=[],remaining_sec=0,remaining_seconds=0,cooldown_remaining=0)
                common.update(out);return common
            except RuleError as e:
                return dict(success=False,ok=False,error=True,message=str(e))
