import {internalURL,validScript} from './storage.js'
import {tools,symbols,maxQuick} from './quick-options.js'

const $=id=>document.getElementById(id)
const isWindows=navigator.platform.startsWith('Win')
const windowsPath=file=>/^[A-Za-z]:/.test(file)
const runtimeFor=item=>item.mode==='wsl'?'WSL 기본 배포판 · Bash':!windowsPath(item.file)?'로컬 · Bash':/\.ps1$/i.test(item.file)?'Windows PowerShell':'Windows CMD'
const kind=item=>!item.mode||item.mode==='url'?'url':item.mode==='app'?'app':'script'
const defaultIcon=item=>kind(item)==='url'?'launch':kind(item)==='script'?'terminal':tools.get(item.target)[1]
const mark=item=>item.symbol||defaultIcon(item)
const description=item=>kind(item)==='url'?'링크':item.mode==='app'?'AO 기능':item.mode==='wsl'?'WSL 스크립트':'로컬 스크립트'
const targetText=item=>kind(item)==='url'?item.url:item.mode==='app'?tools.get(item.target)[0]:runtimeFor(item)+' · '+item.file
const isScript=item=>kind(item)==='script'
const visible=3

export function quickActions({current,saving,bridge,node,iconNode,action,link,tell,persist,showK9s,run}){
 const editor=$('linkDialog'),error=$('linkError'),confirmDialog=$('scriptDialog')
 const list=$('quickItems'),more=$('moreLink'),name=$('quickName'),target=$('quickTarget'),pick=$('pickQuick'),app=$('quickApp')
 let drafts,selected,owner,dragged
 function choose(item){
  const project=current()
  if(item.mode==='app'){
   if(!tools.has(item.target))return
   if(item.target==='k9s')showK9s()
   else $(item.target).click()
   return
  }
  if(isScript(item)){
   if(!validScript(item.mode,item.file))return
   if(bridge&&(item.mode==='wsl'?!isWindows:isWindows!==windowsPath(item.file))){
    tell('현재 운영체제에 맞는 스크립트 경로를 등록해 주세요.');return
   }
   $('scriptTitleText').textContent=item.label
   $('scriptMode').textContent=project.name+' · '+runtimeFor(item)
   $('scriptPath').textContent=item.file
   $('runScript').textContent=bridge?'실행':'미리보기 닫기'
   $('runScript').onclick=()=>{
    if(!confirmDialog.open||current()!==project||!project.links.includes(item))return
    confirmDialog.close()
    if(!bridge){tell('미리보기에서는 파일을 실행하지 않습니다.');return}
    run(item)
   }
   confirmDialog.showModal()
   return
  }
  const url=internalURL(item.url)
  if(!url)return
  if(!bridge||!window.runtime?.BrowserOpenURL){tell('미리보기 · '+url);return}
  if(confirm('기본 브라우저에서 이 주소를 열까요?\n'+url))window.runtime.BrowserOpenURL(url)
 }
 function button(item){
  const btn=link(mark(item),item.label,()=>{$('quickList').close();choose(item)})
  btn.title=item.label+' · '+targetText(item)
  btn.setAttribute('aria-label',item.label+' '+description(item))
  if(isScript(item))btn.classList.add('scriptKey')
  btn.oncontextmenu=e=>{e.preventDefault();$('quickList').close();openEditor(item)}
  return btn
 }
 function showAll(){
  $('allQuick').replaceChildren(...current().links.map(item=>{
   const b=button(item)
   b.append(node('small','truncate',isScript(item)?runtimeFor(item):item.mode==='app'?tools.get(item.target)[0]:new URL(item.url).hostname))
   return b
  }))
  $('quickList').showModal()
 }
 function draw(){
  const area=$('links'),items=current().links
  area.replaceChildren()
  if(!items.length)area.append(link('plus','빠른 실행 추가',()=>openEditor()))
  for(const item of items.slice(0,visible)){
   const b=button(item)
   if(item.target==='k9s'&&!area.querySelector('#k9s'))b.id='k9s'
   area.append(b)
  }
  if(items.length>visible)area.append(action('more','모든 빠른 실행',showAll,'moreQuick'))
 }

 // Editor drafts are separate from the live buttons. Switching types, reordering
 // or cancelling never touches a project's bindings or calls a launch handler.
 function draft(item={}){
  const mode=item.mode||'url'
  return {mode,label:mode==='app'&&item.label===tools.get(item.target)[0]?'':item.label||'',symbol:item.symbol,target:item.target||'system',
   route:mode==='wsl'?'wsl':'local',values:{url:item.url||'',local:'',wsl:'',...(item.file?{[mode]:item.file}:{})},
   fresh:!item.label}
 }
 function displayName(d){
  return d.label.trim()||(d.mode==='app'?tools.get(d.target)[0]:'새 버튼')
 }
 function preview(){
  const area=$('quickPreview')
  const width=$('quick').clientWidth
  area.style.maxWidth=width?width+'px':''
  area.replaceChildren()
  for(const d of drafts.slice(0,visible)){
   const sample=node('span','sampleKey')
   if(isScript(d))sample.classList.add('scriptKey')
   sample.append(iconNode(mark(d)),node('span','truncate',displayName(d)))
   area.append(sample)
  }
  if(drafts.length>visible)area.append(iconNode('more'))
  area.append(iconNode('plus'))
 }
 function updateName(){
  const i=drafts.indexOf(selected)
  list.children[i].querySelector('b').textContent=displayName(selected)
  $('quickLength').textContent=name.value.length+' / 10'
  preview()
 }
 function move(d,to){
  const from=drafts.indexOf(d)
  if(from<0||to<0||to>=drafts.length||from===to)return
  drafts.splice(from,1);drafts.splice(to,0,d)
  selected=d;render()
  list.children[to].focus()
 }
 function drawList(){
  list.replaceChildren()
  for(const [i,d] of drafts.entries()){
   const b=node('button','quickEntry'),words=node('span','quickWords')
   b.dataset.index=i
   b.setAttribute('aria-pressed',String(selected===d))
   b.title='끌어서 순서 변경 · Alt + ↑ / ↓'
   b.draggable=true
   words.append(node('b','truncate',displayName(d)),node('small','truncate',description(d)))
   b.append(iconNode(mark(d)),words,iconNode('grip'))
   b.onclick=()=>{selected=d;render();list.children[i].focus()}
   b.onkeydown=e=>{
    if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();move(d,i+(e.key==='ArrowUp'?-1:1))}
   }
   b.ondragstart=e=>{dragged=d;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',String(i))}
   b.ondragover=e=>{if(dragged){e.preventDefault();b.classList.toggle('dropTarget',dragged!==d)}}
   b.ondragleave=()=>b.classList.remove('dropTarget')
   b.ondrop=e=>{if(dragged){e.preventDefault();move(dragged,i);dragged=null}}
   b.ondragend=()=>{dragged=null;list.querySelectorAll('.dropTarget').forEach(el=>el.classList.remove('dropTarget'))}
   list.append(b)
  }
  const index=drafts.indexOf(selected)
  $('quickCount').textContent=drafts.length+' / '+maxQuick
  $('quickUp').disabled=index===0
  $('quickDown').disabled=index===drafts.length-1
  more.hidden=drafts.length>=maxQuick
  list.children[index].scrollIntoView({block:'nearest'})
 }
 function updateIcons(){
  const icons=$('quickIcons')
  icons.replaceChildren()
  const options=new Map(symbols)
  if(!options.has(defaultIcon(selected)))options.set(defaultIcon(selected),'기본 아이콘')
  for(const [key,label] of options){
   const b=action(key,label,()=>{
    selected.symbol=key===defaultIcon(selected)?undefined:key
    for(const child of icons.children)child.setAttribute('aria-pressed',String(child===b))
    drawList();preview()
   })
   b.setAttribute('aria-pressed',String(mark(selected)===key))
   b.dataset.symbol=key;icons.append(b)
  }
 }
 function clearError(){
  error.textContent=''
  for(const el of [name,target])el.removeAttribute('aria-invalid')
 }
 function render(){
  clearError()
  const d=selected,k=kind(d),mode=d.mode
  const wsl=mode==='wsl',url=k==='url',local=mode==='local'
  for(const b of editor.querySelectorAll('[data-kind]'))b.setAttribute('aria-pressed',String(k===b.dataset.kind))
  for(const b of editor.querySelectorAll('[data-route]'))b.setAttribute('aria-pressed',String(mode===b.dataset.route))
  $('quickRoute').hidden=k!=='script'||(!isWindows&&bridge&&!wsl)
  $('quickAppField').hidden=k!=='app'
  $('quickPathField').hidden=k==='app'
  pick.hidden=!local||!bridge?.ChooseScript
  for(const b of app.children)b.setAttribute('aria-pressed',String(d.target===b.dataset.tool))
  name.value=d.label||(k==='app'?tools.get(d.target)[0]:'')
  name.placeholder=k==='app'?tools.get(d.target)[0]:'사이드바에 표시할 이름'
  target.maxLength=url?350:1024
  target.value=d.values[mode]||''
  target.placeholder=url?'https://portal.internal':wsl?'/home/user/scripts/task.sh':isWindows?'C:\\scripts\\task.ps1':'/Users/user/scripts/task.sh'
  $('quickTargetLabel').textContent=url?'내부 주소':wsl?'WSL 파일 경로':'스크립트 파일'
  $('quickHelp').hidden=k==='app'
  $('quickHelp').textContent=url?'사내 주소만 사용할 수 있어요. 로그인 정보와 검색어는 제외해 주세요.':
   wsl?'기본 WSL 배포판에서 실행할 .sh 파일의 전체 경로를 입력하세요.':
   isWindows?'지원 파일은 .ps1, .bat, .cmd이며 실행 전에 확인해요.':'Bash로 실행할 .sh 파일의 전체 경로를 입력하세요.'
  drawList();updateName();updateIcons()
 }
 for(const [id,[label,icon]] of tools){
  const b=link(icon,label,()=>{selected.target=id;render()})
  b.dataset.tool=id
  app.append(b)
 }
 for(const b of editor.querySelectorAll('[data-kind]'))b.onclick=()=>{
  const mode=b.dataset.kind
  selected.mode=mode==='script'?selected.route:mode;render()
 }
 for(const b of editor.querySelectorAll('[data-route]'))b.onclick=()=>{
  selected.mode=selected.route=b.dataset.route;render()
 }
 name.oninput=()=>{selected.label=name.value;clearError();updateName()}
 target.oninput=()=>{selected.values[selected.mode]=target.value;clearError()}
 pick.onclick=async()=>{
  const d=selected
  pick.disabled=true
  try{
   const file=await bridge.ChooseScript()
   if(!file||!editor.open||d!==selected||d.mode!=='local')return
   d.values.local=file
   if(!d.label)d.label=file.split(/[\\/]/).pop().replace(/\.[^.]+$/,'').slice(0,10)
   render()
  }catch{if(d===selected)error.textContent='파일을 선택하지 못했어요. 전체 경로를 입력하세요.'}
  finally{pick.disabled=false}
 }
 function openEditor(item){
  owner=current()
  drafts=owner.links.map(draft)
  const index=owner.links.indexOf(item)
  if(index<0&&drafts.length<maxQuick)drafts.push(draft())
  selected=drafts[index<0?drafts.length-1:index]
  $('quickProject').textContent=owner.name
  $('quickSaveHint').textContent=saving()?'이 기기에 저장 · 경로는 평문으로 보관':'임시 설정 · 앱을 닫으면 사라져요'
  editor.showModal();render()
 }
 $('editLinks').onclick=()=>openEditor()
 editor.addEventListener('close',()=>{dragged=null})
 $('quickUp').onclick=()=>move(selected,drafts.indexOf(selected)-1)
 $('quickDown').onclick=()=>move(selected,drafts.indexOf(selected)+1)
 more.onclick=()=>{
  if(drafts.length>=maxQuick)return
  const blank=drafts.find(d=>d.fresh&&!d.label.trim()&&d.mode!=='app'&&!Object.values(d.values).some(Boolean))
  selected=blank||draft()
  if(!blank)drafts.push(selected)
  render();target.focus()
 }
 $('deleteQuick').onclick=()=>{
  const i=drafts.indexOf(selected)
  drafts.splice(i,1)
  if(!drafts.length)drafts.push(draft())
  selected=drafts[Math.min(i,drafts.length-1)]
  render()
 }
 function invalid(d,input,message){
  selected=d;render()
  error.textContent=message
  input.setAttribute('aria-invalid','true');input.focus()
 }
 $('saveLinks').onclick=()=>{
  if(current()!==owner)return
  const next=[]
  for(const d of drafts){
   const mode=d.mode,value=d.values[mode]?.trim(),label=d.label.trim()
   if(d.fresh&&!value&&!label&&mode!=='app')continue
   const base={label:displayName(d),...(d.symbol?{symbol:d.symbol}:{})}
   if(mode==='app'){next.push({...base,mode,target:d.target});continue}
   if(!label)return invalid(d,name,'사이드바에 표시할 이름을 입력하세요.')
   if(mode==='url'){
    const url=internalURL(value)
    if(!url)return invalid(d,target,'사설 IP, 단일 호스트명, .internal, .local, .corp, .lan 주소를 입력하세요.')
    next.push({...base,url})
   }else{
    if(!validScript(mode,value)||(bridge&&mode==='local'&&windowsPath(value)!==isWindows)){
     return invalid(d,target,mode==='wsl'?'WSL에서 /로 시작하는 .sh 파일 경로만 입력하세요.':isWindows?'드라이브 문자로 시작하는 .ps1, .cmd, .bat 경로를 입력하세요.':'/로 시작하는 .sh 파일 경로만 입력하세요.')
    }
    next.push({...base,mode,file:value})
   }
  }
  owner.links=next;draw();persist();editor.close()
 }
 return draw
}
