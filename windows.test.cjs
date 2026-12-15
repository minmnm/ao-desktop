const {chromium}=require('playwright')
const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')

// Exercise the bundled xterm + AO event listeners, without opening a real shell.
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
  const p=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  p.setDefaultTimeout(4000)
  p.on('pageerror',e=>errors.push(e.message))
  await p.route(/^https?:/,r=>r.abort())
  await p.addInitScript(()=>{
   Object.defineProperty(navigator,'platform',{value:'Win32'})
   window.keys=[];window.actions=[];window.stops=[];window.readers={};window.sent=[]
   let maximised=false
   window.runtime={
    WindowMinimise(){actions.push('min')},
    WindowToggleMaximise(){maximised=!maximised;actions.push('toggle');window.dispatchEvent(new Event('resize'))},
    WindowIsMaximised:async()=>maximised,
    Quit(){actions.push('quit')}
   }
   window.go={main:{Console:{
    Load:()=>({cpu:12,memory:35,total:32}),
    Start:async()=>{},Read:id=>new Promise(resolve=>readers[id]=resolve),Resize:async()=>{},
    Stop:async id=>stops.push(id),Chat:async(id,text,tool)=>sent.push([id,text,tool]),
    Write:async(id,text)=>keys.push(text)
   }}}
  })
  await p.goto(pathToFileURL(process.cwd()+'/preview.html').href)
  await p.click('#power')
  const field=p.locator('.xterm-helper-textarea').first()
  await field.focus()
  const take=async()=>{
   await p.waitForTimeout(30)
   return p.evaluate(()=>keys.splice(0))
  }
  await field.evaluate(el=>{
   const key=()=>el.dispatchEvent(new KeyboardEvent('keydown',{key:'Process',keyCode:229,bubbles:true}))
   const compose=(type,data)=>el.dispatchEvent(new CompositionEvent('composition'+type,{data,bubbles:true}))
   const input=(data,isComposing=false)=>{
    el.value=data
    el.dispatchEvent(new InputEvent('input',{inputType:isComposing?'insertCompositionText':'insertText',data,bubbles:true,isComposing,composed:true}))
   }
   window.ime={key,compose,input}
   key();compose('start','');compose('update','한');input('한',true);compose('end','한')
  })
  assert.deepEqual(await take(),['한'],'one committed syllable must produce one terminal write')
  await field.evaluate(async el=>{
   const {key,compose,input}=ime
   const pause=()=>new Promise(r=>setTimeout(r,8))
   key();compose('start','')
   for(const data of ['ㄱ','그','글']){
    key();compose('update',data);input(data,true);await pause()
   }
  })
  assert.deepEqual(await take(),[],'never send partial jamo')
  await field.evaluate(()=>{
   const {key,compose,input}=ime
   compose('end','글');input('글')
   for(const c of ['가','가','ㅋ','ㅋ']){
    key();compose('start','');compose('update',c);input(c,true);compose('end',c)
   }
   key();compose('start','');input('ㄴ',true);compose('end','')
  })
  assert.deepEqual(await take(),['글','가','가','ㅋ','ㅋ'])
  await field.evaluate(()=>ime.input('한'))
  assert.deepEqual(await take(),['한'])
  await field.press('a');await field.press('Backspace');await field.press('Enter')
  assert.equal((await take()).join(''),'a\x7f\r')
  for(const width of [1440,1351,1280,1211,1070,1024,920]){
   await p.setViewportSize({width,height:760})
   const layout=await p.evaluate(()=>{
    const rect=id=>document.getElementById(id).getBoundingClientRect()
    const drag=el=>getComputedStyle(el).getPropertyValue('--wails-draggable').trim()
    return {end:rect('winClose').right,space:rect('winMin').left-rect('options').right,tabs:rect('globalTabs').width,
     grip:drag(document.querySelector('#windowGrip')),tab:drag(document.querySelector('.globalTab span'))}
   })
   if(process.env.CAPTURE)await p.screenshot({path:'build/design/win-'+width+'.png',clip:{x:0,y:0,width,height:54}})
   assert(layout.end===width&&layout.space>0&&layout.tabs>=74)
   assert.equal(layout.grip,'drag');assert.equal(layout.tab,'no-drag')
  }
  await p.click('#winMin')
  await p.click('#winMax');await p.waitForSelector('#winMax[aria-label="이전 크기로"]',{timeout:1500})
  await p.dblclick('#windowGrip');await p.waitForSelector('#winMax[aria-label="최대화"]',{timeout:1500})
  await p.dblclick('.globalTab')
  assert.deepEqual(await p.evaluate(()=>actions),['min','toggle','toggle'])
  await p.setViewportSize({width:1440,height:900})
  assert.equal(await p.isVisible('.panelActions'),false)
  await p.click('#right')
  const first=p.locator('.content[data-id="term1"]')
  const second=p.locator('.content[data-id="term2"]')
  const zoom=first.locator('.panelZoom')
  const before=await first.boundingBox()
  await first.hover()
  await p.waitForTimeout(180)
  const opacity=await first.locator('.panelActions').evaluate(el=>+getComputedStyle(el).opacity)
  assert(opacity>0&&opacity<1)
  const tools=await first.locator('.panelActions').boundingBox()
  assert(tools.x>before.x+before.width/2 && tools.x+tools.width<=before.x+before.width)
  assert((await first.locator('.panelDrag').boundingBox()).width>=36)
  assert.deepEqual(await first.boundingBox(),before)
  if(process.env.CAPTURE)await p.screenshot({path:'build/design/split.png',clip:{x:0,y:0,width:1440,height:170}})
  await zoom.click()
  await first.locator('[aria-label="분할로 돌아가기"]').waitFor()
  assert((await first.boundingBox()).width>before.width)
  await zoom.click()
  await second.waitFor()
  assert(Math.abs((await first.boundingBox()).width-before.width)<2)
  await p.click('.globalTab[data-tab=term2]')
  await p.click('#power')
  await p.waitForSelector('.content.running[data-id=term2]')
  await second.hover()
  p.once('dialog',dialog=>dialog.dismiss())
  await second.locator('.panelClose').click()
  assert(await second.isVisible())
  assert.deepEqual(await p.evaluate(()=>stops),[])
  p.once('dialog',dialog=>dialog.accept())
  await second.locator('.panelClose').click()
  await second.waitFor({state:'detached'})
  assert.deepEqual(await p.evaluate(()=>stops),['term2'])
  assert.equal(await p.isVisible('.panelActions'),false)

  const hud=async(reply,progress='')=>{
   await p.waitForFunction(()=>typeof window.readers.term1==='function')
   await p.evaluate(({reply,progress})=>{
    const divider='─'.repeat(25)
    const text=['Claude Code','❯ 첫 질문','⏺ Context: 52%는 답변입니다.',...reply,progress,divider,'❯',divider,
     '[Opus] | demo | main','Context ███░░░ 38% | 76k/200k','5h 45% · 7d 62%',
     ...Array(10).fill('│ HUD │'),'❯ git main'].join('\r\n')
    readers.term1(btoa(String.fromCharCode(...new TextEncoder().encode('\x1b[2J\x1b[H'+text))))
    delete readers.term1
   },{reply,progress})
   await p.waitForTimeout(300)
  }
  await hud([])
  await p.click('#toggleChat')
  const chat=p.locator('.talk .compose input')
  await chat.fill('다음 질문')
  assert.match(await p.innerText('.feed'),/52%는 답변/)
  assert.doesNotMatch(await p.innerText('.feed'),/38%|HUD|git main/)
  assert(await p.isEnabled('.talk .send'))
  await chat.press('Enter')
  await p.waitForFunction(()=>sent.length===1)
  assert.deepEqual(await p.evaluate(()=>sent),[['term1','다음 질문','claude']])
  await hud(['❯ 다음 질문','⏺ 두 번째 답변'],'✳ Thinking… (esc to interrupt)')
  await chat.fill('이어서')
  assert(await p.isDisabled('.talk .send'))
  for(const tool of ['opencode','claude']){
   await p.click('.globalTab[data-tab=term1]',{button:'right'})
   await p.selectOption('#provider',tool)
   await p.click('#applyLabel')
  }
  await hud(['❯ 다음 질문','⏺ 두 번째 답변','↓ Jump to bottom'])
  await p.waitForSelector('.talk .send:enabled')
  assert.match(await p.innerText('.feed'),/두 번째 답변/)
  assert.doesNotMatch(await p.innerText('.feed'),/jump to bottom/i)
  assert.doesNotMatch(await p.innerText('.feed'),/38%|HUD|git main/)
  await chat.press('Enter')
  await p.waitForFunction(()=>sent.length===2)
  await hud(['❯ 이어서'],'Would you like to proceed?')
  await chat.fill('승인 대기')
  assert(await p.isDisabled('.talk .send'))
  console.log('Window controls, panel actions, Claude HUD and follow-up messages OK')
  await p.click('#winClose')
  assert.deepEqual(await p.evaluate(()=>actions),['min','toggle','toggle','quit'])
  assert.deepEqual(errors,[])
  console.log('Windows terminal IME sequences OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
