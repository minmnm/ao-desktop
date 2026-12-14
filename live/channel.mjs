// Private to one interactive CLI in one AO terminal. Never open a TCP port.
import {connect} from 'node:net'
import {fileURLToPath} from 'node:url'
import {randomBytes} from 'node:crypto'

export function link(tool, submit) {
 const socket=connect(fileURLToPath(new URL('./events',import.meta.url)))
 socket.on('error',()=>{}).unref()
 let pending='',key='',session=null,busy=true,current=[],last=''
 function state(id,rows,working,notice=''){
  if(id!==session){key=randomBytes(12).toString('hex');session=id}
  current=rows;busy=working
  const turns=[]
  let size=0
  for(let i=rows.length-1;i>=0&&turns.length<100;i--){
   const {me,text}=rows[i]
   if(!text?.trim())continue
   size+=Buffer.byteLength(JSON.stringify(text))
   if(size>640*1024)break
   turns.unshift({me,text})
  }
  const message=JSON.stringify({tool,key,busy,turns,notice,short:turns.length<rows.length})
  if(!socket.destroyed&&message!==last){last=message;socket.write(message+'\n')}
 }
 socket.setEncoding('utf8')
 socket.on('data',chunk=>{
  pending+=chunk
  while(pending.includes('\n')){
   const end=pending.indexOf('\n'),line=pending.slice(0,end)
   pending=pending.slice(end+1)
   let req
   try{req=JSON.parse(line)}catch{continue}
   if(!key||req.key!==key||busy||typeof req.text!=='string'||!req.text.trim())continue
   state(session,current,true)
   const original=session
   Promise.resolve().then(()=>submit(req.text,original)).catch(()=>{
    if(original===session)state(session,current,false,'send')
   })
  }
 })
 return {state,close:()=>socket.destroy()}
}
