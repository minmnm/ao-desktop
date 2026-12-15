// Update checks are opt-in. The native updater verifies the signed manifest
// before emitting a version and verifies the ZIP before returning a pending build.
const period=15*60*1000
const $=id=>document.getElementById(id)
export async function updateControls(api,prepareRestart){
 const panel=$('updates'),toggle=$('autoUpdate'),check=$('checkUpdate')
 const info=$('updateStatus'),badge=$('releaseInfo'),restart=$('restartUpdate')
 const notice=$('updateCallout'),action=$('updateAction')
 let state,busy=false,restarting=false,available='',dismissed='',timer,due=0
 try{state=await api.Status()}catch{return}
 panel.hidden=false
 function show(status){
  toggle.checked=state.enabled
  restart.hidden=!state.pending||typeof api.Restart!=='function'
  restart.disabled=restarting
  check.hidden=!restart.hidden
  check.disabled=busy||!state.enabled||!!state.pending
  info.textContent=state.pending?state.pending+' 준비 완료 · 다음 실행 시 적용됩니다.':status
  const version=state.pending||available
  const ready=!!state.pending
  badge.classList.toggle('ready',!!version)
  $('side').classList.toggle('ready',!!version)
  badge.title=version?'업데이트 사용 가능 · v'+version:'AO 정보와 업데이트'
  badge.setAttribute('aria-label',badge.title)
  notice.hidden=!version||dismissed===version
  if(!version)return
  const label='v'+version+' · '
  $('updateDetail').textContent=label+(ready?'재시작하면 적용돼요':busy?'다운로드 및 검증 중…':'준비하지 못했어요')
  action.hidden=ready?restart.hidden:busy
  action.disabled=restarting
  action.textContent=ready?'지금 재시작':'다시 시도'
 }
 $('dismissUpdate').onclick=()=>{
  dismissed=state.pending||available
  notice.hidden=true
  badge.focus()
 }
 $('updateMore').onclick=()=>badge.click()
 window.runtime?.EventsOn?.('ao:update-available',version=>{
  if(!busy||!state.enabled||state.pending)return
  available=version
  show('v'+version+' 다운로드 및 검증 중…')
 })
 function schedule(){
  clearTimeout(timer)
  if(!state.enabled||state.pending||busy||toggle.disabled)return
  const remaining=due-Date.now()
  if(remaining>0)timer=setTimeout(schedule,Math.min(remaining,period))
  else refresh()
 }
 async function refresh(){
  if(!state.enabled||busy||state.pending||toggle.disabled)return
  clearTimeout(timer)
  busy=true
  show('새 버전 확인 및 검증 중…')
  let message
  try{
   const next=await api.Check()
   if(next)state.pending=next
   available=''
   message='최신 버전입니다 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})
  }catch(e){message=String(e?.message||e).replace(/^Error: /,'').slice(0,120)}
  finally{
   busy=false
   if(!state.enabled)available=''
   due=Date.now()+period
   show(state.enabled?message:'자동 업데이트 꺼짐')
   schedule()
  }
 }
 toggle.onchange=async()=>{
  const on=toggle.checked
  toggle.disabled=true
  let message
  try{
   await api.SetAutomatic(on)
   state.enabled=on
   if(!on)available=''
   due=0
   message=on?'새 버전 확인 중…':'자동 업데이트 꺼짐'
  }catch(e){message=String(e?.message||e).slice(0,120)}
  finally{toggle.disabled=false;show(message);schedule()}
 }
 async function relaunch(){
  if(!state.pending||busy||restarting)return
  restarting=true
  restart.disabled=action.disabled=true
  try{
   if(!await prepareRestart())return
   await api.Restart()
  }catch(e){
   info.textContent=String(e?.message||e).slice(0,120)
   if(!$('about').open)badge.click()
  }finally{restarting=false;restart.disabled=action.disabled=false}
 }
 restart.onclick=relaunch
 action.onclick=()=>state.pending?relaunch():refresh()
 check.onclick=refresh
 // Resume an overdue check after sleep without polling on every focus event.
 window.addEventListener('focus',schedule)
 window.addEventListener('online',schedule)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()})
 show(state.enabled?'새 버전 확인 중…':'자동 업데이트 꺼짐')
 schedule()
}
