package main

import (
	"encoding/base64"
	"runtime"
	"strings"
	"testing"
	"time"

	pty "github.com/aymanbagabas/go-pty"
)

func TestClaudeTerminalMode(t *testing.T) {
	t.Setenv("WSLENV", "PRIVATE_SAMPLE/u")
	t.Setenv("PRIVATE_SAMPLE", "not-for-terminal")
	for _, win := range []bool{false, true} {
		cmd := new(pty.Cmd)
		interactiveEnv(cmd, win)
		env := "\n" + strings.Join(cmd.Env, "\n") + "\n"
		if !strings.Contains(env, "\nCLAUDE_CODE_NO_FLICKER=1\n") ||
			strings.Contains(env, "\nWSLENV=CLAUDE_CODE_NO_FLICKER/u\n") != win ||
			strings.Contains(env, "PRIVATE_SAMPLE") {
			t.Fatal("unexpected interactive PTY environment")
		}
	}
	script := new(pty.Cmd)
	terminalEnv(script)
	for _, item := range script.Env {
		if strings.HasPrefix(item, "WSLENV=") || strings.HasPrefix(item, "CLAUDE_CODE_NO_FLICKER=") {
			t.Fatal("interactive options leaked to quick script")
		}
	}
}

func TestConsole(t *testing.T) {
	c := newConsole()
	defer c.shutdown()
	if c.Start("other", 80, 30) == nil || c.Start("term1", 0, 0) == nil {
		t.Fatal("bad inputs")
	}
	for _, id := range []string{"term1", "term2"} {
		if err := c.Start(id, 80, 24); err != nil {
			t.Fatal(err)
		}
		if c.Start(id, 80, 24) == nil {
			t.Fatal("duplicate")
		}
		if err := c.Resize(id, 99, 18); err != nil {
			t.Fatal(err)
		}
		line := "printf '한글-%s\\n' '" + id + "'; stty size\r"
		if runtime.GOOS == "windows" {
			line = "echo OK-" + id + "\r"
		}
		if err := c.Write(id, line); err != nil {
			t.Fatal(err)
		}
	}
	for _, id := range []string{"term1", "term2"} {
		var out string
		for deadline := time.Now().Add(4 * time.Second); time.Now().Before(deadline); {
			data, err := c.Read(id)
			if err != nil {
				t.Fatal(err)
			}
			raw, _ := base64.StdEncoding.DecodeString(data)
			out += string(raw)
			if runtime.GOOS == "windows" && strings.Contains(out, "OK-"+id) || strings.Contains(out, "한글-"+id) && strings.Contains(out, "18 99") {
				break
			}
		}
		if runtime.GOOS != "windows" && (!strings.Contains(out, "한글-"+id) || !strings.Contains(out, "18 99")) {
			t.Fatalf("bad output %q", out)
		}
		if strings.Contains(out, map[string]string{"term1": "term2", "term2": "term1"}[id]) {
			t.Fatal("mixed sessions")
		}
	}
	c.Write("term1", "exit\r")
	for deadline := time.Now().Add(3 * time.Second); time.Now().Before(deadline); {
		if _, err := c.Read("term1"); err != nil {
			break
		}
	}
	if c.get("term1") != nil {
		t.Fatal("exit")
	}
	c.Stop("term2")
	if c.busy() {
		t.Fatal("stale sessions")
	}
}

func TestMeter(t *testing.T) {
	var c counter
	first := c.sample(1000, 300, 1<<30, 4<<30)
	if first.CPU != -1 || first.Memory != 25 || first.Total != 4 {
		t.Fatal(first)
	}
	if x := c.sample(1100, 375, 0, 0); x.CPU != 25 || x.Memory != -1 {
		t.Fatal(x)
	}
	if x := c.sample(500, 150, 0, 0); x.CPU != -1 {
		t.Fatal(x)
	}
	if runtime.GOOS == "darwin" || runtime.GOOS == "windows" {
		if x := newConsole().Load(); x.Total <= 0 || x.Memory <= 0 || x.Memory > 100 {
			t.Fatal(x)
		}
	}
}

func TestAllSlots(t *testing.T) {
	c := newConsole()
	defer c.shutdown()
	for _, id := range []string{"", "term0", "term7", "term11", "name1"} {
		if c.Start(id, 80, 30) == nil {
			t.Fatal("invalid slot", id)
		}
	}
	for _, id := range []string{"term1", "term2", "term3", "term4", "term5", "term6"} {
		if err := c.Start(id, 80, 30); err != nil {
			t.Fatal(id, err)
		}
	}
	c.shutdown()
	if c.busy() || c.Start("term1", 80, 30) == nil {
		t.Fatal("shutdown")
	}
}
