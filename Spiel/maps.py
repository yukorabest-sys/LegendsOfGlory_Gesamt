"""Read captured maps; save user changes separately from the captured originals."""
from pathlib import Path
from copy import deepcopy
import json
import math
import threading

HERE=Path(__file__).resolve().parent

class MapStore:
    def __init__(self,root=HERE):
        self.root=Path(root);self.originals=self.root/'captured/maps'
        self.copies=self.root/'map_copies';self.lock=threading.RLock()

    def ids(self):
        return sorted(int(p.stem) for p in self.originals.glob('*.json') if p.stem.isdigit())

    def read(self,identifier=156,edited=False):
        identifier=int(identifier)
        if identifier not in self.ids():raise ValueError('Diese Karte wurde noch nicht gesichert.')
        path=self.originals/f'{identifier}.json'
        if edited and (self.copies/path.name).is_file():path=self.copies/path.name
        with self.lock:return json.loads(path.read_text(encoding='utf-8'))

    def listing(self):
        result=[]
        for identifier in self.ids():
            data=self.read(identifier)
            result.append(dict(id=identifier,name=data['arena_name'],
                enemies=len(data.get('enemies',[])),crates=len(data.get('crates',[])),
                objects=len(data.get('trees',[])),has_copy=(self.copies/f'{identifier}.json').is_file(),
                floor_texture=data.get('floor_texture')))
        return result

    def arena_list(self):
        captured=json.loads((self.root/'captured/arena-list.json').read_text(encoding='utf-8'))
        available=set(self.ids())
        return dict(league_id=captured['league_id'],arenas=[dict(row,player_count=0)
            for row in captured['arenas'] if row['id'] in available])

    def save(self,identifier,data):
        identifier=int(identifier)
        if identifier not in self.ids():raise ValueError('Unbekannte Ausgangskarte.')
        if not isinstance(data,dict) or data.get('arena_id')!=identifier:raise ValueError('Die Karten-ID passt nicht zur Ausgangskarte.')
        if not isinstance(data.get('arena_name'),str) or not 1<=len(data['arena_name'])<=120:raise ValueError('Bitte einen Kartennamen mit 1–120 Zeichen angeben.')
        def validate(value):
            if isinstance(value,float) and not math.isfinite(value):raise ValueError('Kartenwerte müssen endliche Zahlen sein.')
            if isinstance(value,dict):
                for key,v in value.items():
                    if key in ('model_path','floor_texture','path_overlay','water_overlay','walk_block_overlay','crate_model') and isinstance(v,str):
                        if '..' in v or v.startswith(('/','\\')) or ':' in v:raise ValueError('Nur lokale Assetpfade sind erlaubt.')
                    validate(v)
            elif isinstance(value,list):
                for v in value:validate(v)
        validate(data)
        for kind in ('trees','enemies','crates'):
            items=data.get(kind,[])
            if not isinstance(items,list) or len(items)>2000:raise ValueError('Ungültige Objektliste: '+kind)
            ids=[]
            for item in items:
                if not isinstance(item,dict):raise ValueError('Ungültiges Kartenobjekt.')
                ids.append(str(item.get('id')))
                for coordinate in ('pos_x','pos_z'):
                    try:n=float(item[coordinate])
                    except (ValueError,TypeError,KeyError):raise ValueError('Jedes Objekt braucht X- und Z-Koordinaten.')
                    if not math.isfinite(n) or abs(n)>1000:raise ValueError('Koordinaten müssen zwischen −1000 und 1000 liegen.')
            if len(ids)!=len(set(ids)):raise ValueError('Objekt-IDs müssen innerhalb einer Objektart eindeutig sein.')
        clean=deepcopy(data);clean.update(success=True,error=False,source='LOCAL_EDIT')
        raw=json.dumps(clean,ensure_ascii=False,indent=2,allow_nan=False)
        if len(raw.encode('utf-8'))>2000000:raise ValueError('Die Karte ist zu groß.')
        with self.lock:
            self.copies.mkdir(exist_ok=True)
            target=self.copies/f'{identifier}.json';temp=target.with_suffix('.tmp')
            temp.write_text(raw+'\n',encoding='utf-8');temp.replace(target)
        return clean
