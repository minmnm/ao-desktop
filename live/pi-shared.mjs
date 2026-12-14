import {link} from './channel.mjs'
export default function ao(pi,tool) {
 let ctx,channel
 function show(c,busy){
  if(!channel)return
  ctx=c
  const rows=[]
  for(const item of c.sessionManager.getBranch().slice(-250)){
   if(item.type!=='message')continue
   const {role,content}=item.message
   if(role!=='assistant'&&role!=='user')continue
   const text=typeof content==='string'?content:(Array.isArray(content)?content:[]).filter(p=>p.type==='text').map(p=>p.text).join('\n\n')
   if(text.trim())rows.push({me:role==='user',text})
  }
  channel.state(c.sessionManager.getSessionId(),rows,busy)
 }
 pi.on('session_start',async(_,c)=>{
  if(c.hasUI===false||c.isSubagent===true)return
  channel?.close()
  channel=link(tool,async(text,id)=>{
   if(!ctx.isIdle()||ctx.sessionManager.getSessionId()!==id)throw Error()
   await pi.sendUserMessage(text)
  })
  show(c,false)
 })
 for(const event of ['agent_start','message_end','agent_end','session_tree','session_compact']){
  pi.on(event,async(_,c)=>show(c,event==='agent_start'||event==='message_end'))
 }
 pi.on('session_shutdown',async()=>{channel?.close();channel=null})
}
