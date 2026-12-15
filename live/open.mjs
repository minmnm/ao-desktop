import {link} from './channel.mjs'

// OpenCode supplies a client bound to the running TUI. Do not launch another
// run, choose a global "last" session, or send a keystroke to the shell.
export default async function ao({client}) {
 // The shell wrapper already checked the TTY. Worker stdin may be a pipe.
 let id='',agent,model,variant,rows=[],busy=false,revision=0,delayed,closed=false
 const channel=link('opencode',async(text,session)=>{
  if(!session||session!==id||closed||busy)throw Error()
  const result=await client.session.promptAsync({path:{id:session},body:{agent,model,variant,parts:[{type:'text',text}]}})
  if(result.error)throw Error()
 })
 channel.state('',[],true,'first')
 async function refresh(){
  const v=++revision,session=id
  if(!session||closed)return
  try{
   const {data}=await client.session.messages({path:{id:session},query:{limit:100}})
   if(v!==revision||closed)return
   if(!Array.isArray(data))throw Error()
   const next=[]
   for(const {info,parts} of data){
    if(info.sessionID!==session||!['user','assistant'].includes(info.role)||info.summary===true)continue
    const text=parts.filter(p=>p.type==='text'&&!p.synthetic&&!p.ignored).map(p=>p.text).join('\n\n').trim()
    if(text)next.push({me:info.role==='user',text})
   }
   rows=next
   channel.state(id,rows,busy)
  }catch{if(v===revision)channel.state(id,rows,true,'read')}
 }
 function queue(){
  delayed??=setTimeout(()=>{delayed=null;refresh()},220)
 }
 return {
  'chat.message':async(input)=>{
   const session=input.sessionID
   if(!session)return
   // Only follow prompts in the main session, never a subagent's messages.
   const header=await client.session.get({path:{id:session}}).catch(()=>null)
   if(!header?.data||header.data.parentID||closed)return
   if(id!==session){rows=[];revision++}
   id=session;agent=input.agent;model=input.model;variant=input.variant;busy=true
   channel.state(id,rows,true)
   queue()
  },
  event:async({event:{type,properties:p}})=>{
   if(type==='server.instance.disposed'){closed=true;clearTimeout(delayed);channel.close();return}
   if(!id||p?.sessionID!==id)return
   if(type==='session.error'){busy=false;channel.state(id,rows,false,'send');return}
   if(type==='session.deleted'){id='';rows=[];revision++;channel.state('',[],true,'closed');return}
   if(type==='session.status'||type==='session.idle'){
    busy=type!=='session.idle'&&p.status?.type!=='idle'
    if(!busy){clearTimeout(delayed);delayed=null;await refresh();return}
   }
   if(type.startsWith('message.')||type==='session.status')queue()
  }
 }
}
