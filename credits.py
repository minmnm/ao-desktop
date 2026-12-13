"""Record modules linked for the two build targets and collect their root notices."""
from pathlib import Path
import subprocess,os
mods={}
for target in ('darwin','windows'):
    env=dict(os.environ,GOPROXY='off',GOOS=target,GOARCH='arm64' if target=='darwin' else 'amd64',CGO_ENABLED='1' if target=='darwin' else '0')
    lines=subprocess.check_output(['go','list','-deps','-tags','desktop,production,wv2runtime.error','-f','{{with .Module}}{{if not .Main}}{{.Path}} {{.Version}} {{.Dir}}{{end}}{{end}}','.'],env=env,text=True)
    for key in set(lines.splitlines())-set(['']):
        mods.setdefault(key,[]).append(target)
with open('docs/go-licenses.txt','w') as f:
    for key,targets in sorted(mods.items()):
        name,ver,folder=key.split(' ',2)
        files=[p for p in Path(folder).iterdir() if p.is_file() and p.name.upper().startswith(('LICENSE','LICENCE','NOTICE','COPYING'))]
        if not files: print('Check',name)
        print(name,ver,','.join(targets),file=f)
        for path in sorted(files): print(path.read_text(),file=f)
    goroot=subprocess.check_output(['go','env','GOROOT'],text=True).strip()
    print('Go runtime', next(p.read_text() for p in [Path(goroot)/'LICENSE', Path(goroot).parent/'LICENSE'] if p.exists()),file=f)
print(len(mods),'Go modules')
