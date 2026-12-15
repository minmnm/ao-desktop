const paths={stack:'M2 7 12 2l10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',app:'M8 8h13v12H8zM4 16H2V3h13v2',split:'M2 4h20v16H2zM9 4v16M15 4v16',lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',home:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',wave:'M1 12h5l4-9 4 18 4-9h5',claude:'M12 2v20M2 12h20M5 5l14 14M5 19 19 5M8 3l8 18M3 16l18-8M3 8l18 8M8 21l8-18',code:'M4 3h16v18H4zM9 8h6v8H9z',launch:'M14 4h6v6M20 4 10 14M10 5H4v15h15v-6',terminal:'M2 4h20v16H2zM6 9l3 3-3 3m7 0h4',note:'M4 3h16v12l-6 6H4zM14 21v-6h6M8 8h8M8 12h4',cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10',panel:'M3 4h18v16H3zM9 4v16',max:'M9 4H4v5M15 4h5v5M20 15v5h-5M9 20H4v-5',min:'M4 9h5V4m6 0v5h5m0 6h-5v5M9 20v-5H4',done:'M5 12l5 5L20 6',arrow:'M12 20V4m-7 7 7-7 7 7',spark:'M12 2q0 10 10 10-10 0-10 10 0-10-10-10 10 0 10-10z'}
const icon=k=>'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[k]+'"/></svg>'
import {createDockview,themeDark} from 'dockview'
import {Terminal} from '@xterm/xterm'
import {FitAddon} from '@xterm/addon-fit'
import {UnicodeGraphemesAddon} from '@xterm/addon-unicode-graphemes'
const $=id=>document.getElementById(id)
Object.assign(paths,{grip:'M9 5h.1M15 5h.1M9 12h.1M15 12h.1M9 19h.1M15 19h.1',grid:paths.home,reset:'M4 5v6h6M4 11a8 8 0 1 1 1 6',save:'M4 3h13l4 4v14H4zM8 3v6h8V3M8 21v-7h9v7'})
import {updateControls} from './updates.js'
import {panelDrag} from './panel-drag.js'
import {wireIME} from './ime.js'
import {connectPipes} from './terminal-pipes.js'
import {rich} from './rich.js'
import {formatExample} from './example.js'
import {remoteTool,sendRemote} from './remote-chat.js'
import {claudeBudget,claudeDraft,agents,detect,detectScreen,chatScreen,canSend,limits,conversation,resources,recordSend,activity,reviewing} from './screen.js'
import {framedTool,paneBounds,panelTool,isPi,piThinkingCell,piStyleKey,piSentPrompt,transcriptSlice,markPiRows,piComposer,openComposer,terminalDraft} from './terminal-chat.js'
import {marks} from './brands.js'
import {reflow,resizeSidebar} from './resizers.js'
import {quickActions} from './quick.js'
import {monitor} from './visuals.js'
import {recordActivity,timeline} from './timeline.js'
import {presets} from './presets.js'
Object.assign(paths,{
 projectCheck:'m5 12 4 4L19 6',
 rail:'M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM9 4v16',
 folder:'M2.5 7V5a2 2 0 0 1 2-2H10l2 3h8a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7zm0 2H22',
 columns:'M3 4h18v16H3zM12 4v16',layout:'M3 4h18v16H3zM14 4v16M3 12h18',
 next:'m9 6 6 6-6 6',down:'m6 9 6 6 6-6',box:paths.cube,
 cpu:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3m4 4h3m-3 6h3M9 19v3m6-3v3M2 9h3m-3 6h3',
 memory:'M2 6h20v12H2zM6 10v3m4-3v3m4-3v3m4-3v3M2 16h20m-14 2v2m8-2v2',
 book:'M12 6C9 4 6 4 2 5v14c4-1 7-1 10 1 3-2 6-2 10-1V5c-4-1-7-1-10 1v14',
 keyboard:'M2 5h20v14H2zM6 9h.1m4 0h.1m4 0h.1m4 0h.1M6 12h.1m4 0h.1m4 0h.1m4 0h.1M8 15h8',
 clock:'M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0M12 7v5l3 2',close:'m6 6 12 12M18 6 6 18',plus:'M5 12h14M12 5v14',
 play:'M7 4 20 12 7 20Z',right:'M4 12h16m-6-6 6 6-6 6',stop:'M6 6h12v12H6z'
})
paths.options='M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m6 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0'
Object.assign(paths,{timeline:'M3 5h8M7 12h13M3 19h12M16 5h5M19 19h2',bell:'M18 9a6 6 0 0 0-12 0c0 5-2 6-2 8h16c0-2-2-3-2-8M10 20q2 3 4 0'})
const icons=el=>el.querySelectorAll('[data-i]').forEach(e=>e.innerHTML=icon(e.dataset.i))
Object.assign(paths,{rows:'M3 4h18v16H3zM3 12h18',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',edit:'m4 16 13-13 4 4L8 20l-5 1zM14 6l4 4',check:'M20 11v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h9M8 11l4 4 9-11',return:'M20 5v10H4m6-6-6 6 6 6',star:'m12 2 3.1 6.4 7 1-5.1 5 1.2 7L12 18l-6.2 3.4 1.2-7-5.1-5 7-1z'})
Object.assign(paths,{trash:'M3 6h18M9 3h6M5 6l1 15h12l1-15M10 10v7m4-7v7',more:'M5 12h.3M12 12h.3M19 12h.3',crop:'M2 7h5V2m10 0v5h5M2 17h5v5m10 0v-5h5M6 12h12'})
import {readBook,writeBook,serialize} from './storage.js'
Object.assign(paths,{flow:'M4 3h6v6H4zM14 15h6v6h-6zM7 9v6a3 3 0 0 0 3 3h4',kanban:'M3 4h18v16H3zM9 4v16M15 4v16M6 8v5M12 8v2M18 8v7',chat:'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-6 4V6a2 2 0 0 1 2-2M8 10h8m-8 4h5',link:'M9 15l6-6M10 7l2-2a5 5 0 0 1 7 7l-2 2M14 17l-2 2a5 5 0 0 1-7-7l2-2'})
paths.gift='M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C12 2 5 1 5 6c0 3 3 3 7 3ZM12 9c0-7 7-8 7-3 0 3-3 3-7 3Z'
paths.settings='M10 3h4l.6 2.2 2.1 1.2 2.2-.6 2 3.4-1.6 1.6v2.4l1.6 1.6-2 3.4-2.2-.6-2.1 1.2L14 21h-4l-.6-2.2-2.1-1.2-2.2.6-2-3.4 1.6-1.6v-2.4L3.1 9.2l2-3.4 2.2.6 2.1-1.2ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
icons(document)
// Switch the renderer without restarting shells or replacing scrollback.
function terminalPalette(dark){
 if(dark)return {minimumContrastRatio:1,theme:{background:'#202123',foreground:'#e6e7e9',cursor:'#fafafa',green:'#ced4db',blue:'#b3c5df',yellow:'#decab1',magenta:'#c5c9d6',cyan:'#b4cdd4'}}
 return {minimumContrastRatio:4.5,theme:{
  background:'#f8f9fb',foreground:'#192941',cursor:'#195ad7',cursorAccent:'#ffffff',selectionBackground:'#bcd9ff',
  black:'#182537',red:'#bd303d',green:'#067358',yellow:'#925401',blue:'#175ace',magenta:'#8243a6',cyan:'#116d89',white:'#dce5f2',
  brightBlack:'#60728b',brightRed:'#d42348',brightGreen:'#007e61',brightYellow:'#a15c00',brightBlue:'#2464e2',
  brightMagenta:'#9944b0',brightCyan:'#007695',brightWhite:'#ffffff'
 }}
}
function chooseSurface(dark){
 darkSurface=dark
 document.body.classList.toggle('paper',!dark)
 const button=$('appearance')
 button.title=dark?'화이트 블루 테마로 전환':'다크 그레이 테마로 전환'
 button.setAttribute('aria-label',button.title)
 button.innerHTML=icon(dark?'sun':'moon')
}
paths.sun='M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0'
paths.moon='M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z'
const surfaceKey='ao.appearance'
let darkSurface=true
try{darkSurface=localStorage.getItem(surfaceKey)!=='paper'}catch{}
chooseSurface(darkSurface)
$('appearance').onclick=()=>{
 const dark=document.body.classList.contains('paper')
 chooseSurface(dark)
 for(const project of projects){
  for(const {term} of project.sessions.values())term.options=terminalPalette(dark)
 }
 try{localStorage.setItem(surfaceKey,dark?'dark':'paper')}catch{}
}
const bridge=window.go?.main?.Console,native=!!bridge
const retained=!!bridge?.OpenWSL
const resumeKey='ao.local.panels.v1'
let layoutReady=false,layoutTimer,layoutError=false
const shellName=navigator.platform.startsWith('Win')?'cmd.exe':navigator.platform.startsWith('Mac')?'zsh':'sh'
// Both cmd.exe and retained WSL use the Windows host's ConPTY.
const windowsPty=native&&shellName==='cmd.exe'?{backend:'conpty'}:{}
if(native&&shellName==='cmd.exe'&&window.runtime)wireWindow(window.runtime)
function wireWindow(runtime){
 const bar=document.querySelector('header'),max=$('winMax')
 bar.classList.add('winFrame')
 $('windowControls').hidden=$('windowGrip').hidden=false
 $('winMin').onclick=()=>runtime.WindowMinimise()
 max.onclick=()=>runtime.WindowToggleMaximise()
 $('winClose').onclick=()=>runtime.Quit()
 bar.addEventListener('dblclick',e=>{
  if(e.button===0&&!e.target.closest('button'))runtime.WindowToggleMaximise()
 })
 // Also follow Windows keyboard shortcuts and dragging a maximised window.
 let timer
 async function sync(){
  const maximised=await runtime.WindowIsMaximised()
  max.title=maximised?'이전 크기로':'최대화'
  max.setAttribute('aria-label',max.title)
  max.querySelector('path').setAttribute('d',maximised?'M1.5 3.5h7v7h-7zM3.5 3.5v-2h7v7h-2':'M1.5 1.5h9v9h-9z')
 }
 window.addEventListener('resize',()=>{clearTimeout(timer);timer=setTimeout(sync,100)})
 sync()
}
const ids=Array.from({length:36},(_,i)=>'term'+(i+1))
const items=Object.fromEntries(ids.map((id,i)=>[id,['터미널 '+(i+1),'terminal']]))
const slotIds=ids.slice(0,6),slots=new Set()
let panels,sessions,labels,changing=false
const active=()=>api.activePanel?.id??api.panels[0]?.id
const labelOf=id=>labels.get(id)||items[id][0]
const fmt=t=>t.toTimeString().slice(0,5)

$('host').textContent=native?'로컬  ·  '+shellName:'미리보기  ·  예시 데이터'
$('hint').textContent=native?'로컬 셸은 현재 사용자 권한으로 실행됩니다.':'체험판 · 실제 명령을 실행하지 않습니다.'
if(!navigator.platform.startsWith('Mac'))$('shortcut').textContent='Ctrl K'
const node=(tag,cls='',text='')=>{
 const el=document.createElement(tag);el.className=cls;el.textContent=text;return el
}
function action(symbol,label,run,cls=''){
 const el=node('button','sq '+cls)
 el.title=label;el.setAttribute('aria-label',label);el.innerHTML=icon(symbol);el.onclick=run
 return el
}
function link(ic,label,run){
 const btn=node('button')
 btn.innerHTML=icon(ic);btn.append(node('span','truncate',label));btn.onclick=run
 return btn
}
const projects=[]
const task=(text,state=0,pin=false)=>({text,state,pin,children:[]})
const all=p=>p.tasks.flatMap(t=>[t,...t.children])
const leaves=p=>p.tasks.flatMap(t=>t.children.length?t.children:[t])
const folder=name=>({name,notes:[{title:'',value:''}]})
function project(name){
 const p={name,pages:[{name:"작업 1"}],page:0,tasks:[],draft:'',folders:[folder('일반')],folder:0,index:0,panels:new Map(),sessions:new Map(),labels:new Map(),focus:new Map(),pin:null,extras:[],links:[]}
 projects.push(p);return p
}
let current=project(native?'내 프로젝트':'Demo 포털 개편')
const providers=['Claude Code','OpenCode','코워크','Codex']
const providerName=key=>({pi:'Pi',omp:'Oh My Pi'})[key]||providers[agents.indexOf(key)]
let quotas=native?[null,null,null,null]:[68,42,87,74],manual=false,editChild=null
if(!native){
 current.tasks=[task('알림 화면 검토',1,true),task('배포 전 확인'),task('메뉴 순서 확정',2),task('재고 그래프 기준선 추가')]
 current.tasks[0].children.push(task('목록 정렬 확인',2),task('모바일 팝업 여백 확인',1))
 current.folders=[{name:'디자인',notes:[{title:'검토 메모',value:'읽지 않은 항목을 먼저 보여주기\n모바일 팝업의 좌우 여백은 16px\n\n다음 검토 때 태블릿 화면도 함께 보기'},{title:'회의 정리',value:'다음 회의에서 재고 화면도 같이 확인하기'}]},{name:'운영',notes:[{title:'배포 순서',value:'테스트 환경 확인 후 검토 요청'}]}]
 current.focus.set('term1',current.tasks[0].children[1])
 current.labels.set('term1','포털 개발');current.labels.set('term2','클러스터 관찰')
 current.labels.set('term3','변경 사항 검토')
 project('개인 작업실')
}
let saving=false,storeBlocked=false,manualError='',writing=false,queued=null,lastSaved
function storeStatus(){
 const state=manualError?'저장 확인 필요':writing?'저장 중…':saving?'기기에 저장됨':'기기에 저장 켜기'
 $('storageBtn').title=state;$('storeState').textContent=state
 $('memoState').textContent=manualError?state:!saving?'임시 메모 · 종료 시 삭제':native&&!writing?'Markdown · 저장됨':state
 $('storeState').classList.toggle('error',!!manualError)
 $('storeError').textContent=manualError
 $('toggleSave').textContent=saving?'저장 끄고 기기 사본 삭제':'이 기기에 자동 저장 켜기'
 $('toggleSave').disabled=storeBlocked||writing
}
async function loadLocal(){
 try{
  const book=await readBook(bridge)
  if(!book)return
  projects.length=0
  book.projects.forEach(v=>Object.assign(project(v.name),v))
  current=projects[book.active];quotas=book.quotas;manual=true;saving=true
  // Only convert the legacy file after validating the entire notebook.
  if(book.migrate)await persist()
  else lastSaved=serialize(projects,current,quotas)
 }catch{
  storeBlocked=true;manualError='기존 자료를 읽을 수 없어 임시 모드로 열었어요. 메모 파일과 폴더가 원래 위치에 있는지 확인해 주세요.'
 }
}
function storageError(err,fallback){
 return String(err).includes('AO_NOTE_CONFLICT')?'저장 위치에 다른 파일이 있거나 외부에서 수정됐어요. 현재 메모를 따로 복사한 뒤 파일을 확인해 주세요.':fallback
}
async function persist(){
 if(!saving)return
 const raw=serialize(projects,current,manual?quotas:[null,null,null,null])
 if(raw===lastSaved&&!writing&&!manualError)return
 queued=raw
 if(writing)return
 writing=true;storeStatus()
 try{
  while(queued!==null){
   const next=queued;queued=null
   await writeBook(bridge,next);lastSaved=next;manualError=''
  }
 }catch(err){
  queued=null
  const message=storageError(err,'저장하지 못했어요. 기기 저장 공간과 자료 크기를 확인해 주세요.')
  if(message!==manualError)tell(message)
  manualError=message
 }
 finally{writing=false;storeStatus()}
}
$('storageBtn').onclick=()=>{
 $('where').textContent=native?'메모는 프로젝트와 폴더별로 .md 파일에 저장해요. 할 일과 설정은 notebook.json에 보관합니다.':'이 브라우저의 로컬 저장소에 예시 자료까지 포함해 저장합니다.'
 $('notesPath').hidden=!native
 $('notesPath').textContent=shellName==='cmd.exe'?'%LOCALAPPDATA%\\StationLocal\\Notes':shellName==='zsh'?'~/Library/Application Support/StationLocal/Notes':'사용자 설정 폴더의 StationLocal/Notes'
 storeStatus();$('storage').showModal()
}
$('toggleSave').onclick=async()=>{
 if(saving){
  if(!confirm(native?'AO가 저장한 메모 파일(.md)과 프로젝트 정보를 삭제할까요? 열려 있는 내용은 앱을 종료할 때까지만 유지돼요.':'이 브라우저의 프로젝트와 메모 사본을 지우고 임시 모드로 바꿀까요?'))return
  try{await writeBook(bridge,'');saving=false;lastSaved=undefined;manualError=''}catch(err){manualError=storageError(err,'기기 사본을 지우지 못했습니다.')}
 }else{saving=true;await persist();if(manualError)saving=false}
 storeStatus();if(!manualError)$('storage').close()
}
let lastCodexCheck=0,checkingCodex=false
async function updateCodexUsage(force=false){
 const i=agents.indexOf('codex')
 if(!bridge?.CodexUsage||checkingCodex||!connected(i)||!force&&Date.now()-lastCodexCheck<30000)return
 checkingCodex=true;lastCodexCheck=Date.now()
 try{
  const values=await bridge.CodexUsage()
  const map=readings[i]
  for(const [label,r] of map)if(r.local)map.delete(label)
  for(const r of values){
   if((map.get(r.label)?.at||0)<=r.at)map.set(r.label,{...r,local:true})
  }
  drawQuota()
 }catch{}finally{checkingCodex=false}
}
const readings=agents.map(()=>new Map())
function latest(i){
 return [...readings[i]].filter(([,v])=>Date.now()-v.at<(v.local?86400000:1800000)&&(!v.reset||v.reset>Date.now())).sort((a,b)=>a[1].value-b[1].value)
}
function connected(i){
 return !!sessions&&[...sessions.values()].some(s=>s.live&&!s.trial&&!s.disconnected&&provider(s)===agents[i]&&(s.stream?.key||s.direct||s.auto||s.title||s.process||s.confirmedFrame))
}
function currentBudget(){
 const visible=s=>s?.live&&!s.disconnected&&provider(s)==='claude'&&s.budget&&Date.now()-s.budget.at<1800000
 const selected=sessions?.get(active())
 if(selected&&provider(selected)==='claude')return visible(selected)?selected.budget:null
 return [...(sessions?.values()||[])].filter(visible).map(s=>s.budget).sort((a,b)=>b.at-a.at)[0]
}
const dollars=cents=>'$'+(cents/100).toFixed(2)
function drawQuota(){
 updateCodexUsage()
 const budget=currentBudget()
 const visible=agents.map((_,i)=>connected(i)?latest(i):null)
 const mode=!native?'예시':budget||visible.some(rows=>rows?.length)?'자동 감지':manual?'직접 기록':'감지 대기'
 // Tab selection can change the active Claude budget. Redraw only for
 // changed values, connected providers or expiry / tooltip metadata.
 const signature=JSON.stringify([mode,visible,quotas,budget?.used,budget?.limit])
 const balances=$('balances')
 if(balances.signature===signature)return
 balances.signature=signature
 $('quotaMode').textContent=mode
 balances.replaceChildren()
 providers.forEach((name,i)=>{
  const auto=visible[i]
  if(!auto)return
  const cash=agents[i]==='claude'?budget:null
  const v=cash?.value??auto[0]?.[1].value??quotas[i],r=node('span','quotaRow'),bar=node('i')
  r.dataset.kind=agents[i]
  const fill=node('i');fill.style.width=(v??0)+'%';bar.append(fill)
  r.title=auto.map(([key,x])=>key+' '+x.value+'% · '+(x.local?'로컬 기록 ':'터미널 ')+new Date(x.at).toLocaleString('ko-KR')+(x.reset?' · 초기화 '+new Date(x.reset).toLocaleString('ko-KR'):'')).join(' / ')||'자동 감지된 표시 없음'
  const label=node('span','row',name);label.prepend(logo(agents[i]))
  r.append(label,bar,node('b','',v==null?'—':Math.round(v)+'%'))
  if(cash){
   r.classList.add('hasBudget')
   r.title='금액 한도 '+dollars(cash.limit)+' · 사용 '+dollars(cash.used)+' · 남음 '+dollars(cash.remaining)+' ('+cash.value+'%)'+(auto.length?' / '+r.title:'')
   r.append(node('small','budgetLeft',dollars(cash.remaining)+' 남음 / '+dollars(cash.limit)))
  }
  balances.append(r)
 })
 $('quotaBtn').hidden=!balances.children.length
}
$('quotaBtn').onclick=()=>{
 $('autoInfo').replaceChildren()
 providers.forEach((n,i)=>{if(connected(i)&&(latest(i).length||agents[i]==='claude'&&currentBudget()))$('autoInfo').append(node('p','',n+' · '+$('balances').querySelector('[data-kind="'+agents[i]+'"]').title))})
 $('quotaInputs').replaceChildren();$('quotaError').textContent=''
 providers.forEach((n,i)=>{
  if(!connected(i))return
  const row=node('label','between',n),field=node('input');field.dataset.index=i
  if(latest(i).length)field.placeholder=latest(i)[0][1].value+'% 자동'
  field.type='number';field.min=0;field.max=100;field.value=manual?quotas[i]??'':''
  row.append(field);$('quotaInputs').append(row)
 })
 $('quota').showModal()
}
$('quotaSave').onclick=()=>{
 const fields=[...$('quotaInputs').querySelectorAll('input')]
 if(fields.some(f=>!f.validity.valid)){$('quotaError').textContent='0부터 100 사이의 정수로 입력해주세요.';return}
 if(!manual)quotas=agents.map(()=>null)
 fields.forEach(f=>quotas[Number(f.dataset.index)]=f.value===''?null:Number(f.value));manual=true;drawQuota();persist();$('quota').close()
}
const stats=p=>{
 const total=leaves(p).length,done=leaves(p).filter(t=>t.state===2).length
 return {done,total,pct:total?Math.round(100*done/total):0}
}
let notesOpen=true,hideDone=false
function drawProjects(){
 $('projects').replaceChildren()
 projects.forEach(p=>{
  const btn=link('folder',p.name,()=>{$('switch').close();choose(p)})
  btn.classList.toggle('current',p===current)
  if(p===current)btn.setAttribute('aria-current','true')
  const {pct,total,done}=stats(p)
  btn.title=p.name+' · '+done+' / '+total+' 완료'
  const meta=node('span','projectMeta')
  const n=[...p.sessions.values()].filter(s=>s.live).length
  if(n)meta.append(node('small','','세션 '+n))
  if(total){
   const ring=node('i','ring')
   ring.style.setProperty('--pct',pct+'%')
   ring.setAttribute('role','img');ring.setAttribute('aria-label','할 일 '+pct+'% 완료')
   meta.append(ring)
  }
  if(p===current)meta.append(iconNode('projectCheck'))
  btn.append(meta);$('projects').append(btn)
 })
}
function projectDialog(edit){
 $('switch').close()
 $('projectHeading').textContent=edit?'프로젝트 이름 변경':'새 프로젝트'
 $('projectName').value=edit?current.name:''
 $('submitProject').textContent=edit?'변경':'만들기'
 $('projectError').textContent=''
 $('submitProject').onclick=()=>{
  const value=$('projectName').value.trim()
  if(!value||projects.some(p=>p.name===value&&(!edit||p!==current))){
   $('projectError').textContent=value?'같은 이름이 있어요.':'이름을 입력해주세요.';return
  }
  if(edit)current.name=value
  $('projectDialog').close()
  choose(edit?current:project(value))
  reveal('task');$('add').focus()
 }
 $('projectDialog').showModal();$('projectName').select()
}
$('newProject').onclick=()=>projectDialog(false)
$('rename').onclick=()=>projectDialog(true)
function onEnter(id,fn){$(id).onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();fn()}}}
onEnter('projectName',()=>$('submitProject').click())
function choose(p){
 if(p!==current){
  changing=true
  if(api.hasMaximizedGroup())api.exitMaximizedGroup()
  current.pages[current.page].layout=api.toJSON()
  api.clear()
  current=p;bind()
  if(p.pages[p.page].layout)api.fromJSON(p.pages[p.page].layout)
  else initial()
  changing=false
 }
 $('crumb').textContent=current.name
 $('projectButton').setAttribute('aria-label',current.name+' · 프로젝트 전환')
 $('projectButton').title=current.name+' · 프로젝트 전환'
 $('add').value=current.draft;hideDone=false
 editChild=null;showNote(current.index);renderExtras();syncBoard();drawTasks();drawLinks();refresh();persist()
 requestAnimationFrame(()=>{resizeDesk();sessions.forEach(s=>s.resize())})
}
function bind(){({panels,sessions,labels}=current)}
const notesOf=p=>p.folders.flatMap(f=>f.notes)
const selectedNote=()=>current.folders[current.folder].notes[current.index]
function showNote(i,j=current.folder){
 current.index=i;current.folder=j
 const f=current.folders[j],note=f.notes[i]
 $('noteName').value=note.title;$('note').value=note.value
 $('folders').replaceChildren()
 current.folders.forEach((folder,k)=>{
  const btn=link('folder',folder.name,()=>showNote(0,k))
  btn.classList.toggle('on',k===j);btn.append(node('small','',folder.notes.length))
  $('folders').append(btn)
 })
 $('tabs').replaceChildren()
 f.notes.forEach((n,k)=>{
  const btn=node('button',i===k?'on':'',n.title||'제목 없음')
  btn.onclick=()=>showNote(k);btn.title=btn.textContent;$('tabs').append(btn)
 })
 for(const [id,n] of [['tabs',i],['folders',j]])$(id).children[n].scrollIntoView({block:'nearest',inline:'nearest'})
 $('noteCount').textContent=notesOf(current).length
 $('deleteNote').hidden=f.notes.length<=1
 countNote();persist()
}
function countNote(){$('length').textContent=$('note').value.length+'자'}
$('note').oninput=()=>{
 const note=selectedNote();note.value=$('note').value;countNote()
 current.extras.forEach(x=>{if(x.note===note)x.area.value=note.value})
 persist()
}
$('noteName').oninput=()=>{
 const v=selectedNote().title=$('noteName').value,b=$('tabs').children[current.index]
 b.title=b.textContent=v||'제목 없음'
 renderExtras();persist()
}
$('deleteNote').onclick=()=>{
 const f=current.folders[current.folder]
 if(f.notes.length<2||!confirm('현재 메모를 삭제할까요? 삭제 후에는 되돌릴 수 없어요.'))return
 const old=selectedNote()
 f.notes.splice(current.index,1);current.extras=current.extras.filter(x=>x.note!==old)
 showNote(Math.max(0,current.index-1));renderExtras();syncBoard()
}
$('plusNote').onclick=()=>{
 const f=current.folders[current.folder]
 f.notes.push({title:'',value:''});showNote(f.notes.length-1);renderExtras();$('noteName').focus()
}
$('expandNote').onclick=()=>{
 const el=$('bigNote').querySelector('textarea')
 $('noteTitle').textContent=selectedNote().title||'메모'
 el.value=$('note').value;el.oninput=()=>{$('note').value=el.value;$('note').oninput()}
 $('bigNote').showModal();el.focus()
}
function folderList(){
 $('folderList').replaceChildren();$('folderError').textContent=''
 current.folders.forEach((f,i)=>{
  const row=node('div','row'),name=node('input')
  name.value=f.name;name.maxLength=32;name.spellcheck=false;name.setAttribute('aria-label','폴더 이름')
  name.onchange=()=>{
   const value=name.value.trim()
   if(!validFolder(value,f)){name.value=f.name;return}
   f.name=value;showNote(current.index);renderExtras()
  }
  row.append(iconNode('folder'),name,action('right','폴더 열기',()=>{showNote(0,i);$('folderDialog').close()}))
  if(i!==current.folder)row.append(action('note','현재 메모를 이 폴더로 이동',()=>{
   const src=current.folders[current.folder]
   f.notes.push(src.notes.splice(current.index,1)[0])
   if(!src.notes.length)src.notes.push({title:'',value:''})
   showNote(f.notes.length-1,i);renderExtras();$('folderDialog').close()
  }))
  $('folderList').append(row)
 })
}
function iconNode(ic){const el=node('i');el.innerHTML=icon(ic);return el}
function validFolder(value,except){
 if(!value||current.folders.some(f=>f!==except&&f.name===value)){
  $('folderError').textContent='비어 있거나 이미 사용 중인 폴더 이름입니다.';return false
 }
 return true
}
$('folderBtn').onclick=()=>{folderList();$('folderName').value='';$('folderDialog').showModal();$('folderName').focus()}
$('createFolder').onclick=()=>{
 const value=$('folderName').value.trim()
 if(!validFolder(value))return
 current.folders.push(folder(value));showNote(0,current.folders.length-1);renderExtras();$('folderDialog').close();$('noteName').focus()
}
onEnter('folderName',()=>$('createFolder').click())
function renderExtras(){
 $('board').querySelectorAll('.extraNote').forEach(el=>{el.ownerNote.grow=el.style.flexGrow;el.remove()});$('extraNav').replaceChildren()
 current.extras.forEach((x,i)=>{
  const pane=node('section','card extraNote'),top=node('div','between'),select=node('select')
  if(x.grow)pane.style.flexGrow=x.grow
  const area=x.area=node('textarea')
  area.spellcheck=false;area.setAttribute('aria-label','추가 메모 '+(i+1));select.setAttribute('aria-label','표시할 메모')
  const notes=notesOf(current)
  current.folders.forEach(f=>f.notes.forEach(n=>select.append(new Option(f.name+' / '+(n.title||'제목 없음'),String(notes.indexOf(n))))))
  select.value=String(notes.indexOf(x.note));area.value=x.note.value
  select.onchange=()=>{x.note=notes[Number(select.value)];area.value=x.note.value}
  area.oninput=()=>{
   x.note.value=area.value
   if(x.note===selectedNote()){$('note').value=area.value;countNote()}
   current.extras.forEach(o=>{if(o!==x&&o.note===x.note)o.area.value=area.value})
   persist()
  }
  top.append(iconNode('note'),select,action('close','추가 메모 패널 닫기',()=>{current.extras.splice(i,1);renderExtras();syncBoard()}))
  pane.ownerNote=x;pane.append(top,area);$('board').append(pane)
  $('extraNav').append(link('note','추가 메모 '+(i+1),()=>{showNotes(true);area.focus()}))
 })
 reflow($('board'),$('railResize'))
}
$('addPanel').onclick=()=>{
 const notes=notesOf(current)
 let note=notes.find(n=>n!==selectedNote()&&!current.extras.some(x=>x.note===n))
 if(!note){
  note={title:'메모 '+(notes.length+1),value:''}
  current.folders[current.folder].notes.push(note);showNote(current.index)
 }
 current.extras.push({note});renderExtras();showNotes(true);current.extras.at(-1).area.focus()
}
const stages=['할 일','진행 중','완료']
let dragging=null,taskVisible=true,memoVisible=true
function parentStatus(t){
 if(!t.children.length)return
 t.state=t.children.every(c=>c.state===2)?2:t.children.some(c=>c.state>0)?1:0
}
function syncTasks(){
 current.tasks.forEach(parentStatus)
 const tasks=all(current)
 for(const [id,t] of current.focus)if(t.state!==1||!tasks.includes(t)){
  if(t.state===2&&tasks.includes(t))sessions.get(id).state=2
  current.focus.delete(id)
 }
 const completed=tasks.find(t=>t.prev!==undefined&&t.prev!==2&&t.state===2)
 if(completed)tell('✓  완료 · '+completed.text)
 tasks.forEach(t=>t.prev=t.state)
 drawTasks();persist()
}
function changeState(t,state){
 t.state=state
 for(const c of t.children)if(state!==1||c.state!==2)c.state=state
 if(state===1&&t.children.length&&t.children.every(c=>c.state===2))t.children[0].state=1
 syncTasks()
}
function linkTask(t){
 const id=active(),same=current.focus.get(id)===t
 if(same)current.focus.delete(id)
 else{
  if(t.state===0){
   t.state=1
   if(t.children.length)t.children[0].state=1
  }
  sessions.get(id).state=0;current.focus.set(id,t)
 }
 syncTasks();tell(same?'연결을 해제했습니다':labelOf(id)+'에 할 일을 연결했습니다. 명령은 실행되지 않아요.')
}
function checkbox(t){
 const label=node('label'),box=node('input')
 box.type='checkbox';box.checked=t.state===2
 box.indeterminate=t.state===1&&t.children.some(c=>c.state===2)
 box.onchange=()=>changeState(t,box.checked?2:0)
 label.append(box,node('span','',t.text))
 return label
}
function composer(text,submit,cancel){
 const row=node('div','row new inlineEntry'),input=node('input')
 input.placeholder=text;input.maxLength=120;input.spellcheck=false;input.setAttribute('aria-label',text)
 function enter(){if(input.value.trim()){submit(input.value.trim());input.value=''}}
 input.onkeydown=e=>{if(e.isComposing)return;if(e.key==='Enter'){e.preventDefault();enter()}if(e.key==='Escape'&&cancel)cancel()}
 row.append(iconNode('plus'),input,action('return','추가',enter))
 if(cancel)row.append(action('close','입력 닫기',cancel))
 return row
}
function drawTasks(){
 all(current).forEach(t=>t.prev=t.state)
 const {done,total,pct}=stats(current)
 $('ratio').textContent=done+' / '+total
 $('meter').style.setProperty('--pct',pct+'%')
 $('boardStat').textContent=done+' / '+total+' 할 일 단계 완료 · '+pct+'%'
 $('num').textContent=pct+'%'
 $('num').style.setProperty('--pct',pct+'%')
 $('left').textContent=total-done
 $('filter').textContent=hideDone?'완료 보기':'완료 숨기기'
 $('filter').hidden=!done
 $('list').replaceChildren();$('pinned').replaceChildren()
 function draw(t,parent){
  if(t.state===2&&hideDone)return
  const row=node('div','task'+(parent?' sub':'')+' state'+t.state)
  const label=checkbox(t),children=t.children
  if(children.length)label.append(node('small','',children.filter(c=>c.state===2).length+'/'+children.length))
  row.append(label)
  const controls=node('div','controls row')
  if(!parent)controls.append(action('plus','하위 할 일 추가',()=>{
   editChild=editChild===t?null:t;drawTasks();$('list').querySelector('.inlineEntry input')?.focus()
  }))
  if(t.state!==2){
   const on=current.focus.get(active())===t
   const b=action('link',on?'터미널 연결 해제':'터미널 연결',()=>linkTask(t),on?'linked':'')
   b.title=on?'터미널 연결 해제':labelOf(active())+'에 연결 · 명령 실행 없음'
   controls.append(b,action('star',t.pin?'우선순위 해제':'우선 할 일로 지정',()=>{t.pin=!t.pin;syncTasks()},t.pin?'starred':''))
  }
  controls.append(action('close','할 일 삭제',()=>{
   if(children.length&&!confirm('하위 할 일도 함께 지울까요?'))return
   const list=parent?parent.children:current.tasks
   list.splice(list.indexOf(t),1);syncTasks()
  },'delete'))
  row.append(controls);$('list').append(row);t.row=row
  const assigned=[...current.focus].filter(([id,target])=>target===t&&allPanels(current).includes(id)).map(([id])=>labelOf(id))
  if(t.state===1&&(!children.length||assigned.length)){
   const tag=node('span','taskTag truncate',assigned.length?assigned.join(' · ')+' 연결됨':'진행 중')
   label.append(tag)
  }
  if(t.pin&&t.state!==2)$('pinned').append(link('star',t.text,()=>focusTask(t)))
  for(const c of children)draw(c,t)
  if(editChild===t){
   const entry=composer('하위 할 일 입력',text=>{
    t.children.push(task(text));syncTasks();$('list').querySelector('.inlineEntry input')?.focus()
   },()=>{editChild=null;drawTasks()})
   $('list').append(entry)
  }
 }
 const sorted=current.tasks.slice().sort((a,b)=>Number(a.state===2)-Number(b.state===2)||Number(b.pin)-Number(a.pin))
 sorted.forEach(t=>draw(t,null))
 $('pinnedTitle').hidden=!$('pinned').children.length
 if(!$('list').childElementCount){
  const empty=node('button','empty')
  empty.append(iconNode('check'),node('b','',total?'모두 마쳤어요':'첫 할 일 적기'),node('span','',total?'완료한 일 보기':'할 일을 추가한 뒤 터미널에 연결할 수 있어요.'))
  empty.onclick=()=>total?$('filter').click():$('add').focus();$('list').append(empty)
 }
 drawBoard();refresh()
}
function focusTask(t){
 if(hideDone&&t.state===2){hideDone=false;drawTasks()}
 reveal('task');t.row.scrollIntoView({block:'nearest'});t.row.querySelector('input').focus()
}
function addTask(){
 const text=$('add').value.trim()
 if(!text)return
 const t=task(text)
 current.tasks.push(t);current.draft=$('add').value=''
 syncTasks();t.row.scrollIntoView({block:'nearest'});$('add').focus()
}
$('filter').onclick=()=>{hideDone=!hideDone;drawTasks()}
$('add').oninput=()=>current.draft=$('add').value
onEnter('add',addTask);$('enter').onclick=addTask
function drawBoard(){
 $('stages').replaceChildren();$('lanes').replaceChildren()
 stages.forEach((title,state)=>{
  const tasks=current.tasks.filter(t=>t.state===state)
  const metric=node('button','metric m'+state)
  const num=node('span','row');num.append(iconNode(['clock','wave','check'][state]),node('b','',tasks.length))
  metric.append(num,node('small','',title))
  metric.onclick=()=>{view('kanban');const lane=$('lanes').children[state];lane.scrollIntoView({block:'nearest',inline:'nearest'});lane.querySelector('input[type=text],.new input')?.focus()}
  $('stages').append(metric)
  const lane=node('section','lane m'+state),head=node('div','row')
  head.append(node('i','dot'),node('b','',title),node('small','',tasks.length));lane.append(head)
  lane.append(node('div','liveRuns'))
  lane.ondragover=e=>{if(dragging){e.preventDefault();lane.classList.add('over')}}
  lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('over')}
  lane.ondrop=e=>{e.preventDefault();if(dragging)changeState(dragging,state);dragging=null}
  for(const t of tasks){
   const card=node('article','ticket'),top=node('div','between')
   card.task=t
   card.draggable=true
   card.ondragstart=e=>{dragging=t;e.dataTransfer.setData('application/x-workroom-task','move');e.dataTransfer.effectAllowed='move'}
   card.ondragend=()=>{dragging=null;document.querySelectorAll('.over').forEach(v=>v.classList.remove('over'))}
   const name=node('button','ticketTitle',t.text);name.onclick=()=>focusTask(t)
   top.append(name,action('star',t.pin?' 우선순위 해제':'우선 할 일로 지정',()=>{t.pin=!t.pin;syncTasks()},t.pin?'starred':''))
   card.append(top)
   for(const c of t.children)card.append(checkbox(c))
   const bottom=node('div','between'),select=node('select')
   stages.forEach((label,i)=>select.append(new Option(label,String(i))))
   select.value=String(state);select.setAttribute('aria-label',t.text+' 상태')
   select.onchange=()=>changeState(t,Number(select.value))
   bottom.append(select)
   if(state!==2){
    const connected=current.focus.get(active())===t
    const b=link('link',connected?'연결 해제':'터미널 연결',()=>linkTask(t));b.title=labelOf(active());bottom.append(b)
   }
   card.append(node('div','linkedRuns'),bottom);lane.append(card)
  }
  lane.append(composer('할 일 추가',text=>{current.tasks.push(task(text,state));syncTasks();$('lanes').children[state].querySelector('.new input').focus()}))
  $('lanes').append(lane)
 })
}
// The latest question is a view over each live session, never a saved task.
// A linked terminal is displayed inside its manual task, not counted twice.
function latestQuestion(s){
 const question=s.linked?s.pendingLive?.text||s.stream?.turns?.findLast(t=>t.me)?.text:
  s.direct?s.turns?.findLast(t=>t.me)?.text:s.preview?.at(-1)?.text||s.history?.at(-1)?.question
 return question?.trim().slice(0,180).replace(/\s+/g,' ')||''
}
function syncRuns(open){
 const lanes=[...$('lanes').children]
 if(lanes.length!==3)return
 const rows=[[],[],[]],linked=new Map()
 let running=false
 for(const id of open){
  const s=sessions.get(id)
  if(!s?.live||!agents.includes(provider(s)))continue
  const working=inProgress(s.phase),text=latestQuestion(s)
  if(!working&&!text&&!['confirm','error'].includes(s.phase))continue
  const state=working||s.phase==='confirm'?1:s.phase==='done'?2:0
  const stage=phaseText[s.phase]||(state===2?'답변 완료':'대기')
  const page=current.pages.find((_,i)=>pagePanels(current,i).includes(id))
  const row=[id,provider(s),labelOf(id),stage,text,page?.name]
  running||=working
  const target=current.focus.get(id)
  const parent=target&&current.tasks.find(t=>t===target||t.children.includes(target))
  if(parent){
   if(!linked.has(parent))linked.set(parent,[])
   linked.get(parent).push(row)
  }else rows[state].push(row)
 }
 function paint(area,items){
  const signature=JSON.stringify(items)
  if(area.dataset.signature===signature)return
  area.dataset.signature=signature
  area.replaceChildren(...items.map(([id,tool,name,stage,text,page])=>{
   const btn=node('button','liveRun'),state=node('small','row',stage)
   btn.dataset.run=id
   if(inProgress(sessions.get(id).phase))state.prepend(node('i','loader'))
   const top=node('div','row')
   top.append(logo(tool),node('span','truncate',name),state)
   btn.append(top)
   if(text)btn.append(node('span','runText',text))
   btn.append(node('span','runOrigin truncate',page+'  /  '+providerName(tool)))
   btn.title=page+' · '+name+' 열기'
   btn.onclick=()=>desk(id)
   return btn
  }))
 }
 const counts=lanes.map((lane,i)=>{
  const count=current.tasks.filter(t=>t.state===i).length+rows[i].length
  const metric=$('stages').children[i]
  const label=String(count)
  for(const el of [metric.querySelector('b'),lane.firstChild.querySelector('small')])if(el.textContent!==label)el.textContent=label
  metric.title=stages[i]+' · 할 일 '+(count-rows[i].length)+'개 · AI 작업 '+rows[i].length+'개'
  paint(lane.querySelector('.liveRuns'),rows[i])
  for(const card of lane.querySelectorAll('.ticket'))paint(card.querySelector('.linkedRuns'),linked.get(card.task)||[])
  return count
 })
 const total=counts.reduce((a,b)=>a+b,0)
 $('stages').style.setProperty('--todo',total?100*counts[0]/total+'%':'0%')
 $('stages').style.setProperty('--through',total?100*(total-counts[2])/total+'%':'0%')
 $('stages').classList.toggle('hasWork',total>0)
 $('stages').querySelector('.m1').classList.toggle('running',running)
}
function provider(s){
 return s.linked?(s.stream?.tool||"terminal"):s.direct||s.override||s.process||s.auto||s.title||detect(s.owner.labels.get(s.id)||'')||'terminal'
}
function logo(key){
 const el=node('i','provider')
 el.dataset.logo=key
 el.innerHTML=marks[key]||icon(key==='cowork'?'chat':key==='k9s'?'cube':'terminal')
 return el
}
function screen(s){return s.linked?[]:chatScreen(rawScreen(s),provider(s))}
function rawScreen(s,back=0){
 const key=provider(s),styles=isPi(key)||key==='terminal'?[]:null
 const {left,right}=paneBounds(s.term,key,s.boundary)
 // OpenTUI repaints fixed rows. xterm may flag its next row as wrapped
 // after it fills the last column, including the editor's bottom rule.
 // Read the physical grid for a confirmed OpenCode frame.
 const area={x:1+left,y:1-back,h:s.term.rows+back,w:s.term.cols-left-right}
 if(key==='opencode')return readArea({...area,physical:true},s).split('\n')
 const lines=readArea({...area,join:true,styles},s).split('\n')
 if(key==='terminal'&&lines.some(l=>/[╹╵][▀▄]{3,}.+\S/.test(l))){
  const physical=readArea({...area,physical:true},s).split('\n')
  if(openComposer(physical))return physical
 }
 if(!styles)return lines
 const tool=framedTool(lines)||(key==='terminal'?detectScreen(lines):key)
 return isPi(tool)?markPiRows(lines,styles,tool):lines
}
const phaseText={scriptFailed:'실행 실패',thinking:'생각 중',loading:'불러오는 중',working:'작업 중',writing:'답변 작성 중',confirm:'확인 필요',error:'전송 확인'}
const inProgress=p=>['thinking','loading','working','writing'].includes(p)
function setPhase(s,phase){
 const changed=s.phase!==phase
 if(changed&&s.live)recordActivity(s.owner,s.id,provider(s),inProgress(phase)?'running':phase)
 s.phase=phase
 s.progress.hidden=!phaseText[phase]
 s.progress.classList.toggle('busy',inProgress(phase))
 const label=phaseText[phase]||''
 if(s.progress.lastChild.textContent!==label)s.progress.lastChild.textContent=label
 if(inProgress(phase))s.state=1
 else if(phase==='done')s.state=2
 else if(changed)s.state=0
 if(changed&&phase==='done'&&provider(s)==='codex')updateCodexUsage(true)
 if(changed&&phase==='done'&&s.live&&!s.chat&&(native||s.direct||s.sent?.length))tell('✓  완료 · '+(s.owner===current?'':s.owner.name+' / ')+(s.owner.labels.get(s.id)||items[s.id][0]))
 if(changed&&current===s.owner)refresh()
 else if(current===s.owner&&s.runQuestion!==latestQuestion(s))syncRuns(allPanels(current))
 s.runQuestion=latestQuestion(s)
}
function ready(s,lines){
 if(!s.live||s.sending||s.phase==='confirm')return false
 if(s.screenMode&&(provider(s)!=='opencode'||!bridge?.RemoteInput||!bridge?.RemoteTarget))return false
 if(s.linked)return !!s.stream?.key&&!s.stream.busy&&!s.pendingLive
 if(s.direct)return true
 if(!agents.includes(provider(s))||s.disconnected)return false
 if(!native)return true
 if(inProgress(s.phase))return false
 return canSend(lines,provider(s),!!s.process&&s.process===provider(s))
}
function echoedPrompt(sent,previous,turns){
 if(turns.filter(t=>t.me).length>sent.old)return true
 const last=turns.at(-1)
 if(!sent.pi)return last?.me&&last.text===sent.text
 // A busy-only revision can still end with an identical previous question.
 // At the history limit each new turn can also evict an old one.
 if(turns.findLast(t=>t.me)?.text!==sent.text)return false
 return turns.length!==previous.length||turns.some((t,i)=>t.me!==previous[i].me||t.text!==previous[i].text)
}
function linkInfo(s){
 const v=s.stream||{}
 if(v.key){
  const name=providerName(v.tool)
  return [name+' · 터미널 직접 연결',v.notice==='first'?'OpenCode가 연결됐습니다. 터미널에서 첫 질문을 보내면 여기서 이어갈 수 있습니다.':name+'에 연결했습니다. 아래에서 첫 질문을 보내세요.']
 }
 if(v.notice==='offline')return ['WSL 연결 끊김','']
 if(s.legacyLink&&(!v.stage||v.stage==='starting'||v.stage==='shell'))return ['이전 버전 연결','이 탭은 업데이트 전 연결을 유지 중입니다. 기존 작업은 그대로 두고 새 탭에서 WSL 대화 연결을 선택하세요.']
 switch(v.stage){
  case 'unsupported':return ['셸 미지원','이 셸에는 연결 도우미를 설치하지 못했습니다. 기본 WSL의 Bash 또는 Zsh에서 사용할 수 있습니다.']
  case 'custom':return ['OpenCode 별칭 또는 함수 감지','이 셸에 opencode 별칭이나 함수가 있습니다. 실행 후에도 이 안내가 남으면 해당 명령이 AO 연결을 거치지 않은 상태입니다.']
  case 'options':return ['OpenCode · 실행 옵션 확인','이 실행 옵션에는 연결 확장을 추가하지 않았습니다. 프로젝트 폴더에서 opencode만 입력해 실행할 수 있습니다.']
  case 'config':return ['OpenCode · 설정 확인','기존 설정을 합칠 수 없어 원래 설정으로 실행했습니다. AO 연결 확장은 적용하지 않았습니다.']
  case 'missing':return ['OpenCode · 실행 실패','이 WSL에서 opencode 실행 파일을 시작하지 못했습니다.']
  case 'directory':
  case 'settings':
  case 'starting':{
   const route=v.stage==='directory'?'임시 확장 폴더':'기존 설정 경로'
   return s.linkSlow?['OpenCode · 연결 미확인',route+'에서 연결 신호가 오지 않았습니다. 아래 ‘OpenCode 화면으로 연결’을 누르면 현재 터미널의 대화를 읽습니다.\n화면 인식이 어려우면 ‘OpenCode 이어가기’에서 작업 폴더와 대화를 선택하세요.']:
    ['OpenCode · 연결 중',route+'에서 확장 응답을 기다립니다. 터미널에서 첫 질문을 보내세요.']
  }
  case 'exit':return ['OpenCode 종료','터미널에서 실행한 OpenCode가 종료됐습니다.']
  case 'detached':return ['OpenCode · 확장 연결 종료','OpenCode 연결이 끊겼습니다. 작업은 터미널에서 확인하세요.']
  case 'shell':return ['WSL 준비됨 · 실행 대기','터미널에서 claude, opencode, pi 또는 omp를 실행하세요. 이미 실행 중이라면 이 탭의 연결 도우미를 거치지 않은 상태입니다.']
  default:return ['WSL 셸 확인 중','WSL 셸의 시작 신호를 기다립니다. 터미널이 열렸는데도 이 문구가 남으면 시작 설정을 확인하세요.']
 }
}
// Typing changes the draft, not the terminal. Refresh readiness on frame /
// session changes and always re-read the live screen in submit().
function syncSendButton(s){
 const disabled=!s.inputReady||!s.live||!!s.sending||!s.input.value.trim()||!!(s.direct&&s.config.querySelector('[aria-invalid=true]'))
 if(s.send.disabled!==disabled)s.send.disabled=disabled
}
function composeState(s,lines){
 const key=provider(s),name=providerName(key)||'AI'
 const ok=ready(s,lines)
 s.inputReady=ok
 const status=s.connection
 const canLaunch=!s.linked&&!!bridge?.OpenWSLAgent&&!s.direct&&(s.ticket||s.transport==='WSL')&&
  (['pi','opencode','terminal'].includes(key)||s.disconnected)
 const waiting=s.linked&&!s.stream?.key&&!s.legacyLink&&!!s.stream&&
  (s.linkSlow||['shell','custom','config','options','detached','unsupported'].includes(s.stream.stage)||s.stream.notice==='offline')
 s.fallback.hidden=!s.screenMode&&!waiting
 s.fallback.disabled=!!s.sending
 s.fallback.textContent=s.screenMode?'확장 다시 연결':'OpenCode 화면으로 연결'
 s.launchRow.hidden=!canLaunch&&!(waiting&&bridge?.OpenWSLAgent)
 s.routeBar.hidden=!native||!!s.direct&&!s.wslAgent
 s.agentMode.hidden=!s.wslAgent&&!s.linked
 if(s.linked)s.agentMode.textContent=linkInfo(s)[0]
 if(s.wslAgent)s.agentMode.textContent=name+' · WSL 에이전트'
 status.parentElement.hidden=status.hidden=s.linked||!!s.direct||!native
 if(!status.hidden){
  const detected=agents.includes(key)&&!s.disconnected
  status.dataset.state=!detected?'off':ok?'ready':'wait'
  let label=s.sending?'전송 중':inProgress(s.phase)?'응답 중':s.phase==='confirm'?'승인 필요':ok?'입력 가능':'입력칸 확인 필요'
  if(detected&&panelTool(key)&&label==='입력칸 확인 필요'){
   const editor=key==='opencode'?openComposer(lines):piComposer(lines,key)
   if(!editor)label=key==='opencode'&&s.history?.some(t=>t.from===key)?'대화 표시 중 · 입력칸 미감지':'입력칸 미감지'
   else if(editor.busy)label='작업 중'
   else if(!editor.empty)label='터미널에 작성 중인 글 있음'
  }
  status.textContent=(s.screenMode?'화면 읽기 · ':canLaunch?'터미널 · ':'')+(s.transport?s.transport+' · ':'')+(detected?name+' · '+label:'AI 미감지 · 도구 선택')
  status.title='터미널 화면에서 확인한 상태입니다. 클릭하면 이 탭의 도구를 선택할 수 있어요.'
 }
 if(s.linked)s.config.hidden=true
 else syncOptions(s,key)
 syncSendButton(s)
 s.input.placeholder=ok?name+(native&&!s.trial?'에 메시지 보내기':' · 예시 메시지 입력'):s.phase==='confirm'?'터미널에서 승인 여부를 확인하세요':inProgress(s.phase)?'응답을 기다리는 동안 작성하세요':'터미널에서 AI 실행 상태를 확인하세요'
 if(!ok&&(key==='omp'||key==='opencode')&&!s.sending&&!inProgress(s.phase)&&s.phase!=='confirm')s.input.placeholder='위 상태를 눌러 대화 영역을 확인하세요'
 if(canLaunch&&!ok&&!s.sending&&!inProgress(s.phase)&&s.phase!=='confirm')s.input.placeholder='위에서 에이전트를 열어 직접 대화할 수 있어요'
 if(!ok&&key==='codex'&&reviewing(lines))s.input.placeholder='터미널에서 Esc를 눌러 최신 대화로 돌아오세요'
 if(s.linked&&!ok)s.input.placeholder=s.stream?.key&&s.stream.notice!=='first'?'응답을 기다리는 동안 작성하세요':'터미널에서 첫 질문을 보내세요'
 s.send.title=ok?'보내기 · Enter':s.input.placeholder
 if(s.badge.dataset.logo!==key){
  const badge=logo(key)
  s.badge.replaceWith(badge);s.badge=badge
  s.watermark.replaceChildren(...(agents.includes(key)?[logo(key)]:[]))
 }
}
function scan(s){
 if(s.script||s.direct||s.linked||s.framePending)return
 const raw=rawScreen(s),framed=framedTool(raw)
 const keyHint=provider(s)
 const piFrame=!framed&&isPi(keyHint)&&piComposer(raw,keyHint)
 const lines=chatScreen(raw,s.override||framed||keyHint),text=lines.join('\n')
 const styleKey=piStyleKey(lines)
 const unchanged=text===s.last&&styleKey===s.styleKey&&s.key===provider(s)&&!s.codexChanged
 if(unchanged&&lines===raw)return
 s.last=text;s.styleKey=styleKey
 const signal=activity(lines,s.override||framed||keyHint)
 const detected=framed||(piFrame?keyHint:'')||(lines!==raw&&lines.some(l=>/^\s*❯/.test(l))?'claude':detectScreen(lines))
 s.confirmedFrame=!!(framed||piFrame)
 if(signal==='shell'){s.budget=null;s.terminalQuestions=[];s.outgoing=s.chatTurn=null;s.auto='';s.title='';s.process='';s.disconnected=true;s.codexState=''}
 else if(detected||s.process||s.title){if(detected)s.auto=detected;s.disconnected=false}
 const key=provider(s),i=agents.indexOf(key)
 const changed=s.key!==key
 s.key=key
 if(i!==-1&&!s.disconnected){
  if(key==='claude'){
   const budget=claudeBudget(raw)
   if(budget){
    const changed=budget.used!==s.budget?.used||budget.limit!==s.budget?.limit
    s.budget={...budget,at:Date.now()}
    if(changed)drawQuota()
   }
  }else s.budget=null
  const quotas=limits(raw)
  for(const [name,value] of Object.entries(quotas)){
   if(s.seen?.[name]!==value){readings[i].set(name,{value,at:Date.now()});drawQuota()}
  }
  s.seen=quotas
 }
 if(s.expandedTool&&(changed||signal==='shell'||s.term.buffer.active.type!=='alternate'))s.resize()
 if(unchanged&&!changed)return
 if(changed||signal==='shell'){if(s.owner===current)refresh()}
 if(s.sending)return
 const event=key==='codex'&&s.codexChanged?s.codexState:''
 s.codexChanged=false
 if(i!==-1||s.chat){
  const finished=event==='done'||event==='idle'&&inProgress(s.phase)
  if(key==='codex'&&reviewing(lines)){
   if(finished&&signal!=='confirm'){
    clearTimeout(s.settle);s.settle=null;s.outgoing=null
    setPhase(s,'done')
   }
   if(s.chat&&onScreen(s))composeState(s,lines)
   return
  }
  s.codexFinished=finished
  const rows=terminalRows(s,lines)
  s.codexFinished=false
  let next=signal
  if(!['shell','confirm'].includes(signal)){
   if(finished){next='done';s.outgoing=null}
   else if(event==='working'&&!inProgress(signal))next='working'
   else if(signal==='done'&&s.outgoing)next='idle'
  }
  if(next!=='idle'){
   clearTimeout(s.settle);s.settle=null
   setPhase(s,next==='shell'?'idle':next)
  }else if(inProgress(s.phase)||s.phase==='confirm'){
   const waiting=!!s.outgoing
   setPhase(s,waiting?'thinking':'writing')
   // Footer clocks and blinking hints can repaint faster than the idle
   // delay. Only a changed answer should restart that delay.
   const tail=rows.at(-1)?.text
   if(!s.settle||s.settleTail!==tail||s.settleWaiting!==waiting){
    clearTimeout(s.settle)
    s.settleTail=tail;s.settleWaiting=waiting
    s.settle=setTimeout(()=>{
     s.settle=null
     if(!s.live||s.direct||s.sending)return
     const latest=screen(s)
     if(!['idle','done'].includes(activity(latest,provider(s))))return
     setPhase(s,waiting?'idle':'done')
     if(s.chat)paintConversation(s,latest)
    },waiting?5000:360)
   }
  }
  if(s.chat){
   if(!onScreen(s)){s.pendingPaint=true;return}
   // Coalesce rapid repaints without withholding a long answer until idle.
   if(!inProgress(s.phase)||!s.lastPaint||performance.now()-s.lastPaint>=160){
    paintConversation(s,lines,rows)
   }else{
    composeState(s,lines)
    if(!s.repaint)s.repaint=setTimeout(()=>{
     s.repaint=null
     if(s.live&&s.chat&&!s.sending&&!s.framePending)paintConversation(s,screen(s))
    },160)
   }
  }
 }
}
// Only request a larger repaint for a clipped conversation. In particular,
// OpenCode centers its welcome editor, which must stay at its original size.
const historyRows=cols=>Math.min(400,Math.floor(48000/cols))
function recoverViewport(s,lines){
 if(!native||!s.chat||s.direct||s.disconnected||s.sending||s.expandedTool||
    !panelTool(s.key)||s.term.buffer.active.type!=='alternate'||s.term.rows>=historyRows(s.term.cols))return
 const open=s.key==='opencode'
 const editor=open?openComposer(lines):piComposer(lines,s.key)
 if(!editor||editor.start<4)return
 const hasTurn=s.history?.at(-1)?.from===s.key
 const clipped=hasTurn&&lines.slice(0,4).some(l=>l.trim())
 if(!clipped&&!(open&&lines.slice(0,editor.start).some(l=>/^\s*▣\s+/.test(l))))return
 s.expandedTool=s.key
 // An inactive tab is detached from the document. Its PTY still needs to
 // receive the resize so we can recover the answer before the next turn.
 s.term.resize(s.term.cols,historyRows(s.term.cols))
}
function terminalRows(s,lines){
 const buf=s.term.buffer.active
 let recovered=false
 // Recover a large reply that scrolled out between two terminal repaints.
 const turn=s.chatTurn
 if(turn&&turn.from===s.key&&buf.baseY&&buf.type==='normal'&&!s.disconnected){
  const q=turn.question.normalize('NFC').replace(/\s/g,'')
  const match=l=>/^\s*[❯›»〉>]/.test(l)&&l.trim().slice(1).normalize('NFC').replace(/\s/g,'')===q
  const locate=rows=>s.key==='pi'?(piSentPrompt(rows,turn.question,turn.repeated)?.start??-1):rows.findLastIndex(match)
  if(locate(lines)<0){
   const back=Math.max(0,Math.min(buf.baseY-(turn.baseY||0),320))
   const extended=rawScreen(s,back)
   const found=locate(extended)
   if(found>=0){lines=chatScreen(transcriptSlice(extended,found),s.key);recovered=true}
  }
 }
 const row=readArea({x:1,y:buf.cursorY+1,h:1,w:s.term.cols,join:true},s).trim()
 if(native&&!panelTool(s.key)&&row&&/^[›❯]/.test(row)){
  const i=lines.findLastIndex(line=>line.trim()===row)
  if(i>=0&&i>=lines.length-8&&!s.sent?.includes(row.slice(1).trim()))lines=lines.filter((_,j)=>j!==i)
 }
 const submitted=s.key==='pi'&&s.rawSubmit
 const previous=s.history?.at(-1)
 const rows=conversation(s,lines,recovered,buf.type==='alternate'&&s.chat)
 // The first complete prompt card is authoritative. Enter may arrive
 // before the PTY has echoed the last keystrokes of a terminal draft.
 if(submitted&&s.history?.at(-1)&&s.history.at(-1)!==previous){
  s.chatTurn=s.history.at(-1)
  s.chatTurn.baseY=buf.baseY
 }
 recoverViewport(s,lines)
 return rows
}
function scrollToLatest(s){
 s.follow=true
 s.jump.hidden=true
 if(s.feed.clientHeight)s.feed.scrollTop=s.feed.scrollHeight
}
function onScreen(s){
 return !document.hidden&&s.owner===current&&!$('dock').hidden&&s.el.isConnected
}
function paintConversation(s,lines=[],list){
 clearTimeout(s.repaint);s.repaint=null;s.lastPaint=performance.now()
 const feed=s.feed
 // Always ingest terminal frames; the hidden pane only defers its DOM.
 if(!s.linked&&!s.direct&&!list)list=s.preview||terminalRows(s,lines)
 if(!onScreen(s)){s.pendingPaint=true;return}
 s.pendingPaint=false
 const key=provider(s)
 composeState(s,lines)
 if(s.linked){
  list=s.stream?.turns||[]
  // Pi can report busy before the user turn reaches the saved branch.
  // Preview it without mutating snapshots, including on tab switches.
  if(isPi(key)&&s.pendingLive&&s.pendingLive.key===s.stream.key)
   list=[...list,{me:true,text:s.pendingLive.text}]
  if(!list.length){
   const [,text]=linkInfo(s)
   if(text)list=[{system:true,text}]
  }
  if(s.stream?.short)list=[{system:true,text:'긴 대화에서 최근 내용만 표시합니다.'},...list]
  const problem={editor:'전송 전 중단 · 터미널에서 Claude의 빈 입력칸과 승인 요청을 확인하세요.',read:'대화 내용을 가져오지 못했습니다.',closed:'이 대화가 닫혔습니다.',send:'전송을 확인하지 못했습니다. 터미널을 확인하세요.',size:'응답이 너무 커서 터미널에서 확인해야 합니다.',offline:'직접 연결이 끊겼습니다. 터미널에서 확인하세요.'}[s.stream?.notice]
  if(problem)list=[...list,{system:true,text:problem}]
 }
 if(!list)list=s.turns
 if(s.sourceView&&!s.direct&&!s.linked){
  // Only live visible characters, never terminal escape sequences, HTML,
  // scrollback, or text from a different pane.
  const {left,right}=paneBounds(s.term,key,s.boundary)
  const text=readArea({x:left+1,y:1,w:s.term.cols-left-right,h:s.term.rows,physical:true},s).trimEnd()
  list=[{system:true,text:text||'터미널 출력 대기 중'}]
 }
 const rows=list.length||!s.direct&&(panelTool(key)||key==='terminal')?list:[{system:true,text:s.direct?s.dir+' · 새 대화입니다. 첫 메시지를 입력하세요.':'터미널 출력 대기 중'}]
 rows.forEach((msg,index)=>{
  const old=feed.children[index],from=msg.from||key
  const who=msg.me?'mine':msg.system?'console':'response'
  if(old&&old.className===who&&old.raw===msg.text&&old.from===from)return
  const item=node('article',who)
  item.raw=msg.text;item.from=from
  if(who==='response'){
   const author=node('div','row author',providerName(from)||'터미널')
   author.prepend(logo(from));item.append(author)
  }
  const body=node('div',msg.me?'balloon':'messageBody')
  if(msg.me||msg.system)body.textContent=msg.text
  else rich(body,msg.text,s.direct&&native&&!s.trial&&!s.wslAgent?s.openImage:null)
  item.append(body)
  if(old)old.replaceWith(item)
  else feed.append(item)
 })
 while(feed.children.length>rows.length)feed.lastChild.remove()
 if(s.follow)scrollToLatest(s)
}
function toggleChat(id){
 const s=sessions.get(id)
 if(!s?.live||s.direct||s.script)return
 if(s.sending){s.switchAfterSend=!s.switchAfterSend;return}
 api.getPanel(id)?.api.setActive()
 s.chat=!s.chat;s.mount.inert=s.chat
 s.el.classList.toggle('talk',s.chat)
 if(s.chat){
  s.wakePoll();s.term.blur();s.checkTransport();paintConversation(s,screen(s));s.input.focus({preventScroll:true})
  if(!s.follow)s.feed.scrollTop=s.readTop
  s.resize()
 }else{s.resize();s.term.focus()}
 refresh()
}
const drawLinks=quickActions({current:()=>current,saving:()=>saving,bridge,node,iconNode,action,link,tell,persist,showK9s,run(item){
 const key=item.mode+'|'+(shellName==='cmd.exe'&&item.mode==='local'?item.file.toLowerCase():item.file)
 for(const p of projects){
  const running=[...p.sessions.values()].find(s=>s.script===key)
  if(running){
   if(p===current)desk(running.id)
   tell('이미 실행 중이에요 · '+p.name);return
  }
 }
 if(!bridge?.StartScript){tell('이 버전에서는 스크립트를 실행할 수 없어요.');return}
 if(slots.size>=slotIds.length){tell('실행 중인 터미널이 6개예요. 한 개를 종료해 주세요.');return}
 view('terminal')
 // A repeated launch can reuse only its own completed result pane.
 let id=allPanels(current).find(k=>{
  const s=sessions.get(k)
  return s.lastScript===key&&!s.busy&&!s.live&&!s.ticket&&s.el.classList.contains('finished')
 })
 if(id)desk(id)
 else if(api.panels.length<6)id=create('within')
 else if(freePanel()){$('newPage').click();id=active()}
 else tell('사용하지 않는 패널을 닫은 뒤 실행해 주세요.')
 if(!id)return
 const s=sessions.get(id)
 if(!s||s.live||s.busy||s.ticket)return
 labels.set(id,item.label);s.override='terminal'
 s.el.querySelector('h2').textContent=item.label
 s.runScript(item,key)
}})
function showK9s(){
 const s=[...sessions.values()].find(s=>api.getPanel(s.id)&&provider(s)==='k9s')
 if(!s){$('kDialog').showModal();return}
 if(!s.live){desk(s.id);tell('셸 시작 후 직접 실행하세요  ·  k9s --readonly');return}
 if(current.pin?.id===s.id&&current.pin.auto){desk(s.id);return}
 current.pin={id:s.id,auto:true}
 syncBoard();refresh();tell('K9s 리소스를 고정했어요. 다시 누르면 원본이 열립니다.')
}
$('kNew').onclick=()=>{
 $('kDialog').close();view('terminal')
 const id=create('within')
 if(!id)return
 labels.set(id,'K9s');sessions.get(id).override='k9s'
 const pane=panels.get(id)
 pane.querySelector('h2').textContent='K9s'
 pane.querySelector('.shellmeta').textContent='셸 시작 후 직접 실행  ·  k9s --readonly'
 refresh()
}
let messageTimer
function tell(msg){
 $('feedback').textContent=msg;clearTimeout(messageTimer)
 messageTimer=setTimeout(()=>$('feedback').textContent='',2900)
}
function demoReply(prompt){
 if(/흐름도|고양이|서식 테스트|표.*그림.*보내/.test(prompt))return new Promise(resolve=>setTimeout(()=>resolve(formatExample),350))
 const canvas=node('canvas')
 canvas.width=880;canvas.height=286
 const ctx=canvas.getContext('2d')
 ctx.fillStyle='#202731';ctx.fillRect(0,0,880,286)
 ctx.font='600 24px -apple-system, sans-serif';ctx.fillStyle='#eef4ff'
 ctx.fillText('모바일 화면 너비별 검토 결과',34,48)
 ctx.font='21px Menlo, monospace'
 const data=[['360 px',8],['390 px',9],['430 px',11]]
 for(const [i,[name,value]] of data.entries()){
  const y=88+61*i
  ctx.fillStyle='#c9d3df';ctx.fillText(name,34,y+18)
  ctx.fillStyle='#35404f';ctx.beginPath();ctx.roundRect(157,y,576,22,8);ctx.fill()
  ctx.fillStyle='#78aafa';ctx.beginPath();ctx.roundRect(157,y,value*48,22,8);ctx.fill()
  ctx.fillStyle='#edf3ff';ctx.fillText(value+' / 12',748,y+18)
 }
 const picture=canvas.toDataURL('image/png')
 const text='**모바일 검토 요약**\n\n| 화면 너비 | 통과 | 재확인 |\n| --- | --- | --- |\n| 360 px | 8 | 4 |\n| 390 px | 9 | 3 |\n| 430 px | 11 | 1 |\n\n![검토 결과]('+picture+')\n예시 데이터입니다. 실제 AI에 전송되지 않았어요.'
 return new Promise(resolve=>setTimeout(()=>resolve(text),950))
}
const defaultOptions=()=>({model:'',effort:'',auto:false})
let optionNumber=0
function syncOptions(s,key){
 const bar=s.config
 bar.hidden=!['claude','codex','opencode'].includes(key)&&!(key==='pi'&&s.direct)
 if(bar.hidden)return
 bar.disabled=!!s.sending
 if(bar.dataset.key===key&&bar.bound===s.options)return
 bar.dataset.key=key;bar.bound=s.options
 const opt=s.direct?s.options:defaultOptions()
 const model=node('input','modelName'),list=node('datalist'),effort=node('select','effort')
 const open=key==='opencode'
 list.id='modelList'+(++optionNumber)
 model.setAttribute('list',list.id);model.autocomplete='off';model.spellcheck=false;model.maxLength=180
 model.setAttribute('aria-label','모델');model.placeholder='기본 모델';model.value=opt.model
 model.title=open?'모델 ID · 제공자/모델 형식, 비워 두면 CLI 기본값':'모델 ID · 비워 두면 CLI 기본값'
 function suggest(names){for(const n of names)list.append(new Option(n,n))}
 if(key==='claude')suggest(['sonnet','opus','haiku'])
 if(key==='codex'&&bridge?.CodexModels)bridge.CodexModels().then(suggest).catch(()=>{})
 effort.setAttribute('aria-label','추론 강도')
 effort.add(new Option('추론 기본',''))
 for(const [v,label] of Object.entries({minimal:'최소',low:'낮음',medium:'중간',high:'높음',xhigh:'매우 높음',max:'최대'})){
  if(v==='minimal'&&key==='claude'||v==='max'&&key==='codex')continue
  effort.add(new Option('추론 '+label,v))
 }
 effort.value=opt.effort;effort.title='모델이 지원하는 추론 강도를 선택하세요'
 const auto=node('button','autoWork')
 auto.setAttribute('role','switch');auto.setAttribute('aria-label','자동 진행')
 auto.append(node('i'),node('span','','자동 진행'))
 const warning={pi:'Pi 도구 허용 · 파일 읽기, 수정과 명령 실행',codex:'작업 폴더 쓰기 및 승인 요청 자동 검토',claude:'파일 수정 자동 승인',opencode:'Build · 권한 범위 내에서 파일 수정과 명령 실행'}[key]
 const apply=node('button','applyAgent','새 대화 ↗')
 apply.title='실행 중인 터미널은 유지하고 선택한 설정으로 새 대화를 엽니다. 기존 대화는 옮기지 않습니다.'
 const error=node('span','optionError')
 error.setAttribute('role','alert')
 function changed(){
  const value=model.value.trim()
  const valid=!value||/^[a-z0-9][a-z0-9_./:@+~-]{0,179}$/i.test(value)&&(!open||/^[^/]+\/.+/.test(value))
  opt.model=value;opt.effort=effort.value
  model.setAttribute('aria-invalid',String(!valid))
  error.textContent=valid?'':open?'제공자/모델 형식으로 입력하세요.':'모델 ID를 확인하세요.'
  auto.setAttribute('aria-checked',String(opt.auto))
  auto.title='자동 진행 · '+warning
  apply.disabled=!valid
  apply.textContent=opt.model||opt.effort||opt.auto?'새 대화에 적용 ↗':'새 대화 ↗'
  syncSendButton(s)
 }
 model.oninput=effort.onchange=changed
 model.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();s.input.focus()}}
 auto.onclick=()=>{
  if(!opt.auto&&native&&!s.trial&&!confirm(warning+' 기능을 켤까요?'))return
  opt.auto=!opt.auto;changed()
 }
 apply.onclick=()=>{
  if(s.sending||!s.live||provider(s)!==key||current!==s.owner)return
  if(open&&bridge?.OpenWSLAgent&&(s.ticket||s.transport==='WSL'))return chooseWSL(null,{...opt})
  const id=create('within')
  if(id)sessions.get(id).openAgent(key,{...opt})
 }
 bar.replaceChildren(model,list,effort,auto)
 if(!s.direct&&!(open&&bridge?.OpenWSLAgent&&s.transport!=='SSH'))bar.append(apply)
 bar.append(error)
 changed()
}
function chooseWSL(id,options=defaultOptions(),tool='opencode'){
 const name=providerName(tool)
 $('wslHeading').textContent=name+' · WSL 에이전트'
 $('wslTool').textContent=name
 $('wslWhich').textContent='command -v '+tool
 $('wslBinName').textContent=name+' 경로'
 const dialog=$('wslAgent'),submit=$('openWslChat'),error=$('wslError'),close=dialog.querySelector('.close')
 const check=$('checkWslCli'),find=$('findSessions'),select=$('wslSession')
 $('wslHistory').hidden=tool!=='opencode'||!bridge?.ListOpenCodeSessions||!bridge?.ResumeOpenCodeSession
 const sync=()=>{
  $('resumeNote').hidden=!select.value
  submit.textContent=select.value?'선택한 대화 이어가기':'에이전트 열기'
 }
 const resetList=()=>{
  select.replaceChildren()
  $('sessionLabel').hidden=true
  sync()
 }
 check.hidden=!bridge?.CheckWSLAgent
 const fields=['wslDistro','wslFolder','wslBinary'].map(k=>$(k))
 const created=!id
 let target=id,opened=false
 const clear=()=>{error.textContent='';error.classList.remove('passed')}
 clear()
 resetList()
 dialog.oninput=e=>{
  clear()
  if(fields.includes(e.target))resetList()
 }
 select.onchange=sync
 $('wslAdvanced').open=false
 for(const field of fields)field.value=''
 dialog.oncancel=e=>{if(submit.disabled)e.preventDefault()}
 dialog.onclose=()=>{
  resetList()
  if(opened)sessions.get(target)?.input.focus()
  else if(created&&target)remove(api.getPanel(target))
 }
 async function run(test,listing=false){
  if(submit.disabled)return
  clear()
  const args=fields.map(field=>field.value.trim())
  if(!args[1]){error.textContent='작업 폴더를 입력하세요.';$('wslFolder').focus();return}
  const button=listing?find:test?check:submit,label=button.textContent
  select.disabled=find.disabled=submit.disabled=close.disabled=check.disabled=true
  fields.forEach(f=>f.disabled=true)
  button.textContent='확인 중…'
  try{
   if(listing){
    resetList()
    const entries=await bridge.ListOpenCodeSessions(...args)
    if(!entries.length){error.textContent='최근 100개에 이 폴더의 대화가 없습니다. 터미널에서 pwd로 폴더를 확인하세요.';return}
    select.add(new Option('새 대화로 시작',''))
    for(const {id,title,updated} of entries){
     const stamp=updated?new Date(updated).toLocaleString('ko-KR',{dateStyle:'short',timeStyle:'short'}):''
     select.add(new Option(stamp+' · '+(title||'제목 없음')+' · '+id.slice(-6),id))
    }
    $('sessionLabel').hidden=false
    return
   }
   if(test){
    error.textContent=await bridge.CheckWSLAgent(tool,...args)
    error.classList.add('passed')
    return
   }
   target||=create('within')
   if(!target){error.textContent='사용하지 않는 탭을 닫고 다시 시도하세요.';return}
   opened=await sessions.get(target).openAgent(tool,options,false,args,select.value)
   if(opened)dialog.close()
   else error.textContent='빈 탭이 필요합니다. 실행 중인 세션을 확인하세요.'
  }catch(e){error.textContent=String(e?.message||e).replace(/^Error: /,'').slice(0,200)}
  finally{
   select.disabled=find.disabled=submit.disabled=close.disabled=check.disabled=false
   fields.forEach(f=>f.disabled=false)
   button.textContent=label
  }
 }
 find.onclick=()=>run(false,true)
 check.onclick=()=>run(true)
 submit.onclick=()=>run(false)
 dialog.showModal();$('wslFolder').focus()
}
for(const id of ['wslFolder','wslDistro','wslBinary'])onEnter(id,()=>$('openWslChat').click())
// Keep the CLI launch independent from detection of the foreground
// process, composer, remote PID, or theme in a running terminal.
function agentLinks(start){
 const row=node('div','agentLinks')
 row.append(node('small','','WSL 에이전트'))
 for(const key of ['opencode','pi']){
  const b=node('button','launchAgent',providerName(key)+(key==='opencode'&&bridge?.ResumeOpenCodeSession?' 이어가기':''))
  b.dataset.tool=key
  b.prepend(logo(key))
  b.title=key==='opencode'&&bridge?.ResumeOpenCodeSession?'기존 대화 선택 또는 새 대화 열기':providerName(key)+' · 새 에이전트 대화 열기'
  b.onclick=()=>start(key)
  row.append(b)
 }
 return row
}
function chooseAgent(id){
 $('agentChoices').replaceChildren()
 if(!native)$('agentNote').textContent='체험판에서는 도구를 선택하면 예시 대화가 열립니다. 실제 AI에 연결하지 않습니다.'
 $('tryOpen').hidden=!native
 $('tryOpen').onclick=()=>{
  $('agentPicker').close()
  const target=id||create('within')
  if(target)sessions.get(target).openAgent('opencode',defaultOptions(),true)
 }
 for(const key of ['claude','codex','opencode']){
  const b=node('button')
  b.append(logo(key),node('b','',providers[agents.indexOf(key)]),node('small','',key==='codex'?'읽기 전용 · Git 폴더':key==='opencode'?'Plan · 모델 선택 가능':'계획 모드'),iconNode('next'))
  if(bridge?.HasAgent){
   b.disabled=true
   bridge.HasAgent(key).then(found=>{
    b.disabled=!found
    if(!found)b.querySelector('small').textContent='CLI 경로 확인 필요'
   }).catch(()=>{b.disabled=false})
  }
  b.onclick=()=>{
   $('agentPicker').close()
   const target=id||create('within')
   if(target)sessions.get(target).openAgent(key)
  }
  $('agentChoices').append(b)
 }
 if(bridge?.OpenWSLAgent){
  const group=node('div','wslChoices')
  group.append(node('small','','WSL 에이전트'))
  for(const tool of ['opencode','pi']){
   const b=node('button')
   b.id=tool==='pi'?'choosePiChat':'chooseWslChat'
   b.append(logo(tool),node('b','',providerName(tool)+' · WSL'),node('small','',tool==='pi'?'도구 기본 꺼짐':'새 대화 · 이어가기'),iconNode('next'))
   b.onclick=()=>{$('agentPicker').close();chooseWSL(id,defaultOptions(),tool)}
   group.append(b)
  }
  const more=node('details','extraEnv')
  more.append(node('summary','','WSL에서 실행'),group)
  $('agentChoices').append(more)
 }
 $('agentPicker').showModal()
}
$('agentPlus').onclick=()=>chooseAgent()
function shell(id,el){
 const owner=current
 let slot
 const name=items[id][0]
 el.classList.add('shell','pickShell')
 el.innerHTML='<div class="splash"><div class="startInfo"><span class="promptMark" aria-hidden="true">❯<span>_</span></span><h2></h2><div class="shellmeta"></div></div></div><button class="start"></button><div class="terminal"></div>'
 el.querySelector('h2').textContent=name
 const term=new Terminal({fontSize:14,lineHeight:1.3,fontFamily:'Menlo,Consolas,"Apple SD Gothic Neo","Malgun Gothic",monospace',scrollback:1500,cursorBlink:true,disableStdin:true,allowProposedApi:true,windowsPty,scrollOnUserInput:false,...terminalPalette(darkSurface)})
 const fit=new FitAddon(),mount=el.lastElementChild,btn=el.querySelector('.start')
 const aiStart=link('spark','에이전트 대화',()=>chooseAgent(id))
 aiStart.classList.add('aiStart')
 const startButtons=node('div','startButtons'),row=node('div','launchRow')
 startButtons.append(btn,row)
 const more=node('div','extraEnv')
 const expand=action('down','WSL 추가 옵션',()=>showOptions(more.hidden),'wslMore')
 function showOptions(open){
  more.hidden=!open
  expand.setAttribute('aria-expanded',String(open))
 }
 const keep=node('button','keepWSL')
 function wslChoice(reconnect=false){
  showOptions(false)
  expand.hidden=reconnect||!more.childElementCount
  keep.innerHTML=icon('stack')+(reconnect?'WSL 다시 연결':'WSL')
  keep.title=reconnect?'보관한 WSL 작업 다시 연결':'기본 WSL에서 열기 · AO를 닫아도 로그아웃 전까지 계속 실행'
 }
 function shellChoices(){
  btn.innerHTML=icon('terminal')+'<b>'+(native?'일반 터미널 열기':'예시 터미널 열기')+'</b>'+icon('next')
  el.querySelector('.shellmeta').textContent=native?shellName+'  ·  홈 폴더':'오프라인 체험  ·  예시 세션'
  wslChoice()
 }
 if(retained){
  startButtons.classList.add('canKeep')
  const group=node('div','wslButtons')
  group.append(keep,expand)
  row.append(group)
  if(bridge?.OpenLiveWSL){
   const liveButton=node('button','liveWSL')
   liveButton.innerHTML=icon('spark')+'<b>WSL 대화 연결</b><small>터미널과 대화 보기에서 같은 작업 이어가기</small>'
   const tools=node('span','supportedTools')
   for(const key of ['claude','opencode','pi','omp']){
    const item=node('span')
    item.append(logo(key),providerName(key))
    tools.append(item)
   }
   liveButton.append(tools)
   liveButton.title='이 탭에서만 임시 CLI 확장을 사용합니다. WSL에 설치된 Python 3와 Bash 또는 Zsh가 필요합니다.'
   liveButton.onclick=()=>session.connectWSL('',false,true)
   more.append(liveButton)
  }else if(bridge?.OpenWSLAgent){
   const links=agentLinks(key=>chooseWSL(id,defaultOptions(),key))
   more.append(links)
  }
  if(more.childElementCount)startButtons.append(more)
  startButtons.addEventListener('keydown',e=>{
   if(e.key==='Escape'&&!more.hidden){showOptions(false);expand.focus()}
  })
 }
 row.append(aiStart)
 el.querySelector('.splash').append(startButtons)
 // Match the width of CJK and emoji clusters before the very first PTY frame.
 term.loadAddon(new UnicodeGraphemesAddon())
 term.loadAddon(fit);term.open(mount)
 const stopPipes=connectPipes(term)
 term.parser.registerOscHandler(52,()=>true)
 term.parser.registerOscHandler(8,()=>true)
 const bubbles=node('section','bubbles'),feed=node('div','feed')
 const watermark=node('div','watermark')
 watermark.setAttribute('aria-hidden','true')
 bubbles.onpointerdown=()=>{if(owner===current&&active()!==id)api.getPanel(id)?.api.setActive()}
 const compose=node('div','compose'),input=node('input'),badge=logo('terminal')
 input.maxLength=3600;input.autocomplete='off';input.spellcheck=false;input.setAttribute('aria-label','대화 메시지')
 const send=action('arrow','보내기',submit,'send')
 const config=node('fieldset','quickOptions')
 config.setAttribute('aria-label','대화 옵션')
 compose.append(badge,input,send)
 const connection=node('button','connection')
 connection.onclick=()=>editLabel(id)
 connection.hidden=true
 const routeBar=node('div','routeBar'),agentMode=node('span','agentMode')
 const launchRow=agentLinks(tool=>{
  if(!session.live||session.direct||session.owner!==current)return
  const opt=defaultOptions()
  if(tool==='opencode'&&provider(session)===tool){
   const model=config.querySelector('.modelName')
   if(model?.getAttribute('aria-invalid')==='true'){model.focus();return}
   if(model)opt.model=model.value.trim()
   opt.effort=config.querySelector('.effort')?.value||''
   opt.auto=config.querySelector('.autoWork')?.getAttribute('aria-checked')==='true'
  }
  chooseWSL(null,opt,tool)
 })
 const source=node('button','sourceView','원문')
 source.title='현재 터미널 화면을 글자로 보기'
 source.setAttribute('aria-pressed','false')
 source.onclick=()=>{
  if(!session.live||session.direct)return
  session.sourceView=!session.sourceView
  source.setAttribute('aria-pressed',String(session.sourceView))
  source.textContent=session.sourceView?'대화':'원문'
  source.title=session.sourceView?'대화로 돌아가기':'현재 터미널 화면을 글자로 보기'
  feed.classList.toggle('showSource',session.sourceView)
  session.follow=true
  paintConversation(session,screen(session))
 }
 const routeState=node('div','row routeState')
 routeState.append(connection,source)
 const fallback=node('button','screenFallback')
 fallback.hidden=true
 fallback.title='현재 탭의 화면만 읽습니다. OpenCode 입력칸을 확인한 뒤에만 전송합니다.'
 fallback.onclick=()=>{
  if(!session.live||session.sending||session.pendingLive||session.owner!==current)return
  clearTimeout(session.linkTimer);clearTimeout(session.livePoll);session.livePoll=null
  session.pollEpoch=(session.pollEpoch||0)+1
  session.sourceView=false;feed.classList.remove('showSource')
  source.textContent='원문';source.setAttribute('aria-pressed','false')
  session.screenMode=!session.screenMode
  session.linked=!session.screenMode
  session.follow=true
  session.last='';session.linkSlow=false
  if(session.screenMode){
   session.savedOverride=session.override
   session.override='opencode'
   session.key='opencode'
   scan(session)
  }else{
   session.override=session.savedOverride||''
   session.stream=null
   setPhase(session,'idle')
   pollLive(generation)
  }
  paintConversation(session,screen(session));refresh()
 }
 routeBar.append(routeState,agentMode,fallback,launchRow)
 routeBar.hidden=true
 const progress=node('div','phase');progress.hidden=true;progress.setAttribute('role','status')
 progress.append(node('i','loader'),node('span'))
 const viewport=node('div','chatViewport')
 const jump=link('arrow','맨 아래로',()=>scrollToLatest(session))
 jump.className='jumpLatest';jump.hidden=true
 viewport.append(feed,jump)
 bubbles.append(watermark,viewport,progress,config,routeBar,compose);el.append(bubbles)
 const session={term,live:false,btn,shellChoices,resize,owner,id,mount,el,feed,jump,follow:true,readTop:0,input,send,badge,watermark,progress,config,connection,routeBar,agentMode,launchRow,fallback,options:defaultOptions(),chat:false,state:0,phase:"idle"}
 const tools=node('div','panelActions')
 const grip=node('div','panelDrag')
 grip.innerHTML=icon('grip')
 const handleTitle=node('span','truncate')
 grip.append(handleTitle)
 grip.title='끌어서 배치 · 가장자리로 분할 · 가운데로 겹치기'
 grip.onpointerdown=e=>panelDrag(api,e,session,()=>{
  desk(id)
  if(retained)saveResume()
 })
 tools.setAttribute('role','group');tools.setAttribute('aria-label','패널 조작')
 const zoom=action('max','전체 보기',()=>{
  if(owner!==current)return
  const panel=api.getPanel(id)
  if(!panel)return
  panel.api.setActive();maximize(panel)
 },'panelZoom')
 const close=action('close','패널 닫기',async()=>{
  if(owner!==current||session.busy)return
  const panel=api.getPanel(id)
  if(!panel||api.panels.length<2)return
  // Reuse the session's own stop confirmation, even for an inactive panel.
  // A cancellation, failed stop or project change must leave the panel intact.
  close.disabled=true
  try{
   if(session.live)await btn.onclick()
   if(!session.live&&!session.busy&&owner===current&&api.getPanel(id)===panel)remove(panel)
  }catch{tell('종료를 확인하지 못해 패널을 유지했습니다.')}
  finally{close.disabled=false}
 },'panelClose')
 tools.append(grip,zoom,close);el.append(tools)
 session.panelActions=(multiple,split,expanded)=>{
  tools.hidden=!multiple
  if(handleTitle.textContent!==labelOf(id))handleTitle.textContent=labelOf(id)
  grip.hidden=expanded
  zoom.hidden=!split&&!expanded
  const title=expanded?'분할로 돌아가기':'전체 보기'
  if(zoom.title!==title){
   zoom.title=title;zoom.setAttribute('aria-label',title)
   zoom.innerHTML=icon(expanded?'min':'max')
  }
 }
 function trackReading(){
  if(!feed.clientHeight||!session.chat||!onScreen(session))return
  session.readTop=feed.scrollTop
  session.follow=feed.scrollHeight-feed.clientHeight-feed.scrollTop<=24
  if(jump.hidden!==session.follow)jump.hidden=session.follow
 }
 function fitReading(){
  if(!feed.clientHeight||!onScreen(session))return
  if(session.pendingPaint&&session.chat&&!session.sending&&!session.framePending)paintConversation(session,session.direct?[]:screen(session))
  if(session.follow)scrollToLatest(session)
  else feed.scrollTop=session.readTop
 }
 // Stop auto-follow on the wheel gesture itself, before a queued paint
 // can jump to the bottom while the browser is still dispatching scroll.
 feed.addEventListener('wheel',e=>{
  if(e.deltaY<0&&feed.scrollTop>0&&!e.ctrlKey){session.follow=false;jump.hidden=false}
 },{passive:true})
 feed.addEventListener('scroll',trackReading,{passive:true})
 feed.addEventListener('load',fitReading,true)
 const feedObserver=new ResizeObserver(fitReading)
 feedObserver.observe(feed)
 let composing=false
 input.oncompositionstart=()=>composing=true
 input.oncompositionend=()=>composing=false
 input.oninput=()=>syncSendButton(session)
 input.onkeydown=e=>{
  if(e.isComposing||composing||e.keyCode===229)return
  if(e.key==='Enter'){e.preventDefault();if(!e.repeat)submit()}
 }
 function finishSend(){
  session.sending=false
  session.preview=null
  if(!session.switchAfterSend)return
  session.switchAfterSend=false
  if(!session.chat||!session.live)return
  session.chat=false;session.mount.inert=false
  el.classList.remove('talk')
  if(onScreen(session)){
   session.resize()
   if(active()===id)term.focus()
  }
  if(current===owner)refresh()
 }
 async function submit(){
  if(composing||session.sending||!session.chat||!session.live||owner!==current||active()!==id)return
  const text=input.value.trim().normalize('NFC'),key=provider(session)
  if(!text||!agents.includes(key))return
  const lines=session.direct?[]:screen(session),gen=generation
  if(session.direct&&config.querySelector('[aria-invalid=true]')){config.querySelector('input').focus();return}
  if(!ready(session,lines)){composeState(session,lines);return}
  clearTimeout(session.settle);session.settle=null
  session.sending=true;send.disabled=true;session.key=key
  if(session.linked){
   const key=session.stream.key
   const sent={text,key,old:session.stream.turns.filter(t=>t.me).length,pi:isPi(session.stream.tool)}
   session.pendingLive=sent
   clearTimeout(session.liveWarning)
   input.value=''
   if(sent.pi){
    setPhase(session,'thinking')
    paintConversation(session)
   }
   scrollToLatest(session)
   try{
    if(session.stream.tool==='claude'){
     const target=await bridge.RemoteTarget(slot)
     if(!target?.startsWith('@wsl:'))throw Error('연결을 확인하지 못했습니다.')
     await sendRemote({bridge,slot,target,key:'claude',text,bracketed:!!term.modes.bracketedPasteMode,
      read:()=>session.framePending?[]:rawScreen(session),
      valid:()=>gen===generation&&session.live&&session.chat&&session.stream?.key===key&&!session.stream.busy})
    }else await bridge.LiveSend(slot,key,text)
    if(gen!==generation)return
    if(session.pendingLive===sent&&!(sent.pi&&session.stream.busy)){
     setPhase(session,'thinking')
     session.liveWarning=setTimeout(()=>{
      if(gen!==generation||session.pendingLive!==sent)return
      session.pendingLive=null
      session.stream.notice='send'
      setPhase(session,'error')
      paintConversation(session)
     },12000)
    }
   }catch(err){
    if(gen!==generation||session.pendingLive!==sent)return
    session.pendingLive=null
    if(!input.value)input.value=text
    if(session.stream)session.stream.notice=String(err?.message||'').startsWith('전송 전 중단')?'editor':'send'
    setPhase(session,'error')
   }finally{
    if(gen===generation){finishSend();paintConversation(session)}
   }
   return
  }
  if(session.direct){
   session.turns.push({me:true,text})
   input.value=''
   setPhase(session,'thinking')
   paintConversation(session);scrollToLatest(session)
   try{
    const answer=native&&!session.trial?await bridge.AgentTurn(slot,text,session.options):await demoReply(text)
    if(gen!==generation||!session.live)return
    session.turns.push({from:key,text:answer})
    if(session.turns.length>160)session.turns.splice(0,2)
    setPhase(session,'done')
   }catch(err){
    if(gen!==generation)return
    session.turns.pop()
    if(!input.value)input.value=text
    session.turns.push({system:true,text:'대화가 완료되지 않았습니다. '+String(err).slice(0,180)})
    setPhase(session,'error')
   }finally{
    if(gen===generation&&session.live){finishSend();paintConversation(session)}
   }
   return
  }
  // Render locally before waiting for the PTY. Commit the turn only once
  // the write succeeds. Never retry a possibly delivered message.
  const previewRows=(session.history||[]).flatMap(t=>[{me:true,text:t.question},...t.answers])
  input.value=''
  setPhase(session,'thinking')
  session.preview=[...previewRows,{me:true,text}]
  paintConversation(session,lines,session.preview)
  syncRuns(allPanels(current))
  scrollToLatest(session)
  const baseY=term.buffer.active.baseY
  let delivered=false,failure='전송 전 중단 · 탭이나 입력 상태가 바뀌었습니다.'
  try{
   // Focus is required to start a submit. Once started, pin both writes to
   // the initiating session and generation even when another tab is active.
   await queue
   if(gen!==generation||!session.live||!session.chat||owner.sessions.get(id)!==session||provider(session)!==key)return
   if(native){
    if(!canSend(screen(session),key,session.process===key))return
    session.codexState='';session.codexChanged=false
    failure='전송 결과가 불확실합니다. 터미널에서 확인하세요.'
    const bracketed=!!term.modes.bracketedPasteMode
    const target=bridge.RemoteTarget&&remoteTool(key)?await bridge.RemoteTarget(slot):''
    if(session.screenMode&&!target?.startsWith('@wsl:')){
     failure='전송 전 중단 · 연결된 WSL 터미널을 확인하지 못했습니다.'
     return
    }
    if(gen===generation)session.transport=transportName(target)
    const valid=()=>gen===generation&&session.live&&session.chat&&owner.sessions.get(id)===session&&
     provider(session)===key&&!session.disconnected
    if(!valid()||session.framePending||!canSend(screen(session),key,session.process===key)){
     failure='전송 전 중단 · 탭이나 입력 상태가 바뀌었습니다.'
     return
    }
    if(target)await sendRemote({bridge,slot,target,key,text,bracketed,read:()=>session.framePending?[]:rawScreen(session),valid})
    else await bridge.Chat(slot,text,key,bracketed)
   }
   if(gen!==generation||!session.live)return
   recordSend(session,text)
   session.chatTurn.baseY=baseY
   session.beforeSend=lines.join('\n')
   delivered=true
   if(!native){
    const display=text.replace(/[\x00-\x1f\x7f-\x9f]/g,'')
    await new Promise(r=>setTimeout(r,350))
    if(gen!==generation||!session.live)return
    term.write('\r\n'+(key==='codex'?'› ':'❯ ')+display+'\r\n'+providers[agents.indexOf(key)]+': 예시 메시지를 받았어요. 실제 AI에는 전송되지 않습니다.\r\nTask completed')
   }
  }catch(err){
   // A partial write might already be at the prompt. Never retry automatically.
   const reason=String(err?.message||err).replace(/^Error: /,'')
   if(/^(전송 전 중단|입력 후 실행 상태|대화에는 한 줄|터미널에서 Enter|대화 입력을 확인)/.test(reason))failure=reason
  }finally{
   if(gen===generation&&session.live){
    finishSend()
    if(!delivered){
     if(!input.value)input.value=text
     else previewRows.push({system:true,text:'전송 미확인 · '+text})
     setPhase(session,'error')
     paintConversation(session,screen(session),previewRows)
     progress.lastChild.textContent=failure
    }else{
     session.last='';scan(session)
    }
    syncSendButton(session)
    if(onScreen(session)&&active()===id&&session.chat&&document.activeElement===document.body)input.focus()
   }
  }
 }
 session.openImage=path=>bridge.AgentImage(slot,path)
 session.openAgent=async(key,options=defaultOptions(),trial=false,wsl=null,resume='')=>{
  if(session.live||session.busy||current!==owner)return
  if(session.ticket){tell('WSL 다시 연결을 누르거나 새 탭에서 에이전트를 열어 주세요.');return}
  slot=slotIds.find(k=>!slots.has(k))
  if(!slot){tell('열려 있는 세션을 하나 종료해 주세요.');return}
  slots.add(slot);session.busy=true;btn.disabled=true
  try{
   const history=resume?await bridge.ResumeOpenCodeSession(slot,...wsl,resume):null
   const dir=history?'WSL · 기존 대화':wsl?await bridge.OpenWSLAgent(slot,key,...wsl):trial?'오프라인 체험':native?await bridge.OpenAgent(slot,key):'미리보기'
   if(!dir){slots.delete(slot);return}
   session.trial=trial;session.options=options;session.wslAgent=!!wsl
   session.savedLabel=labels.get(id);session.direct=key;session.dir=dir;session.key=key;session.turns=history?.turns||[];session.phase='idle'
   if(history?.truncated)session.turns.unshift({system:true,text:'긴 기록의 최근 부분만 표시합니다.'})
   generation++;update(true)
   session.chat=true;mount.inert=true;el.classList.add('talk')
   if(!labels.has(id))labels.set(id,providerName(key)+(history?' · 이어서':wsl?' · WSL':trial?' 체험':''))
   paintConversation(session)
   if(current===owner){refresh();if(active()===id)input.focus()}
   return true
  }catch(err){slots.delete(slot);if(wsl)throw err;tell(String(err).slice(0,150))}
  finally{session.busy=false;btn.disabled=false}
 }
 const transportName=target=>target?.startsWith('@wsl:')?'WSL':target?.startsWith('@ssh:')?'SSH':''
 session.checkTransport=async()=>{
  if(session.linked||!bridge?.RemoteTarget||!session.live||session.direct)return
  const gen=generation
  try{
   const route=await bridge.RemoteTarget(slot)
   if(gen!==generation||!session.live||!session.chat)return
   session.transport=transportName(route)
   composeState(session,screen(session))
  }catch{} // The submit path always obtains a fresh transport identity.
 }
 async function probe(){
  const gen=generation
  session.probeTimer=null
  if(!session.live||session.direct||!bridge?.Agent)return
  try{
   const key=await bridge.Agent(slot)
   if(gen!==generation||!session.live)return
   if(session.process!==key){session.process=key;scan(session)}
  }catch{} // A disappearing PTY can still be identified from its screen.
 }
 function schedule(){
  if(session.script)return
  if(session.linked){
   if(session.stream?.tool==='claude'&&!session.timer)session.timer=setTimeout(()=>{
    session.timer=null
    if(!session.live||session.stream?.tool!=='claude')return
    const budget=claudeBudget(rawScreen(session))
    if(budget){session.budget={...budget,at:Date.now()};drawQuota()}
   },250)
   return
  }
  if(session.live&&bridge?.Agent&&!session.probeTimer)session.probeTimer=setTimeout(probe,onScreen(session)||!session.process?900:2400)
  if(!session.timer)session.timer=setTimeout(()=>{session.timer=null;if(session.live)scan(session)},session.chat?60:130)
 }
 // A synchronized terminal redraw can span multiple PTY reads. Never parse
 // the half-erased screen in between. Keep xterm's own CSI handling intact.
 for(const final of ['h','l'])term.parser.registerCsiHandler({prefix:'?',final},params=>{
  if(params.includes(2026)){
   clearTimeout(session.frameTimer)
   session.framePending=final==='h'
   if(session.framePending)session.frameTimer=setTimeout(()=>{
    session.framePending=false
    if(session.live)schedule()
   },300)
   else schedule()
  }
  return false
 })
 // Codex reports the turn lifecycle independently of the printed reply.
 // Handle this even if a final status packet changes no visible characters.
 term.parser.registerOscHandler(7501,data=>{
  const state=/^state=(working|done|idle):app=codex(?::|$)/.exec(data)?.[1]
  if(state&&session.live&&!session.direct){
   session.codexState=state
   session.codexChanged=true
   schedule()
  }
  return true
 })
 // Pi marks its prompt with OSC 133. Markers track scrollback and are
 // disposed by xterm on trim. No terminal output is persisted.
 session.zones=[]
 term.parser.registerOscHandler(133,data=>{
  const token=data.split(';')[0]
  if(token==='A'){
   const first=term.registerMarker(0)
   if(first){
    session.zones.push({first})
    if(session.zones.length>80){
     const old=session.zones.shift()
     old.first.dispose();old.last?.dispose()
    }
   }
  }else if(token==='C'){
   const zone=session.zones.at(-1)
   if(zone&&!zone.first.isDisposed&&!zone.last)zone.last=term.registerMarker(0)
  }
  return false
 })
 term.onTitleChange(t=>{
  // Reconnected WSL can send its only provider title in the replay,
  // before the session becomes live. Treat it solely as a display hint.
  if(session.script||!session.live&&!session.replaying)return
  session.title=detect(t)
  if(session.title&&(session.replaying||!session.auto))session.auto=session.title
  if(session.live)schedule()
 })
 term.onWriteParsed(schedule)
 sessions.set(id,session)
 let generation=0,queue=Promise.resolve(),resizing=false,pendingSize=null
 function update(live,record=true){
  if(session.live&&!live)recordActivity(owner,id,provider(session),'closed')
  if(live){session.lastScript=null;if(session.phase==='scriptFailed')session.phase='idle'}else session.script=null
  if(!live)pendingSize=null
  session.live=live;term.options.disableStdin=!live||!native||!!session.direct
  btn.innerHTML=live?icon('stop')+(native?'종료':'체험 종료'):icon('play')+(native?'셸 시작':'예시 실행')
  el.classList.toggle('running',live)
  el.classList.toggle('finished',native&&!live&&record)
  if(native&&!live&&record){btn.innerHTML=icon('play')+'다시 시작'}
  if(!live)shellChoices()
  if(!live){
   clearTimeout(session.livePoll);clearTimeout(session.liveWarning);clearTimeout(session.linkTimer);session.linkSlow=false
   if(session.screenMode)session.override=session.savedOverride||''
   session.screenMode=false
   session.linked=false;session.stream=session.pendingLive=null;session.livePoll=null;session.pendingPaint=false
   clearTimeout(session.frameTimer);session.framePending=false
   clearTimeout(session.repaint);session.repaint=null;session.rawSubmit=false
   clearTimeout(session.settle);session.settle=null;session.codexState='';session.codexChanged=false
   for(const zone of session.zones){zone.first.dispose();zone.last?.dispose()}
   session.zones=[]
   session.transport='';session.confirmedFrame=false;session.budget=null;session.history=[];session.sent=[];session.terminalQuestions=[];session.outgoing=session.chatTurn=null;session.follow=true;jump.hidden=true;session.sending=session.switchAfterSend=false;session.preview=null;session.runQuestion=''
   if(session.direct){if(session.savedLabel)labels.set(id,session.savedLabel);else labels.delete(id);el.querySelector('h2').textContent=labelOf(id)}
   session.direct='';session.wslAgent=false;session.options=defaultOptions();session.trial=false;session.disconnected=false;session.phase='idle';session.turns=[];progress.hidden=true;input.value=''
   session.sourceView=false;feed.classList.remove('showSource')
   source.textContent='원문';source.title='현재 터미널 화면을 글자로 보기';source.setAttribute('aria-pressed','false')
   session.chat=false;session.expandedTool='';el.classList.remove('talk');feed.replaceChildren()
   session.title=session.auto=session.signal=session.last=session.process='';clearTimeout(session.probeTimer);session.probeTimer=null;session.seen=null
   if(session.state!==2)session.state=0
  }else session.state=session.script?1:0
  mount.inert=!live||session.chat
  if(live)resize()
  session.started=live?Date.now():null
  if(record){
   if(!live){
    slots.delete(slot)
    if(owner.pin?.id===id)owner.pin=null
   }

   if(current===owner){syncBoard();refresh()}
  }
 }
 function demo(){
  if(session.live){clearInterval(session.demoTimer);update(false);return}
  term.reset();update(true)
  demoScreen(term,id,owner)
 }
 function resize(){
  if(mount.clientWidth<=55||mount.clientHeight<=45)return
  if(!session.chat||!session.live||session.disconnected||session.expandedTool!==session.key||
    term.buffer.active.type!=='alternate')session.expandedTool=''
  if(!session.expandedTool){fit.fit();return}
  const size=fit.proposeDimensions()
  if(size)term.resize(size.cols,Math.max(size.rows,historyRows(size.cols)))
 }
 const mountObserver=new ResizeObserver(resize)
 mountObserver.observe(mount)
 session.dispose=()=>{
  stopPipes();feedObserver.disconnect();mountObserver.disconnect()
  clearTimeout(session.timer);clearTimeout(session.settle);clearInterval(session.demoTimer)
  term.dispose()
 }
 term.onWriteParsed(()=>{if(!native&&owner===current&&owner.pin?.id===id)paintWatch()})
 // A drag can outpace the PTY. Serialize its resizes and keep only the
 // newest unsent geometry, so a slow old request cannot win the race.
 term.onResize(async size=>{
  if(!native||!session.live||session.direct)return
  // Restoring a split can reflow the last replay after scan(). An idle
  // CLI may not send more output, so refresh the editor on the new grid.
  if(session.chat&&!session.linked&&!session.replaying)schedule()
  pendingSize=size
  if(resizing)return
  resizing=true
  try{
   while(pendingSize){
    const {cols,rows}=pendingSize
    pendingSize=null
    try{await bridge.Resize(slot,cols,rows)}
    catch{if(session.live&&!pendingSize)tell('크기 변경 실패')}
   }
  }finally{resizing=false}
 })
 // xterm counts mouse reports as input too. Only typing and pasting should
 // return a reader to the prompt, never pointer motion or focus changes.
 function revealPrompt(){
  const buf=term.buffer.active
  if(buf.type==='normal'&&buf.viewportY<buf.baseY)term.scrollToBottom()
 }
 term.onKey(revealPrompt)
 mount.addEventListener('paste',revealPrompt,true)
 wireIME(term,text=>{revealPrompt();sendInput(text)})
 // A host can forward Claude's mouse modes without the alternate-screen
 // switch. In that case scrolling local history hides the live composer.
 // Check the bottom of the live buffer, never a title or a scrolled-back row.
 function claudeViewport(){
  const buf=term.buffer.active
  if(term.modes.mouseTrackingMode==='none')return false
  const lines=[]
  for(let y=Math.max(0,term.rows-18);y<term.rows;y++){
   lines.push(buf.getLine(buf.baseY+y)?.translateToString(true).trim()||'')
  }
  return lines.some((line,i)=>/^❯/.test(line)&&/^[─━]{5}/.test(lines[i-1]||'')&&
   lines.slice(i+1).some(l=>/^[─━]{5}/.test(l)))&&
   (provider(session)==='claude'||lines.some(l=>/for agents|\/effort|shift\+tab to cycle/i.test(l)))&&
   activity(lines,'claude')!=='shell'
 }
 let wheelRemainder=0
 mount.addEventListener('wheel',e=>{
  const buf=term.buffer.active
  if(session.chat||buf.type!=='normal'||!e.deltaY||e.ctrlKey||e.metaKey||e.defaultPrevented)return
  if(claudeViewport()){
   if(buf.viewportY<buf.baseY)term.scrollToBottom()
   wheelRemainder=0
   return // let xterm encode the actual wheel coordinates for Claude
  }
  if(!buf.baseY&&!session.ticket&&term.modes.mouseTrackingMode!=='none')return
  e.preventDefault()
  e.stopPropagation()
  const height=term.element.querySelector('.xterm-screen').clientHeight/term.rows
  const delta=e.deltaMode===2?e.deltaY*term.rows:e.deltaMode===1?e.deltaY:e.deltaY/(height||20)
  if(wheelRemainder*delta<0)wheelRemainder=0
  wheelRemainder+=delta
  const lines=Math.trunc(wheelRemainder)
  wheelRemainder-=lines
  if(lines)term.scrollLines(lines)
 },{capture:true,passive:false})
 // Focus/mouse modes from a retained WSL replay can outlive the app
 // that enabled them. A shell otherwise gets e.g. ESC [ <35;20;9M as text.
 term.onData(text=>{
  if(session.ticket&&term.buffer.active.type==='normal'&&
     /^\x1b\[(?:[IO]|<\d+;\d+;\d+[Mm]|M[\s\S]{3})$/.test(text)){
   // Preserve both halves of xterm's left click at the original cell.
   // Do not send hover, focus or stale mouse reports into a WSL shell.
   const buf=term.buffer.active
   if(!/^\x1b\[<(?:0;\d+;\d+[Mm]|6[45];\d+;\d+M)$/.test(text)||
      buf.viewportY!==buf.baseY||!claudeViewport())return
  }
  sendInput(text)
 })
 // Only intercept an actual cursor query at the shell, never a key chord.
 term.parser.registerCsiHandler({final:'n'},params=>{
  if(!session.ticket||params[0]!==6||term.buffer.active.type!=='normal')return false
  const buf=term.buffer.active
  const row=buf.getLine(buf.baseY+buf.cursorY)?.translateToString(true).trimEnd()||''
  return /(?:^|[\s@:~/])\S*[$%#]$/.test(row)
 })
 function sendInput(text){
  if(session.replaying||!native||!session.live||session.chat||session.sending)return
  const tool=provider(session)
  const rawQuestion=!session.linked&&text==='\r'&&tool==='claude'&&!session.disconnected?
   claudeDraft(rawScreen(session)):null
  if(!session.linked&&text==='\r'&&(isPi(tool)||tool==='opencode')&&!session.disconnected){
   const frame=rawScreen(session)
   const question=['idle','done'].includes(activity(frame,tool))?terminalDraft(frame,tool):''
   if(question&&question.length<=16384&&!question.startsWith('/')){
    session.terminalQuestions=[...(session.terminalQuestions||[]).slice(-39),question]
   }
  }
  if(/[\r\n]/.test(text)){session.outgoing=session.chatTurn=null;session.rawSubmit=true;session.codexState='';session.codexChanged=false}
  const gen=generation
  queue=queue.then(async()=>{
   if(gen!==generation||!session.live)return
   await bridge.Write(slot,text)
   if(rawQuestion&&rawQuestion.length<=16384&&gen===generation&&session.live&&session.key===tool){
    recordSend(session,rawQuestion)
    session.chatTurn.baseY=term.buffer.active.baseY
   }
  }).catch(()=>tell('입력을 보내지 못했습니다'))
 }
 session.runScript=async(item,key)=>{
  if(session.live||session.busy||session.ticket)return
  slot=slotIds.find(k=>!slots.has(k))
  if(!slot){tell('사용 가능한 터미널이 없어요.');return}
  session.script=key;session.busy=true;btn.disabled=true;slots.add(slot)
  try{
   resize()
   await bridge.StartScript(slot,term.cols,term.rows,item.mode,item.file)
  }catch(e){
   session.script=null;slots.delete(slot)
   session.lastScript=key
   term.reset();term.writeln('[실행하지 못했습니다]')
   el.classList.add('finished')
   session.phase='scriptFailed';session.state=0
   if(owner===current)refresh()
   tell(String(e?.message||e).slice(0,150))
   return
  }finally{session.busy=false;btn.disabled=false}
  term.reset();update(true)
  if(owner===current&&active()===id)term.focus()
  read(++generation)
 }
 async function read(gen){
  try{
   while(session.live&&gen===generation){
    const data=await bridge.Read(slot)
    if(generation!==gen)return
    if(session.script&&/^!exit:-?\d+$/.test(data)){
     const code=Number(data.slice(6)),label=owner.labels.get(id)
     session.lastScript=session.script
     update(false)
     session.state=code===0?2:0
     session.phase=code===0?'done':'scriptFailed'
     const result=code===0?'스크립트 완료':'스크립트 실패'
     term.writeln('\r\n['+result+' · 종료 코드 '+code+']')
     if(owner===current)refresh()
     tell(label+' · '+result+' ('+code+')')
     return
    }
    if(data)await new Promise(done=>term.write(Uint8Array.from(atob(data),c=>c.charCodeAt(0)),done))
   }
  }catch{
   if(gen===generation){
    const script=session.script
    if(session.ticket)session.wantChat=session.chat
    update(false)
    if(script){term.writeln('\r\n[연결 종료 · 스크립트 결과 미확인]');return}
    if(session.ticket){
     el.classList.remove('finished')
     wslChoice(true)
     el.querySelector('.shellmeta').textContent='WSL 연결 종료 · 재연결 또는 일반 셸 선택'
    }
    term.writeln('\r\n[셸 종료]')}
  }
 }
 // Restoring an existing ticket never starts a new shell or sends commands.
 session.wakePoll=()=>{
  if(!session.livePoll||!session.live||!session.linked)return
  clearTimeout(session.livePoll)
  pollLive(generation)
 }
 async function pollLive(gen){
  const epoch=session.pollEpoch
  session.livePoll=null
  if(!session.live||!session.linked||gen!==generation)return
  try{
   const value=await bridge.LiveState(slot,session.stream?.rev||0)
   if(gen!==generation||!session.live||!session.linked||epoch!==session.pollEpoch)return
   if(value){
    const next=JSON.parse(value)
    next.turns??=[]
    const previous=session.stream
    const pending=session.pendingLive
    const changed=previous?.key!==next.key
    if(pending){
     const echoed=echoedPrompt(pending,previous.turns,next.turns)
     if(pending.pi&&!changed&&!echoed&&next.notice==='send'&&!input.value)input.value=pending.text
     if(pending.key!==next.key||next.notice||echoed||!next.busy&&previous?.busy){
      session.pendingLive=null
      clearTimeout(session.liveWarning)
     }else if(pending.pi&&next.busy){
      // Older connected shells may only send the saved turn at completion.
      clearTimeout(session.liveWarning)
     }
    }
    if(changed&&previous?.key){if(previous.notice!=='first'||next.tool!==previous.tool)input.value='';session.follow=true}
    session.stream=next;session.key=provider(session)
    clearTimeout(session.linkTimer);session.linkSlow=false
    if(!next.key&&['directory','settings','starting'].includes(next.stage)){
     session.linkTimer=setTimeout(()=>{
      if(gen!==generation||!session.live||session.stream!==next)return
      session.linkSlow=true
      if(session.chat)paintConversation(session)
     },6500)
    }
    const failed=['missing','unsupported','options','config','detached'].includes(next.stage)||next.notice&&next.notice!=='first'
    setPhase(session,failed?'error':next.notice==='first'?'idle':next.busy||session.pendingLive?'working':next.turns.length?'done':'idle')
    if(changed&&owner===current)refresh()
    if(session.chat)paintConversation(session)
   }
  }catch{
   if(gen!==generation||!session.live||!session.linked||epoch!==session.pollEpoch)return
   clearTimeout(session.liveWarning)
   session.pendingLive=null
   session.stream={notice:'offline',turns:session.stream?.turns||[]}
   setPhase(session,'error')
   if(session.chat)paintConversation(session)
   return
  }
  // Idle hidden tabs receive full revision snapshots. Keep pending sends
  // and active turns responsive, even while another pane has focus.
  const idleAway=!onScreen(session)&&!session.pendingLive&&!session.sending&&!inProgress(session.phase)
  session.livePoll=setTimeout(()=>pollLive(gen),idleAway?1000:session.chat?160:550)
 }
 session.connectWSL=async(ticket='',asChat=false,linked=false)=>{
  if(session.live||session.busy||!retained)return false
  if(linked&&session.ticket){tell('유지 중인 탭입니다. 새 탭에서 대화 연결을 열어 주세요.');return false}
  resize()
  slot=slotIds.find(k=>!slots.has(k))
  if(!slot){tell('최대 6개 터미널까지 연결할 수 있어요.');return false}
  slots.add(slot)
  session.busy=true;btn.disabled=keep.disabled=true
  let attached=false
  try{
   if(linked)el.querySelector('.shellmeta').textContent='WSL 대화 연결 준비 중…'
   if(!ticket&&!saveResume())throw Error('배치를 저장할 수 없어 WSL을 시작하지 않았습니다.')
   const result=linked?await bridge.OpenLiveWSL(slot,term.cols,term.rows):await bridge.OpenWSL(slot,ticket,term.cols,term.rows)
   session.linked=result.ticket.startsWith('live:')
   if(!ticket)session.legacyLink=false
   attached=true
   session.ticket=result.ticket
   session.wantChat=asChat
   if(layoutReady)saveResume()
   session.replaying=true
   term.reset()
   if(result.replay)await new Promise(done=>term.write(Uint8Array.from(atob(result.replay),c=>c.charCodeAt(0)),done))
   // The replay is a historical byte stream, not a live input request.
   // Discard stale pointer modes at the shell without touching a full-screen TUI.
   if(result.replay&&term.buffer.active.type==='normal'&&!claudeViewport())await new Promise(done=>
    term.write('\x1b[?9;1000;1002;1003;1004;1006;1016l',done))
   session.replaying=false
   session.transport='WSL'
   session.chat=asChat
   el.classList.toggle('talk',asChat)
   update(true)
   session.last='';scan(session)
   if(asChat)paintConversation(session,screen(session))
   read(++generation)
   if(session.linked)pollLive(generation)
   wslChoice()
   if(owner===current&&active()===id)(asChat?input:term).focus()
   if(layoutReady)saveResume()
   return true
  }catch(e){
   if(!attached)slots.delete(slot)
   session.replaying=false
   if(ticket){
    wslChoice(true)
    el.classList.remove('finished')
    el.querySelector('.shellmeta').textContent='연결 대기 · WSL 다시 연결 또는 일반 셸 선택'
   }
   if(linked)el.querySelector('.shellmeta').textContent='연결 실패 · WSL의 Python 3와 Bash 또는 Zsh를 확인하세요'
   tell(ticket?'이전 WSL을 찾지 못했습니다. 다른 AO 창이나 작업 종료 여부를 확인하세요.':String(e?.message||e).slice(0,120))
   return false
  }finally{session.busy=false;btn.disabled=keep.disabled=false}
 }
 keep.onclick=()=>session.connectWSL(session.ticket||'',session.wantChat||false)
 btn.onclick=async()=>{
  if(session.busy)return
  if(session.direct){
   if(!confirm('이 에이전트 대화를 종료할까요? 화면의 대화가 사라집니다.'))return
   generation++
   if(native&&!session.trial)await bridge.Stop(slot)
   update(false,false);slots.delete(slot);syncBoard();refresh();return
  }
  if(!native){demo();return}
  session.busy=true;btn.disabled=true
  try{
   if(session.live){
    if(!confirm(session.script?'스크립트의 터미널을 닫을까요? 이미 요청한 클러스터 작업은 계속될 수 있어요.':session.ticket?'WSL 작업까지 종료할까요? 유지하려면 취소한 뒤 AO 창만 닫으세요.':'이 터미널을 종료할까요? 실행 중인 작업이 중단될 수 있어요.'))return
    session.ticket='';session.wantChat=false
    await bridge.Stop(slot);generation++;if(session.live)update(false);saveResume();term.writeln('\r\n[셸 종료]')
   }else{
    if(session.ticket){
     if(!confirm('보관한 WSL 연결 정보를 지우고 일반 셸을 열까요?'))return
     session.ticket='';session.wantChat=false;wslChoice();saveResume()
    }
    resize()
    slot=slotIds.find(k=>!slots.has(k))
    if(!slot){tell('전체 프로젝트에서 셸을 6개까지 실행할 수 있어요.');return}
    slots.add(slot)
    try{await bridge.Start(slot,term.cols,term.rows)}catch(e){slots.delete(slot);throw e}
    term.reset();update(true);if(owner===current&&active()===id)term.focus();read(++generation)
   }
  }catch{tell('셸 상태를 변경하지 못했습니다')}
  finally{session.busy=false;btn.disabled=false}
 }
 update(false,false)
}
document.addEventListener('click',e=>{
 if(innerWidth<=700&&e.target.closest('aside button'))document.body.classList.add('collapsed')
},true)
const api=createDockview($('dock'),{
 theme:{...themeDark,gap:10},disableFloatingGroups:true,
 createComponent({id}){
  const element=panels.get(id)
  if(!element)throw Error('Unknown panel')
  return {element,init(){},focus(){if(!sessions.get(id)?.chat)sessions.get(id)?.term.focus()}}
 },
})
function maximize(panel){
 if(api.hasMaximizedGroup())api.exitMaximizedGroup()
 else if(panel)api.maximizeGroup(panel)
}
function add(id,dir,ref,extra={}){
 return api.addPanel({id,title:items[id][0],component:'station',minimumWidth:178,minimumHeight:140,...(dir?{position:{direction:dir,...(ref?{referencePanel:ref}:{})}}:{}),...extra})
}
function ensure(id){
 if(!ids.includes(id))throw Error('Invalid session')
 if(panels.has(id))return
 const el=node('div','content')
 el.dataset.id=id;panels.set(id,el);shell(id,el);el.querySelector('h2').textContent=labelOf(id)
}
function resizeDesk(){
 if($('dock').hidden)return
 api.layout($('dock').clientWidth,$('dock').clientHeight)
}
// A page owns a Dockview layout. Terminal DOM and sessions stay with the
// project, including when a page isn't mounted. Only the live page uses api.
function pagePanels(p,index){
 const page=p.pages[index]
 const keys=p===current&&index===p.page?api.panels.map(panel=>panel.id):Object.keys(page.layout?.panels||{})
 const order=Array.isArray(page.order)?page.order.filter(k=>keys.includes(k)):[]
 return [...new Set([...order,...keys])]
}
function allPanels(p){return p.pages.flatMap((_,i)=>pagePanels(p,i))}
function freePanel(){
 const used=new Set(allPanels(current))
 return ids.find(id=>!used.has(id))
}
function retentionText(s){
 return s.ticket?' · WSL 유지 · Windows 로그아웃 전까지 연결 가능':s.live?' · AO 종료 시 세션 종료':''
}
function switchPage(index,first){
 const p=current
 if(index<0||index>=p.pages.length||changing)return
 if(index!==p.page){
  changing=true
  try{
   if(api.hasMaximizedGroup())api.exitMaximizedGroup()
   p.pages[p.page].layout=api.toJSON()
   api.clear()
   p.page=index
   if(first){ensure(first);add(first)}
   else api.fromJSON(p.pages[index].layout)
  }finally{changing=false}
 }
 view('terminal')
 drawTasks()
 const id=active(),s=sessions.get(id)
 if(s?.live)(s.chat?s.input:s.term).focus()
 requestAnimationFrame(()=>{
  if(p!==current||p.page!==index)return
  for(const k of pagePanels(p,index)){
   const sess=sessions.get(k)
   if(!sess?.el.isConnected)continue
   sess.resize()
   if(sess.chat){
    paintConversation(sess,screen(sess))
    if(!sess.follow)sess.feed.scrollTop=sess.readTop
   }
  }
 })
 if(retained&&layoutReady)saveResume()
}
$('newPage').onclick=()=>{
 const id=freePanel()
 if(!id){tell('더 열려면 사용하지 않는 패널을 닫아 주세요.');return}
 let n=current.pages.length+1
 while(current.pages.some(p=>p.name==='작업 '+n))n++
 current.pages.push({name:'작업 '+n})
 switchPage(current.pages.length-1,id)
}
function pageBusy(index){
 return pagePanels(current,index).some(id=>{
  const s=sessions.get(id)
  return s.live||s.busy||s.ticket
 })
}
function pageOptions(index){
 const p=current,entry=p.pages[index],dialog=$('pageDialog')
 if(!entry)return
 const ids=pagePanels(p,index),busy=pageBusy(index)
 $('pageName').value=entry.name
 $('pageInfo').textContent='패널 '+ids.length+'개 · '+ids.map(labelOf).join(', ')+(busy?'\n실행 중이거나 유지 중인 패널이 있어 탭을 닫을 수 없습니다.':'')
 $('closePage').disabled=busy||p.pages.length<2
 $('closePage').onclick=()=>{
  if(p!==current||p.pages.length<2||pageBusy(index))return
  if(!confirm('“'+entry.name+'” 탭과 안에 있는 패널 '+ids.length+'개를 닫을까요?'))return
  dialog.close()
  if(index===p.page)switchPage(index?index-1:1)
  p.pages.splice(index,1)
  if(index<p.page)p.page--
  for(const id of ids){
   p.focus.delete(id);labels.delete(id)
   if(p.pin?.id===id)p.pin=null
   const s=sessions.get(id)
   s.dispose()
   sessions.delete(id);panels.delete(id)
  }
  syncBoard();drawTasks();refresh()
  if(retained)saveResume()
 }
 $('applyPage').onclick=()=>{
  const name=$('pageName').value.trim()
  if(!name){$('pageName').focus();return}
  entry.name=name
  dialog.close();refresh()
  if(retained)saveResume()
 }
 dialog.showModal();$('pageName').select()
}
$('pageOptions').onclick=()=>pageOptions(current.page)
onEnter('pageName',()=>$('applyPage').click())
function syncPages(){
 const bar=$('pageTabs')
 while(bar.childElementCount>current.pages.length)bar.lastChild.remove()
 current.pages.forEach((entry,index)=>{
  let tab=bar.children[index]
  if(!tab){
   tab=node('button','pageTab')
   tab.setAttribute('role','tab')
   tab.append(iconNode('layout'),node('span','truncate'),node('small'))
   tab.onclick=()=>switchPage(index)
   tab.ondblclick=()=>pageOptions(index)
   tab.oncontextmenu=e=>{e.preventDefault();pageOptions(index)}
   bar.append(tab)
  }
  const members=pagePanels(current,index)
  const running=members.filter(id=>inProgress(sessions.get(id)?.phase)).length
  const selected=index===current.page
  if(tab.children[1].textContent!==entry.name)tab.children[1].textContent=entry.name
  tab.setAttribute('aria-label',entry.name)
  tab.dataset.page=index
  tab.dataset.number=entry.name.match(/^작업 (\d+)$/)?.[1]||''
  if(tab.lastChild.textContent!==String(members.length))tab.lastChild.textContent=members.length
  tab.classList.toggle('running',running>0)
  tab.title=entry.name+' · 패널 '+members.length+'개'+(running?' · 진행 중 '+running+'개':'')+' · 두 번 클릭 또는 우클릭으로 설정'
  if(selected&&tab.getAttribute('aria-selected')!=='true')requestAnimationFrame(()=>tab.scrollIntoView({block:'nearest',inline:'nearest'}))
  tab.setAttribute('aria-selected',String(selected))
 })
}
$('pageTabs').onwheel=e=>{
 const bar=e.currentTarget
 if(bar.scrollWidth>bar.clientWidth&&e.deltaY){bar.scrollLeft+=e.deltaY;e.preventDefault()}
}
function create(dir){
 const id=api.panels.length<6&&freePanel()
 if(!id){tell('터미널은 최대 6개까지 열 수 있어요.');return}
 if(api.hasMaximizedGroup())api.exitMaximizedGroup()
 const active=api.activePanel
 if(active&&dir!=='within'){
  const bounds=panels.get(active.id).getBoundingClientRect()
  if(dir==='right'?bounds.width<366:bounds.height<256){tell('분할할 공간이 부족해요. 새 탭으로 열거나 경계를 옮겨보세요.');return}
 }
 ensure(id);add(id,dir,active?.id);desk(id);return id
}
function editLabel(id){
 if(!id)return
 const input=$('labelName')
 const selected=sessions.get(id),term=selected.term
 input.value=labelOf(id);$('provider').value=selected.override||''
 const currentBounds=paneBounds(term,provider(selected),selected.boundary)
 $('provider').parentElement.hidden=!!selected.linked||!!selected.direct
 $('paneAdjust').hidden=!selected.live||!!selected.direct||!!selected.linked
 const wslTool=provider(selected)==='pi'?'pi':'opencode'
 $('wslNewChat').textContent=providerName(wslTool)+(wslTool==='opencode'&&bridge?.ResumeOpenCodeSession?' · WSL 이어가기 ↗':' · WSL 새 대화 ↗')
 $('wslNewChat').hidden=!!selected.linked||!bridge?.OpenWSLAgent||!selected.live||!!selected.direct||!(selected.ticket||selected.transport==='WSL')
 $('wslNewChat').onclick=()=>{$('labelDialog').close();chooseWSL(null,defaultOptions(),wslTool)}
 const margins=()=>$('autoPane').checked?null:{left:+$('paneLeft').value,right:+$('paneRight').value}
 const preview=()=>{
  const key=$('provider').value||provider(selected)
  const {left,right}=paneBounds(term,key,margins())
  const lines=readArea({x:left+1,y:1,w:term.cols-left-right,h:term.rows,physical:key==='opencode',join:key!=='opencode'},selected).split('\n')
  while(lines.length&&!lines.at(-1).trim())lines.pop()
  const found=framedTool(lines)
  const open=(found||key)==='opencode'||!found&&detectScreen(lines)==='opencode'
  const count=open?conversation({key:'opencode'},lines).filter(m=>m.me).length:0
  $('panePreview').textContent=lines.slice(-9).join('\n')
  $('paneResult').textContent=(count?'질문 '+count+'건 감지 · ':'')+(found?providerName(found)+' 입력칸 감지':'입력칸 미감지')+' · '+(left+1)+'–'+(term.cols-right)+'열'
  for(const name of ['paneLeft','paneRight'])$(name).disabled=$('autoPane').checked
 }
 $('autoPane').checked=!selected.boundary
 for(const [name,other,n] of [['paneLeft','paneRight',currentBounds.left],['paneRight','paneLeft',currentBounds.right]]){
  $(name).max=Math.max(0,term.cols-12)
  $(name).value=n
  $(name).oninput=()=>{$(name).value=Math.min(+$(name).value,+$(name).max-Number($(other).value));preview();$('panePreview').scrollLeft=name==='paneRight'?$('panePreview').scrollWidth:0}
 }
 $('provider').onchange=$('autoPane').onchange=preview
 if(!$('paneAdjust').hidden)preview()
 $('labelDialog').onclose=()=>{$('panePreview').textContent=''}

 $('applyLabel').onclick=()=>{
  if(!selected.linked&&!selected.direct){
   const key=$('provider').value
   if(key!==selected.override){
    clearTimeout(selected.settle);selected.settle=null
    selected.outgoing=selected.chatTurn=null
    selected.beforeSend='';selected.rawSubmit=false;selected.expandedTool=''
    selected.disconnected=false;selected.lastPaint=0
   }
   selected.boundary=margins();selected.override=key
  }
  labels.set(id,input.value.trim()||items[id][0])
  const text=labelOf(id)
  panels.get(id).querySelector('h2').textContent=text
  $('labelDialog').close();drawTasks()
  const s=sessions.get(id)
  s.last='';scan(s);scheduleLayout()
  if(s.chat)paintConversation(s,screen(s))
  refresh()
 }
 $('clearLabel').onclick=()=>{$('autoPane').checked=true;input.value='';$('provider').value='';$('applyLabel').click()}
 $('labelDialog').showModal();input.select()
}
onEnter('labelName',()=>$('applyLabel').click())
function remove(panel){
 if(!panel)return
 const id=panel.id,s=sessions.get(id)
 if(s.live||s.busy){tell('실행 중인 터미널은 먼저 종료해주세요.');return}
 if(api.panels.length===1){tell('마지막 창은 대기 상태로 남겨둡니다.');return}
 if(api.hasMaximizedGroup())api.exitMaximizedGroup()
 if(s.ticket&&!confirm('이 탭의 WSL 연결 정보를 지울까요?'))return
 s.ticket='';s.wantChat=false;s.boundary=null;s.lastScript=null;s.phase='idle'
 current.pages[current.page].order=pagePanels(current,current.page).filter(k=>k!==id)
 api.removePanel(panel);s.term.reset();panels.get(id).classList.remove('finished')
 s.shellChoices()
 current.focus.delete(id);labels.delete(id);s.override=s.auto=s.title="";s.state=0;panels.get(id).querySelector('h2').textContent=labelOf(id);drawTasks()
}
function demoScreen(term,id,owner){
 if(id==='term2'){
  const paint=()=>{
   const n=Math.round(39+7*Math.cos(Date.now()/3500))
   term.write('\x1b[H\x1b[2J'+[
    '\x1b[36mK9s  /  SAMPLE\x1b[0m',
    'CPU   '+n+'%  '+('━'.repeat(Math.round(n/5))),
    'MEM   62%  ━━━━━━━━━━━━','PODS  18 / 18   Ready',
    '','NAMESPACE     WORKLOAD      READY','portal        frontend      3/3','portal        gateway       2/2','portal        api           3/3'
   ].join('\r\n'))
  }
  paint()
  const s=owner.sessions.get(id)
  clearInterval(s.demoTimer)
  s.demoTimer=setInterval(()=>{if(!s.live){clearInterval(s.demoTimer);return}paint()},1100)
  return
 }
 const sample=id==='term1'?[
  'Claude Code','Session limit: 32% used','',
  '❯ 알림 목록에서 읽지 않은 항목을 먼저 보여줘.',
  'Claude: 읽지 않은 항목을 위로 올렸어요.','같은 그룹에서는 최신순을 유지합니다.','',
  '❯ 모바일에서 팝업 여백도 확인해 줄래?',
  'Claude: 좌우 여백이 12px로 설정돼 있어요.','검토 메모에 적어둔 기준은 16px입니다.','',
  '❯ 16px로 맞춰줘. 태블릿은 그대로 두고.',
  'Claude: 모바일 스타일만 수정했어요.','| 화면 | 좌우 여백 | 상태 |','| --- | --- | --- |','| 모바일 | 16px | 적용 |','| 태블릿 | 24px | 유지 |',owner===projects[0]?'✳ Thinking… (esc to interrupt)':''
 ]:id==='term3'?['OpenAI Codex (v0.1)','› 변경 사항을 검토해줘.','• 검토를 마쳤어요.','Task completed']:['OpenCode','❯ 변경 사항을 검토해줘.','OpenCode: 검토를 마쳤어요.','Task completed']
 term.write(sample.join('\r\n'))
}
function desk(id){
 if(!api.getPanel(id)){
  const i=current.pages.findIndex((_,i)=>pagePanels(current,i).includes(id))
  if(i<0)return
  switchPage(i)
 }
 if($('dock').hidden)view('terminal')
 const panel=api.getPanel(id)
 if(!panel)return
 if(api.hasMaximizedGroup()&&active()!==id)api.exitMaximizedGroup()
 panel.api.setActive();panel.api.setVisible(true)
 const session=sessions.get(id)
 if(session.live){if(session.chat)session.input.focus();else session.term.focus()}
 refresh()
}
function resumeVisible(){
 if(document.hidden||!layoutReady)return
 for(const s of sessions.values()){
  if(!s.live||!onScreen(s))continue
  s.wakePoll()
  if(s.pendingPaint&&s.chat&&!s.sending&&!s.framePending){
   paintConversation(s,s.direct?[]:screen(s))
   if(!s.follow)s.feed.scrollTop=s.readTop
  }
 }
 if(current.pin)paintWatch()
}
document.addEventListener('visibilitychange',resumeVisible)
function view(mode){
 $('workspaceTerm').hidden=mode!=='terminal'
 for(const [name,id] of [['terminal','dock'],['kanban','kanban']]){
  $(id).hidden=mode!==name;$(name==='terminal'?'terminalView':name+'Btn').classList.toggle('selected',mode===name)
 }
 document.body.classList.toggle('away',mode!=='terminal');refresh()
 if(mode==='terminal'){
  resizeDesk()
  requestAnimationFrame(()=>{
   for(const s of sessions.values())if(onScreen(s))s.resize()
   resumeVisible()
  })
 }

}
$('terminalView').onclick=()=>view('terminal')
$('kanbanBtn').onclick=$('toBoard').onclick=()=>view('kanban')

document.querySelectorAll('.returnDesk').forEach(b=>b.onclick=()=>view('terminal'))
$('flowToggle').onclick=()=>{
 const hide=!$('termList').hidden
 $('termList').hidden=hide;$('flowToggle').setAttribute('aria-expanded',String(!hide))
}
function syncBoard(){
 const count=Number(taskVisible)+Number(memoVisible)+current.extras.length
 const visible=notesOpen&&count>0
 const pinned=!!current.pin
 const rail=pinned&&!visible&&!document.body.classList.contains('collapsed')&&innerWidth>700
 if(rail)$('system').after($('watchCard'))
 else if($('watchCard').parentNode!==$('board'))$('board').prepend($('watchCard'))
 $('board').hidden=!visible&&(!pinned||rail)
 $('watchCard').hidden=!pinned
 $('taskPane').hidden=!taskVisible;$('memoPane').hidden=!memoVisible
 $('board').classList.toggle('onlyWatch',!visible)
 reflow($('board'),$('railResize'))
 $('watch').classList.toggle('on',pinned)
 $('companion').classList.toggle('on',visible)
 for(const [key,on] of [['tasksBtn',taskVisible],['notesBtn',memoVisible]])$(key).classList.toggle('shown',visible&&on)
 paintWatch();resizeDesk()
}
function showNotes(show){
 notesOpen=show
 if(show&&!taskVisible&&!memoVisible&&!current.extras.length)taskVisible=memoVisible=true
 syncBoard()
}
function reveal(kind){
 if(kind==='task')taskVisible=true
 else memoVisible=true
 showNotes(true)
}
$('hideTasks').onclick=()=>{taskVisible=false;syncBoard()}
$('hideNotes').onclick=()=>{memoVisible=false;syncBoard()}
$('tasksBtn').onclick=()=>{reveal('task');$('add').focus()}
$('notesBtn').onclick=()=>{reveal('memo');$('note').focus()}
function changeFont(delta){
 const s=sessions.get(active())
 if(!s)return
 s.term.options.fontSize=delta?Math.min(28,Math.max(8,s.term.options.fontSize+delta)):14
 s.feed.style.fontSize=s.term.options.fontSize+'px';s.resize();refresh()
}
$('toggleChat').onclick=()=>toggleChat(active())
$('addTab').onclick=()=>create('within')
$('tabMore').onclick=()=>editLabel(active())
const globalTabs=$('panelTabs')
globalTabs.onwheel=e=>{
 if(globalTabs.scrollWidth>globalTabs.clientWidth&&e.deltaY){
  globalTabs.scrollLeft+=e.deltaY;e.preventDefault()
 }
}
function moveTab(id,dest){
 const p=current,source=p.pages[p.page],members=pagePanels(p,p.page)
 if(!members.includes(id)||changing)return
 if(dest.tab){
  const from=members.indexOf(id),to=members.indexOf(dest.tab)
  if(to<0||from===to)return
  members.splice(from,1);members.splice(to,0,id)
  source.order=members
  desk(id)
 }else{
  const index=dest.page
  if(!p.pages[index]||index===p.page)return
  const next=pagePanels(p,index)
  if(next.length>=6){tell('한 작업 탭에는 패널을 6개까지 놓을 수 있어요.');return}
  const spare=members.length===1&&freePanel()
  if(members.length===1&&!spare){tell('현재 탭에 남겨 둘 빈 패널이 필요해요.');return}
  // Move only the Dockview component. Its PTY, pending requests, draft
  // and scroll position belong to the session and must never be reset.
  const original=p.page,layout=api.toJSON()
  changing=true
  try{
   api.removePanel(api.getPanel(id))
   if(spare){ensure(spare);add(spare)}
   source.layout=api.toJSON()
   api.clear();p.page=index
   api.fromJSON(p.pages[index].layout)
   add(id,'within',active())
   source.order=members.filter(k=>k!==id)
   p.pages[index].order=[...next,id]
  }catch{
   p.page=original;api.clear();api.fromJSON(layout)
   tell('이동하지 못해 기존 배치로 돌아왔어요.')
  }finally{changing=false}
  switchPage(p.page);desk(id)
 }
 if(retained)saveResume()
}
function syncTabs(open,id,s){
 syncPages()
 for(const old of [...globalTabs.children])if(!open.includes(old.dataset.tab))old.remove()
 for(const [index,k] of open.entries()){
  const key=provider(sessions.get(k))
  let tab=globalTabs.children[index]
  if(tab?.dataset.tab!==k){
   tab=Array.from(globalTabs.children).find(el=>el.dataset.tab===k)||node('button','globalTab')
   tab.replaceChildren()
   tab.onpointerdown=e=>!e.target.closest('.tabClose')&&panelDrag(api,e,sessions.get(k),dest=>{
    if(dest.tab||dest.page!=null)moveTab(k,dest)
    else desk(k)
   },true)
   tab.dataset.tab=k;tab.setAttribute('role','tab')
   const close=node('i','tabClose')
   close.append(iconNode('close'))
   close.title='패널 닫기'
   close.onclick=e=>{
    e.stopPropagation()
    if(api.panels.length>1)sessions.get(k).el.querySelector('.panelClose')?.click()
   }
   close.ondblclick=e=>e.stopPropagation()
   tab.append(logo(key),node('span','truncate'),close)
   tab.onclick=()=>desk(k)
   tab.ondblclick=()=>maximize(api.getPanel(k))
   tab.oncontextmenu=e=>{e.preventDefault();desk(k);editLabel(k)}
   globalTabs.insertBefore(tab,globalTabs.children[index]||null)
  }
  if(tab.firstChild.dataset.logo!==key)tab.firstChild.replaceWith(logo(key))
  tab.classList.toggle('retained',!!sessions.get(k).ticket)
  tab.lastChild.hidden=open.length<2
  if(tab.children[1].textContent!==labelOf(k))tab.children[1].textContent=labelOf(k)
  tab.setAttribute('aria-label',labelOf(k))
  tab.children[1].dataset.number=labelOf(k)===items[k][0]?k.slice(4):''
  tab.title=labelOf(k)+retentionText(sessions.get(k))+' · 끌어서 정렬, 작업 탭으로 이동, 화면 분할 · 두 번 눌러 확대 · 우클릭으로 이름 변경'
  const selected=k===id
  tab.classList.toggle('activeRun',inProgress(sessions.get(k).phase))
  if(selected&&tab.getAttribute('aria-selected')!=='true')requestAnimationFrame(()=>tab.scrollIntoView({block:'nearest',inline:'nearest'}))
  tab.setAttribute('aria-selected',String(selected))
 }
 const b=$('toggleChat')
 b.title=s.chat?'터미널 보기':'대화 보기'
 b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',s.chat)
 b.innerHTML=icon(s.chat?'terminal':'chat')+'<span>'+(s.chat?'터미널':'대화')+'</span>'
 b.classList.toggle('liveToggle',!!s.linked)
 if(s.linked)b.title=s.chat?'터미널로 돌아가기':'같은 CLI의 대화 보기'
 if(s.direct){b.innerHTML=icon('spark')+'<span>에이전트</span>';b.title='에이전트 대화 중';b.setAttribute('aria-label',b.title)}
 b.disabled=!s.live||!!s.direct||!!s.script||!$('kanban').hidden
}
function refresh(){
 if(changing)return
 scheduleLayout()
 for(const g of api.groups)if(!g.header.hidden)g.header.hidden=true
 const open=pagePanels(current,current.page),id=active(),s=sessions.get(id)
 if(!s)return
 drawQuota()
 const away=!$('kanban').hidden
 for(const name of ['power','watch','within','right','below','agentPlus'])$(name).disabled=away
 if(s.direct)$('watch').disabled=true
 const n=open.filter(k=>sessions.get(k).live).length
 const split=api.groups.length>1,expanded=api.hasMaximizedGroup()
 syncRuns(allPanels(current))
 $('live').textContent=n+' / '+open.length
 const list=$('termList'),tree=[]
 for(const [i,page] of current.pages.entries()){
  const members=pagePanels(current,i)
  if(current.pages.length>1){
   const heading=page.heading??=node('button','treePage')
   heading.onclick=()=>switchPage(i)
   heading.classList.toggle('here',i===current.page)
   const name=page.name+' · '+members.length
   if(heading.textContent!==name)heading.textContent=name
   tree.push(heading)
  }
  for(const k of members){
  const sess=sessions.get(k),task=current.focus.get(k)
  if(i===current.page)sess.panelActions(open.length>1,split,expanded)
  let btn=sess.listButton
  if(!btn){
   btn=sess.listButton=node('button','session')
   btn.onclick=()=>desk(k);btn.dataset.term=k
  }
  tree.push(btn)
  btn.classList.toggle('selected',id===k)
  btn.classList.toggle('active',!!sess.live)
  btn.setAttribute('aria-current',String(id===k))
  const status=inProgress(sess.phase)?1:task?1:sess.state
  const title=labelOf(k)+(task?' · '+task.text:'')+(sess.started?' · '+fmt(new Date(sess.started))+' 시작':'')
  const signature=JSON.stringify([title,provider(sess),labelOf(k),status,sess.phase])
  if(btn.signature===signature)continue
  btn.signature=signature
  btn.title=title
  const head=node('span','between')
  const state=node('small','state s'+status,['대기','진행 중','완료'][status])
  if(phaseText[sess.phase]){
   state.textContent=phaseText[sess.phase];state.prepend(inProgress(sess.phase)?node('i','loader'):iconNode('clock'))
  }else state.prepend(iconNode(['clock','wave','check'][status]))
  head.append(logo(provider(sess)),node('b','truncate',labelOf(k)),state)
  btn.replaceChildren(head)
 }
 }
 for(const [index,btn] of tree.entries())if(list.children[index]!==btn)list.insertBefore(btn,list.children[index]||null)
 while(list.childElementCount>tree.length)list.lastChild.remove()
 $('activeName').textContent=labelOf(id)
 $('power').title=labelOf(id)+(s.live?s.ticket?' · WSL 작업 종료':' 종료':s.ticket?' · WSL 다시 연결':' · 일반 터미널 열기')
 $('power').setAttribute('aria-label',$('power').title)
 syncTabs(open,id,s)
 $('power').innerHTML=s.live?icon('stop')+(native?'종료':'예시 종료'):icon('play')+(native?'셸 시작':'예시 실행')
 $('power').classList.toggle('live',s.live)
 $('size').textContent=s.term.options.fontSize+'px';$('size').disabled=away
 $('smaller').disabled=away||s.term.options.fontSize<=8;$('larger').disabled=away||s.term.options.fontSize>=28
 document.querySelectorAll('.max').forEach(b=>b.innerHTML=icon(api.hasMaximizedGroup()?'min':'max'))
 paintWatch()
}
let cropId=null
function region(){
 const term=sessions.get(cropId).term
 const val=(id,max)=>Math.max(1,Math.min(max,Math.floor(Number($(id).value)||1)))
 return {id:cropId,y:val('y',term.rows),x:val('x',term.cols),h:val('h',12),w:val('w',800)}
}
function readArea(r,session=sessions.get(r.id)){
 const term=session?.term
 if(!term)return ''
 if(r.x>term.cols||r.y>term.rows)return '표시 범위를 다시 선택해주세요.'
 const buf=term.buffer.active,lines=[],scratch=buf.getNullCell()
 for(let y=r.y-1;y<Math.min(term.rows,r.y+r.h-1);y++){
  const line=buf.getLine(buf.baseY+y)
  // Wrapped cells beyond a cropped right edge belong to the excluded pane.
  if((r.join||r.physical)&&r.x+r.w-1<term.cols&&line?.isWrapped)continue
  let text='',ink=0,muted=0,trace=false,plain=false
  for(let x=r.x-1;x<Math.min(term.cols,r.x+r.w-1);x++){
   const cell=line?.getCell(x,scratch)
   if(!cell||!cell.getWidth())continue
   const placeholder=r.join&&cell.isDim()&&/^\s*[›❯>]\s*$/.test(text)
   const chars=cell.isInvisible()||placeholder?' '.repeat(cell.getWidth()):cell.getChars()||' '
   text+=chars
   if(r.styles&&chars.trim()){
    ink++
    if(piThinkingCell(cell)){
     muted++
     if(cell.isDim()||cell.isItalic())trace=true
    }else if(cell.isFgDefault())plain=true
   }
  }
  if(r.styles&&line&&!line.isWrapped){
   const left=line.getCell(r.x-1),right=line.getCell(Math.max(r.x-1,r.x+r.w-3))
   const color=left&&!left.isBgDefault()&&left.getBgColor()===right?.getBgColor()?left.getBgColorMode()+':'+left.getBgColor():''
   const n=buf.baseY+y
   const zone=buf.type==='normal'&&session.zones.findLast(z=>z.first.line>=0&&n>=z.first.line&&n<=(z.last?.line??z.first.line))
   r.styles[lines.length]={color,user:!!zone,zone,ink,muted,trace,plain}
  }else if(r.styles&&line?.isWrapped&&r.styles[lines.length-1]){
   const row=r.styles[lines.length-1]
   row.ink+=ink;row.muted+=muted;row.trace||=trace;row.plain||=plain
  }
  if(r.join&&line?.isWrapped&&lines.length)lines[lines.length-1]+=text.trimEnd()
  else if(r.join&&session.key==='codex'&&/^\s*›\s+\S/.test(lines.at(-1)||'')&&
    buf.getLine(buf.baseY+y-1)?.getCell(0)?.getBgColor()!==line?.getCell(0)?.getBgColor()){
   // Codex colors the pinned prompt row. Its next row is not a wrapped question.
   lines.push('',text.trimEnd())
  }
  else lines.push(text.trimEnd())
 }
 return lines.join('\n')
}
function paintWatch(){
 if(current.pin){
  const title=labelOf(current.pin.id)
  if($('watchName').textContent!==title)$('watchName').textContent=title
  const out=$('readout')
  if(current.pin.auto){
   const data=resources(screen(sessions.get(current.pin.id)))
   const signature=JSON.stringify(data)
   if(signature!==out.dataset.metrics){
    out.dataset.metrics=signature;out.replaceChildren()
    if(!data.length)out.textContent='리소스 표시 대기 중'
    for(const [key,value] of data){
     const metric=node('span','gauge'),bar=node('i')
     const [n,total]=value.split('/').map(parseFloat)
     const pct=Math.min(100,Math.max(0,total?100*n/total:n))
     bar.style.setProperty('--level',pct+'%')
     metric.append(node('small','',key+' '),node('b','',value),bar)
     out.append(metric)
    }
   }
  }else{
   delete out.dataset.metrics
   const value=readArea(current.pin)
   if(out.textContent!==value)out.textContent=value
  }
 }else if($('readout').hasChildNodes()||$('readout').hasAttribute('data-metrics')){delete $('readout').dataset.metrics;$('readout').textContent=''}
 if($('crop').open&&cropId)$('cropView').textContent=readArea(region())
}
function crop(id){
 const s=sessions.get(id)
 if(s?.direct){tell('터미널 탭에서 영역을 선택하세요.');return}
 if(!s?.live){tell(native?'셸을 시작한 뒤 고정할 영역을 선택해주세요.':'예시를 실행한 뒤 영역을 선택해주세요.');return}
 cropId=id
 const r=current.pin?.id===id&&!current.pin.auto?current.pin:{x:1,y:1,h:4,w:36}
 $('cropInfo').textContent=labelOf(id)+' · '+s.term.rows+'행 × '+s.term.cols+'열 · 화면 왼쪽 위가 1행 1열입니다.'
 $('x').max=s.term.cols;$('y').max=s.term.rows
 for(const field of ['x','y','h','w']){
  $(field).value=r[field];$(field).oninput=paintWatch
 }
 $('crop').showModal();paintWatch()
}
$('crop').onclose=()=>{cropId=null;$('cropView').textContent=''}
$('applyCrop').onclick=()=>{
 if(sessions.get(cropId).live){current.pin=region();syncBoard();refresh()}
 else tell('터미널이 종료되었어요.')
 $('crop').close()
}
$('watch').onclick=()=>crop(active())
$('adjust').onclick=()=>crop(current.pin.id)
$('unpin').onclick=()=>{current.pin=null;syncBoard();refresh()}
$('source').onclick=()=>desk(current.pin.id)
setInterval(()=>{
 if(!document.hidden&&(current.pin||$('crop').open))paintWatch()
},500)
function find(){
 const value=$('query').value.trim().toLowerCase(),out=$('results')
 out.replaceChildren()
 function result(ic,text,run,context=''){
  if(!(text+' '+context).toLowerCase().includes(value))return
  const el=link(ic,text,()=>{$('search').close();run()})
  el.append(node('small','truncate',context));out.append(el)
 }
 for(const p of projects){
  result('folder',p.name,()=>choose(p),'프로젝트')
  for(const t of all(p))result('check',t.text,()=>{choose(p);focusTask(t)},p.name)
  p.folders.forEach((f,j)=>f.notes.forEach((n,i)=>result('note',n.title+' '+n.value,()=>{choose(p);reveal('memo');showNote(i,j);$('note').focus()},f.name)))
  const open=allPanels(p)
  for(const id of open)result('terminal',p.labels.get(id)||items[id][0],()=>{choose(p);desk(id)},p.name)
 }
 if(!out.childElementCount)out.append(node('p','','일치하는 항목이 없어요.'))
}
$('find').onclick=()=>{$('query').value='';find();$('search').showModal();$('query').focus()}
$('query').oninput=find;onEnter('query',()=>$('results').querySelector('button')?.click())
const projectPicker=$('switch')
const markKey='ao.headerMark'
const markButtons=[...$('brandOptions').querySelectorAll('button')]
function setHeaderMark(mark){
 const value=markButtons.some(b=>b.dataset.mark===mark)?mark:'compact'
 document.body.dataset.mark=value
 for(const b of markButtons)b.setAttribute('aria-pressed',String(b.dataset.mark===value))
}
let savedMark
try{savedMark=localStorage.getItem(markKey)}catch{}
setHeaderMark(savedMark)
for(const button of markButtons)button.onclick=()=>{
 setHeaderMark(button.dataset.mark)
 try{localStorage.setItem(markKey,button.dataset.mark)}catch{}
}
$('projectButton').onclick=()=>{
 drawProjects()
 $('projectButton').setAttribute('aria-expanded','true')
 projectPicker.showModal()
 $('projects').querySelector('.current')?.focus()
}
projectPicker.onclose=()=>$('projectButton').setAttribute('aria-expanded','false')
projectPicker.onclick=e=>{
 if(e.target!==projectPicker)return
 const r=projectPicker.getBoundingClientRect()
 if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)projectPicker.close()
}
$('projects').onkeydown=e=>{
 if(!['ArrowDown','ArrowUp'].includes(e.key))return
 e.preventDefault()
 const items=[...$('projects').children]
 const index=items.indexOf(document.activeElement)
 items[(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()
}
$('companion').onclick=()=>showNotes(!$('companion').classList.contains('on'))
$('power').onclick=()=>{
 const s=sessions.get(active())
 if(s?.ticket&&!s.live)s.connectWSL(s.ticket,s.wantChat)
 else s?.btn.click()
}
$('titleBtn').onclick=()=>editLabel(active())
$('renameTab').onclick=()=>editLabel(active())
$('zoom').onclick=()=>maximize(api.activePanel)
$('remove').onclick=()=>remove(api.activePanel)
for(const [id,delta] of [['smaller',-1],['size',0],['larger',1]])$(id).onclick=()=>changeFont(delta)
for(const id of ['within','right','below'])$(id).onclick=()=>create(id)
for(const [btn,dlg] of Object.entries({releaseInfo:'about',keys:'shortcuts',options:'layout'}))$(btn).onclick=()=>$(dlg).showModal()
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close())
$('layout').addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('.scale'))$('layout').close()},true)
$('side').onclick=()=>{document.body.classList.toggle('collapsed');syncBoard()}
document.addEventListener('keydown',e=>{
 if(e.target.closest('dialog,.xterm')||e.isComposing)return
 if((e.metaKey||e.ctrlKey)&&e.code==='KeyK'){e.preventDefault();$('find').click();return}
 if(e.target.closest('input,textarea'))return
 if(e.key==='?')$('keys').click()
 if(e.key==='Escape'&&api.hasMaximizedGroup())api.exitMaximizedGroup()
 if(e.altKey&&/^Digit[0-6]$/.test(e.code)){
  e.preventDefault()
  const n=e.code.at(-1)
  if(n==='0')toggleChat(active())
  else desk(pagePanels(current,current.page)[Number(n)-1])
 }
})
const sidebar=resizeSidebar($('sidebarResize'),$('sidebar'))
const key='workroom.v5.layout'
function pageState(p,manual=false){
 const pages=p.pages.map((page,i)=>({
  name:manual?'작업 '+(i+1):page.name,order:pagePanels(p,i),
  layout:p===current&&p.page===i?api.toJSON():page.layout
 }))
 return {pages,page:p.page}
}
function readPages(d){
 const pages=d.pages||[{name:'작업 1',layout:d.layout}]
 const page=d.page??0
 if(!Array.isArray(pages)||pages.length>ids.length||!Number.isInteger(page)||!pages[page])throw Error('Invalid tabs')
 const used=new Set()
 for(const [i,item] of pages.entries()){
  const layout=item.layout,keys=Object.keys(layout.panels)
  if(!keys.length||keys.length>6||layout.popoutGroups?.length||layout.floatingGroups?.length)throw Error('Invalid layout')
  for(const k of keys){
   if(!ids.includes(k)||layout.panels[k].id!==k||used.has(k))throw Error('Invalid panel')
   used.add(k)
   delete layout.panels[k].tabComponent
  }
  item.name=typeof item.name==='string'&&item.name.trim()?item.name.slice(0,28):'작업 '+(i+1)
 }
 return {pages,page,keys:[...used]}
}
function layoutOptions(){
 return {sidebar:sidebar.value(),width:$('board').style.width,task:$('taskPane').style.flexGrow,memo:$('memoPane').style.flexGrow}
}
function applyDimensions(ao){
 sidebar.set(ao.sidebar)
 $('board').style.width=/^\d+(\.\d+)?px$/.test(ao.width)&&parseFloat(ao.width)>=262?ao.width:''
 for(const [card,n] of [['taskPane',ao.task],['memoPane',ao.memo]])$(card).style.flexGrow=n!==''&&Number(n)>=0&&Number(n)<20000?n:''
}
presets({node,action,capture(){
 if(api.hasMaximizedGroup())api.exitMaximizedGroup()
 return {...pageState(current,true),ao:{...layoutOptions(),notesOpen,taskVisible,memoVisible,collapsed:document.body.classList.contains('collapsed')}}
},apply(state){
 const {pages,page,keys}=readPages(state)
 if(changing||[...sessions.values()].some(s=>s.busy||s.sending))throw Error('연결이나 전송이 끝난 뒤 적용해 주세요.')
 if([...sessions.values()].some(s=>(s.live||s.ticket)&&!keys.includes(s.id))){
  throw Error('기존 작업이 빠지는 배치예요. 실행 중인 패널과 WSL 유지 탭을 모두 포함한 프리셋을 선택해 주세요.')
 }
 if(api.hasMaximizedGroup())api.exitMaximizedGroup()
 const previous=pageState(current)
 // Keep user labels in the workspace, never in the portable geometry.
 const membership=p=>Object.keys(p.layout.panels).sort().join(',')
 const existingNames=new Map(previous.pages.map(p=>[membership(p),p.name]))
 for(const p of pages)p.name=existingNames.get(membership(p))||p.name
 keys.forEach(ensure)
 changing=true
 try{
  current.pages=pages;current.page=page
  api.fromJSON(pages[page].layout)
 }catch{
  current.pages=previous.pages;current.page=previous.page
  api.fromJSON(current.pages[current.page].layout)
  throw Error('배치를 적용하지 못해 이전 화면으로 돌아왔어요.')
 }finally{changing=false}
 const {ao}=state
 applyDimensions(ao)
 notesOpen=ao.notesOpen;taskVisible=ao.taskVisible;memoVisible=ao.memoVisible
 document.body.classList.toggle('collapsed',ao.collapsed)
 syncBoard();switchPage(page)
 tell('프리셋을 적용했어요.')
}})
$('save').onclick=()=>{
 try{
  if(api.hasMaximizedGroup())api.exitMaximizedGroup()
  const layout=pageState(current,true)
  layout.ao=layoutOptions()
  localStorage.setItem(key,JSON.stringify(layout));tell('배치만 저장했습니다')
 }catch{tell('저장소 사용 불가')}
}
function restore(){
 const raw=localStorage.getItem(key)
 if(!raw)return false
 if(raw.length>262144)throw Error('Layout too large')
 const d=JSON.parse(raw),{ao}=d
 delete d.ao
 const {pages,page,keys}=readPages(d.pages?d:{layout:d})
 keys.forEach(ensure)
 if(api.hasMaximizedGroup())api.exitMaximizedGroup()
 changing=true
 try{
  current.pages=pages;current.page=page
  api.fromJSON(pages[page].layout)
 }finally{changing=false}
 if(ao)applyDimensions(ao)
 return true
}
$('restore').onclick=()=>{
 if([...sessions.values()].some(s=>s.live||s.busy||s.ticket)){tell('실행 중인 터미널을 종료한 뒤 배치를 불러올 수 있어요.');return}
 try{tell(restore()?'배치 복원 완료':'저장된 배치가 없습니다')}catch{initial();tell('기본 배치로 복구했습니다')}
 refresh()
}
// Automatic session metadata is separate from both the notebook and
// the user's manually saved layout. Never serialize raw PTY data or input.
function scheduleLayout(){
 if(!retained||!layoutReady||changing)return
 clearTimeout(layoutTimer)
 layoutTimer=setTimeout(saveResume,180)
}
function saveResume(){
 if(!retained)return true
 if(!layoutReady||changing)return false
 try{
  const desks=projects.map(p=>{
   const {pages,page}=pageState(p)
   if(!pages[page].layout)return null
   const tabs={}
   for(const id of allPanels(p)){
    const s=p.sessions.get(id)
    if(!s)continue
    tabs[id]={ticket:s.ticket||'',linkVersion:s.ticket?.startsWith('live:')&&!s.legacyLink?4:undefined,chat:!!(s.ticket&&(s.live?s.chat:s.wantChat)),
     tool:(s.screenMode?s.savedOverride:s.override)||'',hint:s.ticket&&agents.includes(provider(s))?provider(s):'',
     name:s.direct?s.savedLabel:p.labels.get(id),size:s.term.options.fontSize,boundary:s.boundary}
   }
   return {pages,page,tabs}
  })
  const value={desks,active:projects.indexOf(current),sidebar:sidebar.value(),width:$('board').style.width,
   task:$('taskPane').style.flexGrow,memo:$('memoPane').style.flexGrow,taskVisible,memoVisible,notesOpen,
   collapsed:document.body.classList.contains('collapsed')}
  localStorage.setItem(resumeKey,JSON.stringify(value))
  layoutError=false
  return true
 }catch{
  if(!layoutError)tell('작업 배치 저장 실패 · 저장 공간을 확인하세요.')
  layoutError=true;return false
 }
}
async function resumeDesks(){
 if(!retained)return false
 const raw=localStorage.getItem(resumeKey)
 if(!raw||raw.length>1048576)return false
 const state=JSON.parse(raw)
 if(!Array.isArray(state.desks)||state.desks.length>100||!Number.isInteger(state.active)||!state.desks[state.active])return false
 const validTool=k=>agents.includes(k)||k==='terminal'||k==='k9s'?k:''
 const pending=[]
 const checked=state.desks.map(d=>d&&readPages(d))
 for(const [i,d] of state.desks.entries()){
  if(!d)continue
  while(projects.length<=i)project('복원 작업 '+(projects.length+1))
  current=projects[i];bind()
  current.pages=checked[i].pages
  current.page=checked[i].page
  for(const id of checked[i].keys){
   const tab=d.tabs?.[id]||{}
   if(typeof tab.name==='string'&&tab.name)labels.set(id,tab.name.slice(0,30))
   ensure(id)
   const s=sessions.get(id)
   s.override=validTool(tab.tool)
   if(tab.boundary&&[tab.boundary.left,tab.boundary.right].every(n=>Number.isInteger(n)&&n>=0&&n<800))s.boundary={left:tab.boundary.left,right:tab.boundary.right}
   if(Number.isInteger(tab.size)&&tab.size>=8&&tab.size<=28){s.term.options.fontSize=tab.size;s.feed.style.fontSize=tab.size+'px'}
   if(typeof tab.ticket==='string'&&/^(?:live:)?[1-9]\d{0,9}:[0-9a-f]{48}$/.test(tab.ticket)){
    s.ticket=tab.ticket;s.legacyLink=tab.ticket.startsWith('live:')&&tab.linkVersion!==4;s.wantChat=!!tab.chat;s.auto=validTool(tab.hint)
    pending.push(s)
   }
  }
 }
 current=projects[state.active];bind()
 api.fromJSON(current.pages[current.page].layout)
 sidebar.set(state.sidebar)
 if(/^\d+(\.\d+)?px$/.test(state.width)&&parseFloat(state.width)>=262)$('board').style.width=state.width
 for(const [card,n] of [['taskPane',state.task],['memoPane',state.memo]])if(n!==''&&Number(n)>=0&&Number(n)<20000)$(card).style.flexGrow=n
 taskVisible=state.taskVisible!==false;memoVisible=state.memoVisible!==false;notesOpen=state.notesOpen!==false
 document.body.classList.toggle('collapsed',!!state.collapsed)
 await Promise.all(pending.map(s=>s.connectWSL(s.ticket,s.wantChat)))
 return true
}
async function prepareRestart(){
 const live=projects.flatMap(p=>[...p.sessions.values()]).filter(s=>s.live)
 if(live.some(s=>s.sending)||projects.some(p=>[...p.sessions.values()].some(s=>s.busy)))throw Error('전송이나 연결이 끝난 뒤 다시 시도하세요.')
 const ordinary=live.filter(s=>!s.ticket).length
 if(!confirm((ordinary?'일반 셸·에이전트 '+ordinary+'개는 종료됩니다. ':'')+(projects.some(p=>[...p.sessions.values()].some(s=>s.ticket))?'WSL 유지 탭은 재연결합니다. ':'')+'임시 메모와 작성 중인 글은 사라집니다. 지금 재시작할까요?'))return false
 await persist()
 if(writing||manualError||!saveResume())throw Error('저장을 마친 뒤 다시 시도하세요.')
 return true
}
function initial(){current.pages=[{name:'작업 1'}];current.page=0;api.clear();ensure('term1');add('term1')}
async function start(){
 if(windowsPty.backend&&bridge.WindowsBuild){
  try{
   const build=await bridge.WindowsBuild()
   if(Number.isInteger(build)&&build>0)windowsPty.buildNumber=build
  }catch{} // The backend alone is enough for the growing viewport case.
 }
 await loadLocal()
 bind()
let restored=false
try{restored=await resumeDesks()}catch{tell('이전 창을 복원할 수 없습니다.')}
if(!restored)try{restored=restore()}catch{}
if(!restored)initial()
else if(!native){
 labels.clear();current.focus.clear()
 for(const [id,el] of panels)el.querySelector('h2').textContent=labelOf(id)

}
api.onDidLayoutChange(refresh)
api.onDidMaximizedGroupChange(refresh)
api.onDidActivePanelChange(panel=>{
 if(changing)return
 drawTasks()
 const s=sessions.get(panel?.id)
 if(s&&onScreen(s))s.wakePoll()
 if(!s?.chat)return
 // Dockview detaches inactive tabs. Repaint from this session after it
 // is mounted, preserving the reading position when scrolled up.
 requestAnimationFrame(()=>{
  if(!s.live||!s.chat||!onScreen(s)||active()!==s.id||s.sending||s.framePending)return
  if(s.direct)paintConversation(s)
  else{scan(s);paintConversation(s,screen(s))}
  if(!s.follow)s.feed.scrollTop=s.readTop
 })
})
if(window.innerWidth<=880){document.body.classList.add('collapsed');notesOpen=false}
window.addEventListener('resize',syncBoard)
if(!native&&!restored&&!saving){
 for(const id of ['term2','term3']){ensure(id);add(id,'within','term1')}
 desk('term2');sessions.get('term2').btn.click()
 current.pin={id:'term2',auto:true};sessions.get('term2').state=1; desk('term3');sessions.get('term3').btn.click()
 desk('term1');sessions.get('term1').btn.click();toggleChat('term1')
}
choose(current);view('terminal')
 const cpuChart=monitor(bridge,tell)
 timeline({project:()=>current,logo,name:providerName,node,cpuChart,demo:!native&&!restored&&!saving?current:null})
 drawQuota();storeStatus();document.body.inert=false
 layoutReady=true
 if(retained){
  window.addEventListener('pagehide',saveResume)
  window.addEventListener('pointerup',scheduleLayout)
  window.addEventListener('keyup',scheduleLayout)
  window.addEventListener('beforeunload',saveResume)
  scheduleLayout()
 }
}
new ResizeObserver(resizeDesk).observe($('dock'))
setInterval(drawQuota,60000)
if(native&&shellName==='cmd.exe'&&window.go?.main?.Updater)updateControls(window.go.main.Updater,prepareRestart)
document.body.inert=true;start()
