const assert=require('node:assert/strict')
const {pathToFileURL}=require('node:url')
const {chromium}=require('playwright')

// A live terminal can report busy before its extension saves the question.
// Hold each step independently so the test cannot pass on a fast answer.
async function verify(browser,tool){
 const p=await browser.newPage({viewport:{width:1150,height:740}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(6000)
 await p.route(/^https?:/,r=>r.abort())
 await p.addInitScript(tool=>{
  Object.defineProperty(navigator,'platform',{value:'Win32'})
  window.state={key:'one',tool,busy:false,rev:1,turns:[]}
  window.writes=[]
  window.go={main:{Console:{
   Load:async()=>({cpu:1,memory:1,total:32}),Resize:async()=>{},Read:()=>new Promise(()=>{}),
   OpenWSL:async()=>{},OpenLiveWSL:async()=>({ticket:'live:111:'+'a'.repeat(48)}),
   LiveState:async(id,rev)=>{window.seen=rev;return rev===state.rev?'':JSON.stringify(state)},
   LiveSend:async(id,key,text)=>{
    writes.push([id,key,text])
    return new Promise((resolve,reject)=>{window.accept=resolve;window.fail=()=>reject(Error('test'))})
   }
  }}}
 },tool)
 await p.goto(pathToFileURL(process.cwd()+'/preview.html').href)
 await p.click('.wslMore');await p.click('.liveWSL');await p.click('#toggleChat')
 await p.waitForFunction(()=>document.querySelector('.agentMode').textContent.includes('직접 연결'))
 const input=p.locator('.compose input'),mine=p.locator('.feed .mine')
 const text='같은 질문',ask=async()=>{
  await input.fill(text)
  await p.waitForSelector('.send:enabled')
  await input.press('Enter')
 }
 for(let i=1;i<=2;i++){
  await ask()
  const expected=Array(i).fill(text)
  // The native write hasn't resolved yet.
  assert.deepEqual(await mine.allInnerTexts(),expected)
  assert.equal(await p.locator('.feed .response').count(),i-1)
  await p.evaluate(()=>{accept();state.busy=true;state.rev++})
  await p.waitForFunction(()=>document.querySelector('.phase').textContent.includes('작업 중'))
  await p.click('#toggleChat');await p.click('#toggleChat')
  assert.deepEqual(await mine.allInnerTexts(),expected)
  await p.evaluate(text=>{state.turns.push({me:true,text});state.rev++},text)
  await p.waitForFunction(()=>seen===state.rev)
  assert.deepEqual(await mine.allInnerTexts(),expected)
  await p.evaluate(()=>{state.turns.push({me:false,text:'답변'});state.busy=false;state.rev++})
  await p.waitForFunction(i=>document.querySelectorAll('.feed .response').length===i,i)
  assert.deepEqual(await mine.allInnerTexts(),expected)
 }
 await ask()
 assert.equal(await mine.count(),3)
 await p.evaluate(()=>fail())
 await p.waitForFunction(()=>document.querySelector('.compose input').value==='같은 질문')
 assert.equal(await mine.count(),2)
 assert.equal(await p.evaluate(()=>writes.length),3)
 await ask()
 await p.evaluate(()=>{accept();state.notice='send';state.rev++})
 await p.waitForFunction(()=>document.querySelector('.compose input').value==='같은 질문')
 assert.equal(await mine.count(),2)
 await ask()
 await p.evaluate(()=>{accept();state.notice='';state.key='two';state.turns=[];state.rev++})
 await p.waitForFunction(()=>!document.querySelector('.feed .mine'))
 assert.equal(await input.inputValue(),'')
 assert.deepEqual(errors,[])
 await p.close()
 console.log(tool,'instant preview, delayed echo, repeated question, failure and session change OK')
}
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{for(const tool of ['pi','omp'])await verify(b,tool)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
