/* Offline adapter: all equipment and values originate in the persistent save. */
(() => {
  'use strict';
  const report=message=>{
    const show=()=>{let el=document.getElementById('local-runtime-error');if(!el){el=document.createElement('div');el.id='local-runtime-error';el.style.cssText='position:fixed;top:50px;left:20%;right:20%;z-index:2147483647;background:#512719;color:#ffe4ba;padding:14px;border:1px solid #c99b65;font:13px Georgia';document.body.appendChild(el);}el.textContent='Arena-Fehler: '+message;};
    if(document.body)show();else document.addEventListener('DOMContentLoaded',show);
  };
  window.addEventListener('error',e=>{if(e.message){report(e.message);console.error('Lokaler Laufzeitfehler',e.message);}});
  window.addEventListener('unhandledrejection',e=>{report(e.reason?.message||String(e.reason));console.error('Lokaler Ladefehler',e.reason);});
  const config=window.ArenaConfig,s=window.LocalGame;
  if(!config||!s?.active_weapon)return;
  const map=window.LocalMap||{id:156,name:'Locus Damnatorum',edited:false,preview:false};
  const w=s.active_weapon,name=map.name;
  // Preserve the selected original/copy when the existing client requests a map.
  const localFetch=window.fetch.bind(window);
  window.fetch=(input,options)=>{
    let levelUrl=null;
    if(typeof input==='string'&&input.includes('get_level.php')){
      const url=new URL(input,location.href);url.searchParams.set('edited',map.edited?'1':'0');input=url.href;levelUrl=url;
    }
    if(map.preview){const headers=new Headers(options?.headers);headers.set('X-Local-Preview','1');options={...options,headers};}
    return localFetch(input,options).then(async response=>{
      if(levelUrl&&response.ok){
        const data=await response.clone().json().catch(()=>null);
        if(data&&!data.error){
          map.id=Number(data.arena_id)||map.id;map.name=data.arena_name||map.name;
          window.__arenaCurrentLeagueId=window.__arenaListLeagueId=Number(data.league_id)||map.league_id||5;
          const current=new URL(location.href);current.searchParams.set('map',map.id);
          history.replaceState(null,'',current.pathname+current.search+current.hash);
        }
      }
      return response;
    });
  };
  const base=s.character+'_tier'+s.training;
  const prefix='assets/models/'+base+'/'+(base==='versus_tier3'?'versus':base);
  const owned=s.items.filter(i=>i.kind==='weapon');
  const slots=new Map(),weaponSlots=new Map();
  for(const item of [...owned].sort((a,b)=>(b.id===w.id)-(a.id===w.id))){let number=Number(item.slot)||Number(item.id);if(number>9||slots.has(number))number=[1,2,3,4,5,6,7,8,9].find(n=>!slots.has(n));if(number){slots.set(number,item);weaponSlots.set(item.id,number);}}
  Object.assign(config,{localOffline:true,localMapPreview:map.preview,wsJoinToken:'',playerUserId:1,playerCharacterId:1,
    playerName:s.name,playerLoginName:s.name,playerTitle:'',playerCharName:s.character,
    playerModelPaths:{full:prefix+'_full.glb',idle:prefix+'_idle.glb',walk:prefix+'_walk.glb',attack:prefix+'_attack.glb',dead:prefix+'_dead.glb'},
    silent:!s.settings.sound,playerIsAdmin:false,playerIsChatMod:false,playerIsChefMod:false,
    arenaDisplayName:name,arenaName:name,playerHP:map.preview?s.max_hp:s.hp,playerMaxHP:s.max_hp,playerLevel:s.level,playerScaleTier:s.training,
    playerSilver:s.silver,playerGold:s.gold,currentSP:s.sp,activeSkill:s.active_skill,
    classicHudLayout:{logo:null,orb:null,name:null},exitDelaySeconds:1,
    langWelcome:'Willkommen in der '+name+'.',
    langBugNotice:'Lokaler Einzelspieler · Fortschritt wird automatisch gespeichert.',
    requestedLeague:map.id,graphicsLevel:s.settings.graphics,disconnectLingerRejoin:true,
    reconnectPosX:0,reconnectPosZ:0,reconnectRotY:0,
    weaponDurability:w.durability,dustInventory:{tin:s.tin,fire:s.fire,poison:s.poison||0},protectionSeconds:0,
    activeWeaponName:w.name,activeWeaponDisplayName:w.name,activeWeaponDamage:w.damage,
    activeWeaponLevel:w.level,activeWeaponSlot:weaponSlots.get(w.id)||1,activeWeaponVisualSlot:weaponSlots.get(w.id)||1,
    healPotionCount:s.heal,dracoDecoderPath:'/assets/vendor/draco/gltf/'});
  config.weaponModels={};config.weaponNamesByArenaSeq={};config.weaponHotbar={};
  for(const [number,item] of slots){config.weaponModels[number]=item.model;config.weaponNamesByArenaSeq[number]=item.name;config.weaponHotbar[number]=item.id;}
  window.API_PATH='/api/';window.__ARENA_PAGE_IS_ADMIN=false;
  window.__arenaCurrentLeagueId=window.__arenaListLeagueId=Number(map.league_id)||5;
  window.__arenaListData=map.arenas||[];
  try{
    localStorage.setItem('arena_sound_muted',s.settings.sound?'0':'1');
    localStorage.setItem('arena_effects_volume',s.settings.sound?'0.4':'0');
    localStorage.setItem('arena_ultrawide','0');
    sessionStorage.removeItem('arena_reload_exit');sessionStorage.removeItem('arena_reload_exit_ts');
  }catch{}
  const add=()=>{
    const bar=document.createElement('aside');bar.id='local-workbench';
    bar.innerHTML='<a href="/index.php?page=lager">Lagerstätte</a><a href="/index.php?page=markt">Markt</a><a href="/index.php?page=editor">Karten bearbeiten</a><a href="/index.php?page=hilfe">Hilfe</a><span id="local-save-status">'+(map.preview?'Map-Vorschau · ohne Fortschritt':'Fortschritt wird gespeichert')+'</span>';
    document.body.appendChild(bar);
    const rebuild=()=>{
    const group=document.getElementById('weapon-bar-group');
    if(group){group.innerHTML='';for(const [number,item] of [...slots].sort((a,b)=>a[0]-b[0])){
      const slot=document.createElement('div');slot.className='weapon-slot'+(item.id===w.id?' active':'');slot.id='slot-'+item.id;slot.title=item.name+' · Schaden '+item.damage;slot.role='button';slot.tabIndex=0;slot.setAttribute('aria-label',item.name+' anlegen');
      for(const [key,value] of Object.entries({'fixed-slot':number,'weapon-name':item.name,'weapon-level':item.level,'inventory-id':item.id,'damage':item.damage,'durability':item.durability}))slot.setAttribute('data-'+key,String(value));
      const label=document.createElement('small');label.textContent=number;label.style.cssText='position:absolute;bottom:2px;left:2px;color:#dfc28b;font:10px Georgia';
      const image=document.createElement('img');image.src=item.icon.startsWith('/')?item.icon:'/assets/images/items/'+item.icon;image.alt='';image.style.cssText='width:90%;height:90%;object-fit:contain';
      slot.append(image,label);
      const equip=()=>{if(typeof window.switchWeaponDirect==='function')window.switchWeaponDirect(slot,item.id,item.damage,item.durability,number,item.level);};
      slot.onclick=equip;slot.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();equip();}};
      group.appendChild(slot);
    }}
    for(let index=0;index<9;index++){
      const element=document.getElementById('item-slot-'+(index+1));if(!element)continue;const entry=s.belt?.[index],item=entry&&s.shop_catalog?.find(i=>i.kind==='consumable'&&i.id===entry.item_id);
      element.replaceChildren();element.onclick=null;element.classList.toggle('empty',!item);
      if(!item){element.title='Leer';continue;}
      element.title=item.name;element.dataset.itemName=item.name;element.dataset.inventoryId=20000+item.id;element.dataset.beltSlot=index+1;
      const image=document.createElement('img');image.src=item.icon;image.alt=item.name;image.style.cssText='width:90%;height:90%;object-fit:contain';const quantity=document.createElement('span');quantity.className='slot-qty';quantity.textContent=Math.min(entry.quantity,s.shop_stock[item.id]||0);quantity.dataset.quantity=quantity.textContent;const key=document.createElement('small');key.className='slot-key';key.textContent='I'+(index+1);element.append(image,quantity,key);element.onclick=()=>window.useItemDirect?.(element,20000+item.id,index+1);
    }
    };
    window.__localRefreshInventory=rebuild;rebuild();
    for(const id of ['arena-name-hud-title','arena-name-hud-legacy','arena-hud-display-name']){const el=document.getElementById(id);if(el){el.textContent=name;el.setAttribute('data-i18n-src',name);}}
    const nameBox=document.getElementById('arena-name-hud');if(nameBox)nameBox.dataset.arenaId=map.id;
    const durabilityText=document.getElementById('ui-durability-text');if(durabilityText)durabilityText.textContent=w.durability+'%';
    const durabilityBar=document.getElementById('ui-durability-bar');if(durabilityBar)durabilityBar.style.width=w.durability+'%';
    if(typeof window.hideArenaWelcomeModal==='function')window.hideArenaWelcomeModal();
    const destinations={quests:'lager',events:'advent',worldmap:'liga'};
    for(const [key,page] of Object.entries(destinations)){
      const node=document.getElementById(key+'-btn');if(node)node.onclick=()=>location.href='/index.php?page='+page;
    }
    if(map.preview)return;
    let failures=0;
    setInterval(async()=>{
      const label=document.getElementById('local-save-status');
      try{const r=await fetch('/local-status');if(!r.ok)throw Error();const v=await r.json();failures=0;label.textContent='Gespeichert · '+v.state.revision;}
      catch{failures++;label.textContent='Speichern nicht erreichbar'+(failures>1?' · Server prüfen':'');}
    },4000);
  };
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',add);else add();
})();
