// A fixed vocabulary of line segments. Model output is always literal text.
const wires={'─':'lr','│':'ud','┌':'rd','┐':'ld','└':'ru','┘':'lu','┬':'lrd','┴':'lru','├':'urd','┤':'uld','┼':'lrud','╪':'lrud','═':'lr','║':'ud'}
const arrows={'▲':'0,-7 -5,4 5,4','▼':'0,7 -5,-4 5,-4','▶':'5,0 -4,5 -4,-5','◀':'-5,0 4,5 4,-5'}
const deltas={l:'h-5',r:'h5',u:'v-10',d:'v10'}
const wide=/[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\uff01-\uff60]|\p{Extended_Pictographic}/u
function svg(tag,attrs){
 const item=document.createElementNS('http://www.w3.org/2000/svg',tag)
 for(const [k,v] of Object.entries(attrs))item.setAttribute(k,v)
 return item
}
export function diagram(lines){
 const source=lines.join('\n')
 const raw=document.createElement('pre')
 raw.textContent=source
 if(lines.length>120||source.length>16000||!source.includes('┌')||!source.includes('┘'))return raw
 const figure=document.createElement('figure'),body=document.createElement('div')
 figure.className='lineFigure'
 const toggle=document.createElement('button')
 toggle.textContent='원문';toggle.type='button'
 toggle.setAttribute('aria-label','흐름도 그림과 원문 전환')
 const canvas=svg('svg',{role:'img','aria-label':'문자 흐름도 · '+source.replace(/[\s─━┌┐└┘┬┴│┤├┼╪]+/g,' ').trim().slice(0,180)})
 let path='',width=0
 const labels=[],heads=[],boxes=[]
 for(const [index,line] of lines.entries()){
  let x=10,y=14+index*20
  // Centre a one-line label inside a closed box without moving any wires.
  const boxRow=lines[index-1]?.includes('┌')&&lines[index+1]?.includes('└')&&/^\s*(?:│[^│]+│\s*)+$/.test(line)
  let left=null,boxText=''
  for(const char of line){
   if(boxRow&&char==='│'){
    if(left===null)left=x
    else{
     boxes.push(svg('rect',{x:left,y:y-20,width:x-left,height:40,fill:'#344254'}))
     const label=svg('text',{x:(x+left)/2,y:y+5,'text-anchor':'middle'})
     label.textContent=boxText.trim();labels.push(label)
     left=null;boxText=''
    }
   }else if(left!==null)boxText+=char

   if(wires[char]){
    for(const side of wires[char])path+='M'+x+' '+y+deltas[side]
   }else if(arrows[char]){
    path+='M'+x+' '+y+({ '▲':'v10','▼':'v-10','▶':'h-5','◀':'h5' })[char]
    heads.push(svg('polygon',{points:arrows[char],transform:'translate('+x+' '+y+')'}))
   }else if(left===null&&char!==' '){
    const letter=svg('text',{x:x+(wide.test(char)?5:0),y:y+5,'text-anchor':'middle'})
    letter.textContent=char;labels.push(letter)
   }
   x+=wide.test(char)?20:10
  }
  width=Math.max(width,x)
 }
 if(labels.length>1200||width>4000)return raw
 const height=lines.length*20+8
 canvas.setAttribute('viewBox','0 0 '+width+' '+height)
 canvas.style.width=width+'px'
 canvas.style.minWidth=Math.min(width,Math.round(width*.72))+'px'
 canvas.append(...boxes,svg('path',{d:path,fill:'none','stroke-linecap':'round'}),...heads,...labels)
 body.append(canvas)
 toggle.onclick=()=>{
  const showRaw=body.firstChild===canvas
  body.replaceChildren(showRaw?raw:canvas);toggle.textContent=showRaw?'그림':'원문'
 }
 figure.append(toggle,body)
 return figure
}
