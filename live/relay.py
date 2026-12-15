# Standard library only. No network address, log or transcript file.
import sys, os, tempfile, socket, json, selectors, shutil, secrets

os.umask(0o077)
dir = tempfile.mkdtemp(prefix='ao-', dir='/tmp')
events = ("SessionStart", "UserPromptSubmit", "Stop", "StopFailure", "SessionEnd")

class Claude:
    def __init__(self):
        self.session = None
        self.rows = []
        self.busy = False

    def report(self, raw):
        try:
            event, session, text = json.loads(raw)
        except (ValueError, TypeError):
            return
        if not isinstance(text, str) or not isinstance(session, str) or not session or event not in events:
            return
        if event in ("SessionStart", "UserPromptSubmit") and session != self.session:
            self.__init__()
            self.session = session
            self.key = secrets.token_hex(12)
        if session != self.session:
            return
        notice = ""
        if event == "SessionEnd":
            self.__init__()
            print('{}',flush=True)
            return
        if event == "UserPromptSubmit":
            self.busy = True
            if text.strip():
                self.rows.append({"me": True, "text": text})
        if event in ("Stop", "StopFailure"):
            if not self.busy:
                return
            self.busy = False
            if text.strip():
                self.rows.append({"me": False, "text": text})
            else:
                notice = "read"
        while len(self.rows)>100 or len(json.dumps(self.rows,ensure_ascii=False).encode())>640*1024:
            self.rows.pop(0)
            notice = "size"
        state = dict(tool="claude",key=self.key,turns=self.rows,busy=self.busy,notice=notice)
        sys.stdout.buffer.write(json.dumps(state,ensure_ascii=False).encode()+b'\n')
        sys.stdout.buffer.flush()

locked_dirs = []

def run():
    scripts = json.loads(sys.stdin.buffer.readline())
    hook = {"type":"command","command":"/usr/bin/python3 -I -S "+dir+"/claude.py","timeout":3}
    scripts["claude.json"] = json.dumps({"hooks":{e:[{"hooks":[hook]}] for e in events}})
    scripts["open.json"] = json.dumps({"plugin":["file://"+dir+"/open.mjs"]})
    # An independent local plug-in source for launchers which set their
    # own configuration after AO starts the interactive process.
    os.makedirs(os.path.join(dir, "opencode", "plugins"))
    scripts["opencode/.gitignore"] = "*\n"
    scripts["opencode/plugins/ao-live.js"] = 'export {default} from "../../open.mjs"\n'
    for name,code in scripts.items():
        with open(os.path.join(dir, name), 'x', encoding='utf-8') as f:
            f.write(code)
    # Retain descriptors for cleanup so no later path substitution can
    # redirect chmod. The CLI needs read/search permission only.
    for path in ("opencode/plugins", "opencode"):
        fd = os.open(os.path.join(dir, path), os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
        locked_dirs.append(fd)
        os.fchmod(fd, 0o500)
    server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    server.bind(os.path.join(dir, 'events'))
    server.listen(2)
    sel = selectors.DefaultSelector()
    hooks = socket.socket(socket.AF_UNIX,socket.SOCK_STREAM)
    hooks.bind(os.path.join(dir, 'claude-events'))
    hooks.listen(4)
    sel.register(hooks,1)
    claude = Claude()
    launch = socket.socket(socket.AF_UNIX, socket.SOCK_DGRAM)
    launch.bind(os.path.join(dir, 'launch'))
    sel.register(launch, 1)
    sel.register(server, 1)
    sel.register(0, 1)
    peer = None
    incoming = b''
    outgoing = b''
    print(dir,flush=True)
    while True:
        for k,_ in sel.select():
            if k.fileobj is launch:
                stage = launch.recv(64).decode("ascii", "ignore")
                if peer is None and claude.session is None:
                    print(json.dumps(dict(stage=stage)), flush=True)
            elif k.fileobj is hooks:
                conn,_ = hooks.accept()
                sel.register(conn,1,bytearray())
            elif k.data is not None:
                try:
                    part = k.fileobj.recv(65536)
                except OSError:
                    part = b''
                if part and len(k.data)<768*1024:
                    k.data.extend(part)
                else:
                    sel.unregister(k.fileobj)
                    k.fileobj.close()
                    if peer is None and len(k.data)<=768*1024:
                        claude.report(k.data)
            elif k.fileobj is server:
                conn,_ = server.accept()
                if peer is not None:
                    conn.close()
                else:
                    claude = Claude()
                    peer = conn
                    incoming = b''
                    sel.register(peer, 1)
            elif k.fileobj == 0:
                data = os.read(0,65536)
                if not data:
                    return
                outgoing += data
                while b'\n' in outgoing:
                    line,outgoing = outgoing.split(b'\n',1)
                    if peer:
                        try:
                            peer.sendall(line+b'\n')
                        except OSError:
                            pass
            elif k.fileobj is peer:
                try:
                    data = peer.recv(65536)
                except OSError:
                    data = b''
                if not data or len(incoming)>1048576:
                    sel.unregister(peer)
                    peer.close()
                    peer = None
                    print('{}',flush=True)
                    continue
                incoming += data
                while b'\n' in incoming:
                    line,incoming = incoming.split(b'\n',1)
                    sys.stdout.buffer.write(line+b'\n')
                    sys.stdout.buffer.flush()
try:
    run()
finally:
    for fd in locked_dirs:
        try:
            os.fchmod(fd, 0o700)
        finally:
            os.close(fd)
    shutil.rmtree(dir,ignore_errors=True)
