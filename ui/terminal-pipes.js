// Work on xterm's rendered rows only. Neither the PTY nor xterm's selection,
// copy and transcript buffers should ever see a substituted character.
export function connectPipes(term){
 const grid=term.element.querySelector('.xterm-rows')
 if(!grid)return ()=>{}
 const cell=term.buffer.active.getNullCell()
 const pipes=/[|│]/
 const pipe=(line,x)=>{
  const c=line?.getCell(x,cell)
  return c&&!c.isInvisible()&&(c.getCode()===124||c.getCode()===0x2502)
 }
 function paint(row,y,buf){
  if(!pipes.test(row.textContent))return
  const at=buf.viewportY+y,line=buf.getLine(at)
  if(!line)return
  const above=y>0?buf.getLine(at-1):null
  const below=y+1<term.rows?buf.getLine(at+1):null
  // A UTF-16 index is not a terminal column (wide CJK, emoji, combining marks).
  const columns=[]
  for(let x=0;x<term.cols;x++){
   if(pipe(line,x))columns.push(pipe(above,x)||pipe(below,x)?x:-1)
  }
  let index=0
  for(const run of row.children){
   const text=run.textContent
   if(!pipes.test(text))continue
   const parts=[]
   let start=0
   for(const {index:i} of text.matchAll(/[|│]/g)){
    const col=columns[index++]
    if(!(col>=0))continue
    const bar=document.createElement('span')
    bar.className='aoPipe'
    bar.style.setProperty('--pipe-x',((col+.5)*100/term.cols)+'%')
    bar.textContent=text[i]
    parts.push(text.slice(start,i),bar)
    start=i+1
   }
   if(parts.length)run.replaceChildren(...parts,text.slice(start))
   else if(run.querySelector('.aoPipe'))run.textContent=text
  }
 }
 // Focus, selection and cursor redraws also replace xterm's DOM runs. Only
 // revisit the affected rows and their neighbors, ignoring our own edits.
 const observer=new MutationObserver(records=>{
  const dirty=new Set()
  for(const {target} of records){
   if(target===grid){for(const r of grid.children)dirty.add(r);break}
   if(target.parentNode!==grid)continue
   dirty.add(target.previousElementSibling);dirty.add(target);dirty.add(target.nextElementSibling)
  }
  if(!dirty.size)return
  const buf=term.buffer.active,rows=grid.children
  for(let y=0;y<rows.length;y++)if(dirty.has(rows[y]))paint(rows[y],y,buf)
 })
 observer.observe(grid,{childList:true,subtree:true})
 return ()=>observer.disconnect()
}
