// Wheel pivots are the original model's rotating, steering axle centres.
// Change only their geometry and material, never the drive controller.
import {dressSesWheel,hasSesTyre} from './ses-wheel.js'
import {tooling,wheelFinish} from './rims.js'
export {fitFactoryWheels,preloadWheels} from './rims.js'

export const rimNames=Object.freeze({factory:'Factory',mesh:'Chrome mesh',sport:'Black sport',dish:'Deep dish'})
export const dropNames=Object.freeze({factory:'Factory',street:'−40 mm',low:'−75 mm'})
export const dropMetres=key=>key==='low'?.075:key==='street'?.04:0

const profiles=new WeakMap(),elevations=new WeakMap()
const shaft=/^(?:tyre|(?:front|rear)-(?:left|right))$/

// Offset the suspended components only. Tyres and the contact shadow never
// move vertically. The damage system can add marks while the door is open.
function rideHeight(part,delta){
  if(part.name!=='Passenger entrance'&&(!part.isMesh||!part.name||shaft.test(part.name)))return
  if(!elevations.has(part))elevations.set(part,part.position.y)
  part.position.y=elevations.get(part)-delta
}
export function applyFitment(root,setup={},door){
  let profile=profiles.get(root)
  if(!profile){
    const wheels=root.children.filter(m=>shaft.test(m.name))
    if(wheels.length!==4)return root
    const originals=wheels.map(mesh=>({mesh,geometry:mesh.geometry,material:mesh.material,x:mesh.scale.x}))
    profile={originals}
    profiles.set(root,profile)
    root.addEventListener('childadded',e=>rideHeight(e.child,root.userData.dropMetres||0))
  }
  const rim=Object.hasOwn(rimNames,setup?.rim)?setup.rim:'factory'
  const drop=Object.hasOwn(dropNames,setup?.drop)?setup.drop:'factory'
  const amount=dropMetres(drop)
  if(door){
    if(!elevations.has(door))elevations.set(door,[door.top,door.step])
    const [top,step]=elevations.get(door)
    door.top=top-amount;door.step=step-amount
  }
  if(profile.drop!==drop){
    root.userData.dropMetres=amount
    for(const m of root.children)rideHeight(m,amount)
    profile.drop=drop
  }
  if(profile.rim!==rim){
    for(const {mesh,geometry,material,x} of profile.originals){
      const factory=rim==='factory'
      mesh.geometry=factory?geometry:tooling(rim,mesh.position.y,rim==='mesh'&&hasSesTyre(mesh))
      mesh.scale.x=factory?x:Math.sign(mesh.position.x)
      mesh.material=factory?material:wheelFinish
      dressSesWheel(mesh,wheelFinish)
    }
    profile.rim=rim
  }
  root.userData.fitment={rim,drop}
  return root
}
