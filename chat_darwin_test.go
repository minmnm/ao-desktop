package main

import (
	"encoding/base64"
	"strings"
	"testing"
	"time"
)

func TestChatForeground(t *testing.T) {
	c := newConsole()
	defer c.shutdown()
	if err := c.Start("term1", 90, 25); err != nil {
		t.Fatal(err)
	}
	wait := func(key string) {
		t.Helper()
		var out string
		until := time.Now().Add(3 * time.Second)
		for time.Now().Before(until) {
			data, err := c.Read("term1")
			if err != nil {
				t.Fatal(err)
			}
			b, _ := base64.StdEncoding.DecodeString(data)
			out += string(b)
			if strings.Contains(out, key) {
				return
			}
		}
		t.Fatalf("missing %q", key)
	}
	c.Write("term1", "printf '%s%s' re ady\r")
	wait("ready")
	if c.Chat("term1", "", "claude", false) == nil || c.Chat("term1", "echo test", "claude", false) == nil {
		t.Fatal("unexpected chat to shell")
	}
	c.Write("term1", "/bin/sh -c 'printf \"%s%s\" cha tting; read -r m; echo \"received=$m\"'\r")
	wait("chatting")
	if c.Chat("term1", "두\n줄", "claude", false) == nil {
		t.Fatal("unexpected multiline")
	}
	if err := c.Chat("term1", "한글 입력 확인", "claude", false); err != nil {
		t.Fatal(err)
	}
	wait("received=한글 입력 확인")
}
