// OpenCode themes can put both speakers inside identical vertical borders.
// Classify whole cards, never individual words such as "model" in a reply.
const sides=/^\s*[|┃│║▌▎▏▋][^|┃│║▌▎▏▋\n]*[|┃│║▌▎▏▋]\s*$/u
const top=/^[┌┏╭╔+][─━═-]{3,}[┐┓╮╗+]$/
const edge=/^(?:[┌┏╭╔├┣╠└┗╰╚+][─━═-]{3,}[┐┓╮╗┤┫╣┘┛╯╝+]|[─━═]{4,})$/
const split=/^(?:[└┗╰╚+][─━═-]{3,}[┘┛╯╝+]|[╹╵][▀▄]+)$/
const token=/^(?:(?:input|output|total|prompt|cached|입력|출력|전체)\s*)?(?:(?:tokens?(?: usage)?|토큰(?: 사용량)?|context|컨텍스트)\s*[:：=]?\s*[\d,.]+[km]?(?:\s*\/\s*[\d,.]+[km]?)?%?|[\d,.]+[km]?\s*(?:tokens?|토큰|% (?:used|context))|[\d,.]+[km]\s*\([\d.]+%\)|[↑↓]\s*[\d,.]+[km]?|\$[\d,.]+(?: spent)?)(?:\s*\([\d.]+%\))?$/i
const model=/^(?:model|모델|provider|에이전트|agent)\s*[:：=]\s*[\w가-힣.()/:@+-]+(?: [\w가-힣.()/:@+-]+){0,5}$/i
const agent=/^(?:build|plan)(?:\s*[·•⋅]\s*|\s{2,})\S/i
const role=/^(you|user|사용자|나|내 대화|assistant|ai|opencode|답변)\s*[:：]\s*/i
const person=/^(you|user|사용자|나|내 대화)$/i
export const openSide=/^(\s*)[|┃│║▌▎▏▋]/
export const openInner=l=>l.replace(openSide,'').replace(/\s*[|┃│║▌▎▏▋]\s*$/,'').trim()
export const closedCard=l=>sides.test(l)
export const openTop=l=>top.test(l.trim())
export const openBottom=l=>split.test(l.trim())
export const openEdge=l=>edge.test(l.trim())

export function openStatus(line){
 const t=openInner(line.trim())
 if(!t)return false
 if(/^▣\s+\S/.test(t)||agent.test(t))return true
 const fields=t.split(/\s*[·•⋅|│┃]\s*|\s{2,}/).filter(Boolean)
 return fields.length>0&&fields.every(s=>token.test(s)||model.test(s)||/^\d+(?:\.\d+)?(?:ms|s|초)$/.test(s))
}

// A compact OpenCode transcript can end in "▣ Build" without a
// model separator. This passive marker must never authorize a write.
export function openTranscriptEnd(lines){
 const end=lines.findLastIndex((l,i)=>{
  if(/^\s*▣\s+(?:(?:build|plan)(?:\s|$)|\S.+[·•⋅])/i.test(l))return true
  return /^\s*▣\s+\S/.test(l)&&/^\s*[·•⋅]\s*\S.+[·•⋅]\s*\d+(?:\.\d+)?(?:ms|s|초)\s*$/.test(lines[i+1]||'')
 })
 if(end<0)return -1
 return lines.slice(0,end).some(l=>openSide.test(l)&&openInner(l)&&!openStatus(l))?end:-1
}
export function hasOpenHistory(lines){
 // A passive transcript never authorizes a write.
 let cards=0,status=0,labels=0
 for(const l of lines){
  if(openStatus(l)){status++;continue}
  if(closedCard(l)&&openInner(l)){
   cards++
   if(role.test(openInner(l)))labels++
  }
 }
 return cards>=2&&(status>0||labels>=2)
}

// Identify adjacent boxed messages, including compact cards without padding.
// Return the row ranges so the existing transcript merger can keep its
// redraw, typed-question and in-flight send handling.
export function openCards(body,known,menu){
 const blocks=[]
 let block,fenced=false
 for(let i=0;i<body.length;i++){
  const l=body[i],value=openInner(l)
  // A Markdown table or diagram has additional verticals inside each row.
  if(l.trim().startsWith('```'))fenced=!fenced
  if(!closedCard(l)||fenced||!value||openStatus(l)&&!known.has(value.replace(/\s/g,'').normalize('NFC'))){
   block=null;continue
  }
  const label=value.match(role)
  if(!block||label){
   block={first:i,last:i,parts:[],me:label?person.test(label[1]):undefined}
   blocks.push(block)
  }
  block.parts.push(label?value.slice(label[0].length):value)
  block.last=i
 }
 const cards=new Map()
 let next=true,question
 for(const b of blocks){
  const text=b.parts.join('\n').trim()
  if(!text||menu(b.parts))continue
  const original=known.get(text.replace(/\s/g,'').normalize('NFC'))
  const me=b.me??(original?true:next)
  if(blocks.length<2&&!original&&b.me===undefined)continue
  const card={last:b.last,me,text:original||text}
  // Unboxed rows between two identified speakers are the TUI's status area.
  if(me)question=card
  else if(question){question.last=b.first-1;question=null}
  cards.set(b.first,card)
  next=!me
 }
 return cards
}
