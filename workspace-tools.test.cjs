const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const {recentActivity,recordActivity}=await import('./ui/timeline.js')
 const {watchLimit}=await import('./ui/load-alerts.js')
 const {geometry}=await import('./ui/presets.js')
 const a={},b={}
 for(let i=0;i<280;i++){
  recordActivity(a,'term1','pi','running',i*100)
  recordActivity(a,'term1','pi','running',i*100+2)
  recordActivity(a,'term1','pi','done',i*100+50)
 }
 assert.equal(recentActivity(a,15,29000).length,256)
 assert.equal(recentActivity(b,15,29000).length,0)
 assert.equal(recentActivity(a,480,9*3600000).length,0)
 const alarm={}
 for(let i=0;i<=8;i++)assert.equal(watchLimit(alarm,91,90,i*1200),false)
 assert(watchLimit(alarm,90,90,10800))
 assert(!watchLimit(alarm,91,90,12000))
 assert(!watchLimit(alarm,80,90,13200))
 assert(!watchLimit(alarm,91,90,14400))
 assert(!watchLimit(alarm,91,90,30000))
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
 const p=await browser.newPage({viewport:{width:1150,height:740}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(7000)
 await p.route(/^https?:/,r=>r.abort())
 await p.addInitScript(()=>{
  Object.defineProperty(navigator,'platform',{value:'Win32'})
  window.events=[];window.polls=0
  window.revision={key:'session',rev:1,tool:'pi',busy:false,turns:[]}
  window.go={main:{Console:{
   Load:async()=>({cpu:18,memory:31,total:32}),Start:async id=>events.push('start '+id),
   Stop:async id=>events.push('stop '+id),Resize:async()=>{},Read:()=>new Promise(()=>{}),
   Write:async()=>events.push('write'),OpenWSL:async()=>{throw Error('unexpected open')},
   OpenLiveWSL:async id=>{events.push('live '+id);return {ticket:'live:111:'+'a'.repeat(48)}},
   LiveState:async(id,rev)=>{polls++;return rev===revision.rev?'':JSON.stringify(revision)}
  }}}
 })
 const click=s=>p.click(s),exit=()=>p.keyboard.press('Escape')
 const presets=async()=>{await click('#options');await click('#showPresets')}
 const save=async name=>{
  await presets();await p.fill('#presetName',name);await click('#presetForm button')
  assert.equal(await p.innerText('#presetMessage'),'현재 배치를 저장했어요.')
  await exit()
 }
 await p.goto(pathToFileURL(process.cwd()+'/preview.html').href)
 await save('기본')
 await click('.wslMore');await click('.liveWSL')
 await click('#toggleChat')
 await p.waitForSelector('.agentMode:visible')
 await p.fill('.compose input','개인 초안')
 await p.evaluate(()=>Object.assign(revision,{busy:true,rev:2,turns:[{me:true,text:'개인 질문'}]}))
 await p.waitForSelector('.feed .mine')
 await click('#kanbanBtn')
 await p.evaluate(()=>{revision.rev++;revision.busy=false;revision.turns.push({from:'pi',text:'비공개 작업 결과'})})
 await p.waitForFunction(()=>document.querySelector('#termList .state').textContent.includes('완료'))
 assert(!await p.locator('.feed .response').count())
 await click('#terminalView')
 await p.waitForSelector('.feed .response')
 assert.match(await p.innerText('.feed'),/비공개 작업 결과/)
 await click('#showTimeline')
 assert.equal(await p.locator('.activityEvent').count(),1)
 assert.match(await p.innerText('#timeline'),/완료/)
 assert.doesNotMatch(await p.innerText('#timeline'),/개인 질문|비공개 작업 결과|개인 초안/)
 await click('[data-span="60"]')
 assert.equal(await p.locator('.timelineCpu').count(),0)
 await exit()
 await click('#right')
 await p.dblclick('.pageTab')
 await p.fill('#pageName','개인 탭 이름')
 await click('#applyPage')
 await save('검토')
 await click('#newPage');await save('발행')
 await presets()
 const data=JSON.parse(await p.evaluate(()=>localStorage.getItem('ao.presets.1')))
 assert.doesNotMatch(JSON.stringify(data),/개인 질문|비공개 작업 결과|개인 초안|개인 탭 이름|live:111/)
 assert.equal(data[0].state.pages.length,2)
 const bad=structuredClone(data[0].state)
 bad.pages[0].layout.grid.root.data[0].data.views=['term99']
 assert.throws(()=>geometry(bad))
 await click('[aria-label="검토 적용"]')
 await p.waitForSelector('#presets',{state:'hidden'})
 assert.equal(await p.locator('.pageTab').count(),1)
 assert.equal(await p.getAttribute('.pageTab','aria-label'),'개인 탭 이름')
 assert.equal(await p.locator('.content:visible').count(),2)
 assert.equal(await p.inputValue('.talk .compose input'),'개인 초안')
 await click('[data-tab="term2"]')
 await click('.start:visible')
 await presets()
 await click('[aria-label="기본 적용"]')
 assert.match(await p.innerText('#presetMessage'),/작업이 빠지는/)
 assert.deepEqual(await p.evaluate(()=>events),['live term1','start term2'])
 await click('[aria-label="발행 적용"]')
 await p.waitForSelector('#presets',{state:'hidden'})
 const count=await p.evaluate(()=>polls)
 await p.waitForTimeout(2200)
 const delta=await p.evaluate(()=>polls)-count
 assert(delta>0&&delta<=4,'background checks '+delta)
 await p.evaluate(()=>{revision.rev++;revision.turns.push({from:'pi',text:'복귀 후 최신 답변'})})
 await click('.pageTab:first-child')
 await p.waitForFunction(()=>document.querySelector('.feed')?.innerText.includes('복귀 후 최신 답변'))
 assert.equal(await p.locator('.content:visible').count(),2)
 assert.deepEqual(await p.evaluate(()=>events),['live term1','start term2'])
 await presets()
 p.once('dialog',d=>d.accept())
 await click('[aria-label="검토 삭제"]')
 assert.equal(await p.locator('.presetItem').count(),2)
 await exit()
 assert.deepEqual(errors,[])
 console.log('Timed alerts, project isolation, retention cap, live layout switches, draft, background answer and preset removal OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
