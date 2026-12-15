package main

import (
	"bufio"
	"context"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestLiveIsolation(t *testing.T) {
	a := &liveRelay{send: make(chan []byte, 1)}
	b := &liveRelay{send: make(chan []byte, 1)}
	const key = "0123456789abcdef01234567"
	q := []byte(`{"key":"0123456789abcdef01234567","text":"한글 질문"}`)
	a.receive([]byte(`{"tool":"pi","key":"0123456789abcdef01234567","turns":[{"text":"첫 답변"}]}`))
	b.receive([]byte(`{"tool":"opencode","key":"123456789abcdef012345678"}`))
	if b.post(q) || !a.post(q) || a.post(q) {
		t.Fatal("wrong tab or duplicate send")
	}
	if len(b.send) != 0 || !strings.Contains(string(<-a.send), "한글 질문") {
		t.Fatal("routing")
	}
	if !strings.Contains(string(a.poll("1")), key) || a.poll("2") != nil {
		t.Fatal("snapshot revision")
	}
	a.receive([]byte("{}"))
	if a.post(q) || strings.Contains(string(a.poll("2")), "첫 답변") {
		t.Fatal("stale session")
	}
	a.receive([]byte(`{"key":"0123456789abcdef01234567","tool":"other"}`))
	if a.post(q) {
		t.Fatal("unexpected tool")
	}
	a.receive([]byte(`{"key":"0123456789abcdef01234567","tool":"omp"}`))
	if !a.post(q) {
		t.Fatal("OMP not connected")
	}
}
func startTestLive(t *testing.T) *liveRelay {
	t.Helper()
	if runtime.GOOS == "windows" {
		t.Skip("POSIX WSL simulator")
	}
	if _, e := os.Stat("/usr/bin/python3"); e != nil {
		t.Skip("requires Python 3")
	}
	wsl := filepath.Join(t.TempDir(), "wsl")
	if e := os.WriteFile(wsl, []byte(fakeWSL), 0700); e != nil {
		t.Fatal(e)
	}
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	r, e := startLive(ctx, wsl)
	if e != nil {
		t.Fatal(e)
	}
	t.Cleanup(func() {
		cancel()
		select {
		case <-r.done:
		case <-time.After(4 * time.Second):
			t.Fatal("relay did not exit")
		}
		if _, e := os.Stat(r.dir); !os.IsNotExist(e) {
			t.Fatal("temporary directory retained")
		}
	})
	return r
}
func TestLiveSocket(t *testing.T) {
	r := startTestLive(t)
	info, e := os.Stat(r.dir)
	if e != nil || info.Mode().Perm() != 0700 {
		t.Fatal("directory permissions", e)
	}
	conn, e := net.Dial("unix", filepath.Join(r.dir, "events"))
	if e != nil {
		t.Fatal(e)
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(4 * time.Second))
	fmt.Fprintln(conn, `{"tool":"opencode","key":"0123456789abcdef01234567","turns":[{"me":true,"text":"질문"}]}`)
	for n := 0; n < 200 && r.poll("0") == nil; n++ {
		time.Sleep(5 * time.Millisecond)
	}
	b := newTerminalBuffer()
	b.relay = r
	server, client := net.Pipe()
	defer client.Close()
	client.SetDeadline(time.Now().Add(4 * time.Second))
	link := &terminalLink{pipe: client, live: true}
	go func() { defer server.Close(); serveTerminal(server, liveTestTerminal{}, b) }()
	if _, e := link.call('A', dimensions(80, 30)); e != nil {
		t.Fatal(e)
	}
	c := newConsole()
	c.slots["term1"] = &session{link: link}
	data, e := c.LiveState("term1", 0)
	if e != nil || !strings.Contains(data, "질문") {
		t.Fatal(data, e)
	}
	if c.LiveSend("term2", "0123456789abcdef01234567", "wrong") == nil {
		t.Fatal("wrong tab")
	}
	if e := c.LiveSend("term1", "0123456789abcdef01234567", "한글 후속"); e != nil {
		t.Fatal(e)
	}
	raw, e := bufio.NewReader(conn).ReadBytes('\n')
	var req struct{ Key, Text string }
	if e != nil || json.Unmarshal(raw, &req) != nil || req.Text != "한글 후속" {
		t.Fatal(e)
	}
	conn.Close()

}

type liveTestTerminal struct{ terminalIO }

func (liveTestTerminal) Resize(int, int) error     { return nil }
func (liveTestTerminal) Write([]byte) (int, error) { panic("message reached the terminal") }

func TestLiveClaudeHooks(t *testing.T) {
	r := startTestLive(t)
	var state liveState
	send := func(event string) {
		t.Helper()
		raw, _ := json.Marshal(map[string]string{"hook_event_name": event, "session_id": "same-session", "prompt": "질문", "last_assistant_message": "답변", "transcript_path": "private", "tool_output": "↓ Jump to bottom"})
		cmd := exec.Command("/usr/bin/python3", "-I", "-S", filepath.Join(r.dir, "claude.py"))
		cmd.Stdin = strings.NewReader(string(raw))
		if out, err := cmd.CombinedOutput(); err != nil || len(out) != 0 {
			t.Fatal(err, string(out))
		}
		for n := 0; n < 300; n++ {
			if b := r.poll(fmt.Sprint(state.Rev)); b != nil {
				state = liveState{}
				if json.Unmarshal(b, &state) != nil || strings.Contains(string(b), "private") || strings.Contains(string(b), "Jump") {
					t.Fatal(string(b))
				}
				return
			}
			time.Sleep(5 * time.Millisecond)
		}
		t.Fatal("missing hook", event)
	}
	send("SessionStart")
	key := state.Key
	if state.Tool != "claude" || key == "" || state.Busy || r.post([]byte(fmt.Sprintf(`{"key":%q,"text":"wrong route"}`, key))) {
		t.Fatal(state)
	}
	send("UserPromptSubmit")
	if !state.Busy || len(state.Turns) != 1 || !state.Turns[0].Me || state.Turns[0].Text != "질문" {
		t.Fatal(state)
	}
	send("Stop")
	if state.Busy || state.Key != key || len(state.Turns) != 2 || state.Turns[1].Me || state.Turns[1].Text != "답변" {
		t.Fatal(state)
	}
	send("SessionEnd")
	if state.Key != "" || len(state.Turns) != 0 {
		t.Fatal(state)
	}
}

func TestLiveLaunchStatus(t *testing.T) {
	r := startTestLive(t)
	cmd := exec.Command("/usr/bin/python3", "-I", "-S", filepath.Join(r.dir, "launch.py"), "custom", "private-alias")
	if out, err := cmd.CombinedOutput(); err != nil || len(out) != 0 {
		t.Fatal(err, string(out))
	}
	for i := 0; i < 200 && r.poll("0") == nil; i++ {
		time.Sleep(5 * time.Millisecond)
	}
	if b := string(r.poll("0")); !strings.Contains(b, `"stage":"custom"`) || strings.Contains(b, "private-alias") {
		t.Fatal(b)
	}
	r.receive([]byte(`{"stage":"directory","tool":"opencode","key":"0123456789abcdef01234567","turns":[{"text":"private"}]}`))
	if b := string(r.poll("0")); !strings.Contains(b, `"stage":"directory"`) || strings.Contains(b, "private") || strings.Contains(b, "opencode") || r.post([]byte(`{"key":"0123456789abcdef01234567","text":"no"}`)) {
		t.Fatal(b)
	}
	r.receive([]byte(`{"stage":"private-path"}`))
	if strings.Contains(string(r.poll("0")), "private-path") {
		t.Fatal("unrecognized status")
	}
	r.receive([]byte(`{"tool":"opencode","key":"0123456789abcdef01234567"}`))
	r.receive([]byte("{}"))
	if !strings.Contains(string(r.poll("0")), `"stage":"detached"`) {
		t.Fatal("missing disconnect status")
	}
}

func TestLiveOpenCodeSettings(t *testing.T) {
	r := startTestLive(t)
	// Run the embedded launcher configuration code with synthetic values.
	// No child CLI, credentials or user config files are involved.
	const script = `
import json, os, runpy, sys
mod = runpy.run_path(sys.argv[1])
configure = mod["add_open_plugin"]
check = mod["interactive"]
os.isatty = lambda fd: True
assert check([]) and check(["."]) and check(["-c"]) and check(["--model","x"])
for args in [["serve"],["run","test"],["--version"],["--model","--help"]]:
    assert not check(args)
os.isatty = lambda fd: False
assert not check([])
config = {"plugin":["keep"],"provider":{"a":{"value":"한글"}},"autoupdate":False}
root=os.path.dirname(sys.argv[1])
folder=os.path.join(root,"opencode")
for path in (folder, folder+"/plugins"):
    assert os.stat(path).st_mode & 0o777 == 0o500
assert os.listdir(folder+"/plugins")==["ao-live.js"]
assert "../../open.mjs" in open(folder+"/plugins/ao-live.js").read()
os.environ.pop("OPENCODE_CONFIG_DIR",None)
os.environ["OPENCODE_CONFIG"]="/unused/settings.json"
os.environ["OPENCODE_CONFIG_CONTENT"]=json.dumps(config)
# A root CI account would have write access even to a mode 0500 directory.
access=os.access
os.access=lambda p,mode: False if mode==os.W_OK else access(p,mode)
assert configure()
assert os.environ["OPENCODE_CONFIG_DIR"]==folder
assert os.environ["OPENCODE_CONFIG_CONTENT"]==json.dumps(config)
assert os.environ["OPENCODE_CONFIG"]=="/unused/settings.json"
# An inline override supplied later must not erase the local plugin.
os.environ["OPENCODE_CONFIG_CONTENT"]="{}"
assert os.environ["OPENCODE_CONFIG_DIR"]==folder
os.access=access
os.environ["OPENCODE_CONFIG_DIR"]="/unused/profile"
del os.environ["OPENCODE_CONFIG"]
assert configure() and os.environ["OPENCODE_CONFIG"]==root+"/open.json"
assert os.environ["OPENCODE_CONFIG_DIR"]=="/unused/profile"
assert os.environ["OPENCODE_CONFIG_CONTENT"]=="{}"
os.environ["OPENCODE_CONFIG"]="/unused/settings.json"
os.environ["OPENCODE_CONFIG_CONTENT"]=json.dumps(config)
assert configure()
merged=json.loads(os.environ["OPENCODE_CONFIG_CONTENT"])
assert merged["plugin"].pop()=="file://"+os.path.dirname(sys.argv[1])+"/open.mjs"
assert merged==config and os.environ["OPENCODE_CONFIG"]=="/unused/settings.json"
assert os.environ["OPENCODE_CONFIG_DIR"]=="/unused/profile"
for raw in ('{bad', '[]', '{"plugin":false}'):
    os.environ["OPENCODE_CONFIG_CONTENT"]=raw
    assert not configure() and os.environ["OPENCODE_CONFIG_CONTENT"]==raw
`
	cmd := exec.Command("/usr/bin/python3", "-I", "-S", "-c", script, filepath.Join(r.dir, "launch.py"))
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatal(err, string(out))
	}
}
