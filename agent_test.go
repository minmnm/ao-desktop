package main

import (
	"bytes"
	"image"
	"image/png"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestAgentReplies(t *testing.T) {
	for _, tc := range []struct{ key, raw, want string }{
		{"codex", "{\"type\":\"thread.started\",\"thread_id\":\"abc-123\"}\n{\"type\":\"item.completed\",\"item\":{\"type\":\"reasoning\",\"text\":\"NO\"}}\n{\"type\":\"item.completed\",\"item\":{\"type\":\"agent_message\",\"text\":\"하나\"}}\n{\"type\":\"item.completed\",\"item\":{\"type\":\"agent_message\",\"text\":\"둘\"}}\n{\"type\":\"turn.completed\"}", "하나\n\n둘"},
		{"claude", "{\"type\":\"result\",\"result\":\"최종 답변\",\"is_error\":false,\"session_id\":\"abc-123\"}", "최종 답변"},
	} {
		got, id, err := parseReply(strings.NewReader(tc.raw), tc.key)
		if err != nil || got != tc.want || id != "abc-123" {
			t.Fatal(err, got, id)
		}
		args, err := agentArgs(tc.key, id, TurnOptions{})
		if err != nil || !strings.Contains(strings.Join(args, " "), id) {
			t.Fatal(err, args)
		}
	}
	if _, _, err := parseReply(strings.NewReader("{\"type\":\"turn.failed\"}"), "codex"); err == nil {
		t.Fatal("failed turn")
	}
	if _, err := agentArgs("claude", "--anything", TurnOptions{}); err == nil {
		t.Fatal("malformed ID")
	}
}
func TestAgentPicture(t *testing.T) {
	dir := t.TempDir()
	c := newConsole()
	c.threads["term1"] = &agentThread{dir: dir}
	var buf bytes.Buffer
	png.Encode(&buf, image.NewRGBA(image.Rect(0, 0, 1, 1)))
	if err := os.WriteFile(filepath.Join(dir, "one.png"), buf.Bytes(), 0600); err != nil {
		t.Fatal(err)
	}
	if v, err := c.AgentImage("term1", "one.png"); err != nil || !strings.HasPrefix(v, "data:image/png") {
		t.Fatal(err)
	}
	for _, bad := range []string{"../other.png", "https://example.com/one.png", "a.svg", "//server/image.png"} {
		if _, err := c.AgentImage("term1", bad); err == nil {
			t.Fatal("unsafe image", bad)
		}
	}
}

func TestAgentTurnOffline(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("local shell fixture")
	}
	dir := t.TempDir()
	t.Setenv("PATH", dir+string(os.PathListSeparator)+os.Getenv("PATH"))
	for _, tool := range []string{"claude", "codex"} {
		t.Run(tool, func(t *testing.T) {
			c := newConsole()
			c.chooseDir = func() (string, error) { return dir, nil }
			defer c.shutdown()
			first, _ := agentArgs(tool, "", TurnOptions{})
			second, _ := agentArgs(tool, "ao-test", TurnOptions{})
			fixture := "#!/bin/sh\nset -eu\nIFS= read -r input\ncase \"$input:$*\" in\n'질문:before:" + strings.Join(first, " ") + "') ;;\n'질문:after:" + strings.Join(second, " ") + "') ;;\n*) exit 44;;\nesac\n"
			if tool == "claude" {
				fixture += "echo '{\"type\":\"result\",\"session_id\":\"ao-test\",\"result\":\"테스트 결과\"}'\n"
			} else {
				fixture += "echo '{\"type\":\"thread.started\",\"thread_id\":\"ao-test\"}'\necho '{\"type\":\"item.completed\",\"item\":{\"type\":\"agent_message\",\"text\":\"테스트 결과\"}}'\necho '{\"type\":\"turn.completed\"}'\n"
			}
			if err := os.WriteFile(filepath.Join(dir, tool), []byte(fixture), 0700); err != nil {
				t.Fatal(err)
			}
			if !c.HasAgent(tool) || c.HasAgent("unknown") {
				t.Fatal("unexpected CLI availability")
			}
			if _, err := c.OpenAgent("term1", tool); err != nil {
				t.Fatal(err)
			}
			for _, query := range []string{"질문:before", "질문:after"} {
				text, err := c.AgentTurn("term1", query, TurnOptions{})
				if err != nil || text != "테스트 결과" {
					t.Fatal(err, text)
				}
			}
			c.Stop("term1")
			if _, err := c.AgentTurn("term1", "closed", TurnOptions{}); err == nil {
				t.Fatal("closed tab")
			}
		})
	}
}
