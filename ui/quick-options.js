// A saved shortcut can only target an explicitly listed AO control.
export const tools=new Map([
 ['k9s',['K9s','cube']],
 ['system',['시스템 사용량','cpu']],
 ['showTimeline',['작업 타임라인','timeline']],
 ['kanbanBtn',['칸반 보드','kanban']],
 ['tasksBtn',['할 일','check']],
 ['notesBtn',['메모','note']],
 ['newPage',['새 작업 탭','layout']],
 ['agentPlus',['새 대화','spark']],
 ['showPresets',['작업 공간 프리셋','grid']],
 ['find',['빠른 찾기','search']],
 ['quotaBtn',['AI 잔여량','wave']],
 ['keys',['단축키','keyboard']]
])
export const symbols=new Map([
 ['launch','바로가기'],['terminal','터미널'],['cube','큐브'],['reset','새로고침'],
 ['wave','모니터링'],['code','코드'],['folder','폴더'],['star','별'],['note','메모'],['flow','작업 흐름']
])
export const defaultQuick=()=>({mode:'app',target:'k9s',label:'K9s'})
export const maxQuick=7
