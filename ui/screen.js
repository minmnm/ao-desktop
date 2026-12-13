export const agents=['claude','opencode','cowork','codex']
export function detect(text){
 if(/\bk9s\b/i.test(text))return 'k9s'
 if(/\bclaude(?:\s+code)?\b/i.test(text))return 'claude'
 if(/\bopen\s?code\b/i.test(text))return 'opencode'
 if(/\bcodex\b|코덱스/i.test(text))return 'codex'
 if(/코워크|\bcowork\b/i.test(text))return 'cowork'
 return ''
}
// A token/context meter and a usage limit are different quantities.
export function limits(lines){
 const values={}
 let period='',until=-1
 lines.forEach((line,i)=>{
  if(/context|token|컨텍스트|토큰|cpu|mem|메모리|sonnet|opus/i.test(line)){until=-1;return}
  if(/current week|weekly|주간|이번 주|current session|session limit|세션|5h limit|5-hour limit|5시간(?: 사용)? 한도|주간 한도|일주일 한도|usage limit|사용 한도/i.test(line)){
   period=/week|주간|이번 주|일주일/i.test(line)?'주간':'세션'
   until=i+2
  }
  if(i>until)return
  const m=line.match(/(?:^|[^\d.])(\d{1,3}(?:\.\d+)?)\s*%/)
  if(!m||Number(m[1])>100)return
  const leftover=/remain|left|남음|남았|남은|잔여/i.test(line)
  const used=/used|consumed|사용(?! 한도)|소진/i.test(line)
  if(used===leftover)return
  values[period]=Math.round(leftover?Number(m[1]):100-Number(m[1]))
  until=-1
 })
 return values
}
const prompt=/^(?:(?:user|you|사용자|나|질문)\s*[:：]|[❯›»〉]\s*)\s*/i
const response=/^(?:(?:assistant|ai|claude(?: code)?|opencode|(?:openai )?codex|코덱스|코워크|답변)\s*[:：]|[●⏺•]\s+)\s*/i
const strip=line=>line.trim().replace(/^[│┃║]\s*/,'').replace(/\s*[│┃║]$/,'').trim()
const chrome=/^(?:[─━╭╰╮╯┌└┐┘┼│═┃\s]+|(?:Claude Code|OpenCode|코워크|(?:OpenAI )?Codex)(?:\s+\(?v[\d.]+\)?)?|(?:session limit|weekly limit|세션 한도|주간 한도).*%|(?:model|directory|context left)\s*:.*|(?:gpt-|o[134]-).*·.*|.*% context left.*|[?] for shortcuts.*|⏵⏵.*|[✻✳✢✶✽].*|(?:Build|Plan) · .*|.*esc to interrupt.*|.*shift\+tab to cycle.*)$/i
// Codex draws this shortcut below its input, sometimes next to a status row.
const agentHint=/^(?:[←→↔‹›«»<>❮❯➜◀▶↑↓⇤⇥⇧⇦⇨\s]+|(?:shift\+)?tab\s+)for agents?(?:\s+[·•|].*)?$/i
const sample=/^(?:implement \{feature\}|explain this codebase|find and fix a bug in @filename|write tests for @filename|use \/skills.*|try ".*"|ask (?:codex to do )?anything.*|summarize recent commits|review my changes|run \/review.*|improve documentation in @filename)$/i
const openMode=/^\s*┃\s*(?:Build|Plan)\s+[·•]/i
function openComposer(lines){
 const mode=lines.findLastIndex(l=>openMode.test(l))
 if(mode<0)return -1
 if(!lines[mode+1]?.trim().startsWith('╹')&&!lines.slice(mode+1).some(l=>/tab agents|ctrl\+p commands/i.test(l)))return -1
 let start=mode
 while(start>0&&/^\s*┃/.test(lines[start-1]))start--
 return start
}
// OpenCode frames the user prompt and composer with vertical bars. Replies
// are plain indented text. Parse the frame before stripping whitespace.
function openMessages(lines,start){
 const rows=[]
 let block=false
 for(const raw of lines.slice(0,start)){
  const text=strip(raw)
  if(!raw.trim()||/^▣\s|^[╹▀▄█\s]+$/.test(text)||spinner.test(text)||progress.test(text))continue
  if(/^\s*┃/.test(raw)){
   if(!text)continue
   if(block)rows.at(-1).text+='\n'+text
   else rows.push({me:true,text})
   block=true
  }else{
   block=false
   const last=rows.at(-1)
   if(last&&!last.me)last.text+='\n'+raw.replace(/^ {1,5}/,'').trimEnd()
   else rows.push({me:false,text:raw.replace(/^ {1,5}/,'').trimEnd()})
  }
 }
 return rows
}
export function detectScreen(lines){
 if(openComposer(lines)>=0)return 'opencode'
 for(const raw of [...lines].reverse()){
  const l=strip(raw)
  const cmd=l.match(/(?:[$%#>]\s+|^)(?:\S*[/\\])?(claude|opencode|codex|k9s|cowork)(?:\.exe|\.cmd)?(?:\s+[-/].*|\s+(?:resume|--continue).*|\s*)$/i)
  if(cmd)return detect(cmd[1])
  const start=l.match(/^[╭✻✳* ]*(?:>_\s*)?(?:Welcome to )?(Claude Code|OpenCode|(?:OpenAI\s+)?Codex|코덱스|코워크|K9s)(?:\s|$|:)/i)
  if(start)return detect(start[1])
  if(/^›/.test(l)&&lines.some(v=>/\bgpt-\S+|context left|codex/i.test(v)))return 'codex'
 }
 return ''
}
const progress=/^(?:[✢✳✻✽✶✷✴✹✼✦⏳◐◑◒◓·•⠁-⣿*]\s*)?(?:thinking|working|loading|reasoning|generating|running|streaming|analy[sz]ing|processing|connecting|compacting|waiting for (?:model|response)|생각\s*중|작업\s*중|진행\s*중|로딩\s*중|분석\s*중|답변\s*중|불러오는 중)(?:$|[.…\s(·:])/i
const spinner=/^(?:[✢✳✻✽✶✷✴✹✼✦]\s*[^.]{1,48}(?:…|\.\.\.))|(?:esc|ctrl\+c)\s+(?:to\s+)?(?:interrupt|cancel|stop)/i
const done=/^(?:[✓✔]\s*)?(?:task completed|작업 완료|done|worked for .+|[✻✶✳] .+ for \d+.*)[.! ]*$/i
const shell=/^(?:.{1,240}[\s@:/~\\][^ ]*(?<!\d)[$%#]|(?:PS )?[a-z]:\\.*>|[$%#])\s*$/i
const approval=/(?:\bapprove\b|allow this|would you like to (?:run|proceed|allow)|proceed\?|승인하시|허용하시|password:|비밀번호:|yes, (?:proceed|allow)|requires approval|permission required)/i
const launch=/^[❯›»〉>](?:\s|$)/
// The Codex history overlay shows an old viewport, including a pinned prompt.
// Neither this viewport nor its navigation hints belong to a new answer.
export const reviewing=lines=>lines.filter(l=>l.trim()).slice(-10).some(l=>/^\s*(?:new activity\s*·.*(?:back to bottom|enter\/esc latest)|.*back to bottom\s*·\s*esc)\s*(?:·.*)?$/i.test(l))
export function activity(lines){
 const bottom=lines.map(strip).filter(Boolean).slice(-14)
 const last=bottom.at(-1)||''
 if(shell.test(last))return 'shell'
 const end=bottom.slice(-7)
 if(end.some(l=>approval.test(l)))return 'confirm'
 for(const l of bottom.slice().reverse()){
  if(launch.test(l)&&l.slice(1).trim()&&!sample.test(l.slice(1).trim())&&!agentHint.test(l))break
  if(done.test(l))return 'done'
  if(progress.test(l)||spinner.test(l))return /loading|connecting|로딩|불러오는|compacting/i.test(l)?'loading':/working|running|진행|작업/i.test(l)?'working':'thinking'
  if(response.test(l))break
 }
 return 'idle'
}
export function canSend(lines,key,foreground=false){
 if(!agents.includes(key))return false
 if(key==='codex'&&reviewing(lines))return false
 if(!['idle','done'].includes(activity(lines)))return false
 const bottom=lines.map(strip).filter(Boolean).slice(-12)
 const idx=bottom.findLastIndex(l=>launch.test(l)&&!agentHint.test(l))
 if(key==='opencode'){
  const start=openComposer(lines)
  if(start>=0){
   const end=lines.findLastIndex(l=>openMode.test(l))
   return lines.slice(start,end).every(l=>!strip(l)||sample.test(strip(l)))
  }
 }
 if(key==='opencode'&&lines.slice(-10).some(l=>/^\s*┃/.test(l))&&bottom.some(l=>/\b(?:build|plan|agent|tab agents)\b/i.test(l)))return true
 if(idx<0)return foreground
 const value=bottom[idx].slice(1).trim()
 if(!value||sample.test(value))return true
 return foreground&&bottom.slice(idx+1).some(l=>response.test(l)||done.test(l))
}
export function messages(lines,sent=[],codex=false){
 const result=[]
 let last
 const recent=new Set(sent.map(v=>v.trim().normalize('NFC')))
 let block=false,fenced=false,separated=false
 for(let i=0;i<lines.length;i++){
  const raw=lines[i],text=strip(raw)
  if(!raw.trim())separated=true
  if(codex&&/^(?:New activity\s*·|Copied .* to host clipboard|.*\benter\/esc latest\s*·|.*\?\s+shortcuts$)/i.test(text))continue
  // Literal quotes, drawings and code belong to the reply, including lines
  // consisting entirely of box strokes. Only a known send may use plain >.
  const fence=/^\s*`{3}/.test(raw)
  const art=codex&&/^[━─]{2,}(?:\s+[━─]{2,})+$/.test(text)||/^[\s│║]*[┌┬┐└┘┼╪┤├┴]/.test(raw)||/^\s*[│║]/.test(raw)&&(!chrome.test(text)||/^[│║\s]+$/.test(raw))&&!/^>_/.test(text)
  if(fenced||fence||art||/^\s*>\s/.test(raw)&&!recent.has(text.slice(1).trim())){
   if(fence)fenced=!fenced
   if(last&&!last.me)last.text+='\n'+raw.trimEnd()
   else {last={me:false,text:raw.trimEnd()};result.push(last)}
   block=false
   continue
  }
  if(!text||agentHint.test(text)||/^⚠ \d+ warnings? · f2 to view$/i.test(text)||progress.test(text)||spinner.test(text)||done.test(text)||/^(?:[✓✔]\s*)?(?:task completed|작업 완료|waiting for input|입력 대기)[.! ]*$/i.test(text)||/^>_\s*OpenAI Codex/i.test(text)||chrome.test(text)){block=false;continue}
  const me=text.match(prompt)||text.match(/^>\s+/)
  const ai=codex&&/^\s+• /.test(raw)?null:text.match(response)
  const content=text.slice((me||ai||[''])[0].length)
  if(!content||me&&sample.test(content)&&!recent.has(content))continue
  const echoed=recent.has(text.normalize('NFC'))&&!me&&(!codex||last?.me||response.test(strip(lines[i+1]||''))||!lines.slice(i+1).some(l=>l.trim()&&!agentHint.test(strip(l))))
  const boxed=/^\s*┃/.test(raw)&&lines.slice(i+1,i+6).some(l=>/^\s*┃\s*(?:Build|Plan)\s+[·•]/i.test(l))
  if(boxed&&block&&!me){last.text+='\n'+text;continue}
  block=boxed
  if(me||echoed||boxed){last={me:true,text:echoed?text:content};separated=false}
  else if(ai){last={me:false,text:content};if(/^`{3}/.test(content))fenced=true}
  else if(codex&&last?.me&&(separated||recent.has(last.text.normalize('NFC'))||
    result.length===1&&!lines.slice(i).some(l=>response.test(strip(l))))){
   // A pinned question can be followed by indented rows from the middle
   // of a table, without the bullet that normally introduces a response.
   last={me:false,text:raw.trimEnd()}
  }
  else if(last&&(!last.me||/^\s{2,}/.test(raw))){
   last.text+='\n'+(last.me?text:raw.trimEnd());continue
  }else last={me:false,system:true,text:raw.trimEnd()}
  result.push(last)
 }
 return result
}

const fingerprint=t=>t.normalize('NFC').replace(/[\s\u200b-\u200d]+/g,'').replace(/^[❯›»〉>]+/,'')
function grouped(answers,from){
 const out=[]
 for(const m of answers){
  const prev=out.at(-1)
  if(prev&&!!prev.system===!!m.system){
   if(prev.text!==m.text)prev.text+='\n\n'+m.text
  }else out.push({...m,from})
 }
 return out
}
// Join a moving viewport at its common rows. A shorter replay must never
// replace a longer answer, and an unrelated frame is not an answer.
function mergeReply(turn,replies,anchored,live=false){
 if(!replies.length)return
 const old=turn.answers.at(-1)
 if(!old){turn.answers=replies;return}
 const next=replies.at(-1)
 if(anchored&&turn.from!=='codex'){
  if(turn.answers.length===replies.length&&old.text.startsWith(next.text))return
  turn.answers=replies
  return
 }
 const a=old.text,b=replies.map(m=>m.text).join('\n')
 if(!b||a.includes(b)||a.includes(b.trim()))return
 if(b.startsWith(a)){old.text=b;return}
 if(turn.from==='codex'){
  // Codex replaces unfinished Markdown with styled terminal rows. Match the
  // stable part of the viewport, not just the (often rewritten) last line.
  const key=l=>fingerprint(l).replace(/[*_~\x60]/g,'').replace(/^[•-]/,'')
  const tail=a.split('\n'),head=b.split('\n')
  const keys=head.map(key)
  const offset=Math.max(0,tail.length-512),prior=tail.slice(offset).map(key)
  // During the first repaint Codex can briefly show only an indented
  // fragment, then restore the left-aligned response above it.
  const restoredStart=/^\s{2}/.test(a)&&/^\S/.test(b)&&head.length>1
  if(live&&anchored&&prior.length===1&&prior[0]&&(restoredStart||keys.some(k=>k.startsWith(prior[0])))){
   old.text=b
   return
  }
  let best=-1,score=0
  for(let i=prior.length-1;i>=0;i--){
   if(!keys[0]||prior[i]!==keys[0])continue
   let n=1
   while(n<keys.length&&i+n<prior.length&&keys[n]===prior[i+n])n++
   if(n===keys.length&&i+n<prior.length)return
   if(n>score&&(n>=2||i===0&&!offset||i+n>=prior.length-2)){
    best=i+offset;score=n
   }
  }
  if(best!==-1&&(live||best+head.length>=tail.length||anchored==='full')){
   old.text=[...tail.slice(0,best),...head].join('\n')
   return
  }
  if(prior.at(-1)&&keys[0]?.startsWith(prior.at(-1))){
   old.text=[...tail.slice(0,-1),...head].join('\n')
   return
  }
  if(anchored==='full'&&b.length>a.length)turn.answers=replies
  else if(live&&anchored&&keys[0]&&keys.at(-1)&&!prior.includes(keys.at(-1))){
   // A full window was skipped. Keep following the current turn and mark
   // the gap, rather than freezing the transcript or fabricating text.
   old.text+='\n[… 중간 내용은 터미널에서 확인하세요 …]\n'+b
  }
  return
 }
 const tail=a.split('\n').filter(l=>l.trim()).slice(-512),head=b.split('\n').filter(l=>l.trim())
 for(let n=Math.min(head.length,tail.length);n>0;n--){
  let j=0
  while(j<n&&tail[tail.length-n+j].trim()===head[j].trim())j++
  if(j===n-1&&head[j].trim().startsWith(tail.at(-1).trim())){
   old.text=a.slice(0,a.lastIndexOf('\n')+1)+head.slice(j).join('\n')
   return
  }
  if(j!==n)continue
  if(n<head.length)old.text+='\n'+head.slice(n).join('\n')
  return
 }
}
// Each submit owns a single turn. Reconcile the echoed line and redraws
// against that turn, never append a second optimistic user bubble.
export function recordSend(s,text){
 const history=s.history??=[]
 s.sent=[...(s.sent||[]).slice(-39),text]
 const t={question:text,from:s.key,answers:[]}
 history.push(t)
 s.outgoing=t
 // A CLI may repaint the same prompt below its answer. Until the user types
 // in the raw terminal, only explicit sends can create another user turn.
 s.chatTurn=t
 s.rawSubmit=false
 s.beforeSend=s.last||''
 if(history.length>80)history.shift()
}
export function conversation(s,lines,recovered=false){
 const history=s.history??=[]
 const transcript=()=>history.flatMap(t=>[{me:true,text:t.question},...t.answers])
 const codex=s.key==='codex'
 if(codex&&reviewing(lines))return transcript()
 const live=codex&&(s.codexState==='working'||s.codexFinished)
 const start=s.key==='opencode'?openComposer(lines):-1
 const known=codex?[...(s.sent||[]),...history.filter(t=>t.from===s.key).map(t=>t.question)]:s.sent||[]
 const parsed=start>=0?openMessages(lines,start):messages(lines,known,codex)
 const turns=[]
 const target=s.outgoing||(s.chatTurn?.from===s.key&&s.chatTurn)
 const match=(a,b)=>fingerprint(a)===fingerprint(b)
 for(const m of parsed){
  if(m.me){
   if(target&&match(m.text,target.question))m.text=target.question
   const prev=turns.at(-1)
   if(prev&&!prev.answers.length&&match(prev.question,m.text))continue
   turns.push({question:m.text,answers:[]})
  }else if(turns.length)turns.at(-1).answers.push(m)
 }
 if(target){
  const question=fingerprint(target.question)
  const echoes=turns.filter(t=>{
   const shown=fingerprint(t.question)
   return shown===question||s.key==='codex'&&shown===question+question
  })
  const answered=echoes.findLast(t=>t.answers.length)
  if(answered&&lines.join('\n')!==s.beforeSend){
   const replies=grouped(answered.answers,target.from)
   // If a repeated question is still pending, the visible answer may belong
   // to the earlier turn. A first reply and its redraw can also arrive together.
   const previous=s.outgoing&&history.findLast(t=>t!==target&&match(t.question,target.question))
   const stale=previous&&previous.answers.some(m=>m.text.includes(replies.at(-1).text.trim()))
   if(!stale||echoes.length>1&&answered===echoes.at(-1)){
    mergeReply(target,replies,recovered?'full':true,live)
    s.outgoing=null
   }
  }else if(!turns.length&&parsed.length&&target.answers.length){
   const fragments=parsed.map(m=>({me:false,text:m.text}))
   mergeReply(target,grouped(fragments,target.from),false)
   s.outgoing=null
  }
 }else if(turns.length){
  // A Codex redraw can leave a second, unanswered copy at the input cursor,
  // including on first switching from the terminal into chat.
  if(s.key==='codex'&&turns.length>1&&!turns.at(-1).answers.length&&match(turns.at(-1).question,turns.at(-2).question))turns.pop()
  let n=Math.min(turns.length,history.length)
  while(n>0&&!turns.slice(0,n).every((t,i)=>{
   const prev=history[history.length-n+i]
   return prev.from===s.key&&match(t.question,prev.question)
  }))n--
  if(!n&&codex&&!s.rawSubmit&&history.at(-1)?.from===s.key){
   // Reflow or scrolling back into a previous turn must not import it again.
   const latest=turns.findLastIndex(t=>match(t.question,history.at(-1).question))
   if(latest>=0){turns.splice(0,latest);n=1}
   else if(turns.every(t=>history.some(h=>h.from===s.key&&match(h.question,t.question))))return transcript()
  }
  for(let i=0;i<n;i++){
   const old=history[history.length-n+i]
   if(turns[i].answers.length)mergeReply(old,grouped(turns[i].answers,old.from),true,live&&i===turns.length-1)
  }
  for(const t of turns.slice(n))history.push({...t,from:s.key,answers:grouped(t.answers,s.key)})
  if(turns.length>n)s.rawSubmit=false
 }else if(history.length&&parsed.length){
  const latest=history.at(-1)
  if(latest.from===s.key&&latest.answers.length)mergeReply(latest,grouped(parsed.map(m=>({me:false,text:m.text})),s.key),false)
 }
 if(history.length>80)history.splice(0,history.length-80)
 const rows=transcript()
 if(!rows.length)rows.push(...grouped(parsed,s.key))
 return rows
}
export function resources(lines){
 const metrics=[]
 for(const key of ['CPU','MEM','PODS']){
  const re=new RegExp('\\b'+key+'(?:ORY)?\\s*[:=]?\\s*\\[?\\s*(\\d+(?:\\.\\d+)?\\s*(?:%|/\\s*\\d+))','i')
  for(const line of lines){
   const m=line.match(re)
   if(m){metrics.push([key,m[1]]);break}
  }
 }
 return metrics
}
