/* Keep the extracted camp and menu; connect their existing controls locally. */
(() => {
  const cfg=window.NativeLocal;if(!cfg)return;
  let state=cfg.state;
  const $=id=>document.getElementById(id);
  const fmt=n=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:2});
  const set=(id,value)=>{const el=$(id);if(el)el.textContent=value;};
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function notice(text,error=false){
    let node=$('native-local-toast');if(!node){node=document.createElement('div');node.id='native-local-toast';$('prepare-banner')?.after(node);}node.classList.toggle('error',error);node.textContent=text;
  }
  function dialog(title,content,confirm,confirmLabel='Bestätigen'){
    let d=$('native-local-dialog');if(!d){d=document.createElement('dialog');d.id='native-local-dialog';document.body.appendChild(d);}
    d.innerHTML='<h3>'+escape(title)+'</h3><div>'+content+'</div><div class="dialog-actions"><button type="button" data-close>Schließen</button></div>';
    d.querySelector('[data-close]').onclick=()=>d.close();
    if(confirm){const b=document.createElement('button');b.textContent=confirmLabel;b.onclick=()=>{d.close();confirm();};d.querySelector('.dialog-actions').prepend(b);}
    d.showModal();
  }
  async function act(action,fields={},reload=true){
    try{
      const r=await fetch('/api/gameloop.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...fields})});
      const result=await r.json();if(!result.success){notice(result.message,true);return result;}
      if(action==='enter'){location.href='/index.php?page=arena';return result;}
      if(reload){const q=new URLSearchParams({page:cfg.page,message:result.message||'Gespeichert.'});location.href='/index.php?'+q;}
      return result;
    }catch(error){notice('Speichern fehlgeschlagen: '+error.message,true);}
  }
  async function enterArena(){
    try{
      const response=await fetch('/local-status');if(!response.ok)throw Error('Spielstand nicht erreichbar.');
      state=(await response.json()).state;refreshNumbers();
      if(state.hp<=0){
        const cost=Math.ceil((state.max_hp-state.hp)/100);
        const text='Dein Gladiator hat '+fmt(state.hp)+' von '+fmt(state.max_hp)+' Schutzpunkten und kann deshalb nicht kämpfen.<br>Vollständig heilen: '+fmt(cost)+' Silber.';
        if(state.silver<cost){dialog('GLADIATOR KAMPFUNFÄHIG',text+'<br>Dir fehlen '+fmt(cost-state.silver)+' Silber.');return;}
        dialog('GLADIATOR KAMPFUNFÄHIG',text,async()=>{
          const result=await act('heal',{},false);
          if(result?.success)location.href='/index.php?page=arena';
        },'Heilen und Arena betreten');
        return;
      }
      if(state.durability<=0){dialog('WAFFE BESCHÄDIGT','Deine Waffe hat keine Haltbarkeit mehr. Repariere sie vor dem Arenabesuch.');return;}
      location.href='/index.php?page=arena';
    }catch(error){notice(error.message,true);}
  }
  function refreshNumbers(){
    set('lbl-username',state.name);set('lbl-rank','1');set('val-silver',fmt(state.silver));set('val-gold',fmt(state.gold));set('val-jackpot','0');
    set('lager-gladiator-info-header','GLADIATOREN-INFOS: '+state.character_name);
    const values={'Deine Stufe:':state.level,'Deine Liga:':'Lokal','Schutz akt.:':fmt(state.hp),'Schutz max.:':fmt(state.max_hp),'Siegpunkte:':fmt(state.sp),'Premium:':'—','Clan:':'—','2FA:':'Lokal'};
    for(const row of document.querySelectorAll('#lager-stats-content .stat-item')){const label=row.querySelector('.stat-label')?.textContent.trim();if(label in values){const spans=row.querySelectorAll('span');if(spans.length>1)spans[spans.length-1].textContent=values[label];}}
    for(const el of document.querySelectorAll('.gladiator-hp-bar>span'))el.style.width=(100*state.hp/state.max_hp)+'%';
    for(const [kind,value] of Object.entries({tin:state.tin,fire:state.fire,poison:state.poison||0})){
      for(const form of document.querySelectorAll('form[id="alloy_buy_form_'+kind+'"]'))form.dataset.owned=value;
    }
  }
  function inventory(){
    const weaponTemplate=document.querySelector('#inv-8131535');const armorTemplate=document.querySelector('#inv-8131536');
    if(!weaponTemplate||!armorTemplate)return;
    const weaponParent=weaponTemplate.parentElement,armorParent=armorTemplate.parentElement;
    const weapons=state.items.filter(i=>i.kind==='weapon');
    function card(item,template){
      const el=template.cloneNode(true);el.id='inv-'+item.id;el.dataset.localItem=item.id;
      el.dataset.invId=item.id;el.dataset.name=item.name;el.dataset.level=item.level;el.dataset.dur=item.durability;
      el.classList.toggle('equipped',item.kind==='armor'||state.weapon===item.id);
      const icon=el.querySelector('.item-icon-inner img');if(icon)icon.src=item.icon.startsWith('/')?item.icon:'/assets/images/items/'+item.icon;
      const title=el.querySelector('.item-name');if(title)title.textContent=item.name;
      const stats=el.querySelector('.item-stats');if(stats)stats.innerHTML='Level '+item.level+'<br>'+(item.kind==='weapon'?'Stärke: '+item.damage:'Schutz: '+fmt(item.protection||140))+'<br>Haltbarkeit: '+fmt(item.durability)+'%'+(item.kind==='weapon'?'<br>Taste: '+(item.slot||item.id):'');
      const fill=el.querySelector('.item-durability-fill');if(fill)fill.style.width=item.durability+'%';
      const actions=el.querySelector('.item-actions');if(actions){
        actions.innerHTML='';
        const button=(label,action,disabled=false)=>{const b=document.createElement('button');b.className='mini-btn';b.type='button';b.textContent=label;b.disabled=disabled;b.dataset.localAction=action;b.dataset.localItem=item.id;actions.appendChild(b);return b;};
        button('Mehr Infos','info');button('Aufleveln','upgrade',item.level>=10).title='Kosten: '+fmt(item.upgrade_cost)+' Silber';
        button('Reparieren','repair',item.durability>=100).title='Kosten: '+fmt(item.repair_cost)+' Silber';
        if(item.kind==='weapon')button(state.weapon===item.id?'Angelegt':'Anlegen','equip',state.weapon===item.id);
      }
      return el;
    }
    armorParent.replaceChildren(...state.items.filter(i=>i.kind==='armor').map(item=>card(item,armorTemplate)));
    weaponParent.replaceChildren(...weapons.map(i=>card(i,weaponTemplate)));
  }
  function training(){
    for(const [i,tier] of [...document.querySelectorAll('#lager-switchable-training .training-tier')].entries()){
      const level=i+1,b=tier.querySelector('button');tier.classList.toggle('active',state.training===level);
      if(b){b.removeAttribute('onclick');b.dataset.localAction='train';b.dataset.tier=level;b.className='tier-btn '+(level<=state.training?'done':level===state.training+1?'buy':'locked');b.textContent=level<=state.training?'TRAINIERT':level===state.training+1?'TRAINIEREN':'GESPERRT';b.disabled=level!==state.training+1;b.title='Kosten: '+fmt(level===2?60000:320000)+' Gold';}
      const img=tier.querySelector('img');if(img)img.src='/assets/images/chars/tier/'+state.character+'tier'+level+'.png';
    }
    for(const thumb of document.querySelectorAll('.char-thumb')){
      const char=(thumb.dataset.charName||'').toLowerCase();if(!['priscus','versus','magnus','valerias'].includes(char))continue;
      if(!state.characters.includes(char)){thumb.onclick=()=>location.href='/index.php?page=markt&cat=gladiatoren';continue;}
      thumb.dataset.localAction='character';thumb.dataset.character=char;thumb.removeAttribute('onclick');thumb.classList.remove('char-thumb--market-only');thumb.classList.toggle('active',state.character===char);thumb.querySelector('.lock-overlay')?.remove();thumb.title=thumb.dataset.charName+' wählen';
    }
    const hero=$('lager-stage-hero');if(hero){hero.src='/assets/images/chars/tier/'+state.character+'tier'+state.training+'.png';hero.alt=state.character_name;}
  }
  function start(){
    // Close only captured announcements. Keep their original, usable controls.
    for(const node of document.querySelectorAll('[id*="advent-daily"],[id*="news-overlay"],[id*="news-modal"]'))node.style.display='none';
    for(const a of document.querySelectorAll('#nav-bar .nav-tab'))a.classList.toggle('active',new URL(a.href).searchParams.get('page')===cfg.page);
    for(const el of document.querySelectorAll('.lager-server-line'))el.textContent='Server: Lokal';
    if(cfg.page==='lager'){
      refreshNumbers();inventory();training();
      if($('char-3d-container'))import('/assets/js/lager_char_3d_scene.js').then(module=>module.lagerInitChar3dScene({trainingTier:state.training,animMode:'idle'})).then(scene=>scene?.loadCharacterModel(state.character)).catch(error=>notice('Charakteransicht: '+error.message,true));
      const infoToggle=$('toggle-info-btn-dangle');if(infoToggle)infoToggle.onclick=()=>{const col=$('gladiator-col');if(!col)return;const collapsed=col.classList.toggle('collapsed');infoToggle.textContent=collapsed?'INFOS EINBLENDEN':'INFOS AUSBLENDEN';};
      const arena=document.querySelector('.arena-gate-main-btn');if(arena){arena.href='/index.php?page=liga';arena.dataset.localAction='enter';}
      // Reuse an existing small gate link for healing instead of adding a menu.
      const gate=document.querySelector('.arena-gate-sub-row')||document.querySelector('.arena-gate-links');
      if(gate){const heal=document.createElement('a');heal.className='arena-gate-sub-btn';heal.href='#';heal.dataset.localAction='heal';heal.textContent='Heilen';gate.appendChild(heal);}
    }else{
      document.body.classList.add('local-secondary');
      const frame=$('main-frame');if(frame){frame.innerHTML=cfg.content;frame.classList.add('local-page-content');}
      $('prepare-banner').textContent=document.title=({markt:'MARKTPLATZ',bank:'BANK',liga:'KAMPFPLÄTZE',katakomben:'KATAKOMBEN',rank:'RANGLISTE'}[cfg.page]||cfg.page.toUpperCase());
      if(document.getElementById('char-3d-container'))import('/camp.js').catch(console.error);
    }
    refreshNumbers();
    if(cfg.query.message)notice(cfg.query.message,cfg.query.error==='1');
    setTimeout(refreshNumbers,500);
  }
  document.addEventListener('click',ev=>{
    const el=ev.target.closest('[data-local-action]');if(!el)return;
    ev.preventDefault();ev.stopImmediatePropagation();
    const action=el.dataset.localAction,id=Number(el.dataset.localItem),item=state.items.find(i=>i.id===id);
    if(action==='enter'){enterArena();return;}
    if(action==='info'){dialog(item.name,`Stufe ${item.level}<br>Haltbarkeit ${fmt(item.durability)} %<br>${item.kind==='weapon'?'Stärke '+item.damage:'Schutz '+fmt(state.max_hp)}`);return;}
    if(action==='upgrade'||action==='repair'){const cost=action==='upgrade'?item.upgrade_cost:item.repair_cost;dialog(action==='upgrade'?'GEGENSTAND AUFLEVELN':'AUSRÜSTUNG REPARIEREN',escape(item.name)+'<br>Kosten: '+fmt(cost)+' Silber',()=>act(action,{item_id:id}));return;}
    if(action==='train'){dialog('GLADIATOR TRAINIEREN','Kosten: '+fmt(Number(el.dataset.tier)===2?60000:320000)+' Gold',()=>act('train_original',{tier:Number(el.dataset.tier)}));return;}
    if(action==='character'){act('equip_character',{character:el.dataset.character});return;}
    act(action,{item_id:id});
  },true);
  document.addEventListener('submit',ev=>{
    const form=ev.target;
    if(form.id.startsWith('alloy_buy_form_')){
      ev.preventDefault();ev.stopImmediatePropagation();
      const kind=form.querySelector('[name=alloy_type]')?.value;
      act('buy_alloy',{alloy_type:kind,amount:Number(form.querySelector('[name=amount]').value)});return;
    }
    if(form.id==='spec_buy_form'){
      ev.preventDefault();ev.stopImmediatePropagation();act('buy_ability',{amount:Number(form.querySelector('select')?.value||1)});return;
    }
    const action=form.querySelector('[name=action]')?.value;
    if(['repair_all_weapons','repair_all_armor'].includes(action)){ev.preventDefault();ev.stopImmediatePropagation();act(action);}
  },true);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
