// Feed representative PTY output through the bundled xterm and the same
// toggle used by a live tab. No CLI, credentials or network required.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const divider='─'.repeat(36)
const question='지난 작업 요약해 줘'
const follow='다음 질문'
const answer='첫 번째 답변입니다.'
const piBox=[divider,'',divider,'~/demo (main)','↑1k ↓230 10%/200k    local-model']
const ompBox=['╭─ Local · 25% ───────────────────╮','╰─                               ─╯']
const openBox=['  │','  │  ','  │','  │  Plan  local-model','  ╹▀▀▀▀▀','tab agents    ctrl+p commands']
const bg=line=>'\x1b[48;5;236m'+line+'\x1b[K\x1b[0m'
const card=(key,text)=>key==='pi'?['\x1b]133;A\x07',' '+text,'\x1b]133;B\x07\x1b]133;C\x07']:
 key==='omp'?[bg(' '),bg(' '+text),bg(' ')]:['  │','  │  '+text,'  │']
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  const p=await b.newPage({viewport:{width:1440,height:920}})
  const errors=[]
  p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
  await p.route(/^https?:/,r=>r.abort())
  p.setDefaultTimeout(4500)
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.sent=[];window.starts=[];window.writes=[];window.checks=0
   window.go={main:{Updater:{
    Status:async()=>({enabled:false,pending:''}),SetAutomatic:async v=>window.enabled=v,
    Check:async()=>{window.checks++;return window.checks===1?'':'0.17.0'}
   },Console:{
    Load:()=>({cpu:11,memory:20,total:16}),
    Start:async(id,c,r)=>{starts.push(id);window.sizes=[[c,r]]},Resize:async(id,c,r)=>sizes.push([c,r]),
    Read:()=>new Promise(resolve=>window.read=resolve),
    Write:async(...args)=>writes.push(args),
    Chat:async(...args)=>{if(window.reject)throw Error('전송 전 중단 · 이 탭에서 실행 중인 AI를 확인할 수 없습니다');sent.push(args)}
   }}}
  })
  for(const [key,title,box,name] of [
   ['pi','π - demo',piBox,'Pi'],['omp','Oh My Pi - local',ompBox,'Oh My Pi'],['opencode','',openBox,'OpenCode']
  ]){
   await p.goto(pathToFileURL(process.cwd()+'/preview.html').href+'?test='+key)
   if(key==='pi'){
    await p.click('#releaseInfo')
    assert(await p.isDisabled('#checkUpdate'))
    assert.equal(await p.evaluate(()=>checks),0)
    await p.click('#autoUpdate')
    await p.waitForSelector('#checkUpdate:enabled')
    assert.equal(await p.evaluate(()=>checks),1)
    if(process.env.CAPTURE)await p.locator('#about').screenshot({path:'build/design/updates.png'})
    await p.click('#checkUpdate')
    await p.waitForSelector('#releaseInfo.ready')
    assert.match(await p.innerText('#updateStatus'),/다음 실행/)
    await p.click('#autoUpdate')
    assert.equal(await p.evaluate(()=>enabled),false)
    await p.keyboard.press('Escape')
   }
   await p.click('#power')
   const update=async rows=>{
    await p.waitForFunction(()=>!!window.read)
    await p.evaluate(text=>{
     const write=window.read;delete window.read
     write(btoa(String.fromCharCode(...new TextEncoder().encode(text))))
    },(title?'\x1b]0;'+title+'\x07':'')+'\x1b[?2004h\x1b[2J\x1b[H'+rows.join('\r\n'))
    await p.waitForTimeout(260)
   }
   const first=[...card(key,question),'','    '+answer,...(key==='opencode'?['     ┃ 인용입니다','   ▣ Plan · local']:[]),'']
   await update([...first,...box])
   await p.waitForSelector('#globalTabs [data-logo="'+key+'"]')
   await p.click('#toggleChat')
   const mine=p.locator('.talk .mine .balloon'),ai=p.locator('.talk .response')
   assert.deepEqual(await mine.allInnerTexts(),[question],key+' user')
   assert.equal(await ai.count(),1)
   assert.equal(await ai.locator('.author').innerText(),name)
   assert((await ai.innerText()).includes(answer))
   assert.doesNotMatch(await p.innerText('.feed'),/local-model|tab agents|ctrl\+p|200k/)
   if(key==='opencode')assert((await ai.innerText()).includes('인용입니다'))
   if(key==='pi'){
    const start='\x1b]133;A\x07',end='\x1b]133;B\x07\x1b]133;C\x07'
    const toned=(style,text)=>' \x1b['+style+'m'+text+'\x1b[0m'
    const prefix=[...card(key,question),start]
    const fixtures=process.env.PI_MESSAGES?require(process.env.PI_MESSAGES):
     ['3;38;2;150;160;164','3;38;2;124;134;140','3;38;5;109','3;38;5;102','3;38;5;244','3;38;5;242','38;2;128;128;128','2'].map(style=>{
      const thought=toned(style,'PRIVATE_SAMPLE '+('example '.repeat(14)))
      return [[...prefix,end+thought],[...prefix,thought,'',toned(style,'두 번째 흐린 문단'),'',' '+answer,
       toned('3','English answer.'),' │ '+toned('3;38;5;244','인용문 유지'),' ```js',toned(style,'const demo = 1'),end+' ```']]
     })
    for(const [thinking,complete] of fixtures){
     for(const rows of [thinking,complete]){
      await update([...rows,...box])
      assert.deepEqual(await mine.allInnerTexts(),[question])
      assert.doesNotMatch(await p.innerText('.feed'),/PRIVATE_SAMPLE|두 번째 흐린 문단/)
     }
     assert.equal(await ai.count(),1)
     const visible=await ai.innerText()
     for(const sample of [answer,'English answer.','인용문 유지','const demo = 1'])assert(visible.includes(sample),visible)
    }
    await update([...prefix,toned('3;38;5;244','PRIVATE_SAMPLE ')+toned('38;5;135','inline-code-that-changes-color'),
     '',end+' This is '+toned('2','ordinary')+' English text.',...box])
    assert.doesNotMatch(await p.innerText('.feed'),/PRIVATE_SAMPLE|inline-code-that-changes-color/)
    assert.match(await ai.innerText(),/ordinary English text/)
    await update([...first,...box])
    console.log('Pi styled thinking, wrapped output, OSC 133 roles, normal italics, quotes and code OK')
   }
   const input=p.locator('.talk .compose input')
   await input.fill(follow)
   assert(await p.isEnabled('.talk .send'),key+' ready')
   await input.press('Enter')
   await p.waitForFunction(()=>sent.length===1)
   assert.deepEqual(await p.evaluate(()=>sent),[['term1',follow,key,true]])
   const second=[...first,...card(key,follow),'']
   await update([...second,'⠋ Working… (esc to interrupt)',...box])
   await input.fill('추가 질문')
   assert(await p.isDisabled('.talk .send'))
   await update([...second,'    두 번째 답변입니다.',...box])
   await p.waitForSelector('.talk .send:enabled')
   await p.click('#toggleChat');await p.click('#toggleChat')
   assert.deepEqual(await mine.allInnerTexts(),[question,follow])
   assert.equal(await ai.count(),2)
   assert.match(await ai.last().innerText(),/두 번째 답변/)
   assert.equal(await p.locator('.feed .console').count(),0)
   assert.deepEqual(await p.evaluate(()=>starts),['term1'])
   if(process.env.CAPTURE)await p.locator('.talk .feed').screenshot({path:'build/design/chat-'+key+'.png'})
   if(key!=='opencode'){
    await p.click('#toggleChat')
    const draft=key==='pi'?[divider,' 직접 입력한 질문',divider]:['╭─ model ───────╮','╰─ 직접 입력한 질문 ─╯']
    const full=[...second,'    두 번째 답변입니다.','']
    await update([...full,...draft])
    await p.locator('.xterm-helper-textarea').first().press('Enter')
    await p.waitForFunction(()=>writes.length>0)
    await update([...full,' 직접 입력한',' 질문','',' 세 번째 답변',...box])
    await p.click('#toggleChat')
    assert.deepEqual(await mine.allInnerTexts(),[question,follow,'직접 입력한 질문'])
    assert.match(await ai.last().innerText(),/세 번째 답변/)
    await p.evaluate(()=>window.reject=true)
    await input.fill('전송 오류 테스트');await input.press('Enter')
    await p.waitForFunction(()=>document.querySelector('.talk').innerText.includes('전송 전 중단'))
    assert.equal(await input.inputValue(),'전송 오류 테스트')
    assert.equal(await p.evaluate(()=>sent.length),1)
   }
   await update([...second,'Would you like to proceed?',...box])
   await input.press('Enter')
   assert(await p.isDisabled('.talk .send'))
   if(key==='pi'){
    // The PTY is one read behind the actual keystrokes when Enter arrives.
    await p.click('#toggleChat')
    const previous=[...second,'    두 번째 답변입니다.','']
    await update([...previous,'','',divider,' 첫번째',divider,...piBox.slice(3)])
    await p.locator('.xterm-helper-textarea').first().press('Enter')
    await p.waitForFunction(()=>writes.filter(a=>a[1]==='\r').length>=2)
    await update([...previous,...card(key,'첫번째 시험'),'',' 한글 응답 확인.',...box])
    await p.click('#toggleChat')
    assert.equal(await mine.last().innerText(),'첫번째 시험')
    assert.match(await ai.last().innerText(),/한글 응답 확인/)
   }
   if(key==='opencode'){
    await p.click('#toggleChat')
    const stamp=['   ▣ Inspector (Side Test) ·','   offline']
    const prompt=card(key,'긴 질문')
    await update(['\x1b[?1049h',...box.map((l,i)=>i===1?l+'긴 질문':l)])
    await p.locator('.xterm-helper-textarea').first().press('Enter')
    await p.waitForFunction(()=>writes.some(a=>a[1]==='\r'))
    await update([...prompt,'',...stamp,...box])
    assert.doesNotMatch(await p.locator('.feed').textContent(),/offline/)
    const all=Array.from({length:52},(_,i)=>'    확인 항목 '+(i+1))
    await update([...all.slice(-10),...stamp,...box])
    await p.click('#toggleChat')
    await p.waitForFunction(()=>sizes.at(-1)[1]>sizes[0][1])
    assert.doesNotMatch(await p.innerText('.feed'),/offline/)
    await update([...prompt,'',...all,...stamp,...box])
    const numbers=async()=>Array.from((await ai.last().innerText()).matchAll(/확인 항목 (\d+)/g),m=>Number(m[1]))
    assert.deepEqual(await numbers(),all.map((_,i)=>i+1))
    await p.click('#toggleChat')
    await p.waitForFunction(()=>sizes.at(-1)[1]===sizes[0][1])
    await update([...all.slice(-10),...stamp,...box])
    await p.click('#toggleChat')
    assert.deepEqual(await numbers(),all.map((_,i)=>i+1))
    await update(['\x1b[?1049l','C:\\work>'])
    await p.waitForFunction(()=>sizes.at(-1)[1]===sizes[0][1])
   }
   await update(['C:\\work>'])
   await input.press('Enter')
   assert.deepEqual(await p.evaluate(()=>sent.length),1)
   assert.deepEqual(errors,[])
   console.log(key,'live tab, two turns, redraw, roles, approval and exit OK')
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
