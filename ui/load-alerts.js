const $=id=>document.getElementById(id)
const metrics=['cpu','memory']
const names={cpu:'CPU',memory:'메모리'}
const storageKey='ao.pcAlerts.1'
const valid=n=>Number.isInteger(n)&&n>=1&&n<=100

// One alert per uninterrupted threshold excursion. A missing measurement
// is not evidence of sustained load or of recovery.
export function watchLimit(state,value,limit,at){
 if(!Number.isFinite(value)||value<0||value>100){
  state.since=null
  return false
 }
 if(value<limit){
  state.since=null;state.active=false
  return false
 }
 if(state.since==null||at-state.last>2500||at<state.last)state.since=at
 state.last=at
 if(!state.active&&at-state.since>=10000){
  state.active=true
  return true
 }
 return false
}

export function loadAlerts(tell){
 const toggle=$('alarmOptions'),box=$('alarmSettings'),enabled=$('alarmEnabled'),hint=$('alarmInfo')
 const text=hint.textContent
 let state={},config
 try{
  const saved=JSON.parse(localStorage.getItem(storageKey))
  if(saved&&metrics.every(k=>valid(saved[k]))){
   enabled.checked=saved.enabled===true
   for(const k of metrics)$(k+'Limit').value=saved[k]
  }
 }catch{}
 function display(high){
  const label=high.map(k=>names[k]).join(' · ')
  $('loadWarning').hidden=$('alarmBanner').hidden=!high.length
  $('loadWarning').textContent=high.length?label+' 높음':''
  $('alarmBanner').textContent=high.length?label+' 사용량이 설정한 기준 이상입니다.':''
 }
 function apply(save){
  const next={enabled:enabled.checked}
  for(const k of metrics){
   const input=$(k+'Limit')
   if(!valid(input.valueAsNumber))input.value=config?.[k]??90
   next[k]=input.valueAsNumber
  }
  config=next
  state={cpu:{},memory:{}}
  toggle.classList.toggle('enabled',config.enabled)
  toggle.title='PC 사용량 알림 · '+(config.enabled?'켜짐':'꺼짐')
  display([])
  hint.textContent=text
  if(save)try{localStorage.setItem(storageKey,JSON.stringify(config))}catch{hint.textContent='기기에 저장하지 못해 이번 실행에만 적용해요.'}
 }
 apply(false)
 toggle.onclick=()=>{box.hidden=!box.hidden;toggle.setAttribute('aria-expanded',String(!box.hidden))}
 box.onchange=()=>apply(true)
 return row=>{
  if(!config.enabled)return
  const raised=metrics.filter(k=>watchLimit(state[k],row[k],config[k],row.at))
  const high=metrics.filter(k=>state[k].active&&row[k]>=config[k]&&row[k]<=100)
  if(raised.length)tell(raised.map(k=>names[k]+' '+Math.round(row[k])+'%').join(' · ')+'  /  10초 이상 지속')
  const signature=high.join()
  if(signature!==state.last){display(high);state.last=signature}
 }
}
