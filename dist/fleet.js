import {fitSesTrim} from './ses-trim.js'
import {loadConcept} from './ses-source.js'
import {fitSesFront} from './ses-front.js'
import {fitSesRear} from './ses-rear.js'
import {fitSesCabin} from './ses-cabin.js'
import {fitSesBody} from './ses-body.js'
import {loadSides,dressSides} from './livery.js'
import {loadClassics,dressClassic} from './classics.js'
import {closeup} from './closeup.js'
import {applyFitment,fitFactoryWheels,preloadWheels} from './fitment.js'
import {baseTaxi,fitVariant,loadPanels} from './variants.js'
export {taxiNames,baseTaxi,rankKind,isTaxi} from './variants.js'
import {decals} from './decals.js'
import {createVehicle,preloadVehicles,setVehicleEnvironment} from './vehicles.js'
import {loadFinish,finishVehicle} from './finish.js'

let siyaya,cars,loading
const makers=new Map(),lights=[]
async function manufacturer(key,src){
  const name=key.charAt(0).toUpperCase()+key.slice(1)
  const m=await import(src)
  await m['preload'+name]()
  makers.set(key,m['create'+name])
  lights.push(m['set'+name+'Environment'])
}
export function loadFleet(){
  return loading??=Promise.all([
    loadConcept(),loadFinish(),preloadVehicles(),preloadWheels(),loadPanels(),loadSides(),loadClassics(),
    import('./siyaya.js').then(async mod=>{await mod.preloadSiyaya();siyaya=mod}),
    import('./openfleet.js').then(async mod=>{await mod.preloadOpenFleet();cars=mod}),
    ...['citi','polo','quest','hilux'].map(key=>manufacturer(key,'./'+key+'.js')
      .catch(err=>console.warn('Using the alternate '+key+' vehicle',err)))
  ])
}
let activePhotos=[null,null]
export function setReflections(street,probe){
  activePhotos=[street,probe]
  setVehicleEnvironment(street,probe)
  siyaya?.setSiyayaEnvironment(street,probe)
  cars?.setOpenFleetEnvironment(street,probe)
  for(const light of lights)light(street,probe)
}
export function reflections(){return activePhotos}
const fallback={citi:'hatch',polo:'hatch',quest:'sedan',hilux:'bakkie'}
export function vehicle(kind,color,hero=false,variant,setup){
  const requested=kind
  kind=baseTaxi(requested)
  let model
  if(kind==='siyaya'&&siyaya)model=siyaya.createSiyaya(color,hero)
  if(makers.has(kind))model=makers.get(kind)(color,variant)
  if(!model&&kind!=='taxi'&&!hero)model=cars?.createOpenCar(fallback[kind]||kind,color)
  if(!model)model=createVehicle(fallback[kind]||kind,color,hero,variant)
  decals(model,kind,hero)
  fitVariant(model,requested)
  if(hero){closeup(model,requested);fitFactoryWheels(model,requested)}
  if(kind==='taxi')dressSides(model,requested,hero)
  if(kind==='siyaya')dressClassic(model,requested,hero)
  if(requested==='taxi'&&hero){
    fitSesBody(model)
    fitSesFront(model)
    fitSesTrim(model)
    fitSesRear(model)
    fitSesCabin(model)
  }
  if(setup&&hero)applyFitment(model,setup)
  return finishVehicle(model)
}
