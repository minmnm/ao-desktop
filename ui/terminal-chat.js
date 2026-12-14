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
const foot=/^(?:[╹╵└╰┗╚][▀▄━─═\s]*[┘╯╝]?|[▀▄]{3,})$/
const shortcuts=/\b(?:tab\s+agents?|ctrl\+p\s+commands?|ctrl\+t\s+variants?)\b/i
const stamp=/^▣\s*/
const hint=/^(?:Ask anything|무엇이든 물어보세요)(?:…|\.\.\.).*$/i
const busyRow=/\besc\s+(?:to\s+)?(?:interrupt|cancel|stop)|\b(?:working|thinking|generating)\b|[⠁-⣿]/i
const clean=s=>s.replace(/[\u200b\ufeff]/g,'').trim().normalize('NFC')
const parts=rows=>rows.map(clean).filter(Boolean)
export const panelTool=key=>key==='opencode'||isPi(key)
const bottom=lines=>lines.findLastIndex(l=>l.trim())
export function openComposer(lines){
 const end=bottom(lines)
 for(let i=end;i>=Math.max(0,end-16);i--){
  const label=inner(lines[i])
  if(!rail.test(lines[i])||!label)continue
  const tail=lines.slice(i+1,end+1).map(l=>l.trim()).filter(Boolean)
  if(!tail.slice(0,3).some(l=>foot.test(l)||shortcuts.test(l)))continue
  if(tail.some(l=>rail.test(l)||stamp.test(l)))continue
  if(end-i>8&&!tail.some(l=>shortcuts.test(l)))continue
  let start=i
  while(start&&rail.test(lines[start-1]))start--
  if(start===i)continue
  // Custom agents replace Build / Plan. Require the other OpenCode chrome.
  if(!mode.test(label)&&!(tail.some(l=>shortcuts.test(l))&&tail.some(l=>foot.test(l))&&/^[\w가-힣@-]+(?: \([^)]{1,48}\))?(?:  +| [·•] )\S/.test(label)))continue
  // Some themes use an empty spacer between the draft and the mode.
  // Unknown or non-empty content is a draft, not permission to overwrite it.
  const draft=parts(lines.slice(start,i).map(inner))
  const busy=tail.some(l=>/\[retrying in |\besc\s+(?:to\s+)?(?:interrupt|cancel|stop)/i.test(l))||
   /esc(?:to)?(?:interrupt|cancel|stop)/i.test(tail.join('').replace(/\s/g,''))
  return {start,end:i,draft,busy,empty:!busy&&(!draft.length||draft.length===1&&hint.test(draft[0]))}
 }
 return null
}
const rule=/^(?:[─━]\s*){4,}$/
const context=/(\d+(?:\.\d+)?%|\?)\s*\/\s*\d+(?:\.\d+)?[km](?![a-z])/i
// OMP's band looks similar to a two-line shell prompt. Require actual
// status information as well as the curved input gutter.
const statusBand=l=>/(?:\b(?:tokens?|ctx|context|thinking|model|high|medium|low)\b|⌥|π|[↑↓]\d|\d+%|\$\d)/i.test(l)&&/(?:[\ue000-\uf8ff◖◗]|[·│┃|]|[↑↓]\d)/.test(l)
const gutter=/^[╰└][─━](?:\s|$)/
function ompBand(lines,end){
 for(let i=end;i>=Math.max(1,end-6);i--){
  if(!gutter.test(lines[i].trim()))continue
  const above=lines[i-1].trim()
  if(boxTop.test(above)||boxEnd.test(lines[i].trim())||!statusBand(above))continue
  const tail=lines.slice(i+1,end+1).filter(l=>l.trim()&&!statusBand(l))
  const first=lines[i].trim().slice(2).trim().replace(/^[❯›](?:\s|$)/,'').trim()
  if(tail.length&&(!first||tail.some(l=>!/^ {3}/.test(l))))continue
  const draft=parts([first,...tail])
  const busy=/esc\s+(?:to\s+)?(?:interrupt|cancel|stop)|[⠁-⣿]/i.test(above)
  return {start:i-1,end:i+tail.length,draft,busy,empty:!busy&&!draft.length,omp:true}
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
   const chip=key==='omp'&&!box&&/^[─━]{2,}.+[─━]$/.test(t)&&statusBand(t)&&/^❯(?:\s|$)/.test(lines[j+1].trim())
   if(box?boxTop.test(t):chip||rule.test(t)||piTop.test(t)){
    if(!box&&j===i-1)break
    // Model settings like “thinking high” are not an activity indicator.
    const busy=box||chip?/esc\s+(?:to\s+)?(?:interrupt|cancel|stop)|[⠁-⣿]|(?:working|generating|thinking)[.…]/i.test(t):busyRow.test(t)
    const content=parts(draft.reverse())
    if(!box&&content.length)content[0]=content[0].replace(/^[❯>](?:\s|$)/,'').trim()
    return {start:j,end:i,draft:content,empty:!busy&&!content.some(Boolean),busy,omp:box||chip}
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

// Measure the editor on the xterm grid, before converting cells to text.
// A real pane ends at the same column across several rows. A single pipe
// in a table or a single border inside an answer must not crop an editor.
export function paneBounds(term,key,manual){
 const buf=term.buffer.active,width=term.cols
 const all={left:0,right:0}
 if(key!=='terminal'&&!panelTool(key))return all
 if(manual&&[manual.left,manual.right].every(x=>Number.isInteger(x)&&x>=0)&&manual.left+manual.right<=width-12)return manual
 let bottom=term.rows
 while(bottom&&!buf.getLine(buf.baseY+bottom-1)?.translateToString(true).trim())bottom--
 const start=Math.max(0,bottom-36)
 const rows=Array.from({length:bottom-start},(_,i)=>buf.getLine(buf.baseY+start+i))
 const raw=rows.map(l=>l?.translateToString(true)||'')
 const view=(a,b)=>rows.map(l=>l?.isWrapped&&b<width?'':l?.translateToString(true,a,b)||'')
 const col=(y,x)=>rows[y]?.getCell(x)?.getChars()||''
 const vertical=c=>/[│┃║▌▎▏▋┊┆┇┋╎╏]/.test(c)
 // Validate the editor inside the candidate columns. Only expose the
 // horizontal region, never crop away later rows such as a returned shell.
 const valid=(a,b)=>{
  const lines=view(a,b).filter((_,i)=>b===width||!rows[i]?.isWrapped)
  const open=openComposer(lines)
  if(open)return true
  const omp=piComposer(lines,'omp')
  return !!omp&&(omp.omp||isPi(key)||!!piFooter(lines))
 }
 const bounds=(a,b)=>({left:a,right:width-b})
 for(let i=rows.length-1;i>=1;i--){
  const t=raw[i]
  // Actual terminal columns may be different from string indices.
  if(/[╹╵][▀▄]{4,}/.test(t)){
   for(let x=0;x<width-4;x++){
    if(!/[╹╵]/.test(col(i,x)))continue
    let end=x+1
    while(end<width&&/[▀▄]/.test(col(i,end)))end++
    const left=x<=4?0:x
    if(end-x>=6&&openComposer(view(left,end))?.end===i-1)return bounds(left,end)
   }
  }
  if(/^[ ]*[╰└┗][─━].*[╯┘┛]/.test(t)){
   for(let x=12;x<width;x++){
    if(!/[╯┘┛]/.test(col(i,x)))continue
    const f=piComposer(view(0,x+1),'omp')
    if(f?.omp&&f.end===i&&/[╮┐┓]/.test(col(f.start,x)))return bounds(0,x+1)
   }
  }
  const bar=t.match(/^ *[─━]{10,}(?= *[│┃║┊┆])/u)?.[0].length
  if(bar&&bar<width-4){
   const lines=view(0,bar),frame=piComposer(lines,'pi')
   if(frame?.end===i&&rule.test(lines[frame.start].trim())&&lines[frame.start].length===bar&&
      (isPi(key)||piFooter(lines)))return bounds(0,bar)
  }
 }
 // No bottom bar (transparent themes). Look for a shared divider at
 // the editor/side-panel boundary, then match the complete editor.
 const separators=new Map()
 for(let y=rows.length-1;y>=Math.max(0,rows.length-18);y--){
  if(!vertical(raw[y]))continue
  for(let x=0;x<width-4;x++){
   if(!vertical(col(y,x)))continue
   separators.set(x,(separators.get(x)||0)+1)
  }
 }
 const edges=[...separators].filter(([,n])=>n>=2).sort((a,b)=>b[1]-a[1]).slice(0,8)
 for(const [x] of edges){
  if(x>=12&&valid(0,x))return bounds(0,x)
  if(x>=6&&width-x>=18&&valid(x+1,width))return bounds(x+1,width)
 }
 return all
}

// A keyboard legend can contain "esc to interrupt" even when idle.
// Match only multi-shortcut UI rows. Actual stop/approval notices stay visible.
export const keyLegend=l=>/^(?:ctrl\+[a-z]|shift\+tab|tab\s+(?:agents|complete)|\/help\b)/i.test(l.trim())&&
 /(?:\s{2,}|[·│┃|])\s*(?:ctrl\+[a-z]|shift\+tab|esc\b|tab\b|\/help\b)/i.test(l)
const navigation=/^(?:[❯›»>]\s*)?(?:new session|new chat|resume session|recent sessions|start a new session|switch session|select (?:model|agent)|새 세션|새 대화|세션 선택|최근 세션|모델 선택)(?:\s{2,}.*|\s+[·│┃|].*)?$/i
const greeting=/^(?:welcome (?:back|to (?:pi|oh my pi|omp|opencode))\b|(?:pi|oh my pi|omp|opencode)\s+v?\d+\.\d+|(?:what['’]s new|getting started|keyboard shortcuts)\s*$|(?:tips?|도움말)\s*[:：]\s*(?:press|use|type|ctrl|tab|\/))/i
const tabs=/^[│┃╭┌└╰ ]*[\[▸●○◉◆◇]?\s*(?:home|chat|sessions?|agents?|history|tools?|files?|settings|탭|대화|세션|에이전트|설정)\]?(?:\s*[│┃·|]| {2,})/i
const decoration=l=>navigation.test(l)||greeting.test(l)||tabs.test(l)||keyLegend(l)||shortcuts.test(l)||hint.test(l)
const menuCard=content=>content.some(l=>decoration(l.replace(/^[❯›»>]\s*/,''))||/^[\s█▀▄▟▙▛▜▓░▒]{4,}$/.test(l))
const promptRows=Symbol('user prompt rows')

// Pi paints user prompts as padded, full-width cards. Prefer OSC 133 marks
// where available; older builds only set a background on the whole card.
export function markPiRows(lines,styles,key){
 const stop=piComposer(lines,key)?.start??lines.length
 const marked=new Set()
 let knownColor
 for(let i=0;i<stop;i++)if(styles[i]?.user&&styles[i]?.color)knownColor=styles[i].color
 for(let i=0;i<stop;){
  const {color,user}=styles[i]||{}
  if(!color&&!user){i++;continue}
  let j=i+1
  while(j<stop&&(color?styles[j]?.color===color:styles[j]?.user&&!styles[j]?.color))j++
  const zone=styles.slice(i,j).some(s=>s?.user)
  const padded=j-i>=3&&!lines[i].trim()&&!lines[j-1].trim()
  if((zone||padded&&(!knownColor||knownColor===color))&&!menuCard(parts(lines.slice(i,j)))){
   let first=true
   for(let n=i;n<j;n++){
    const t=lines[n].trim()
    if(!t)continue
    if(first)marked.add(n)
    lines[n]=(first?'❯ ':'  ')+t
    first=false
   }
  }
  i=j
 }
 if(marked.size)Object.defineProperty(lines,promptRows,{value:marked,configurable:true})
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
 // A complete OpenCode answer has its own end marker. Reading that
 // history is independent from permission to type into a live editor.
 const completed=open&&!frame?lines.findLastIndex(l=>/^▣\s+\S.+[·•]/.test(l.trim())):-1
 if(!frame&&completed<0)return []
 const body=lines.slice(0,frame?.start??completed+1)
 const rows=[]
 let fenced=false,answer=false,space=false,anchored=false
 const known=new Set(sent.map(l=>l.trim().normalize('NFC')))
 const hints=[...known].map(text=>({text,id:compact(text)}))
 const push=(me,text)=>{
  if(!text)return
  if(me)anchored=true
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
  if(!fenced&&(userLabel.test(text)||!anchored||space||!answer)){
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
  if(!known.has(text)&&decoration(text)&&(!anchored||!greeting.test(text)))continue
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
   const ui=menuCard(content)
   if(!original&&ui){i=j-1;continue}
   const user=!!original||
    !labelled&&!signedReply&&indent<=3&&padded&&after<body.length&&(!answer||!stamp.test(body[after].trim()))
   if(value&&user)push(true,original||value.replace(userLabel,'').replace(/^>\s+/,''))
   else if(value)for(const l of content)reply(labelled?l.replace(aiLabel,''):l)
   i=j-1
   continue
  }
  if(skip(text)||banner.test(text)||foot.test(text)||shortcuts.test(text))continue
  if(open&&anchored&&!answer&&!rows.at(-1)?.me)continue
  // A chevron alone can be the selected tab, shortcut or menu item.
  const marked=lines[promptRows]?.has(i)
  const label=/^(?:you|user|사용자|나)\s*[:：]/i.test(text)&&
   body.slice(i+1,i+5).some(l=>aiLabel.test(l.trim()))
  if(marked||label||/^[❯›»〉>]/.test(text)&&known.has(text.slice(1).trim())){
   push(true,text.replace(userLabel,'').replace(/^>\s+/,''))
  }else if(!answer&&/^[❯›»〉>]/.test(text)){
   continue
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
