import {build} from 'esbuild'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=p=>readFileSync(p,'utf8')
const options={bundle:true,minify:true,legalComments:'none',target:'es2022',charset:'utf8',write:false}
let js=(await build({...options,entryPoints:['ui/app.js']})).outputFiles[0].text
let css=(await build({...options,entryPoints:['ui/desktop.css'],external:['./PretendardVariable.woff2']})).outputFiles[0].text
css=read('node_modules/dockview/dist/styles/dockview.css')+'\n'+read('node_modules/@xterm/xterm/css/xterm.css')+'\n'+css
const html=read('ui/base.html').replace('<!--AO-->',read('ui/ao.svg'))
writeFileSync('web/app.js',js)
writeFileSync('web/app.css',css)
writeFileSync('web/index.html',html.replace('SCRIPT',"'self'").replace('<!--STYLE-->','<link rel="stylesheet" href="./app.css">').replace('<!--SCRIPT-->','<script src="./app.js"></script>'))
js=js.replace(/<\/script/gi,'<\\/script')
const hash=createHash('sha256').update(js).digest('base64')
const licenses=read('docs/pretendard-OFL.txt')+'\n'+read('docs/provider-licenses.txt')+'\n'+['@xterm/xterm/LICENSE','@xterm/addon-fit/LICENSE','@xterm/addon-unicode-graphemes/LICENSE','dockview/LICENCE.md','dockview-core/LICENCE.md'].map(p=>p+'\n'+read('node_modules/'+p)).join('\n')
writeFileSync('docs/ui-licenses.txt',licenses)
// The standalone preview also works from file:// without a font server.
css=css.replace('./PretendardVariable.woff2','data:font/woff2;base64,'+readFileSync('web/PretendardVariable.woff2').toString('base64'))
writeFileSync('preview.html',html.replace('SCRIPT',"'sha256-"+hash+"'").replace('<!--STYLE-->',()=>'<style>'+css+'</style>').replace('<!--SCRIPT-->',()=>'<script>'+js+'</script><!--'+licenses.replaceAll('--','—')+'-->'))
