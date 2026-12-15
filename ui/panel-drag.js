// The strip sits above xterm. Keep the PTY dimensions stable until drop.
export function panelDrag(api,event,session,finish,tab=false){
 if(event.button!==0||!event.isPrimary||api.hasMaximizedGroup())return
 const grip=event.currentTarget,source=api.getPanel(session.id)
 if(!source)return
 if(!tab)event.preventDefault()
 event.stopPropagation()
 const {clientX:x,clientY:y,pointerId}=event
 const guide=document.createElement('div')
 guide.className='dropGuide'
 const title=document.createElement('span')
 guide.append(title)
 const names={left:'왼쪽에 배치',right:'오른쪽에 배치',top:'위에 배치',bottom:'아래에 배치',center:'같은 자리에 겹치기'}
 let started=false
 function target(e){
  const hit=document.elementFromPoint(e.clientX,e.clientY)
  const button=tab&&hit?.closest('.globalTab,.pageTab')
  if(button){
   if(button===grip||button.matches('.pageTab[aria-selected=true]'))return
   const r=button.getBoundingClientRect()
   Object.assign(guide.style,{width:r.width+'px',height:r.height+'px',left:r.left+'px',top:r.top+'px'})
   title.textContent=''
   return button.dataset.tab?{tab:button.dataset.tab}:{page:Number(button.dataset.page)}
  }
  const el=hit?.closest('#dock .content')
  const panel=el&&api.getPanel(el.dataset.id)
  if(!panel||api.getPanel(session.id)!==source)return
  const r=el.getBoundingClientRect()
  const dx=(e.clientX-r.left)/r.width,dy=(e.clientY-r.top)/r.height
  const near=Math.min(dx,dy,1-dx,1-dy)
  const position=near>.29?'center':near===dx?'left':near===dy?'top':near===1-dx?'right':'bottom'
  const group=panel.api.group
  if(group===source.api.group&&(group.panels.length===1||position==='center'))return
  const halfW=position==='left'||position==='right',halfH=position==='top'||position==='bottom'
  const width=halfW?r.width/2:r.width,height=halfH?r.height/2:r.height
  const left=r.left+(position==='right'?width:0),top=r.top+(position==='bottom'?height:0)
  Object.assign(guide.style,{width:width+'px',height:height+'px',left:left+'px',top:top+'px'})
  title.textContent=names[position]
  return {group,position}
 }
 function move(e){
  if(e.pointerId!==pointerId)return
  if(!started){
   if(Math.hypot(e.clientX-x,e.clientY-y)<5)return
   started=true
   document.body.classList.add('movingPanel')
   document.body.append(guide)
  }
  guide.hidden=!target(e)
 }
 function key(e){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();end()}
 }
 function end(e){
  if(e?.pointerId!==undefined&&e.pointerId!==pointerId)return
  const dest=started&&e?.type==='pointerup'&&target(e)
  grip.removeEventListener('pointermove',move)
  for(const name of ['pointerup','pointercancel','lostpointercapture'])grip.removeEventListener(name,end)
  window.removeEventListener('blur',end)
  window.removeEventListener('keydown',key,true)
  if(grip.hasPointerCapture(pointerId))grip.releasePointerCapture(pointerId)
  guide.remove()
  document.body.classList.remove('movingPanel')
  if(started&&tab){
   const stop=e=>{e.preventDefault();e.stopImmediatePropagation()}
   grip.addEventListener('click',stop,{once:true,capture:true})
   setTimeout(()=>grip.removeEventListener('click',stop,true),0)
  }
  if(dest?.group)source.api.moveTo(dest)
  if(dest||!tab&&!started&&e?.type==='pointerup')finish(dest)
 }
 grip.setPointerCapture(pointerId)
 grip.addEventListener('pointermove',move)
 for(const name of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(name,end)
 window.addEventListener('blur',end)
 window.addEventListener('keydown',key,true)
}
