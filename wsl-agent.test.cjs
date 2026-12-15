// Browser bridge fixture. LIVE_AO_AGENT optionally points to a standalone
// test driver that consumes one JSON call per line on stdin.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const path=require('node:path')
;(async()=>{
 const live=process.env.LIVE_AO_AGENT,fromTTY=!!process.env.AO_FROM_TTY
 const tool=process.env.AO_TEST_PI?"pi":"opencode"
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 const p=await browser.newPage({viewport:{width:1360,height:870}})
 const errors=[],calls=[]
 let processBridge,lines
 p.setDefaultTimeout(15000)
 try{
  if(live){
   processBridge=spawn('python3',[path.basename(live)],{cwd:path.dirname(live),stdio:['pipe','pipe','inherit']})
   lines=createInterface({input:processBridge.stdout})[Symbol.asyncIterator]()
  }
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(/^https?:/,r=>r.abort())
  await p.exposeFunction('aoDriver',async r=>{
   calls.push(r)
   if(live){
    processBridge.stdin.write(JSON.stringify(r)+'\n')
    const {value}=await lines.next()
    const result=JSON.parse(value)
    if(result.err)throw Error(result.err)
    return result.text
   }
   if(r.Op==='list')return [{id:'ses_demo',title:'이전 대화',updated:1797247068455}]
   if(r.Op==='resume')return {turns:[{me:true,text:'첫번째 시험'},{me:false,text:'첫번째 결과입니다.'}]}
   if(r.Op==='check')return 'CLI 확인 완료 · JSON 지원'
   if(r.Op==='open'){
    if(r.Dir!=='~/work')throw Error('WSL 작업 폴더가 없거나 접근할 수 없습니다.')
    return 'WSL · AO-Test · work'
   }
   if(r.Op==='turn')return r.Text.split(' ')[0]+' 결과입니다. 한글 응답 확인.'
  })
  await p.addInitScript(tool=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.go={main:{Console:{Load:()=>({cpu:1,memory:23,total:32}),HasAgent:async()=>false,
    OpenWSL:async()=>({ticket:'567:'+'a'.repeat(48),replay:btoa('\x1b]0;'+(tool==='pi'?'pi':'OpenCode')+'\x07\r\nTemporary screen')}),
    Agent:async()=>tool,RemoteTarget:async()=>'@wsl:567',Resize:async()=>{},Read:()=>new Promise(()=>{}),
    Write:()=>aoDriver({Op:'unexpected'}),Chat:()=>aoDriver({Op:'unexpected'}),RemoteInput:()=>aoDriver({Op:'unexpected'}),
    ListOpenCodeSessions:(Distro,Dir,Bin)=>aoDriver({Op:'list',Distro,Dir,Bin}),
    ResumeOpenCodeSession:(ID,Distro,Dir,Bin,Text)=>aoDriver({Op:'resume',ID,Distro,Dir,Bin,Text}),
    CheckWSLAgent:(Tool,Distro,Dir,Bin)=>aoDriver({Op:'check',Tool,Distro,Dir,Bin}),
    OpenWSLAgent:(ID,Tool,Distro,Dir,Bin)=>aoDriver({Op:'open',ID,Tool,Distro,Dir,Bin}),
    AgentTurn:(ID,Text,Opt)=>aoDriver({Op:'turn',ID,Text,Opt}),
    Stop:ID=>aoDriver({Op:'stop',ID})}}}
  },tool)
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href+'?wsl-agent')
  await p.waitForSelector('.canKeep .keepWSL')
  assert(!await p.isVisible('.canKeep .launchAgent'))
  if(live)await p.screenshot({path:'build/0191/start.png'})
  if(fromTTY){
   await p.click('.keepWSL')
   await p.waitForSelector('#globalTabs [data-logo="'+tool+'"]')
   await p.click('#toggleChat')
   await p.waitForFunction(()=>document.querySelector('.connection').innerText.includes('입력칸 미감지'))
   assert(await p.isDisabled('.talk .send'))
   if(live)await p.screenshot({path:'build/0191/'+tool+'-unrecognized.png'})
   await p.click('.routeBar .launchAgent[data-tool="'+tool+'"]')
  }else{
   await p.click('#agentPlus')
   if(live)await p.screenshot({path:'build/0191/picker.png'})
   assert(!await p.isVisible('#choosePiChat'))
   await p.click('#agentChoices .extraEnv summary')
   await p.click(tool==='pi'?'#choosePiChat':'#chooseWslChat')
  }
  assert.equal(await p.textContent('#wslWhich'),'command -v '+tool)
  await p.fill('#wslFolder','~/missing')
  await p.click('#openWslChat')
  await p.waitForFunction(()=>document.querySelector('#wslError').textContent.includes('폴더'))
  await p.fill('#wslFolder','~/work')
  await p.click('#checkWslCli')
  await p.waitForSelector('#wslError.passed')
  assert.match(await p.innerText('#wslError'),/CLI 확인 완료/)
  assert.equal(calls.filter(r=>r.Op==='check').length,1)
  assert.equal(await p.isVisible('#findSessions'),tool==='opencode')
  const selected=process.env.AO_RESUME_TEST||(!live&&tool==='opencode'&&fromTTY?'ses_demo':'')
  if(selected){
   assert(!calls.some(r=>r.Op==='list'))
   await p.click('#findSessions')
   await p.waitForSelector('#wslSession')
   assert.equal(await p.inputValue('#wslSession'),'')
   await p.selectOption('#wslSession',selected)
   assert(await p.isVisible('#resumeNote'))
   await p.fill('#wslFolder','~/other')
   assert(!await p.isVisible('#wslSession'))
   await p.fill('#wslFolder','~/work')
   await p.click('#findSessions')
   await p.selectOption('#wslSession',selected)
   if(live)await p.screenshot({path:'build/0194/choose.png'})
   await p.click('#openWslChat')
   await p.waitForSelector('.talk .compose input')
   const feed=p.locator('.talk .feed')
   assert.match(await feed.innerText(),/첫번째 시험/)
   assert.match(await feed.innerText(),/첫번째 결과입니다/)
   assert.equal(calls.find(r=>r.Op==='resume').Text,selected)
   assert(!calls.some(r=>r.Op==='turn'||r.Op==='unexpected'||r.Op==='stop'))
   const before=await feed.locator('.response').count()
   const input=p.locator('.talk .compose input')
   await input.fill('두번째 질문')
   await input.press('Enter')
   await feed.locator('.response').nth(before).waitFor()
   assert.match(await feed.locator('.response').last().innerText(),/두번째 결과입니다/)
   assert.equal(await feed.locator('.mine').last().innerText(),'두번째 질문')
   assert.equal(await p.locator('.globalTab.retained').count(),1)
   assert(!calls.some(r=>r.Op==='unexpected'||r.Op==='stop'))
   assert.equal(calls.filter(r=>r.Op==='turn').length,1)
   assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(localStorage)),/첫번째|두번째|~\/work|ses_demo|이전 대화/)
   assert.deepEqual(errors,[])
   if(live)await p.screenshot({path:'build/0194/resumed.png'})
   console.log('PASS OpenCode history',before,'previous answers, follow-up received')
   return
  }
  if(live)await p.screenshot({path:'build/0191/'+tool+'-setup.png'})
  await p.click('#openWslChat')
  await p.waitForSelector('.talk .compose input')
  assert.equal(await p.isVisible('.talk .connection'),false)
  assert.match(await p.innerText('.talk .agentMode'),/WSL 에이전트/)
  assert.match(await p.innerText('.talk .feed'),/WSL · AO-Test · work/)
  assert.deepEqual(calls.filter(r=>r.Op==='open').map(r=>r.Tool),[tool,tool])
  assert.equal(calls.filter(r=>r.Op==='turn').length,0)
  const input=p.locator('.talk .compose input')
  for(const word of ['첫번째','두번째']){
   await input.fill(word+' 질문')
   await input.press('Enter')
   await p.waitForFunction(word=>document.querySelector('.talk .feed').innerText.includes(word+' 결과입니다.'),word)
  }
  assert.equal(await p.locator('.feed .response').count(),2)
  assert.deepEqual(await p.locator('.feed .author').allInnerTexts(),Array(2).fill(tool==='pi'?'Pi':'OpenCode'))
  assert.deepEqual(await p.locator('.feed .mine').allInnerTexts(),['첫번째 질문','두번째 질문'])
  const turns=calls.filter(r=>r.Op==='turn')
  assert.deepEqual(turns.map(t=>t.ID),Array(2).fill(fromTTY?'term2':'term1'))
  assert(!calls.some(r=>r.Op==='unexpected'||r.Op==='stop'))
  if(fromTTY)assert.equal(await p.locator('.globalTab.retained').count(),1)
  assert.equal(turns[0].Opt.auto,false)
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(localStorage)),/첫번째|두번째|~\/work/)
  if(live)await p.screenshot({path:'build/0191/'+tool+'-agent.png'})
  assert.deepEqual(errors,[])
  console.log(tool,'WSL agent passed',live?'with CLI driver':'with UI fixture',await p.innerText('.talk .feed'))
 }catch(e){console.error(errors,await p.locator('#wslError').allTextContents(),await p.locator('.feed').allInnerTexts());throw e}
 finally{processBridge?.stdin.end();await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
