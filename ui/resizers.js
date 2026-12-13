// Pointer capture keeps the handle responsive across the xterm surface.
function handle(el,vertical,begin,reset){
 el.tabIndex=0
 el.title=vertical?'메모 영역 너비 조절':'패널 높이 조절'
 el.setAttribute('role','separator')
 el.setAttribute('aria-label',el.title)
 el.setAttribute('aria-orientation',vertical?'vertical':'horizontal')
 const coord=vertical?'clientX':'clientY'
 el.onpointerdown=e=>{
  if(e.button!==0)return
  e.preventDefault()
  const move=begin(),start=e[coord]
  el.setPointerCapture(e.pointerId)
  el.classList.add('drag')
  el.onpointermove=v=>move(v[coord]-start)
  el.onlostpointercapture=()=>{el.onpointermove=null;el.classList.remove('drag')}
 }
 el.ondblclick=reset
 el.onkeydown=e=>{
  const keys=vertical?['ArrowLeft','ArrowRight']:['ArrowUp','ArrowDown']
  if(keys.includes(e.key)){e.preventDefault();begin()(keys.indexOf(e.key)?16:-16)}
  if(e.key==='Home')reset()
 }
}
export function reflow(board,rail){
 const cards=[...board.children].filter(el=>el.matches('.card:not([hidden]):not(#watchCard)'))
 rail.hidden=board.hidden||board.classList.contains('onlyWatch')
 if(!rail.onpointerdown)handle(rail,true,()=>{
  const start=board.offsetWidth
  return dx=>board.style.width=Math.max(262,Math.min(board.parentElement.clientWidth-298,start-dx))+'px'
 },()=>board.style.width='')
 board.querySelectorAll('.grip').forEach(x=>x.remove())
 if(rail.hidden)return
 cards.slice(1).forEach((next,i)=>{
  const prev=cards[i],el=document.createElement('div')
  el.className='grip horizontal'
  next.before(el)
  handle(el,false,()=>{
   const size=card=>Math.max(0,card.getBoundingClientRect().height-parseFloat(getComputedStyle(card).minHeight))
   const a=size(prev),b=size(next)
   cards.forEach(card=>card.style.flexGrow=size(card))
   return dy=>{
    const d=Math.min(b,Math.max(-a,dy))
    prev.style.flexGrow=a+d;next.style.flexGrow=b-d
   }
  },()=>cards.forEach(c=>c.style.flexGrow=''))
 })
}
