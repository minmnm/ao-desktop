const $=id=>document.getElementById(id)
const storageKey='ao.presets.1'
const check=condition=>{if(!condition)throw Error('배치 정보를 확인할 수 없어요.')}
const size=n=>Number.isFinite(n)&&n>=0&&n<100000
// Allow only geometry and opaque panel numbers, both when saving and
// when reading. Never replay Dockview payloads, terminal names or tickets.
export function geometry(state){
 const used=new Set()
 check(Array.isArray(state.pages)&&state.pages.length<=36&&Number.isInteger(state.page)&&state.pages[state.page])
 const pages=state.pages.map(({layout},index)=>{
  const {width,height,orientation,root}=layout.grid
  check(size(width)&&size(height)&&['VERTICAL','HORIZONTAL'].includes(orientation))
  const groups=new Set(),panels={}
  function parse(item,depth){
   check(depth<=12&&size(item.size))
   const {type,data,size:extent}=item
   if(type==='branch'){
    check(Array.isArray(data)&&data.length&&data.length<=6)
    return {type,size:extent,data:data.map(child=>parse(child,depth+1))}
   }
   check(type==='leaf'&&Array.isArray(data.views)&&data.views.length&&data.views.length<=6)
   const id=String(data.id)
   check(/^\d{1,12}$/.test(id)&&!groups.has(id))
   groups.add(id)
   const views=data.views.map(k=>{
    check(typeof k==='string'&&/^term([1-9]|[12]\d|3[0-6])$/.test(k)&&!used.has(k))
    used.add(k)
    panels[k]={id:k,title:'터미널 '+k.slice(4),contentComponent:'station',minimumHeight:140,minimumWidth:178}
    return k
   })
   return {type,size:extent,data:{views,id,activeView:views.includes(data.activeView)?data.activeView:views[0],hideHeader:true}}
  }
  check(root.type==='branch')
  const grid={width,height,orientation,root:parse(root,0)}
  check(Object.keys(panels).length<=6)
  const activeGroup=groups.has(layout.activeGroup)?layout.activeGroup:[...groups][0]
  return {name:'작업 '+(index+1),layout:{grid,panels,activeGroup}}
 })
 const a=state.ao||{}
 const ao={sidebar:size(a.sidebar)?a.sidebar:undefined,width:typeof a.width==='string'&&/^\d{1,4}(\.\d+)?px$/.test(a.width)?a.width:'',
  collapsed:a.collapsed===true,notesOpen:a.notesOpen!==false,taskVisible:a.taskVisible!==false,memoVisible:a.memoVisible!==false}
 for(const k of ['task','memo'])ao[k]=typeof a[k]==='string'&&size(+a[k])?a[k]:''
 return {pages,page:state.page,ao}
}

export function presets({capture,apply,node,action}){
 const panel=$('presets'),list=$('presetList'),input=$('presetName'),message=$('presetMessage')
 let items=[]
 function save(next){
  try{localStorage.setItem(storageKey,JSON.stringify(next))}
  catch{throw Error('이 기기에 저장할 공간이 부족하거나 저장할 수 없어요.')}
  items=next;render()
 }
 function preview(item,horizontal){
  const el=node('span',item.type==='leaf'?'tile':'tiles')
  el.style.flexGrow=item.size||1
  if(item.type==='branch'){
   if(!horizontal)el.classList.add('stacked')
   for(const child of item.data)el.append(preview(child,!horizontal))
  }
  return el
 }
 function render(){
  list.replaceChildren()
  if(!items.length)list.append(node('p','emptyEvents','자주 쓰는 창 배치를 이름으로 저장해 보세요.'))
  items.forEach(({name,state},index)=>{
   const row=node('div','presetItem row'),info=node('div','presetInfo')
   const {pages,page}=state,grid=pages[page].layout.grid
   const count=pages.reduce((n,p)=>n+Object.keys(p.layout.panels).length,0)
   info.append(node('b','truncate',name),node('small','','탭 '+pages.length+'개 · 패널 '+count+'개'))
   const open=node('button','presetApply','적용')
   open.setAttribute('aria-label',name+' 적용')
   open.onclick=()=>{
    try{apply(geometry(state));panel.close()}catch(e){message.textContent=e.message}
   }
   const update=action('save',name+'에 현재 배치 덮어쓰기',()=>{
    if(!confirm('“'+name+'”에 현재 배치를 덮어쓸까요?'))return
    try{const next=items.slice();next[index]={name,state:geometry(capture())};save(next);message.textContent='배치를 업데이트했어요.'}
    catch(e){message.textContent=e.message}
   })
   const remove=action('trash',name+' 삭제',()=>{
    if(!confirm('“'+name+'” 프리셋을 삭제할까요?'))return
    try{save(items.filter((_,i)=>i!==index));message.textContent='프리셋을 삭제했어요.'}
    catch(e){message.textContent=e.message}
   })
   row.append(preview(grid.root,grid.orientation==='HORIZONTAL'),info,open,update,remove)
   list.append(row)
  })
 }
 $('showPresets').onclick=()=>{
  input.value='';message.textContent=''
  try{
   const data=JSON.parse(localStorage.getItem(storageKey)||'[]')
   check(Array.isArray(data)&&data.length<=12)
   items=data.map(({name,state})=>{
    check(typeof name==='string'&&name.length>0&&name.length<=28)
    return {name,state:geometry(state)}
   })
   render();$('presetForm').hidden=false
  }catch{
   list.replaceChildren();$('presetForm').hidden=true
   message.textContent='프리셋을 읽지 못해 저장된 배치를 그대로 두었어요.'
  }
  panel.showModal()
 }
 $('presetForm').onsubmit=e=>{
  e.preventDefault()
  const name=input.value.trim()
  if(!name||items.some(item=>item.name===name)){message.textContent='새 이름을 입력해 주세요.';return}
  if(items.length>=12){message.textContent='기존 프리셋을 갱신하거나 삭제해 주세요. 최대 12개까지 저장할 수 있어요.';return}
  try{
   save([{name,state:geometry(capture())},...items])
   message.textContent='현재 배치를 저장했어요.';input.value=''
  }catch(e){message.textContent=e.message}
 }
}
