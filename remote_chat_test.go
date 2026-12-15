package main

import (
	"bytes"
	"strings"
	"testing"
	"time"
)

func TestRemoteShellTargets(t *testing.T) {
	for _, tc := range []struct {
		tree []terminalProcess
		want string
	}{
		{[]terminalProcess{{2, 1, "wsl"}, {3, 2, "wslhost"}}, "@wsl:2"},
		{[]terminalProcess{{2, 1, "pwsh"}, {3, 2, "ssh"}}, "@ssh:3"},
		{[]terminalProcess{{2, 1, "powershell"}, {3, 2, "cmd"}, {4, 3, "wsl"}}, "@wsl:4"},
		{[]terminalProcess{{2, 1, "cmd"}, {3, 7, "ssh"}}, ""},
		{[]terminalProcess{{2, 1, "wsl"}, {3, 1, "node"}}, ""},
		{[]terminalProcess{{2, 1, "ssh"}, {3, 1, "ssh"}}, ""},
		{[]terminalProcess{{2, 1, "wslhost"}}, ""},
		{[]terminalProcess{{2, 1, "editor"}, {3, 2, "ssh"}}, ""},
	} {
		pid, app := terminalChild(1, tc.tree)
		if got := remoteIdentity(pid, app); got != tc.want {
			t.Errorf("%v got %s", tc, got)
		}
		if local, _ := localTarget(pid, app); local != 0 {
			t.Errorf("remote was eligible for direct local send: %d", local)
		}
	}
}

func TestRemoteChatSplitSubmit(t *testing.T) {
	for _, tool := range []string{"claude", "pi", "omp", "opencode"} {
		var out bytes.Buffer
		var r remoteSubmit
		id := "@ssh:15"
		endpoint := id
		current := func() string { return endpoint }
		send := func(text string) error { return r.step(&out, current, id, tool, text, true) }
		if send("") == nil || send("bad\ncommand") == nil || send("bad\x1b") == nil || out.Len() != 0 {
			t.Fatal("invalid input reached terminal")
		}
		if err := send("다음 질문"); err != nil || strings.Contains(out.String(), "\r") {
			t.Fatal("premature submit")
		}
		if err := send(""); err != nil || !strings.HasSuffix(out.String(), "\r") {
			t.Fatal(err)
		}
		if send("") == nil {
			t.Fatal("repeat submit")
		}
		for _, change := range []string{"changed", "closed", "expired", "manual"} {
			out.Reset()
			endpoint = id
			if err := send("질문"); err != nil {
				t.Fatal(err)
			}
			switch change {
			case "changed":
				endpoint = "@ssh:16"
			case "closed":
				endpoint = ""
			case "expired":
				r.expires = time.Now().Add(-time.Second)
			case "manual":
				r.cancel()
			}
			if send("") == nil || strings.Contains(out.String(), "\r") {
				t.Fatal("unsafe return on " + change)
			}
		}
	}
}
