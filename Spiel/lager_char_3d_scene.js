/* Local replacement for a dynamically imported module absent from the extraction. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {DRACOLoader} from 'three/addons/loaders/DRACOLoader.js';
export async function lagerInitChar3dScene(config={}) {
  const container=document.getElementById('char-3d-container');if(!container)return null;
  const canvas=document.createElement('canvas');canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';container.replaceChildren(canvas);
  const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(32,1,.01,100);camera.position.set(.1,1.3,5.1);camera.lookAt(0,1.15,0);
  scene.add(new THREE.HemisphereLight(0xffefd7,0x423323,2));const light=new THREE.DirectionalLight(0xffe6c1,3.3);light.position.set(-3,6,5);scene.add(light);const rim=new THREE.DirectionalLight(0xb9c9dc,1.1);rim.position.set(4,3,-3);scene.add(rim);
  const loader=new GLTFLoader().setDRACOLoader(new DRACOLoader().setDecoderPath('/assets/vendor/draco/gltf/')),clock=new THREE.Clock();let model,mixer,serial=0;
  function resizeChar3D(){const rect=container.getBoundingClientRect();const w=rect.width||300,h=rect.height||450;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  function dispose(root){root.traverse(o=>{if(o.geometry)o.geometry.dispose();for(const m of o.material?(Array.isArray(o.material)?o.material:[o.material]):[]){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}});}
  async function loadCharacterModel(name){
    const ticket=++serial,id=String(name||'priscus').toLowerCase(),char=id.includes('magnus')?'magnus':id.includes('versus')?'versus':id.includes('valeria')?'valerias':'priscus',tier=Math.max(1,Math.min(3,Number(config.trainingTier)||1));
    const base=char==='versus'&&tier===3?'versus':char+'_tier'+tier;
    const path='/assets/models/'+char+'_tier'+tier+'/'+base+'_full.glb';
    const gltf=await loader.loadAsync(path);if(ticket!==serial){dispose(gltf.scene);return;}
    if(model){scene.remove(model);if(mixer)mixer.stopAllAction();dispose(model);}
    model=gltf.scene;model.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3()),center=box.getCenter(new THREE.Vector3()),scale=2.3/Math.max(size.y,.01);model.scale.multiplyScalar(scale);model.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);model.rotation.y=.18;scene.add(model);
    mixer=new THREE.AnimationMixer(model);const clip=gltf.animations.find(c=>c.name===(config.animMode||'idle'))||gltf.animations[0];if(clip)mixer.clipAction(clip).play();resizeChar3D();
  }
  const observer=new ResizeObserver(resizeChar3D);observer.observe(container);resizeChar3D();
  function loop(){if(!canvas.isConnected){observer.disconnect();renderer.dispose();return;}requestAnimationFrame(loop);const dt=Math.min(.05,clock.getDelta());if(mixer)mixer.update(dt);if(container.getBoundingClientRect().width)renderer.render(scene,camera);}loop();
  return{loadCharacterModel,resizeChar3D,lagerSpawnSwitchParticles:()=>{}};
}
