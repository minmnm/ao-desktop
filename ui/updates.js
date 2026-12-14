// No startup request unless the user explicitly opted in on this device.
export async function updateControls(api,prepareRestart){
 const panel=document.getElementById('updates')
 const toggle=document.getElementById('autoUpdate'),check=document.getElementById('checkUpdate')
 const info=document.getElementById('updateStatus'),badge=document.getElementById('releaseInfo')
 const restart=document.getElementById('restartUpdate')
 panel.hidden=false
 let state,busy=false,timer
 function show(status){
  toggle.checked=state.enabled
  restart.hidden=!state.pending||typeof api.Restart!=='function'
  check.hidden=!restart.hidden
  check.disabled=busy||!state.enabled||!!state.pending
  info.textContent=state.pending?state.pending+' 준비 완료 · 다음 실행 시 적용됩니다.':status
  if(state.pending){
   badge.textContent='다음 실행 · '+state.pending
   badge.classList.add('ready')
  }
 }
 async function refresh(){
  if(!state.enabled||busy||state.pending)return
  busy=true
  show('새 버전 확인 및 검증 중…')
  let message
  try{
   const next=await api.Check()
   if(next)state.pending=next
   message='최신 버전입니다 · '+new Date().toLocaleTimeString('ko-KR',{hour:'2-digit',minute:'2-digit'})
  }catch(e){message=String(e?.message||e).replace(/^Error: /,'').slice(0,120)}
  finally{busy=false;show(state.enabled?message:'자동 업데이트 꺼짐')}
 }
 function schedule(){
  clearInterval(timer)
  show('자동 업데이트 꺼짐')
  if(state.enabled&&!state.pending){timer=setInterval(refresh,12*60*60*1000);refresh()}
 }
 try{state=await api.Status()}catch{panel.hidden=true;return}
 toggle.onchange=async()=>{
  const on=toggle.checked
  toggle.disabled=true
  try{
   await api.SetAutomatic(on)
   state.enabled=on
   schedule()
  }catch(e){show(String(e?.message||e).slice(0,120))}
  finally{toggle.disabled=false}
 }
 restart.onclick=async()=>{
  if(!state.pending||busy)return
  restart.disabled=true
  try{
   if(!await prepareRestart()){restart.disabled=false;return}
   await api.Restart()
  }catch(e){
   restart.disabled=false
   info.textContent=String(e?.message||e).slice(0,120)
  }
 }
 check.onclick=refresh
 schedule()
}
