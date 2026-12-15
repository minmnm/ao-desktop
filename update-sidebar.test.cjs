// Exercise the real bundle with an offline Windows updater and simulated sleep.
const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  const p=await b.newPage({viewport:{width:1360,height:850}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.setDefaultTimeout(6500)
  await p.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()})
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   const now=Date.now
   window.offset=0;Date.now=()=>now()+offset
   window.checks=0;window.restarts=0
   window.runtime={WindowIsMaximised:async()=>false,EventsOn:(name,fn)=>{
    if(name==='ao:update-available')window.announce=fn
   }}
   window.go={main:{
    Console:{Load:async()=>({cpu:23,memory:54,total:32})},
    Updater:{
     Status:async()=>({enabled:false,pending:''}),SetAutomatic:async()=>{},
     Check:async()=>{
      if(++checks===1)return ''
      announce('0.20.6')
      return new Promise((resolve,reject)=>{window.finish=resolve;window.fail=reject})
     },
     Restart:async()=>{restarts++}
    }
   }}
  })
  const url=pathToFileURL(process.cwd()+'/preview.html').href
  const shot=async name=>{
   if(!process.env.AO_SHOTS)return
   await p.mouse.move(0,0)
   await p.screenshot({path:process.env.AO_SHOTS+'/'+name+'.png'})
  }
  const wake=ms=>p.evaluate(n=>{offset+=n;window.dispatchEvent(new Event('focus'))},ms)
  const click=s=>p.click('#'+s),esc=()=>p.keyboard.press('Escape')
  await p.goto(url)
  await p.waitForSelector('.start')
  assert.equal(await p.locator('footer').count(),0)
  await wake(3600000)
  assert.equal(await p.evaluate(()=>checks),0)
  assert(!await p.isVisible('#updateCallout'))
  await click('releaseInfo');await click('autoUpdate')
  await p.waitForSelector('#checkUpdate:enabled')
  await esc()
  assert.equal(await p.evaluate(()=>checks),1)
  await wake(14*60000)
  assert.equal(await p.evaluate(()=>checks),1)
  await wake(60000)
  await p.waitForSelector('#updateCallout')
  assert.match(await p.innerText('#updateDetail'),/다운로드/)
  assert(!await p.isVisible('#updateAction'))
  await wake(30*60000)
  assert.equal(await p.evaluate(()=>checks),2)
  await p.evaluate(()=>fail(new Error('failed verification')))
  await p.waitForSelector('#updateAction:visible')
  assert.match(await p.innerText('#updateAction'),/다시 시도/)
  await click('updateAction')
  assert.equal(await p.evaluate(()=>checks),3)
  await p.evaluate(()=>finish('0.20.6'))
  await p.waitForSelector('#releaseInfo.ready')
  assert.match(await p.innerText('#updateAction'),/지금 재시작/)
  assert.match(await p.innerText('#updateDetail'),/0\.20\.6/)
  await shot('ready')
  await click('side')
  assert(await p.isVisible('#side.ready'))
  await click('side')
  await p.setViewportSize({width:920,height:660})
  await p.locator('#sidebarResize').press('Home')
  for(let i=0;i<10;i++)await p.locator('#sidebarResize').press('ArrowLeft')
  await shot('narrow')
  for(const id of ['work','sidebar','sidebarResize']){
   assert.equal(await p.locator('#'+id).evaluate(el=>el.getBoundingClientRect().bottom),660)
  }
  for(const id of ['updateCallout','updateAction','updateMore','releaseInfo','storageBtn','keys','appearance']){
   assert(await p.locator('#'+id).evaluate(el=>{
    const r=el.getBoundingClientRect()
    return el.scrollWidth<=el.clientWidth+1&&el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))
   }),id)
  }
  await click('updateMore')
  assert(await p.isVisible('#restartUpdate'))
  await shot('info')
  await esc()
  p.once('dialog',d=>d.dismiss())
  await click('updateAction')
  assert.equal(await p.evaluate(()=>restarts),0)
  p.once('dialog',d=>d.accept())
  await click('updateAction')
  await p.waitForFunction(()=>restarts===1)
  await click('dismissUpdate')
  assert(!await p.isVisible('#updateCallout'))
  await click('releaseInfo')
  assert(await p.isVisible('#restartUpdate'))
  await esc()
  await wake(3600000)
  assert.equal(await p.evaluate(()=>checks),3)
  await p.reload()
  await click('releaseInfo')
  await click('autoUpdate')
  await p.waitForSelector('#checkUpdate:enabled')
  await click('autoUpdate')
  await p.waitForSelector('#checkUpdate:disabled')
  await wake(3600000)
  assert.equal(await p.evaluate(()=>checks),1)
  // No focus event or user interaction. Run the actual interval and make
  // sure that a prepared update stops all further scheduled checks.
  const idle=await b.newPage({viewport:{width:1360,height:850},deviceScaleFactor:2})
  idle.on('pageerror',e=>errors.push(e.message))
  await idle.route(/^https?:/,r=>{errors.push(r.request().url());return r.abort()})
  await idle.clock.install()
  await idle.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.checks=0
   window.go={main:{
    Console:{Load:async()=>({cpu:23,memory:54,total:32})},
    Updater:{Status:async()=>({enabled:true}),Check:async()=>++checks===1?'':'0.20.6',Restart:async()=>{}}
   }}
  })
  await idle.goto(url)
  await idle.waitForSelector('#checkUpdate:enabled',{state:'attached',timeout:4000})
  assert.equal(await idle.evaluate(()=>checks),1)
  await idle.clock.fastForward(14*60000)
  assert.equal(await idle.evaluate(()=>checks),1)
  await idle.clock.fastForward(60000)
  assert.equal(await idle.evaluate(()=>checks),2)
  assert(await idle.isVisible('#updateCallout'))
  await idle.clock.fastForward(30*60000)
  assert.equal(await idle.evaluate(()=>checks),2)
  if(process.env.AO_SHOTS){
   const box=await idle.locator('#updateCallout').boundingBox()
   const rail=await idle.locator('#sidebar').boundingBox()
   await idle.screenshot({clip:{x:0,y:box.y-46,width:rail.width,height:850-box.y+46},path:process.env.AO_SHOTS+'/notice.png'})
  }
  assert.deepEqual(errors,[])
  console.log('Opt-in, sleep, throttling, verification, retry, restart, dismissal and minimum sidebar OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
