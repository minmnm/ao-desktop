import {link} from './channel.mjs'
export default function ao(pi,tool) {
 let ctx,channel
 function show(c,busy,submitted){
  if(!channel)return
  ctx=c
  const rows=[]
  const branch=c.sessionManager.getBranch().slice(-250)
  // Pi can emit message_end before adding that message to the branch.
  // Include only the submitted user event in this snapshot. Never modify
  // history or copy partial assistant output (including reasoning).
  const last=branch.at(-1)?.message
  if(submitted?.role==='user'&&last!==submitted&&
     !(last?.role==='user'&&submitted.timestamp!=null&&last.timestamp===submitted.timestamp)){
   branch.push({type:'message',message:submitted})
  }
  for(const item of branch){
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
 pi.on('message_end',async(event,c)=>show(c,true,event.message))
 for(const event of ['agent_start','agent_end','session_tree','session_compact']){
  pi.on(event,async(_,c)=>show(c,event==='agent_start'))
 }
 pi.on('session_shutdown',async()=>{channel?.close();channel=null})
}
