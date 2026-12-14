// Exercise AO's bundled xterm, not an external host. Emulate delayed terminal
// frames on each side of the WSL / SSH bridge.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  for(const key of ['claude','pi','omp']){
   const p=await browser.newPage({viewport:{width:1440,height:900}})
   const errors=[]
   p.on('pageerror',e=>errors.push(e.message))
   await p.route(/^https?:/,r=>r.abort())
   p.setDefaultTimeout(5000)
   await p.addInitScript(key=>{
    Object.defineProperty(navigator,'platform',{value:'Win32'})
    window.sent=[];window.local=0
    const line='─'.repeat(40),dash='-'.repeat(45)
    const frame=(text,answer)=>key==='claude'?['Claude Code','❯ 이전 글','⏺ 첫 답변',dash,...answer,dash,'❯ '+text,dash,'컨텍스트 3% | 일꾼 0 | 진척 84%','------>-----$602.09/$625(96%)[!]']:
     key==='pi'?['π v1.2',...answer,line,' '+text,line,'~/demo','↑1k ↓230 10%/200k    local-model']:
      ['Oh My Pi',...answer,'╭─ Local · 25% ───────────────────╮','╰─ '+text+' ─╯']
    const route=key==='claude'?'@wsl:21':'@ssh:32'
    window.paint=(text='',answer=[])=>{
     const content='\x1b]0;'+key+'\x07\x1b[?2004h\x1b[2J\x1b[H'+frame(text,answer).join('\r\n')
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
      else setTimeout(()=>window.paint('',[ '❯ 이어서','⏺ 확인 답변']),80)
     }
    }}}
   },key)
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
   const input=p.locator('.talk .compose input')
   await input.fill('이어서');await input.press('Enter')
   try{await p.waitForFunction(()=>sent.length===2)}
   catch(e){console.error(key,await p.evaluate(()=>sent),await p.innerText('.talk .bubbles'));throw e}
   await p.waitForFunction(()=>document.querySelector('.feed').innerText.includes('확인 답변'))
   const route=key==='claude'?'@wsl:21':'@ssh:32'
   assert.deepEqual(await p.evaluate(()=>sent),[['term1',route,key,'이어서'],['term1',route,key,'']])
   assert.equal(await p.evaluate(()=>local),0)
   assert.doesNotMatch(await p.innerText('.feed'),/-----|컨텍스트|602\.09/)
   assert.equal((await p.locator('.feed .mine').allInnerTexts()).filter(t=>t.includes('이어서')).length,1)
   assert.deepEqual(errors,[])
   console.log(key,'remote echo + submit OK')
   await p.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
