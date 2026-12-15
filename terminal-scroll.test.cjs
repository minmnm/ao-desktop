// Real bundled xterm, synthetic ConPTY stream. No CLI account or network.
const {chromium}=require('playwright')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
 for(const scale of [1,1.25]){
  const p=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:scale})
  p.setDefaultTimeout(6500)
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(/^https?:/,route=>route.abort())
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.keys=[];window.sizes=[];window.calls=0;window.peak=0
   window.go={main:{Console:{
    WindowsBuild:async()=>22631,Agent:async()=>'claude',Load:()=>({cpu:1,memory:1,total:16}),
    Start:async(id,c,r)=>sizes.push([c,r]),Stop:async()=>{},
    Read:()=>new Promise(resolve=>window.reader=resolve),
    Write:async(id,t)=>keys.push(t),
    Resize:async(id,c,r)=>{
     window.peak=Math.max(peak,++window.calls)
     if(window.hold)await new Promise(r=>window.resumeSize=r)
     sizes.push([c,r]);window.calls--
    }
   }}}
   window.grid=()=>document.querySelector('.xterm-rows')
   window.topLine=()=>grid().firstElementChild.textContent.trim()
  })
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href)
  await p.click('#power')
  const send=async text=>{
   await p.waitForFunction(()=>!!window.reader)
   await p.evaluate(t=>{
    const read=window.reader;delete window.reader
    read(btoa(String.fromCharCode(...new TextEncoder().encode(t))))
   },text)
   await p.waitForFunction(()=>!!window.reader)
  }
  const checkBounds=async()=>{
   const status=await p.evaluate(()=>{
    const screen=grid().closest('.xterm-screen'),x=screen.closest('.xterm')
    const r=screen.getBoundingClientRect(),host=x.parentElement.getBoundingClientRect()
    const outer=[x,x.parentElement,x.closest('.shell'),x.closest('.dv-view')]
    return {left:r.left-host.left,top:r.top-host.top,right:host.right-r.right,bottom:host.bottom-r.bottom,
     moved:outer.some(e=>e.scrollTop||e.scrollLeft),rows:grid().children.length,pty:sizes.at(-1)}
   })
   assert(!status.moved&&status.left===14&&status.top===14&&status.right>=5&&status.bottom>=5,JSON.stringify(status))
   assert.equal(status.rows,status.pty[1])
  }
  const block=(start,count)=>Array.from({length:count},(_,i)=>'row '+(i+start)+' │ 한글 · Claude Code').join('\r\n')
  await send('\x1b]0;Claude Code\x07'+block(100,200))
  await p.waitForFunction(()=>grid().textContent.includes('row 299'))
  await checkBounds()
  const screen=p.locator('.xterm-screen').first()
  await screen.hover()
  const up=async()=>{
   const at=await p.evaluate(()=>topLine())
   await p.mouse.wheel(0,-300)
   await p.waitForFunction(before=>parseInt(topLine().slice(4))<parseInt(before.slice(4)),at)
   await checkBounds()
  }
  await up()
  await send('\x1b[?1003h\x1b[?1006h')
  await up()
  const anchored=await p.evaluate(()=>topLine())
  await p.mouse.move(420,320)
  await send('\r\n'+block(300,55))
  await send('\x1b[?2026h\x1b[H\x1b[2J'+block(400,25)+'\x1b[?2026l')
  const field=p.locator('.xterm-helper-textarea').first()
  await field.evaluate(el=>{el.blur();el.focus()})
  await p.waitForFunction(()=>window.keys.some(t=>t.includes('[<35;')))
  assert.equal(await p.evaluate(()=>topLine()),anchored)
  assert(!await p.evaluate(()=>keys.some(t=>t.includes('[<64;'))))
  await field.press('a')
  await p.waitForFunction(()=>topLine().startsWith('row 400'))
  await send('\x1b[?1003l\x1b[?1006l')
  await up()
  await field.evaluate(el=>el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'한'})))
  await p.waitForFunction(()=>topLine().startsWith('row 400')&&keys.includes('한'))
  // While resize #1 is in flight, only the newest geometry should be queued.
  await p.evaluate(()=>window.hold=true)
  await p.setViewportSize({width:1210,height:800})
  await p.waitForFunction(()=>!!window.resumeSize)
  const beforeResize=await p.evaluate(()=>grid().closest('.shell').clientHeight)
  await p.setViewportSize({width:1320,height:850})
  await p.waitForFunction(h=>grid().closest('.shell').clientHeight===h+50,beforeResize)
  await p.setViewportSize({width:1540,height:944})
  await p.waitForFunction(h=>grid().closest('.shell').clientHeight===h+144,beforeResize)
  await p.evaluate(()=>{window.hold=false;window.resumeSize()})
  await p.waitForFunction(()=>calls===0&&sizes.at(-1)[1]===grid().children.length)
  assert.equal(await p.evaluate(()=>peak),1)
  await checkBounds()
  const cols=await p.evaluate(()=>sizes.at(-1)[0])
  // Each sample consumes four cells. The final mark belongs in the last
  // column. An incorrect wcwidth wraps it or leaves a gap before the edge.
  const samples=['abcd','한글','🚀🧠','한글','👩‍💻한','ＡＢ','│──│']
  await send('\x1b[H\x1b[2J'+samples.map(word=>word+'.'.repeat(cols-5)+'\x1b[31m#\x1b[0m').join('\r\n'))
  await p.waitForFunction(()=>topLine().startsWith('abcd'))
  const offsets=await p.evaluate(n=>Array.from(grid().children).slice(0,n).map(row=>{
   const end=row.lastElementChild
   return end?.textContent==='#'?row.getBoundingClientRect().right-end.getBoundingClientRect().right:null
  }),samples.length)
  assert(offsets.every(offset=>offset!==null&&Math.abs(offset)<2),JSON.stringify({scale,cols,offsets}))
  // Alternate screen programs such as k9s must still receive the wheel.
  await send('\x1b[?1049h\x1b[?1000h\x1b[?1006h\x1b[Hfull screen')
  await p.waitForFunction(()=>topLine().includes('full screen'))
  await screen.hover();await p.mouse.wheel(0,-220)
  await p.waitForFunction(()=>keys.some(t=>t.includes('[<64;')))
  assert.deepEqual(errors,[])
  console.log('Terminal scroll, mouse reports, resize and last-column offsets',scale,offsets)
  await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
