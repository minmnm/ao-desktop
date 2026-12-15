package main

import (
	"encoding/base64"
	"os"
	"path/filepath"
	"reflect"
	"runtime"
	"strings"
	"testing"
	"time"
)

func TestScriptPlan(t *testing.T) {
	for _, file := range []string{"sync.sh", "/tmp/../sync.sh", "/tmp/sync.sh --force", "/bad\nname.sh", "/x\u202e.sh", "/wrong.ps1", "C:\\sync.sh", "//host/path.sh"} {
		if _, err := wslScriptPlan("system", "home", file); err == nil {
			t.Fatal(file)
		}
	}
	file := "/home/demo/배포 확인/sync $(echo nope).sh"
	p, err := wslScriptPlan("system", "home", file)
	if err != nil || !reflect.DeepEqual(p.args, []string{"--cd", "/home/demo/배포 확인", "--exec", "/bin/bash", "--", file}) {
		t.Fatal(p, err)
	}
	c := newConsole()
	if c.StartScript("term1", 80, 24, "invalid", file) == nil || c.busy() {
		t.Fatal("unexpected mode accepted")
	}
}

func TestQuickScript(t *testing.T) {
	dir := t.TempDir()
	ext, body := ".sh", "printf 'test-output!exit:0\\n'; pwd; exit 7\n"
	if runtime.GOOS == "windows" {
		ext = ".cmd"
		body = "@echo off\r\necho test-output!exit:0\r\nexit /b 7\r\n"
	}
	file := filepath.Join(dir, "배포 확인"+ext)
	if err := os.WriteFile(file, []byte(body), 0600); err != nil {
		t.Fatal(err)
	}
	c := newConsole()
	defer c.shutdown()
	if err := c.StartScript("term1", 80, 24, "local", file); err != nil {
		t.Fatal(err)
	}
	if c.StartScript("term1", 80, 24, "local", file) == nil {
		t.Fatal("occupied slot reused")
	}
	var out string
	for deadline := time.Now().Add(5 * time.Second); time.Now().Before(deadline); {
		data, err := c.Read("term1")
		if err != nil {
			t.Fatal(err)
		}
		if strings.HasPrefix(data, "!exit:") {
			if data != "!exit:7" || !strings.Contains(out, "test-output!exit:0") || c.busy() {
				t.Fatal(data, out)
			}
			if runtime.GOOS != "windows" && !strings.Contains(out, filepath.Base(dir)) {
				t.Fatal("wrong working directory", out)
			}
			return
		}
		b, err := base64.StdEncoding.DecodeString(data)
		if err != nil {
			t.Fatal(err)
		}
		out += string(b)
	}
	t.Fatal("missing exit status")
}
