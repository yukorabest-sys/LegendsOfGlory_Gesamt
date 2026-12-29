"""Prepare a local working copy. The supplied extraction is never modified."""
from pathlib import Path
import json
import re

HERE = Path(__file__).resolve().parent
DEFAULT_SOURCE = HERE.parent / 'Originaldateien'


def prepare(source=DEFAULT_SOURCE):
    source = Path(source).resolve()
    raw = source / 'site/public/assets/js/arena_game.js'
    if not raw.is_file():
        raise FileNotFoundError(f'Arena-Client fehlt: {raw}')
    client = raw.read_text(encoding='utf-8')
    replacements = {
        'let SERVER_OBJECTS = true;': 'let SERVER_OBJECTS = false; // LOCAL: use the existing client-side PvE path',
        'const MULTIPLAYER_ENABLED = true;': 'const MULTIPLAYER_ENABLED = false; // LOCAL: no connection to the live service',
    }
    for before, after in replacements.items():
        if client.count(before) != 1:
            raise ValueError(f'Client-Version passt nicht zur lokalen Anpassung: {before}')
        client = client.replace(before, after)
    client = client.replace("action: 'arena_switch_bundle',", "action: 'arena_switch_bundle', local_map_edited: !!window.LocalMap?.edited,")
    client = client.replace("u.searchParams.set('league', String(aid));", "u.searchParams.set('league', String(aid)); if(config.localOffline){u.searchParams.set('map',String(aid));window.LocalMap.id=aid;}")
    # Only small ground thumbnails were included. Tile them at a useful texel
    # density instead of stretching 80 pixels over the entire 150 m arena.
    client = client.replace("|| /lavagestein/i.test(s);", "|| /lavagestein/i.test(s) || /texture-pack-2-ground_textures_/i.test(s);")
    client = client.replace('tex.repeat.set(10, 10);', "tex.repeat.set(/_thumbs/.test(String(url)) ? 60 : 10, /_thumbs/.test(String(url)) ? 60 : 10);")
    # Offline NPCs need their own rig and clips. The captured build explicitly
    # discarded combined files, then silently displayed an unanimated player.
    client = client.replace('async function loadEnemyGltfCandidates(paths, enemyName) {', '''async function loadEnemyGltfCandidates(paths, enemyName) {
    if (config.localOffline) {
        const path = paths.find(p => /_full\\.glb$/i.test(p))
            || String(paths[0] || '').replace(/_(idle|walk|attack|dead)\\.glb$/i, '_full.glb');
        if (path) {
            try {
                const g = await __arenaLoadGltfCached(path.replace(/^\\//, ''));
                if (g && g.scene && g.animations && g.animations.length >= 4)
                    return {paths:[path],loadedGLTFs:[g],firstGltf:g,combined:true};
            } catch (e) { console.warn('Lokales NPC-Modell:', path, e.message); }
        }
    }
''')
    client = client.replace("if (false && loadResult.combined && typeof clipsFromCombinedGltf === 'function')", "if (config.localOffline && loadResult.combined && typeof clipsFromCombinedGltf === 'function')")
    client = client.replace('if (!sourceRoot) return null;\n    let model = null;', 'if (!sourceRoot) return null;\n    if (config.localOffline) return SkeletonUtils.clone(sourceRoot);\n    let model = null;')
    client = client.replace('en.serverAuthoritative = true;', 'en.serverAuthoritative = !config.localOffline;')
    client = client.replace('SERVER_OBJECTS = true;', 'SERVER_OBJECTS = false;')
    client = client.replace('function __arenaReserveSkillUseWithGo(skillName) {', '''function __arenaReserveSkillUseWithGo(skillName) {
    if (config.localOffline) return Promise.resolve({success:true});''')
    client = client.replace('function __arenaSendCrateHit(crateDbId, dustForHit, alloyHitsBefore, spearThrow) {', '''function __arenaSendCrateHit(crateDbId, dustForHit, alloyHitsBefore, spearThrow) {
      if (config.localOffline) {
        const c = crates.find(c => String(c.db_id)===String(crateDbId));
        if (!c || !c.active) return;
        c.hp = Math.max(0,c.hp-(dustForHit==='fire' ? c.maxHp||2 : 1));
        if (!c.hp) {
          const pos=c.mesh.position.clone();
          __arenaApplyServerCrateDestroy({id:c.db_id,x:pos.x,z:pos.z,drop_type:'silver',respawn_ms:30000,drop_gen:__arenaBumpCrateDropGen(c.db_id)});
          fetch('/api/gameloop.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'crate_destroyed',db_id:c.db_id})});
          window.sessionStats.crates=(window.sessionStats.crates||0)+1;
          const label=document.getElementById('hud-crates');if(label) label.textContent=window.sessionStats.crates;
        }
        return;
      }''')
    client = client.replace('player.add(playerGroundIndicator);', 'if (!config.localOffline) player.add(playerGroundIndicator);')
    # Map preview lets the user inspect the captured world without dying or
    # changing a local save. This does not affect the normal local arena.
    client = re.sub(r'pHP = Math.max\(0, pHP - (finalDmg|dmg)\);',r'pHP = Math.max(0, pHP - (config.localMapPreview ? 0 : \1));',client)
    client = client.replace('pHP -= finalDmg;', 'pHP -= config.localMapPreview ? 0 : finalDmg;')
    # Useful read-only inspection, including animation bindings and live pose.
    client += '''\nObject.defineProperty(window, 'localArenaDiagnostics', {get: () => ({
      ready:!!player, hp:pHP, lastHit:lastDealtDamage,
      weaponDamage:activeWeaponDamage,baseDamage:STATIC_DMG_BONUS,
      target:lockedEnemy ? {name:lockedEnemy.enemyName,hp:lockedEnemy.hp,maxHp:lockedEnemy.maxHp,server:lockedEnemy.serverAuthoritative} : null,
      player:player ? {x:player.position.x,z:player.position.z} : null,
      enemies:enemies.map(e=>({id:e.db_id,name:e.enemyName,hp:e.hp,dead:e.isDead,
        model:e.model?.userData?.enemyModelPath,animation:e.currentAnim,
        clips:Object.keys(e.anims||{}),mixerTime:e.mixer?.time,
        x:e.model?.position.x,z:e.model?.position.z,
        bone:e.model?.getObjectByProperty('isBone',true)?.quaternion.toArray()}))
    })});\n'''
    client += '''
    if(config.localOffline){
      const post=(body,keepalive=false)=>fetch('/api/gameloop.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),keepalive}).then(r=>r.json());
      let hpSaved=null;
      setInterval(()=>{
        if(!player)return;
        if(!window.__localInventoryReady&&window.__localRefreshInventory){window.__localInventoryReady=true;window.__localRefreshInventory();}
        const status=document.getElementById('local-workbench');
        if(status) status.dataset.diagnostics=JSON.stringify(window.localArenaDiagnostics);
        if(window.LocalMap?.diagnostics){
          let output=document.getElementById('local-combat-check');
          if(!output){output=document.createElement('output');output.id='local-combat-check';output.style.cssText='position:fixed;top:80px;left:8px;z-index:100000;color:white;background:#111d;padding:8px;max-width:500px;pointer-events:none';document.body.appendChild(output);}
          const d=window.localArenaDiagnostics;
          output.textContent='Kampfprüfung: '+JSON.stringify({lastHit:d.lastHit,weapon:d.weaponDamage,base:d.baseDamage,target:d.target,player:d.player});
        }
        if(config.localMapPreview)return;
        if(hpSaved!==pHP){hpSaved=pHP;post({action:'save_protection',current_protection:pHP}).catch(console.error);}
        enemies.forEach(e=>{
          if(!e.isDead && e.hp>0){e.__localKillReported=false;return;}
          if(e.__localKillReported)return;
          e.__localKillReported=true;
          post({action:'kill_enemy',enemy_id:e.db_id}).then(d=>{
            if(!d.success){e.__localKillReported=false;return;}
            if(!d.duplicate_kill_ignored){onKillEnemyResponse(e.model.position.clone(),d);}
          }).catch(()=>{e.__localKillReported=false;});
        });
      },1000);
      window.addEventListener('pagehide',()=>{
        if(player&&!config.localMapPreview)post({action:'save_protection',current_protection:pHP},true).catch(()=>{});
      });
    }
    '''
    # Event textures, notifications and debug views must resolve locally as well.
    client = client.replace('https://legendsofglory.de/public/', '/')
    client = client.replace('https://legendsofglory.de/', '/')
    dest = HERE / 'client'
    dest.mkdir(exist_ok=True)
    (dest / 'arena_game.js').write_text(client, encoding='utf-8')
    (HERE / 'config.json').write_text(json.dumps({'source': '../Originaldateien'}, indent=2), encoding='utf-8')
    inventory = []
    import struct
    assets = source / 'site/public/assets'
    for file in sorted(assets.rglob('*.glb')):
        try:
            with file.open('rb') as stream:
                header = stream.read(20)
                magic, version, length, chunk_size, chunk_type = struct.unpack('<4sIIII', header)
                if magic != b'glTF' or chunk_size > 30000000:
                    continue
                gltf = json.loads(stream.read(chunk_size))
            inventory.append({'path': file.relative_to(source / 'site/public').as_posix(),
                              'bytes': file.stat().st_size,
                              'animations': [a.get('name', '') for a in gltf.get('animations', [])],
                              'extensions': gltf.get('extensionsRequired', []),
                              'meshes': len(gltf.get('meshes', []))})
        except (OSError, ValueError, struct.error):
            pass
    (HERE / 'models.json').write_text(json.dumps(inventory, ensure_ascii=False, indent=2), encoding='utf-8')
    return source, inventory


def sanitized_page(source, page, state=None):
    text = (source / 'pages' / (page + '.html')).read_text(encoding='utf-8')
    # Captured identity/session fields are not used in the local working copy.
    text = re.sub(r'(wsJoinToken\s*:\s*)"[^"]*"', r'\1""', text)
    text = re.sub(r'(player(?:UserId|CharacterId)\s*:\s*)\d+', r'\g<1>1', text)
    text = re.sub(r'(player(?:Login)?Name\s*:\s*)"[^"]*"', r'\1"Gladiator"', text)
    text = text.replace('Yuko', 'Gladiator')
    text = text.replace('if (aid > 0) window.__arenaCurrentLeagueId = aid;', 'if (!window.LocalMap && aid > 0) window.__arenaCurrentLeagueId = aid;')
    # Production reload/back guards assume server-side sessions. Local saves
    # survive refresh and normal navigation without forcing a camp redirect.
    text = text.replace("var SS_RELOAD = 'arena_reload_exit';", "return; var SS_RELOAD = 'arena_reload_exit';")
    text = re.sub(r'<script>\s*// Zurück-Taste → Lagerstätte.*?</script>', '', text, flags=re.S)

    for old in ['https://legendsofglory.de/public/', 'https://www.legendsofglory.de/public/']:
        text = text.replace(old, '/').replace(old.replace('/', '\\/'), '/')
    text = text.replace('https://legendsofglory.de/', '/').replace('https:\\/\\/legendsofglory.de\\/', '/')
    text = re.sub(r'<link\b[^>]*href="https://fonts\.[^"]*"[^>]*>', '', text, flags=re.I)
    # The patch runs after the captured configuration and before its ES-module entry point.
    state_tag = '<script>window.LocalGame=' + json.dumps(state or {}, ensure_ascii=False).replace('<', '\\u003c') + ';</script>'
    tag = '<link rel="stylesheet" href="/local.css">' + state_tag + '<script src="/offline.js"></script>'
    if page == 'arena':
        # The saved arena file is a page fragment rather than a full HTML document.
        # Its stylesheet must therefore be inserted next to the local adapter here.
        tag = tag.replace(state_tag, '<link rel="stylesheet" href="/gamer-theme.css">' + state_tag)
        at = text.find('<script type="importmap"')
        if at < 0:
            at = text.rfind('</body>')
        text = text[:at] + tag + text[at:]
    else:
        text = text.replace('</body>', tag + '</body>')
    text = text.replace('</head>', '<link rel="stylesheet" href="/local.css"><link rel="stylesheet" href="/gamer-theme.css"><script src="/gamer-theme.js"></script></head>')
    return text.encode('utf-8')


if __name__ == '__main__':
    source, models = prepare()
    print(f'Lokale Arbeitskopie vorbereitet: {len(models)} GLB-Modelle.')
