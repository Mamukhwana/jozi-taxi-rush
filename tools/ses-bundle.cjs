/* Build the stand-alone Ses'fikile using the current dist files. 
   node tools/ses-bundle.cjs [output.html]   (override project with SES_DIST)
   Dependency: esbuild (npm install --no-save esbuild). */
'use strict'
const path=require('node:path'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const esbuild=require('esbuild')
const dist=path.resolve(process.env.SES_DIST||path.join(__dirname,'../dist'))
const smoke=process.argv.includes('--smoke')
const destination=process.argv.slice(2).find(v=>!v.startsWith('--'))||(smoke?'/tmp/ses-test.html':'Sesfikile-Drive.html')
const files=fs.readdirSync(dist)
const read=(name)=>fs.readFileSync(path.join(dist,name),'utf8')
const mime={'.woff2':'font/woff2','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.bin':'application/octet-stream','.glb':'model/gltf-binary','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg','.txt':'text/plain;charset=utf-8','.js':'text/plain;charset=utf-8','.html':'text/html;charset=utf-8'}
const packed=new Map()
for (const name of files) {
  if(!/^[\w.-]+$/.test(name)||!mime[path.extname(name)]||/\.(html|js)$/.test(name)&&!['newtown.js','city3d-data.js'].includes(name))continue
  packed.set(name,fs.readFileSync(path.join(dist,name)))
}
function inline(name){
  if(!packed.has(name))throw Error('Missing inline file '+name)
  return 'data:'+mime[path.extname(name)]+';base64,'+packed.get(name).toString('base64')
}
const trim=name=>name.replace(/^\.\//,'')
function css(text){
  return text.replace(/url\(\s*(['"]?)([^\s'")]+)\1\s*\)/gi,(all,q,item)=>/^(data:|#)/.test(item)?all:'url("'+inline(trim(item))+'")')
}
const credits=css(read('credits.html')).replace(/<a href="\.\/">.*?<\/a>/,'Jozi Taxi Rush')
  .replace(/href="\.\/?([^/"]+)"/g,'href="$1"')
  .replace(/href="([^"]+)"/g,(all,link)=>{
    if(/^https?:/.test(link))return all+' target="_blank" rel="noopener noreferrer"'
    const item=trim(link)
    if(!packed.has(item))throw Error('Missing credit reference '+item)
    return 'href="@@'+item+'@@"'
  })
packed.set('credits.html',Buffer.from(credits))
const transform=(s,name)=>{
  if(name==='activity.js')return `
    export function activity(){return {flush(){},update(){},reset(){}}}
    export function activityControl(){return '<input type="checkbox" id="sharePlay" hidden disabled><p>Offline demo · Your profile and trips stay in this browser.</p>'}`
  if(name==='insights.js')return 'export function insights(){}'
  if(name==='career.js')s=s.replace(/export async function league\([\s\S]*?\n\}/,`
    export async function league(action,info={}){
      if(action==='identity'||action==='register')return {admin:false}
      throw Error('Offline demo')
    }`).replaceAll('crypto.randomUUID()', '__sesDriverId()')
  if(name==='game.js')s=s
    .replace('Both names sync to the game server for this browser’s profile. Weekly standings show your driver number.','Your profile applies only to this demo.')
    .replace('Standard driver  ·  0.5% licence draw','Offline driver  ·  Local trip history')
    .replace("Press L to see your city rank.","Press L to see your local scoreboard.")
    .replace(/(info\+=')<p>Licence draw · [^\n]+/,"$1<p>The online licence draw is unavailable in the demo. You can buy the licence using your earnings.</p>'")
    .replace(/href="\.\/(city3d-data\.js|credits\.html)"/g,(_,file)=>'href="\'+__sesAsset(\''+file+'\')+\'"')
  if(name==='gallery.js')s=s.replace("const file='look-'+letter.toLowerCase()+'.webp'","const file=__sesAsset('look-'+letter.toLowerCase()+'.webp')")
  if(name==='vehicles.js')s=s.replace('img.src=compactFile(path)','img.src=__sesAsset(compactFile(path))')
  if(name==='architecture.js')s=s.replace('image.src=src;', 'image.src=__sesAsset(src);')
  if(name==='fleet.js')s=s.replace(/import\(src\)/,`({
      './citi.js':()=>import('./citi.js'),'./polo.js':()=>import('./polo.js'),
      './quest.js':()=>import('./quest.js'),'./hilux.js':()=>import('./hilux.js')
    })[src]()`)
  s=s.replace(/\bnew\s+URL\s*\(([^;\n]*?),\s*import\.meta\.url\s*\)/g,'__sesURL($1)')
    .replaceAll("import.meta.url.startsWith('file:')","false")
    .replace(/\blocalStorage\./g,'__sesStorage.')
    .replace(/\bcrypto\.randomUUID\(\)/g,'__sesDriverId()')
  if(name!=='three.module.js'){
    s=s.replace(/\bfetch\(/g,'__sesFetch(')
    if(/import\.meta|\/api\/mageza|sendBeacon/.test(s))throw new Error('Check offline references in '+name)
  }
  return s
}
// Resources are inert data blocks and turn into local blob URLs on first
// use. Do not allocate both the desktop and compact texture sets on a phone.
const helpers=String.raw`
globalThis.SESFIKILE_DEMO=true;
const __sesURLs=new Map(),__sesSaved=new Map(),__sesNS='sesfikile-offline-v1-';
const __sesStorage={
  getItem(k){try{return localStorage.getItem(__sesNS+k)??__sesSaved.get(k)??null}catch{return __sesSaved.get(k)??null}},
  setItem(k,v){__sesSaved.set(k,String(v));try{localStorage.setItem(__sesNS+k,String(v))}catch{}}
};
function __sesDriverId(){
  if(globalThis.crypto?.randomUUID)return crypto.randomUUID();
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
function __sesAsset(value){
  const name=String(value).replace(/^\.\//,'');
  if(/^(blob:|data:)/.test(name))return name;
  if(__sesURLs.has(name))return __sesURLs.get(name)
  const script=document.getElementById('ses-pack-'+name);
  if(!script)throw new Error('Missing offline file '+name);
  const encoded=script.textContent;
  let bytes;
  if(Uint8Array.fromBase64)bytes=Uint8Array.fromBase64(encoded);
  else {
    const raw=atob(encoded);bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  }
  const data=name==='credits.html'?new TextDecoder().decode(bytes).replace(/@@([\w.-]+)@@/g,(_,id)=>__sesAsset(id)):bytes;
  const url=URL.createObjectURL(new Blob([data],{type:script.dataset.mime}));
  __sesURLs.set(name,url);script.remove();return url
}
function __sesURL(value){return new URL(__sesAsset(value))}
function __sesFetch(value,opts){return fetch(__sesAsset(value),opts)}
`
async function build(){
  let html=read('index.html')
  if(!smoke){
    assert(files.includes('inspection.js')&&files.includes('inspection.css'),'Inspection files still pending')
    assert(read('game.js').includes('inspection.js'),'Call inspection from game.js before building the final bundle')
  }
  if(files.includes('inspection.css')&&!/href=["'](?:\.\/)?inspection\.css/.test(html))html=html.replace('</head>','<link rel="stylesheet" href="inspection.css"></head>')
  const styles=new Set()
  html=html.replace(/<link\b[^>]*>/gi,tag=>{
    const file=trim(tag.match(/\bhref=["']([^"']+)/i)?.[1]||'')
    if(/rel=["'](?:preload|modulepreload|prefetch)["']/.test(tag))return ''
    if(/rel=["']icon["']/.test(tag))return '<link rel="icon" href="'+inline(file)+'">'
    if(!/rel=["']stylesheet["']/.test(tag))throw Error('Unbundled header '+tag)
    styles.add(file)
    return '<style data-style="'+file+'">'+css(read(file))+'</style>'
  })
  const entries=[]
  html=html.replace(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>\s*<\/script>/gi,(_,src)=>{
    entries.push(trim(src));return ''
  })
  assert(entries.includes('game.js'),'missing entry point')
  html=html.replace(/\bsrc=(["'])([^"']+)\1/g,(all,q,item)=>item.startsWith('data:')?all:'src="'+inline(trim(item))+'"')
  const result=await esbuild.build({
    absWorkingDir:dist,stdin:{contents:entries.map(file=>'import '+JSON.stringify('./'+file)).join(';'),resolveDir:dist,sourcefile:'ses-entry.js'},
    plugins:[{name:'ses-local',setup(b){b.onLoad({filter:/\.js$/},args=>({contents:transform(fs.readFileSync(args.path,'utf8'),path.basename(args.path)),loader:'js'}))}}],
    bundle:true,write:false,metafile:true,format:'esm',platform:'browser',target:'es2022',charset:'utf8',legalComments:'inline',
    minifyWhitespace:true,logLevel:'silent'
  })
  if(result.warnings.length)throw Error(result.warnings.map(w=>w.text).join('\n'))
  const modules=Object.keys(result.metafile.inputs)
  for(const k of ['game.js','three.module.js','world.js','software.js','garage.js','cockpit.js','fleet.js','polo.js','citi.js','hilux.js','quest.js','siyaya.js','openfleet.js',...smoke?[]:['inspection.js']])assert(modules.includes(k),'missing module '+k)
  assert(!modules.includes('_worker.js'))
  for(const meta of Object.values(result.metafile.outputs))assert.equal(meta.imports.length,0,'unbundled imports')
  const js=result.outputFiles[0].text
  assert(!/\bimport\s*\(|import\.meta|\/api\/mageza|navigator\.sendBeacon/.test(js),'Unresolved import or service call')
  const runtime='(async()=>{\n"use strict";\n'+helpers+'\n'+js+'\n})().catch(error=>{console.error(error);const p=document.createElement("p");p.setAttribute("role","alert");p.style.cssText="position:fixed;inset:12px auto auto 12px;background:#171919;padding:12px;color:#fff;z-index:2147483647;font:16px sans-serif";p.textContent="The offline game could not start. "+error.message;document.body.append(p)})'
  const safe=runtime.replace(/<\/script/gi,'<\\/script')
  new vm.Script(safe,{filename:'Sesfikile-Drive.js'})
  const resources=[...packed].map(([name,bytes])=>'<script type="application/octet-stream" data-mime="'+mime[path.extname(name)]+'" id="ses-pack-'+name+'">'+bytes.toString('base64')+'</script>').join('\n')
  assert(/<\/body>/i.test(html))
  html=html.replace(/<\/body>/i,()=>resources+'\n<script id="ses-offline-game">'+safe+'</script>\n</body>')
  fs.mkdirSync(path.dirname(destination),{recursive:true})
  const staged=destination+'.'+process.pid+'.tmp'
  fs.writeFileSync(staged,html)
  fs.renameSync(staged,destination)
  console.log(JSON.stringify({destination,modules:modules.length,inspection:modules.includes('inspection.js'),taxi:modules.filter(k=>k.startsWith('ses-')&&k!=='ses-entry.js'),stylesheets:[...styles],embedded:packed.size,bytes:Buffer.byteLength(html)}))
}
build().catch(e=>{console.error(e.errors||e);process.exitCode=1})
