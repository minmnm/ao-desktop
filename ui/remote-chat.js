// WSL and SSH expose a transport PID, not the remote foreground job. Require
// a fresh, matching CLI input frame both before paste and before Return.
import {activity,canSend,chatScreen,claudeDraft} from './screen.js'
import {framedTool,terminalDraft,isPi} from './terminal-chat.js'

export const remoteTool=key=>key==='claude'||key==='opencode'||isPi(key)
export function remoteEditor(raw,key,expected){
 if(!remoteTool(key))return null
 // A returned shell may already contain a partial command below a stale frame.
 const last=raw.findLast(row=>row.trim())?.trim()||''
 if(/^(?:(?:PS )?[a-z]:\\.*?>|(?:\S*[@:/~\\]\S*)?[$%#])(?:\s|$)/i.test(last))return null
 const detected=framedTool(raw)
 if(detected&&detected!==key)return null
 const lines=chatScreen(raw,key)
 if(!['idle','done'].includes(activity(lines,key)))return null
 if(key==='claude')return claudeDraft(raw)
 return terminalDraft(lines,key,expected)
}

export async function sendRemote({bridge,slot,target,key,text,bracketed,read,valid}){
 const start=read()
 if(!valid()||remoteEditor(start,key)!==''||!canSend(chatScreen(start,key),key))
  throw Error('전송 전 중단 · WSL/SSH 탭의 빈 AI 입력칸을 확인하세요.')
 await bridge.RemoteInput(slot,target,key,text,bracketed)
 const started=performance.now()
 const minDelay=key!=='claude'?(bracketed?350:450):100
 let matched=false
 while(performance.now()-started<3200){
  await new Promise(resolve=>setTimeout(resolve,50))
  if(!valid())break
  const draft=remoteEditor(read(),key,text)
  if(draft===text&&matched&&performance.now()-started>=minDelay){
   await bridge.RemoteInput(slot,target,key,'',false)
   return
  }
  matched=draft===text
 }
 throw Error('입력 후 실행 상태를 확인하지 못해 Enter를 보내지 않았습니다. 터미널의 입력 내용을 확인하세요.')
}
