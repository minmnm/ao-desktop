import {loadAlerts} from './load-alerts.js'
const period=1200,minute=60000
const valid=n=>Number.isFinite(n)&&n>=0&&n<=100
const pct=n=>valid(n)?Math.round(n)+'%':'—'
const clock=t=>new Date(t).toTimeString().slice(0,8)
const $=id=>document.getElementById(id)

// The mini charts and the dialog share one series. Missing readings and
// sleep gaps split the path rather than interpolating over unknown values.
function draw(target,series,key,span,mini=false,end=series.at(-1)?.at){
 let svg=target.querySelector('svg')
 if(!svg){
  const id='area'+key+(mini?'Mini':'')
  target.insertAdjacentHTML('afterbegin',`<svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
   <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">
    <stop stop-color="currentColor" stop-opacity=".22"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/>
   </linearGradient></defs>
   <path fill="url(#${id})"/><path stroke="currentColor" fill="none" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
   <circle r="6" fill="currentColor" opacity=".17"/><circle r="2.8" fill="currentColor"/>
  </svg>`)
  svg=target.querySelector('svg')
 }
 let line='',area='',start,prev
 function close(){
  if(!prev)return
  if(start===prev.x)line+='h.1'
  area+='L'+prev.x+' 100H'+start+'Z'
  prev=null
 }
 for(const row of series){
  if(!valid(row[key])){close();continue}
  if(prev&&row.at-prev.at>period*2)close()
  const x=+(400*(1-(end-row.at)/span)).toFixed(2),y=+(100-row[key]).toFixed(2)
  let command
  if(!prev){start=x;command='M'+x+' '+y}
  else if(span===minute){
   const mid=(prev.x+x)/2
   command='C'+[mid,prev.y,mid,y,x,y].join(' ')
  }else command='L'+x+' '+y
  line+=command;area+=command
  prev={x,y,at:row.at}
 }
 const latest=prev
 close()
 const [,shade,curve,halo,dot]=svg.children
 shade.setAttribute('d',area);curve.setAttribute('d',line)
 for(const el of [halo,dot]){
  el.style.display=latest?'':'none'
  if(latest){el.setAttribute('cx',latest.x);el.setAttribute('cy',latest.y)}
 }
}

export function monitor(bridge,tell){
 const check=loadAlerts(tell)
 const panel=$('resources'),history=[],buttons=panel.querySelectorAll('[data-minutes]')
 const charts=['cpu','memory'].map(key=>{
  const stat=$(key),plot=stat.querySelector('.plot')
  return {key,stat,plot,probe:plot.querySelector('.probe'),mini:key==='cpu'?$('miniCpu'):$('miniMem')}
 })
 let span=minute,pending=false,rows=[],selected=null
 let n=0
 function sample(i){
  return {cpu:26+8*Math.sin(.43*i)+4*Math.cos(1.7*i)+23*Math.pow(Math.max(0,Math.sin(.81*i)),6),memory:60+Math.sin(.3*i)*4+1.2*Math.sin(1.4*i)+5*Math.cos(i*.13),total:32}
 }
 function inspect(target,tolerance=period){
  const end=rows.at(-1)?.at
  const inspecting=target!=null&&end!=null&&target>=end-span&&target<=end
  target=inspecting?target:end
  const point=rows.reduce((best,row)=>Math.abs(row.at-target)<Math.abs(best.at-target)?row:best,rows[0])
  const found=point&&Math.abs(point.at-target)<=tolerance
  const at=found?point.at:target
  selected=inspecting?at:null
  const x=100*(1-(end-at)/span)
  for(const {key,stat,plot,probe} of charts){
   const value=found?point[key]:null
   plot.setAttribute('aria-valuenow',String(Math.round((at-end)/1000)||0))
   plot.setAttribute('aria-valuetext',point?clock(at)+' '+stat.getAttribute('aria-label')+' '+pct(value):'측정 대기')
   probe.hidden=!inspecting
   if(probe.hidden)continue
   probe.style.left=x+'%'
   probe.style.setProperty('--at',valid(value)?100-value+'%':'50%')
   probe.classList.toggle('flip',x>83)
   probe.querySelector('i').hidden=!valid(value)
   probe.querySelector('b').textContent=pct(value)
  }
  const time=$('sampleTime')
  const unavailable=!found||!valid(point.cpu)&&!valid(point.memory)
  time.toggleAttribute('data-unavailable',unavailable)
  if(inspecting)time.textContent=clock(at)+(unavailable?' · 기록 없음':' 기준')
  else if(!point)time.textContent='측정 대기 중'
  else if(unavailable)time.textContent='측정 불가 · 재시도 중'
  else{
   const seconds=Math.round((end-rows[0].at)/1000)
   const coverage=seconds<60?seconds+'초':Math.floor(seconds/60)+'분'
   time.textContent=seconds===0?'첫 측정 · '+clock(end):
    (seconds*1000<span-period?coverage+' 기록':'1.2초 간격')+' · '+clock(end)
  }
 }
 function render(){
  const last=history.at(-1)
  rows=history.filter(r=>last.at-r.at<=span)
  for(const {key,stat,plot} of charts){
   const values=rows.map(r=>r[key]).filter(valid)
   const [mean,max]=stat.querySelectorAll('.statSummary b')
   mean.textContent=values.length?pct(values.reduce((a,b)=>a+b,0)/values.length):'—'
   max.textContent=values.length?pct(Math.max(...values)):'—'
   stat.querySelector('strong').textContent=pct(last?.[key])
   plot.querySelector('.waiting').textContent=values.length>1?'':!values.length&&history.length>1?'측정값 없음':'측정 중'
   draw(plot,rows,key,span)
  }
  const total=last?.total
  $('gib').textContent=Number.isFinite(total)&&total>0&&valid(last.memory)?
   '메모리 '+(total*last.memory/100).toFixed(1)+' / '+Number(total.toFixed(1))+' GiB 사용':''
  inspect(selected)
 }
 function range(minutes){
  span=minutes*minute
  for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset.minutes===minutes))
  for(const {stat,plot} of charts){
   const axis=stat.querySelector('.scaleX')
   const labels=minutes===1?['1분 전','45초','30초','15초','현재']:minutes===5?['5분 전','4분','3분','2분','1분','현재']:['15분 전','12분','9분','6분','3분','현재']
   axis.replaceChildren(...labels.map(text=>{
    const el=document.createElement('span');el.textContent=text;return el
   }))
   plot.setAttribute('aria-valuemin',String(-minutes*60))
  }
  selected=null
  render()
 }
 for(const b of buttons)b.onclick=()=>range(+b.dataset.minutes)
 for(const {plot} of charts){
  plot.onpointermove=e=>{
   if(!rows.length)return
   const r=plot.getBoundingClientRect()
   const ratio=Math.min(1,Math.max(0,(e.clientX-r.left)/r.width))
   // In the 15-minute view one screen pixel covers several samples.
   // Let the final point remain reachable on a low-resolution display.
   inspect(rows.at(-1).at-(1-ratio)*span,Math.max(period,span/r.width))
  }
  plot.onpointerleave=plot.onblur=()=>inspect(null)
  plot.onkeydown=e=>{
   if(!['Home','End','ArrowLeft','ArrowRight','ArrowDown','ArrowUp'].includes(e.key))return
   e.preventDefault()
   const backward=['ArrowLeft','ArrowDown'].includes(e.key)
   if(!rows.length)return
   const end=rows.at(-1).at
   const position=selected??end
   // Follow actual sample times, including after a delayed reading.
   if(e.key==='Home')inspect(rows[0].at)
   else if(e.key==='End')inspect(end)
   else if(backward)inspect((rows.findLast(r=>r.at<position)??rows[0]).at)
   else inspect(rows.find(r=>r.at>position)?.at??end)
  }
 }
 $('sampleMode').textContent=bridge?'이 PC 전체':'예시 데이터'
 // App counters may inspect the WebView2 tree. Only request them for a
 // visible popup. Keep these calls independent of the system readings.
 let measuring=false,nextApp=0,epoch=0
 async function measureApp(){
  if(!panel.open||document.hidden||measuring||Date.now()<nextApp)return
  const request=epoch
  measuring=true
  let app
  try{app=bridge?await bridge.AppLoad?.():{cpu:1.4,mib:108,web:true}}catch{}
  finally{measuring=false}
  if(request!==epoch||!panel.open)return
  nextApp=Date.now()+(valid(app?.cpu)?3600:1200)
  $('appCpu').textContent=valid(app?.cpu)?app.cpu.toFixed(1)+'%':'—'
  $('appMemory').textContent=Number.isFinite(app?.mib)&&app.mib>=0?Math.round(app.mib)+' MiB':'—'
  $('appScope').textContent=!app||app.mib<0?'측정 불가':(app.web?'본체 + WebView2':'본체만')+(app.partial?' · 일부 제외':'')
  $('appScope').title='터미널·WSL·AI 별도 프로세스 제외. 상주 메모리 합계에는 공유 메모리가 중복될 수 있어요.'
 }
 $('system').onclick=()=>{
  epoch++;nextApp=0
  $('appCpu').textContent=$('appMemory').textContent='—'
  $('appScope').textContent='측정 중'
  range(span/minute);panel.showModal();measureApp()
 }
 function paint(){
  const at=history.at(-1)?.at
  const recent=history.slice(-51).filter(r=>at-r.at<=minute)
  if(!document.body.classList.contains('collapsed')){
   for(const {mini,key} of charts){
    const b=mini.querySelector('b'),text=pct(history.at(-1)?.[key])
    if(b.textContent!==text)b.textContent=text
    draw(mini.querySelector('i'),recent,key,minute,true)
   }
  }
  if(panel.open){render();measureApp()}
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)paint()})
 $('side').addEventListener('click',()=>{if(!document.hidden)paint()})
 async function tick(){
  if(pending)return
  pending=true
  let v
  try{v=bridge?await bridge.Load():sample(n++)}catch{v=null}
  finally{pending=false}
  const at=Date.now()
  if(history.at(-1)?.at>at)history.length=0
  history.push({at,cpu:v?.cpu,memory:v?.memory,total:v?.total})
  while(history.length>751||at-history[0].at>15*minute)history.shift()
  check(history.at(-1))
  if(!document.hidden)paint()
 }
 if(!bridge){
  const now=Date.now()
  for(;n<750;n++)history.push({at:now+(n-750)*period,...sample(n)})
 }
 tick();setInterval(tick,period)
 return (target,at)=>{
  const rows=history.filter(r=>at-r.at<=15*minute)
  draw(target,rows,'cpu',15*minute,false,at)
 }
}
