import {diagram} from './diagram.js'
// Untrusted model output: construct DOM nodes, never execute HTML or follow a URL.
function el(tag,txt=''){
 const e=document.createElement(tag);e.textContent=txt;return e
}
function picture(parent,alt,src,open){
 const inline=/^data:image\/(?:png|jpeg);base64,[a-zA-Z0-9+/=]+$/.test(src)&&src.length<5600000
 const local=!/^(?:[a-z]+:|\/\/|\\\\)/i.test(src.replace(/^[a-z]:[\\/]/i,''))&&/\.(png|jpe?g)$/i.test(src)
 const show=url=>{
  const img=el('img')
  img.alt=alt;img.src=url;img.loading='lazy'
  img.tabIndex=0;img.setAttribute('role','button');img.title='그림 확대'
  img.onclick=()=>{
   const dlg=el('dialog'),close=el('button','닫기'),full=el('img')
   dlg.className='largePicture';full.alt=alt;full.src=url;close.onclick=()=>dlg.close()
   dlg.append(full,close);document.body.append(dlg)
   dlg.onclose=()=>dlg.remove()
   dlg.showModal()
  }
  img.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();img.click()}}
  img.onerror=()=>img.replaceWith(el('small','이미지를 표시할 수 없어요.'))
  parent.append(img)
 }
 if(inline){show(src);return}
 if(local&&open){
  const button=el('button','이미지 열기 · '+(alt||src))
  button.title=src;button.className='openImage'
  button.onclick=async()=>{
   button.disabled=true
   try{const url=await open(src);button.remove();show(url)}
   catch{button.disabled=false;button.textContent='이미지를 확인해 주세요 · '+src}
  }
  parent.append(button)
 }else parent.append(el('small',local?'로컬 이미지 · '+src:'외부 그림 로드 안 함 · '+(alt||'이미지')))
}
function inline(parent,text,open){
 const pattern=/(\x60[^\x60\n]+\x60|\*\*[^*\n]+\*\*|\*[^*\n]+\*|~~[^~\n]+~~|!\[[^\]\n]*\]\([^\n)]+\))/g
 for(const part of text.split(pattern)){
  if(part.startsWith('**')&&part.endsWith('**'))parent.append(el('strong',part.slice(2,-2)))
  else if(part.startsWith('*')&&part.endsWith('*')&&part.length>2)parent.append(el('em',part.slice(1,-1)))
  else if(part.startsWith('~~')&&part.endsWith('~~'))parent.append(el('del',part.slice(2,-2)))
  else if(part.startsWith('\x60')&&part.endsWith('\x60'))parent.append(el('code',part.slice(1,-1)))
  else if(/^!\[.*?\]\(.+\)$/.test(part)){
   const idx=part.indexOf('](')
   const area=el('span');area.className='picture'
   parent.append(area);picture(area,part.slice(2,idx),part.slice(idx+2,-1).trim(),open)
  }else parent.append(document.createTextNode(part))
 }
}
function cells(line){return line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(s=>s.trim())}
const meter=/^\s*(.{1,45}?)\s+[█▓▒░▉▊▋▌▍▎▏]{3,}\s*(\d{1,3}(?:\.\d+)?)\s*%\s*$/
const drawing=/^\s*┌[─━]+/
// Codex replaces Markdown pipes with a heavy header rule while streaming.
// Only convert rows whose column count can be identified without guessing.
function terminalTable(lines,i){
 const rule=lines[i+1]?.trim()
 if(!/^━{2,}(?:\s+━{2,})+$/.test(rule))return
 const count=rule.split(/\s+/).length
 const split=row=>row.trim().split(/\s{2,}/)
 const rows=[split(lines[i])]
 if(rows[0].length!==count)return
 let j=i+2
 while(j<lines.length){
  const row=split(lines[j])
  if(row.length!==count)break
  rows.push(row)
  j++
  if(!/^\s*─{2,}(?:\s+─{2,})+\s*$/.test(lines[j]||''))break
  j++
 }
 if(rows.length<2)return
 const box=el('div'),table=el('table')
 box.className='gridScroll';box.append(table)
 rows.forEach((r,k)=>{
  const tr=el('tr')
  for(const label of r)tr.append(el(k?'td':'th',label))
  table.append(tr)
 })
 return {box,end:j-1}
}
function bars(matches){
 const box=el('div');box.className='barChart'
 for(const [,label,num] of matches){
  const line=el('div'),track=el('span'),fill=el('i')
  fill.style.width=Math.min(100,Number(num))+'%'
  track.append(fill);line.append(el('span',label),track,el('b',num+'%'))
  box.append(line)
 }
 return box
}
export function rich(parent,text,open){
 const lines=text.split('\n')
 for(let i=0;i<lines.length;i++){
  const row=lines[i],next=lines[i+1]||''
  if(/^\s*\x60{3}/.test(row)){
   const block=[]
   while(++i<lines.length&&!/^\s*\x60{3}/.test(lines[i]))block.push(lines[i])
   parent.append(block.some(l=>drawing.test(l))?diagram(block):el('pre',block.join('\n')));continue
  }
  if(drawing.test(row)){
   const block=[row]
   while(i+1<lines.length&&/^[\s]*[│┌└─┤├┬┴┼┘┐╪▲▼▶◀═║]/.test(lines[i+1]))block.push(lines[++i])
   parent.append(diagram(block));continue
  }
  const formatted=terminalTable(lines,i)
  if(formatted){parent.append(formatted.box);i=formatted.end;continue}
  if(meter.test(row)&&meter.test(next)){
   const data=[row.match(meter)]
   while(i+1<lines.length&&meter.test(lines[i+1]))data.push(lines[++i].match(meter))
   parent.append(bars(data));continue
  }
  // ASCII art must keep indentation, including a line beginning with ">".
  if(/^\s*[\/\\(⌒_]/.test(row)&&/[\/\\_^()]/.test(next)&&/^\s+/.test(next)){
   const block=[row]
   while(i+1<lines.length&&/^\s*[\/\\()<>^_~￣=.'|oOxX -]+$/.test(lines[i+1]))block.push(lines[++i])
   if(block.length>1){
    const art=el('pre',block.join('\n'));art.className='asciiArt';parent.append(art);continue
   }
  }
  if(row.includes('|')&&next.includes('|')&&cells(next).every(c=>/^:?-{2,}:?$/.test(c))){
   const box=el('div'),table=el('table')
   box.className='gridScroll';box.append(table);parent.append(box)
   const layout=cells(next).map(c=>c.endsWith(':')?c.startsWith(':')?'center':'right':'left')
   const renderRow=(line,tag)=>{
    const tr=el('tr')
    for(const [n,value] of cells(line).entries()){const cell=el(tag);cell.style.textAlign=layout[n]||'left';inline(cell,value,open);tr.append(cell)}
    table.append(tr)
   }
   renderRow(row,'th');i++
   while(i+1<lines.length&&lines[i+1].includes('|'))renderRow(lines[++i],'td')
   continue
  }
  if(!row.trim())continue
  const quote=/^\s*>\s+/.test(row)
  const line=el(quote?'blockquote':/^\s*#{1,5} /.test(row)?'h3':'p')
  inline(line,row.replace(/^\s*(?:#{1,5}|>)\s+/,''),open);parent.append(line)
 }
}
