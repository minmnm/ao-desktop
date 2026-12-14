// Only the existing terminal view is parsed. No CLI history or config files.
export const isPi=key=>key==='pi'||key==='omp'
export function piName(title){
 const t=title.trim().replace(/\.(?:exe|cmd)(?=$|\s)/i,'').replace(/^(?:[●○◉⠁-⣿]\s*)+/,'')
 if(/^(?:oh[ _-]?my[ _-]?pi|omp|⌥)(?:$|[\s:·|])/i.test(t))return 'omp'
 if(/^(?:pi(?:[ -]coding[ -]agent)?|π)(?:$|[\s:·|])/i.test(t))return 'pi'
 return ''
}
const rail=/^(\s*)[┃│║▌▎▏▋]/
const inner=line=>line.replace(rail,'').replace(/\s*[┃│║]$/,'').trim()
const mode=/^(?:build|plan)(?:$|[\s·•⋅|:])/i
const foot=/^(?:[╹╵└╰┗╚][▀━─═\s]*[┘╯╝]?|[▀▄]{3,})$/
const shortcuts=/\b(?:tab\s+agents?|ctrl\+p\s+commands?|ctrl\+t\s+variants?)\b/i
const stamp=/^▣\s*/
const hint=/^(?:Ask anything|무엇이든 물어보세요)(?:…|\.\.\.).*$/i
const busyRow=/\besc\s+(?:to\s+)?(?:interrupt|cancel|stop)|\b(?:working|thinking|generating)\b|[⠁-⣿]/i
const clean=s=>s.replace(/[\u200b\ufeff]/g,'').trim().normalize('NFC')
const parts=rows=>rows.map(clean).filter(Boolean)
const bottom=lines=>lines.findLastIndex(l=>l.trim())
export function openComposer(lines){
 const end=bottom(lines)
 for(let i=end;i>=Math.max(0,end-8);i--){
  const label=inner(lines[i])
  if(!rail.test(lines[i])||!label)continue
  const tail=lines.slice(i+1,end+1).map(l=>l.trim()).filter(Boolean)
  if(!tail.some(l=>foot.test(l)||shortcuts.test(l)))continue
  if(tail.some(l=>rail.test(l)||stamp.test(l)))continue
  let start=i
  while(start&&rail.test(lines[start-1]))start--
  if(start===i)continue
  // Custom agents replace Build / Plan. Require the other OpenCode chrome.
  if(!mode.test(label)&&!(tail.some(l=>shortcuts.test(l))&&tail.some(l=>foot.test(l))&&/^[\w가-힣-]+(?:  +| [·•] )\S/.test(label)))continue
  // Some themes use an empty spacer between the draft and the mode.
  // Unknown or non-empty content is a draft, not permission to overwrite it.
  const draft=parts(lines.slice(start,i).map(inner))
  const busy=tail.some(l=>/\besc\s+(?:to\s+)?(?:interrupt|cancel|stop)/i.test(l))
  return {start,draft,busy,empty:!busy&&(!draft.length||draft.length===1&&hint.test(draft[0]))}
 }
 return null
}
const rule=/^(?:[─━]\s*){4,}$/
const context=/(\d+(?:\.\d+)?%|\?)\s*\/\s*\d+(?:\.\d+)?[km](?![a-z])/i
// OMP's band looks similar to a two-line shell prompt. Require actual
// status information as well as the curved input gutter.
const statusBand=l=>/(?:\b(?:tokens?|ctx|context|thinking|model|high|medium|low)\b|⌥|π|[↑↓]\d|\d+%|\$\d)/i.test(l)&&/(?:[\ue000-\uf8ff◖◗]|[·│┃|]|[↑↓]\d)/.test(l)
const gutter=/^╰[─━](?:\s|$)/
function ompBand(lines,end){
 for(let i=end;i>=Math.max(1,end-6);i--){
  if(!gutter.test(lines[i].trim()))continue
  const above=lines[i-1].trim()
  if(boxTop.test(above)||boxEnd.test(lines[i].trim())||!statusBand(above))continue
  const tail=lines.slice(i+1,end+1).filter(l=>l.trim()&&!statusBand(l))
  const first=lines[i].trim().slice(2).trim()
  if(tail.length&&(!first||tail.some(l=>!/^ {3}/.test(l))))continue
  const draft=parts([first,...tail])
  const busy=/esc\s+(?:to\s+)?(?:interrupt|cancel|stop)|[⠁-⣿]/i.test(above)
  return {start:i-1,draft,busy,empty:!busy&&!draft.length,omp:true}
 }
 return null
}
const piTop=/^[─━]{2,}.*[─━]{2,}$/
const boxTop=/^[╭┌┏][─━].*[╮┐┓]$/
const boxEnd=/^[╰└┗][─━].*[╯┘┛]$/
export function piComposer(lines,key){
 const end=bottom(lines)
 if(key==='omp'){
  const band=ompBand(lines,end)
  if(band)return band
 }
 for(let i=end;i>=Math.max(1,end-8);i--){
  const row=lines[i].trim()
  const box=key==='omp'&&boxEnd.test(row)
  if(!box&&!rule.test(row))continue
  const draft=[]
  if(box)draft.push(/^[─━]+$/.test(row.slice(1,-1))?'':row.slice(1,-1).replace(/^[─━]|[─━]$/g,'').trim())
  for(let j=i-1;j>=Math.max(0,i-20);j--){
   const t=lines[j].trim()
   if(box?boxTop.test(t):rule.test(t)||piTop.test(t)){
    if(!box&&j===i-1)break
    const busy=busyRow.test(t)
    const content=parts(draft.reverse())
    if(!box&&content.length)content[0]=content[0].replace(/^[❯>](?:\s|$)/,'').trim()
    return {start:j,draft:content,empty:!busy&&!content.some(Boolean),busy,omp:box}
   }
   draft.push(box?inner(lines[j]):t)
  }
 }
 return null
}
export function piFooter(lines){
 return lines.filter(l=>l.trim()).slice(-10).some(l=>context.test(l))&&piComposer(lines,'pi')
}
export function framedTool(lines){
 if(openComposer(lines))return 'opencode'
 const frame=piComposer(lines,'omp')
 if(frame?.omp)return 'omp'
 return frame&&piFooter(lines)?'pi':''
}

// Pi paints user prompts as padded, full-width cards. Prefer OSC 133 marks
// where available; older builds only set a background on the whole card.
export function markPiRows(lines,styles,key){
 const stop=piComposer(lines,key)?.start??lines.length
 let knownColor
 for(let i=0;i<stop;i++)if(styles[i]?.user&&styles[i]?.color)knownColor=styles[i].color
 for(let i=0;i<stop;){
  const {color,user}=styles[i]||{}
  if(!color&&!user){i++;continue}
  let j=i+1
  while(j<stop&&(color?styles[j]?.color===color:styles[j]?.user&&!styles[j]?.color))j++
  const zone=styles.slice(i,j).some(s=>s?.user)
  const padded=j-i>=3&&!lines[i].trim()&&!lines[j-1].trim()
  if(zone||padded&&(!knownColor||knownColor===color)){
   let first=true
   for(let n=i;n<j;n++){
    const t=lines[n].trim()
    if(!t)continue
    lines[n]=(first?'❯ ':'  ')+t
    first=false
   }
  }
  i=j
 }
 return lines
}

// Use only the rendered input box on Enter. Don't reconstruct input from
// keystrokes, which may contain edits or belong to a shell/password prompt.
export function terminalDraft(lines,key,expected){
 const frame=key==='opencode'?openComposer(lines):piComposer(lines,key)
 if(!frame||frame.busy)return null
 if(frame.empty)return ''
 const chunks=frame.draft.filter(Boolean)
 if(!chunks.length)return null
 // Line wrapping may split a word or consume a space. Match only at
 // actual visual boundaries. Never ignore differences inside a line.
 if(expected&&chunks.length>1){
  let rest=expected
  for(const chunk of chunks){
   if(!rest.startsWith(chunk))return null
   rest=rest.slice(chunk.length).trimStart()
  }
  if(!rest)return expected
 }
 return chunks.join(' ')
}
export function piDraft(lines,key){return terminalDraft(lines,key)||''}
const compact=s=>s.normalize('NFC').replace(/[\s\u200b-\u200d]/g,'')
function matchPrompt(lines,start,known){
 if(!known.length)return null
 let shown=''
 for(let i=start;i<Math.min(start+18,lines.length);i++){
  const part=lines[i].trim()
  if(!part)break
  shown+=compact(i===start?part.replace(/^[❯›]\s*/,''):part)
  if(!shown)break
  const exact=known.find(q=>q.id===shown)
  if(exact)return {end:i,text:exact.text}
  if(!known.some(q=>q.id.startsWith(shown)))break
 }
 return null
}

const userLabel=/^(?:(?:you|user|사용자|나)\s*[:：]\s*|[❯›»〉]\s*)/i
const aiLabel=/^(?:(?:assistant|ai|opencode|pi|oh[ -]?my[ -]?pi|omp|답변)\s*[:：]\s*|[●⏺]\s+)/i
const banner=/^(?:oh[ -]?my[ -]?pi|π|pi|omp|opencode)(?:\s+v?\d[\w.-]*)?$/i
export function terminalMessages(lines,key,sent,skip){
 const open=key==='opencode'
 const frame=open?openComposer(lines):piComposer(lines,key)
 const body=lines.slice(0,frame?.start??lines.length)
 const rows=[]
 let fenced=false,answer=false,space=false
 const known=new Set(sent.map(l=>l.trim().normalize('NFC')))
 const hints=[...known].map(text=>({text,id:compact(text)}))
 const push=(me,text)=>{
  if(!text)return
  rows.push({me,text});answer=!me;space=false
 }
 const reply=text=>{
  if(!text.trim())return
  if(!rows.length||rows.at(-1).me)push(false,text)
  else rows.at(-1).text+='\n'+text
  answer=true;space=false
 }
 for(let i=0;i<body.length;i++){
  const raw=body[i],text=raw.trim()
  if(!text){space=true;continue}
  if(!fenced&&(userLabel.test(text)||!rows.length||space||!answer)){
   const hit=matchPrompt(body,i,hints)
   if(hit&&(!rows.at(-1)?.me||userLabel.test(text))){
    push(true,hit.text);i=hit.end;continue
   }
  }
  if(fenced||text.startsWith('```')){
   reply(raw.replace(/^ {1,5}/,''))
   if(text.startsWith('```'))fenced=!fenced
   continue
  }
  if(open&&stamp.test(text)){answer=false;space=true;continue}
  if(open&&rail.test(raw)){
   const indent=raw.match(rail)[1].length
   let j=i+1
   while(j<body.length&&body[j].match(rail)?.[1].length===indent)j++
   const block=body.slice(i,j),content=block.map(inner).filter(Boolean)
   const value=content.join('\n')
   const id=compact(value),original=hints.find(q=>q.id===id)?.text
   const padded=!inner(block[0])&&!inner(block.at(-1))
   const labelled=aiLabel.test(content[0]||'')
   // A rail in a quote, code example, or bordered assistant result does
   // not by itself start a second user turn.
   let after=j
   while(after<body.length&&!body[after].trim())after++
   const signedReply=rows.at(-1)?.me&&stamp.test(body[after]?.trim()||'')
   const user=!!original||userLabel.test(value)||
    !labelled&&!signedReply&&indent<=3&&(padded||!answer&&(!rows.length||space))
   if(value&&user)push(true,original||value.replace(userLabel,'').replace(/^>\s+/,''))
   else if(value)for(const l of content)reply(labelled?l.replace(aiLabel,''):l)
   i=j-1
   continue
  }
  if(skip(text)||banner.test(text)||foot.test(text)||shortcuts.test(text))continue
  if(userLabel.test(text)||/^>\s+/.test(text)&&(known.has(text.slice(1).trim())||!answer&&!rows.length)){
   push(true,text.replace(userLabel,'').replace(/^>\s+/,''))
  }else if(aiLabel.test(text)){
   reply(text.replace(aiLabel,''))
  }else if(known.has(text.normalize('NFC'))&&(!rows.length||!rows.at(-1).me&&space)){
   push(true,text)
  }else if(!open&&rows.at(-1)?.me&&!space&&/^  /.test(raw)&&!known.has(rows.at(-1).text)){
   rows.at(-1).text+='\n'+text
  }else reply(raw.replace(open?/^ {1,5}/:/^ /,''))
 }
 return rows
}
