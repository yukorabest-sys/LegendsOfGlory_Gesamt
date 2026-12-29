"""Catalog read from the user's saved merchant pages. IDs retain their source ID."""
from pathlib import Path
import json

CATALOG=json.loads((Path(__file__).parent/'captured/catalog.json').read_text(encoding='utf-8'))
MODELS={1:'goldgladius.glb',2:'lanze.glb',111:'cornug.glb',103:'knochenbrecherg.glb',114:'blutkeuleg.glb',
        107:'falcatagold.glb',89:'lanze.glb',88:'halbmondgold.glb',112:'kampfbeilg.glb',8:'silbergladius.glb',
        9:'lanze.glb',90:'kampfbeils.glb',110:'cornu.glb',102:'knochenbrecher.glb',113:'blutkeule.glb',
        106:'falcataklinge.glb',108:'halbmondaxt.glb'}
CHAR_IDS={1:'versus',2:'magnus',3:'priscus',4:'valerias'}

def equipment():
    result={}
    for item in CATALOG.values():
        if item['kind'] not in ('weapon','armor'):continue
        data=dict(item);data['source_id']=item['id'];data['id']=10000+item['id']
        if item['kind']=='weapon':data['model']='assets/models/'+MODELS.get(item['id'],'halbmondplatin.glb')
        result[str(data['id'])]=data
    return result
