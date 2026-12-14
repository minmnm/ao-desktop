package main

import (
	"errors"
	"io"
	"strconv"
	"sync"
	"time"
)

func remoteIdentity(pid int, kind string) string {
	if pid <= 0 || (kind != "@ssh" && kind != "@wsl") {
		return ""
	}
	return kind + ":" + strconv.Itoa(pid)
}

// Nothing is stored beyond a single, short-lived submit. The UI must see the
// exact text echoed in the same AI editor before it requests the final CR.
type remoteSubmit struct {
	mu           sync.Mutex
	target, tool string
	expires      time.Time
}

func (r *remoteSubmit) cancel() {
	r.mu.Lock()
	r.target = ""
	r.mu.Unlock()
}
func (r *remoteSubmit) step(dev io.Writer, current func() string, target, tool, msg string, bracketed bool) error {
	r.mu.Lock()
	defer r.mu.Unlock()
	pending := r.target == target && r.tool == tool && time.Now().Before(r.expires)
	r.target = ""
	if target == "" || current() != target || (tool != "claude" && tool != "pi" && tool != "omp" && tool != "opencode") {
		return errors.New("전송 전 중단 · WSL/SSH 연결 또는 도구가 변경되었습니다")
	}
	if msg == "" {
		if !pending {
			return errors.New("입력 후 실행 상태가 바뀌어 Enter를 보내지 않았습니다")
		}
		if n, err := dev.Write([]byte{'\r'}); err != nil || n != 1 {
			return errors.New("터미널에서 Enter 전송을 확인해 주세요")
		}
		return nil
	}
	if !validChatMessage(msg) {
		return errors.New("대화에는 한 줄의 일반 텍스트만 보낼 수 있습니다")
	}
	input, _ := chatInput(msg, tool, bracketed)
	if n, err := dev.Write([]byte(input)); err != nil || n != len(input) {
		return errors.New("대화 입력을 확인해 주세요")
	}
	r.target, r.tool, r.expires = target, tool, time.Now().Add(5*time.Second)
	return nil
}
