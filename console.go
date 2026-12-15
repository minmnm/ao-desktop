package main

import (
	"encoding/base64"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"sync"
	"time"

	pty "github.com/aymanbagabas/go-pty"
)

// Each slot owns a PTY. Moving or hiding a tab does not restart its process.
type Console struct {
	notebook     notebookStore
	meter        counter
	appMeterMu   sync.Mutex
	appMeter     appCounter
	mu           sync.Mutex
	slots        map[string]*session
	threads      map[string]*agentThread
	chooseScript func() (string, error)
	chooseDir    func() (string, error)
	closed       bool
}
type session struct {
	script bool
	dev    terminalIO
	link   *terminalLink
	cmd    *pty.Cmd
	output chan []byte
	stop   chan struct{}
	done   chan struct{}
	once   sync.Once
	remote remoteSubmit
}

func newConsole() *Console {
	return &Console{slots: make(map[string]*session), threads: make(map[string]*agentThread)}
}
func (c *Console) busy() bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	return len(c.slots)+len(c.threads) > 0
}
func (c *Console) get(id string) *session { c.mu.Lock(); defer c.mu.Unlock(); return c.slots[id] }
func validSize(cols, rows int) bool       { return cols >= 2 && cols <= 800 && rows >= 1 && rows <= 400 }

var errClosed = errors.New("터미널이 종료되었습니다")

func shell(dev pty.Pty) *pty.Cmd {
	switch runtime.GOOS {
	case "windows":
		return dev.Command(filepath.Join(os.Getenv("SystemRoot"), "System32", "cmd.exe"), "/d")
	case "darwin":
		return dev.Command("/bin/zsh", "-f")
	default:
		return dev.Command("/bin/sh", "-i")
	}
}
func terminalEnv(cmd *pty.Cmd) {
	for _, entry := range os.Environ() {
		k, _, _ := strings.Cut(entry, "=")
		switch strings.ToUpper(k) {
		case "HOME", "PATH", "USER", "LOGNAME", "TMPDIR", "TEMP", "TMP", "SYSTEMROOT", "USERPROFILE", "COMSPEC", "PATHEXT", "WINDIR", "LOCALAPPDATA", "APPDATA", "HOMEDRIVE", "HOMEPATH", "USERNAME":
			cmd.Env = append(cmd.Env, entry)
		}
	}
	cmd.Env = append(cmd.Env, "TERM=xterm-256color", "LANG=en_US.UTF-8")
}

// Keep Claude's composer on screen while its own viewport handles the wheel.
// Scope the setting to interactive PTYs. Never copy arbitrary WSLENV entries
// or change the user's shell profile, CLI settings or script environment.
func interactiveEnv(cmd *pty.Cmd, windows bool) {
	terminalEnv(cmd)
	cmd.Env = append(cmd.Env, "CLAUDE_CODE_NO_FLICKER=1")
	if windows {
		cmd.Env = append(cmd.Env, "WSLENV=CLAUDE_CODE_NO_FLICKER/u")
	}
}

func (c *Console) Start(id string, cols, rows int) error {
	return c.startPTY(id, cols, rows, nil)
}

func (c *Console) startPTY(id string, cols, rows int, plan *scriptPlan) error {
	if len(id) != 5 || !strings.HasPrefix(id, "term") || id[4] < '1' || id[4] > '6' || !validSize(cols, rows) {
		return errors.New("잘못된 터미널 설정")
	}
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.slots[id] != nil || c.threads[id] != nil {
		return errors.New("이미 시작했거나 종료된 작업 공간입니다")
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return err
	}
	dev, err := pty.New()
	if err != nil {
		return err
	}
	if err = dev.Resize(cols, rows); err != nil {
		dev.Close()
		return err
	}
	cmd := shell(dev)
	cmd.Dir = home
	if plan != nil {
		cmd = dev.Command(plan.bin, plan.args...)
		cmd.Dir = plan.dir
		terminalEnv(cmd)
	} else {
		interactiveEnv(cmd, runtime.GOOS == "windows")
	}
	// No command, arguments or working directory supplied by a saved layout.
	if err = cmd.Start(); err != nil {
		dev.Close()
		return err
	}
	s := &session{script: plan != nil, dev: dev, cmd: cmd, output: make(chan []byte, 32), stop: make(chan struct{}), done: make(chan struct{})}
	c.slots[id] = s
	// Without releasing the parent's slave descriptor, shell exit need not signal EOF.
	if u, ok := dev.(interface{ Slave() *os.File }); ok {
		u.Slave().Close()
	}
	drained := make(chan struct{})
	go func() { s.read(); close(drained) }()
	go func() {
		cmd.Wait()
		// Drain a short script's final bytes before closing the master on Unix.
		// ConPTY needs ClosePseudoConsole to flush and signal EOF.
		if s.script && runtime.GOOS != "windows" {
			select {
			case <-drained:
			case <-s.stop:
			case <-time.After(time.Second):
			}
		}
		dev.Close()
		close(s.done)
	}()
	return nil
}
func (s *session) read() {
	defer close(s.output)
	// Reuse the buffer across empty WSL polls. Once queued, the receiver owns it.
	buf := make([]byte, 8192)
	for {
		n, err := s.dev.Read(buf)
		if n > 0 {
			select {
			case s.output <- buf[:n]:
				buf = make([]byte, 8192)
			case <-s.stop:
				return
			}
		}
		if err != nil {
			return
		}
	}
}

// A bounded queue and a single pending read per panel limit memory during bursts.
func (c *Console) Read(id string) (string, error) {
	s := c.get(id)
	if s == nil {
		return "", errClosed
	}
	select {
	case <-s.stop:
		return "", errClosed
	case <-time.After(250 * time.Millisecond):
		return "", nil
	case data, ok := <-s.output:
		if !ok {
			c.mu.Lock()
			if c.slots[id] == s {
				delete(c.slots, id)
			}
			c.mu.Unlock()
			if s.script {
				// This prefix is outside the base64 alphabet used for PTY data.
				// A script cannot forge its status by printing a line of text.
				select {
				case <-s.done:
					if status := s.cmd.ProcessState; status != nil {
						return "!exit:" + strconv.Itoa(status.ExitCode()), nil
					}
				case <-time.After(2 * time.Second):
				}
			}
			s.terminate()
			return "", errClosed
		}
		for len(data) < 65536 && len(s.output) > 0 {
			chunk, more := <-s.output
			if !more {
				break
			}
			data = append(data, chunk...)
		}
		return base64.StdEncoding.EncodeToString(data), nil
	}
}
func (c *Console) Write(id, input string) error {
	s := c.get(id)
	if s == nil {
		return errClosed
	}
	if len(input) > 65536 {
		return errors.New("입력이 너무 깁니다")
	}
	s.remote.cancel()
	_, err := s.dev.Write([]byte(input))
	return err
}
func (c *Console) Resize(id string, cols, rows int) error {
	s := c.get(id)
	if s == nil {
		return errClosed
	}
	if !validSize(cols, rows) {
		return errors.New("잘못된 크기")
	}
	return s.dev.Resize(cols, rows)
}
func (s *session) terminate() {
	s.once.Do(func() {
		close(s.stop)
		if s.link != nil {
			s.link.Close()
			close(s.done)
		} else {
			s.cmd.Process.Kill()
		}
	})
	select {
	case <-s.done:
	case <-time.After(2 * time.Second):
	}
}
func (c *Console) Stop(id string) {
	c.mu.Lock()
	s := c.slots[id]
	if t := c.threads[id]; t != nil {
		if t.cancel != nil {
			t.cancel()
		}
		delete(c.threads, id)
	}
	delete(c.slots, id)
	detach := c.closed
	c.mu.Unlock()
	if s != nil {
		if s.link != nil && !detach {
			_, _ = s.link.call('X', nil)
		}
		s.terminate()
	}
}
func (c *Console) shutdown() {
	c.mu.Lock()
	c.closed = true
	ids := make([]string, 0, len(c.slots))
	for id := range c.threads {
		ids = append(ids, id)
	}
	for id := range c.slots {
		ids = append(ids, id)
	}
	c.mu.Unlock()
	for _, id := range ids {
		c.Stop(id)
	}
}
