import {defaultQuick,tools,symbols,maxQuick} from './quick-options.js'
// Keep the saved format deliberately independent of terminal sessions, layout and GUI history.
const key='workroom.notebook.v1'
function savedTask(t){
 return {text:t.text,state:t.state,pin:t.pin,children:t.children.map(savedTask)}
}
export function serialize(projects,current,quotas){
 return JSON.stringify({version:1,active:projects.indexOf(current),quotas:quotas.slice(0,3),codexQuota:quotas[3]??null,
  projects:projects.map(p=>({name:p.name,quickVersion:2,links:p.links,tasks:p.tasks.map(savedTask),folders:p.folders.map(f=>({
   name:f.name,notes:f.notes.map(n=>({title:n.title,value:n.value}))
  })),folder:p.folder,index:p.index}))})
}
function check(ok){if(!ok)throw Error('Invalid notebook')}
const string=x=>typeof x==='string'
function readTask(t,child=false){
 check(string(t.text)&&[0,1,2].includes(t.state)&&Array.isArray(t.children)&&(!child||!t.children.length))
 return {text:t.text,state:t.state,pin:!!t.pin,children:t.children.map(c=>readTask(c,true))}
}
export async function readBook(bridge){
 const raw=bridge?.LoadNotebook?await bridge.LoadNotebook():localStorage.getItem(key)
 if(!raw)return
 const d=JSON.parse(raw)
 check((d.version===1||d.version===2&&bridge?.LoadNotebook)&&Array.isArray(d.projects)&&d.projects.length&&Number.isInteger(d.active)&&d.projects[d.active])
 check(Array.isArray(d.quotas)&&[3,4].includes(d.quotas.length)&&d.quotas.every(x=>x===null||Number.isFinite(x)&&x>=0&&x<=100))
 const codex=d.codexQuota??d.quotas[3]??null
 check(codex===null||Number.isFinite(codex)&&codex>=0&&codex<=100)
 const projects=d.projects.map(p=>{
  check(string(p.name)&&Array.isArray(p.folders)&&p.folders.length)
  const folders=p.folders.map(f=>{
   check(string(f.name)&&Array.isArray(f.notes)&&f.notes.length)
   return {name:f.name,notes:f.notes.map(n=>{check(string(n.title)&&string(n.value));return {title:n.title,value:n.value}})}
  })
  check(Number.isInteger(p.folder)&&Number.isInteger(p.index)&&folders[p.folder]?.notes[p.index])
  return {name:p.name,links:readLinks(p.links,p.quickVersion),tasks:p.tasks.map(t=>readTask(t)),folders,folder:p.folder,index:p.index}
 })
 return {projects,active:d.active,migrate:d.version===1&&!!bridge?.SaveNotebook,quotas:[...d.quotas.slice(0,3),codex]}
}
export async function writeBook(bridge,data){
 if(bridge?.SaveNotebook)return bridge.SaveNotebook(data)
 if(data)localStorage.setItem(key,data)
 else localStorage.removeItem(key)
}

export function internalURL(raw){
 try{
  const u=new URL(raw)
  if(!/^https?:$/.test(u.protocol)||u.username||u.password||u.search||u.hash)return ''
  const h=u.hostname
  if(/^(?:[a-z][a-z0-9-]*|[a-z0-9.-]+[.](?:internal|local|corp|lan)|(?:127|10)[.].*|192[.]168[.].*|172[.](?:1[6-9]|2[0-9]|3[01])[.].*)$/i.test(h)){
   if(/^[0-9]/.test(h)&&!/^([0-9]+[.]){3}[0-9]+$/.test(h))return ''
   return u.href
  }
 }catch{}
 return ''
}
export function validScript(mode,file){
 if(!string(file)||file.length>1024||/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(file)||file.trim()!==file)return false
 if(mode==='wsl'||(mode==='local'&&file.startsWith('/'))){
  return file.startsWith('/')&&file.endsWith('.sh')&&!file.includes('\\')&&!file.slice(1).split('/').some(k=>!k||k==='..'||k==='.')
 }
 if(mode!=='local'||!/^[A-Za-z]:\\/i.test(file)||/[:<>"|?*\/]/.test(file.slice(2))||file.slice(3).split('\\').some(k=>!k||k==='..'||k==='.'))return false
 return /\.ps1$/i.test(file)||(/\.(cmd|bat)$/i.test(file)&&!/[!^&%()]/.test(file))
}
export function readLinks(links,version){
 const out=version===2?[]:[defaultQuick()]
 if(!Array.isArray(links))return out
 for(const item of links.slice(0,maxQuick-out.length)){
  if(!item||!string(item.label))continue
  const label=item.label.trim().slice(0,10)
  if(!label)continue
  const base={label}
  if(symbols.has(item.symbol))base.symbol=item.symbol
  if(item.mode==='app'&&tools.has(item.target))out.push({...base,mode:'app',target:item.target})
  else if(item.mode&&validScript(item.mode,item.file))out.push({...base,mode:item.mode,file:item.file})
  else if(!item.mode&&string(item.url)&&internalURL(item.url))out.push({...base,url:internalURL(item.url)})
 }
 return out
}
