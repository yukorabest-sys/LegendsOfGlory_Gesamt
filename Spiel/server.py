"""Local restoration of the supplied client, with persistent offline gameplay."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs, unquote, urlencode
import argparse
import json
import mimetypes
import gzip,io
from prepare import prepare, sanitized_page, HERE, DEFAULT_SOURCE
from game import Game
from pages import render, TITLES
from native_pages import native_page
from original_pages import original_page
from maps import MapStore
from editor_api import load_editor,save_editor

MAPS=MapStore()

def captured_level(identifier=156,edited=False,preview=False):
    data=MAPS.read(identifier,edited)
    state=GAME.view()
    if preview:state['hp']=state['max_hp']
    data.update(char_name=state['character'],active_skill=state['active_skill'],skill_uses=state['skill_uses'],
        player_level=state['level'],level=state['level'],sp=state['sp'],next_level_sp=15.13,
        player_hp=state['hp'],player_max_hp=state['max_hp'],protection=state['hp'],max_protection=state['max_hp'],
        silver=state['silver'],gold=state['gold'],name=data['arena_name'],league_id=5)
    return data

def level_data():
    STATE = GAME.view()
    hard = STATE["league"] == "catacombs"
    # The extraction does not include get_level.php responses. This layout is a
    # local test fixture, and is explicitly not labelled an original arena map.
    crates = []
    for i, (x, z) in enumerate([(0, 5), (5, 6), (-5, 7), (10, -6), (-12, -9),
                              (12, 12), (-16, 13), (20, 1), (-22, -4), (7, -18), (0, 22), (17, -20)]):
        crates.append({'id': i + 1, 'pos_x': x, 'pos_z': z, 'hp': 2,
                       'max': 2, 'silver_reward': 24, 'gold_reward': 1,
                       'silver_chance_pct': 100, 'gold_chance_pct': 15,
                       'respawn_min_seconds': 25, 'respawn_max_seconds': 40})
    enemies = []
    for i, (x, z) in enumerate([(13, 9), (-14, 4), (9, -17), (-18, -15), (22, 21)]):
        enemies.append({'id': 100 + i, 'pos_x': x, 'pos_z': z,
                        'name': 'Löwe', 'model_path': 'assets/models/lionm/lionm_idle.glb',
                        'type': 'lion', 'enemy_level': 1 + i % 3, 'hp': 1400 if hard else 700,
                        'max': 1400 if hard else 700, 'damage': 240 if hard else 120, 'scale': 2.0,
                        'difficulty': 'yellow', 'silver_reward': 60,
                        'gold_reward': 1, 'sp_reward': 1.2,
                        'respawn_seconds': 45, 'aggro_range': 6})
    trees = []
    placements = [('assets/modele/objekte/baumgroß.glb', 0.35, -14, 13),
                  ('assets/modele/objekte/baumgroß.glb', 0.32, 18, -13),
                  ('assets/modele/objekte/baumgroß.glb', 0.38, -24, -23),
                  ('assets/modele/objekte/baumgroß.glb', 0.42, 27, 24),
                  ('assets/modele/objekte/saeule1.glb', 3.0, -9, -10),
                  ('assets/modele/objekte/saeule1.glb', 3.0, 9, -10),
                  ('assets/modele/objekte/saeule1.glb', 3.0, -9, 18),
                  ('assets/modele/objekte/saeule1.glb', 3.0, 9, 18),
                  ('assets/modele/objekte/stone_01.glb', 2.0, -7, 11),
                  ('assets/modele/objekte/stone_01.glb', 2.3, 17, -4),
                  ('assets/modele/objekte/krug.glb', 1.0, -11, -7)]
    for i, (model, scale, x, z) in enumerate(placements):
        trees.append({'id': 200 + i, 'pos_x': x, 'pos_z': z, 'model_path': model,
                      'scale': scale, 'rotation': i * 31, 'collidable': 1})
    return {'error': False, 'success': True, 'source': 'LOCAL_FIXTURE', 'arena_id': 120,
            'arena_name': 'Katakomben' if hard else 'Übungsarena', 'name': 'Katakomben' if hard else 'Übungsarena', 'league_id': 6,
            'char_name': STATE['character'], 'active_skill': STATE['active_skill'], 'skill_uses': STATE['skill_uses'],
            'player_level': STATE['level'], 'level': STATE['level'], 'sp': STATE['sp'], 'next_level_sp': 15.13,
            'player_hp': STATE['hp'], 'player_max_hp': STATE['max_hp'],
            'protection': STATE['hp'], 'max_protection': STATE['max_hp'],
            'bounds': {'minX': -75, 'maxX': 75, 'minZ': -75, 'maxZ': 75},
            'safe_zone_limit': 70, 'map_size': 150,
            'floor_texture': 'assets/textures/_thumbs/texture-pack-2-ground_textures_cobblestone.jpg' if hard else 'assets/textures/_thumbs/texture-pack-2-ground_textures_dirt.jpg',
            'floor_relief': 0, 'crates': crates, 'enemies': enemies, 'trees': trees,
            'waypoints': [], 'holes': [], 'skill_pickups': [], 'fire_zones': [],
            'poison_zones': [], 'ice_zones': [], 'snow_zones': [], 'bird_perches': [],
            'weather': 'none', 'silver': STATE['silver'], 'gold': STATE['gold']}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        if len(args)>1 and str(args[1]) not in ('200','204','302','303','304'):
            super().log_message(fmt,*args)

    def respond(self,data,kind='application/json; charset=utf-8',status=200,headers=None):
        if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False,allow_nan=False).encode('utf-8')
        self.send_response(status)
        self.send_header('Content-Type',kind)
        self.send_header('Content-Length',str(len(data)))
        self.send_header('Cache-Control','no-store' if any(k in kind for k in ('html','javascript','json')) else 'private, max-age=3600')
        self.send_header('Content-Security-Policy',"default-src 'self' data: blob:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: data:; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; worker-src 'self' blob:; form-action 'self'; frame-src 'self';")
        for key,value in (headers or {}).items():self.send_header(key,value)
        self.end_headers()
        if self.command!='HEAD':
            try:self.wfile.write(data)
            except (BrokenPipeError,ConnectionResetError,ConnectionAbortedError):pass

    def redirect(self,page='lager',message='',error=False):
        query=urlencode(dict(page=page,message=message,error='1' if error else '0'))
        self.respond(b'',status=303,headers={'Location':'/index.php?'+query})

    def do_HEAD(self):self.do_GET()

    def do_GET(self):
        parsed=urlparse(self.path);path=unquote(parsed.path)
        if path.startswith('/public/'):path=path[7:]
        query={k:v[0] for k,v in parse_qs(parsed.query).items()}
        if path=='/' or path.endswith('/index.php'):
            page=query.get('page','lager')
            if page in ('arena','loader'):
                try:
                    identifier=int(query.get('map',156));data=MAPS.read(identifier,query.get('edited')=='1')
                except (ValueError,TypeError):self.respond({'success':False,'message':'Karte nicht verfügbar.'},status=404);return
                preview=query.get('preview')=='1'
                if query.get('type')=='mission':
                    result=GAME.command('mission_start',{'mission_id':query.get('id',0)})
                    if not result['success']:self.redirect('liga',result['message'],True);return
                if not preview:
                    result=GAME.command('enter',{'map_id':identifier,'edited':query.get('edited')=='1'})
                    if not result['success']:self.redirect('lager',result['message'],True);return
                page_bytes=sanitized_page(SOURCE,'arena',GAME.view())
                settings=dict(id=identifier,name=data['arena_name'],edited=query.get('edited')=='1',preview=preview,diagnostics=query.get('diagnostics')=='1',
                    **MAPS.arena_list())
                tag=('<script>window.LocalMap='+json.dumps(settings,ensure_ascii=False).replace('<','\\u003c')+';</script>').encode('utf-8')
                page_bytes=page_bytes.replace(b'<script src="/offline.js">',tag+b'<script src="/offline.js">')
                self.respond(page_bytes,'text/html; charset=utf-8')
            elif page in TITLES:self.respond(original_page(page,GAME.view(),query) or native_page(SOURCE,page,GAME.view(),query),'text/html; charset=utf-8')
            else:self.respond(render('hilfe',GAME.view(),dict(message='Diese Seite ist nicht verfügbar.',error='1')),'text/html; charset=utf-8',404)
            return
        if path=='/save-export':
            self.respond(GAME.state,headers={'Content-Disposition':'attachment; filename="LegendsOfGlory-Spielstand.json"'})
            return
        if path=='/local-status':
            self.respond({'local':True,'project_root':str(HERE.resolve()),'state':GAME.view(),'models':len(MODELS)})
            return
        if path=='/api/local-maps':self.respond({'success':True,'maps':MAPS.listing()});return
        if path.startswith('/api/local-maps/'):
            try:
                identifier=path.split('/')[3];data=MAPS.read(identifier,query.get('version')=='copy')
                headers={'Content-Disposition':f'attachment; filename="Map-{int(identifier)}.json"'} if path.endswith('/download') else None
                self.respond(data,headers=headers)
            except (ValueError,TypeError):self.respond({'success':False,'message':'Karte nicht verfügbar.'},status=404)
            return
        if path.endswith('/get_arena_list.php'):
            data=MAPS.arena_list()
            self.respond(dict(success=True,**data));return
        if path.endswith('/editor_handler.php'):
            try:self.respond(load_editor(MAPS,int(query.get('arena_id',156))))
            except (ValueError,TypeError) as error:self.respond({'success':False,'message':str(error)},status=400)
            return
        if path.endswith('/get_level.php'):
            try:self.respond(captured_level(int(query.get('league',156)),query.get('edited')=='1',self.headers.get('X-Local-Preview')=='1'))
            except (ValueError,TypeError):self.respond({'success':False,'error':True,'message':'Diese Karte ist lokal nicht gesichert.'},status=404)
            return
        if path.endswith('.php'):
            if path.endswith('/terrain.php'):self.respond({'success':True,'enabled':False,'terrain':None,'data':None})
            elif path.endswith('/get_inventory.php'):self.respond({'success':True,'inventory':GAME.view()['items']})
            else:self.respond(GAME.command(query.get('action',''),query,commit=self.headers.get('X-Local-Preview')!='1'))
            return
        files={'/assets/js/arena_game.js':'client/arena_game.js','/assets/js/lager_char_3d_scene.js':'lager_char_3d_scene.js'}
        local={'offline.js','local.css','game.css','gamer-theme.css','gamer-theme.js','camp.js','models.json','viewer.html','viewer.js','lager_char_3d_scene.js','native.js','native.css','map-editor.html','map-editor.js','map-editor.css','original.js','original.css'}
        if path in files:file=HERE/files[path]
        elif path.startswith('/assets/vendor/draco/gltf/') and path.rsplit('/',1)[-1] in ('draco_decoder.js','draco_decoder.wasm','draco_wasm_wrapper.js'):
            file=HERE/'vendor/draco/gltf'/path.rsplit('/',1)[-1]
        elif path.lstrip('/') in local:file=HERE/path.lstrip('/')
        elif path.startswith('/captured/'):
            allowed=(HERE/'captured').resolve();file=(HERE/path.lstrip('/')).resolve()
            if not file.is_relative_to(allowed):self.respond({'error':'Invalid path'},status=403);return
        elif path.startswith('/map-copies/'):
            allowed=MAPS.copies.resolve();file=(allowed/path.removeprefix('/map-copies/')).resolve()
            if not file.is_relative_to(allowed):self.respond({'error':'Invalid path'},status=403);return
        else:
            allowed=(SOURCE/'site/public').resolve();file=(allowed/path.lstrip('/')).resolve()
            if not file.is_relative_to(allowed):self.respond({'error':'Invalid path'},status=403);return
            overlay=(HERE/'captured/overlay'/path.lstrip('/')).resolve()
            if overlay.is_relative_to((HERE/'captured/overlay').resolve()) and overlay.is_file():file=overlay
        if not file.is_file():self.respond({'error':'Datei nicht mitgeliefert','path':path},status=404);return
        kind='text/javascript; charset=utf-8' if file.suffix=='.js' else mimetypes.guess_type(file.name)[0] or 'application/octet-stream'
        self.respond(file.read_bytes(),kind)

    def do_POST(self):
        try:
            size=int(self.headers.get('Content-Length','0'));path=urlparse(self.path).path
            limit=30000000 if path.endswith('/editor_handler.php') else 2000000
            if not 0<=size<=limit:self.respond({'error':True},status=413);return
            body=self.rfile.read(size)
            if self.headers.get('X-Editor-Gzip')=='1':
                with gzip.GzipFile(fileobj=io.BytesIO(body)) as stream:body=stream.read(limit+1)
                if len(body)>limit:self.respond({'error':True},status=413);return
            raw=body.decode('utf-8')
            if 'application/json' in self.headers.get('Content-Type',''):data=json.loads(raw or '{}')
            else:data={k:v[0] for k,v in parse_qs(raw).items()}
            if not isinstance(data,dict):raise ValueError()
            if not data.get('action'):
                if data.get('merc_action'):data['action']={'start':'merc_start','train_upgrade':'merc_train','collect':'merc_collect','sync':'merc_sync'}.get(data['merc_action'],'')
                elif data.get('exchange_gold_silver'):data['action']='exchange_gold_silver'
                elif data.get('redeem_gift_code'):data['action']='redeem_gift_code'
            if path.endswith('/editor_handler.php'):
                try:
                    data.setdefault('arena_id',int(parse_qs(urlparse(self.path).query).get('arena_id',[156])[0]))
                    self.respond(save_editor(MAPS,data))
                except (ValueError,TypeError) as error:self.respond({'success':False,'message':str(error)},status=400)
                return
            if path.startswith('/api/local-maps/'):
                try:
                    saved=MAPS.save(path.split('/')[3],data)
                    self.respond({'success':True,'map':saved})
                except (ValueError,TypeError) as error:self.respond({'success':False,'message':str(error)},status=400)
                return
            out=GAME.command(data.get('action',''),data,commit=self.headers.get('X-Local-Preview')!='1')
            if path.endswith('/index.php') and 'application/json' not in self.headers.get('Content-Type',''):
                page=parse_qs(urlparse(self.path).query).get('page',[data.get('page','lager')])[0]
                self.redirect(page if page in TITLES else 'lager',out.get('message',''),not out['success'])
            elif urlparse(self.path).path=='/action':
                if out['success'] and data.get('action')=='enter':
                    self.respond(b'',status=303,headers={'Location':'/index.php?page=arena'});return
                page=data.get('return_page','lager')
                self.redirect(page if page in TITLES else 'lager',out.get('message',''),not out['success'])
            else:self.respond(out)
        except (ValueError,TypeError,OverflowError,UnicodeDecodeError):
            self.respond({'success':False,'error':True,'message':'Ungültige lokale Anfrage.'},status=400)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--port',type=int,default=8766)
    parser.add_argument('--source',type=Path,default=DEFAULT_SOURCE)
    parser.add_argument('--save',type=Path,default=HERE/'savegame.json')
    args=parser.parse_args()
    SOURCE,MODELS=prepare(args.source)
    GAME=Game(args.save)
    mimetypes.add_type('model/gltf-binary','.glb')
    server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler);server.daemon_threads=True
    print(f'Legends of Glory: http://127.0.0.1:{args.port}/index.php?page=lager',flush=True)
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()
