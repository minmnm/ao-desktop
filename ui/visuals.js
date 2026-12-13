export function plot(points,key){
 const pts=points.map((value,i)=>value<0?null:[354-7.08*(points.length-1-i),77-value*.73]).filter(Boolean)
 if(!pts.length)return ''
 const [x,y]=pts[pts.length-1]
 let d='M'+pts[0].join(' ')
 for(let j=1;j<pts.length;j++){
  const [a,b]=pts[j-1],[e,f]=pts[j],c=(a+e)/2
  d+='C'+[c,b,c,f,e,f].join(' ')
 }
 return '<svg viewBox="0 0 360 82" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fill'+key+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".26"/><stop offset="1" stop-color="currentColor" stop-opacity=".01"/></linearGradient></defs><path d="M0 20H360 M0 48H360 M0 77H360" stroke="#747e94" stroke-opacity=".22" stroke-dasharray="3 4"/><path d="'+d+'L'+x+' 80H'+pts[0][0]+'Z" fill="url(#fill'+key+')"/><path d="'+d+'" fill="none" stroke="currentColor" stroke-width="1.8" vector-effect="non-scaling-stroke"/><circle cx="'+x+'" cy="'+y+'" r="5.5" fill="currentColor" opacity=".20"/><circle cx="'+x+'" cy="'+y+'" r="2.7" fill="currentColor"/></svg>'
}
