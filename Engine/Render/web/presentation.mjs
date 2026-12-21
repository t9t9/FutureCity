// For portable Three.js materials / TSL scenes. Use openBackend instead for
// existing ShaderMaterial or onBeforeCompile passes requiring WebGLRenderer.
// Imported separately so legacy bundles don't ship a second Three renderer.
import {WebGPURenderer} from 'three/webgpu';

export async function createPresentation(canvas,{preferGPU=true,onCanvas,onReady,onFailure,options={}}={}){
  let current,stopped=false,transition=null;
  async function mount(target,forceWebGL){
    const next=new WebGPURenderer({...options,canvas:target,forceWebGL});
    try{await next.init()}
    catch(error){
      if(forceWebGL)throw error;
      const replacement=target.cloneNode(false);
      target.replaceWith(replacement);onCanvas?.(replacement);
      return mount(replacement,true);
    }
    if(stopped){next.dispose();return}
    current=next;
    next.onDeviceLost=event=>{
      if(stopped||next!==current||transition)return;
      event.originalEvent?.preventDefault?.();
      // A canvas cannot change context types after creation.
      const replacement=target.cloneNode(false);
      target.replaceWith(replacement);
      current=null;
      next.dispose();
      onCanvas?.(replacement);
      transition=mount(replacement,true).catch(error=>{
        if(onFailure)onFailure(error);else console.error(error);
      }).finally(()=>{transition=null});
    };
    onReady?.(next);
  }
  await mount(canvas,!preferGPU||!globalThis.isSecureContext||!navigator.gpu);
  return {
    get renderer(){return current},
    get api(){return current?(current.backend.isWebGPUBackend?'webgpu':'webgl2'):'offline'},
    render(scene,camera){current?.render(scene,camera)},
    dispose(){stopped=true;current?.dispose();current=null}
  };
}
