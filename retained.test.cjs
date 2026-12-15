// Run the bundled WebView code, including xterm, with the Windows bridge simulated.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 const p=await browser.newPage({viewport:{width:1650,height:940}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(5000)
 try{
  await p.route(/^https?:/,r=>r.abort())
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.sent=[];window.opened=[];window.stopped=[]
   window.go={main:{Updater:{Status:async()=>({enabled:true}),Check:async()=>'0.18.0',Restart:async()=>{window.restarted=true}},
    Console:{Load:()=>({cpu:1,memory:23,total:32}),Resize:async()=>{},Stop:async id=>stopped.push(id),
    Agent:async()=>'',RemoteTarget:async()=>'@wsl:21',Write:async(...args)=>sent.push(args),
    Read:()=>new Promise(()=>{}),OpenWSL:async(id,ticket,cols)=>{
     opened.push([id,ticket])
     const first=id==='term1'
     const rows=first?['  ┃','  ┃  이전 질문','  ┃','','    비공개 답변','   ▣ Build · local','','  ┃','  ┃  Ask anything… "demo"','  ┃','  ┃  Build  demo','  ╹','tab agents  ctrl+p commands']:
      ['╭─ thinking high ──────────╮','│                          │','╰──────────────────────────╯']
     // Force a wrapped right sidebar at the editor and footer, including
     // during replay. Its continuation must not become an input or answer.
     const side=row=>'│ Other panel'+(row.includes('Ask anything')||row.includes('commands')?' '.repeat(Math.max(0,cols-50))+'EXCLUDED':'')
     const frame='\x1b[?2004h\x1b[2J\x1b[H'+rows.map(row=>first?row+'\x1b[38G'+side(row):row+'\x1b[33GFiles').join('\r\n')+'\x1b[6n'
     return {ticket:ticket||(first?'123:'+'a'.repeat(48):'456:'+'b'.repeat(48)),replay:btoa(String.fromCharCode(...new TextEncoder().encode(frame)))}
    }}}}
  })
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href+'?retained')
  await p.waitForSelector('.keepWSL')
  assert(await p.isVisible('.keepWSL'))
  await p.evaluate(()=>document.fonts.ready)
  assert.deepEqual(await p.evaluate(()=>[document.querySelector('header').offsetHeight,
   [...document.fonts].some(f=>f.family==='Pretendard'&&f.status==='loaded'),
   ...['#taskPane input','#noteName','#note'].map(q=>getComputedStyle(document.querySelector(q)).fontSize)]),[36,true,'12px','12px','12px'])
  assert.deepEqual(await p.evaluate(()=>opened),[])
  assert(await p.isVisible('.start:has-text("일반 터미널")'))
  await p.click('.keepWSL')
  await p.waitForSelector('#panelTabs [data-logo="opencode"]')
  await p.click('#toggleChat')
  await p.waitForSelector('.talk .connection[data-state=ready]')
  assert.match(await p.innerText('.feed .mine'),/이전 질문/)
  assert.match(await p.innerText('.feed .response'),/비공개 답변/)
  assert.doesNotMatch(await p.innerText('.feed'),/Other panel|EXCLUDED/)
  await p.click('.talk .connection')
  await p.uncheck('#autoPane')
  assert.match(await p.innerText('#paneResult'),/입력칸 감지/)
  await p.selectOption('#provider','opencode')
  await p.fill('#labelName','테스트')
  await p.click('#applyLabel')
  await p.click('#options')
  await p.click('#larger')
  await p.keyboard.press('Escape')
  const size=await p.innerText('#size')
  await p.click('#right')
  await p.waitForSelector('.start:visible')
  assert.equal((await p.evaluate(()=>opened)).length,1)
  await p.click('.keepWSL:visible')
  await p.waitForSelector('#panelTabs [data-logo="omp"]')
  await p.click('#toggleChat')
  await p.waitForFunction(()=>document.querySelectorAll('.talk .connection[data-state=ready]').length===2,null,{timeout:3500})
  await p.click('#releaseInfo')
  p.once('dialog',d=>d.accept())
  await p.click('#restartUpdate')
  await p.waitForFunction(()=>window.restarted)
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(localStorage)),/비공개 답변|이전 질문/)
  assert.deepEqual(await p.evaluate(()=>sent),[])
  await p.reload()
  await p.waitForFunction(()=>document.querySelectorAll('.talk .connection[data-state=ready]').length===2,null,{timeout:3500})
  assert.deepEqual(await p.evaluate(()=>opened),[['term1','123:'+'a'.repeat(48)],['term2','456:'+'b'.repeat(48)]])
  assert.deepEqual(await p.evaluate(()=>sent),[])
  assert.equal(await p.locator('.globalTab.retained').count(),2)
  await p.click('.globalTab.retained:has-text("테스트")')
  assert.equal(await p.innerText('#size'),size)
  assert.match(await p.innerText('.feed .mine'),/이전 질문/)
  await p.locator('.talk .connection').first().click()
  assert.equal(await p.isChecked('#autoPane'),false)
  await p.keyboard.press('Escape')
  assert.deepEqual(errors,[])
  console.log('Two WSL splits, OpenCode side panel, OMP status box, preserved font, manual crop, restart and no input on replay OK')
 }catch(e){await p.locator('.connection').first().click({timeout:500}).catch(()=>{});console.error(await p.textContent('#paneResult'),await p.textContent('#panePreview'));console.error(errors,await p.evaluate(()=>[window.opened,...Array.from(document.querySelectorAll('.connection'),n=>n.textContent),localStorage.getItem('ao.local.panels.v1')?.slice(-580)]));throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
