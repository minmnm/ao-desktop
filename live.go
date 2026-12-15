package main

import (
	"bufio"
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"os/exec"
	"regexp"
	"strings"
	"sync"
	"time"
)

//go:embed live/*
var liveFiles embed.FS

var liveDir = regexp.MustCompile("^/tmp/ao-[a-zA-Z0-9_-]+$")
var liveKey = regexp.MustCompile("^[0-9a-f]{24}$")
var errLive = errors.New("현재 터미널의 대화 연결을 확인하세요. 질문은 다시 보내지 않았습니다.")

type liveState struct {
	Stage  string        `json:"stage,omitempty"`
	Tool   string        `json:"tool"`
	Key    string        `json:"key"`
	Busy   bool          `json:"busy"`
	Short  bool          `json:"short"`
	Turns  []HistoryTurn `json:"turns"`
	Notice string        `json:"notice"`
	Rev    uint64        `json:"rev"`
}
type liveRelay struct {
	mu      sync.Mutex
	state   liveState
	payload []byte
	send    chan []byte
	done    chan struct{}
	dir     string
	pid     int
}

// Before the CLI sends its own session key, report only fixed startup
// codes. A shell status is never a connected agent and cannot accept input.
func launchStatus(v liveState) liveState {
	switch v.Stage {
	case "shell", "detached", "custom", "directory", "settings", "options", "config", "missing", "unsupported", "exit":
	default:
		return liveState{}
	}
	return liveState{Stage: v.Stage}
}

func (r *liveRelay) receive(line []byte) {
	var next liveState
	if json.Unmarshal(line, &next) != nil {
		next = liveState{}
	} else if next.Stage != "" {
		next = launchStatus(next)
	} else if !liveKey.MatchString(next.Key) || next.Tool != "opencode" && next.Tool != "pi" && next.Tool != "omp" && next.Tool != "claude" || len(next.Turns) > 100 {
		if next.Notice == "offline" {
			next = liveState{Notice: "offline"}
		} else {
			next = liveState{}
		}
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if next.Stage == "" && next.Notice == "" && next.Key == "" && r.state.Tool == "opencode" {
		next.Stage = "detached"
	}
	next.Rev = r.state.Rev + 1
	data, err := json.Marshal(next)
	if err != nil || len(data) > replayLimit {
		next = liveState{Notice: "size", Rev: next.Rev}
		data, _ = json.Marshal(next)
	}
	r.state = next
	r.payload = data
}
func (r *liveRelay) poll(last string) []byte {
	r.mu.Lock()
	defer r.mu.Unlock()
	if last == fmt.Sprint(r.state.Rev) {
		return nil
	}
	return r.payload
}
func (r *liveRelay) post(data []byte) bool {
	var q struct{ Key, Text string }
	if json.Unmarshal(data, &q) != nil || !liveKey.MatchString(q.Key) || len(q.Text) > 16384 || strings.TrimSpace(q.Text) == "" {
		return false
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.state.Key != q.Key || r.state.Tool == "claude" || r.state.Busy {
		return false
	}
	request, _ := json.Marshal(map[string]string{"key": q.Key, "text": q.Text})
	select {
	case r.send <- append(request, '\n'):
		r.state.Busy = true
		r.state.Rev++
		r.payload, _ = json.Marshal(r.state)
		return true
	default:
		return false
	}
}

// The terminal host owns both children. The relay uses local Unix
// sockets with a private temporary directory and never opens a network port.
func startLive(ctx context.Context, wsl string) (*liveRelay, error) {
	program, _ := liveFiles.ReadFile("live/relay.py")
	// A fixed embedded program. Paths, questions and answers are never command arguments.
	cmd := exec.CommandContext(ctx, wsl, "--cd", "~", "--exec", "/usr/bin/python3", "-I", "-S", "-u", "-c", string(program))
	// Allow the relay to clean up its temporary directory on stdin EOF.
	cmd.WaitDelay = 2 * time.Second
	prepareWSLProcess(cmd)
	in, err := cmd.StdinPipe()
	if err != nil {
		return nil, errLive
	}
	cmd.Cancel = in.Close
	out, err := cmd.StdoutPipe()
	if err != nil {
		return nil, errLive
	}
	files := map[string]string{}
	for _, file := range []string{"launch.py", "pi.mjs", "pi-shared.mjs", "omp.mjs", "claude.py", "channel.mjs", "open.mjs", "bashrc", "zshrc", "zshenv", "hooks.sh", "start.sh"} {
		b, _ := liveFiles.ReadFile("live/" + file)
		files[mapName(file)] = string(b)
	}
	if cmd.Start() != nil {
		return nil, errLive
	}
	r := &liveRelay{send: make(chan []byte, 1), done: make(chan struct{}), pid: cmd.Process.Pid}
	ready := make(chan string, 1)
	go func() {
		defer close(r.done)
		defer cmd.Wait()
		defer out.Close()
		sc := bufio.NewScanner(out)
		sc.Buffer(make([]byte, 8192), replayLimit)
		found := false
		for sc.Scan() {
			if !found {
				dir := strings.TrimSpace(sc.Text())
				if !liveDir.MatchString(dir) {
					continue
				}
				found = true
				ready <- dir
			} else {
				r.receive(sc.Bytes())
			}
		}
		r.receive([]byte(`{"notice":"offline"}`))
	}()
	go func() {
		defer in.Close()
		if json.NewEncoder(in).Encode(files) != nil {
			return
		}
		for {
			select {
			case <-ctx.Done():
				return
			case <-r.done:
				return
			case msg := <-r.send:
				if _, e := in.Write(msg); e != nil {
					return
				}
			}
		}
	}()
	select {
	case r.dir = <-ready:
		return r, nil
	case <-r.done:
	case <-time.After(7 * time.Second):
	case <-ctx.Done():
	}
	return nil, errLive
}
func mapName(file string) string {
	if strings.HasPrefix(file, "zsh") {
		return "." + file
	}
	return file
}

func (c *Console) LiveState(id string, last int) (string, error) {
	s := c.get(id)
	if s == nil || s.link == nil || !s.link.live {
		return "", errLive
	}
	data, err := s.link.call('G', []byte(fmt.Sprint(last)))
	return string(data), err
}
func (c *Console) LiveSend(id, key, text string) error {
	s := c.get(id)
	if s == nil || s.link == nil || !s.link.live || !liveKey.MatchString(key) || len(text) > 16384 {
		return errLive
	}
	data, _ := json.Marshal(map[string]string{"key": key, "text": text})
	if len(data) > 65536 {
		return errLive
	}
	result, err := s.link.call('T', data)
	if err != nil || string(result) != "ok" {
		return errLive
	}
	return nil
}
