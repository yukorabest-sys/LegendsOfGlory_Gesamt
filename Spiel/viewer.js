import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
const $=id=>document.getElementById(id),canvas=$('viewport');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.01,200);
scene.add(new THREE.HemisphereLight(0xfff2d5,0x453c28,2.1));
const key=new THREE.DirectionalLight(0xffe6bc,3.2);key.position.set(3,6,5);scene.add(key);
const fill=new THREE.DirectionalLight(0xb9cbd9,1.3);fill.position.set(-4,3,-2);scene.add(fill);
const root=new THREE.Group();scene.add(root);
const platform=new THREE.Mesh(new THREE.CylinderGeometry(1.7,1.85,.12,80),new THREE.MeshStandardMaterial({color:0x493a26,roughness:.95,metalness:.1}));platform.position.y=-.08;scene.add(platform);
const draco=new DRACOLoader().setDecoderPath('/assets/vendor/draco/gltf/');
const loader=new GLTFLoader().setDRACOLoader(draco);let inventory=[],model,mixer,actions=[],clip=null,request=0,playing=true,yaw=.4,pitch=.12,distance=5.8,dragging=false,px=0,py=0;
const clock=new THREE.Clock();
function fit(){const b=$('stage').getBoundingClientRect();renderer.setSize(b.width,b.height,false);camera.aspect=b.width/b.height;camera.updateProjectionMatrix();}
function cameraPosition(){camera.position.set(Math.sin(yaw)*distance,1.1+Math.sin(pitch)*distance,Math.cos(yaw)*distance);camera.lookAt(0,1.1,0);}
function reset(){yaw=.4;pitch=.12;distance=5.8;cameraPosition();}
function populate(){const term=$('search').value.toLowerCase(),selected=$('model').value;$('model').innerHTML='';for(const item of inventory){if(term&&!item.path.toLowerCase().includes(term))continue;const option=document.createElement('option');option.value=item.path;option.textContent=item.path.replace('assets/models/','').replace('assets/modele/objekte/','Objekte/');option.selected=item.path===selected;$('model').appendChild(option);}}
function animateClip(name){if(!mixer)return;actions.forEach(a=>a.stop());clip=actions.find(a=>a.getClip().name===name)||null;if(clip){clip.reset().setLoop(THREE.LoopRepeat,Infinity).play();}}
function dispose(root){root.traverse(o=>{if(o.geometry)o.geometry.dispose();for(const material of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){for(const value of Object.values(material))if(value?.isTexture)value.dispose();material.dispose();}});}
async function load(path){
 const ticket=++request,item=inventory.find(i=>i.path===path);$('error').textContent='';$('status').textContent='Lade '+path+' …';
 try{
  const gltf=await loader.loadAsync('/'+encodeURI(path));if(ticket!==request){dispose(gltf.scene);return;}
  if(mixer){mixer.stopAllAction();mixer.uncacheRoot(model);}if(model){root.remove(model);dispose(model);renderer.renderLists.dispose();}
  model=gltf.scene;model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3());
  const scale=2.3/Math.max(size.x,size.y,size.z,.01);model.scale.multiplyScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);root.add(model);
  mixer=new THREE.AnimationMixer(model);actions=gltf.animations.map(c=>mixer.clipAction(c));$('animation').innerHTML='<option value="">Keine Animation</option>';
  for(const a of gltf.animations){const option=document.createElement('option');option.value=option.textContent=a.name;$('animation').appendChild(option);}
  const initial=gltf.animations.find(c=>/idle/i.test(c.name))||gltf.animations[0];if(initial){$('animation').value=initial.name;animateClip(initial.name);}
  $('meta').replaceChildren();for(const line of [path,((item?.bytes||0)/1e6).toFixed(2)+' MB',gltf.animations.length+' Animationen',gltf.animations.map(c=>c.name).join(' · ')]){const div=document.createElement('div');div.textContent=line;$('meta').appendChild(div);}
  $('status').textContent='Geladen: '+path.split('/').pop()+(initial?' · '+initial.name:'');reset();
 }catch(e){if(ticket!==request)return;$('error').textContent='Modell konnte nicht geladen werden: '+e.message;$('status').textContent='Ladefehler: '+path;}
}
$('model').addEventListener('change',()=>load($('model').value));$('search').addEventListener('input',populate);$('animation').addEventListener('change',()=>{animateClip($('animation').value);$('status').textContent='Animation: '+($('animation').value||'Keine Animation');});
$('pause').addEventListener('click',()=>{playing=!playing;$('pause').textContent=playing?'Anhalten':'Abspielen';});$('reset').addEventListener('click',reset);
canvas.addEventListener('pointerdown',e=>{dragging=true;px=e.clientX;py=e.clientY;canvas.setPointerCapture(e.pointerId);});canvas.addEventListener('pointermove',e=>{if(!dragging)return;yaw-=(e.clientX-px)*.009;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-py)*.006,-.08,1.1);px=e.clientX;py=e.clientY;cameraPosition();});canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('pointercancel',()=>dragging=false);canvas.addEventListener('wheel',e=>{e.preventDefault();distance=THREE.MathUtils.clamp(distance+e.deltaY*.005,2.5,15);cameraPosition();},{passive:false});
window.addEventListener('resize',fit);fit();reset();
function tick(){requestAnimationFrame(tick);const dt=Math.min(.05,clock.getDelta());if(playing&&mixer)mixer.update(dt);renderer.render(scene,camera);}tick();
try{inventory=await fetch('/models.json').then(r=>r.json());inventory.sort((a,b)=>{const weight=p=>p.includes('priscus_tier1_full')?-5:p.includes('_full.glb')?-3:p.includes('gladius')?-2:0;return weight(a.path)-weight(b.path)||a.path.localeCompare(b.path);});populate();if(inventory.length){$('model').value=inventory[0].path;load(inventory[0].path);}}catch(e){$('error').textContent='Modellbestand nicht geladen: '+e.message;}