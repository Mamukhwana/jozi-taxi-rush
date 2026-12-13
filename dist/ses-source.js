// Original approval view supplied for the chrome-mesh Ses’fikile.
// Used as source material for its vinyl, optics and the comparison pane.
let picture,ready
export function conceptImage(){return picture||null}
export function loadConcept(){
  if(typeof Image==='undefined')return Promise.resolve()
  return ready??=(async()=>{
    const img=new Image(),url=new URL('./ses-chrome.webp',import.meta.url)
    img.src=url.protocol==='file:'?decodeURIComponent(url.pathname):url.href
    try{
      if(img.decode)await img.decode()
      else if(!img.complete)await new Promise((ok,no)=>{img.onload=ok;img.onerror=no})
      if(img.width===1344&&img.height===858)picture=img
    }catch{} // Meshes retain their fallback finishes if this plate is missing.
  })()
}
