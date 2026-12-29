/* Bind the captured page controls to the local save. No live service is used. */
(() => {
 'use strict';const cfg=window.OriginalLocal;if(!cfg)return;let state=cfg.state,selected=null,dragged=null;
 const $=id=>document.getElementById(id),catalog=new Map(state.shop_catalog.filter(item=>item.kind!=='character').map(item=>[Number(item.id),item]));
 const fmt=n=>Number(n).toLocaleString('de-DE',{maximumFractionDigits:2});
 const set=(id,value)=>{const node=$(id);if(node)node.textContent=value;};
 const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 function notice(message,error=false){let node=$('local-original-status');if(!node){node=document.createElement('div');node.id='local-original-status';$('prepare-banner')?.after(node);}node.textContent=message;node.classList.toggle('error',error);}
 function dialog(title,description,confirm){
   let node=$('local-original-dialog');if(!node){node=document.createElement('dialog');node.id='local-original-dialog';node.className='local-original-dialog';document.body.append(node);}
   node.innerHTML='<h3>'+escape(title)+'</h3><div>'+description+'</div><div class="dialog-actions"><button data-close>Schließen</button></div>';
   node.querySelector('[data-close]').onclick=()=>node.close();if(confirm){const button=document.createElement('button');button.textContent='Bestätigen';button.onclick=()=>{node.close();confirm();};node.querySelector('.dialog-actions').prepend(button);}node.showModal();
 }
 async function action(name,fields={}){
   try{const response=await fetch('/api/gameloop.php',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:name,...fields})});const result=await response.json();if(!result.success)throw Error(result.message||'Die Aktion konnte nicht gespeichert werden.');
     state=(await fetch('/local-status').then(r=>r.json())).state;notice(result.message||'Gespeichert.');refresh();profile();messages();if(['merc_start','merc_train','merc_collect','mission_claim','create_clan','leave_clan'].includes(name))location.reload();return result;
   }catch(error){notice(error.message,true);return null;}
 }
 function stock(id){return Number(state.shop_stock?.[id]||0);}
 function inBelt(id){return (state.belt||[]).filter(entry=>entry&&entry.item_id===Number(id)).reduce((sum,entry)=>sum+Math.min(entry.quantity,stock(id)),0);}
 function renderInfo(){
   if(!selected||!$('info-box-content'))return;const item=catalog.get(selected);if(!item)return;
   const base=Number(item.price),unit=Number(item.shop_price??base),currency=item.currency==='gold'?'GOLD':'SILBER',owned=stock(item.id),belt=inBelt(item.id);
   $('info-box-content').innerHTML='<strong style="font-size:12px">'+escape(item.name)+'</strong><div class="info-scroll"><div style="margin:10px 0;font-style:italic">'+escape(item.desc)+'</div></div><div class="buy-section"><div style="margin:10px 0;font-size:10px">Im Depot: '+fmt(Math.max(0,owned-belt))+' · In Item-Leiste: '+fmt(belt)+'</div><div class="price-display" id="total-price-display">Preis pro Stück: '+(unit!==base?'<s>'+fmt(base)+'</s> ':'')+fmt(unit)+' '+currency+'</div><form data-original-form="1"><input type="hidden" name="action" value="shop_buy"><input type="hidden" name="item_id" value="'+item.id+'"><div class="buy-controls"><span style="font-size:10px">Menge:</span><input aria-label="Kaufmenge" class="amount-input" name="amount" type="number" min="1" max="10000" value="1"></div><button class="buy-btn" type="submit" '+(item.disabled?'disabled':'')+'>KAUFEN</button></form></div>';
   $('info-box-content').querySelector('[name=amount]').oninput=event=>{const amount=Math.max(1,Math.floor(Number(event.target.value)||1));$('total-price-display').textContent='Gesamt: '+fmt(unit*amount)+' '+currency;};
   if(owned>0){const button=document.createElement('button');button.className='buy-btn';button.textContent='In freien Gürtelslot legen';button.onclick=()=>{const slot=state.belt.findIndex(entry=>!entry);if(slot<0){notice('Alle neun Gürtelslots sind belegt.',true);return;}action('belt_assign',{item_id:item.id,slot:slot+1});};$('info-box-content').append(button);}
 }
 function depot(){
   for(const node of document.querySelectorAll('#depot-grid [data-shop-item]')){
     const id=Number(node.dataset.shopItem),item=catalog.get(id);if(!item)continue;const count=Math.max(0,stock(id)-inBelt(id));node.draggable=count>0;node.tabIndex=0;node.title=item.name+' · Depot: '+count;
     const label=node.parentElement.querySelector('.item-count,.item-amount,.item-qty')||node.nextElementSibling;if(label)label.textContent=count||'--';
     node.onclick=()=>{selected=id;renderInfo();};node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();selected=id;renderInfo();}};
     node.ondragstart=e=>{dragged=id;e.dataTransfer.setData('text/plain',String(id));e.dataTransfer.effectAllowed='move';};
   }
   for(const node of document.querySelectorAll('.belt-slot[data-belt-slot]')){
     const slot=Number(node.dataset.beltSlot),entry=state.belt?.[slot-1],item=entry&&catalog.get(entry.item_id),icon=node.querySelector('.item-slot');if(!icon)continue;
     icon.replaceChildren();icon.removeAttribute('draggable');icon.ondblclick=null;icon.ondragstart=null;icon.style.position='relative';
     if(item){const image=document.createElement('img');image.className='item-img';image.src=item.icon;image.alt=item.name;image.draggable=false;const count=document.createElement('span');count.className='local-belt-count';count.textContent=Math.min(entry.quantity,stock(item.id));icon.append(image,count);icon.draggable=true;icon.title=item.name+' · Doppelklick: zurück ins Depot';icon.ondblclick=()=>action('belt_assign',{item_id:item.id,slot:0});icon.ondragstart=e=>{dragged=item.id;e.dataTransfer.setData('text/plain',String(item.id));};}
     node.ondragover=e=>{e.preventDefault();node.classList.add('is-drop-target');};node.ondragleave=()=>node.classList.remove('is-drop-target');node.ondrop=e=>{e.preventDefault();node.classList.remove('is-drop-target');const id=Number(e.dataTransfer.getData('text/plain'))||dragged;if(id)action('belt_assign',{item_id:id,slot});};
   }
   if($('depot-grid')){$('depot-grid').ondragover=e=>e.preventDefault();$('depot-grid').ondrop=e=>{e.preventDefault();const id=Number(e.dataTransfer.getData('text/plain'))||dragged;if(id)action('belt_assign',{item_id:id,slot:0});};}
 }
 function refresh(){
   set('lbl-username',state.name);set('val-silver',fmt(state.silver));set('val-gold',fmt(state.gold));set('val-jackpot','0');set('lbl-rank','1');
   for(const card of document.querySelectorAll('.bank-pay-balance-card')){
     const label=card.querySelector('.bank-pay-balance-label')?.textContent.trim(),value=card.querySelector('.bank-pay-balance-val');
     if(value&&label==='Gold')value.textContent=fmt(state.gold);if(value&&label==='Silber')value.textContent=fmt(state.silver);
     if(label==='Premium'){if(value)value.textContent='Kein kostenpflichtiges Paket';for(const line of card.querySelectorAll('.bank-pay-balance-sub'))line.textContent='Lokale Arbeitsfassung';}
     if(label==='Doppler'){if(value)value.textContent='Händlerrabatt 25 %';for(const line of card.querySelectorAll('.bank-pay-balance-sub'))line.textContent='Rabatt der gesicherten Marktangebote';}
   }
   for(const link of document.querySelectorAll('#nav-bar .nav-tab'))link.classList.toggle('active',new URL(link.href).searchParams.get('page')===cfg.page);
   for(const row of document.querySelectorAll('.market-shop-row[id^=market-item-]')){
     const id=row.id.replace('market-item-',''),owned=state.shop_owned?.[id],form=row.querySelector('form'),button=form?.querySelector('[type=submit]');if(!button)continue;
     button.disabled=!!owned;button.removeAttribute('style');button.textContent=owned?'IM BESITZ':'JETZT ERWERBEN';button.title=owned?'Bereits im lokalen Inventar':'Kaufen';
   }
   for(const card of document.querySelectorAll('.market-gladiator-card')){
     const id=Number(card.id.split('-').pop()),character={1:'versus',2:'magnus',3:'priscus',4:'valerias'}[id],owned=state.characters?.includes(character);card.classList.toggle('is-owned',owned);
     let form=card.querySelector('form');if(owned){form?.remove();if(!card.querySelector('.market-owned-badge')){const badge=document.createElement('div');badge.className='market-owned-badge';badge.textContent='IM BESITZ';card.querySelector('.market-gladiator-card-inner').append(badge);}}
     else if(form){const button=form.querySelector('button');button.disabled=state.silver<250000;button.title=button.disabled?'Nicht genug Silber':'Gladiator kaufen';button.style.opacity=button.disabled?'.5':'1';}
   }
   depot();renderInfo();
 }
 document.addEventListener('submit',async event=>{
   const form=event.target;if(cfg.page==='lager'&&!form.dataset.originalForm)return;event.preventDefault();event.stopImmediatePropagation();
   const data=Object.fromEntries(new FormData(form));let name=data.action;
   if(data.merc_action)name={start:'merc_start',train_upgrade:'merc_train',sync:'merc_sync',collect:'merc_collect'}[data.merc_action];
   if(data.search_name!==undefined){const found=data.search_name.trim().toLowerCase()===state.name.toLowerCase();notice(found?'Dein lokales Profil ist geöffnet.':'Im lokalen Spiel ist dieses Profil nicht vorhanden.',!found);return;}
   if(!name){notice('Für dieses Formular fehlt noch der lokale Serverablauf.',true);return;}
   if(cfg.page==='lager'&&!name.startsWith('shop_'))return;
   await action(name,data);
 },true);
 document.addEventListener('click',event=>{
   const go=event.target.closest('[data-go]');if(go){event.preventDefault();location.href=go.dataset.go;return;}
   const info=event.target.closest('.weapon-info-open');if(info){event.preventDefault();dialog(info.dataset.weaponTitle||'Gegenstand','<img alt="" src="/'+escape((info.dataset.weaponImg||'').replace(/^\//,''))+'">'+escape(info.dataset.weaponDesc||''));return;}
   if(event.target.closest('.belt-confirm-btn')){event.preventDefault();notice('Item-Leiste gespeichert.');return;}
   const mode=event.target.closest('[data-bank-mode]');if(mode){const value=mode.dataset.bankMode;for(const button of document.querySelectorAll('[data-bank-mode]'))button.classList.toggle('is-active',button===mode);for(const panel of document.querySelectorAll('.bank-pay-panel'))panel.hidden=panel.id!=='bank-panel-'+value;return;}
   const detail=event.target.closest('[data-bank-detail]');if(detail){const panel=$(detail.dataset.bankDetail),open=panel?.hidden;for(const node of document.querySelectorAll('.bank-pay-detail'))node.hidden=true;if(panel){panel.hidden=!open;panel.scrollIntoView({block:'nearest',behavior:'smooth'});}return;}
   if(event.target.closest('[data-payment-details],.js-bank-gold-email-admin,.js-bank-silver-email-admin')){dialog('Paketinformationen','Die Paketansicht stammt aus dem Original. Zahlungsanbieter sind in dieser lokalen Fassung nicht angebunden.');return;}
   if(event.target.closest('[data-account-info]')){dialog('LOKALES SPIEL','Diese Arbeitsfassung läuft mit einem lokalen Spielstand. Anmeldung, E-Mail und Zwei-Faktor-Einstellungen des Live-Kontos werden hier nicht verwendet.');return;}
   if(event.target.closest('[data-rank-refresh]')){ranking();return;}
   const open=event.target.closest('[data-open-modal]');if(open){const modal=$(open.dataset.openModal);if(modal){modal.hidden=false;modal.style.display='flex';}return;}
   const close=event.target.closest('[data-close-modal]');if(close){const modal=$(close.dataset.closeModal);if(modal)modal.style.display='none';return;}
   const clan=event.target.closest('[data-clan-panel]');if(clan){const c=state.clan;if(!c){dialog('CLAN','Du bist derzeit in keinem lokalen Clan.');return;}const content=clan.dataset.clanPanel==='members'?c.members.map(escape).join('<br>'):escape(c.text||'')+'<br>Mitglieder: '+c.members.length;dialog(c.name+' ['+c.tag+']',content);return;}
 },true);
 async function showMaps(){
   const holder=$('local-map-links');if(!holder)return;const data=await fetch('/api/local-maps').then(r=>r.json());holder.className='local-map-list';const title=document.createElement('h3');title.textContent='GESICHERTE KARTEN · LIGA 5';holder.append(title);
   for(const map of data.maps){const row=document.createElement('div');row.className='local-map-row';const name=document.createElement('strong');name.textContent=map.name;const info=document.createElement('small');info.textContent=map.enemies+' Gegner · '+map.crates+' Kisten';const play=document.createElement('a');play.href='/index.php?page=arena&map='+map.id;play.textContent='Betreten';const preview=document.createElement('a');preview.href=play.href+'&preview=1';preview.textContent='Vorschau';const edit=document.createElement('a');edit.href='/index.php?page=editor&map='+map.id;edit.textContent='Bearbeiten';row.append(name,info,play,preview,edit);holder.append(row);}
 }
 async function editor(){const select=$('local-editor-map-select');if(!select)return;const data=await fetch('/api/local-maps').then(r=>r.json());const current=Number(new URLSearchParams(location.search).get('map'))||156;for(const map of data.maps)select.add(new Option(map.name,map.id,false,map.id===current));select.onchange=()=>location.href='/index.php?page=editor&map='+select.value;}
 function bank(){const gold=document.querySelector('[name=gold_amount]');if(!gold)return;gold.value='0';gold.max=state.gold;set('exchange-silver-preview','0');gold.oninput=()=>set('exchange-silver-preview',fmt(Number(gold.value)*10));}
 function contracts(){
   if(cfg.page==='soeldner'&&state.merc_contract){const contract=state.merc_contract,form=$('merc-start-form');if(form)form.hidden=true;const panel=document.createElement('section');panel.className='merc-panel';const heading=document.createElement('h2');heading.className='merc-panel__title';heading.textContent='Söldner im Einsatz';const timer=document.createElement('p');const button=document.createElement('button');button.className='merc-btn merc-btn--primary';button.textContent='Beute abholen';button.onclick=()=>action('merc_collect');panel.append(heading,timer,button);form?.before(panel);const update=()=>{const seconds=Math.max(0,Math.ceil(contract.end-Date.now()/1000));timer.textContent=seconds?'Rückkehr in '+Math.floor(seconds/3600)+' Std. '+Math.floor(seconds%3600/60)+' Min.':'Der Söldner ist zurück.';button.disabled=seconds>0;};update();setInterval(update,1000);}
   if(cfg.page==='liga'&&state.mission){const mission=state.mission;const panel=document.createElement('div');panel.className='local-map-list';const title=document.createElement('h3');title.textContent=mission.name;const text=document.createElement('p');text.textContent='Kisten: '+Math.max(0,state.crates-mission.start_crates)+' / '+mission.crates+' · Gegner: '+Math.max(0,state.kills-mission.start_kills)+' / '+mission.kills;const button=document.createElement('button');button.className='modal-btn';button.textContent=mission.claimed?'Belohnung abgeholt':'Belohnung abholen';button.disabled=mission.claimed;button.onclick=()=>action('mission_claim');panel.append(title,text,button);document.querySelector('.arena-tabs')?.after(panel);}
 }
 function ranking(){
   if(cfg.page!=='rank')return;const body=document.querySelector('.rank-columns');if(!body)return;
   body.innerHTML='<div class="rank-col"><div class="rank-col-header">Gladiatoren-Rangliste · Lokal</div><div class="rank-col-body"><div class="rank-line"><span class="rank-num">1</span><span class="rank-player">'+escape(state.name)+'</span><span class="rank-total-score">'+fmt(state.sp)+'</span></div></div></div>';
   const search=$('player-search');if(search?.value&& !state.name.toLowerCase().includes(search.value.toLowerCase()))body.querySelector('.rank-col-body').textContent='Kein lokaler Gladiator gefunden.';
 }
 function messages(){
   if(cfg.page!=='nachrichten'||!state.local_messages?.length)return;
   const form=document.querySelector('form');if(!form)return;let box=$('local-message-history');if(!box){box=document.createElement('section');box.id='local-message-history';form.after(box);}box.replaceChildren();
   for(const item of state.local_messages){const article=document.createElement('article');article.style.cssText='padding:12px;border:1px solid #48566b;margin:10px 0';const title=document.createElement('strong');title.textContent=item.subject+' · '+item.sender;const text=document.createElement('p');text.textContent=item.text;article.append(title,text);box.append(article);}
 }
 function profile(){const text=document.querySelector('[name=profile_text]');if(text)text.value=state.profile_text||'';for(const node of document.querySelectorAll('.kata-username-highlight'))node.textContent=state.name;const values=['1','1','0','0','0','0%',fmt(state.kills),fmt(state.deaths),fmt(state.silver)+' Silber'];document.querySelectorAll('.profile-right .kata-stat-val').forEach((node,index)=>{if(index<values.length)node.textContent=values[index];});}
 refresh();bank();profile();contracts();ranking();messages();showMaps().catch(error=>notice(error.message,true));editor().catch(error=>notice(error.message,true));
})();
