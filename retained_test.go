package main

import (
	"bytes"
	"encoding/base64"
	"net"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"

	pty "github.com/aymanbagabas/go-pty"
	d "station.local/desktop/internal/distribution"
)

func TestRetainedTerminal(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("Unix PTY harness")
	}
	dev, e := pty.New()
	if e != nil {
		t.Fatal(e)
	}
	defer dev.Close()
	if err := dev.Resize(100, 30); err != nil {
		t.Fatal(err)
	}
	cmd := dev.Command("/bin/sh", "-i")
	terminalEnv(cmd)
	if err := cmd.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { cmd.Process.Kill(); cmd.Wait() }()
	if u, ok := dev.(interface{ Slave() *os.File }); ok {
		u.Slave().Close()
	}
	b := newTerminalBuffer()
	go func() {
		buf := make([]byte, 8192)
		for {
			n, err := dev.Read(buf)
			if n > 0 {
				b.add(buf[:n])
			}
			if err != nil {
				return
			}
		}
	}()
	attach := func() (*Console, chan bool, string) {
		server, client := net.Pipe()
		client.SetDeadline(time.Now().Add(6 * time.Second))
		done := make(chan bool, 1)
		go func() { defer server.Close(); done <- serveTerminal(server, dev, b) }()
		l := &terminalLink{pipe: client}
		replay, err := l.call('A', dimensions(100, 30))
		if err != nil {
			t.Fatal(err)
		}
		s := &session{dev: l, link: l, output: make(chan []byte, 32), stop: make(chan struct{}), done: make(chan struct{})}
		c := newConsole()
		c.slots["term1"] = s
		go s.read()
		return c, done, string(replay)
	}
	c, done, _ := attach()
	if c.needsClosePrompt() {
		t.Fatal("kept shell should detach")
	}
	if err := c.Write("term1", "KEPT=super; sleep 0.3; printf 'later-%s\\n' \"$KEPT\"\r"); err != nil {
		t.Fatal(err)
	}
	c.shutdown()
	if <-done {
		t.Fatal("destroyed on detach")
	}
	deadline := time.Now().Add(4 * time.Second)
	for {
		b.mu.Lock()
		ok := bytes.Contains(b.tail, []byte("later-super"))
		b.mu.Unlock()
		if ok {
			break
		}
		if time.Now().After(deadline) {
			t.Fatal("detached work stopped")
		}
		time.Sleep(20 * time.Millisecond)
	}
	c, done, replay := attach()
	if !strings.Contains(replay, "later-super") {
		t.Fatal("missing output")
	}
	if err := c.Resize("term1", 104, 31); err != nil {
		t.Fatal(err)
	}
	if err := c.Write("term1", "printf 'rejoined-%s\\n' \"$KEPT\"\r"); err != nil {
		t.Fatal(err)
	}
	var out string
	for !strings.Contains(out, "rejoined-super") {
		r, err := c.Read("term1")
		if err != nil || time.Now().After(deadline) {
			t.Fatal("shell state not retained", err)
		}
		data, _ := base64.StdEncoding.DecodeString(r)
		out += string(data)
	}
	c.Stop("term1")
	if !<-done {
		t.Fatal("explicit stop did not end server")
	}
}
func TestRetainedLimits(t *testing.T) {
	b := newTerminalBuffer()
	b.add(bytes.Repeat([]byte("x"), replayLimit+30))
	b.add([]byte("last"))
	p := b.take(true)
	if len(p) != replayLimit || !bytes.HasSuffix(p, []byte("last")) {
		t.Fatal("invalid replay size")
	}
	if len(b.take(false)) != 0 {
		t.Fatal("duplicated replay")
	}
	for _, packet := range [][]byte{{'A', 0xff, 0xff, 0xff, 0xff}, {'A', 4, 0, 0, 0, 0, 0, 0, 0}, {'X', 0, 0, 0, 0}, {'W', 1, 0, 0, 0, 65}} {
		if serveTerminal(bytes.NewBuffer(packet), nil, b) {
			t.Fatal("accepted malformed or unauthenticated input")
		}
	}
}
func TestRestartVerified(t *testing.T) {
	path := filepath.Join(t.TempDir(), "AO.exe")
	data := []byte("verified")
	quit := make(chan struct{})
	u := &Updater{path: path, digest: d.Digest(data), pending: "next", quit: func() { close(quit) }}
	if e := os.WriteFile(path, []byte("modified"), 0600); e != nil {
		t.Fatal(e)
	}
	if u.Restart() == nil || u.restarting() {
		t.Fatal("accepted modified executable")
	}
	if e := os.WriteFile(path, data, 0600); e != nil {
		t.Fatal(e)
	}
	if e := u.Restart(); e != nil {
		t.Fatal(e)
	}
	select {
	case <-quit:
	case <-time.After(time.Second):
		t.Fatal("no quit")
	}
	if u.Restart() == nil {
		t.Fatal("duplicate restart")
	}
}

// A read requests an immediate response and waits outside the pipe mutex.
// No wall-clock threshold is needed to test the wire protocol.
func TestRetainedNonBlockingRead(t *testing.T) {
	server, client := net.Pipe()
	defer server.Close()
	defer client.Close()
	client.SetDeadline(time.Now().Add(3 * time.Second))
	link := &terminalLink{pipe: client, wake: make(chan struct{}, 1)}
	go func() {
		defer server.Close()
		op, data, err := readPacket(server, 8)
		if err != nil || op != 'R' || !bytes.Equal(data, []byte{1}) {
			return
		}
		sendPacket(server, 'R', nil)
		op, data, err = readPacket(server, 8)
		if err != nil || op != 'W' || string(data) != "한글" {
			return
		}
		sendPacket(server, 'W', nil)
	}()
	if n, err := link.Read(make([]byte, 8)); n != 0 || err != nil {
		t.Fatal(n, err)
	}
	if _, err := link.Write([]byte("한글")); err != nil {
		t.Fatal(err)
	}
	select {
	case <-link.wake:
	default:
		t.Fatal("write did not wake idle reader")
	}
}

func TestRetainedWheelModeAfterTrim(t *testing.T) {
	b := newTerminalBuffer()
	// Split the mode changes across both PTY reads and the eviction boundary.
	b.add([]byte("prompt\x1b[?1049h\x1b[?100"))
	b.add([]byte("3h\x1b[?1006h"))
	b.add(bytes.Repeat([]byte("a"), replayLimit-17))
	b.add([]byte("last line of reply"))
	got := b.take(true)
	if !bytes.HasPrefix(got, []byte("\x1b[?1049h\x1b[?1003;1006h")) || !bytes.HasSuffix(got, []byte("last line of reply")) || len(got) > replayLimit {
		t.Fatal("lost fullscreen mouse mode or tail")
	}
	b.add([]byte("live"))
	if string(b.take(false)) != "live" {
		t.Fatal("replayed mode sequence during live input")
	}
	b.add([]byte("\x1b[?1049l"))
	b.add(bytes.Repeat([]byte("x"), replayLimit))
	if bytes.Contains(b.take(true), []byte("\x1b[")) {
		t.Fatal("restored mouse tracking after exiting Claude")
	}
}
