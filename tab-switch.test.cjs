// Two retained WSL sessions. The second replays pointer and focus tracking
// left on by a previous TUI. No real commands, credentials or network.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 const p=await b.newPage({viewport:{width:1520,height:980}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(6000)
 await p.route(/^https?:/,r=>r.abort())
 try{
  await p.addInitScript(()=>{
   localStorage.clear()
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   const encode=t=>btoa(String.fromCharCode(...new TextEncoder().encode(t)))
   window.writes=[];window.pending={}
   window.put=async(id,t)=>{
    while(!pending[id])await new Promise(r=>setTimeout(r,20))
    const done=pending[id];delete pending[id];done(encode(t))
   }
   window.paint=(draft='',answer='')=>{
    const lines=answer?['  ┃','  ┃  질문','  ┃','',...answer.split('\n').map(t=>'    '+t),'   ▣ Build · local']:[]
    const editor=['  ┃','  ┃  '+draft,'  ┃','  ┃  Build  demo','  ╹▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀▀','tab agents  ctrl+p commands']
    return put('term1','\x1b[?2004h\x1b[2J\x1b[H'+[...lines,...editor].join('\r\n'))
   }
   const stale='\x1b[?1004h\x1b[?1003h\x1b[?1006h\x1b[6n\r\nuser@demo:~$ '
   window.go={main:{Console:{
    Load:()=>({cpu:1,memory:23,total:32}),Resize:async(id,n)=>{if(id==='term2')window.term2Cols=n},Agent:async()=>'',RemoteTarget:async id=>'@wsl:'+id,
    OpenWSL:async (id,ticket,n)=>{
     if(id==='term2')window.term2Cols=n
     return {ticket:'12:'+id.slice(-1).repeat(48),replay:id==='term2'?encode(stale):''}
    },
    Read:id=>new Promise(r=>pending[id]=r),Write:async(id,t)=>writes.push(['key',id,t]),
    RemoteInput:async(id,target,key,t)=>{
     writes.push(['send',id,target,t])
     if(t)await paint(t)
     else await paint('','시작')
    }
   }}}
  })
  for(const mode of ['within','right']){
   await p.goto(pathToFileURL(process.cwd()+'/preview.html').href+'?switch='+mode)
   await p.click('.keepWSL')
   await p.evaluate(()=>paint())
   await p.waitForSelector('#globalTabs [data-logo=opencode]')
   await p.click('#toggleChat')
   await p.click('#'+mode)
   await p.click('.keepWSL:visible')
   const tab=n=>p.click('[data-tab=term'+n+']')
   await tab(1)
   const input=p.locator('.talk .compose input').first()
   // Draft edits should not parse or replace the connection label.
   assert.equal(await input.evaluate(el=>{
    const label=el.closest('.talk').querySelector('.connection')
    const o=new MutationObserver(()=>{})
    o.observe(label,{attributes:true,childList:true,subtree:true})
    for(const value of ['ㅈ','지','질','질문','']){
     el.value=value
     el.dispatchEvent(new InputEvent('input',{bubbles:true,data:value}))
    }
    const n=o.takeRecords().length
    o.disconnect()
    return n
   }),0)
   const entry=await p.locator('#termList [data-term=term1]').elementHandle()
   await input.fill('질문')
   await input.press('Enter')
   await p.waitForFunction(()=>writes.some(a=>a[0]==='send'))
   if(mode==='right')await p.waitForFunction(()=>writes.some(a=>a[0]==='send'&&!a[3]))
   await tab(2)
   assert(await entry.evaluate(e=>e.isConnected&&e.getAttribute('aria-current')==='false'))
   const t=p.locator('[data-id=term2] .xterm-screen').first()
   await t.hover();await t.click()
   await p.keyboard.type('abc')
   await p.keyboard.press('ArrowLeft')
   await p.keyboard.insertText('한글')
   await p.evaluate(()=>put('term2','\x1b[6n'))
   await p.waitForFunction(()=>writes.some(a=>a[0]==='send'&&!a[3]))
   for(let i=0;i<6;i++){
    await p.evaluate(i=>paint('','시작\n'+Array.from({length:i+1},(_,j)=>'답변 '+j).join('\n')),i)
    await p.waitForTimeout(130)
   }
   await tab(1)
   const feed=p.locator('[data-id=term1] .feed')
   await p.waitForFunction(()=>document.querySelector('[data-id=term1] .feed').innerText.includes('답변 5'))
   assert.deepEqual(await feed.locator('.mine').allInnerTexts(),['질문'])
   const source=p.locator('[data-id=term1] .sourceView')
   await source.click()
   assert.match(await feed.innerText(),/▣ Build/)
   await p.evaluate(()=>paint('','최종 문장'))
   await p.waitForFunction(()=>document.querySelector('.showSource').innerText.includes('최종 문장'))
   await source.click()
   assert.match(await feed.innerText(),/최종 문장/)
   assert.doesNotMatch(await feed.innerText(),/▣ Build|user@demo/)
   const rows=p.locator('[data-id=term1] .xterm-rows')
   assert.equal(await rows.evaluate(el=>getComputedStyle(el).display),'none')
   await p.click('#toggleChat')
   await rows.waitFor({state:'visible'})
   assert.match(await rows.innerText(),/최종 문장/)
   await p.click('#toggleChat')
   assert.match(await feed.innerText(),/최종 문장/)
   await tab(2)
   await p.evaluate(()=>put('term2','\x1b[?1003h\x1b[?1006h'+Array.from({length:170},(_,i)=>'\r\n한글 기록 '+i).join('')))
   const top=()=>p.evaluate(()=>document.querySelector('[data-id=term2] .xterm-rows').innerText.split('\n')[0])
   await p.waitForFunction(()=>document.querySelector('[data-id=term2] .xterm-rows').innerText.includes('한글 기록 169'))
   await t.hover()
   const initial=await top()
   for(let i=0;i<4;i++)await p.mouse.wheel(0,-300)
   await p.waitForFunction(prev=>document.querySelector('[data-id=term2] .xterm-rows').innerText.split('\n')[0]!==prev,initial)
   assert.match(await top(),/한글 기록/)
   const calls=await p.evaluate(()=>writes)
   assert.deepEqual(calls.filter(a=>a[0]==='send'),[['send','term1','@wsl:term1','질문'],['send','term1','@wsl:term1','']])
   const keys=calls.filter(a=>a[0]==='key')
   assert(keys.every(a=>a[1]==='term2'))
   assert.equal(keys.map(a=>a[2]).join(''),'abc\x1b[D한글')
   // WSL may deliver the mouse modes without the alternate-screen switch.
   // The existing shell scrollback must not take the wheel from Claude.
   await p.keyboard.type('k')
   await p.evaluate(()=>put('term2','\x1b]0;Claude Code\x07\x1b[?1003h\x1b[?1006h\x1b[2J\x1b[H'+
    'local answer\x1b[999;1H\x1b[3A────────────\r\n❯ draft\r\n────────────\r\n← for agents'))
   await p.waitForFunction(()=>document.querySelector('[data-id=term2] .xterm-rows').textContent.includes('draft'))
   await t.hover()
   for(const dy of [-240,240]){
    await p.mouse.wheel(0,dy)
    await p.waitForFunction(code=>writes.some(a=>a[1]==='term2'&&a[2].startsWith(code)),dy<0?'\x1b[<64;':'\x1b[<65;')
    assert.match(await t.innerText(),/draft/)
    assert.doesNotMatch(await t.innerText(),/한글 기록/)
   }
   // Paint a right pane over the existing Claude frame. Align by terminal
   // cell even when a glyph occupies two columns or changes ANSI color.
   const grid=t.locator('.xterm-rows')
   const cols=await p.evaluate(()=>window.term2Cols)
   const col=cols-16
   const pane='\x1b[1;1H한글|\x1b[2;1Habcd|\x1b[3;1H🚀🚀\x1b[32m|\x1b[0m\x1b[4;1Hsolo |'+
    [1,2,3].map(i=>'\x1b['+i+';'+col+'H│ Header').join('')
   await p.evaluate(text=>put('term2',text),pane)
   await p.waitForFunction(()=>document.querySelectorAll('[data-id=term2] .aoPipe').length===6)
   const markers=await grid.locator('.aoPipe').evaluateAll(els=>els.map(el=>[
    el.textContent,getComputedStyle(el,'::after').left,getComputedStyle(el,'::after').pointerEvents]))
   assert.equal(markers.map(m=>m[0]).join(''),'|│|│|│')
   assert.equal(new Set(markers.map(m=>m[1])).size,2)
   assert(markers.every(m=>m[2]==='none'))
   assert((await grid.textContent()).includes('한글|'))
   // Check that AO's floating panel controls cannot swallow a first-row click.
   await p.evaluate(()=>put('term2','\x1b[1;999H\x1b[8D[Click]'))
   await p.waitForFunction(()=>document.querySelector('[data-id=term2] .xterm-rows').textContent.includes('[Click]'))
   const box=await grid.boundingBox()
   const line=await grid.locator(':scope > div').first().boundingBox()
   const buttons=()=>p.evaluate(()=>writes.filter(a=>a[1]==='term2'&&/^\x1b\[<0;/.test(a[2])).map(a=>a[2]))
   await p.mouse.click(box.x+box.width*(cols-5.5)/cols,line.y+line.height/2)
   await p.waitForFunction(()=>writes.filter(a=>a[1]==='term2'&&/^\x1b\[<0;/.test(a[2])).length===2)
   const [down,up]=await buttons()
   assert.equal(down,'\x1b[<0;'+(cols-5)+';1M')
   assert.equal(up,down.slice(0,-1)+'m')
   // Erase the middle row only. Its two former neighbors are now standalone.
   await p.evaluate(()=>put('term2','\x1b[2;1H\x1b[2K'))
   await p.waitForFunction(()=>!document.querySelector('[data-id=term2] .aoPipe'))
   assert((await grid.textContent()).includes('한글|'))
   await p.evaluate(()=>put('term2','\x1b[2J\x1b[Huser@demo:~$ '))
   await p.waitForFunction(()=>document.querySelector('[data-id=term2] .xterm-rows').textContent.includes('demo'))
   const count=await p.evaluate(()=>writes.length)
   await t.click()
   await p.mouse.wheel(0,-240)
   await p.waitForFunction(()=>document.querySelector('[data-id=term2] .xterm-rows').textContent.includes('한글 기록'))
   assert.equal(await p.evaluate(()=>writes.length),count,'stale WSL mouse report reached shell')
   assert.deepEqual(errors,[])
   console.log(mode,'background submit, streaming, source, WSL replay and keyboard OK')
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
