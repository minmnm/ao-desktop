// Browser bridge fixture. LIVE_AO_AGENT optionally points to a standalone
// test driver that consumes one JSON call per line on stdin.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const {spawn}=require('node:child_process')
const {createInterface}=require('node:readline')
const path=require('node:path')
;(async()=>{
 const live=process.env.LIVE_AO_AGENT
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
   if(r.Op==='open'){
    if(r.Dir!=='~/work')throw Error('WSL 작업 폴더가 없거나 접근할 수 없습니다.')
    return 'WSL · AO-Test · work'
   }
   if(r.Op==='turn')return r.Text.split(' ')[0]+' 결과입니다. 한글 응답 확인.'
  })
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.go={main:{Console:{Load:()=>({cpu:1,memory:23,total:32}),HasAgent:async()=>false,
    OpenWSLAgent:(ID,Tool,Distro,Dir,Bin)=>aoDriver({Op:'open',ID,Tool,Distro,Dir,Bin}),
    AgentTurn:(ID,Text,Opt)=>aoDriver({Op:'turn',ID,Text,Opt}),
    Stop:ID=>aoDriver({Op:'stop',ID})}}}
  })
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href+'?wsl-agent')
  await p.click('#agentPlus')
  if(live)await p.screenshot({path:'build/0190/picker.png'})
  await p.click(tool==='pi'?'#choosePiChat':'#chooseWslChat')
  assert.equal(await p.textContent('#wslWhich'),'command -v '+tool)
  await p.fill('#wslFolder','~/missing')
  await p.click('#openWslChat')
  await p.waitForFunction(()=>document.querySelector('#wslError').textContent.includes('폴더'))
  await p.fill('#wslFolder','~/work')
  if(live)await p.screenshot({path:'build/0190/'+tool+'-setup.png'})
  await p.click('#openWslChat')
  await p.waitForSelector('.talk .compose input')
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
  assert.deepEqual(turns.map(t=>t.ID),['term1','term1'])
  assert.equal(turns[0].Opt.auto,false)
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(localStorage)),/첫번째|두번째|~\/work/)
  if(live)await p.screenshot({path:'build/0190/'+tool+'-agent.png'})
  assert.deepEqual(errors,[])
  console.log(tool,'WSL agent passed',live?'with CLI driver':'with UI fixture',await p.innerText('.talk .feed'))
 }catch(e){console.error(errors,await p.locator('#wslError').allTextContents(),await p.locator('.feed').allInnerTexts());throw e}
 finally{processBridge?.stdin.end();await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
