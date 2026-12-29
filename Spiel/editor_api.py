"""Translate the captured 3D editor's format to isolated local map copies."""
from copy import deepcopy
from pathlib import Path
import json,base64,uuid

def load_editor(store,identifier=156):
    data=store.read(identifier,True);objects=[]
    for tree in data.get('trees',[]):
        obj=dict(id=tree['id'],x=tree['pos_x'],z=tree['pos_z'],scale=tree.get('scale',1),rotation=tree.get('rotation',0))
        path=tree.get('model_path','')
        if tree.get('obj_type')=='png' or Path(path).suffix.lower() in ('.png','.jpg','.svg','.gif'):
            obj.update(type='png',img=path,y=tree.get('pos_y',0),upright=tree.get('upright',0),blocks_walk=tree.get('blocks_walk',0))
            if 'walk_mask' in tree:obj['walk_mask']=tree['walk_mask']
        else:obj['file']=Path(path).name
        objects.append(obj)
    data['objects_data']=json.dumps(objects,ensure_ascii=False)
    data['enemy_templates']=data.get('enemies',[])
    return dict(success=True,arena=data,published_arena_id=0,local=True)

def save_editor(store,body):
    identifier=int(body.get('arena_id',156));data=store.read(identifier,True)
    if 'name' in body:data['arena_name']=body['name']
    if 'texture' in body:data['floor_texture']=body['texture']
    for field in ('floor_relief','tilemap','weather_effect','bounds','safe_zone_bounds','safe_zone_limit','player_spawn_lines','fire_zones','poison_zones','ice_zones','snow_zones','bird_perches','skill_pickups'):
        if field in body and body[field] is not None:
            value=body[field]
            # Missing controls in the captured player editor must not erase the
            # original world's bounds when the 3D editor saves decorations.
            if field in ('bounds','safe_zone_bounds'):
                def merge(existing,new):
                    result=deepcopy(existing)
                    for k,v in new.items():
                        if isinstance(v,dict):result[k]=merge(result.get(k,{}),v)
                        elif v is not None:result[k]=v
                    return result
                value=merge(data.get(field,{}),value)
            data[field]=value
    if 'objects' in body:
        previous={str(item['id']):item for item in data.get('trees',[])};trees=[]
        for obj in body['objects']:
            identifier_object=str(obj.get('id') or 'local-'+uuid.uuid4().hex)
            item=deepcopy(previous.get(identifier_object,{}))
            item.update(id=identifier_object,pos_x=obj.get('x',0),pos_z=obj.get('z',0),scale=obj.get('scale',1),rotation=obj.get('rotation',0))
            if obj.get('type') in ('png','hole'):
                item.update(model_path=obj.get('img',''),obj_type='png',pos_y=obj.get('y',0),upright=obj.get('upright',0),blocks_walk=obj.get('blocks_walk',0))
                if 'walk_mask' in obj:item['walk_mask']=obj['walk_mask']
            else:item['model_path']=obj.get('file','')
            trees.append(item)
        data['trees']=trees
    for group in ('enemies','crates'):
        if group not in body:continue
        previous={str(item['id']):item for item in data.get(group,[])}
        next_id=max([int(k) for k in previous if k.isdigit()]+[0])+1;items=[]
        for value in body[group]:
            item=deepcopy(previous.get(str(value.get('id')),{}));item.update(value)
            if item.get('id') is None:item['id']=next_id;next_id+=1
            items.append(item)
        data[group]=items
    for key in ('path','water','walk_block'):
        field=key+'_overlay';encoded=body.get(field+'_data')
        if body.get('clear_'+field):data[field]=None
        elif isinstance(encoded,str):
            prefix='data:image/png;base64,'
            if not encoded.startswith(prefix):raise ValueError('Die Overlaydaten müssen PNG-Bilder sein.')
            image=base64.b64decode(encoded[len(prefix):],validate=True)
            if not image.startswith(b'\x89PNG\r\n\x1a\n') or len(image)>12000000:raise ValueError('Ungültiges oder zu großes Overlay.')
            relative=f'map-copies/overlays/{identifier}-{key}-{uuid.uuid4().hex[:12]}.png'
            target=store.copies/'overlays'/Path(relative).name;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(image)
            data[field]=relative
    store.save(identifier,data)
    return dict(success=True,arena_id=identifier,published=True,local=True,message='Eigene Kartenkopie gespeichert. Das Original bleibt erhalten.')
