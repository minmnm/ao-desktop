package main

import (
	"encoding/json"
	"errors"
	"os"
	"path/filepath"
	"runtime"
	"testing"
)

func TestWSLHistory(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("requires POSIX shell")
	}
	home, err := filepath.EvalSymlinks(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("HOME", home)
	wsl := filepath.Join(home, "wsl")
	bin := filepath.Join(home, "opencode")
	stub := `#!/bin/sh
set -eu
case "$*" in
"session list --format json --max-count 100")
 printf 'WSL notice\n[{"id":"ses_A","directory":"%s","title":"오늘","updated":123},{"id":"ses_B","directory":"/other","title":"unrelated"},{"id":"--other","directory":"%s"}]\n' "$PWD" "$PWD";;
"export ses_B") echo '{"info":{"id":"ses_B","directory":"/other"}}';;
"export ses_A")
 printf '{"info":{"id":"ses_A","directory":"%s"},' "$PWD"
 echo '"messages":[{"info":{"role":"user","sessionID":"ses_A"},"parts":[{"type":"text","text":"첫 질문"},{"type":"text","synthetic":true,"text":"synthetic"}]},{"info":{"role":"assistant","sessionID":"ses_A","time":{"completed":1}},"parts":[{"type":"reasoning","text":"hidden"},{"type":"tool","text":"other"},{"type":"text","text":"생략","ignored":true},{"type":"text","text":"첫 답변"}]}]}';;
"run --format json --agent plan --session ses_A")
 IFS= read -r msg
 [ "$msg" = "후속" ] || exit 1
 echo '{"type":"text","sessionID":"ses_A","part":{"type":"text","text":"다음 답변"}}'
 echo '{"type":"step_finish","sessionID":"ses_A","part":{"reason":"stop"}}';;
*) exit 9;;
esac
`
	for f, data := range map[string]string{wsl: fakeWSL, bin: stub} {
		if err := os.WriteFile(f, []byte(data), 0700); err != nil {
			t.Fatal(err)
		}
	}
	list, err := listOpenCodeSessions(wsl, "", "~", bin)
	if err != nil || len(list) != 1 || list[0] != (OpenCodeSession{"ses_A", "오늘", 123}) {
		t.Fatal(list, err)
	}
	c := newConsole()
	defer c.shutdown()
	resume := func(slot, id string) (OpenCodeHistory, error) {
		return c.resumeOpenCodeSession(slot, wsl, "", "~", bin, id)
	}
	for _, id := range []string{"ses_B", "--resume", "ses_A;exit", ""} {
		if _, err := resume("term1", id); !errors.Is(err, errWrongSession) {
			t.Fatal(id, err)
		}
	}
	h, err := resume("term1", "ses_A")
	if err != nil || len(h.Turns) != 2 || h.Turns[0] != (HistoryTurn{true, "첫 질문"}) || h.Turns[1] != (HistoryTurn{false, "첫 답변"}) {
		t.Fatal(h, err)
	}
	if _, err := resume("term2", "ses_A"); err == nil {
		t.Fatal("duplicate")
	}
	result, err := c.AgentTurn("term1", "후속", TurnOptions{})
	if err != nil || result != "다음 답변" {
		t.Fatal(result, err)
	}
}
func TestWSLHistoryGuards(t *testing.T) {
	var d openCodeExport
	err := json.Unmarshal([]byte(`{"info":{"id":"ses_A","directory":"/work"},"messages":[{"info":{"role":"assistant","sessionID":"ses_A"},"parts":[{"type":"text","text":"still working"}]}]}`), &d)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := d.history("/work", "ses_A"); err == nil {
		t.Fatal("unfinished")
	}
	m := d.Messages[0]
	m.Info.Time.Completed = 42
	m.Info.SessionID = "ses_B"
	d.Messages[0] = m
	if _, err := d.history("/work", "ses_A"); err == nil {
		t.Fatal("mixed sessions")
	}
	m.Info.SessionID = "ses_A"
	d.Messages[0] = m
	for i := 0; i < 100; i++ {
		d.Messages = append(d.Messages, m)
	}
	if h, err := d.history("/work", "ses_A"); err != nil || !h.Truncated || len(h.Turns) != 100 {
		t.Fatal(err)
	}
}
