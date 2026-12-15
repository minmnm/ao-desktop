// Exercise AO's bundled xterm, not an external host. Emulate delayed terminal
// frames on each side of the WSL / SSH bridge.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  for(const variant of ['claude','pi','omp','opencode','omp-box','opencode-left','opencode-wrapped','opencode-cards','opencode-ascii']){
   const key=variant.split('-')[0]
   const question=key==='pi'?'한글로길게썼을때어떻게처리되는지 궁금함':'이어서'
   const piFrames=process.env.PI_FRAMES?require(process.env.PI_FRAMES):null
   const p=await browser.newPage({viewport:{width:1440,height:900}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.route(/^https?:/,r=>r.abort())
   p.setDefaultTimeout(5000)
   await p.addInitScript(({key,question,piFrames,variant})=>{
    Object.defineProperty(navigator,'platform',{value:'Win32'})
    window.sent=[];window.local=0
    const line='─'.repeat(40),dash='-'.repeat(45)
    const cards=variant==='opencode-cards'||variant==='opencode-ascii'
    const side=variant==='opencode-cards'?'│':'|'
    const cell=s=>side+' '+s+'\x1b[39G'+side
    const turn=(q,a)=>[cell(q),cell('Model: demo · Tokens: 112'),cell(a),cell('컨텍스트: 32%'),'']
    const contentRows=(text,answer)=>key==='claude'?['Claude Code','❯ 이전 글','⏺ 첫 답변',dash,...answer,dash,'❯ '+text,dash,'컨텍스트 3% | 일꾼 0 | 진척 84%','------>-----$154.62/$200(77%)[!]']:
     key==='pi'?[...answer,...(piFrames?.[text]||[line,...(text?[' 한글로길게썼을때어떻',' 게처리되는지 궁금함']:[' ']),line]),'~/demo','↑1k ↓230 10%/200k    local-model']:
     cards?[...turn('앞 질문','이전 답변'),...(answer.length?turn(question,'확인 답변'):[]),'┌'+'─'.repeat(37)+'┐',cell(text),cell('Plan · local-model'),'└'+'─'.repeat(37)+'┘','tab agents   ctrl+p commands']:
     variant==='omp-box'?[...answer,'╭── model · thinking high'+'\x1b[38G─╮','╰─ '+text+'\x1b[38G─╯']:
     variant==='opencode-wrapped'?[...answer,'  ┃','  ┃  '+text,'  ┃','  ┃  Inspector (Side   ·demo Offline','  ┃  Test)                    e','  ╹'+'▀'.repeat(37),'tab           ctrl+p','agents        commands']:
     variant==='opencode-left'?[...answer,'  ┃','  ┃  '+(text||'Ask anything… "example"'),'  ┃','  ┃  Sisyphus (Ultraworker)  demo','  ╹','tab agents  ctrl+p commands']:
     key==='omp'?[...answer,' local-model · high │ 27% │ ↑20 ↓4 ','╰─ '+text]:
     [...answer,'  ┃','  ┃  '+(text||'Ask anything… "example"'),'  ┃','  ┃  Build  local-model','  ╹'+'▀'.repeat(37),'tab agents  ctrl+p commands']
    const frame=(text,answer)=>{
     const body=contentRows(text,answer)
     if(key==='claude')return body
     const splash=['Home │ Sessions │ Agents','██  ▄█  ██████','Welcome back!','❯ New session',
      '   ctrl+p commands  ·  esc to interrupt']
     const rows=[...splash,...body]
     if(piFrames&&key==='pi')return rows
     if(variant==='opencode-left')return rows.map(row=>'Other panel │ '+row)
     if(variant==='omp-box')return rows.map(row=>row+'\x1b[43GOther panel')
     // ConPTY paints separate panes on the same rows. Position by cells
     // (not JS string length), including the wide Hangul in the editor.
     return rows.map((row,i)=>row+'\x1b[41G│ '+(i%2?'Recent sessions':'Other panel'))
    }
    const title=key==='omp'?'π : session':key==='claude'?'Claude Code':'user@host: ~'
    const answer=key==='opencode'?['  ┃','  ┃  '+question,'  ┃','','    확인 답변','   ▣ Build · local']:
     key==='claude'?['❯ '+question,'⏺ 확인 답변']:['\x1b]133;A\x07',' '+question,'\x1b]133;B\x07\x1b]133;C\x07','',' 확인 답변']
    const route=key==='claude'?'@ssh:32':'@wsl:21'
    window.paint=(text='',answer=[])=>{
     const content='\x1b]0;'+title+'\x07\x1b[?2004h\x1b[2J\x1b[H'+frame(text,answer).join('\r\n')
     const push=()=>{if(!window.push)return setTimeout(push,20)
      const fn=window.push;window.push=null;fn(btoa(String.fromCharCode(...new TextEncoder().encode(content))))}
     push()
    }
    window.go={main:{Console:{
     Load:()=>({cpu:1,memory:23,total:32}),Start:async()=>{},Resize:async()=>{},
     Read:()=>new Promise(r=>window.push=r),Agent:async()=>'',
     RemoteTarget:async()=>route,Chat:async()=>{window.local++},
     RemoteInput:async(id,target,tool,text)=>{
      window.sent.push([id,target,tool,text])
      if(text)setTimeout(()=>window.paint(text),100)
      else setTimeout(()=>window.paint('',answer),80)
     }
    }}}
   },{key,question,piFrames,variant})
   await p.goto(pathToFileURL(process.cwd()+'/preview.html').href+'?remote='+key)
   if(key==='claude'){
    const grip=p.locator('#sidebarResize')
    const size=async()=>p.locator('aside').evaluate(e=>e.offsetWidth)
    const initial=await size()
    await grip.press('ArrowRight');assert.equal(await size(),initial+16)
    await grip.press('Home');assert.equal(await size(),initial)
    const rect=await grip.boundingBox()
    await p.mouse.move(rect.x+5,rect.y+200);await p.mouse.down()
    await p.mouse.move(rect.x+80,rect.y+200,{steps:5});await p.mouse.up()
    assert.equal(await size(),initial+75)
    await p.click('#side');assert(!await grip.isVisible())
    await p.click('#side');assert.equal(await size(),initial+75)
    await p.click('#options');await p.click('#save')
    await p.reload();await p.waitForFunction(()=>!document.body.inert)
    assert.equal(await size(),initial+75)
    await grip.dblclick();assert.equal(await size(),initial)
    console.log('Sidebar drag, keyboard, collapse, saved layout and reset OK')
   }
   await p.click('#power');await p.evaluate(()=>window.paint())
   await p.waitForSelector('#globalTabs [data-logo="'+key+'"]')
   await p.click('#toggleChat')
   await p.waitForSelector('.talk .connection[data-state=ready]')
   await p.waitForFunction(route=>document.querySelector('.talk .connection')?.textContent.includes(route),key==='claude'?'SSH':'WSL')
   if(key==='claude'){
    assert.match(await p.innerText('#balances'),/\$45\.38 남음/)
    assert.match(await p.getAttribute('.quotaRow','title'),/22\.69%/)
   }
   if(variant==='opencode-cards'||variant==='opencode-ascii'){
    await p.click('.talk .connection')
    assert.match(await p.innerText('#paneResult'),/질문 1건 감지 · OpenCode 입력칸 감지/)
    await p.keyboard.press('Escape')
    assert.deepEqual(await p.locator('.feed .mine').allInnerTexts(),['앞 질문'])
    assert.match(await p.innerText('.feed .response'),/이전 답변/)
    assert.doesNotMatch(await p.innerText('.feed'),/컨텍스트|Model:|Tokens:|Other panel|Recent sessions/)
   }else if(key!=='claude')assert.equal(await p.innerText('.talk .feed'),'')
   if(process.env.CAPTURE)await p.screenshot({path:'build/0162/'+key+'.png'})
   const input=p.locator('.talk .compose input')
   await input.fill(question);await input.press('Enter')
   try{await p.waitForFunction(()=>sent.length===2)}
   catch(e){console.error(key,await p.evaluate(()=>sent),await p.innerText('.talk .bubbles'));throw e}
   await p.waitForFunction(()=>document.querySelector('.feed').innerText.includes('확인 답변'))
   const route=key==='claude'?'@ssh:32':'@wsl:21'
   assert.deepEqual(await p.evaluate(()=>sent),[['term1',route,key,question],['term1',route,key,'']])
   assert.equal(await p.evaluate(()=>local),0)
   assert.doesNotMatch(await p.innerText('.feed'),/-----|컨텍스트|154\.62/)
   assert.equal((await p.locator('.feed .mine').allInnerTexts()).filter(t=>t.includes(question)).length,1)
   assert.deepEqual(errors,[])
   assert.doesNotMatch(await p.innerText('.feed'),/local-model|200k|ctrl\+p|╰─||Welcome|session|Other panel|██|Home/)
   assert.match(await p.innerText('.feed .response:last-child'),/확인 답변/)
   await p.waitForSelector('.talk .connection[data-state=ready]')
   if(key!=='claude'){
    const previous=await p.innerText('.talk .feed')
    await p.evaluate(()=>window.paint())
    await p.waitForTimeout(300)
    assert.equal(await p.innerText('.talk .feed'),previous)
   }
   await p.click('.talk .connection')
   await p.waitForSelector('#labelDialog[open]')
   await p.keyboard.press('Escape')
   console.log(variant,'remote echo + submit, status and picker OK')
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
