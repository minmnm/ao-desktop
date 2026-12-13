"""Strip installer paths from a fresh go mod vendor tree for Wails 2.17.2."""
from pathlib import Path
base=Path('vendor/github.com/wailsapp/wails/v2/internal')
runtime=base/'webview2runtime'
p=runtime/'webview2runtime.go'
s=p.read_text()
if 'func downloadBootstrapper()' not in s or 'func MessageBox(' not in s:
    raise SystemExit('Expected a fresh Wails v2.17.2 vendor tree')
# Only the existing runtime check and the local error dialog are needed.
s=s[:s.index('func downloadBootstrapper()')]+s[s.index('// Error will an error message'):s.index('// OpenInstallerDownloadWebpage')]
s=s[:s.index('import (')]+'// Station change: preinstalled WebView2 only. No install or download helpers.\nimport (\n'+s[s.index('\t"syscall"'):]
p.write_text(s.rstrip()+'\n')
for name in ['MicrosoftEdgeWebview2Setup.exe','webview2installer.go']:
    (runtime/name).unlink()
for name in ['browser.go','download.go','embed.go']:
    (base/'wv2installer'/name).unlink()

# AO uses the Go WebView2 loader. Omit the optional native loader.
loader=Path('vendor/github.com/wailsapp/go-webview2/webviewloader')
for path in [*loader.glob('native_module*.go'),*loader.glob('*/WebView2Loader.dll')]:
    path.unlink()
