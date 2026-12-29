import {lagerInitChar3dScene} from './lager_char_3d_scene.js';
const state=window.LocalGame;
if(document.getElementById('char-3d-container')){
  try{
    const view=await lagerInitChar3dScene({trainingTier:state.training,animMode:'idle'});
    await view.loadCharacterModel(state.character);
  }catch(error){document.getElementById('portrait-error').textContent='Figur konnte nicht geladen werden: '+error.message;console.error(error);}
}
// Form submissions remain usable even when WebGL is unavailable.
for(const form of document.forms){form.addEventListener('submit',()=>{for(const button of form.querySelectorAll('button')){button.disabled=true;button.textContent='Wird gespeichert …';}});}
