/* Local editing of captured coordinates; original files are never overwritten. */
(() => {
 'use strict';
 const $=id=>document.getElementById(id),canvas=$('map-canvas'),ctx=canvas.getContext('2d');
 const clone=value=>structuredClone(value),groups=['trees','enemies','crates'],colors={trees:'#7fd092',enemies:'#ff8d80',crates:'#f3ca6c'};
 let maps=[],map=null,selected=null,dirty=false,history=[],future=[],drag=null,images={},version='original',generation=0;
 const floorPaths=['Steinweg','Sand2','Sand','dirt','grass_turf_soft','stone_bricks'].map(n=>'assets/texture-pack-2-ground/textures/'+n+'.png');
 const status=(text,error=false)=>{$('status').textContent=text;$('status').classList.toggle('error',error);};
 const name=o=>o.name||o.model_path?.split('/').filter(Boolean).pop()||'Kiste '+o.id;
 const selectedObject=()=>selected?map?.[selected.group]?.[selected.index]:null;
 function mark(){dirty=true;status('Ungespeicherte Änderungen · Original bleibt erhalten.');$('json').value=JSON.stringify(map,null,2);}
 function checkpoint(){history.push(clone(map));if(history.length>60)history.shift();future=[];buttons();}
 function buttons(){$('undo').disabled=!history.length;$('redo').disabled=!future.length;$('duplicate').disabled=$('delete').disabled=!selectedObject();}
 async function request(url,options){const response=await fetch(url,options);const value=await response.json();if(!response.ok||value.success===false)throw Error(value.message||'Karte konnte nicht geladen werden.');return value;}
 function pixel(x,z){return{x:(Number(x)+75)/150*900,y:(Number(z)+75)/150*900};}
 function world(e){const rect=canvas.getBoundingClientRect();return{x:(e.clientX-rect.left)/rect.width*150-75,z:(e.clientY-rect.top)/rect.height*150-75};}
 async function loadImages(){
   const ticket=++generation;images={};
   for(const field of ['floor_texture','path_overlay','water_overlay','walk_block_overlay']){
     const path=map?.[field];if(!path)continue;const image=new Image();
     image.onload=()=>{if(ticket===generation){images[field]=image;draw();}};
     image.onerror=()=>{if(ticket===generation)status('Bild fehlt: '+path,true);};image.src='/'+path;
   }
 }
 function draw(){
   ctx.clearRect(0,0,900,900);ctx.fillStyle='#252b25';ctx.fillRect(0,0,900,900);
   if(images.floor_texture){const tile=ctx.createPattern(images.floor_texture,'repeat');const s=90/images.floor_texture.width;tile.setTransform(new DOMMatrix().scale(s));ctx.fillStyle=tile;ctx.fillRect(0,0,900,900);}
   for(const field of ['path_overlay','water_overlay'])if(images[field])ctx.drawImage(images[field],0,0,900,900);
   if($('collision').checked&&images.walk_block_overlay){ctx.save();ctx.globalAlpha=.5;ctx.drawImage(images.walk_block_overlay,0,0,900,900);ctx.restore();}
   ctx.lineWidth=1;ctx.strokeStyle='#c8d6dd22';ctx.beginPath();for(let n=0;n<=900;n+=60){ctx.moveTo(n,0);ctx.lineTo(n,900);ctx.moveTo(0,n);ctx.lineTo(900,n);}ctx.stroke();
   const bounds=map?.bounds?.player;if(bounds){const p=pixel(-bounds.left,-bounds.top),q=pixel(bounds.right,bounds.bottom);ctx.save();ctx.strokeStyle='#e6ebff';ctx.lineWidth=2;ctx.setLineDash([9,7]);ctx.strokeRect(p.x,p.y,q.x-p.x,q.y-p.y);ctx.restore();}
   for(const group of groups)for(const [index,o] of (map?.[group]||[]).entries()){
     const p=pixel(o.pos_x,o.pos_z),isSelected=selected?.group===group&&selected.index===index;
     ctx.save();ctx.translate(p.x,p.y);ctx.fillStyle=colors[group];ctx.strokeStyle='#111a22';ctx.lineWidth=2;
     if(group==='trees'){ctx.rotate(Number(o.rotation)||0);ctx.beginPath();ctx.rect(-5,-5,10,10);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-12);ctx.strokeStyle=colors[group];ctx.stroke();}
     else if(group==='crates'){ctx.fillRect(-6,-6,12,12);ctx.strokeRect(-6,-6,12,12);}
     else{ctx.beginPath();ctx.arc(0,0,7,0,Math.PI*2);ctx.fill();ctx.stroke();}
     ctx.restore();if(isSelected){ctx.beginPath();ctx.arc(p.x,p.y,13,0,Math.PI*2);ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.stroke();}
     if($('labels').checked||isSelected){ctx.font='13px Georgia';ctx.lineWidth=3;ctx.strokeStyle='#101820';ctx.fillStyle='#fff';const text=name(o);ctx.strokeText(text,p.x+15,p.y-10);ctx.fillText(text,p.x+15,p.y-10);}
   }
 }
 function objectList(){
   const group=$('group').value;$('object-list').replaceChildren();
   (map?.[group]||[]).forEach((o,index)=>{const option=new Option((index+1)+'. '+name(o),index);option.selected=selected?.group===group&&selected.index===index;$('object-list').append(option);});
   if(selected?.group!==group)$('object-list').selectedIndex=-1;
 }
 function properties(){
   const form=$('properties');form.replaceChildren();const object=selectedObject();buttons();
   if(!object){const p=document.createElement('p');p.textContent='Wähle ein Objekt im Grundriss oder in der Liste.';form.append(p);return;}
   const id=document.createElement('p');id.textContent='ID '+object.id+' · '+({trees:'Dekoration',enemies:'Gegner',crates:'Kiste'}[selected.group]);form.append(id);
   const fields=[['pos_x','X (m)'],['pos_z','Z (m)'],['pos_y','Höhe Y (m)'],['scale','Größe'],['rotation','Drehung (Grad)'],['model_path','Modelldatei'],['name','Name'],['hp','Schutz / Treffer'],['damage_min','Schaden min.'],['damage_max','Schaden max.'],['sp_reward','Siegpunkte'],['gold_reward','Goldbeute'],['silver_reward','Silberbeute']];
   for(const [key,title] of fields){
     if(!(key in object)&&!['pos_x','pos_z'].includes(key))continue;
     const label=document.createElement('label');label.textContent=title;const input=document.createElement('input');input.name=key;
     const numeric=!['model_path','name'].includes(key);input.type=numeric?'number':'text';if(numeric){input.step='any';input.required=true;}
     if(key==='model_path')input.setAttribute('list','models');input.value=key==='rotation'?(Number(object[key]||0)*180/Math.PI).toFixed(2):object[key]??'';label.append(input);form.append(label);
   }
   const button=document.createElement('button');button.textContent='Werte übernehmen';button.type='submit';form.append(button);
 }
 function refresh(){
   $('arena-name').value=map.arena_name;$('summary').textContent=`${map.enemies?.length||0} Gegner · ${map.crates?.length||0} Kisten · ${map.trees?.length||0} Dekorationen`;
   $('json').value=JSON.stringify(map,null,2);$('source-info').textContent=(version==='original'?'Gesichertes Original':'Eigene Kopie')+' · Karten-ID '+map.arena_id;
   if(![...$('floor').options].some(o=>o.value===map.floor_texture))$('floor').add(new Option(map.floor_texture||'Kein Boden',map.floor_texture||''));$('floor').value=map.floor_texture||'';
   objectList();properties();draw();
 }
 async function load(id,edited=false){
   try{map=await request('/api/local-maps/'+id+'?version='+(edited?'copy':'original'));selected=null;dirty=false;history=[];future=[];version=edited?'copy':'original';
     $('map-select').value=id;$('load-copy').disabled=!maps.find(m=>m.id===Number(id))?.has_copy;refresh();loadImages();status((edited?'Kopie':'Original')+' geladen: '+map.arena_name+'.');}
   catch(error){status(error.message,true);}
 }
 function mayDiscard(){return !dirty||confirm('Ungespeicherte Änderungen verwerfen?');}
 async function save(){
   try{const response=await request('/api/local-maps/'+map.arena_id,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(map)});map=response.map;dirty=false;version='copy';maps.find(m=>m.id===map.arena_id).has_copy=true;$('load-copy').disabled=false;refresh();status('Eigene Kopie gespeichert. Das Original bleibt erhalten.');return true;}
   catch(error){status(error.message,true);return false;}
 }
 $('map-select').onchange=()=>{const id=$('map-select').value;if(mayDiscard())load(id);else $('map-select').value=map.arena_id;};
 $('load-original').onclick=()=>{if(mayDiscard())load(map.arena_id);};$('load-copy').onclick=()=>{if(mayDiscard())load(map.arena_id,true);};$('save-copy').onclick=save;
 $('play').onclick=async()=>{if(dirty&&!(await save()))return;top.location.href='/index.php?page=arena&preview=1&map='+map.arena_id+(version==='copy'?'&edited=1':'');};
 $('export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(map,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Map-'+map.arena_id+'-'+(dirty||version==='copy'?'Kopie':'Original')+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);};
 $('group').onchange=()=>{selected=null;objectList();properties();draw();};$('object-list').onchange=()=>{selected={group:$('group').value,index:Number($('object-list').value)};properties();draw();};
 $('properties').onsubmit=e=>{e.preventDefault();const object=selectedObject();if(!object)return;const next={};for(const input of e.target.querySelectorAll('input')){let value=input.type==='number'?Number(input.value):input.value;if(input.type==='number'&&!Number.isFinite(value)){status('Bitte gültige Zahlen eingeben.',true);return;}next[input.name]=input.name==='rotation'?value*Math.PI/180:value;}checkpoint();Object.assign(object,next);mark();objectList();draw();};
 $('arena-name').onchange=()=>{if(!$('arena-name').value.trim())return;checkpoint();map.arena_name=$('arena-name').value.trim();mark();};
 $('floor').onchange=()=>{checkpoint();map.floor_texture=$('floor').value;mark();loadImages();};
 $('apply-json').onclick=()=>{try{const next=JSON.parse($('json').value);if(next.arena_id!==map.arena_id)throw Error('Die Ausgangs-ID muss erhalten bleiben.');for(const group of groups)if(!Array.isArray(next[group]))throw Error('Objektliste fehlt: '+group);checkpoint();map=next;selected=null;mark();refresh();loadImages();}catch(error){status('JSON nicht übernommen: '+error.message,true);}};
 $('duplicate').onclick=()=>{const object=selectedObject();if(!object)return;checkpoint();const group=selected.group,copy=clone(object),items=map[group];copy.id=group==='trees'?'local-'+Date.now():Math.max(0,...items.map(o=>Number(o.id)||0))+1;copy.pos_x=Number(copy.pos_x)+2;copy.pos_z=Number(copy.pos_z)+2;items.push(copy);selected={group,index:items.length-1};mark();refresh();};
 $('delete').onclick=()=>{if(!selectedObject())return;checkpoint();map[selected.group].splice(selected.index,1);selected=null;mark();refresh();};
 $('undo').onclick=()=>{if(!history.length)return;future.push(clone(map));map=history.pop();selected=null;mark();refresh();loadImages();};$('redo').onclick=()=>{if(!future.length)return;history.push(clone(map));map=future.pop();selected=null;mark();refresh();loadImages();};
 canvas.onpointerdown=e=>{const p=world(e);let closest=null,best=2.8;for(const group of groups)for(const [index,o] of (map?.[group]||[]).entries()){const distance=Math.hypot(Number(o.pos_x)-p.x,Number(o.pos_z)-p.z);if(distance<best){best=distance;closest={group,index};}}selected=closest;if(selected){$('group').value=selected.group;const o=selectedObject();drag={start:p,x:Number(o.pos_x),z:Number(o.pos_z),snapshot:clone(map),moved:false};canvas.setPointerCapture(e.pointerId);}objectList();properties();draw();};
 canvas.onpointermove=e=>{const p=world(e);$('coordinates').textContent='X '+p.x.toFixed(2)+' m · Z '+p.z.toFixed(2)+' m';if(!drag)return;const o=selectedObject();if(!o)return;const snap=n=>$('snap').checked?Math.round(n*2)/2:Math.round(n*100)/100;o.pos_x=snap(drag.x+p.x-drag.start.x);o.pos_z=snap(drag.z+p.z-drag.start.z);drag.moved=drag.moved||o.pos_x!==drag.x||o.pos_z!==drag.z;draw();};
 function endDrag(){if(drag?.moved){history.push(drag.snapshot);if(history.length>60)history.shift();future=[];mark();properties();buttons();}drag=null;}
 canvas.onpointerup=endDrag;canvas.onpointercancel=endDrag;$('labels').onchange=$('collision').onchange=draw;
 window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
 for(const path of floorPaths)$('floor').add(new Option(path.split('/').pop(),path));
 Promise.all([request('/api/local-maps'),fetch('/models.json').then(r=>r.json())]).then(([list,models])=>{
   maps=list.maps;for(const item of maps)$('map-select').add(new Option(item.name,item.id));
   for(const model of models){const option=document.createElement('option');option.value=model.path;$('models').append(option);}
   if(!maps.length)throw Error('Noch keine Karten gesichert.');const initial=Number(new URLSearchParams(location.search).get('map'))||156;load(maps.some(m=>m.id===initial)?initial:maps[0].id);
 }).catch(error=>status(error.message,true));
})();
