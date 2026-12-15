const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
 const p=await browser.newPage({viewport:{width:1400,height:850}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.stack))
 p.setDefaultTimeout(5500)
 await p.route(/^https?:/,r=>r.abort())
 await p.addInitScript(()=>{
  Object.defineProperty(navigator,'platform',{value:'Win32'})
  window.streams={};window.events=[];window.finish={}
  window.go={main:{Console:{
   Load:()=>({cpu:1,memory:2,total:32}),Resize:async()=>{},Read:()=>new Promise(()=>{}),
   Stop:async id=>events.push('stop '+id),Write:async id=>events.push('write '+id),OpenWSL:()=>{},
   OpenLiveWSL:async id=>{
    streams[id]={key:id,rev:1,tool:id==='term1'?'pi':'omp',turns:[],busy:false}
    return {ticket:'live:123:'+id.at(-1).repeat(48)}
   },
   LiveState:(id,rev)=>streams[id].rev===rev?'':JSON.stringify(streams[id]),
   LiveSend:(id,key,text)=>{
    events.push([id,key,text])
    return new Promise(resolve=>{finish[id]=()=>{
     const s=streams[id];s.turns.push({me:true,text});s.rev++;s.busy=true
     delete finish[id];resolve()
    }})
   }
  }}}
  window.answer=(id,text)=>{
   const s=streams[id];s.turns.push({me:false,text});s.busy=false;s.rev++
  }
 })
 const click=s=>p.click(s)
 const open=async()=>{await click('.wslMore:visible');await click('.liveWSL:visible');await click('#toggleChat')
  await p.waitForFunction(()=>document.querySelector('.talk .agentMode')?.textContent.includes('직접 연결'))}
 const tab=n=>'#panelTabs [data-tab=term'+n+']',page=n=>'.pageTab[data-page="'+n+'"]'
 const draft='.talk:visible .compose input'
 const drag=async(a,b)=>{
  const r=await p.locator(a).boundingBox(),t=await p.locator(b).boundingBox()
  await p.mouse.move(r.x+16,r.y+r.height/2);await p.mouse.down()
  await p.mouse.move(t.x+t.width/2,t.y+t.height/2,{steps:12})
  await p.waitForSelector('.dropGuide:visible');await p.mouse.up()
 }
 const ask=async text=>{await p.fill(draft,text);await p.waitForSelector('.talk:visible .send:enabled');await p.press(draft,'Enter')}
 try{
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href)
  await open();await p.fill(draft,'첫 초안')
  await click('#addTab');await open();await p.fill(draft,'다른 초안')
  await drag(tab(2),tab(1))
  assert.deepEqual(await p.locator('.globalTab').evaluateAll(els=>els.map(e=>e.dataset.tab)),['term2','term1'])
  await click('#newPage');await click(page(0));await drag(tab(2),page(1))
  await p.waitForSelector(page(1)+'[aria-selected=true]')
  assert.equal(await p.inputValue(draft),'다른 초안')
  assert.deepEqual(await p.locator('#termList .treePage').allInnerTexts(),['작업 1 · 1','작업 2 · 2'])
  await click('[data-term=term1]')
  assert.equal(await p.inputValue(draft),'첫 초안')
  const expected=[]
  for(let i=1;i<=8;i++){
   for(const n of [1,2]){
    await click('[data-term=term'+n+']')
    const id='term'+n,text=id+' 질문 '+i
    await ask(text);expected.push([id,id,text])
    // A user immediately switches to the terminal before native send resolves.
    await click('#toggleChat')
    await p.evaluate(id=>finish[id](),id)
    await p.waitForSelector('[data-id='+id+'].running:not(.talk)')
    await click('#toggleChat')
    await p.fill(draft,id+' 초안 '+i)
   }
   await click('#kanbanBtn')
   await p.waitForFunction(()=>document.querySelectorAll('.m1 .liveRun').length===2)
   await p.evaluate(i=>{
    for(const n of [2,1])answer('term'+n,'응답 '+n+' 차례 '+i)
   },i)
   await p.waitForFunction(()=>document.querySelectorAll('.m2 .liveRun').length===2)
   assert.equal(await p.locator('.liveRun').count(),2)
   for(const n of [1,2]){
    const id='term'+n
    assert.equal(await p.innerText('[data-run='+id+'] .runText'),id+' 질문 '+i)
    await click('[data-run='+id+']')
    await p.waitForSelector('.talk:visible .response:nth-of-type('+(i*2)+')')
    assert.equal(await p.inputValue(draft),id+' 초안 '+i)
    assert.equal(await p.locator('.talk:visible .mine').count(),i)
    assert.match(await p.locator('.talk:visible .response').last().innerText(),new RegExp('응답 '+n+' 차례 '+i))
    await p.evaluate(()=>{for(let j=0;j<10;j++)document.getElementById('toggleChat').click()})
    assert.equal(await p.inputValue(draft),id+' 초안 '+i)
    await click('#kanbanBtn')
   }
   await click('#terminalView')
  }
  assert.deepEqual(await p.evaluate(()=>events),expected)
  assert.doesNotMatch(await p.evaluate(()=>JSON.stringify(localStorage)),/질문|초안|응답/)
  assert.deepEqual(errors,[])
  console.log('16 delayed sends across workspaces, 192 chat/terminal switches, tab reorder and migration, 2 latest cards, drafts and routing OK')
 }catch(e){console.error(errors,await p.locator('.liveRun').allInnerTexts(),await p.locator('.globalTab').allInnerTexts());throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
