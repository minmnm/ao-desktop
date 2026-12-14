package main

import (
	"errors"
	"strings"
	"time"
	"unicode"
)

// Match the executable name of an already-running foreground tool only.
// Node/Bun wrappers still need a visible, recognised terminal prompt.
func terminalAgent(name string) string {
	switch name {
	case "pi", "pi-coding-agent":
		return "pi"
	case "omp", "oh-my-pi", "ohmypi":
		return "omp"
	case "codex", "claude", "opencode", "cowork", "k9s":
		return name
	}
	return ""
}

// Codex treats a rapid string of keystrokes followed by Enter as a multiline
// paste. Explicitly delimit the paste when enabled, then send exactly one CR.
func chatInput(message, tool string, bracketed bool) (string, time.Duration) {
	if tool == "codex" || tool == "opencode" || tool == "pi" || tool == "omp" {
		if bracketed {
			return "\x1b[200~" + message + "\x1b[201~", 350 * time.Millisecond
		}
		return message, 450 * time.Millisecond
	}
	return message, 100 * time.Millisecond
}
func validChatMessage(message string) bool {
	return strings.TrimSpace(message) != "" && len(message) <= 16384 && strings.IndexFunc(message, unicode.IsControl) < 0
}

func (c *Console) Chat(id, message, tool string, bracketed bool) error {
	if !validChatMessage(message) {
		return errors.New("대화에는 한 줄의 일반 텍스트만 보낼 수 있습니다")
	}
	s := c.get(id)
	if s == nil {
		return errClosed
	}
	fg := chatTarget(s)
	if fg <= 0 {
		return errors.New("전송 전 중단 · 이 탭에서 실행 중인 AI를 확인할 수 없습니다")
	}
	if actual := c.Agent(id); actual != "" && actual != tool {
		return errors.New("전송 전 중단 · 탭의 도구와 실행 중인 AI가 다릅니다")
	}
	input, delay := chatInput(message, tool, bracketed)
	n, err := s.dev.Write([]byte(input))
	if err != nil || n != len(input) {
		return errors.New("대화 입력을 확인해 주세요")
	}
	// Separate the submit key from pasted text in interactive TUIs.
	time.Sleep(delay)
	if c.get(id) != s || chatTarget(s) != fg {
		return errors.New("입력 후 실행 상태가 바뀌어 Enter를 보내지 않았습니다")
	}
	n, err = s.dev.Write([]byte{'\r'})
	if err != nil || n != 1 {
		return errors.New("터미널에서 Enter 전송을 확인해 주세요")
	}
	return nil
}
