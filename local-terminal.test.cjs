// Windows exposes the same API whether or not a Linux distribution is installed.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.setDefaultTimeout(6000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(/^https?:/,r=>r.abort())
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.calls=[];window.readers={}
   const unexpected=()=>{calls.push('WSL');throw Error('No distribution')}
   window.runtime={WindowMinimise(){},WindowToggleMaximise(){},WindowIsMaximised:async()=>false,Quit(){}}
   window.go={main:{Console:{
    Load:()=>({cpu:18,memory:43,total:32}),Resize:async()=>{},Stop:async()=>{},Write:async()=>{},
    Start:async id=>calls.push(id),Read:id=>new Promise(resolve=>readers[id]=resolve),
    Agent:async()=>'',RemoteTarget:async()=>'',HasAgent:async()=>true,
    OpenWSL:unexpected,OpenLiveWSL:unexpected,OpenWSLAgent:unexpected
   }}}
  })
  const shot=async name=>{
   if(!process.env.AO_SHOTS)return
   await p.mouse.move(0,0);await p.waitForTimeout(260)
   await p.screenshot({path:process.env.AO_SHOTS+'/'+name+'.png'})
  }
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href+'?windows-start')
  await p.waitForSelector('.start')
  assert(await p.locator('body:not(.paper)').count())
  assert(await p.isVisible('.keepWSL')&&!await p.isVisible('.liveWSL'))
  assert.equal(await p.innerText('.keepWSL'),'WSL')
  const primary=await p.locator('.start').boundingBox(),wsl=await p.locator('.keepWSL').boundingBox()
  assert(wsl.y>=primary.y+primary.height&&wsl.height<primary.height&&wsl.width<primary.width/2)
  assert.equal(await p.locator('.startButtons button').first().getAttribute('class'),'start')
  assert.deepEqual(await p.evaluate(()=>calls),[])
  const selected=p.locator('#termList .session[aria-current=true]')
  assert.equal(await selected.evaluate(el=>getComputedStyle(el).boxShadow),'none')
  assert.equal(await selected.evaluate(el=>getComputedStyle(el).borderLeftWidth),'0px')
  // Fade only the decoration. Text and interaction targets must stay opaque.
  const [band,mask,dividers]=await selected.evaluate(el=>[
   getComputedStyle(el).backgroundImage,getComputedStyle(el).maskImage,
   getComputedStyle(document.querySelector('#stages'),'::after').maskImage])
  assert.match(band,/linear-gradient/)
  assert.equal(mask,'none')
  assert.match(dividers,/linear-gradient/)
  const grip=p.locator('#sidebarResize')
  const opacity=()=>grip.evaluate(el=>getComputedStyle(el,'::after').opacity)
  await p.mouse.move(0,0)
  assert.equal(await opacity(),'0')
  await grip.hover()
  await p.waitForFunction(()=>getComputedStyle(document.getElementById('sidebarResize'),'::after').opacity==='1')
  // Header styles leave the tab strip and Windows drag target in place.
  const brand=p.locator('#projectButton')
  const barSize=()=>p.evaluate(()=>[document.querySelector('header').offsetHeight,
   document.querySelector('#sidebarResize').getBoundingClientRect().top,
   document.querySelector('#pageTabs').getBoundingClientRect().left])
  const base=await barSize()
  assert.deepEqual(base.slice(0,2),[36,36])
  assert.equal((await brand.locator('svg[aria-label=AO]').boundingBox()).width,23)
  await shot('windows')
  for(const mark of ['mono','name','compact']){
   await brand.click()
   await p.click('#brandOptions [data-mark='+mark+']')
   assert.equal(await p.getAttribute('#brandOptions [aria-pressed=true]','data-mark'),mark)
   await p.keyboard.press('Escape')
   assert.equal(await brand.locator('svg[aria-label=AO]').isVisible(),mark==='compact')
   assert.equal(await brand.locator('.monogram').isVisible(),mark==='mono')
   assert.deepEqual(await barSize(),base)
   if(mark==='name'){
    await p.reload()
    await p.waitForSelector('body[data-mark='+mark+'] #projectButton')
    await p.click('#side')
    assert(!await brand.isVisible())
    await p.click('#side')
    assert(await brand.isVisible())
   }
  }
  await p.click('.wslMore')
  assert(await p.isVisible('.keepWSL')&&await p.isVisible('.liveWSL'))
  await shot('optional')
  await p.keyboard.press('Escape')
  assert(!await p.isVisible('.liveWSL'))
  await p.click('.aiStart')
  assert(await p.isVisible('#agentChoices>button:first-child'))
  assert(!await p.isVisible('#chooseWslChat'))
  await shot('picker')
  await p.keyboard.press('Escape')
  await p.click('.start')
  await p.waitForFunction(()=>readers.term1)
  const write=async id=>p.evaluate(id=>readers[id](btoa('Microsoft Windows\r\n\r\nC:\\Users\\AO> ')),id)
  await write('term1')
  await p.waitForSelector('.shell.running')
  await p.click('#toggleChat')
  assert(!await p.isVisible('.launchAgent'))
  assert.doesNotMatch(await p.innerText('body'),/WSL/)
  await p.click('#toggleChat')
  await p.click('#right')
  await p.waitForSelector('.start:visible')
  await shot('split')
  await p.click('#power')
  await p.waitForFunction(()=>readers.term2)
  await write('term2')
  assert.deepEqual(await p.evaluate(()=>calls),['term1','term2'])
  await p.waitForFunction(()=>[...document.querySelectorAll('.shell.running .xterm-rows')].filter(el=>el.textContent.includes('Microsoft Windows')).length===2)
  for(const light of [true,false,true]){
   await p.click('#appearance')
   assert.equal(await p.locator('body.paper').count(),Number(light))
   const panels=await p.locator('#dock .dv-groupview').evaluateAll(groups=>groups.map(group=>[
    getComputedStyle(group).borderRadius,getComputedStyle(group,'::after').borderRadius,
    getComputedStyle(group.querySelector('.shell')).backgroundColor,
    group.querySelector('.xterm-rows').textContent.includes('Microsoft Windows')
   ]))
   const expected=['14px','14px',light?'rgb(255, 255, 255)':'rgb(32, 33, 35)',true]
   assert.deepEqual(panels,[expected,expected])
   assert.deepEqual(await p.evaluate(()=>calls),['term1','term2'])
  }
  await p.reload()
  await p.waitForSelector('.start')
  assert(await p.locator('body.paper').count())
  assert.equal(await p.locator('.start:visible').count(),2)
  await shot('light-start')
  for(const width of [1440,1100,920]){
   await p.setViewportSize({width,height:680})
   for(const selector of ['#terminalView','#kanbanBtn','#toggleChat','#appearance','.start','#options','#winClose']){
    assert(await p.locator(selector).first().evaluate(el=>{
     const {x,y,width,height}=el.getBoundingClientRect()
     return width>0&&height>0&&el.contains(document.elementFromPoint(x+width/2,y+height/2))
    }),width+' '+selector)
   }
  }
  assert.deepEqual(await p.evaluate(()=>calls),[])
  assert.deepEqual(errors,[])
  console.log('Local-only launch, split, agent picker, no implicit WSL call, theme and narrow window OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
