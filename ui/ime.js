// xterm normally infers the commit from a delayed textarea diff. Consecutive
// Hangul syllables can start a new composition before that diff runs.
export function wireIME(term,send){
 const field=term.textarea,view=term.element.querySelector('.composition-view')
 let composing=false,committed='',reset
 // xterm registers capture handlers on the textarea before wireIME runs.
 // Capture on its ancestor first, or key 229 schedules a second textarea
 // diff in xterm even though AO already owns the composition events.
 const handle=(name,fn)=>term.element.addEventListener(name,e=>{
  if(e.target===field)fn(e)
 },true)
 field.lang='ko'
 field.setAttribute('autocorrect','off')
 field.setAttribute('autocapitalize','off')
 field.spellcheck=false
 function preview(text){
  view.textContent=text
  view.classList.toggle('active',!!text)
  const buf=term.buffer.active
  const grid=term.element.querySelector('.xterm-screen')
  const h=grid.clientHeight/term.rows,w=grid.clientWidth/term.cols
  Object.assign(view.style,{left:Math.min(buf.cursorX,term.cols-2)*w+'px',top:buf.cursorY*h+'px',fontSize:term.options.fontSize+'px',lineHeight:h+'px'})
 }
 handle('compositionstart',e=>{
  e.stopImmediatePropagation();composing=true;committed=''
 })
 handle('compositionupdate',e=>{
  e.stopImmediatePropagation();preview(e.data||'')
 })
 handle('compositionend',e=>{
  e.stopImmediatePropagation();composing=false;preview('')
  committed=e.data||''
  if(committed)send(committed.normalize('NFC'))
  clearTimeout(reset)
  reset=setTimeout(()=>{committed='';if(!composing)field.value=''},0)
 })
 for(const type of ['keydown','keypress','keyup'])handle(type,e=>{
  if(composing||e.isComposing||e.keyCode===229)e.stopImmediatePropagation()
 })
 handle('input',e=>{
  if(composing||e.isComposing||e.inputType?.includes('Composition')||committed&&e.data===committed){
   e.stopImmediatePropagation();return
  }
  if(e.inputType==='insertText'&&e.data&&/[가-힣ㄱ-ㅎㅏ-ㅣᄀ-ᇿ]/u.test(e.data)){
   e.stopImmediatePropagation();send(e.data.normalize('NFC'));field.value=''
  }
 })
}
