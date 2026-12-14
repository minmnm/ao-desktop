# Standard library only. No network address, log or transcript file.
import sys, os, tempfile, socket, json, selectors, shutil

os.umask(0o077)
dir = tempfile.mkdtemp(prefix='ao-', dir='/tmp')
def run():
    scripts = json.loads(sys.stdin.buffer.readline())
    for name,code in scripts.items():
        with open(os.path.join(dir, name), 'x', encoding='utf-8') as f:
            f.write(code)
    server = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    server.bind(os.path.join(dir, 'events'))
    server.listen(2)
    sel = selectors.DefaultSelector()
    sel.register(server, 1)
    sel.register(0, 1)
    peer = None
    incoming = b''
    outgoing = b''
    print(dir,flush=True)
    while True:
        for k,_ in sel.select():
            if k.fileobj is server:
                conn,_ = server.accept()
                if peer is not None:
                    conn.close()
                else:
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
    shutil.rmtree(dir,ignore_errors=True)
