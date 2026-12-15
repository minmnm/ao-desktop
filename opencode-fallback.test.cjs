const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
 try{
  const p=await b.newPage({viewport:{width:1240,height:880}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(6500)
  await p.route(/^https?:/,r=>r.abort())
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.sent=[]
   window.state={stage:'custom',rev:1}
   window.paint=(draft='',answer=false,shell=false)=>{
    const turn=(q,a)=>['  ┃','  ┃  '+q,'  ┃','','    '+a,'  ▣ Build · local','']
    // A full-width physical line wraps directly onto two rows of shortcuts.
    const footer='  ╹'+'▀'.repeat(cols-5)+'  '+'   ~/work    tab    ctrl+p'.padEnd(cols)+'             agents commands'
    const data='\x1b[?1049h\x1b[?2004h\x1b[2J\x1b[H'+(shell?'user@demo:~$ ':[
     ...turn('첫 질문','첫 답변'),...(answer?turn('두 번째 질문','다음 답변'):[]),
     '  ┃','  ┃  '+draft,'  ┃','  ┃  Atlas - Plan Executor · offline Offline',footer
    ].join('\r\n'))
    const resolve=window.push;window.push=null
    resolve(btoa(String.fromCharCode(...new TextEncoder().encode(data))))
   }
   window.go={main:{Console:{
    Load:()=>({cpu:1,memory:1,total:32}),OpenWSL:()=>{},
    OpenLiveWSL:(id,n)=>{window.cols=n;return {ticket:'live:348:'+'e'.repeat(48)}},
    Resize:(id,n)=>window.cols=n,Read:()=>new Promise(r=>window.push=r),
    LiveState:(id,rev)=>rev===state.rev?'':JSON.stringify(state),
    LiveSend:()=>sent.push('unexpected direct'),Write:()=>sent.push('unexpected write'),
    RemoteTarget:()=>window.lost?'':'@wsl:348',
    RemoteInput:(id,target,key,text)=>{
     sent.push([id,target,key,text])
     setTimeout(()=>paint(text,!text),40)
    }
   }}}
  })
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href)
  await p.click('.wslMore');await p.click('.liveWSL');await p.waitForFunction(()=>!!window.push)
  await p.evaluate(()=>paint())
  await p.click('#toggleChat');await p.click('.screenFallback')
  await p.waitForSelector('.connection[data-state=ready]')
  assert.deepEqual(await p.locator('.mine').allInnerTexts(),['첫 질문'])
  const input=p.locator('.compose input')
  await input.fill('두 번째 질문');await input.press('Enter')
  await p.click('#toggleChat')
  await p.waitForSelector('.running:not(.talk)')
  await p.waitForFunction(()=>document.querySelector('.xterm-rows').textContent.includes('다음 답변'))
  await p.click('#toggleChat')
  await p.waitForFunction(()=>document.querySelector('.feed').textContent.includes('다음 답변'))
  assert.deepEqual(await p.locator('.mine').allInnerTexts(),['첫 질문','두 번째 질문'])
  await p.evaluate(()=>window.lost=true)
  await input.fill('전송 금지');await p.waitForSelector('.compose .send:enabled');await input.press('Enter')
  await p.waitForFunction(()=>document.querySelector('.phase').textContent.includes('전송 전 중단'))
  assert.equal(await input.inputValue(),'전송 금지')
  await p.evaluate(()=>paint('',false,true))
  await p.waitForSelector('.compose .send:disabled')
  await input.press('Enter')
  assert.deepEqual(await p.evaluate(()=>sent),['두 번째 질문',''].map(t=>['term1','@wsl:348','opencode',t]))
  await p.evaluate(()=>window.state={key:'ok',rev:2,tool:'opencode',turns:[{me:true,text:'확장 복구'}]})
  await p.click('.screenFallback')
  await p.waitForFunction(()=>document.querySelector('.mine')?.textContent==='확장 복구')
  assert.deepEqual(errors,[])
  console.log('OpenCode without extension: wrapped footer, chat/terminal transition, send guards and direct reconnect OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
