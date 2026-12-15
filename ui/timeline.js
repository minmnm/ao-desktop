const records=new WeakMap()
const minute=60000
const states={running:'진행 중',done:'완료',confirm:'확인 필요',idle:'대기',error:'전송 확인',closed:'종료'}
const $=id=>document.getElementById(id)
const time=t=>new Date(t).toTimeString().slice(0,8)
function duration(ms){
 const sec=Math.max(0,Math.floor(ms/1000))
 return sec>=3600?Math.floor(sec/3600)+'시간 '+Math.floor(sec%3600/60)+'분':sec>=60?Math.floor(sec/60)+'분 '+sec%60+'초':sec+'초'
}
function trim(list,now){
 for(let i=list.length-1,count=0;i>=0;i--){
  if(list[i].end!=null&&(list[i].end<now-480*minute||++count>256))list.splice(i,1)
 }
}
// One interval per uninterrupted run. Store no command, label or message.
export function recordActivity(project,id,tool,state,now=Date.now()){
 const list=records.get(project)||[]
 const open=list.findLast(e=>e.id===id&&e.end==null)
 if(open){
  if(state==='running')return
  open.end=now;open.state=state
 }else if(state==='running'){
  list.push({id,tool,start:now,state})
  records.set(project,list)
 }else return
 trim(list,now)
}
export function recentActivity(project,minutes,now){
 const list=records.get(project)||[]
 trim(list,now)
 return list.filter(e=>(e.end??now)>=now-minutes*minute)
}

export function timeline({project,logo,name,node,cpuChart,demo}){
 const panel=$('timeline'),list=$('activityList'),chart=$('activityTracks')
 let minutes=15,timer
 const buttons=panel.querySelectorAll('[data-span]')
 if(demo){
  const base=Date.now()
  for(const [id,tool,start,end] of [['term1','claude',14,11],['term3','codex',12,9],['term1','claude',9,5],['term3','codex',6,2]]){
   recordActivity(demo,id,tool,'running',base-start*minute)
   recordActivity(demo,id,tool,'done',base-end*minute)
  }
  recordActivity(demo,'term1','claude','running',base-2*minute)
 }
 const entries=new WeakMap()
 function render(){
  if(!panel.open||document.hidden)return
  const now=Date.now(),span=minutes*minute
  const events=recentActivity(project(),minutes,now).sort((a,b)=>a.start-b.start)
  $('timelineSource').textContent=demo?'예시 데이터':'현재 프로젝트'
  $('activityInfo').textContent=events.length+'건 · 완료 '+events.filter(e=>e.state==='done').length+'건'
  const tracks=new Map()
  const was=list.scrollTop
  chart.replaceChildren()
  const rows=[]
  const axis=node('div','timeAxis')
  for(let i=0;i<=4;i++)axis.append(node('span','',i===4?'현재':time(now-span+i*span/4).slice(0,5)))
  chart.append(axis)
  for(const event of events){
   const {id,tool,start,end,state}=event
   const title=name(tool)||'터미널',key=id+'-'+tool
   const label=title+' · '+id.slice(4)
   if(!tracks.has(key)){
    const row=node('div','track'),who=node('span','row',label),lane=node('div','intervals')
    who.prepend(logo(tool));row.append(who,lane)
    chart.append(row);tracks.set(key,lane)
   }
   const bar=node('i',state)
   const left=Math.max(0,(start-now+span)/span)
   bar.style.left='min('+left*100+'%, calc(100% - 5px))'
   bar.style.width=(1-left-Math.max(0,now-(end??now))/span)*100+'%'
   const elapsed=duration((end??now)-start)
   bar.title=label+' · '+time(start)+' – '+(end==null?'현재':time(end))+' · '+elapsed+' · '+states[state]
   tracks.get(key).append(bar)
   let entry=entries.get(event)
   if(!entry||entry.lastChild.className!==state){
    entry=node('div','activityEvent')
    const who=node('span','row',label)
    who.prepend(logo(tool))
    entry.append(who,node('span','eventTime',time(start)+' – '+(end==null?'현재':time(end))),node('span','',elapsed),node('b',state,states[state]))
    entries.set(event,entry)
   }else if(end==null)entry.children[2].textContent=elapsed
   rows.push(entry)
  }
  if(minutes===15){
   const row=node('div','track'),graph=node('div','timelineCpu')
   cpuChart(graph,now)
   row.append(node('span','','PC CPU'),graph);chart.append(row)
  }
  rows.reverse()
  if(!events.length)rows.push(list.querySelector('.emptyEvents')||node('p','emptyEvents','이 시간대에 감지된 AI 작업이 없어요.'))
  if(rows.length!==list.childElementCount||rows.some((row,i)=>row!==list.children[i]))list.replaceChildren(...rows)
  list.scrollTop=was
 }
 function choose(n){
  minutes=n
  for(const b of buttons)b.setAttribute('aria-pressed',String(+b.dataset.span===n))
  list.scrollTop=0;render()
 }
 for(const b of buttons)b.onclick=()=>choose(+b.dataset.span)
 document.addEventListener('visibilitychange',render)
 $('showTimeline').onclick=()=>{
  panel.showModal();choose(minutes)
  timer=setInterval(render,3000)
 }
 panel.onclose=()=>clearInterval(timer)
}
