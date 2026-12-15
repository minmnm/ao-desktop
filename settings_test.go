package main

import (
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestToolSettings(t *testing.T) {
	for _, tc := range []struct{ tool, model, mode, effort string }{
		{"codex", "example", "--approve-for-me", "model_reasoning_effort=\"high\""},
		{"claude", "sonnet", "--permission-mode acceptEdits", "--effort high"},
		{"opencode", "company/demo", "--agent build", "--variant high"},
	} {
		args, err := agentArgs(tc.tool, "id1", TurnOptions{tc.model, "high", true})
		all := strings.Join(args, " ")
		if err != nil || !strings.Contains(all, tc.mode) || !strings.Contains(all, tc.effort) || !strings.Contains(all, "--model "+tc.model) || !strings.Contains(all, "id1") || strings.Contains(all, "--auto") {
			t.Fatal(all, err)
		}
		if _, err := agentArgs(tc.tool, "", TurnOptions{Model: "--bad"}); err == nil {
			t.Fatal("model option injection")
		}
	}
	if _, err := agentArgs("opencode", "", TurnOptions{Model: "no-provider"}); err == nil {
		t.Fatal("missing provider")
	}
	text, id, err := parseReply(strings.NewReader(`{"type":"step_start","sessionID":"ses_123"}
 {"type":"reasoning","part":{"type":"reasoning","text":"ignore"}}
 {"type":"text","sessionID":"ses_123","part":{"type":"text","text":"답변"}}
 {"type":"step_finish","sessionID":"ses_123","part":{"reason":"stop"}}`), "opencode")
	if err != nil || id != "ses_123" || text != "답변" {
		t.Fatal(text, id, err)
	}
	if _, _, err := parseReply(strings.NewReader(`{"type":"error","sessionID":"ses_x"}`), "opencode"); err == nil {
		t.Fatal("ignored error")
	}
}
func TestTerminalAgentNames(t *testing.T) {
	for name, want := range map[string]string{"pi": "pi", "pi-coding-agent": "pi", "oh-my-pi": "omp", "ohmypi": "omp", "omp": "omp", "pip": "", "ping": "", "node": "", "opencode": "opencode", "k9s": "k9s"} {
		if got := terminalAgent(name); got != want {
			t.Errorf("%s: got %q, want %q", name, got, want)
		}
	}
}
func TestChatFraming(t *testing.T) {
	for _, key := range []string{"codex", "opencode", "pi", "omp"} {
		input, d := chatInput("첫 질문", key, true)
		if input != "\x1b[200~첫 질문\x1b[201~" || d < 300*time.Millisecond {
			t.Fatal("bracketed paste")
		}
		if raw, d := chatInput("첫 질문", key, false); raw != "첫 질문" || d < 400*time.Millisecond {
			t.Fatal("raw fallback")
		}
	}
	if raw, d := chatInput("질문", "claude", true); raw != "질문" || d != 100*time.Millisecond {
		t.Fatal("Claude regression")
	}
}
func TestLocalRateWindows(t *testing.T) {
	now := time.Now()
	d := t.TempDir()
	t.Setenv("CODEX_HOME", d)
	dir := filepath.Join(d, "sessions", now.Format("2006/01/02"))
	if err := os.MkdirAll(dir, 0700); err != nil {
		t.Fatal(err)
	}
	line := fmt.Sprintf(`{"timestamp":%q,"type":"event_msg","payload":{"type":"token_count","rate_limits":{"limit_id":"codex","primary":{"used_percent":32.5,"window_minutes":300,"resets_at":%d},"secondary":{"used_percent":98,"window_minutes":10080}}}}`, now.UTC().Format(time.RFC3339Nano), now.Unix()+1200)
	for _, bad := range []string{strings.Replace(line, "token_count", "user_message", 1), strings.Replace(line, "codex", "other", 1), line + "x"} {
		if len(readRateLine([]byte(bad), now)) > 0 {
			t.Fatal("bad event")
		}
	}
	if len(readRateLine([]byte(line), now.Add(time.Hour*25))) != 0 {
		t.Fatal("stale")
	}
	if r := readRateLine([]byte(line), now.Add(time.Hour)); len(r) != 1 || r[0].Label != "주간" {
		t.Fatal("expired")
	}
	path := filepath.Join(dir, "rollout-test.jsonl")
	if err := os.WriteFile(path, []byte(line+"\n"+`{"payload":{"type":"token_count","rate_limits":null}}`+"\n"), 0600); err != nil {
		t.Fatal(err)
	}
	c := newConsole()
	r := c.CodexUsage()
	if len(r) != 2 || r[0].Remaining != 68 || r[1].Remaining != 2 {
		t.Fatal(r)
	}
	if err := os.WriteFile(filepath.Join(d, "models_cache.json"), []byte(`{"models":[{"slug":"local","visibility":"list"},{"slug":"other","visibility":"hide"}]}`), 0600); err != nil {
		t.Fatal(err)
	}
	if m := c.CodexModels(); len(m) != 1 || m[0] != "local" {
		t.Fatal(m)
	}
}

func TestWindowsTerminalLaunchChain(t *testing.T) {
	for _, item := range []struct {
		tree []terminalProcess
		id   int
		app  string
	}{
		{[]terminalProcess{{2, 1, "cmd"}, {3, 2, "node"}, {4, 3, "cmd"}, {5, 4, "opencode"}}, 3, ""},
		{[]terminalProcess{{2, 1, "powershell"}, {3, 2, "cmd"}, {4, 3, "omp"}}, 4, "omp"},
		{[]terminalProcess{{2, 1, "pwsh"}, {3, 2, "pi"}, {6, 7, "node"}}, 3, "pi"},
		{[]terminalProcess{{2, 1, "cmd"}, {3, 2, "powershell"}}, 0, ""},
		{[]terminalProcess{{2, 1, "node"}, {3, 1, "pi"}}, 0, ""},
		{[]terminalProcess{{2, 1, "editor"}, {3, 2, "node"}}, 0, ""},
		{[]terminalProcess{{2, 1, "cmd"}, {3, 2, "bun"}}, 3, ""},
	} {
		pid, tool := terminalChild(1, item.tree)
		if pid != item.id || tool != item.app {
			t.Fatalf("%v got %d/%s", item.tree, pid, tool)
		}
	}
}
