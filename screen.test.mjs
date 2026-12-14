import assert from 'node:assert/strict'
import {limits,resources,messages,detect} from './ui/screen.js'
import {internalURL} from './ui/storage.js'
assert.equal(detect('Claude Code'),'claude')
assert.equal(detect('OpenCode'),'opencode')
assert.equal(detect('코워크'),'cowork')
assert.deepEqual(limits(['Current session','   17% used','Current week (all models)',' 88% used']),{세션:83,주간:12})
assert.deepEqual(limits(['세션 9% 사용','주간 100% 남음']),{세션:91,주간:100})
assert.deepEqual(limits(['Current session','Context 74% used','CPU 11% used','메모리 80%','Session limit: 120% used']),{})
assert.deepEqual(resources(['CPU: 33%  MEM: 7%','Pods 8 / 10']),[['CPU','33%'],['MEM','7%'],['PODS','8 / 10']])
assert.deepEqual(messages(['❯ 안녕','Claude: 답변','상세 내용']),[{me:true,text:'안녕'},{me:false,text:'답변\n상세 내용'}])
for(const addr of ['file:///tmp/a','https://external.example/','https://portal.internal.example','https://user@example.internal/','https://10.0.0.1.example/','https://192.168.1.5/?v=1'])assert.equal(internalURL(addr),'')
for(const addr of ['https://portal.internal/','http://10.0.1.1/','https://demo/'])assert.equal(internalURL(addr),addr)
console.log('Screen markers, quotas, resource rows and link validation OK')
import {detectScreen,conversation,canSend,recordSend,activity} from './ui/screen.js'
assert.equal(detectScreen(['│ >_ OpenAI Codex (v0.99.1) │','› 질문','gpt-5.4 · 99% context left']),'codex')
assert.equal(detectScreen(['user@host % codex --model test']),'codex')
assert.equal(detectScreen(['│ >_ OpenAI Codex (v1.23.0) │']),'codex')
assert.equal(detectScreen(['│ OpenAI Codex (v0.1) │']),'codex')
assert.equal(detect('코덱스'),'codex')
assert.equal(canSend(['› 기존 메시지','• 네','shell %'],'codex'),false)
assert.equal(canSend(['› 입력 중'],'codex'),false)
assert.equal(canSend(['› ','gpt-5.4 · 90% context left'],'codex'),true)
assert.equal(canSend(['›','esc to interrupt'],'codex'),false)
assert.equal(canSend(['❯'],'terminal'),false)
assert.equal(canSend(['❯'],'claude'),true)
assert.equal(canSend(['┃','┃ Build · local','tab agents'],'opencode'),true)
const chat={key:'codex'}
const lines=['› 첫 질문','• 첫 답변','› 두 번째','  질문입니다','• 두 번째 답변','› Explain this codebase']
for(let i=0;i<2;i++){
 const parsed=conversation(chat,lines)
 assert.deepEqual(parsed.map(m=>m.me),[true,false,true,false])
 assert.equal(parsed[2].text,'두 번째\n질문입니다')
 assert.equal(parsed[3].from,'codex')
}
chat.sent=['안녕']
recordSend(chat,'안녕')
assert.equal(conversation(chat,lines).at(-1).me,true)
const result=conversation(chat,[...lines,'안녕','Codex: 반가워요'])
assert.equal(result.filter(m=>m.text==='안녕').length,1)
assert.equal(result.at(-2).me,true)
assert.deepEqual(messages(['┃ 사용자가 입력한 내용','┃ Build · 모델','답변: 결과']).map(m=>m.me),[true,false])
assert.deepEqual(limits(['5h limit: 71% left','Weekly limit: 33% left']),{세션:71,주간:33})
console.log('Codex, role boundaries, repeated redraw and prompt checks OK')
assert.equal(activity(['✳ Pondering… (2s · esc to interrupt)','❯']),'thinking')
assert.equal(activity(['• Working (15s · esc to interrupt)','›']),'working')
assert.equal(activity(['Loading…']),'loading')
assert.equal(activity(['› ','Would you like to run this command?']),'confirm')
assert.equal(canSend(['Claude Code','모델: 사내'], 'claude',true),true)
assert.equal(canSend(['› 입력 중'], 'codex',true),false)
assert.equal(canSend(['shell %'], 'codex',true),false)
const live={key:'codex',last:'› 이전 질문\n• 이전 답변'}
conversation(live,live.last.split('\n'))
recordSend(live,'새로운 질문')
for(const rows of [
 ['› 이전 질문','• 이전 답변','› 새로운 질문'],
 ['› 이전 질문','• 이전 답변','› 새로운 질문','새로운 질문','• Working (esc to interrupt)'],
 ['› 새로운','  질문','• 결과 1','• 결과 2'],
 ['› 새로운 질문','• 결과 1','• 결과 2']
]){
 const transcript=conversation(live,rows)
 assert.equal(transcript.filter(m=>m.me&&m.text==='새로운 질문').length,1)
}
assert.equal(live.history.length,2)
assert.equal(live.history[1].answers.length,1)
assert.equal(live.history[1].answers[0].text,'결과 1\n\n결과 2')
console.log('Echo reconciliation, status and response grouping OK')
const replay={key:'codex'}
recordSend(replay,'진행해 줘')
for(const hint of ['< for agents','‹ for agents','← for agents','← → for agents','› for agents','< for agents · ? for shortcuts']){
 for(const extra of [[],['› 진행해 줘'],['진행해 줘'],['› 진행해 줘','• 끝났어요']]){
  const transcript=conversation(replay,['› 진행해 줘','• 끝났어요',...extra,hint])
  assert.deepEqual(transcript.map(m=>m.text),['진행해 줘','끝났어요'])
 }
}
recordSend(replay,'진행해 줘')
assert.deepEqual(conversation(replay,['› 진행해 줘','• 끝났어요','› 진행해 줘','• Working…']).map(m=>m.text),['진행해 줘','끝났어요','진행해 줘'])
assert.deepEqual(conversation(replay,['› 진행해 줘','• 끝났어요','› 진행해 줘','• 다음 답변','‹ for agents']).map(m=>m.text),['진행해 줘','끝났어요','진행해 줘','다음 답변'])
assert.deepEqual(messages(['› < for agents가 뭐야?','• < for agents는 안내예요.']).map(m=>m.text),['< for agents가 뭐야?','< for agents는 안내예요.'])
console.log('Codex redraws, shortcut hints and intentional repeats OK')

const fromTerminal={key:'codex'}
for(let i=0;i<2;i++){
 const rows=conversation(fromTerminal,['› 질문','• 답변','› 질문','< for agents'])
 assert.deepEqual(rows.map(m=>m.text),['질문','답변'])
}
const sameFrame={key:'codex'}
recordSend(sameFrame,'확인')
assert.deepEqual(conversation(sameFrame,['› 확인','• 한 번만','› 확인','← for agents']).map(m=>m.text),['확인','한 번만'])
assert.equal(canSend(['› Ask Codex to do anything','← for agents · ? for shortcuts'],'codex'),true)
const ocBox=['  ┃','  ┃  ','  ┃','  ┃  Build · demo Local','  ╹▀▀▀▀','/path  tab agents  ctrl+p commands']
assert.equal(detectScreen(ocBox),'opencode')
assert.equal(canSend(ocBox,'opencode'),true)
assert.equal(canSend(ocBox.map((l,i)=>i===1?'  ┃  미완성 입력':l),'opencode',true),false)
const ocState={key:'opencode'}
recordSend(ocState,'한글 질문')
const ocRows=conversation(ocState,['  ┃','  ┃  한글 질문','  ┃','','     응답 완료','     ▣  Build · demo · 756ms',...ocBox])
assert.deepEqual(ocRows,[{me:true,text:'한글 질문'},{me:false,text:'응답 완료',from:'opencode'}])
assert.deepEqual(limits(['5시간 한도: 30% 남음','주간 한도: 77% 사용']),{세션:30,주간:23})
import {formatExample} from './ui/example.js'
const q='표같은 거나 그림 보내볼래?'
for(const [key,lead,reply] of [['claude','❯ ','Claude: '],['codex','› ','• '],['opencode','  ┃  ','     ']]){
 const st={key}
 recordSend(st,q)
 const raw=(reply+formatExample).split('\n')
 if(key==='opencode')for(let i=1;i<raw.length;i++)raw[i]='     '+raw[i]
 raw.unshift(lead+q)
 for(let i=8;i<=raw.length+3;i+=3){
  const frame=raw.slice(Math.max(i-18,0),i)
  const rows=conversation(st,key==='opencode'?[...frame,...ocBox]:frame)
  assert.deepEqual(rows.filter(r=>r.me).map(m=>m.text),[q],key)
 }
 const answer=st.history[0].answers[0].text
 for(const fragment of ['EQP-01','월요일','( o.o )','> ^ <','└┬','│합격','인용문'])assert(answer.includes(fragment),key+' lost '+fragment+' in '+answer)
 assert.equal(answer.split('EQP-01').length,2)
}
assert.deepEqual(messages(['❯ 안녕','Claude: 내용','       > ^ <','> 인용문','❯ 다음']).map(m=>m.me),[true,false,true])
console.log('Scrolling table, ASCII cat, arrows and quoted text OK')

// Codex pins the question above a moving viewport, without a new reply bullet.
const pinned={key:'codex'}
const footer=['› Ask Codex to do anything','  GPT-5 medium · ~/demo · local']
const question='두 번째 항목'
conversation(pinned,['› 앞 질문','• 앞 답변','Worked for 10s',...footer])
recordSend(pinned,question)
assert.equal(conversation(pinned,['• 앞 답변','Worked for 10s',...footer]).length,3)
assert.equal(activity(['Worked for 10s','› '+question,'',...footer]),'idle')
const samples=Array.from({length:90},(_,i)=>'  '+(i+1)+'행  🟦 🟧 ⬜')
const frame=(index,len=12)=>['› '+question,...(index?[]:['• 결과']),...samples.slice(index,index+len),'• Working (esc to interrupt)',...footer]
for(let i=0;i<=78;i+=3){
 const rows=conversation(pinned,frame(i))
 assert.deepEqual(rows.filter(m=>m.me).map(m=>m.text),['앞 질문',question])
 assert.equal(rows.length,4)
 assert.equal(rows.at(-1).text,'결과\n'+samples.slice(0,i+12).join('\n'))
}
const frozen=JSON.stringify(pinned.history)
for(const f of [frame(4),frame(0),['› '+question,'  관계 없는 이전 화면','New activity · ↓ Back to bottom · esc',...footer],['› '+question,'  화면 변경',...footer]]){
 conversation(pinned,f)
 assert.equal(JSON.stringify(pinned.history),frozen)
}
pinned.chatTurn=null
conversation(pinned,['› 앞 질문','• 앞 답변',...footer])
assert.equal(JSON.stringify(pinned.history),frozen)
const rawPinned={key:'codex'}
for(const f of [['› 차트','','  월요일  🟦','  화요일  🟧'],['› 차트','  화요일  🟧','  수요일  ⬜']]){
 const rows=conversation(rawPinned,[...f,...footer])
 assert.deepEqual(rows.filter(m=>m.me).map(m=>m.text),['차트'])
}
assert.equal(rawPinned.history[0].answers[0].text,'  월요일  🟦\n  화요일  🟧\n  수요일  ⬜')
console.log('Pinned prompts, rolling rows, stale replies and history overlays OK')

// Real Codex redraw sequence: partial second row, restored first row,
// style changes, a table redrawn in place, then a scrolling list.
const stream={key:'codex',codexState:'working'}
recordSend(stream,'결과 보여줘')
const update=body=>conversation(stream,['› 결과 보여줘','',...body,'›','gpt-5 default · local','← for agents · esc to interrupt']).at(-1).text
update(['  예시'])
update(['• 집계 결과입니다.','  ## 1. 표'])
update(['• 집계 결과입니다.','  예시 **설'])
update(['• 집계 결과입니다.','  예시 설비 가동률','  ## 1. 표','  | 설비 | 가동률 |'])
const table=['   설비    가동률','  ━━━━━━  ━━━━━━━━','   A          80%','  ──────  ────────','   B          85%']
const items=Array.from({length:43},(_,i)=>'  • '+(i+1)+'번째 항목')
const full=['• 집계 결과입니다.','  예시 설비 가동률','  ## 1. 표',...table,...items,'  마지막 줄입니다.']
for(let i=12;i<=full.length;i++)update(full.slice(i-12,i))
assert.equal(stream.history[0].answers[0].text,full.join('\n').slice(2))
assert.equal(stream.history.length,1)
console.log('Codex partial redraw, formatted table and last line OK')

import {chatScreen} from './ui/screen.js'
const rule='────────────────────────'
const body=['❯ 지난주 수치','⏺ 답변에 쓴 사용량 50%','  Context: 42%']
const hud=['[Opus] | project | main','Context ███░░ 38% | 76k/200k','5h 45% · 7d 62%','⏵⏵ accept edits on (shift+tab to cycle)']
for(const foot of [hud,[...hud,...Array(14).fill('│ ▒░▒░▒░ │'),'❯ git main'],['컨텍스트 31% · 세션 25% 사용']]){
 const raw=[...body,rule,'❯',rule,...foot,'','']
 const lines=chatScreen(raw,'claude')
 assert.deepEqual(lines,[...body,rule,'❯'])
 assert.equal(canSend(lines,'claude'),true)
 assert.deepEqual(conversation({key:'claude'},lines).map(m=>m.text),['지난주 수치','답변에 쓴 사용량 50%\n  Context: 42%'])
 assert.equal(chatScreen(raw,'opencode'),raw)
}
assert.deepEqual(chatScreen([...body,'❯',...hud],'claude'),[...body,'❯'])
assert.equal(chatScreen(body,'claude'),body)
for(const rows of [
 [rule,'❯ 미완성 입력',rule,...hud],
 ['✳ Thinking… (esc to interrupt)',rule,'❯',rule,...hud],
 [rule,'❯',rule,...hud,'Would you like to proceed?'],
 [rule,'❯',rule,...hud,'C:\\work>']
])assert.equal(canSend(chatScreen(rows,'claude'),'claude',true),false)
for(const signal of ['Would you like to proceed?','✳ Thinking… (esc to interrupt)']){
 const view=chatScreen([...body,rule,'❯',rule,signal,...hud,...Array(12).fill('HUD')],'claude')
 assert.equal(canSend(view,'claude',true),false)
 assert(!view.join(' ').includes('HUD'))
}
console.log('Claude HUD, long footers, draft, shell and permission checks OK')

import {markPiRows} from './ui/terminal-chat.js'
const piEditor=['────────────────','','────────────────','~/demo','↑300 ↓110 8.5%/200k  model']
const ompEditor=['╭─ local model ─────╮','╰─                 ─╯']
for(const [label,expected] of [['π - work','pi'],['pi.exe','pi'],['Oh My Pi','omp'],['oh-my-pi','omp'],['OMP · work','omp'],['omp.cmd','omp'],['pip',''],['Raspberry Pi','']])assert.equal(detect(label),expected,label)
for(const [label,key] of [['C:\\demo>pi.cmd','pi'],['PS C:\\demo> omp','omp'],['$ oh-my-pi --resume','omp'],['π v0.7','pi'],['Oh My Pi','omp']])assert.equal(detectScreen([label]),key,label)
assert.equal(detectScreen(piEditor),'pi')
for(const [key,editor] of [['pi',piEditor],['omp',ompEditor]]){
 assert.equal(canSend(editor,key),true)
 assert.equal(canSend(['Would you like to proceed?',...editor],key,true),false)
 assert.equal(canSend(['⠋ Working…',...editor],key,true),false)
 assert.equal(canSend(['no input editor'],key,true),false)
 assert.equal(canSend([...editor,'C:\\work>'],key,true),false)
 assert.equal(canSend(editor.map((v,i)=>i!==1?v:key==='pi'?'미완성':'╰─ 미완성 ─╯'),key,true),false)
 const style=[{color:'bg'},{color:'bg'},{color:'bg'},{color:'bg'}]
 const rows=markPiRows(['',' 질문',' 둘째 줄','','',' 답변',...editor],style,key)
 assert.deepEqual(conversation({key},rows).map(r=>[r.me,r.text]),[[true,'질문\n둘째 줄'],[false,'답변']])
 const history={key}
 recordSend(history,'추가 질문')
 for(let i=0;i<2;i++)assert.deepEqual(conversation(history,[' 추가 질문','',' 응답',...editor]).map(r=>[r.me,r.text]),[[true,'추가 질문'],[false,'응답']])
}
assert.equal(canSend(['╭─ local ──╮','│          │','╰──────────╯'],'omp'),true)
assert.equal(canSend(['── Working ─────','','─────────────'],'pi'),false)
console.log('Pi and Oh My Pi roles, prompts, repeated redraws and send guards OK')
for(const left of ['┃','│','║','▌']){
 for(const status of ['Build · local','Plan • local','Plan  local','Build']){
  const frame=[left,left+'  ',left,left+' '+status,'╹▀▀▀▀','tab agents    ctrl+p commands']
  const output=[left,left+' 사용자 질문',left,'','    첫 답변','     ┃ 답변에 포함된 인용','  ▣  Build · demo','',
   left,left+' 다음 질문',left,'',left,left+' 두 번째 답변',left,'  ▣ Plan · demo',...frame]
  assert.equal(detectScreen(output),'opencode')
  assert.equal(canSend(output,'opencode'),true)
  const expected=[[true,'사용자 질문'],[false,'첫 답변\n답변에 포함된 인용'],[true,'다음 질문'],[false,'두 번째 답변']]
  const state={key:'opencode'}
  for(let i=0;i<2;i++)assert.deepEqual(conversation(state,output).map(m=>[m.me,m.text]),expected)
  assert.equal(canSend(frame.map((l,i)=>i===1?l+'초안':l),'opencode',true),false)
  assert.equal(canSend(['Permission required',...frame],'opencode',true),false)
 }
}
console.log('OpenCode border, mode, quoted replies, redraws and drafts OK')

import {piDraft} from './ui/terminal-chat.js'
for(const [key,box,typed] of [
 ['pi',piEditor,['────────',' 질문을',' 직접 입력','────────']],
 ['omp',ompEditor,['╭─ local ───╮','│ 질문을 │','╰─ 직접 입력 ─╯']]
]){
 const q=piDraft(typed,key)
 assert.equal(q,'질문을 직접 입력')
 const s={key,terminalQuestions:[q]}
 const frame=[' 질문을 직접',' 입력','',' 확인했어요',...box]
 for(let i=0;i<3;i++)assert.deepEqual(conversation(s,frame).map(m=>[m.me,m.text]),[[true,q],[false,'확인했어요']])
 recordSend(s,'또 물어볼게')
 const next=[...frame.slice(0,4),'',' 또 물어',' 볼게','',' 응답 완료',...box]
 assert.deepEqual(conversation(s,next).map(m=>m.text),[q,'확인했어요','또 물어볼게','응답 완료'])
}
console.log('Pi and OMP unstyled, wrapped and terminal-submitted questions OK')

const statsBand='컨텍스트 9% | 일꾼 1 | 진척 62%                      [-]'
const costBand='-'.repeat(60)+'>'+'-'.repeat(41)+'$120.00/$200(60%)[!] Opus:$0.16 in:2 cw:25.1 out:123'
for(const rows of [[statsBand,costBand],[statsBand,costBand.slice(0,39),costBand.slice(39,85),costBand.slice(85)],[statsBand,'────────────────','❯','────────────────','$120.00/$200(60%)[!]']]){
 const view=chatScreen([...body,...rows,'',''],'claude')
 assert(!/일꾼|진척|120\.00|out:123/.test(view.join(' ')))
 assert.equal(canSend(view,'claude'),true)
 assert.deepEqual(conversation({key:'claude'},view).map(m=>m.text),['지난주 수치','답변에 쓴 사용량 50%\n  Context: 42%'])
 assert.equal(canSend(chatScreen([...rows,'Would you like to proceed?'],'claude'),'claude',true),false)
 assert.equal(canSend(chatScreen([...rows,'C:\\demo>'],'claude'),'claude',true),false)
}
assert.equal(chatScreen(['⏺ '+statsBand,'```',costBand,'```'],'claude').length,4)
console.log('Claude inline prompt, Korean progress and wrapped cost band OK')

import {remoteEditor,sendRemote} from './ui/remote-chat.js'
const divider='-'.repeat(75)
const claudeBox=(draft='')=>[divider,'❯ '+draft,divider,...hud]
const normalizeClaude=(s,frame)=>conversation(s,chatScreen(frame,'claude')).map(m=>m.text)
const cs={key:'claude'}
const firstClaude=['❯ 첫 질문','⏺ 첫 답변',divider,'---------->-------------','----------','--'.repeat(22)]
const secondClaude=['❯ 다음 질문','⏺ 두 번째 답변','  첫 질문','  사용자: 인용문','  ❯ 예시']
const expectedC=['첫 질문','첫 답변','다음 질문','두 번째 답변\n  첫 질문\n  사용자: 인용문\n  ❯ 예시']
for(let i=0;i<4;i++)assert.deepEqual(normalizeClaude(cs,[...firstClaude,...secondClaude,...claudeBox()]),expectedC)
assert.deepEqual(normalizeClaude(cs,[...firstClaude,...claudeBox()]),expectedC)
assert.deepEqual(normalizeClaude(cs,[...firstClaude,...secondClaude,...claudeBox('다음 질문')]),expectedC)
assert.deepEqual(normalizeClaude({key:'claude'},['❯ 표','⏺ 예시','```',divider,'```',...claudeBox()]),['표','예시\n```\n'+divider+'\n```'])
assert.equal(remoteEditor(claudeBox(),'claude'),'')
assert.equal(remoteEditor([...firstClaude,statsBand,costBand],'claude'),'')
assert.equal(remoteEditor(claudeBox('확인해 줘'),'claude'),'확인해 줘')
assert.equal(remoteEditor(['❯'],'omp'),null)
for(const tail of [['me@host:~$'],['me@host:~$ example'],['Password:'],['Would you like to proceed?'],['✻ Working… (esc to interrupt)']]){
 assert.equal(remoteEditor([...claudeBox(),...tail],'claude'),null)
 assert.equal(remoteEditor([...piEditor,...tail],'pi'),null)
}
assert.equal(remoteEditor(['❯'],'claude'),null)
assert.equal(remoteEditor(piEditor,'pi'),'')
const remoteMock={slot:'term1',target:'@wsl:41',key:'claude',text:'질문',bracketed:true}
for(const scenario of ['ok','switch','draft','wrong','shell']){
 const writes=[]
 let active=true
 await sendRemote({...remoteMock,bridge:{RemoteInput:async(...args)=>{writes.push(args);if(scenario==='switch')active=false}},
  valid:()=>active,
  read:()=>scenario==='draft'?claudeBox('이미 입력'):!writes.length?claudeBox():scenario==='shell'?['host:~$ 질문']:claudeBox(scenario==='wrong'?'다른 글':'질문')})
  .then(()=>assert.equal(scenario,'ok'),()=>assert.notEqual(scenario,'ok'))
 assert.deepEqual(writes.map(w=>w[3]),scenario==='ok'?['질문','']:scenario==='draft'?[]:['질문'])
}
console.log('Claude redraws, history, dividers and WSL/SSH paste verification OK')

import {claudeBudget} from './ui/screen.js'
const money='------>----------------$154.62/$200(77%)[!] Opus:$0.16'
for(const footer of [[money],[money.split('(')[0]],[money.slice(0,31),money.slice(31)],[divider,'❯',divider,'$154.62/$200(77%)']]){
 assert.deepEqual(claudeBudget([statsBand,...footer]),{used:15462,limit:20000,remaining:4538,value:22.69})
}
for(const raw of [['❯ $154.62/$200(77%)'],['❯ 질문','⏺ '+money,...claudeBox()],['context 96%'],['❯','----','$11/$0(99%)']])assert.equal(claudeBudget(raw),null)
const band=[' local-model · high │ 27% │ ↑20 ↓4 ','╰─ ']
assert.equal(detectScreen(['π - demo',...band]),'omp')
const customOpen=['  ┃','  ┃  Ask anything… "hello"','  ┃','  ┃  Worker  local-model','  ╹▀▀▀▀','tab agents ctrl+p commands']
for(const [key,blank,filled] of [
 ['omp',band,[band[0],'╰─ 긴한글질문']],
 ['pi',piEditor,[piEditor[0],' 긴한',' 글질문',...piEditor.slice(2)]],
 ['opencode',customOpen,[customOpen[0],'  ┃  긴한','  ┃  글질문',...customOpen.slice(2)]]
]){
 assert.equal(detectScreen(blank),key)
 assert.equal(remoteEditor(blank,key),'')
 assert.equal(remoteEditor(filled,key,'긴한글질문'),'긴한글질문')
 assert.notEqual(remoteEditor(filled,key,'긴한글질문!'),'긴한글질문!')
 assert(!canSend(filled,key))
 for(const warning of ['guest@host:~$','Password:','Permission required','esc interrupt']){
  assert.equal(remoteEditor([...blank,warning],key),null,key+' '+warning)
 }
}
assert.equal(remoteEditor(['╰─ '],'omp'),null)
assert.equal(remoteEditor(['┃  Plan','tab agents'],'opencode'),null)
console.log('Claude budget, Pi wrapping, OMP status band, OpenCode custom agents OK')

const splashRows=['  ██████    ▟██▙','Home │ Sessions │ Settings','Welcome to Pi','❯ New session','ctrl+p commands  ·  esc to interrupt']
for(const [key,box] of [['pi',piEditor],['omp',band],['opencode',ocBox]]){
 const state={key}
 const intro=[...splashRows,...box]
 assert.deepEqual(conversation(state,intro),[],key+' no startup output')
 const welcomeCard=key==='opencode'?['┃','┃  Welcome to OpenCode','┃','  hello',...box]:
  markPiRows(['','  Welcome back!','','  hello',...box],Array(3).fill({color:'banner'}),key)
 assert.deepEqual(conversation(state,welcomeCard),[])
 assert.deepEqual(conversation(state,['User: demo','Select model','❯ choose an option',...box]),[])
 assert.equal(canSend(['Working… (esc to interrupt)  ·  ctrl+p commands',...box],key),false)
 assert.equal(canSend(['Permission required  ·  ctrl+p commands',...box],key),false)
 assert.equal(canSend(intro,key),true)
 assert.equal(remoteEditor(intro,key),'')
 assert.equal(canSend([...splashRows,'Would you like to proceed?',...box],key),false)
 assert.equal(canSend([...splashRows,'⠋ Working… (esc to interrupt)',...box],key),false)
 assert.equal(remoteEditor([...intro,'me@host:~$'],key),null)
 assert.deepEqual(conversation(state,['❯ demo','menu','loading ...']),[])
 recordSend(state,'실제 질문')
 const question=key==='opencode'?['  ┃','  ┃  실제 질문','  ┃']:[' 실제 질문']
 const rows=[...splashRows,...question,'',' 실제 답변',...box]
 const output=conversation(state,rows)
 assert.deepEqual(output.map(m=>m.text),['실제 질문','실제 답변'])
 assert.deepEqual(conversation(state,intro),output)
 assert.deepEqual(conversation(state,['❯ Switch session','Workspace   │   Tools']),output)
 assert.deepEqual(conversation(state,rows),output)
}
console.log('Startup graphics, shortcuts, overlay redraws, busy and approval gates OK')

const completedCard=['  ┃','  ┃  터미널 질문','  ┃','','    완료된 답변','   ▣ Build · local','❯']
assert.deepEqual(conversation({key:'opencode'},completedCard).map(m=>[m.me,m.text]),[[true,'터미널 질문'],[false,'완료된 답변']])
assert.equal(detectScreen(completedCard),'opencode')
assert(!canSend(completedCard,'opencode'))
assert.equal(remoteEditor(completedCard,'opencode'),null)
const statusBox=t=>['╭── model · thinking high ──╮','╰─ '+t+' ─╯']
assert.equal(remoteEditor(statusBox(''),'omp'),'')
assert.equal(remoteEditor(statusBox('질문'),'omp'),'질문')
assert.equal(remoteEditor(['Permission required',...statusBox('')],'omp'),null)
console.log('Completed OpenCode conversation without live editor, OMP model setting and approval guard OK')
const retry=['  ┃','  ┃  연결 확인','  ┃','','    ▣  Build · demo','','  ┃','  ┃','  ┃','  ┃  Build · demo','  ╹▀▀▀▀','   [retrying in 3s attempt #2] esc',' inter',' rupt']
assert.deepEqual(conversation({key:'opencode'},retry).map(m=>[m.me,m.text]),[[true,'연결 확인']])
assert.equal(remoteEditor(retry,'opencode'),null)
assert(!canSend(retry,'opencode'))
assert.equal(remoteEditor(['───────── model · high │ 43% │ ↑2 ↓6 ─','❯ 한글 입력','───────────────────────'],'omp'),'한글 입력')

for(const mark of ['|','│','┃','║']){
 const cell=t=>mark+' '+t+' '+mark
 const box=t=>['┌────────────────────────────┐',cell(t),cell('Build · demo'),'└────────────────────────────┘','tab agents · ctrl+p commands']
 const ocHistory=[cell('첫 질문'),'  Local agent · demo-2026   2.1k in / 85 out','  Tokens: 1,284  ·  Model: local-model',cell('토큰 3개를 확인했어요.'),cell('다음 줄입니다.'),'',
  cell('두 번째 질문'),cell('모델: local-model │ 입력 토큰: 14 │ 출력 토큰: 30'),cell('모델 사용법을 안내합니다.'),'▣ Plan · local · 1s']
 const expected=[[true,'첫 질문'],[false,'토큰 3개를 확인했어요.\n다음 줄입니다.'],[true,'두 번째 질문'],[false,'모델 사용법을 안내합니다.']]
 for(const frame of [[],box(''),box('입력 확인')]){
  const raw=[...ocHistory,...frame]
  const state={key:'opencode'}
  assert.equal(detectScreen(raw),'opencode')
  for(let i=0;i<2;i++)assert.deepEqual(conversation(state,raw).map(m=>[m.me,m.text]),expected)
  assert.equal(canSend(raw,'opencode'),frame.length>0&&frame[1]===cell(''))
 }
 assert.equal(remoteEditor([...ocHistory,...box('입력 확인')],'opencode'),'입력 확인')
 assert.equal(remoteEditor([...ocHistory,...box('Tokens: 313')],'opencode'),'Tokens: 313')
 assert.equal(remoteEditor([...ocHistory,...box(''),'host:~$'],'opencode'),null)
 assert(!canSend([...ocHistory,'Permission required',...box('')],'opencode'))
 const only=[cell('질문'),cell('Model: demo'),cell('답변 내용')]
 assert.equal(detectScreen(only),'opencode')
 assert.deepEqual(conversation({key:'opencode'},only).map(m=>m.text),['질문','답변 내용'])
 assert(!canSend(only,'opencode'))
}
console.log('OpenCode boxed speakers, metadata, multiple turns, history-only view, draft and approval checks OK')

import {transcriptSlice} from './ui/terminal-chat.js'
{
 const zone={},assistant={}
 const styles=[{},...[0,1,2].map(()=>({user:true,zone,ink:1,muted:1})),
  ...[0,1,2].map(()=>({user:true,zone:assistant,ink:1,muted:1})),{user:true,zone:assistant,ink:2,muted:0}]
 const raw=markPiRows(['older','',' 흐린 질문','','',' 흐린 추론',' 두 번째 줄',' English answer',...piEditor],styles,'pi')
 const state={key:'pi'}
 recordSend(state,'흐린 질문')
 assert.deepEqual(conversation(state,transcriptSlice(raw,2),true).map(m=>m.text),['흐린 질문','English answer'])
 assert(raw.includes(' 흐린 추론'))
 const prompt=markPiRows(['Permission required',...piEditor],[{ink:1,muted:1}],'pi')
 assert.equal(canSend(prompt,'pi'),false)
 const draft=markPiRows([piEditor[0],'입력 중',...piEditor.slice(2)],[{},{ink:1,muted:1}],'pi')
 assert.equal(remoteEditor(draft,'pi'),'입력 중')
 assert.equal(canSend(draft,'pi'),false)
 console.log('Pi trace filtering during scrollback recovery, user styling, approval and draft guards OK')
}

// OpenCode wraps the agent name, model and command legend independently.
const foldedOC=text=>['  ┃','  ┃  '+text,'  ┃','  ┃  Inspector (Side     ·offline Offlin','  ┃  Test)                        e','  ╹'+'▀'.repeat(40),'   /project           tab     ctrl+p','   /work              agents  commands']
assert.equal(detectScreen(foldedOC('')),'opencode')
assert(canSend(foldedOC(''),'opencode'))
assert.equal(remoteEditor(foldedOC('두번째 질문'),'opencode'),'두번째 질문')
assert(!canSend(foldedOC('초안 · 메모'),'opencode'))
assert(!canSend(['Permission required',...foldedOC('')],'opencode'))
assert(!canSend([...foldedOC(''),'host:~$'],'opencode'))

{
 const s={key:'pi'}
 recordSend(s,'이전 질문')
 conversation(s,[' 이전 질문','',' 이전 답변',...piEditor])
 recordSend(s,'다음 질문')
 const frame=[' 이전 질문','',' 이전 답변','',' 다음',' 질문','',' 처음','',' 이전 질문','',' User: 예시',' Assistant: 응답',' 끝',...piEditor]
 for(let i=0;i<2;i++){
  const rows=conversation(s,frame)
  assert.deepEqual(rows.filter(m=>m.me).map(m=>m.text),['이전 질문','다음 질문'])
  assert.equal(rows.at(-1).text,'처음\n이전 질문\nUser: 예시\nAssistant: 응답\n끝')
 }
 const long={key:'pi'},chunks=Array.from({length:28},(_,i)=>'한글'+i)
 recordSend(long,chunks.join(' '))
 const view=markPiRows(['',...chunks,'','',' 본문','',' '+chunks.join(' '),' 마지막',...piEditor],Array(chunks.length+2).fill({color:'bg'}),'pi')
 assert.deepEqual(conversation(long,view).map(m=>m.text),[chunks.join(' '),'본문\n'+chunks.join(' ')+'\n마지막'])
}

{
 const s={key:'pi'}
 recordSend(s,'다시')
 conversation(s,[' 다시','',' 첫 답변',...piEditor])
 recordSend(s,'다시')
 const rows=conversation(s,[' 다시','',' 첫 답변','',' 다시','',' 다음 답변',...piEditor])
 assert.deepEqual(rows.map(m=>m.text),['다시','첫 답변','다시','다음 답변'])
}

// 40 columns, two-line agent name, trailing empty rail and wrapped footer.
{
 const compact40=draft=>['  ┃','  ┃  '+draft,'  ┃','  ┃  Inspector (Side  ·offline Offl','  ┃  Test)                     ine','  ┃','  ╹'+'▀'.repeat(35),'   /home/user/      tab    ctrl+p','   project/         agents commands','   example/']
 const turn=['  ┃','  ┃  질문','  ┃','','     첫 답변','','     ▣  Inspector (Side Test) ·','     offline · 931ms']
 assert.equal(remoteEditor(compact40(''),'opencode'),'')
 assert.equal(remoteEditor(compact40('두번째 질문'),'opencode'),'두번째 질문')
 assert(!canSend(compact40('이미 쓰는 글'),'opencode'))
 assert(!canSend(['Permission required',...compact40('')],'opencode'))
 assert.deepEqual(conversation({key:'opencode'},[...turn,...compact40('')]).map(m=>m.text),['질문','첫 답변'])
 const passive=['  ┃  내 질문','','     첫 답변','','     ▣ Build','메뉴 열림']
 assert.equal(detectScreen(passive),'opencode')
 assert.deepEqual(conversation({key:'opencode'},passive).map(m=>m.text),['내 질문','첫 답변'])
 assert.equal(remoteEditor(passive,'opencode'),null)
 assert(!canSend(passive,'opencode'))
}
{
 const state={key:'pi'}
 const q='**두번째 질문**'
 recordSend(state,q)
 const marked=markPiRows(['',' 두번째 질문','','',' 첫 줄',' 중간',...piEditor],Array(3).fill({color:'bg'}),'pi')
 assert.deepEqual(conversation(state,marked).map(m=>m.text),[q,'첫 줄\n중간'])
 assert.deepEqual(conversation(state,[' 중간',' 마지막',...piEditor]).map(m=>m.text),[q,'첫 줄\n중간\n마지막'])
 assert.deepEqual(conversation(state,[' unrelated',' text',...piEditor]).map(m=>m.text),[q,'첫 줄\n중간\n마지막'])
 assert.equal(remoteEditor([piEditor[0],' 두번째 질문',...piEditor.slice(2)],'pi',q),'두번째 질문')
}
console.log('OpenCode padded layout, passive transcript and Pi rendered Markdown OK')

{
 const s={key:'pi',rawSubmit:true,terminalQuestions:['첫번째']}
 const marked=markPiRows(['',' 첫번째',' 시험','','',' 한글 응답',...piEditor],Array(4).fill({color:'bg'}),'pi')
 assert.deepEqual(conversation(s,marked).map(m=>m.text),['첫번째\n시험','한글 응답'])
}
{
 const s={key:'opencode'}
 const question=['  ┃','  ┃  확인 요청','  ┃','']
 const footer=['  ▣ Inspector (Side Test) ·','  offline',...foldedOC('')]
 recordSend(s,'확인 요청')
 assert.deepEqual(conversation(s,[...question,...footer]).map(m=>m.text),['확인 요청'])
 assert.ok(s.outgoing)
 const redraw=[...question,'  offline','  실제 본문',...footer]
 assert.deepEqual(conversation(s,redraw).map(m=>m.text),['확인 요청','offline\n실제 본문'])
 assert.equal(s.outgoing,null)
}
console.log('Pi stale draft prefix and OpenCode model before elapsed time OK')

// A centered OpenCode home editor can be far above its version footer.
// Preserve all the submission guards when looking across the empty rows.
{
 const home=draft=>['  █▀▀█','',...foldedOC(draft),'   ● Tip Open help',...Array(64).fill(''),'  ~/work              1.19.6']
 assert.equal(remoteEditor(home('한글 질문'),'opencode'),'한글 질문')
 assert(canSend(home(''),'opencode'))
 assert(!canSend(home('작성 중'),'opencode'))
 assert(!canSend([...home(''),'user@demo:~$'],'opencode'))
 assert(!canSend([...home(''),'Permission required'],'opencode'))
}
for(const [key,box] of [['pi',piEditor],['omp',band],['opencode',ocBox]]){
 const s={key}
 recordSend(s,'테스트')
 const question=key==='opencode'?['  ┃','  ┃  테스트','  ┃']:[' 테스트']
 const start=[...question,'',' 첫 답변',...box]
 conversation(s,start)
 const missed=Array.from({length:15},(_,i)=>' 뒷부분 '+i)
 const clipped=conversation(s,[...missed,...box],false,true)
 assert.equal(clipped.at(-1).system,true)
 assert.match(clipped.at(-1).text,/중간 내용[\s\S]*뒷부분 14/)
 assert.deepEqual(s.history[0].answers.map(m=>m.text),['첫 답변'])
 const recovered=conversation(s,[...question,'',' 첫 답변',' 중간',...missed,...box],false,true)
 assert.equal(recovered.length,2)
 assert.match(recovered[1].text,/중간[\s\S]*뒷부분 14/)
}
console.log('Centered OpenCode home editor and ephemeral skipped-frame output OK')

// Actual 32-column shape. Both the shortcut word and answer stamp wrap.
{
 const compact=draft=>['  ┃','  ┃  '+draft,'  ┃','  ┃  Inspector (  ·offline O','  ┃  Side Test)            f','  ╹'+'▀'.repeat(27),'   /home/demo/   tab     ctrl+p','   projects/     agents   comma','   work/                    nds']
 const turn=['  ┃','  ┃  첫번째 시험','  ┃','','     첫번째 결과입니다.','','     ▣  Inspector (Side Test)','     · offline · 886ms']
 assert.equal(remoteEditor(compact(''),'opencode'),'')
 assert.equal(remoteEditor(compact('한글 입력'),'opencode'),'한글 입력')
 assert(!canSend(compact('작성 중'),'opencode'))
 assert(!canSend(['Permission required',...compact('')],'opencode'))
 assert(!canSend([...compact(''),'user@demo:~$'],'opencode'))
 assert.deepEqual(conversation({key:'opencode'},[...turn,...compact('')]).map(m=>m.text),['첫번째 시험','첫번째 결과입니다.'])
 assert.deepEqual(conversation({key:'opencode'},turn).map(m=>m.text),['첫번째 시험','첫번째 결과입니다.'])
 assert(!canSend(turn,'opencode'))
 assert.equal(remoteEditor(['  ┃','  ┃  Inspector·offline','  ╹▀▀▀▀▀▀▀▀','  tab agents   ctrl+p commands'],'opencode'),'')
}

{
 const frame=['❯ 질문','⏺ 실제 답변','↓ Jump to bottom',rule,'❯',rule]
 assert.equal(detectScreen([...frame.slice(0,2),'OpenCode',...frame.slice(2)]),'claude')
 const old={from:'codex',question:'다른 질문',answers:[]}
 const restored=conversation({key:'claude',outgoing:old},frame)
 assert.deepEqual(restored,[{me:true,text:'질문'},{me:false,text:'실제 답변',from:'claude'}])
 assert.deepEqual(old.answers,[])
 assert.match(messages(['⏺ 설명','Jump to bottom 버튼','```','Jump to bottom','```'],[],false,true).map(m=>m.text).join(' '),/Jump to bottom 버튼[\s\S]*Jump to bottom/)
}
